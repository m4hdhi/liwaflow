import { Hono } from "hono";
import { z } from "zod";
import type { Ctx, UserRow, WorkspaceRow } from "../domain/context.js";
import { createDemoWorkspace, createLiveWorkspace, insertUser } from "../domain/workspace.js";
import { bearer, createSession, requireAuth, revokeSession, type AppEnv } from "../lib/auth.js";
import { ApiError, conflict, forbidden, notFound, parse, unauthorized } from "../lib/errors.js";
import { code } from "../lib/ids.js";
import { hashPassword, verifyPassword } from "../lib/passwords.js";
import { clientIp, RateLimiter } from "../lib/rate-limit.js";

const email = z.string().trim().toLowerCase().max(200).pipe(z.email());
const password = z.string().min(8, "Use at least 8 characters.").max(200);
const name = z.string().trim().min(1).max(80);

const signupSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("manager"), name, email, password,
    farmName: z.string().trim().min(2).max(100), location: z.string().trim().min(2).max(120).default("Liwa, Al Dhafra"),
    zoneCount: z.number().int().min(1).max(26).default(4), crop: z.string().trim().min(2).max(60).default("Date palms"),
    inviteCode: z.string().trim().max(100).optional(),
  }),
  z.object({ mode: z.literal("worker"), name, email, password, joinCode: z.string().trim().toUpperCase().min(4).max(16) }),
]);

export function workspaceInfo(ctx: Ctx, workspace: WorkspaceRow, user: UserRow) {
  const farm = ctx.db.prepare("SELECT name, location FROM farms WHERE workspace_id = ?").get(workspace.id) as { name: string; location: string };
  return {
    id: workspace.id, kind: workspace.kind, name: workspace.name, simulation: workspace.simulation === 1, expiresAt: workspace.expires_at,
    joinCode: user.role === "manager" && workspace.kind === "live" ? workspace.join_code : undefined, farm,
  };
}

export const publicUser = (user: Pick<UserRow, "id" | "role" | "name" | "email">) => ({ id: user.id, role: user.role, name: user.name, email: user.email });

export function authRoutes(ctx: Ctx) {
  const app = new Hono<AppEnv>();
  // Venue Wi-Fi puts many testers behind one IP, so demo creation and share-code joins are looser than login/signup.
  const demoLimiter = new RateLimiter(120, 60 * 60_000);
  const joinLimiter = new RateLimiter(60, 15 * 60_000);
  const authLimiter = new RateLimiter(20, 15 * 60_000);
  const ip = (c: Parameters<typeof clientIp>[0]) => clientIp(c, ctx.config.trustProxy);
  const loadUser = (userId: string) => ctx.db.prepare("SELECT id, workspace_id, role, name, email, created_at FROM users WHERE id = ?").get(userId) as UserRow;
  const loadWorkspace = (workspaceId: string) => ctx.db.prepare("SELECT * FROM workspaces WHERE id = ?").get(workspaceId) as WorkspaceRow;

  app.post("/demo", async c => {
    demoLimiter.hit(ip(c));
    const body = parse(z.object({ role: z.enum(["manager", "worker"]).default("manager") }), await c.req.json().catch(() => ({})));
    const { workspace, managerId, workerId } = createDemoWorkspace(ctx);
    const tokens = { manager: createSession(ctx, managerId), worker: createSession(ctx, workerId) };
    const user = loadUser(body.role === "manager" ? managerId : workerId);
    return c.json({ token: tokens[body.role], tokens, user: publicUser(user), workspace: workspaceInfo(ctx, workspace, user) }, 201);
  });

  app.post("/signup", async c => {
    authLimiter.hit(`signup:${ip(c)}`);
    const body = parse(signupSchema, await c.req.json().catch(() => ({})));
    if (ctx.db.prepare("SELECT 1 FROM users WHERE email = ?").get(body.email)) throw conflict("An account with this email already exists.", "email_taken");
    const passwordHash = await hashPassword(body.password);
    const now = Date.now();
    let userId: string;
    if (body.mode === "manager") {
      if (ctx.config.managerInviteCode && body.inviteCode !== ctx.config.managerInviteCode) throw forbidden("A valid invite code is required to register a farm.");
      userId = ctx.db.transaction(() => {
        const workspace = createLiveWorkspace(ctx, body, now);
        return insertUser(ctx, workspace.id, "manager", body.name, now, body.email, passwordHash);
      })();
    } else {
      const workspace = ctx.db.prepare("SELECT * FROM workspaces WHERE join_code = ? AND kind = 'live'").get(body.joinCode) as WorkspaceRow | undefined;
      if (!workspace) throw notFound("Farm join code");
      userId = insertUser(ctx, workspace.id, "worker", body.name, now, body.email, passwordHash);
    }
    const user = loadUser(userId);
    return c.json({ token: createSession(ctx, userId), user: publicUser(user), workspace: workspaceInfo(ctx, loadWorkspace(user.workspace_id), user) }, 201);
  });

  app.post("/login", async c => {
    authLimiter.hit(`login:${ip(c)}`);
    const body = parse(z.object({ email, password: z.string().min(1).max(200) }), await c.req.json().catch(() => ({})));
    const row = ctx.db.prepare("SELECT id, password_hash FROM users WHERE email = ?").get(body.email) as { id: string; password_hash: string } | undefined;
    const valid = await verifyPassword(body.password, row?.password_hash ?? "scrypt$AAAA$AAAA");
    if (!row || !valid) throw unauthorized("Email or password is incorrect.");
    const user = loadUser(row.id);
    return c.json({ token: createSession(ctx, row.id), user: publicUser(user), workspace: workspaceInfo(ctx, loadWorkspace(user.workspace_id), user) });
  });

  /** Redeem a short share code (QR) to open the same sandbox on another device. */
  app.post("/join", async c => {
    joinLimiter.hit(`join:${ip(c)}`);
    const body = parse(z.object({ code: z.string().trim().toUpperCase().min(4).max(16) }), await c.req.json().catch(() => ({})));
    const share = ctx.db.prepare("SELECT user_id FROM share_codes WHERE code = ? AND expires_at > ?").get(body.code, Date.now()) as { user_id: string } | undefined;
    if (!share) throw new ApiError(404, "invalid_code", "This share code is invalid or has expired.");
    const user = loadUser(share.user_id);
    return c.json({ token: createSession(ctx, user.id), user: publicUser(user), workspace: workspaceInfo(ctx, loadWorkspace(user.workspace_id), user) });
  });

  app.post("/logout", c => {
    const token = bearer(c);
    if (token) revokeSession(ctx, token);
    return c.json({ ok: true });
  });

  return app;
}

export function accountRoutes(ctx: Ctx) {
  const app = new Hono<AppEnv>();
  app.use("*", requireAuth(ctx));

  app.get("/me", c => {
    const user = c.get("user"), workspace = c.get("workspace");
    const team = ctx.db.prepare("SELECT id, role, name FROM users WHERE workspace_id = ? ORDER BY role, created_at").all(workspace.id);
    return c.json({ user: publicUser(user), workspace: workspaceInfo(ctx, workspace, user), team });
  });

  /** Create a 24-hour share code that opens this workspace on a phone as the chosen role. */
  app.post("/share", async c => {
    const workspace = c.get("workspace");
    const body = parse(z.object({ role: z.enum(["manager", "worker"]).default("worker") }), await c.req.json().catch(() => ({})));
    if (workspace.kind === "live" && body.role === "manager") throw forbidden("Real farm managers sign in with their own account.");
    if (workspace.kind === "live") {
      return c.json({ kind: "join_code", code: workspace.join_code, url: `${ctx.config.publicAppUrl}/app/?join=${workspace.join_code}`,
        note: "Workers create their own account with this farm join code." });
    }
    const target = ctx.db.prepare("SELECT id FROM users WHERE workspace_id = ? AND role = ? ORDER BY created_at LIMIT 1").pluck().get(workspace.id, body.role) as string;
    const shareCode = code(8);
    const expiresAt = Date.now() + 24 * 3_600_000;
    ctx.db.prepare("INSERT INTO share_codes (code, workspace_id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)").run(shareCode, workspace.id, target, Date.now(), expiresAt);
    const path = body.role === "worker" ? "/app/field/" : "/app/portal/";
    return c.json({ kind: "share_code", code: shareCode, url: `${ctx.config.publicAppUrl}${path}?share=${shareCode}`, expiresAt });
  });

  return app;
}
