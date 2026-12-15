import { badRequest, conflict, notFound } from "../lib/errors.js";
import { id } from "../lib/ids.js";
import { logActivity, type Ctx, type UserRow, type ZoneRow } from "./context.js";
import { ruleIssueType } from "./engine.js";
import type { Rule } from "./detection.js";
import { compareConditions, leakRateLpm, projectImpact } from "./impact.js";

export const issueStatuses = ["Reported", "Investigating", "In repair", "Awaiting verification", "Verified", "Needs further repair"] as const;
export type IssueStatus = (typeof issueStatuses)[number];
export const issueTypes = ["leak", "blockage", "sensor_fault", "low_moisture", "high_ec", "other"] as const;
export type IssueType = (typeof issueTypes)[number];

const transitions: Record<IssueStatus, IssueStatus[]> = {
  Reported: ["Investigating", "In repair"],
  Investigating: ["In repair"],
  "In repair": ["Awaiting verification"],
  "Awaiting verification": ["In repair"],
  Verified: [],
  "Needs further repair": ["In repair"],
};

const taskStatusFor: Record<IssueStatus, "open" | "in_progress" | "done"> = {
  Reported: "open",
  Investigating: "in_progress",
  "In repair": "in_progress",
  "Awaiting verification": "in_progress",
  Verified: "done",
  "Needs further repair": "in_progress",
};

const typeLabels: Record<IssueType, string> = {
  leak: "Possible leak", blockage: "Possible blockage", sensor_fault: "Sensor or data fault",
  low_moisture: "Low soil moisture", high_ec: "Elevated soil EC", other: "Field observation",
};

type IssueRow = {
  id: string; workspace_id: string; number: number; zone_id: string; asset_id: string | null; alert_id: string | null; type: IssueType;
  title: string; description: string; severity: string; status: IssueStatus; verification_note: string | null; photo_id: string | null;
  reported_by: string | null; seeded: number; created_at: number; updated_at: number; verified_at: number | null;
};

type MeasurementRow = {
  id: string; phase: "before" | "after"; collected_ml: number; seconds: number; rate_lpm: number; pressure_bar: number | null;
  pump_state: string; valve_state: string; notes: string; photo_id: string | null; recorded_by: string | null; created_at: number;
};

function nextNumber(ctx: Ctx, table: "issues" | "tasks", workspaceId: string) {
  return ((ctx.db.prepare(`SELECT MAX(number) FROM ${table} WHERE workspace_id = ?`).pluck().get(workspaceId) as number | null) ?? 0) + 1;
}

function loadIssue(ctx: Ctx, workspaceId: string, issueId: string) {
  const issue = ctx.db.prepare("SELECT * FROM issues WHERE id = ? AND workspace_id = ?").get(issueId, workspaceId) as IssueRow | undefined;
  if (!issue) throw notFound("Issue");
  return issue;
}

function zoneOf(ctx: Ctx, zoneId: string) {
  return ctx.db.prepare("SELECT * FROM zones WHERE id = ?").get(zoneId) as ZoneRow;
}

function defaultAssignee(ctx: Ctx, workspaceId: string) {
  return (ctx.db.prepare("SELECT id FROM users WHERE workspace_id = ? AND role = 'worker' ORDER BY created_at LIMIT 1").pluck().get(workspaceId) as string | undefined) ?? null;
}

function taskInstructions(type: IssueType, assetName: string | null, suggestion?: string) {
  const target = assetName ?? "the zone";
  const steps: Record<IssueType, string> = {
    leak: `1. Confirm pump and valve state and note line pressure.\n2. Inspect ${target}. Collect any leakage in a measuring cup for a timed interval and record the before measurement.\n3. Repair, then repeat the measurement under comparable conditions to verify.`,
    blockage: `1. Check filter condition and valve position at ${target}.\n2. Compare upstream and downstream pressure.\n3. Clean or open the restriction and record what you found.`,
    sensor_fault: `1. Check ${target}: battery, wiring, signal and timestamps.\n2. Confirm the reading independently in the field.\n3. Record whether the channel passes a repeat check.`,
    low_moisture: `1. Check emitter coverage and wetting pattern near ${target}.\n2. Confirm moisture at a representative location.\n3. Review with the irrigation lead before changing schedules.`,
    high_ec: `1. Check calibration of ${target}.\n2. Arrange representative soil and irrigation-water samples.\n3. Review results with an agronomist before changing irrigation.`,
    other: `Inspect ${target} and record what you observe.`,
  };
  return suggestion ? `${suggestion}\n\n${steps[type]}` : steps[type];
}

function addHistory(ctx: Ctx, issueId: string, status: string, note: string, actorId: string | null, now: number) {
  ctx.db.prepare("INSERT INTO issue_history (issue_id, status, note, actor_id, created_at) VALUES (?, ?, ?, ?, ?)").run(issueId, status, note, actorId, now);
}

function insertIssueWithTask(ctx: Ctx, user: UserRow, input: {
  zone: ZoneRow; assetId: string | null; alertId: string | null; type: IssueType; title: string; description: string; severity: string;
  photoId: string | null; assigneeId: string | null; suggestion?: string; note: string;
}, now: number) {
  const issueId = id("iss");
  const number = nextNumber(ctx, "issues", user.workspace_id);
  ctx.db.prepare(`INSERT INTO issues (id, workspace_id, number, zone_id, asset_id, alert_id, type, title, description, severity, status, photo_id, reported_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Reported', ?, ?, ?, ?)`)
    .run(issueId, user.workspace_id, number, input.zone.id, input.assetId, input.alertId, input.type, input.title, input.description, input.severity, input.photoId, user.id, now, now);
  addHistory(ctx, issueId, "Reported", input.note, user.id, now);
  const assetName = input.assetId ? (ctx.db.prepare("SELECT name FROM assets WHERE id = ?").pluck().get(input.assetId) as string) : null;
  const taskTitle = input.type === "leak" ? `Inspect ${assetName ?? `Zone ${input.zone.code}`} and measure leakage` : `${typeLabels[input.type]}: check ${assetName ?? `Zone ${input.zone.code}`}`;
  ctx.db.prepare(`INSERT INTO tasks (id, workspace_id, number, issue_id, zone_id, title, instructions, assignee_id, status, created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`)
    .run(id("tsk"), user.workspace_id, nextNumber(ctx, "tasks", user.workspace_id), issueId, input.zone.id, taskTitle,
      taskInstructions(input.type, assetName, input.suggestion), input.assigneeId ?? defaultAssignee(ctx, user.workspace_id), user.id, now, now);
  logActivity(ctx, user.workspace_id, "issue.reported", `Issue #${number} reported in Zone ${input.zone.code}: ${input.title}.`, user.id, now);
  ctx.bus.publish(user.workspace_id, "issues.changed", { issueId });
  return issueId;
}

export function createIssueFromAlert(ctx: Ctx, user: UserRow, alertId: string, input: { assigneeId?: string | null; note?: string }, now = Date.now()) {
  return ctx.db.transaction(() => {
    const alert = ctx.db.prepare("SELECT * FROM alerts WHERE id = ? AND workspace_id = ?").get(alertId, user.workspace_id) as
      { id: string; zone_id: string; asset_id: string | null; rule: Rule; severity: string; status: string; title: string; summary: string; suggestion: string; issue_id: string | null } | undefined;
    if (!alert) throw notFound("Alert");
    if (alert.issue_id) throw conflict("This alert already has an issue.", "already_converted");
    if (alert.status === "resolved") throw conflict("This alert has already resolved.", "alert_resolved");
    if (input.assigneeId) assertWorkspaceUser(ctx, user.workspace_id, input.assigneeId);
    const issueId = insertIssueWithTask(ctx, user, {
      zone: zoneOf(ctx, alert.zone_id), assetId: alert.asset_id, alertId: alert.id, type: ruleIssueType[alert.rule] as IssueType,
      title: alert.title, description: alert.summary, severity: alert.severity, photoId: null, assigneeId: input.assigneeId ?? null,
      suggestion: alert.suggestion, note: input.note?.trim() || "Created from a rule-based alert. Field confirmation required.",
    }, now);
    ctx.db.prepare("UPDATE alerts SET status = 'converted', issue_id = ?, updated_at = ? WHERE id = ?").run(issueId, now, alert.id);
    ctx.bus.publish(user.workspace_id, "alerts.changed", { alertId });
    return issueId;
  })();
}

export function reportIssue(ctx: Ctx, user: UserRow, input: { zoneCode: string; assetCode?: string | null; type: IssueType; title?: string; description: string; photoId?: string | null }, now = Date.now()) {
  return ctx.db.transaction(() => {
    const zone = ctx.db.prepare("SELECT * FROM zones WHERE workspace_id = ? AND code = ?").get(user.workspace_id, input.zoneCode) as ZoneRow | undefined;
    if (!zone) throw notFound("Zone");
    let assetId: string | null = null;
    if (input.assetCode) {
      assetId = (ctx.db.prepare("SELECT id FROM assets WHERE workspace_id = ? AND code = ?").pluck().get(user.workspace_id, input.assetCode) as string | undefined) ?? null;
      if (!assetId) throw notFound("Asset");
    }
    if (input.photoId) assertUpload(ctx, user.workspace_id, input.photoId);
    return insertIssueWithTask(ctx, user, {
      zone, assetId, alertId: null, type: input.type, title: input.title?.trim() || typeLabels[input.type], description: input.description,
      severity: "medium", photoId: input.photoId ?? null, assigneeId: user.role === "worker" ? user.id : null, note: "Reported from the field.",
    }, now);
  })();
}

function assertWorkspaceUser(ctx: Ctx, workspaceId: string, userId: string) {
  if (!ctx.db.prepare("SELECT 1 FROM users WHERE id = ? AND workspace_id = ?").get(userId, workspaceId)) throw notFound("Assignee");
}

function assertUpload(ctx: Ctx, workspaceId: string, uploadId: string) {
  if (!ctx.db.prepare("SELECT 1 FROM uploads WHERE id = ? AND workspace_id = ?").get(uploadId, workspaceId)) throw notFound("Photo");
}

function setStatus(ctx: Ctx, issue: IssueRow, status: IssueStatus, note: string, actorId: string | null, now: number, extra: { verificationNote?: string | null } = {}) {
  ctx.db.prepare("UPDATE issues SET status = ?, updated_at = ?, verified_at = ?, verification_note = COALESCE(?, verification_note) WHERE id = ?")
    .run(status, now, status === "Verified" ? now : null, extra.verificationNote ?? null, issue.id);
  addHistory(ctx, issue.id, status, note, actorId, now);
  const taskStatus = taskStatusFor[status];
  ctx.db.prepare("UPDATE tasks SET status = ?, updated_at = ?, completed_at = ? WHERE issue_id = ? AND status != 'cancelled'")
    .run(taskStatus, now, taskStatus === "done" ? now : null, issue.id);
  ctx.bus.publish(issue.workspace_id, "issues.changed", { issueId: issue.id, status });
}

/** Simulated repair effect: once a repair is complete, the demo zone's injected condition clears and readings recover. */
function clearSimulatedCondition(ctx: Ctx, issue: IssueRow, now: number) {
  const workspace = ctx.db.prepare("SELECT simulation FROM workspaces WHERE id = ?").get(issue.workspace_id) as { simulation: number };
  if (!workspace.simulation) return;
  const conditionFor: Partial<Record<IssueType, string>> = { leak: "leak", blockage: "blockage", sensor_fault: "sensor_fault", low_moisture: "low_moisture", high_ec: "high_ec" };
  const condition = conditionFor[issue.type];
  if (!condition) return;
  ctx.db.prepare("UPDATE zones SET sim_condition = 'normal', sim_started_at = ? WHERE id = ? AND sim_condition = ?").run(now, issue.zone_id, condition);
}

export function transitionIssue(ctx: Ctx, user: UserRow, issueId: string, to: IssueStatus, note = "", now = Date.now()) {
  return ctx.db.transaction(() => {
    const issue = loadIssue(ctx, user.workspace_id, issueId);
    if (!transitions[issue.status].includes(to)) throw conflict(`An issue that is ${issue.status} cannot move to ${to}.`, "invalid_transition");
    if (to === "Awaiting verification" && issue.type === "leak" && !latestMeasurement(ctx, issue.id, "before")) {
      throw conflict("Record a before measurement at the fitting before marking the repair complete.", "before_measurement_required");
    }
    setStatus(ctx, issue, to, note.trim() || defaultNote(to), user.id, now);
    if (to === "Awaiting verification") clearSimulatedCondition(ctx, issue, now);
    const zone = zoneOf(ctx, issue.zone_id);
    logActivity(ctx, user.workspace_id, "issue.status", `Issue #${issue.number} (Zone ${zone.code}) moved to ${to}.`, user.id, now);
    return getIssue(ctx, user.workspace_id, issue.id);
  })();
}

function defaultNote(status: IssueStatus) {
  return {
    Reported: "Issue reported.", Investigating: "Field investigation started.", "In repair": "Repair started.",
    "Awaiting verification": "Repair complete; follow-up measurement pending.", Verified: "Verified.", "Needs further repair": "Further repair needed.",
  }[status];
}

function latestMeasurement(ctx: Ctx, issueId: string, phase: "before" | "after") {
  return ctx.db.prepare("SELECT * FROM measurements WHERE issue_id = ? AND phase = ? ORDER BY created_at DESC, rowid DESC LIMIT 1").get(issueId, phase) as MeasurementRow | undefined;
}

export type MeasurementInput = {
  phase: "before" | "after"; collectedMl: number; seconds: number; pressureBar?: number | null;
  pumpState: string; valveState: string; notes?: string; photoId?: string | null;
};

export function addMeasurement(ctx: Ctx, user: UserRow, issueId: string, input: MeasurementInput, now = Date.now()) {
  return ctx.db.transaction(() => {
    const issue = loadIssue(ctx, user.workspace_id, issueId);
    if (issue.status === "Verified") throw conflict("This issue is already verified.", "issue_verified");
    if (input.phase === "before" && !["Reported", "Investigating", "In repair"].includes(issue.status)) {
      throw conflict("Before measurements are recorded before the repair is complete.", "invalid_phase");
    }
    if (input.phase === "after" && issue.status !== "Awaiting verification") {
      throw conflict("Mark the repair complete before recording the follow-up measurement.", "invalid_phase");
    }
    let rate: number;
    try { rate = leakRateLpm(input.collectedMl, input.seconds); } catch (error) { throw badRequest((error as Error).message, "invalid_measurement"); }
    if (input.photoId) assertUpload(ctx, user.workspace_id, input.photoId);
    const measurementId = id("msr");
    ctx.db.prepare(`INSERT INTO measurements (id, workspace_id, issue_id, phase, collected_ml, seconds, rate_lpm, pressure_bar, pump_state, valve_state, notes, photo_id, recorded_by, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(measurementId, user.workspace_id, issue.id, input.phase, input.collectedMl, input.seconds, rate, input.pressureBar ?? null,
        input.pumpState, input.valveState, input.notes?.trim() ?? "", input.photoId ?? null, user.id, now);
    addHistory(ctx, issue.id, issue.status, `${input.phase === "before" ? "Before" : "Follow-up"} measurement: ${rate.toFixed(2)} L/min (${input.collectedMl} mL in ${input.seconds} s).`, user.id, now);
    if (input.phase === "before" && issue.status === "Reported") setStatus(ctx, issue, "Investigating", "Field investigation started with a before measurement.", user.id, now);
    ctx.bus.publish(user.workspace_id, "issues.changed", { issueId: issue.id });
    const zone = zoneOf(ctx, issue.zone_id);
    logActivity(ctx, user.workspace_id, "measurement.recorded", `Zone ${zone.code}, issue #${issue.number}: ${input.phase} measurement ${rate.toFixed(2)} L/min.`, user.id, now);
    return { id: measurementId, rateLpm: rate };
  })();
}

export type VerificationOutcome =
  | { outcome: "verified"; impact: ReturnType<typeof projectImpact> | null }
  | { outcome: "provisional"; reasons: string[] }
  | { outcome: "needs_further_repair"; increaseLpm: number };

export function verifyIssue(ctx: Ctx, user: UserRow, issueId: string, note = "", now = Date.now()): VerificationOutcome & { issue: ReturnType<typeof getIssue> } {
  return ctx.db.transaction(() => {
    const issue = loadIssue(ctx, user.workspace_id, issueId);
    if (issue.status !== "Awaiting verification") throw conflict("Only an issue awaiting verification can be verified.", "invalid_transition");
    const zone = zoneOf(ctx, issue.zone_id);
    if (issue.type !== "leak") {
      if (!note.trim()) throw badRequest("Describe the field check that confirms the fix.", "note_required");
      setStatus(ctx, issue, "Verified", note.trim(), user.id, now);
      logActivity(ctx, user.workspace_id, "issue.verified", `Issue #${issue.number} (Zone ${zone.code}) verified by field check. No water savings claimed.`, user.id, now);
      return { outcome: "verified" as const, impact: null, issue: getIssue(ctx, user.workspace_id, issue.id) };
    }
    const before = latestMeasurement(ctx, issue.id, "before");
    const after = latestMeasurement(ctx, issue.id, "after");
    if (!before) throw conflict("A before measurement is required.", "before_measurement_required");
    if (!after) throw conflict("Record the follow-up measurement first.", "after_measurement_required");
    const farm = ctx.db.prepare("SELECT verification_pressure_tolerance_bar FROM farms WHERE workspace_id = ?").pluck().get(user.workspace_id) as number;
    const comparison = compareConditions(
      { pressureBar: before.pressure_bar, pumpState: before.pump_state, valveState: before.valve_state },
      { pressureBar: after.pressure_bar, pumpState: after.pump_state, valveState: after.valve_state }, farm);
    if (!comparison.comparable) {
      const reason = `Provisional: measurements are not comparable. ${comparison.reasons.join(" ")}`;
      ctx.db.prepare("UPDATE issues SET verification_note = ?, updated_at = ? WHERE id = ?").run(reason, now, issue.id);
      addHistory(ctx, issue.id, issue.status, reason, user.id, now);
      ctx.bus.publish(user.workspace_id, "issues.changed", { issueId: issue.id });
      return { outcome: "provisional" as const, reasons: comparison.reasons, issue: getIssue(ctx, user.workspace_id, issue.id) };
    }
    if (after.rate_lpm >= before.rate_lpm) {
      const increase = after.rate_lpm - before.rate_lpm;
      const message = increase > 0
        ? `Leakage increased by ${increase.toFixed(2)} L/min after the repair (increased loss, not savings).`
        : "Leakage is unchanged after the repair. No reduction measured.";
      setStatus(ctx, issue, "Needs further repair", message, user.id, now, { verificationNote: message });
      logActivity(ctx, user.workspace_id, "issue.needs_repair", `Issue #${issue.number} (Zone ${zone.code}) needs further repair.`, user.id, now);
      return { outcome: "needs_further_repair" as const, increaseLpm: increase, issue: getIssue(ctx, user.workspace_id, issue.id) };
    }
    const impact = projectImpact({ before: before.rate_lpm, after: after.rate_lpm, minutes: zone.minutes_per_cycle, cycles: zone.cycles_per_day });
    const message = `Verified under comparable conditions: ${before.rate_lpm.toFixed(2)} → ${after.rate_lpm.toFixed(2)} L/min. ${after.rate_lpm > 0
      ? `Residual leakage ${after.rate_lpm.toFixed(2)} L/min remains.` : "No leak was measured after the repair."}`;
    setStatus(ctx, issue, "Verified", note.trim() ? `${message} ${note.trim()}` : message, user.id, now, { verificationNote: message });
    ctx.db.prepare(`INSERT OR IGNORE INTO impact_ledger (id, workspace_id, issue_id, zone_id, before_measurement_id, after_measurement_id, before_lpm, after_lpm,
      minutes_per_cycle, cycles_per_day, daily_l, monthly_l, annual_l, reduction_pct, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id("imp"), user.workspace_id, issue.id, zone.id, before.id, after.id, before.rate_lpm, after.rate_lpm, zone.minutes_per_cycle, zone.cycles_per_day,
        impact.daily, impact.monthly, impact.annual, impact.reduction, now);
    logActivity(ctx, user.workspace_id, "issue.verified", `Issue #${issue.number} (Zone ${zone.code}) verified: projected ${Math.round(impact.daily)} L/day avoided leakage.`, user.id, now);
    ctx.bus.publish(user.workspace_id, "impact.changed", { issueId: issue.id });
    return { outcome: "verified" as const, impact, issue: getIssue(ctx, user.workspace_id, issue.id) };
  })();
}

export function serializeIssue(ctx: Ctx, issue: IssueRow) {
  const zone = zoneOf(ctx, issue.zone_id);
  const asset = issue.asset_id ? ctx.db.prepare("SELECT code, name, kind FROM assets WHERE id = ?").get(issue.asset_id) as { code: string; name: string; kind: string } : null;
  const before = latestMeasurement(ctx, issue.id, "before");
  const after = latestMeasurement(ctx, issue.id, "after");
  return {
    id: issue.id, number: issue.number, zone: zone.code, crop: zone.crop, asset, alertId: issue.alert_id, type: issue.type, typeLabel: typeLabels[issue.type],
    title: issue.title, description: issue.description, severity: issue.severity, status: issue.status, verificationNote: issue.verification_note,
    photoId: issue.photo_id, seeded: issue.seeded === 1, createdAt: issue.created_at, updatedAt: issue.updated_at, verifiedAt: issue.verified_at,
    latestBeforeLpm: before?.rate_lpm ?? null, latestAfterLpm: after?.rate_lpm ?? null,
  };
}

export function listIssues(ctx: Ctx, workspaceId: string) {
  const rows = ctx.db.prepare("SELECT * FROM issues WHERE workspace_id = ? ORDER BY updated_at DESC").all(workspaceId) as IssueRow[];
  return rows.map(row => serializeIssue(ctx, row));
}

export function getIssue(ctx: Ctx, workspaceId: string, issueId: string) {
  const issue = loadIssue(ctx, workspaceId, issueId);
  const history = ctx.db.prepare(`SELECT h.status, h.note, h.created_at AS at, u.name AS actor FROM issue_history h LEFT JOIN users u ON u.id = h.actor_id
    WHERE h.issue_id = ? ORDER BY h.created_at, h.id`).all(issue.id);
  const measurements = (ctx.db.prepare(`SELECT m.*, u.name AS recorded_by_name FROM measurements m LEFT JOIN users u ON u.id = m.recorded_by
    WHERE m.issue_id = ? ORDER BY m.created_at`).all(issue.id) as (MeasurementRow & { recorded_by_name: string | null })[]).map(row => ({
    id: row.id, phase: row.phase, collectedMl: row.collected_ml, seconds: row.seconds, rateLpm: row.rate_lpm, pressureBar: row.pressure_bar,
    pumpState: row.pump_state, valveState: row.valve_state, notes: row.notes, photoId: row.photo_id, recordedBy: row.recorded_by_name, createdAt: row.created_at,
  }));
  const tasks = ctx.db.prepare(`SELECT t.id, t.number, t.title, t.status, u.name AS assignee FROM tasks t LEFT JOIN users u ON u.id = t.assignee_id WHERE t.issue_id = ?`).all(issue.id);
  const impact = ctx.db.prepare("SELECT before_lpm, after_lpm, daily_l, monthly_l, annual_l, reduction_pct, seeded, created_at FROM impact_ledger WHERE issue_id = ?").get(issue.id) as
    { before_lpm: number; after_lpm: number; daily_l: number; monthly_l: number; annual_l: number; reduction_pct: number | null; seeded: number; created_at: number } | undefined;
  const zone = zoneOf(ctx, issue.zone_id);
  return {
    ...serializeIssue(ctx, issue), history, measurements, tasks,
    schedule: { minutesPerCycle: zone.minutes_per_cycle, cyclesPerDay: zone.cycles_per_day },
    impact: impact ? {
      beforeLpm: impact.before_lpm, afterLpm: impact.after_lpm, dailyL: impact.daily_l, monthlyL: impact.monthly_l, annualL: impact.annual_l,
      reductionPct: impact.reduction_pct, projection: true, seeded: impact.seeded === 1, createdAt: impact.created_at,
    } : null,
  };
}
