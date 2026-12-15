import type { Ctx, WorkspaceRow, ZoneRow } from "./domain/context.js";
import { runDetection } from "./domain/engine.js";
import { insertReadings, simulatedTick } from "./domain/telemetry.js";
import { cleanup } from "./domain/workspace.js";

const ACTIVE_WINDOW_MS = 30 * 60_000;

/** One simulator pass: readings for every active demo workspace, then detection. */
export function simulatorTick(ctx: Ctx, now = Date.now()) {
  const workspaces = ctx.db.prepare("SELECT * FROM workspaces WHERE simulation = 1 AND last_active_at >= ? AND (expires_at IS NULL OR expires_at > ?)")
    .all(now - ACTIVE_WINDOW_MS, now) as WorkspaceRow[];
  for (const workspace of workspaces) {
    const zones = ctx.db.prepare("SELECT * FROM zones WHERE workspace_id = ? ORDER BY position").all(workspace.id) as ZoneRow[];
    const readings = simulatedTick(zones, now);
    insertReadings(ctx, workspace.id, readings);
    const codeOf = new Map(zones.map(zone => [zone.id, zone.code]));
    ctx.bus.publish(workspace.id, "telemetry", {
      at: now, simulated: true,
      readings: readings.map(reading => ({ zone: codeOf.get(reading.zoneId), metric: reading.metric, value: reading.value, source: reading.source })),
    });
    runDetection(ctx, workspace, now);
  }
  return workspaces.length;
}

export function startBackgroundJobs(ctx: Ctx) {
  const tick = setInterval(() => {
    try { simulatorTick(ctx); } catch (error) { console.error("simulator tick failed", error); }
  }, ctx.config.simulatorIntervalMs);
  const sweep = setInterval(() => {
    try { cleanup(ctx); } catch (error) { console.error("cleanup failed", error); }
  }, 15 * 60_000);
  tick.unref();
  sweep.unref();
  return () => { clearInterval(tick); clearInterval(sweep); };
}
