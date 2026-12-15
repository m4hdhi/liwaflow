import { loadConfig } from "../src/config.js";
import { openDatabase } from "../src/db.js";
import type { Ctx, UserRow, WorkspaceRow } from "../src/domain/context.js";
import { EventBus } from "../src/lib/events.js";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export function testCtx(env: Record<string, string> = {}): Ctx {
  const uploadDir = mkdtempSync(path.join(tmpdir(), "liwaflow-test-"));
  const config = loadConfig({ DATABASE_PATH: ":memory:", UPLOAD_DIR: uploadDir, LOG_REQUESTS: "0", ...env });
  return { db: openDatabase(":memory:"), bus: new EventBus(), config: { ...config, databasePath: ":memory:" } };
}

export const userById = (ctx: Ctx, id: string) => ctx.db.prepare("SELECT * FROM users WHERE id = ?").get(id) as UserRow;
export const workspaceById = (ctx: Ctx, id: string) => ctx.db.prepare("SELECT * FROM workspaces WHERE id = ?").get(id) as WorkspaceRow;
