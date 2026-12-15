import { serve } from "@hono/node-server";
import { mkdirSync } from "node:fs";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { openDatabase } from "./db.js";
import { cleanup } from "./domain/workspace.js";
import { EventBus } from "./lib/events.js";
import { startBackgroundJobs } from "./simulator.js";

const config = loadConfig();
mkdirSync(config.uploadDir, { recursive: true });
const db = openDatabase(config.databasePath);
const ctx = { db, bus: new EventBus(), config };
cleanup(ctx);
const stopJobs = startBackgroundJobs(ctx);
const server = serve({ fetch: createApp(ctx).fetch, port: config.port }, info => {
  console.log(`LiwaFlow API listening on :${info.port} · copilot=${config.anthropicApiKey ? `claude (${config.anthropicModel})` : "rules"} · cors=${config.corsOrigins.join(",")}`);
});

function shutdown(signal: string) {
  console.log(`${signal} received, shutting down`);
  stopJobs();
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
