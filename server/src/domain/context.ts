import type { Config } from "../config.js";
import type { DB } from "../db.js";
import type { EventBus } from "../lib/events.js";

export type Ctx = { db: DB; bus: EventBus; config: Config };

export type Role = "manager" | "worker";

export type UserRow = {
  id: string;
  workspace_id: string;
  role: Role;
  name: string;
  email: string | null;
  created_at: number;
};

export type WorkspaceRow = {
  id: string;
  kind: "demo" | "live";
  name: string;
  join_code: string;
  simulation: number;
  created_at: number;
  last_active_at: number;
  expires_at: number | null;
};

export type ZoneRow = {
  id: string;
  workspace_id: string;
  code: string;
  crop: string;
  minutes_per_cycle: number;
  cycles_per_day: number;
  baseline_flow: number;
  baseline_pressure: number;
  baseline_moisture: number;
  baseline_ec: number;
  sim_condition: SimCondition;
  sim_started_at: number | null;
  position: number;
};

export type SimCondition = "normal" | "leak" | "blockage" | "sensor_fault" | "low_moisture" | "high_ec";
export const simConditions = ["normal", "leak", "blockage", "sensor_fault", "low_moisture", "high_ec"] as const;

export function logActivity(ctx: Ctx, workspaceId: string, type: string, summary: string, actorId: string | null = null, now = Date.now()) {
  ctx.db.prepare("INSERT INTO activity_events (workspace_id, type, actor_id, summary, created_at) VALUES (?, ?, ?, ?, ?)")
    .run(workspaceId, type, actorId, summary, now);
  ctx.bus.publish(workspaceId, "activity", { type, summary, at: now });
}

export function zoneBaselines(zone: ZoneRow) {
  return { flow: zone.baseline_flow, pressure: zone.baseline_pressure, moisture: zone.baseline_moisture, ec: zone.baseline_ec };
}
