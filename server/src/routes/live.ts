import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import { claudeAnswer, rulesAnswer, type ChatTurn } from "../copilot/copilot.js";
import type { Ctx } from "../domain/context.js";
import { requireAuth, touchWorkspace, type AppEnv } from "../lib/auth.js";
import { parse } from "../lib/errors.js";
import { clientIp, RateLimiter } from "../lib/rate-limit.js";

/** Server-sent events for a workspace: telemetry ticks, alert/issue/impact changes and activity. */
export function eventRoutes(ctx: Ctx) {
  const app = new Hono<AppEnv>();
  app.get("/", requireAuth(ctx, { allowQueryToken: true }), c => {
    const workspace = c.get("workspace");
    return streamSSE(c, async stream => {
      let open = true;
      const queue: { type: string; data: unknown }[] = [];
      let wake: (() => void) | null = null;
      const unsubscribe = ctx.bus.subscribe(workspace.id, event => {
        queue.push(event);
        wake?.();
      });
      stream.onAbort(() => { open = false; wake?.(); });
      await stream.writeSSE({ event: "ready", data: JSON.stringify({ workspace: workspace.id, simulation: workspace.simulation === 1 }) });
      try {
        while (open) {
          if (!queue.length) {
            await new Promise<void>(resolve => {
              wake = resolve;
              setTimeout(resolve, 25_000);
            });
            wake = null;
          }
          if (!open) break;
          if (!queue.length) {
            touchWorkspace(ctx, workspace);
            await stream.writeSSE({ event: "ping", data: String(Date.now()) });
            continue;
          }
          while (queue.length) {
            const event = queue.shift()!;
            await stream.writeSSE({ event: event.type, data: JSON.stringify(event.data) });
          }
        }
      } finally {
        unsubscribe();
      }
    });
  });
  return app;
}

const chatSchema = z.object({
  messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(4000) })).min(1).max(20)
    .refine(messages => messages.at(-1)?.role === "user", "The last message must be from the user."),
});

export function copilotRoutes(ctx: Ctx) {
  const app = new Hono<AppEnv>();
  const limiter = new RateLimiter(30, 10 * 60_000);
  app.use("*", requireAuth(ctx));

  app.get("/status", c => c.json({ mode: ctx.config.anthropicApiKey ? "claude" : "rules", model: ctx.config.anthropicApiKey ? ctx.config.anthropicModel : null }));

  app.post("/chat", async c => {
    const user = c.get("user"), workspace = c.get("workspace");
    limiter.hit(`${user.id}:${clientIp(c, ctx.config.trustProxy)}`);
    const body = parse(chatSchema, await c.req.json());
    const history: ChatTurn[] = body.messages;
    const tools = { ctx, workspace, user };
    return streamSSE(c, async stream => {
      const emit = async (event: string, data: Record<string, unknown>) => { await stream.writeSSE({ event, data: JSON.stringify(data) }); };
      const controller = new AbortController();
      stream.onAbort(() => controller.abort());
      const fallback = async (note?: string) => {
        if (note) await emit("status", { message: note });
        await emit("text", { delta: rulesAnswer(tools, history.at(-1)!.content) });
        await emit("done", { mode: "rules", model: null });
      };
      if (!ctx.config.anthropicApiKey) return fallback();
      let wroteText = false;
      try {
        const model = await claudeAnswer(ctx.config.anthropicApiKey, ctx.config.anthropicModel, tools, history,
          async (event, data) => { if (event === "text") wroteText = true; await emit(event, data); }, controller.signal);
        await emit("done", { mode: "claude", model });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(`copilot: Claude request failed (${(error as Error).name}); answering in rule-based mode`);
        await fallback(wroteText ? "The AI service stopped responding. Here is the rule-based summary instead." : "The AI service is unavailable. Answering in rule-based mode.");
      }
    });
  });

  return app;
}
