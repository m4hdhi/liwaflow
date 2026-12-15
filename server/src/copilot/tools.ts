import { z } from "zod";
import type { Ctx, UserRow, WorkspaceRow } from "../domain/context.js";
import { metrics } from "../domain/detection.js";
import { getIssue, listIssues } from "../domain/issues.js";
import { environmentReport, listAlerts, overview, telemetrySeries, waterBudget, zonesView } from "../domain/reports.js";
import { logActivity } from "../domain/context.js";
import { id } from "../lib/ids.js";

/** Workspace-scoped data tools shared by the Claude Copilot and the rule-based fallback. */
export type ToolContext = { ctx: Ctx; workspace: WorkspaceRow; user: UserRow };

const zoneCode = z.string().trim().toUpperCase().regex(/^[A-Z]$/);

export const toolSchemas = {
  get_farm_overview: z.object({}).strict(),
  get_zone: z.object({ zone: zoneCode }).strict(),
  get_telemetry: z.object({ zone: zoneCode, metric: z.enum(metrics), hours: z.number().min(0.1).max(168).default(6) }).strict(),
  list_alerts: z.object({}).strict(),
  list_issues: z.object({ include_verified: z.boolean().default(false) }).strict(),
  get_issue: z.object({ issue_number: z.number().int().positive() }).strict(),
  get_impact_summary: z.object({}).strict(),
  get_water_budget: z.object({ days: z.number().int().min(1).max(14).default(7) }).strict(),
  create_task: z.object({ title: z.string().min(3).max(120), instructions: z.string().max(1500), zone: zoneCode.nullable(), confirmed: z.boolean() }).strict(),
};
export type ToolName = keyof typeof toolSchemas;

const compactZone = (zone: ReturnType<typeof zonesView>[number]) => ({
  zone: zone.code, crop: zone.crop, schedule: zone.schedule, baselines: zone.baselines,
  latest: Object.fromEntries(metrics.map(metric => [metric, { value: zone.readings[metric].value, unit: zone.readings[metric].unit, freshness: zone.readings[metric].freshness, source: zone.readings[metric].source }])),
  activeAlerts: zone.alerts, openIssues: zone.openIssues, verifiedRepairs: zone.verifiedRepairs, assets: zone.assets,
});

export function runTool(tools: ToolContext, name: ToolName, rawInput: unknown): unknown {
  const { ctx, workspace, user } = tools;
  switch (name) {
    case "get_farm_overview": {
      const data = overview(ctx, workspace);
      return { ...data, activity: data.activity.slice(0, 8), simulatedTelemetry: workspace.simulation === 1 };
    }
    case "get_zone": {
      const { zone } = toolSchemas.get_zone.parse(rawInput);
      const found = zonesView(ctx, workspace).find(item => item.code === zone);
      if (!found) return { error: `Zone ${zone} does not exist.` };
      return { ...compactZone(found), recentIssues: found.history };
    }
    case "get_telemetry": {
      const input = toolSchemas.get_telemetry.parse(rawInput);
      const series = telemetrySeries(ctx, workspace.id, input.zone, input.metric, input.hours);
      const points = series.points as { ts: number; value: number }[];
      const step = Math.max(1, Math.ceil(points.length / 40));
      return { ...series, points: points.filter((_, index) => index % step === 0 || index === points.length - 1).map(point => ({ at: new Date(point.ts).toISOString(), value: point.value })) };
    }
    case "list_alerts":
      return listAlerts(ctx, workspace.id).map(alert => ({ zone: alert.zone, asset: alert.asset?.name, title: alert.title, severity: alert.severity, status: alert.status,
        summary: alert.summary, evidence: alert.evidence.readings, suggestion: alert.suggestion, openedAt: new Date(alert.openedAt).toISOString() }));
    case "list_issues": {
      const { include_verified } = toolSchemas.list_issues.parse(rawInput);
      return listIssues(ctx, workspace.id).filter(issue => include_verified || issue.status !== "Verified").map(issue => ({
        number: issue.number, zone: issue.zone, asset: issue.asset?.name, title: issue.title, status: issue.status, type: issue.type,
        beforeLpm: issue.latestBeforeLpm, afterLpm: issue.latestAfterLpm, verificationNote: issue.verificationNote, seededExample: issue.seeded,
      }));
    }
    case "get_issue": {
      const { issue_number } = toolSchemas.get_issue.parse(rawInput);
      const issueId = ctx.db.prepare("SELECT id FROM issues WHERE workspace_id = ? AND number = ?").pluck().get(workspace.id, issue_number) as string | undefined;
      return issueId ? getIssue(ctx, workspace.id, issueId) : { error: `Issue #${issue_number} does not exist.` };
    }
    case "get_impact_summary": {
      const report = environmentReport(ctx, workspace);
      return { totals: report.totals, verifiedInterventions: report.verifiedInterventions, pendingVerification: report.pendingVerification, methodology: report.methodology };
    }
    case "get_water_budget": {
      const { days } = toolSchemas.get_water_budget.parse(rawInput);
      return waterBudget(ctx, workspace.id, days);
    }
    case "create_task": {
      const input = toolSchemas.create_task.parse(rawInput);
      if (user.role !== "manager") return { error: "Only a farm manager can create tasks." };
      if (!input.confirmed) return { status: "not_created", reason: "The user has not confirmed. Describe the proposed task and ask for confirmation." };
      const zoneId = input.zone ? ctx.db.prepare("SELECT id FROM zones WHERE workspace_id = ? AND code = ?").pluck().get(workspace.id, input.zone) as string | undefined : null;
      if (input.zone && !zoneId) return { error: `Zone ${input.zone} does not exist.` };
      const now = Date.now();
      const number = ((ctx.db.prepare("SELECT MAX(number) FROM tasks WHERE workspace_id = ?").pluck().get(workspace.id) as number | null) ?? 0) + 1;
      const worker = ctx.db.prepare("SELECT id, name FROM users WHERE workspace_id = ? AND role = 'worker' ORDER BY created_at LIMIT 1").get(workspace.id) as { id: string; name: string } | undefined;
      ctx.db.prepare(`INSERT INTO tasks (id, workspace_id, number, zone_id, title, instructions, assignee_id, status, created_by, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`).run(id("tsk"), workspace.id, number, zoneId ?? null, input.title, input.instructions, worker?.id ?? null, user.id, now, now);
      logActivity(ctx, workspace.id, "task.created", `Task #${number} created via Copilot: ${input.title}.`, user.id, now);
      ctx.bus.publish(workspace.id, "issues.changed", {});
      // Saying who has the task stops the model from telling the manager to assign it again.
      return { status: "created", taskNumber: number, assignedTo: worker?.name ?? null };
    }
  }
}

/** Tool definitions in the Messages API format (JSON Schema). Kept in a fixed order so the prompt prefix stays cacheable. */
export const toolDefinitions = [
  { name: "get_farm_overview", description: "Farm-wide KPIs: open alerts, issues by lifecycle status, tasks, verified projected savings, today's planned vs observed water, data quality and recent activity.",
    input_schema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_zone", description: "Latest readings (with freshness and source), baselines, schedule, active alerts, open issues, verified repairs and assets for one irrigation zone.",
    input_schema: { type: "object", properties: { zone: { type: "string", description: "Zone letter, e.g. C" } }, required: ["zone"], additionalProperties: false } },
  { name: "get_telemetry", description: "Time series for one zone and metric (flow L/min, pressure bar, moisture % VWC, ec dS/m), downsampled.",
    input_schema: { type: "object", properties: { zone: { type: "string" }, metric: { type: "string", enum: [...metrics] }, hours: { type: "number", description: "Look-back window in hours (0.1–168). Default 6." } }, required: ["zone", "metric"], additionalProperties: false } },
  { name: "list_alerts", description: "Active rule-based alerts with evidence (observed vs baseline readings), linked asset and suggested inspection.",
    input_schema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "list_issues", description: "Maintenance issues with lifecycle status and the latest before/after leak measurements.",
    input_schema: { type: "object", properties: { include_verified: { type: "boolean" } }, additionalProperties: false } },
  { name: "get_issue", description: "Full record for one issue: history, measurements, tasks and any verified impact entry.",
    input_schema: { type: "object", properties: { issue_number: { type: "integer" } }, required: ["issue_number"], additionalProperties: false } },
  { name: "get_impact_summary", description: "Environmental report: verified interventions (each counted once), projected avoided leakage per day/30/365 days, pending verifications and methodology.",
    input_schema: { type: "object", properties: {}, additionalProperties: false } },
  { name: "get_water_budget", description: "Planned vs observed daily irrigation volume (m³), estimated from mean cycle flow × scheduled minutes.",
    input_schema: { type: "object", properties: { days: { type: "integer" } }, additionalProperties: false } },
  { name: "create_task", description: "Create a field task. Only call with confirmed=true after the user has explicitly agreed to create this specific task in the conversation; otherwise propose it in text and ask first. Managers only.",
    input_schema: { type: "object", properties: { title: { type: "string" }, instructions: { type: "string" }, zone: { type: ["string", "null"] }, confirmed: { type: "boolean" } }, required: ["title", "instructions", "zone", "confirmed"], additionalProperties: false } },
] as const;

export const isToolName = (name: string): name is ToolName => name in toolSchemas;
