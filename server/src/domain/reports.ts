import { notFound } from "../lib/errors.js";
import type { Ctx, WorkspaceRow, ZoneRow } from "./context.js";
import { metricInfo, metrics, type Metric } from "./detection.js";
import { thresholdsFor } from "./engine.js";
import { listIssues } from "./issues.js";
import { conditionProgress } from "./telemetry.js";

const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

type AlertRow = {
  id: string; zone_id: string; asset_id: string | null; rule: string; severity: string; status: string; title: string; summary: string;
  evidence: string; suggestion: string; issue_id: string | null; opened_at: number; updated_at: number; resolved_at: number | null;
};

export function serializeAlert(ctx: Ctx, row: AlertRow) {
  const zone = ctx.db.prepare("SELECT code, crop FROM zones WHERE id = ?").get(row.zone_id) as { code: string; crop: string };
  const asset = row.asset_id ? ctx.db.prepare("SELECT code, name, kind FROM assets WHERE id = ?").get(row.asset_id) as { code: string; name: string; kind: string } : null;
  return {
    id: row.id, zone: zone.code, crop: zone.crop, asset, rule: row.rule, severity: row.severity, status: row.status, title: row.title, summary: row.summary,
    evidence: JSON.parse(row.evidence), suggestion: row.suggestion, issueId: row.issue_id, openedAt: row.opened_at, updatedAt: row.updated_at, resolvedAt: row.resolved_at,
    method: "Rule-based comparison with zone baselines. A possible cause, not a diagnosis.",
  };
}

export function listAlerts(ctx: Ctx, workspaceId: string, scope: "active" | "all" = "active") {
  const rows = ctx.db.prepare(`SELECT * FROM alerts WHERE workspace_id = ? ${scope === "active" ? "AND status IN ('open', 'acknowledged')" : ""}
    ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'acknowledged' THEN 1 ELSE 2 END, opened_at DESC LIMIT 200`).all(workspaceId) as AlertRow[];
  return rows.map(row => serializeAlert(ctx, row));
}

export function listTasks(ctx: Ctx, workspaceId: string, assigneeId?: string) {
  return ctx.db.prepare(`SELECT t.id, t.number, t.title, t.instructions, t.status, t.created_at AS createdAt, t.updated_at AS updatedAt, t.completed_at AS completedAt,
      t.issue_id AS issueId, z.code AS zone, u.id AS assigneeId, u.name AS assignee, i.status AS issueStatus, i.number AS issueNumber, i.type AS issueType
    FROM tasks t LEFT JOIN zones z ON z.id = t.zone_id LEFT JOIN users u ON u.id = t.assignee_id LEFT JOIN issues i ON i.id = t.issue_id
    WHERE t.workspace_id = ? ${assigneeId ? "AND (t.assignee_id = ? OR t.assignee_id IS NULL)" : ""}
    ORDER BY CASE t.status WHEN 'in_progress' THEN 0 WHEN 'open' THEN 1 WHEN 'done' THEN 2 ELSE 3 END, t.updated_at DESC LIMIT 200`)
    .all(...(assigneeId ? [workspaceId, assigneeId] : [workspaceId]));
}

function latest(ctx: Ctx, zoneId: string, metric: Metric) {
  return ctx.db.prepare("SELECT ts, value, source FROM telemetry WHERE zone_id = ? AND metric = ? ORDER BY ts DESC LIMIT 1").get(zoneId, metric) as
    { ts: number; value: number; source: string } | undefined;
}

function spark(ctx: Ctx, zoneId: string, metric: Metric, limit = 30) {
  return (ctx.db.prepare("SELECT ts, value FROM telemetry WHERE zone_id = ? AND metric = ? ORDER BY ts DESC LIMIT ?").all(zoneId, metric, limit) as { ts: number; value: number }[]).reverse();
}

/** Zone state for the Digital Farm Twin: latest readings with freshness, baselines, alerts, issues, assets and history. */
export function zonesView(ctx: Ctx, workspace: WorkspaceRow, now = Date.now()) {
  const zones = ctx.db.prepare("SELECT * FROM zones WHERE workspace_id = ? ORDER BY position").all(workspace.id) as ZoneRow[];
  const { staleMs } = thresholdsFor(ctx, workspace);
  const issues = listIssues(ctx, workspace.id);
  const alerts = listAlerts(ctx, workspace.id);
  return zones.map(zone => {
    const baselines: Record<Metric, number> = { flow: zone.baseline_flow, pressure: zone.baseline_pressure, moisture: zone.baseline_moisture, ec: zone.baseline_ec };
    const readings = Object.fromEntries(metrics.map(metric => {
      const sample = latest(ctx, zone.id, metric);
      const age = sample ? now - sample.ts : null;
      return [metric, {
        value: sample?.value ?? null, at: sample?.ts ?? null, source: sample?.source ?? null, unit: metricInfo[metric].unit, baseline: baselines[metric],
        freshness: !sample ? "missing" : age! <= staleMs ? "current" : "stale",
        series: spark(ctx, zone.id, metric),
      }];
    }));
    const assets = ctx.db.prepare("SELECT code, kind, name FROM assets WHERE zone_id = ? ORDER BY code").all(zone.id);
    const devices = ctx.db.prepare("SELECT id, name, last_seen_at AS lastSeenAt FROM devices WHERE zone_id = ?").all(zone.id);
    const zoneIssues = issues.filter(issue => issue.zone === zone.code);
    const zoneAlerts = alerts.filter(alert => alert.zone === zone.code);
    return {
      code: zone.code, crop: zone.crop, schedule: { minutesPerCycle: zone.minutes_per_cycle, cyclesPerDay: zone.cycles_per_day }, baselines, readings,
      alerts: zoneAlerts.map(alert => ({ id: alert.id, title: alert.title, severity: alert.severity, rule: alert.rule })),
      openIssues: zoneIssues.filter(issue => issue.status !== "Verified").map(issue => ({ id: issue.id, number: issue.number, title: issue.title, status: issue.status })),
      verifiedRepairs: zoneIssues.filter(issue => issue.status === "Verified").length,
      history: zoneIssues.slice(0, 6).map(issue => ({ id: issue.id, number: issue.number, title: issue.title, status: issue.status, at: issue.updatedAt })),
      assets, devices,
      simulation: workspace.simulation ? { condition: zone.sim_condition, progress: round(conditionProgress(zone, now)) } : null,
    };
  });
}

export function telemetrySeries(ctx: Ctx, workspaceId: string, zoneCode: string, metric: Metric, hours: number, now = Date.now()) {
  const zone = ctx.db.prepare("SELECT id, code FROM zones WHERE workspace_id = ? AND code = ?").get(workspaceId, zoneCode) as { id: string; code: string } | undefined;
  if (!zone) throw notFound("Zone");
  const since = now - hours * 3_600_000;
  const bucketMs = hours <= 1 ? 0 : hours <= 6 ? 60_000 : hours <= 48 ? 15 * 60_000 : 60 * 60_000;
  const points = bucketMs
    ? ctx.db.prepare(`SELECT (ts / ?) * ? AS ts, ROUND(AVG(value), 3) AS value, COUNT(*) AS n FROM telemetry WHERE zone_id = ? AND metric = ? AND ts >= ? GROUP BY ts / ? ORDER BY ts`)
      .all(bucketMs, bucketMs, zone.id, metric, since, bucketMs)
    : ctx.db.prepare("SELECT ts, value, 1 AS n FROM telemetry WHERE zone_id = ? AND metric = ? AND ts >= ? ORDER BY ts").all(zone.id, metric, since);
  return { zone: zone.code, metric, unit: metricInfo[metric].unit, bucketMs, points };
}

/** Planned vs observed daily water volume: mean cycle flow × scheduled minutes, per UAE calendar day. */
export function waterBudget(ctx: Ctx, workspaceId: string, days = 7, now = Date.now()) {
  const zones = ctx.db.prepare("SELECT id, code, baseline_flow, minutes_per_cycle, cycles_per_day FROM zones WHERE workspace_id = ?").all(workspaceId) as
    { id: string; code: string; baseline_flow: number; minutes_per_cycle: number; cycles_per_day: number }[];
  const offset = 4 * 3_600_000;
  const startDay = Math.floor((now + offset) / 86_400_000) - (days - 1);
  const rows = ctx.db.prepare(`SELECT zone_id, CAST((ts + ?) / 86400000 AS INTEGER) AS day, AVG(value) AS flow FROM telemetry
    WHERE workspace_id = ? AND metric = 'flow' AND ts >= ? GROUP BY zone_id, day`).all(offset, workspaceId, startDay * 86_400_000 - offset) as { zone_id: string; day: number; flow: number }[];
  const planned = zones.reduce((sum, zone) => sum + zone.baseline_flow * zone.minutes_per_cycle * zone.cycles_per_day, 0) / 1000;
  const result = [];
  for (let day = startDay; day <= startDay + days - 1; day++) {
    const dayRows = rows.filter(row => row.day === day);
    const observed = dayRows.reduce((sum, row) => {
      const zone = zones.find(item => item.id === row.zone_id)!;
      return sum + row.flow * zone.minutes_per_cycle * zone.cycles_per_day;
    }, 0) / 1000;
    const date = new Date(day * 86_400_000);
    result.push({
      date: date.toISOString().slice(0, 10), label: date.toLocaleDateString("en-AE", { weekday: "short", timeZone: "UTC" }),
      plannedM3: round(planned), observedM3: dayRows.length ? round(observed) : null, zonesReporting: dayRows.length, zones: zones.length,
      partialDay: day === startDay + days - 1,
    });
  }
  return { method: "Estimated from mean flow during scheduled cycles × scheduled minutes. Not a metered well volume.", days: result };
}

export function environmentReport(ctx: Ctx, workspace: WorkspaceRow, now = Date.now()) {
  const ledger = ctx.db.prepare(`SELECT l.*, z.code AS zone, i.number, i.title FROM impact_ledger l JOIN zones z ON z.id = l.zone_id JOIN issues i ON i.id = l.issue_id
    WHERE l.workspace_id = ? ORDER BY l.created_at DESC`).all(workspace.id) as
    { issue_id: string; zone: string; number: number; title: string; before_lpm: number; after_lpm: number; minutes_per_cycle: number; cycles_per_day: number;
      daily_l: number; monthly_l: number; annual_l: number; reduction_pct: number | null; seeded: number; created_at: number }[];
  const totals = ledger.reduce((sum, row) => ({ dailyL: sum.dailyL + row.daily_l, monthlyL: sum.monthlyL + row.monthly_l, annualL: sum.annualL + row.annual_l }),
    { dailyL: 0, monthlyL: 0, annualL: 0 });
  const issues = listIssues(ctx, workspace.id);
  const pending = issues.filter(issue => ["In repair", "Awaiting verification", "Needs further repair"].includes(issue.status));
  const zones = zonesView(ctx, workspace, now);
  return {
    generatedAt: now,
    farm: ctx.db.prepare("SELECT name, location FROM farms WHERE workspace_id = ?").get(workspace.id),
    verifiedInterventions: ledger.map(row => ({
      issueId: row.issue_id, issueNumber: row.number, title: row.title, zone: row.zone, beforeLpm: round(row.before_lpm, 3), afterLpm: round(row.after_lpm, 3),
      residualLpm: round(row.after_lpm, 3), schedule: `${row.minutes_per_cycle} min × ${row.cycles_per_day}/day`, dailyL: round(row.daily_l, 1), monthlyL: round(row.monthly_l),
      annualL: round(row.annual_l), annualM3: round(row.annual_l / 1000), reductionPct: row.reduction_pct == null ? null : round(row.reduction_pct, 1),
      seeded: row.seeded === 1, verifiedAt: row.created_at,
    })),
    totals: { count: ledger.length, dailyL: round(totals.dailyL, 1), monthlyL: round(totals.monthlyL), annualL: round(totals.annualL), annualM3: round(totals.annualL / 1000) },
    pendingVerification: pending.map(issue => ({ id: issue.id, number: issue.number, zone: issue.zone, title: issue.title, status: issue.status })),
    openIssues: issues.filter(issue => issue.status !== "Verified").length,
    dataQuality: zones.map(zone => ({
      zone: zone.code,
      channels: Object.fromEntries(metrics.map(metric => [metric, zone.readings[metric].freshness])),
    })),
    methodology: [
      "Each verified intervention is counted once, from a before and a follow-up measurement at the fitting under comparable pressure, pump and valve state.",
      "Projections assume an unchanged schedule and persistent repair effectiveness. Residual leakage remains and is not counted as saved.",
      "Projected avoided leakage is not a measured annual saving at the well and does not represent total farm water use.",
    ],
    simulated: workspace.kind === "demo",
  };
}

export function overview(ctx: Ctx, workspace: WorkspaceRow, now = Date.now()) {
  const issues = listIssues(ctx, workspace.id);
  const alerts = listAlerts(ctx, workspace.id);
  const report = environmentReport(ctx, workspace, now);
  const budget = waterBudget(ctx, workspace.id, 7, now);
  const today = budget.days.at(-1)!;
  const byStatus = Object.fromEntries(["Reported", "Investigating", "In repair", "Awaiting verification", "Verified", "Needs further repair"]
    .map(status => [status, issues.filter(issue => issue.status === status).length]));
  const tasks = ctx.db.prepare("SELECT status, COUNT(*) AS n FROM tasks WHERE workspace_id = ? GROUP BY status").all(workspace.id) as { status: string; n: number }[];
  const activity = ctx.db.prepare(`SELECT a.type, a.summary, a.created_at AS at, u.name AS actor FROM activity_events a LEFT JOIN users u ON u.id = a.actor_id
    WHERE a.workspace_id = ? ORDER BY a.created_at DESC, a.id DESC LIMIT 15`).all(workspace.id);
  const channels = report.dataQuality.flatMap(zone => Object.values(zone.channels));
  return {
    farm: report.farm,
    workspace: { kind: workspace.kind, simulation: workspace.simulation === 1 },
    alerts: { open: alerts.filter(alert => alert.status === "open").length, high: alerts.filter(alert => alert.severity === "high").length },
    issues: { byStatus, open: issues.filter(issue => issue.status !== "Verified").length },
    tasks: { open: tasks.find(row => row.status === "open")?.n ?? 0, inProgress: tasks.find(row => row.status === "in_progress")?.n ?? 0, done: tasks.find(row => row.status === "done")?.n ?? 0 },
    impact: report.totals,
    water: { todayPlannedM3: today.plannedM3, todayObservedM3: today.observedM3, method: budget.method },
    dataQuality: { current: channels.filter(value => value === "current").length, stale: channels.filter(value => value === "stale").length, missing: channels.filter(value => value === "missing").length },
    activity,
  };
}
