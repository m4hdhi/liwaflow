# LiwaFlow API

The API in `server/` powers the Farmer Portal (`/app/portal/`) and the Field Assistant (`/app/field/`). It is a Node 22 + Hono service with SQLite (WAL) storage. An OpenAPI summary is served at `/openapi.json` and a reference UI at `/docs`.

## Run

```sh
cd server
cp .env.example .env   # optional; every variable has a default
npm install
npm run dev            # http://localhost:8788
```

Then run the site with `NEXT_PUBLIC_API_URL=http://localhost:8788 npm run dev` in the repository root and open `http://localhost:3000/app/`.

Checks: `npm test`, `npm run typecheck`, `npm run build`. Production: `npm start` or the Docker image (`server/Dockerfile`, volume `/data`, port 8788, `HEALTHCHECK /health`). The container writes only to `/data` and `/tmp`, so a read-only root filesystem works.

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `8788` | HTTP port |
| `DATABASE_PATH` | `./data/liwaflow.db` | SQLite file (`/data/liwaflow.db` in Docker) |
| `UPLOAD_DIR` | `./data/uploads` | Photo storage (`/data/uploads` in Docker) |
| `CORS_ORIGINS` | `https://liwa-system.pagik.eu,http://localhost:3000` | Allowed browser origins, comma-separated |
| `PUBLIC_APP_URL` | `https://liwa-system.pagik.eu` | Base for share links, join links and QR codes |
| `ANTHROPIC_API_KEY` | unset | Enables Claude for the Copilot; without it the Copilot answers in rule-based mode |
| `ANTHROPIC_MODEL` | `claude-opus-5-5` | Copilot model |
| `MANAGER_INVITE_CODE` | unset | When set, registering a farm requires this code |
| `TRUST_PROXY` | `0` | `1` takes the client IP for rate limits from the first `X-Forwarded-For` entry |
| `SIMULATOR_INTERVAL_MS` | `4000` | Simulated telemetry tick for active demo sandboxes |
| `LOG_REQUESTS` | `1` | One line per request: method, path, status, ms. Query strings, tokens and keys are never logged |

## Conventions

- **Auth:** `Authorization: Bearer <token>`. Tokens are 32 random bytes; only a SHA-256 hash is stored. Sessions last 30 days. Passwords use scrypt. The SSE stream and photo URLs also accept `?token=`, because `EventSource` and `<img>` cannot send headers.
- **Workspaces:** every record belongs to one workspace. A demo sandbox (`kind: demo`) has 8 fictional zones and simulated telemetry, and expires after 7 days. A live farm (`kind: live`) has no simulator.
- **Errors:** `{ "error": { "code": "...", "message": "..." } }` with 400, 401, 403, 404, 409, 413, 415, 422 or 429.
- **Validation:** zod schemas on every request body and query; invalid input returns 422 `validation_failed`.
- **Rate limits** (per IP, in memory): demo creation 120/h, share-code joins 60/15 min, login and signup 20/15 min each, device ingest 240/min per device, Copilot 30 per 10 min per user.

## Endpoints

| Method | Path | Who | What |
| --- | --- | --- | --- |
| GET | `/health` | anyone | Liveness, plus the Copilot mode |
| POST | `/api/auth/demo` | anyone | `{role}` → new sandbox, `token` and `tokens.{manager,worker}` |
| POST | `/api/auth/signup` | anyone | `mode: manager` registers a farm (invite code if configured); `mode: worker` joins with `joinCode` |
| POST | `/api/auth/login` | anyone | `{email, password}` |
| POST | `/api/auth/join` | anyone | `{code}`: redeem a share code (QR) for the same sandbox |
| POST | `/api/auth/logout` | user | Revoke the token |
| GET | `/api/me` | user | User, workspace (managers of live farms also get `joinCode`) and team |
| POST | `/api/share` | user | Demo: a 24 h share code and `/app/field/?share=` link. Live: the farm join link |
| GET | `/api/overview` | user | KPIs, water today, data quality, activity |
| GET | `/api/zones` | user | Twin data: readings with freshness and source, baselines, sparklines, alerts, issues, assets, devices |
| PATCH | `/api/zones/:code` | manager | Crop, schedule, baselines |
| GET | `/api/telemetry?zone&metric&hours` | user | Downsampled series |
| POST | `/api/telemetry/manual` | user | Manual reading (`source: manual`) |
| POST | `/api/ingest` | device | `X-Device-Token`; `{readings:[{metric, value, ts?}]}` (ts in seconds, ms or ISO) |
| GET | `/api/alerts?scope=active\|all` | user | Alerts with evidence |
| POST | `/api/alerts/:id/acknowledge` | user | Acknowledge |
| POST | `/api/alerts/:id/issue` | user | Create an issue and a field task from an alert |
| GET/POST | `/api/issues` | user | List; report from the field (`zone, asset?, type, description, photoId?`) |
| GET | `/api/issues/:id` | user | History, measurements, tasks, impact |
| POST | `/api/issues/:id/transition` | user | `{to, note?}` along the lifecycle |
| POST | `/api/issues/:id/measurements` | user | `{phase, collectedMl, seconds, pressureBar?, pumpState, valveState, notes?, photoId?}` |
| POST | `/api/issues/:id/verify` | user | Outcome `verified`, `provisional` or `needs_further_repair` |
| GET/POST | `/api/tasks` | user / manager | `?mine=1` for the caller's tasks; managers create standalone tasks |
| PATCH | `/api/tasks/:id` | user | Status of a standalone task |
| POST | `/api/uploads` | user | Multipart `file`: JPEG, PNG or WebP, ≤ 5 MB, checked by magic bytes |
| GET | `/api/uploads/:id` | user | Photo bytes |
| GET | `/api/reports/environment` | user | Impact ledger, totals, pending verification, data quality, methodology |
| GET | `/api/reports/water-budget?days=7` | user | Planned vs observed m³ per UAE day |
| GET/POST/DELETE | `/api/devices` | manager (write) | Device tokens (`lfd_…`, shown once) |
| POST | `/api/sim/scenario` | user, demo only | `{zone, type: normal\|leak\|blockage\|sensor_fault\|low_moisture\|high_ec}` |
| GET | `/api/copilot/status` | user | `claude` or `rules` |
| POST | `/api/copilot/chat` | user | `{messages}` → SSE events `tool`, `text`, `status`, `done {mode, model}` |
| GET | `/api/events?token=` | user | Workspace SSE: `telemetry`, `alerts.changed`, `issues.changed`, `impact.changed`, `zones.changed`, `activity`, `ping` every 25 s |
| POST | `/api/feedback` | user | Tester feedback `{rating?, message, page?}` |

## Detection rules

The rules run after every simulator tick and every ingest. Each compares the mean of the last three samples with the zone baseline. The baseline is the median of comparable readings from 1–24 h ago when that is within 15% of the configured value; otherwise the configured value is used.

| Rule | Condition (defaults) | Wording |
| --- | --- | --- |
| Possible leak | flow ≥ +20% and pressure ≤ −15% | possible pipe leakage |
| Possible blockage | flow ≤ −20% and pressure ≥ +7.5% | possible blockage |
| Sensor fault | a channel that has reported goes stale, is out of range, or flatlines for 15 samples | possible sensor or communication fault |
| Low moisture | moisture ≤ −30% | low root-zone moisture |
| Rising EC | EC ≥ +30% and not falling | elevated soil EC |

There is one active alert per zone and rule. Evidence updates silently. An alert resolves automatically once readings stay normal for a sustain window (12 s in demos, 10 min on live farms). Stale channels are treated as unknown, never as zero. Every alert carries the label "Rule-based comparison with zone baselines. A possible cause, not a diagnosis."

## Verification and impact

- Leak rate (L/min) = mL ÷ 1000 × 60 ÷ seconds. Seconds must be > 0.
- A leak issue needs a before measurement before it can await verification, and an after measurement before it can be verified.
- Comparable conditions: same pump state, same valve state, and pressure within the farm tolerance (0.2 bar by default, configurable per farm; not an industry standard).
- Not comparable → the issue stays **Awaiting verification** (provisional) and nothing is counted.
- After ≥ before → **Needs further repair**, reported as increased loss.
- Otherwise → **Verified**, plus one `impact_ledger` row per issue (unique constraint, so it is counted once): (before − after) × minutes per cycle × cycles per day, then × 30 and × 365. These are projections; residual leakage remains.
- Non-leak issues are verified with a note and add no savings.

## Copilot

`POST /api/copilot/chat` runs a manual tool loop with the Anthropic SDK (`claude-opus-5-5` by default, streaming, `eager_input_streaming` tools with zod validation of every tool input, and server-side refusal fallback via the `server-side-fallback-2026-07-01` beta). Its tools are read-only views of the caller's workspace: overview, zone, telemetry, alerts, issues, issue detail, impact summary and water budget. A `create_task` tool runs only for managers and only after the user confirms. The system prompt enforces the honesty rules: anomalies are possible causes, values come only from tool data, simulated data is labelled, and savings are projections. With no key, or when the API fails, the endpoint answers from the same data with deterministic rules. The `done` event says which mode answered. The key never leaves the server.
