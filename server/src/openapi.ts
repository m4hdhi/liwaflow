/** Hand-written OpenAPI summary of the LiwaFlow API. Request validation lives in the zod schemas next to each route. */

type Op = { summary: string; auth?: "user" | "device" | "none"; body?: Record<string, unknown>; query?: string[]; tag: string };

const ops: Record<string, Partial<Record<"get" | "post" | "patch" | "delete", Op>>> = {
  "/health": { get: { summary: "Service health", auth: "none", tag: "System" } },
  "/api/auth/demo": { post: { summary: "Create an isolated demo sandbox (8 fictional zones, simulated telemetry) and return manager + worker tokens", auth: "none", tag: "Auth", body: { role: "manager | worker" } } },
  "/api/auth/signup": { post: { summary: "Create a real account: a manager registers a farm (invite code if configured); a worker joins with a farm join code", auth: "none", tag: "Auth",
    body: { mode: "manager | worker", name: "string", email: "string", password: "string (8+)", farmName: "manager", location: "manager", zoneCount: "manager (1-26)", crop: "manager", inviteCode: "manager, optional", joinCode: "worker" } } },
  "/api/auth/login": { post: { summary: "Sign in with email and password", auth: "none", tag: "Auth", body: { email: "string", password: "string" } } },
  "/api/auth/join": { post: { summary: "Redeem a share code (QR) to open the same sandbox on another device", auth: "none", tag: "Auth", body: { code: "string" } } },
  "/api/auth/logout": { post: { summary: "Revoke the current token", tag: "Auth" } },
  "/api/me": { get: { summary: "Current user, workspace and team", tag: "Auth" } },
  "/api/share": { post: { summary: "Create a 24 h share code / link (demo) or return the farm join code (live)", tag: "Auth", body: { role: "worker | manager" } } },
  "/api/overview": { get: { summary: "Farm KPIs, data quality and recent activity", tag: "Farm" } },
  "/api/zones": { get: { summary: "Digital Farm Twin: per-zone readings with freshness, baselines, alerts, issues, assets and sparklines", tag: "Farm" } },
  "/api/zones/{code}": { patch: { summary: "Update a zone's crop, schedule or baselines (manager)", tag: "Farm", body: { crop: "string", minutesPerCycle: "number", cyclesPerDay: "integer", baselines: "{flow, pressure, moisture, ec}" } } },
  "/api/telemetry": { get: { summary: "Downsampled time series for a zone and metric", tag: "Telemetry", query: ["zone", "metric", "hours"] } },
  "/api/telemetry/manual": { post: { summary: "Record a manual reading", tag: "Telemetry", body: { zone: "A-Z", metric: "flow | pressure | moisture | ec", value: "number" } } },
  "/api/ingest": { post: { summary: "Device ingest (ESP32, ThingsBoard rule chain). Header X-Device-Token", auth: "device", tag: "Telemetry", body: { readings: "[{metric, value, ts?}]" } } },
  "/api/alerts": { get: { summary: "Rule-based alerts with evidence (scope=active|all)", tag: "Detection", query: ["scope"] } },
  "/api/alerts/{id}/acknowledge": { post: { summary: "Acknowledge an open alert", tag: "Detection" } },
  "/api/alerts/{id}/issue": { post: { summary: "Convert an alert into an issue with a field task", tag: "Detection", body: { assigneeId: "string?", note: "string?" } } },
  "/api/issues": {
    get: { summary: "All issues with lifecycle status", tag: "Field workflow" },
    post: { summary: "Report an issue from the field", tag: "Field workflow", body: { zone: "A-Z", asset: "code?", type: "leak | blockage | sensor_fault | low_moisture | high_ec | other", title: "string?", description: "string", photoId: "string?" } },
  },
  "/api/issues/{id}": { get: { summary: "Issue with history, measurements, tasks and impact entry", tag: "Field workflow" } },
  "/api/issues/{id}/transition": { post: { summary: "Move an issue through Reported → Investigating → In repair → Awaiting verification", tag: "Field workflow", body: { to: "status", note: "string?" } } },
  "/api/issues/{id}/measurements": { post: { summary: "Record a before/after leak measurement; the server computes L/min = mL/1000 × 60/s", tag: "Field workflow",
    body: { phase: "before | after", collectedMl: "number ≥ 0", seconds: "number > 0", pressureBar: "number?", pumpState: "running | off | unknown", valveState: "open | partly open | closed | unknown", notes: "string?", photoId: "string?" } } },
  "/api/issues/{id}/verify": { post: { summary: "Verify a repair: comparable conditions → Verified + impact ledger (once); incomparable → provisional; worse → Needs further repair", tag: "Field workflow", body: { note: "string? (required for non-leak issues)" } } },
  "/api/tasks": {
    get: { summary: "Tasks (mine=1 for the caller's tasks)", tag: "Field workflow", query: ["mine"] },
    post: { summary: "Create a standalone task (manager)", tag: "Field workflow", body: { title: "string", instructions: "string", zone: "A-Z?", assigneeId: "string?" } },
  },
  "/api/tasks/{id}": { patch: { summary: "Progress a standalone task", tag: "Field workflow", body: { status: "open | in_progress | done | cancelled" } } },
  "/api/uploads": { post: { summary: "Upload a JPEG/PNG/WebP photo (multipart field 'file', ≤ 5 MB)", tag: "Field workflow" } },
  "/api/uploads/{id}": { get: { summary: "Fetch a photo (Bearer header or ?token=)", tag: "Field workflow" } },
  "/api/reports/environment": { get: { summary: "Environmental report: verified interventions counted once, projected avoided leakage, pending verification, data quality", tag: "Reports" } },
  "/api/reports/water-budget": { get: { summary: "Planned vs observed daily volume (m³)", tag: "Reports", query: ["days"] } },
  "/api/devices": {
    get: { summary: "Registered devices", tag: "Devices" },
    post: { summary: "Register a device and receive its ingest token once (manager)", tag: "Devices", body: { name: "string", zone: "A-Z" } },
  },
  "/api/devices/{id}": { delete: { summary: "Revoke a device (manager)", tag: "Devices" } },
  "/api/sim/scenario": { post: { summary: "Demo only: inject a simulated condition into a zone (unfolds over 45–60 s)", tag: "Simulation", body: { zone: "A-Z", type: "normal | leak | blockage | sensor_fault | low_moisture | high_ec" } } },
  "/api/copilot/status": { get: { summary: "Copilot mode (claude or rules)", tag: "Copilot" } },
  "/api/copilot/chat": { post: { summary: "Copilot answer streamed as SSE (events: tool, text, status, done)", tag: "Copilot", body: { messages: "[{role: user|assistant, content}]" } } },
  "/api/events": { get: { summary: "Workspace event stream (SSE, ?token=): telemetry, alerts.changed, issues.changed, impact.changed, zones.changed, activity", tag: "Realtime", query: ["token"] } },
  "/api/feedback": { post: { summary: "Send tester feedback", tag: "Feedback", body: { rating: "1-5?", message: "string", page: "string?" } } },
};

const paths = Object.fromEntries(Object.entries(ops).map(([path, methods]) => [path, Object.fromEntries(Object.entries(methods).map(([method, op]) => [method, {
  summary: op!.summary,
  tags: [op!.tag],
  security: op!.auth === "none" ? [] : op!.auth === "device" ? [{ deviceToken: [] }] : [{ bearer: [] }],
  parameters: [
    ...[...path.matchAll(/\{(\w+)\}/g)].map(match => ({ name: match[1], in: "path", required: true, schema: { type: "string" } })),
    ...(op!.query ?? []).map(name => ({ name, in: "query", schema: { type: "string" } })),
  ],
  ...(op!.body ? { requestBody: { content: { "application/json": { schema: { type: "object", properties: Object.fromEntries(Object.entries(op!.body).map(([key, description]) => [key, { description }])) } } } } } : {}),
  responses: { "200": { description: "OK" }, "4XX": { description: "{ error: { code, message } }" } },
}]))]));

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "LiwaFlow API",
    version: "0.2.0",
    description: "Farm water intelligence for Liwa, Al Dhafra: telemetry, explainable rule-based detection, field repair verification and an impact ledger. Demo sandboxes use simulated telemetry; anomalies are possible causes, not diagnoses; savings are projections from verified measurements.",
  },
  components: {
    securitySchemes: {
      bearer: { type: "http", scheme: "bearer" },
      deviceToken: { type: "apiKey", in: "header", name: "X-Device-Token" },
    },
  },
  paths,
};

export const docsPage = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>LiwaFlow API</title></head>
<body><script id="api-reference" data-url="/openapi.json"></script><script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script></body></html>`;
