import type { Context, MiddlewareHandler } from "hono";
import type { Ctx, Role, UserRow, WorkspaceRow } from "../domain/context.js";
import { forbidden, unauthorized } from "./errors.js";
import { sha256, token as newToken } from "./ids.js";

export type AppEnv = { Variables: { user: UserRow; workspace: WorkspaceRow } };

const SESSION_TTL_MS = 30 * 24 * 3_600_000;

export function createSession(ctx: Ctx, userId: string, now = Date.now()) {
  const token = newToken();
  ctx.db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)").run(sha256(token), userId, now, now + SESSION_TTL_MS);
  return token;
}

export function revokeSession(ctx: Ctx, token: string) {
  ctx.db.prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha256(token));
}

export function bearer(c: Context, allowQuery = false) {
  const header = c.req.header("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  return allowQuery ? c.req.query("token") ?? null : null;
}

export function userForToken(ctx: Ctx, token: string | null, now = Date.now()) {
  if (!token) return null;
  const row = ctx.db.prepare(`SELECT u.id, u.workspace_id, u.role, u.name, u.email, u.created_at FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires_at > ?`).get(sha256(token), now) as UserRow | undefined;
  if (!row) return null;
  const workspace = ctx.db.prepare("SELECT * FROM workspaces WHERE id = ?").get(row.workspace_id) as WorkspaceRow | undefined;
  if (!workspace || (workspace.expires_at && workspace.expires_at < now)) return null;
  return { user: row, workspace };
}

export function touchWorkspace(ctx: Ctx, workspace: WorkspaceRow, now = Date.now()) {
  if (now - workspace.last_active_at < 30_000) return;
  ctx.db.prepare("UPDATE workspaces SET last_active_at = ? WHERE id = ?").run(now, workspace.id);
  workspace.last_active_at = now;
}

export function requireAuth(ctx: Ctx, options: { allowQueryToken?: boolean; role?: Role } = {}): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const found = userForToken(ctx, bearer(c, options.allowQueryToken));
    if (!found) throw unauthorized();
    if (options.role && found.user.role !== options.role) throw forbidden(`Only a farm ${options.role} can do this.`);
    touchWorkspace(ctx, found.workspace);
    c.set("user", found.user);
    c.set("workspace", found.workspace);
    await next();
  };
}

export function requireRole(role: Role): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    if (c.get("user").role !== role) throw forbidden(`Only a farm ${role} can do this.`);
    await next();
  };
}
