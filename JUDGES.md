# LiwaFlow: guide for the judges

Tatweer Hackathon Edition 2 · Track 1: Environment · Team Green Flags

LiwaFlow helps a date-palm farm in Liwa find an irrigation leak, send someone to repair it, and check with real measurements that the repair worked. Every checked repair goes into a water ledger.

| | |
| --- | --- |
| **Live demo** | [liwa-system.pagik.eu](https://liwa-system.pagik.eu/). Choose **Try the live demo**, then **Farm manager**. No sign-up is needed. |
| **Demo video** (about 2 min) | [liwaflow-demo.mp4](https://liwa-system.pagik.eu/video/liwaflow-demo.mp4), also in the repository at [`public/video/`](public/video/liwaflow-demo.mp4) |
| **Project website** | [liwa-system.pagik.eu](https://liwa-system.pagik.eu/). First-time visitors get a guided tour, and "Take a tour" restarts it. |
| **API** | [flow-api.13-61-38-98.sslip.io/health](https://flow-api.13-61-38-98.sslip.io/health), OpenAPI at `/openapi.json` |

## What the demo video shows

The video was recorded from the production build on 19 December. A demo server on our laptop supplied simulated sensor readings. Captions name each section.

| Time | What happens |
| --- | --- |
| 0:03 | The home page and the 7-step guided tour |
| 0:31 | The manager dashboard, then Simulation: a pipe leak in Zone A |
| 0:52 | Zone A turns red on the 3D twin (the wait is sped up 8×) |
| 0:56 | The alert's evidence: flow +44.6 %, pressure −32.5 % against the baseline |
| 1:04 | "Create issue & field task", then the worker's field app |
| 1:14 | The worker measures before the repair (450 mL in 30 s), repairs, measures after (30 mL in 30 s) and verifies |
| 1:47 | Result: 101 L/day projected avoided leakage, 93 % lower leak rate |
| 1:56 | The impact ledger, then Workers, Control and the overview |

## Try it in 3 minutes

1. Open [liwa-system.pagik.eu](https://liwa-system.pagik.eu/), choose **Try the live demo**, then **Farm manager**. You get a private demo farm that nobody else sees.
2. Open **Simulation** and start **Pipe leak** in Zone A.
3. Open the **Digital Farm Twin**. Within about a minute, Zone A turns red and an alert appears. The alert shows the readings behind it: flow above normal, pressure below normal.
4. Open the alert and choose **Create issue & field task**.
5. Open **Field app** (or scan the QR code with a phone). Open the task, then:
    - measure the leak before the repair, for example 450 mL in 30 s;
    - choose **Start repair**, then **Mark repaired**;
    - measure again after the repair, for example 30 mL in 30 s;
    - choose **Verify**.
6. Back in the dashboard, **Impact** shows the repair once, with its projected avoided leakage. The Zone A alert resolves.

Also worth a look: **Workers** (who is on shift and where, on the 3D twin), **Control** (valves, pump and schedules), the **farm switcher** at the top left, and the **AI Copilot**.

## What is real and what is simulated

| Part | Status |
| --- | --- |
| Website, dashboard, field app, API, database | **Real and live.** Data is stored on the server, and every open screen updates live. |
| Leak and blockage detection | **Real code**, running on the server against each zone's readings. |
| Repair workflow, measurements, verification, impact ledger | **Real code.** Numbers come from what the worker enters. |
| AI Copilot | **Real** when the server has a Claude API key: it answers from the farm's data through read-only tools. Without a key it gives labelled rule-based answers. |
| Sensor readings (flow, pressure, soil moisture, salinity) | **Simulated** by the server and labelled "simulated" on screen. No farm is connected. |
| Worker locations on the 3D twin | **Simulated**, placed in the zone of each worker's task. There is no GPS. |
| Control page (valves, pump, schedules) | **Simulated commands.** No equipment is connected, and the page says so. |
| Water savings | **Projected** from before and after measurements. Nothing has been measured on a working farm. |
| Farms, zones and workers | **Fictional demo data.** |
| ESP32 sensor node ([`hardware/`](hardware/esp32-flow-node/README.md)) | Arduino sketch and wiring notes. The API accepts its readings. It is **not part of the demo**, and we have no recording of it running, so please judge the software. |
| Photos and films on the website | **AI-generated illustrations**, listed in [docs/SOURCES.md](docs/SOURCES.md). 3D pictures are rendered from the site's own three.js models. |

## How it works

```mermaid
flowchart LR
    S["Zone readings<br>(simulated now; ESP32 or<br>LoRaWAN sensors later)"] -->|"POST /api/ingest"| API
    API["LiwaFlow API<br>Hono + TypeScript"] --> DB[("SQLite")]
    API --> D["Detection rules<br>observed vs baseline"]
    D --> A["Alert with evidence"]
    A -->|"manager"| T["Issue + field task"]
    T -->|"worker's phone"| M["Before measurement<br>repair<br>after measurement"]
    M --> V{"Conditions<br>comparable?"}
    V -->|"yes"| L["Impact ledger<br>projected L/day"]
    V -->|"no"| R["Needs another<br>measurement"]
    API -->|"server-sent events"| UI["Dashboard and field app<br>Next.js on GitHub Pages"]
    C["AI Copilot<br>Claude + read-only tools"] --> API
```

**Data:** the server keeps each demo farm in its own workspace, with these tables:

- **Farm:** `farms`, `zones`, `assets`, `devices`
- **Readings:** `telemetry`
- **Detection and repair:** `alerts`, `issues`, `issue_history`, `tasks`, `measurements`, `impact_ledger`
- **Accounts:** `workspaces`, `users`, `sessions`, `share_codes`
- **Other:** `activity_events`, `uploads`, `feedback`

## What is new

Many tools show water readings on a dashboard. LiwaFlow goes further: it closes the loop from a reading to a checked repair, and counts water only when the repair is proven.

1. **Alerts that show their evidence.** A possible leak needs flow at least 20 % above the zone's baseline *and* pressure at least 15 % below it. The alert lists the readings, the baseline and the tolerance, so a manager can see why it fired. The baseline rolls with recent normal data but cannot drift more than 15 % from the configured value. Stale or flat-lined sensors raise their own alerts instead of false leaks. See [`server/src/domain/detection.ts`](server/src/domain/detection.ts).
2. **A measuring cup instead of an expensive meter.** The worker times the leak into a cup, and the app turns millilitres and seconds into litres per minute. See `leakRateLpm` in [`server/src/domain/impact.ts`](server/src/domain/impact.ts).
3. **Savings count only when the test is fair.** Before and after measurements must have the same pump state, the same valve state and a similar line pressure. Otherwise the repair is not added to the ledger. See `compareConditions` in [`impact.ts`](server/src/domain/impact.ts) and `verifyIssue` in [`server/src/domain/issues.ts`](server/src/domain/issues.ts).
4. **Each repair counts once, and leftover leakage is shown.** The ledger keeps one entry per verified repair and shows any leak that remains. See [`server/src/domain/issues.ts`](server/src/domain/issues.ts) and [`server/src/domain/reports.ts`](server/src/domain/reports.ts).
5. **A Copilot that cannot invent or act alone.** It reads the farm through tools such as `list_alerts` and `get_impact_summary`, and it may create a task only after the manager agrees in the chat. See [`server/src/copilot/tools.ts`](server/src/copilot/tools.ts).

## Evidence from real users

Two friends of the team each completed all 6 tasks in separate desktop sessions in December 2026. The tasks ran from the dashboard to the impact ledger. Their results, and what we changed after their tests, are in the README under [Tested by real people](README.md#tested-by-real-people).

- **Tester 1:** 600 mL before and 0 mL after, over 30 s each.
- **Tester 2:** 1,500 mL before and 300 mL after, over 60 s each.
- **Ledger:** both projected 144 L a day of avoided leakage.
- **What we fixed:** tester 2 could not save an edited pressure value. Tapping the field now selects the whole value, and the error appears next to the field.

Before the real tests we also ran a scripted, simulated walkthrough to catch obvious problems. That walkthrough is not counted as user evidence. Neither tester used a phone, and nobody has used LiwaFlow on a working farm yet.

## Feasibility and impact

- **Who runs it:**
    - the farm manager uses the dashboard;
    - field workers use the phone app, which works with a cup and a stopwatch even without sensors;
    - during a pilot, our team would host the system and set it up.
- **What it costs today:**
    - both of our APIs share one small AWS server, roughly USD 20–25 a month ([deployment/aws](deployment/aws/README.md));
    - the websites are hosted free on GitHub Pages;
    - the Copilot is optional and is billed per question by Anthropic.
- **What a farm would add:**
    - flow and pressure sensors on the zones that matter most. The candidates are listed in [docs/TECHNOLOGY.md](docs/TECHNOLOGY.md);
    - the ESP32 node uses low-cost parts;
    - we have not priced or tested a farm kit yet.
- **Who benefits:**
    - the farm loses less water and pumping energy, and repairs are prioritised by size;
    - workers get clear tasks;
    - for Al Dhafra, less pressure on groundwater that is falling and getting saltier.
    - As an example of the formula: a 1.5 L/min leak on a zone irrigated twice a day for 60 minutes wastes 180 L a day, about 66 m³ a year. LiwaFlow tells the farm which leak that is and proves when it is fixed.
- **Next step:** test on real phones, then look for a Liwa farm for a supervised trial. We have no partnership with an Al Dhafra entity yet.

## Technical notes

| Path | What it holds |
| --- | --- |
| `app/` | Next.js pages: the public site (`app/page.tsx`), the dashboard (`app/app/portal/`) and the field app (`app/app/field/`) |
| `components/` | UI, including the 3D twin (`components/platform/twin-3d.tsx`) and the guided tour (`components/tour.tsx`) |
| `lib/` | API client, farm switcher, workers, control and tour logic |
| `server/src/domain/` | Detection, telemetry, issues, measurements, the impact ledger and reports |
| `server/src/routes/` | HTTP routes |
| `server/src/copilot/` | Claude tool loop and the rule-based fallback |
| `hardware/esp32-flow-node/` | Sensor node sketch |
| `deployment/aws/` | Server setup, deploy, backup and teardown scripts |

**Run it locally** (Node.js 22.18 or later):

```sh
npm ci && npm run dev                      # website on http://localhost:3000
cd server && npm install && npm run dev    # API on http://localhost:8788
```

Then open `http://localhost:3000/app/` and choose **Farm manager**. No environment variables are needed. Add `ANTHROPIC_API_KEY` to `server/.env` to use Claude in the Copilot.

**Tests:** 33 website tests and 34 API tests pass.

```sh
npm run lint && npm run typecheck && npm test && npm run build
cd server && npm test
```

The API tests cover detection, the impact formulas and the whole issue lifecycle.

## Changes since Milestone 3 (15 December)

- **16 Dec:**
    - real test results in the README;
    - a 3D farm and 3D equipment on the home page;
    - a new logo, a leak repair film and a link preview.
- **19 Dec:**
    - a farm switcher;
    - a 3D Digital Farm Twin with worker locations;
    - a Workers page;
    - a Control page for valves, pump and schedules.
- **19 Dec:**
    - 3D pictures in place of flat drawings;
    - brighter colours;
    - bold Archivo headings;
    - a guided tour of the website and the dashboard.
- **19 Dec:** this guide and the demo video.
