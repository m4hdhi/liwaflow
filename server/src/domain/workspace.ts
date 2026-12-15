import { code, id } from "../lib/ids.js";
import { logActivity, type Ctx, type Role, type SimCondition, type WorkspaceRow, type ZoneRow } from "./context.js";
import { runDetection } from "./engine.js";
import { leakRateLpm, projectImpact } from "./impact.js";
import { insertReadings, simulatedHistory, simulatedTick } from "./telemetry.js";

const DEMO_TTL_MS = 7 * 24 * 3_600_000;

type ZoneSeed = { code: string; crop: string; flow: number; pressure: number; moisture: number; ec: number; condition: SimCondition };

/** Fictional demonstration plantation from docs/PRODUCT.md. Baselines are illustrative, not agronomic targets. */
export const demoZones: ZoneSeed[] = [
  { code: "A", crop: "Medjool", flow: 22, pressure: 2.4, moisture: 28, ec: 2.0, condition: "normal" },
  { code: "B", crop: "Khalas", flow: 24, pressure: 2.3, moisture: 26, ec: 1.9, condition: "normal" },
  { code: "C", crop: "Medjool", flow: 22, pressure: 2.4, moisture: 28, ec: 2.0, condition: "leak" },
  { code: "D", crop: "Barhi", flow: 20, pressure: 2.4, moisture: 27, ec: 2.0, condition: "normal" },
  { code: "E", crop: "Khalas", flow: 18, pressure: 2.1, moisture: 26, ec: 2.2, condition: "low_moisture" },
  { code: "F", crop: "Vegetables", flow: 16, pressure: 2.2, moisture: 29, ec: 1.6, condition: "normal" },
  { code: "G", crop: "Date palms", flow: 22, pressure: 2.3, moisture: 24, ec: 2.1, condition: "high_ec" },
  { code: "H", crop: "New plantation", flow: 15, pressure: 2.2, moisture: 25, ec: 1.8, condition: "sensor_fault" },
];

const demoAssets: Record<string, [code: string, kind: string, name: string][]> = {
  A: [["A-01", "meter", "Flow meter A-01"], ["A-02", "probe", "Soil probe A-02"], ["P-01", "pump", "Main irrigation pump P-01"], ["T-01", "tank", "Storage tank T-01"]],
  B: [["B-01", "meter", "Flow meter B-01"], ["B-02", "filter", "Filter B-02"], ["B-03", "probe", "Soil probe B-03"]],
  C: [["C-01", "meter", "Flow meter C-01"], ["J-04", "joint", "Irrigation joint J-04"], ["C-02", "valve", "Zone valve C-02"], ["C-03", "probe", "Soil probe C-03"]],
  D: [["D-02", "meter", "Flow meter D-02"], ["D-01", "valve", "Valve D-01"], ["D-03", "probe", "Soil probe D-03"]],
  E: [["E-01", "meter", "Flow meter E-01"], ["E-02", "emitter", "Drip line E-02"], ["E-03", "probe", "Soil probe E-03"]],
  F: [["F-02", "meter", "Flow meter F-02"], ["F-01", "emitter", "Drip branch F-01"], ["F-03", "probe", "Soil probe F-03"]],
  G: [["G-01", "meter", "Flow meter G-01"], ["G-02", "probe", "Soil probe G-02"]],
  H: [["H-01", "meter", "Flow meter H-01"], ["H-02", "probe", "Soil probe H-02"]],
};

function insertWorkspace(ctx: Ctx, kind: "demo" | "live", name: string, simulation: boolean, now: number) {
  const workspace: WorkspaceRow = {
    id: id("ws"), kind, name, join_code: code(8), simulation: simulation ? 1 : 0,
    created_at: now, last_active_at: now, expires_at: kind === "demo" ? now + DEMO_TTL_MS : null,
  };
  ctx.db.prepare(`INSERT INTO workspaces (id, kind, name, join_code, simulation, created_at, last_active_at, expires_at)
    VALUES (@id, @kind, @name, @join_code, @simulation, @created_at, @last_active_at, @expires_at)`).run(workspace);
  return workspace;
}

export function insertUser(ctx: Ctx, workspaceId: string, role: Role, name: string, now: number, email: string | null = null, passwordHash: string | null = null) {
  const userId = id("usr");
  ctx.db.prepare("INSERT INTO users (id, workspace_id, role, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(userId, workspaceId, role, name, email, passwordHash, now);
  return userId;
}

function insertZones(ctx: Ctx, workspaceId: string, seeds: ZoneSeed[], now: number) {
  const statement = ctx.db.prepare(`INSERT INTO zones (id, workspace_id, code, crop, minutes_per_cycle, cycles_per_day, baseline_flow, baseline_pressure,
    baseline_moisture, baseline_ec, sim_condition, sim_started_at, position) VALUES (?, ?, ?, ?, 60, 2, ?, ?, ?, ?, ?, ?, ?)`);
  seeds.forEach((zone, index) => statement.run(id("zon"), workspaceId, zone.code, zone.crop, zone.flow, zone.pressure, zone.moisture, zone.ec,
    zone.condition, zone.condition === "normal" ? null : now - 10 * 60_000, index));
  return ctx.db.prepare("SELECT * FROM zones WHERE workspace_id = ? ORDER BY position").all(workspaceId) as ZoneRow[];
}

/** Example verified repair in Zone D so the environmental report shows how a counted intervention looks. Marked as demo seed. */
function seedVerifiedRepair(ctx: Ctx, workspaceId: string, zone: ZoneRow, workerId: string, managerId: string, now: number) {
  const valve = ctx.db.prepare("SELECT id FROM assets WHERE workspace_id = ? AND code = 'D-01'").get(workspaceId) as { id: string };
  const issueId = id("iss");
  const reportedAt = now - 5 * 24 * 3_600_000;
  ctx.db.prepare(`INSERT INTO issues (id, workspace_id, number, zone_id, asset_id, type, title, description, severity, status, reported_by, seeded, created_at, updated_at, verified_at)
    VALUES (?, ?, 1, ?, ?, 'leak', 'Seal leak at valve D-01', 'Example record: worker reported dripping at the valve seal during a scheduled cycle.', 'medium', 'Verified', ?, 1, ?, ?, ?)`)
    .run(issueId, workspaceId, zone.id, valve.id, workerId, reportedAt, now - 4 * 24 * 3_600_000, now - 4 * 24 * 3_600_000);
  const history: [string, string, number][] = [
    ["Reported", "Worker reported dripping at the valve seal.", reportedAt],
    ["Investigating", "Before measurement recorded at the fitting.", reportedAt + 3_600_000],
    ["In repair", "Valve seal replaced.", reportedAt + 2 * 3_600_000],
    ["Awaiting verification", "Repair complete; follow-up measurement pending.", reportedAt + 3 * 3_600_000],
    ["Verified", "Follow-up measured at comparable pressure and valve state.", now - 4 * 24 * 3_600_000],
  ];
  for (const [status, note, at] of history) {
    ctx.db.prepare("INSERT INTO issue_history (issue_id, status, note, actor_id, created_at) VALUES (?, ?, ?, ?, ?)").run(issueId, status, note, status === "Verified" ? managerId : workerId, at);
  }
  const measurement = (phase: "before" | "after", ml: number, at: number) => {
    const measurementId = id("msr");
    ctx.db.prepare(`INSERT INTO measurements (id, workspace_id, issue_id, phase, collected_ml, seconds, rate_lpm, pressure_bar, pump_state, valve_state, notes, recorded_by, created_at)
      VALUES (?, ?, ?, ?, ?, 30, ?, 2.4, 'running', 'open', 'Example record (demo seed).', ?, ?)`)
      .run(measurementId, workspaceId, issueId, phase, ml, leakRateLpm(ml, 30), workerId, at);
    return measurementId;
  };
  const before = measurement("before", 300, reportedAt + 3_600_000);
  const after = measurement("after", 25, now - 4 * 24 * 3_600_000 - 600_000);
  const impact = projectImpact({ before: leakRateLpm(300, 30), after: leakRateLpm(25, 30), minutes: zone.minutes_per_cycle, cycles: zone.cycles_per_day });
  ctx.db.prepare(`INSERT INTO impact_ledger (id, workspace_id, issue_id, zone_id, before_measurement_id, after_measurement_id, before_lpm, after_lpm, minutes_per_cycle,
    cycles_per_day, daily_l, monthly_l, annual_l, reduction_pct, seeded, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`)
    .run(id("imp"), workspaceId, issueId, zone.id, before, after, leakRateLpm(300, 30), leakRateLpm(25, 30), zone.minutes_per_cycle, zone.cycles_per_day,
      impact.daily, impact.monthly, impact.annual, impact.reduction, now - 4 * 24 * 3_600_000);
  const taskId = id("tsk");
  ctx.db.prepare(`INSERT INTO tasks (id, workspace_id, number, issue_id, zone_id, title, instructions, assignee_id, status, created_by, created_at, updated_at, completed_at)
    VALUES (?, ?, 1, ?, ?, 'Repair valve D-01 seal', 'Example record (demo seed).', ?, 'done', ?, ?, ?, ?)`)
    .run(taskId, workspaceId, issueId, zone.id, workerId, managerId, reportedAt, now - 4 * 24 * 3_600_000, now - 4 * 24 * 3_600_000);
}

export function createDemoWorkspace(ctx: Ctx, now = Date.now()) {
  const result = ctx.db.transaction(() => {
    const workspace = insertWorkspace(ctx, "demo", "Liwa demo plantation", true, now);
    ctx.db.prepare("INSERT INTO farms (id, workspace_id, name, location, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(id("frm"), workspace.id, "Liwa demo plantation (fictional)", "Liwa, Al Dhafra · illustrative location", now);
    const managerId = insertUser(ctx, workspace.id, "manager", "Farm manager (demo)", now);
    const workerId = insertUser(ctx, workspace.id, "worker", "Field worker (demo)", now);
    const zones = insertZones(ctx, workspace.id, demoZones, now);
    const assetStatement = ctx.db.prepare("INSERT INTO assets (id, workspace_id, zone_id, code, kind, name) VALUES (?, ?, ?, ?, ?, ?)");
    for (const zone of zones) for (const [assetCode, kind, name] of demoAssets[zone.code] ?? []) assetStatement.run(id("ast"), workspace.id, zone.id, assetCode, kind, name);
    seedVerifiedRepair(ctx, workspace.id, zones.find(zone => zone.code === "D")!, workerId, managerId, now);
    insertReadings(ctx, workspace.id, simulatedHistory(zones, now));
    // A short run of live samples so channels count as current, then the first detection pass.
    for (let step = 4; step >= 0; step--) insertReadings(ctx, workspace.id, simulatedTick(zones, now - step * ctx.config.simulatorIntervalMs));
    return { workspace, managerId, workerId };
  })();
  runDetection(ctx, result.workspace, now);
  logActivity(ctx, result.workspace.id, "workspace.created", "Demo sandbox created with simulated telemetry for 8 fictional zones.", null, now);
  return result;
}

export function createLiveWorkspace(ctx: Ctx, input: { farmName: string; location: string; zoneCount: number; crop: string }, now = Date.now()) {
  const workspace = insertWorkspace(ctx, "live", input.farmName, false, now);
  ctx.db.prepare("INSERT INTO farms (id, workspace_id, name, location, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(id("frm"), workspace.id, input.farmName, input.location, now);
  const seeds: ZoneSeed[] = Array.from({ length: input.zoneCount }, (_, index) => ({
    code: String.fromCharCode(65 + index), crop: input.crop, flow: 20, pressure: 2.3, moisture: 26, ec: 2.0, condition: "normal",
  }));
  insertZones(ctx, workspace.id, seeds, now);
  return workspace;
}

/** Delete expired demo sandboxes and stale sessions. */
export function cleanup(ctx: Ctx, now = Date.now()) {
  const expired = ctx.db.prepare("DELETE FROM workspaces WHERE kind = 'demo' AND expires_at < ?").run(now).changes;
  ctx.db.prepare("DELETE FROM sessions WHERE expires_at < ?").run(now);
  ctx.db.prepare("DELETE FROM share_codes WHERE expires_at < ?").run(now);
  // Keep 15-minute history; thin out high-frequency simulated samples older than 6 hours.
  ctx.db.prepare("DELETE FROM telemetry WHERE source = 'simulated' AND ts < ? AND ts % 900000 != 0").run(now - 6 * 3_600_000);
  return expired;
}
