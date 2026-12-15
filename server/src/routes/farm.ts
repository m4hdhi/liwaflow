import { Hono } from "hono";
import { z } from "zod";
import { logActivity, simConditions, type Ctx, type WorkspaceRow, type ZoneRow } from "../domain/context.js";
import { metrics } from "../domain/detection.js";
import { runDetection } from "../domain/engine.js";
import { createIssueFromAlert, getIssue } from "../domain/issues.js";
import { environmentReport, listAlerts, overview, telemetrySeries, waterBudget, zonesView } from "../domain/reports.js";
import { clearRollingCache, insertReadings } from "../domain/telemetry.js";
import { requireAuth, requireRole, type AppEnv } from "../lib/auth.js";
import { badRequest, conflict, notFound, parse, unauthorized } from "../lib/errors.js";
import { id, sha256, token } from "../lib/ids.js";
import { clientIp, RateLimiter } from "../lib/rate-limit.js";

const zoneCode = z.string().trim().toUpperCase().regex(/^[A-Z]$/, "Use a single zone letter.");

export function farmRoutes(ctx: Ctx) {
  const app = new Hono<AppEnv>();
  app.use("*", requireAuth(ctx));

  app.get("/overview", c => c.json(overview(ctx, c.get("workspace"))));
  app.get("/zones", c => c.json({ zones: zonesView(ctx, c.get("workspace")), simulated: c.get("workspace").simulation === 1 }));

  app.patch("/zones/:code", requireRole("manager"), async c => {
    const workspace = c.get("workspace");
    const body = parse(z.object({
      crop: z.string().trim().min(2).max(60).optional(),
      minutesPerCycle: z.number().positive().max(1440).optional(),
      cyclesPerDay: z.number().int().min(0).max(48).optional(),
      baselines: z.object({ flow: z.number().positive().max(500), pressure: z.number().positive().max(10), moisture: z.number().positive().max(100), ec: z.number().positive().max(20) }).partial().optional(),
    }), await c.req.json());
    const zone = ctx.db.prepare("SELECT * FROM zones WHERE workspace_id = ? AND code = ?").get(workspace.id, parse(zoneCode, c.req.param("code"))) as ZoneRow | undefined;
    if (!zone) throw notFound("Zone");
    const minutes = body.minutesPerCycle ?? zone.minutes_per_cycle;
    const cycles = body.cyclesPerDay ?? zone.cycles_per_day;
    if (minutes * cycles > 1440) throw badRequest("The irrigation schedule cannot exceed 1,440 minutes per day.");
    ctx.db.prepare(`UPDATE zones SET crop = ?, minutes_per_cycle = ?, cycles_per_day = ?, baseline_flow = ?, baseline_pressure = ?, baseline_moisture = ?, baseline_ec = ? WHERE id = ?`)
      .run(body.crop ?? zone.crop, minutes, cycles, body.baselines?.flow ?? zone.baseline_flow, body.baselines?.pressure ?? zone.baseline_pressure,
        body.baselines?.moisture ?? zone.baseline_moisture, body.baselines?.ec ?? zone.baseline_ec, zone.id);
    clearRollingCache();
    logActivity(ctx, workspace.id, "zone.updated", `Zone ${zone.code} configuration updated.`, c.get("user").id);
    ctx.bus.publish(workspace.id, "zones.changed", {});
    return c.json({ ok: true });
  });

  app.get("/telemetry", c => {
    const query = parse(z.object({ zone: zoneCode, metric: z.enum(metrics), hours: z.coerce.number().min(0.05).max(24 * 14).default(24) }), c.req.query());
    return c.json(telemetrySeries(ctx, c.get("workspace").id, query.zone, query.metric, query.hours));
  });

  app.post("/telemetry/manual", async c => {
    const workspace = c.get("workspace");
    const body = parse(z.object({ zone: zoneCode, metric: z.enum(metrics), value: z.number().finite().min(0).max(1000) }), await c.req.json());
    const zone = ctx.db.prepare("SELECT id FROM zones WHERE workspace_id = ? AND code = ?").get(workspace.id, body.zone) as { id: string } | undefined;
    if (!zone) throw notFound("Zone");
    const now = Date.now();
    insertReadings(ctx, workspace.id, [{ zoneId: zone.id, metric: body.metric, value: body.value, ts: now, source: "manual" }]);
    ctx.bus.publish(workspace.id, "telemetry", { at: now, readings: [{ zone: body.zone, metric: body.metric, value: body.value, source: "manual" }] });
    runDetection(ctx, workspace, now);
    return c.json({ ok: true }, 201);
  });

  app.get("/alerts", c => {
    const scope = c.req.query("scope") === "all" ? "all" : "active";
    return c.json({ alerts: listAlerts(ctx, c.get("workspace").id, scope) });
  });

  app.post("/alerts/:id/acknowledge", c => {
    const workspace = c.get("workspace");
    const changes = ctx.db.prepare("UPDATE alerts SET status = 'acknowledged', updated_at = ? WHERE id = ? AND workspace_id = ? AND status = 'open'")
      .run(Date.now(), c.req.param("id"), workspace.id).changes;
    if (!changes) throw conflict("Only an open alert can be acknowledged.");
    ctx.bus.publish(workspace.id, "alerts.changed", {});
    return c.json({ ok: true });
  });

  app.post("/alerts/:id/issue", async c => {
    const body = parse(z.object({ assigneeId: z.string().max(40).nullish(), note: z.string().max(500).optional() }), await c.req.json().catch(() => ({})));
    const issueId = createIssueFromAlert(ctx, c.get("user"), c.req.param("id"), body);
    return c.json({ issue: getIssue(ctx, c.get("workspace").id, issueId) }, 201);
  });

  app.get("/reports/environment", c => c.json(environmentReport(ctx, c.get("workspace"))));
  app.get("/reports/water-budget", c => c.json(waterBudget(ctx, c.get("workspace").id, Number(c.req.query("days")) || 7)));

  // ---- Devices: tokens for ESP32 nodes or a ThingsBoard rule-chain webhook --------------------
  app.get("/devices", c => c.json({ devices: ctx.db.prepare(`SELECT d.id, d.name, z.code AS zone, d.token_hint AS tokenHint, d.last_seen_at AS lastSeenAt, d.created_at AS createdAt
    FROM devices d JOIN zones z ON z.id = d.zone_id WHERE d.workspace_id = ? ORDER BY d.created_at`).all(c.get("workspace").id) }));

  app.post("/devices", requireRole("manager"), async c => {
    const workspace = c.get("workspace");
    const body = parse(z.object({ name: z.string().trim().min(2).max(60), zone: zoneCode }), await c.req.json());
    const zone = ctx.db.prepare("SELECT id FROM zones WHERE workspace_id = ? AND code = ?").get(workspace.id, body.zone) as { id: string } | undefined;
    if (!zone) throw notFound("Zone");
    const secret = `lfd_${token()}`;
    const deviceId = id("dev");
    ctx.db.prepare("INSERT INTO devices (id, workspace_id, zone_id, name, token_hash, token_hint, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(deviceId, workspace.id, zone.id, body.name, sha256(secret), `${secret.slice(0, 8)}…${secret.slice(-4)}`, Date.now());
    logActivity(ctx, workspace.id, "device.created", `Device "${body.name}" registered for Zone ${body.zone}.`, c.get("user").id);
    return c.json({ device: { id: deviceId, name: body.name, zone: body.zone }, token: secret, note: "Store this token now. It is shown only once." }, 201);
  });

  app.delete("/devices/:id", requireRole("manager"), c => {
    const changes = ctx.db.prepare("DELETE FROM devices WHERE id = ? AND workspace_id = ?").run(c.req.param("id"), c.get("workspace").id).changes;
    if (!changes) throw notFound("Device");
    return c.json({ ok: true });
  });

  // ---- Simulation: the live demo trigger. Clearly labelled as simulated. ----------------------
  app.post("/sim/scenario", async c => {
    const workspace = c.get("workspace");
    if (!workspace.simulation) throw conflict("Simulation is only available in demo sandboxes.", "simulation_disabled");
    const body = parse(z.object({ zone: zoneCode, type: z.enum(simConditions) }), await c.req.json());
    const now = Date.now();
    const changes = ctx.db.prepare("UPDATE zones SET sim_condition = ?, sim_started_at = ? WHERE workspace_id = ? AND code = ?").run(body.type, now, workspace.id, body.zone).changes;
    if (!changes) throw notFound("Zone");
    clearRollingCache();
    const label = body.type === "normal" ? "normal conditions restored" : `${body.type.replace("_", " ")} scenario injected`;
    logActivity(ctx, workspace.id, "sim.scenario", `Simulation · Zone ${body.zone}: ${label}.`, c.get("user").id, now);
    ctx.bus.publish(workspace.id, "zones.changed", {});
    return c.json({ ok: true, zone: body.zone, type: body.type, unfoldsOverSeconds: body.type === "low_moisture" || body.type === "high_ec" ? 60 : 45 });
  });

  app.post("/feedback", async c => {
    const body = parse(z.object({ rating: z.number().int().min(1).max(5).optional(), message: z.string().trim().min(1).max(2000), page: z.string().max(200).optional() }), await c.req.json());
    const user = c.get("user");
    ctx.db.prepare("INSERT INTO feedback (id, workspace_id, user_id, role, rating, message, page, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run(id("fbk"), user.workspace_id, user.id, user.role, body.rating ?? null, body.message, body.page ?? null, Date.now());
    return c.json({ ok: true }, 201);
  });

  return app;
}

/** Device ingest. Authenticated by X-Device-Token, not by a user session. */
export function ingestRoutes(ctx: Ctx) {
  const app = new Hono();
  const limiter = new RateLimiter(240, 60_000);
  const schema = z.object({
    readings: z.array(z.object({
      metric: z.enum(metrics), value: z.number().finite(),
      ts: z.union([z.number().int().positive(), z.iso.datetime()]).optional(),
    })).min(1).max(200),
  });
  app.post("/", async c => {
    const deviceToken = c.req.header("x-device-token");
    limiter.hit(deviceToken ? `dev:${sha256(deviceToken).slice(0, 16)}` : clientIp(c, ctx.config.trustProxy));
    if (!deviceToken) throw badRequest("Send the device token in the X-Device-Token header.", "device_token_required");
    const device = ctx.db.prepare("SELECT id, workspace_id, zone_id FROM devices WHERE token_hash = ?").get(sha256(deviceToken)) as
      { id: string; workspace_id: string; zone_id: string } | undefined;
    if (!device) throw unauthorized("Unknown or revoked device token.");
    const body = parse(schema, await c.req.json());
    const now = Date.now();
    const readings = body.readings.map(reading => {
      const ts = reading.ts == null ? now : typeof reading.ts === "number" ? (reading.ts < 1e12 ? reading.ts * 1000 : reading.ts) : Date.parse(reading.ts);
      if (ts > now + 5 * 60_000) throw badRequest("A reading timestamp is in the future.");
      return { zoneId: device.zone_id, metric: reading.metric, value: reading.value, ts, source: "device" as const };
    });
    insertReadings(ctx, device.workspace_id, readings);
    ctx.db.prepare("UPDATE devices SET last_seen_at = ? WHERE id = ?").run(now, device.id);
    const zone = ctx.db.prepare("SELECT code FROM zones WHERE id = ?").pluck().get(device.zone_id) as string;
    ctx.bus.publish(device.workspace_id, "telemetry", { at: now, readings: readings.map(reading => ({ zone, metric: reading.metric, value: reading.value, source: "device" })) });
    const workspace = ctx.db.prepare("SELECT * FROM workspaces WHERE id = ?").get(device.workspace_id) as WorkspaceRow;
    runDetection(ctx, workspace, now);
    return c.json({ accepted: readings.length }, 202);
  });
  return app;
}
