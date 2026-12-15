import { Hono } from "hono";
import { createReadStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { Readable } from "node:stream";
import path from "node:path";
import { z } from "zod";
import { logActivity, type Ctx } from "../domain/context.js";
import { addMeasurement, getIssue, issueStatuses, issueTypes, listIssues, reportIssue, transitionIssue, verifyIssue } from "../domain/issues.js";
import { listTasks } from "../domain/reports.js";
import { requireAuth, requireRole, type AppEnv } from "../lib/auth.js";
import { ApiError, badRequest, conflict, notFound, parse } from "../lib/errors.js";
import { id } from "../lib/ids.js";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const signatures: [string, (bytes: Uint8Array) => boolean][] = [
  ["image/jpeg", bytes => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff],
  ["image/png", bytes => bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47],
  ["image/webp", bytes => String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"],
];

const measurementSchema = z.object({
  phase: z.enum(["before", "after"]),
  collectedMl: z.number().finite().min(0).max(1_000_000),
  seconds: z.number().finite().gt(0, "Duration must be greater than zero.").max(86_400),
  pressureBar: z.number().finite().min(0).max(20).nullish(),
  pumpState: z.enum(["running", "off", "unknown"]).default("running"),
  valveState: z.enum(["open", "partly open", "closed", "unknown"]).default("open"),
  notes: z.string().max(1000).optional(),
  photoId: z.string().max(40).nullish(),
});

export function fieldRoutes(ctx: Ctx) {
  const app = new Hono<AppEnv>();
  app.use("*", requireAuth(ctx, { allowQueryToken: true }));

  app.get("/issues", c => c.json({ issues: listIssues(ctx, c.get("workspace").id) }));
  app.get("/issues/:id", c => c.json({ issue: getIssue(ctx, c.get("workspace").id, c.req.param("id")) }));

  app.post("/issues", async c => {
    const body = parse(z.object({
      zone: z.string().trim().toUpperCase().regex(/^[A-Z]$/), asset: z.string().trim().max(20).nullish(), type: z.enum(issueTypes),
      title: z.string().trim().max(120).optional(), description: z.string().trim().min(3, "Describe what you observed.").max(2000), photoId: z.string().max(40).nullish(),
    }), await c.req.json());
    const issueId = reportIssue(ctx, c.get("user"), { zoneCode: body.zone, assetCode: body.asset, type: body.type, title: body.title, description: body.description, photoId: body.photoId });
    return c.json({ issue: getIssue(ctx, c.get("workspace").id, issueId) }, 201);
  });

  app.post("/issues/:id/transition", async c => {
    const body = parse(z.object({ to: z.enum(issueStatuses), note: z.string().max(1000).optional() }), await c.req.json());
    return c.json({ issue: transitionIssue(ctx, c.get("user"), c.req.param("id"), body.to, body.note) });
  });

  app.post("/issues/:id/measurements", async c => {
    const body = parse(measurementSchema, await c.req.json());
    const measurement = addMeasurement(ctx, c.get("user"), c.req.param("id"), body);
    return c.json({ measurement, issue: getIssue(ctx, c.get("workspace").id, c.req.param("id")) }, 201);
  });

  app.post("/issues/:id/verify", async c => {
    const body = parse(z.object({ note: z.string().max(1000).optional() }), await c.req.json().catch(() => ({})));
    return c.json(verifyIssue(ctx, c.get("user"), c.req.param("id"), body.note));
  });

  app.get("/tasks", c => {
    const user = c.get("user");
    const mine = c.req.query("mine") === "1";
    return c.json({ tasks: listTasks(ctx, user.workspace_id, mine ? user.id : undefined) });
  });

  app.post("/tasks", requireRole("manager"), async c => {
    const user = c.get("user");
    const body = parse(z.object({
      title: z.string().trim().min(3).max(120), instructions: z.string().trim().max(2000).default(""),
      zone: z.string().trim().toUpperCase().regex(/^[A-Z]$/).nullish(), assigneeId: z.string().max(40).nullish(),
    }), await c.req.json());
    const zoneId = body.zone ? ctx.db.prepare("SELECT id FROM zones WHERE workspace_id = ? AND code = ?").pluck().get(user.workspace_id, body.zone) as string | undefined : null;
    if (body.zone && !zoneId) throw notFound("Zone");
    if (body.assigneeId && !ctx.db.prepare("SELECT 1 FROM users WHERE id = ? AND workspace_id = ?").get(body.assigneeId, user.workspace_id)) throw notFound("Assignee");
    const now = Date.now();
    const number = ((ctx.db.prepare("SELECT MAX(number) FROM tasks WHERE workspace_id = ?").pluck().get(user.workspace_id) as number | null) ?? 0) + 1;
    const taskId = id("tsk");
    ctx.db.prepare(`INSERT INTO tasks (id, workspace_id, number, zone_id, title, instructions, assignee_id, status, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?)`).run(taskId, user.workspace_id, number, zoneId ?? null, body.title, body.instructions, body.assigneeId ?? null, user.id, now, now);
    logActivity(ctx, user.workspace_id, "task.created", `Task #${number} created: ${body.title}.`, user.id, now);
    ctx.bus.publish(user.workspace_id, "issues.changed", {});
    return c.json({ task: { id: taskId, number } }, 201);
  });

  /** Standalone tasks (not tied to an issue) can be progressed directly; issue tasks follow the issue lifecycle. */
  app.patch("/tasks/:id", async c => {
    const user = c.get("user");
    const body = parse(z.object({ status: z.enum(["open", "in_progress", "done", "cancelled"]) }), await c.req.json());
    const task = ctx.db.prepare("SELECT id, issue_id, number FROM tasks WHERE id = ? AND workspace_id = ?").get(c.req.param("id"), user.workspace_id) as
      { id: string; issue_id: string | null; number: number } | undefined;
    if (!task) throw notFound("Task");
    if (task.issue_id) throw conflict("This task follows its issue. Progress the issue instead.", "task_follows_issue");
    const now = Date.now();
    ctx.db.prepare("UPDATE tasks SET status = ?, updated_at = ?, completed_at = ? WHERE id = ?").run(body.status, now, body.status === "done" ? now : null, task.id);
    logActivity(ctx, user.workspace_id, "task.status", `Task #${task.number} marked ${body.status.replace("_", " ")}.`, user.id, now);
    ctx.bus.publish(user.workspace_id, "issues.changed", {});
    return c.json({ ok: true });
  });

  // ---- Photos -------------------------------------------------------------------------------
  app.post("/uploads", async c => {
    const user = c.get("user");
    const length = Number(c.req.header("content-length") || 0);
    if (length > MAX_PHOTO_BYTES + 64 * 1024) throw new ApiError(413, "too_large", "Photos must be 5 MB or smaller.");
    const body = await c.req.parseBody();
    const file = body.file;
    if (!(file instanceof File)) throw badRequest("Attach an image as the 'file' field.");
    if (file.size > MAX_PHOTO_BYTES) throw new ApiError(413, "too_large", "Photos must be 5 MB or smaller.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mime = signatures.find(([, test]) => test(bytes))?.[0];
    if (!mime) throw new ApiError(415, "unsupported_type", "Upload a JPEG, PNG or WebP image.");
    const uploadId = id("upl");
    mkdirSync(ctx.config.uploadDir, { recursive: true });
    writeFileSync(path.join(ctx.config.uploadDir, uploadId), bytes);
    ctx.db.prepare("INSERT INTO uploads (id, workspace_id, filename, mime, size, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(uploadId, user.workspace_id, file.name.slice(0, 120) || "photo", mime, bytes.length, user.id, Date.now());
    return c.json({ id: uploadId, mime, size: bytes.length }, 201);
  });

  app.get("/uploads/:id", c => {
    const upload = ctx.db.prepare("SELECT id, mime FROM uploads WHERE id = ? AND workspace_id = ?").get(c.req.param("id"), c.get("workspace").id) as { id: string; mime: string } | undefined;
    const file = upload && path.join(ctx.config.uploadDir, upload.id);
    if (!upload || !file || !existsSync(file)) throw notFound("Photo");
    return new Response(Readable.toWeb(createReadStream(file)) as ReadableStream, {
      headers: { "content-type": upload.mime, "cache-control": "private, max-age=86400", "x-content-type-options": "nosniff" },
    });
  });

  return app;
}
