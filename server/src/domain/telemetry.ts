import type { Ctx, SimCondition, ZoneRow } from "./context.js";
import { acceptRolling, median, metrics, type Metric, type Sample } from "./detection.js";

export type Reading = { zoneId: string; metric: Metric; value: number; ts: number; source: "simulated" | "device" | "manual" };

export function insertReadings(ctx: Ctx, workspaceId: string, readings: Reading[]) {
  if (!readings.length) return;
  const statement = ctx.db.prepare("INSERT INTO telemetry (workspace_id, zone_id, metric, value, ts, source) VALUES (?, ?, ?, ?, ?, ?)");
  ctx.db.transaction(() => {
    for (const reading of readings) statement.run(workspaceId, reading.zoneId, reading.metric, reading.value, reading.ts, reading.source);
  })();
}

export function recentSamples(ctx: Ctx, zoneId: string, metric: Metric, limit = 8): Sample[] {
  const rows = ctx.db.prepare("SELECT ts, value FROM telemetry WHERE zone_id = ? AND metric = ? ORDER BY ts DESC LIMIT ?")
    .all(zoneId, metric, limit) as Sample[];
  return rows.reverse();
}

export function recentByMetric(ctx: Ctx, zoneId: string, limit = 8) {
  return Object.fromEntries(metrics.map(metric => [metric, recentSamples(ctx, zoneId, metric, limit)])) as Record<Metric, Sample[]>;
}

const rollingCache = new Map<string, { at: number; value: number | null }>();

/** Median of readings between 24 h and 1 h ago, accepted only when close to the configured baseline. */
export function rollingBaseline(ctx: Ctx, zone: ZoneRow, metric: Metric, now: number) {
  const key = `${zone.id}:${metric}`;
  const cached = rollingCache.get(key);
  if (cached && now - cached.at < 10 * 60_000) return cached.value;
  const values = ctx.db.prepare("SELECT value FROM telemetry WHERE zone_id = ? AND metric = ? AND ts BETWEEN ? AND ? ORDER BY ts DESC LIMIT 2000")
    .pluck().all(zone.id, metric, now - 24 * 3_600_000, now - 3_600_000) as number[];
  const configured = { flow: zone.baseline_flow, pressure: zone.baseline_pressure, moisture: zone.baseline_moisture, ec: zone.baseline_ec }[metric];
  const value = values.length >= 12 ? acceptRolling(median(values), configured) : null;
  rollingCache.set(key, { at: now, value });
  if (rollingCache.size > 20_000) rollingCache.clear();
  return value;
}

export function clearRollingCache() {
  rollingCache.clear();
}

// ---- Simulation ---------------------------------------------------------------------------

function gaussian() {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;
const RAMP_MS: Record<SimCondition, number> = { normal: 1, leak: 45_000, blockage: 45_000, sensor_fault: 1, low_moisture: 60_000, high_ec: 60_000 };

/**
 * Simulated readings for one zone during a scheduled irrigation cycle.
 * `progress` (0..1) ramps the injected condition so a scenario unfolds over ~45–60 s.
 * Returns null for a channel that the simulated fault leaves without samples.
 */
export function simulateZone(zone: Pick<ZoneRow, "baseline_flow" | "baseline_pressure" | "baseline_moisture" | "baseline_ec">, condition: SimCondition, progress: number) {
  const p = Math.max(0, Math.min(1, progress));
  let flow = zone.baseline_flow, pressure = zone.baseline_pressure, moisture = zone.baseline_moisture, ec = zone.baseline_ec;
  if (condition === "leak") { flow *= 1 + 0.55 * p; pressure *= 1 - 0.42 * p; moisture *= 1 + 0.35 * p; }
  if (condition === "blockage") { flow *= 1 - 0.38 * p; pressure *= 1 + 0.17 * p; moisture *= 1 - 0.08 * p; }
  if (condition === "low_moisture") { moisture *= 1 - 0.55 * p; }
  if (condition === "high_ec") { ec *= 1 + 0.5 * p; }
  return {
    flow: condition === "sensor_fault" ? null : round(Math.max(0, flow * (1 + 0.025 * gaussian())), 1),
    pressure: round(Math.max(0, pressure * (1 + 0.015 * gaussian())), 2),
    moisture: round(Math.max(0, moisture + 0.4 * gaussian()), 1),
    ec: round(Math.max(0, ec * (1 + 0.015 * gaussian())), 2),
  } satisfies Record<Metric, number | null>;
}

export function conditionProgress(zone: ZoneRow, now: number) {
  if (zone.sim_condition === "normal" || !zone.sim_started_at) return 0;
  return Math.min(1, (now - zone.sim_started_at) / RAMP_MS[zone.sim_condition]);
}

export function simulatedTick(zones: ZoneRow[], now: number): Reading[] {
  const readings: Reading[] = [];
  for (const zone of zones) {
    const values = simulateZone(zone, zone.sim_condition, conditionProgress(zone, now));
    for (const metric of metrics) {
      const value = values[metric];
      if (value != null) readings.push({ zoneId: zone.id, metric, value, ts: now, source: "simulated" });
    }
  }
  return readings;
}

/** Historical simulated readings at 15-minute resolution, with seeded conditions developing over time. */
export function simulatedHistory(zones: ZoneRow[], now: number, days = 7): Reading[] {
  const step = 15 * 60_000;
  const end = Math.floor(now / step) * step;
  const start = end - days * 24 * 3_600_000;
  const readings: Reading[] = [];
  for (const zone of zones) {
    for (let ts = start; ts < end; ts += step) {
      let condition: SimCondition = "normal";
      let progress = 0;
      const hoursAgo = (now - ts) / 3_600_000;
      if (zone.sim_condition === "leak" && hoursAgo <= 36) { condition = "leak"; progress = Math.min(1, (36 - hoursAgo) / 30); }
      if (zone.sim_condition === "low_moisture" && hoursAgo <= 72) { condition = "low_moisture"; progress = (72 - hoursAgo) / 72; }
      if (zone.sim_condition === "high_ec" && hoursAgo <= 72) { condition = "high_ec"; progress = (72 - hoursAgo) / 72; }
      const values = simulateZone(zone, condition, progress);
      // Moisture rises after the two scheduled cycles (06:00 and 18:00 UAE) and dries out between them.
      const uaeHour = new Date(ts + 4 * 3_600_000).getUTCHours() + new Date(ts).getUTCMinutes() / 60;
      const sinceCycle = Math.min(...[6, 18, 30].map(cycle => (uaeHour - cycle + 24) % 24));
      values.moisture = round(Math.max(0, values.moisture + 2.5 - Math.min(sinceCycle, 12) * 0.4), 1);
      const flowMissing = zone.sim_condition === "sensor_fault" && (hoursAgo <= 6 || (hoursAgo <= 24 && Math.random() < 0.5));
      for (const metric of metrics) {
        const value = values[metric];
        if (value == null || (metric === "flow" && flowMissing)) continue;
        readings.push({ zoneId: zone.id, metric, value, ts, source: "simulated" });
      }
    }
  }
  return readings;
}
