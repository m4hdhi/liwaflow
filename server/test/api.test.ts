import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { simulatorTick } from "../src/simulator.js";
import { testCtx } from "./helpers.js";

function setup(env: Record<string, string> = {}) {
  const ctx = testCtx(env);
  const app = createApp(ctx);
  const call = async (method: string, path: string, body?: unknown, token?: string, headers: Record<string, string> = {}) => {
    const res = await app.request(path, {
      method,
      headers: { ...(body !== undefined ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await res.text();
    let json: any; try { json = JSON.parse(text); } catch { json = text; }
    return { status: res.status, json, text };
  };
  return { ctx, app, call };
}

describe("API", () => {
  it("serves health and OpenAPI", async () => {
    const { call } = setup();
    expect((await call("GET", "/health")).json.ok).toBe(true);
    expect(Object.keys((await call("GET", "/openapi.json")).json.paths).length).toBeGreaterThan(20);
  });

  it("returns JSON errors for auth, validation and unknown routes", async () => {
    const { call } = setup();
    expect((await call("GET", "/api/overview")).json.error.code).toBe("unauthorized");
    expect((await call("GET", "/nope")).status).toBe(404);
    const demo = await call("POST", "/api/auth/demo", { role: "manager" });
    expect((await call("GET", "/api/nope", undefined, demo.json.token)).status).toBe(404);
    const bad = await call("POST", "/api/sim/scenario", { zone: "A", type: "flood" }, demo.json.token);
    expect(bad.status).toBe(422);
    expect(bad.json.error.code).toBe("validation_failed");
  });

  it("runs the demo loop: scenario → alert → issue → field verification → report", async () => {
    const { ctx, call } = setup({ SIMULATOR_INTERVAL_MS: "1000" });
    const demo = await call("POST", "/api/auth/demo", { role: "manager" });
    expect(demo.status).toBe(201);
    const { manager, worker } = demo.json.tokens;

    const zones = await call("GET", "/api/zones", undefined, manager);
    expect(zones.json.zones).toHaveLength(8);
    const alerts = (await call("GET", "/api/alerts", undefined, manager)).json.alerts;
    const leak = alerts.find((alert: any) => alert.rule === "possible_leak");
    expect(leak.zone).toBe("C");
    expect(leak.evidence.readings.length).toBeGreaterThan(0);

    expect((await call("POST", "/api/sim/scenario", { zone: "A", type: "blockage" }, manager)).status).toBe(200);
    expect(simulatorTick(ctx, Date.now() + 60_000)).toBe(1);

    const converted = await call("POST", `/api/alerts/${leak.id}/issue`, {}, manager);
    expect(converted.status).toBe(201);
    const issueId = converted.json.issue.id;

    const mine = (await call("GET", "/api/tasks?mine=1", undefined, worker)).json.tasks;
    expect(mine.some((task: any) => task.issueId === issueId || task.issue?.id === issueId)).toBe(true);

    const conditions = { pressureBar: 1.6, pumpState: "running", valveState: "open" };
    expect((await call("POST", `/api/issues/${issueId}/measurements`, { phase: "before", collectedMl: 450, seconds: 30, ...conditions }, worker)).json.measurement.rateLpm).toBeCloseTo(0.9);
    expect((await call("POST", `/api/issues/${issueId}/measurements`, { phase: "before", collectedMl: 450, seconds: 0, ...conditions }, worker)).status).toBe(422);
    await call("POST", `/api/issues/${issueId}/transition`, { to: "In repair" }, worker);
    await call("POST", `/api/issues/${issueId}/transition`, { to: "Awaiting verification" }, worker);
    await call("POST", `/api/issues/${issueId}/measurements`, { phase: "after", collectedMl: 30, seconds: 30, ...conditions }, worker);
    const verified = await call("POST", `/api/issues/${issueId}/verify`, {}, worker);
    expect(verified.json.outcome).toBe("verified");

    const report = (await call("GET", "/api/reports/environment", undefined, manager)).json;
    expect(report.totals.count).toBe(2);
    expect(report.simulated).toBe(true);
  });

  it("keeps workspaces isolated", async () => {
    const { call } = setup();
    const a = await call("POST", "/api/auth/demo", { role: "manager" });
    const b = await call("POST", "/api/auth/demo", { role: "manager" });
    const issueId = (await call("POST", `/api/alerts/${(await call("GET", "/api/alerts", undefined, a.json.token)).json.alerts[0].id}/issue`, {}, a.json.token)).json.issue.id;
    expect((await call("GET", `/api/issues/${issueId}`, undefined, b.json.token)).status).toBe(404);
  });

  it("enforces roles", async () => {
    const { call } = setup();
    const demo = await call("POST", "/api/auth/demo", { role: "worker" });
    expect((await call("POST", "/api/devices", { name: "x", zone: "A" }, demo.json.tokens.worker)).status).toBe(403);
  });

  it("signs up a manager with an invite code, joins a worker and logs in", async () => {
    const { call } = setup({ MANAGER_INVITE_CODE: "LIWA2026" });
    const manager = { mode: "manager", name: "Test Manager", email: "manager@example.test", password: "correct horse", farmName: "Test Farm", location: "Liwa", zoneCount: 4, crop: "Date palms" };
    expect((await call("POST", "/api/auth/signup", { ...manager, inviteCode: "wrong" })).status).toBe(403);
    const created = await call("POST", "/api/auth/signup", { ...manager, inviteCode: "LIWA2026" });
    expect(created.status).toBe(201);
    expect((await call("POST", "/api/auth/signup", { ...manager, inviteCode: "LIWA2026" })).status).toBe(409);
    const me = await call("GET", "/api/me", undefined, created.json.token);
    expect(me.json.workspace.kind).toBe("live");
    const joinCode = me.json.workspace.joinCode;
    const workerSignup = await call("POST", "/api/auth/signup", { mode: "worker", name: "Field Worker", email: "worker@example.test", password: "another secret", joinCode });
    expect(workerSignup.status).toBe(201);
    expect((await call("POST", "/api/auth/login", { email: "manager@example.test", password: "nope nope" })).status).toBe(401);
    const login = await call("POST", "/api/auth/login", { email: "MANAGER@example.test", password: "correct horse" });
    expect(login.status).toBe(200);
    expect((await call("POST", "/api/sim/scenario", { zone: "A", type: "leak" }, login.json.token)).status).toBe(409);
    await call("POST", "/api/auth/logout", {}, login.json.token);
    expect((await call("GET", "/api/me", undefined, login.json.token)).status).toBe(401);
  });

  it("ingests device readings with a device token", async () => {
    const { call } = setup();
    const demo = await call("POST", "/api/auth/demo", { role: "manager" });
    const device = await call("POST", "/api/devices", { name: "ESP32 flow node", zone: "B" }, demo.json.token);
    expect(device.json.token).toMatch(/^lfd_/);
    const ok = await call("POST", "/api/ingest", { readings: [{ metric: "flow", value: 23.4 }, { metric: "pressure", value: 2.3, ts: Math.floor(Date.now() / 1000) }] }, undefined, { "x-device-token": device.json.token });
    expect(ok.status).toBe(202);
    expect((await call("POST", "/api/ingest", { readings: [{ metric: "flow", value: 1 }] }, undefined, { "x-device-token": "lfd_wrong" })).status).toBe(401);
    const devices = (await call("GET", "/api/devices", undefined, demo.json.token)).json.devices;
    expect(devices[0].lastSeenAt).toBeTruthy();
    expect(JSON.stringify(devices)).not.toContain(device.json.token);
  });

  it("answers Copilot questions in rule-based mode without an API key", async () => {
    const { call } = setup({ ANTHROPIC_API_KEY: "" });
    const demo = await call("POST", "/api/auth/demo", { role: "manager" });
    const res = await call("POST", "/api/copilot/chat", { messages: [{ role: "user", content: "How is zone C doing?" }] }, demo.json.token);
    expect(res.status).toBe(200);
    expect(res.text).toContain("event: text");
    expect(res.text).toContain("possible cause, not a diagnosis");
    expect(res.text).toContain('"mode":"rules"');
  });

  it("shares a demo sandbox to a phone via a share code", async () => {
    const { call } = setup();
    const demo = await call("POST", "/api/auth/demo", { role: "manager" });
    const share = await call("POST", "/api/share", { role: "worker" }, demo.json.token);
    expect(share.json.url).toContain("/app/field/?share=");
    const joined = await call("POST", "/api/auth/join", { code: share.json.code });
    expect(joined.json.user.role).toBe("worker");
    expect(joined.json.workspace.id).toBe(demo.json.workspace.id);
  });
});
