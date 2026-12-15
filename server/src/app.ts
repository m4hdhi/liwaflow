import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import type { Ctx } from "./domain/context.js";
import { ApiError } from "./lib/errors.js";
import type { AppEnv } from "./lib/auth.js";
import { openApiDocument, docsPage } from "./openapi.js";
import { accountRoutes, authRoutes } from "./routes/auth.js";
import { farmRoutes, ingestRoutes } from "./routes/farm.js";
import { fieldRoutes } from "./routes/field.js";
import { copilotRoutes, eventRoutes } from "./routes/live.js";

export function createApp(ctx: Ctx) {
  const app = new Hono<AppEnv>();

  if (ctx.config.logRequests) {
    app.use("*", async (c, next) => {
      const started = performance.now();
      await next();
      // Path only: query strings can carry SSE tokens and must never be logged.
      console.log(`${c.req.method} ${c.req.path} ${c.res.status} ${Math.round(performance.now() - started)}ms`);
    });
  }

  app.use("*", async (c, next) => {
    await next();
    c.header("x-content-type-options", "nosniff");
    c.header("referrer-policy", "no-referrer");
  });

  app.use("/api/*", cors({
    origin: origin => (ctx.config.corsOrigins.includes(origin) ? origin : null),
    allowHeaders: ["authorization", "content-type", "x-device-token"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    maxAge: 600,
  }));

  app.use("/api/*", async (c, next) => {
    const limit = c.req.path === "/api/uploads" ? 6 * 1024 * 1024 : 256 * 1024;
    return bodyLimit({ maxSize: limit, onError: () => { throw new ApiError(413, "too_large", "Request body is too large."); } })(c, next);
  });

  app.get("/", c => c.json({ name: "LiwaFlow API", docs: "/docs", health: "/health" }));
  app.get("/health", c => {
    ctx.db.prepare("SELECT 1").get();
    return c.json({ ok: true, service: "liwaflow-api", copilot: ctx.config.anthropicApiKey ? "claude" : "rules", time: new Date().toISOString() });
  });
  app.get("/openapi.json", c => c.json(openApiDocument));
  app.get("/docs", c => c.html(docsPage));

  app.route("/api/auth", authRoutes(ctx));
  app.route("/api/ingest", ingestRoutes(ctx));
  app.route("/api/events", eventRoutes(ctx));
  app.route("/api/copilot", copilotRoutes(ctx));
  app.route("/api", accountRoutes(ctx));
  app.route("/api", fieldRoutes(ctx));
  app.route("/api", farmRoutes(ctx));

  app.notFound(c => c.json({ error: { code: "not_found", message: "Route not found." } }, 404));
  app.onError((error, c) => {
    if (error instanceof ApiError) return c.json({ error: { code: error.code, message: error.message } }, error.status);
    if (error instanceof SyntaxError) return c.json({ error: { code: "invalid_json", message: "Request body must be valid JSON." } }, 400);
    console.error(`unhandled error on ${c.req.method} ${c.req.path}:`, error);
    return c.json({ error: { code: "internal", message: "Something went wrong." } }, 500);
  });

  return app;
}
