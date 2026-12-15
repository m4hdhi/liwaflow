import { id } from "../lib/ids.js";
import { logActivity, zoneBaselines, type Ctx, type WorkspaceRow, type ZoneRow } from "./context.js";
import { defaultThresholds, detect, metrics, type Finding, type Rule, type Thresholds } from "./detection.js";
import { recentByMetric, rollingBaseline } from "./telemetry.js";

type ActiveAlert = { id: string; rule: Rule; status: string; severity: string; readings_normal_since: number | null };

export const ruleIssueType: Record<Rule, string> = {
  possible_leak: "leak",
  possible_blockage: "blockage",
  sensor_fault: "sensor_fault",
  low_moisture: "low_moisture",
  rising_ec: "high_ec",
};

export function thresholdsFor(ctx: Ctx, workspace: WorkspaceRow): Thresholds & { sustainMs: number } {
  const farm = ctx.db.prepare("SELECT detection_flow_tolerance, detection_pressure_tolerance FROM farms WHERE workspace_id = ?")
    .get(workspace.id) as { detection_flow_tolerance: number; detection_pressure_tolerance: number } | undefined;
  const simulated = workspace.simulation === 1;
  return {
    ...defaultThresholds,
    flowTolerance: farm?.detection_flow_tolerance ?? defaultThresholds.flowTolerance,
    pressureTolerance: farm?.detection_pressure_tolerance ?? defaultThresholds.pressureTolerance,
    staleMs: simulated ? Math.max(20_000, ctx.config.simulatorIntervalMs * 5) : 30 * 60_000,
    sustainMs: simulated ? Math.max(12_000, ctx.config.simulatorIntervalMs * 3) : 10 * 60_000,
  };
}

function linkedAsset(ctx: Ctx, zone: ZoneRow, finding: Finding) {
  for (const kind of finding.assetKinds) {
    const asset = ctx.db.prepare("SELECT id FROM assets WHERE zone_id = ? AND kind = ? ORDER BY code LIMIT 1").get(zone.id, kind) as { id: string } | undefined;
    if (asset) return asset.id;
  }
  return null;
}

/** Run every rule over every zone, open new alerts (one active per zone + rule) and auto-resolve recovered ones. */
export function runDetection(ctx: Ctx, workspace: WorkspaceRow, now = Date.now()) {
  const thresholds = thresholdsFor(ctx, workspace);
  const zones = ctx.db.prepare("SELECT * FROM zones WHERE workspace_id = ? ORDER BY position").all(workspace.id) as ZoneRow[];
  let changed = false;
  for (const zone of zones) {
    const rolling = Object.fromEntries(metrics.map(metric => [metric, rollingBaseline(ctx, zone, metric, now)]));
    const findings = detect({ code: zone.code, configured: zoneBaselines(zone), rolling, samples: recentByMetric(ctx, zone.id) }, now, thresholds);
    const active = ctx.db.prepare(`SELECT id, rule, status, severity, readings_normal_since FROM alerts
      WHERE zone_id = ? AND (status IN ('open', 'acknowledged') OR (status = 'converted' AND resolved_at IS NULL))`).all(zone.id) as ActiveAlert[];
    for (const finding of findings) {
      const existing = active.find(alert => alert.rule === finding.rule);
      const evidence = JSON.stringify({ ...finding.evidence, explanation: finding.explanation });
      if (existing) {
        ctx.db.prepare("UPDATE alerts SET evidence = ?, summary = ?, severity = ?, updated_at = ?, readings_normal_since = NULL WHERE id = ?")
          .run(evidence, finding.summary, finding.severity, now, existing.id);
        if (existing.severity !== finding.severity || existing.readings_normal_since) changed = true;
        continue;
      }
      ctx.db.prepare(`INSERT INTO alerts (id, workspace_id, zone_id, asset_id, rule, severity, status, title, summary, evidence, suggestion, opened_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?)`)
        .run(id("alr"), workspace.id, zone.id, linkedAsset(ctx, zone, finding), finding.rule, finding.severity, finding.title, finding.summary, evidence, finding.suggestion, now, now);
      logActivity(ctx, workspace.id, "alert.opened", `Zone ${zone.code}: ${finding.title.toLowerCase()} flagged by rule-based detection.`, null, now);
      changed = true;
    }
    for (const alert of active) {
      if (findings.some(finding => finding.rule === alert.rule)) continue;
      if (!alert.readings_normal_since) {
        ctx.db.prepare("UPDATE alerts SET readings_normal_since = ? WHERE id = ?").run(now, alert.id);
        continue;
      }
      if (now - alert.readings_normal_since < thresholds.sustainMs) continue;
      if (alert.status === "converted") ctx.db.prepare("UPDATE alerts SET resolved_at = ?, updated_at = ? WHERE id = ?").run(now, now, alert.id);
      else ctx.db.prepare("UPDATE alerts SET status = 'resolved', resolved_at = ?, updated_at = ? WHERE id = ?").run(now, now, alert.id);
      logActivity(ctx, workspace.id, "alert.resolved", `Zone ${zone.code}: readings returned within the baseline tolerance.`, null, now);
      changed = true;
    }
  }
  if (changed) ctx.bus.publish(workspace.id, "alerts.changed", { at: now });
  return changed;
}
