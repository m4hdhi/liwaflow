# LiwaFlow

**Protect every drop. Empower every farm.**

Farm Water Intelligence & Sustainability Platform for Liwa, Al Dhafra, Abu Dhabi, UAE.

Tatweer Hackathon Edition 2 | Track 1: Environment

[**Open the live demo**](https://liwa-system.pagik.eu/app/) and choose **Farm manager**. No sign-up is needed. · [Project website](https://liwa-system.pagik.eu/) · [How it was tested](#tested-by-real-people)

**Judges:** start with [JUDGES.md](JUDGES.md). It has a 3-minute walkthrough, the demo video, a diagram of how it works, what is new, and what is real and what is simulated.

## Changes since Milestone 3

Milestone 3 closed on 15 December. Since then:

- **Dashboard:**
    - a farm switcher;
    - a 3D Digital Farm Twin that shows workers in the zone of their task (simulated location);
    - a Workers page;
    - a Control page for valves, pump and schedules (simulated commands).
- **Website:**
    - a 3D farm and 3D equipment instead of flat drawings;
    - brighter colours and bold Archivo headings;
    - a new logo and a leak repair film;
    - a guided tour of the website and the dashboard.
- **Evidence:**
    - real test results in this README;
    - [JUDGES.md](JUDGES.md);
    - a [demo video](https://liwa-system.pagik.eu/video/liwaflow-demo.mp4).

## The idea
Farm workers can find a leaking irrigation joint without knowing how much water is being lost, which repair to prioritize, or whether the repair was successful. LiwaFlow proposes a practical workflow combining manual field observations, compatible agricultural equipment, zone-level monitoring, maintenance history and transparent estimates of water savings.

LiwaFlow is designed to work alongside Liwa Roots. Liwa Roots supports farm income and community engagement; LiwaFlow helps farms manage water resources and infrastructure. Farmers may allocate their existing revenues toward plantation improvements. No additional member sponsorship or separate payments are proposed.

## Product vision
- **Public Website:** explains the challenge, proposed technology, equipment, environmental impact and ecosystem, with interactive conceptual previews.
- **Farmer Portal:** a map-first farm management experience with irrigation zones, issue history and maintenance workflows.
- **Field Assistant:** mobile-first reporting, measurements, repair tasks and verification.
- **IoT infrastructure:** proposed support for compatible sensors and existing equipment, with ThingsBoard as a candidate telemetry platform.

## Status
The public website (Phase 1–1.3) explains the challenge with interactive previews on a fictional plantation: the Intelligence Lab, a seven-layer Farm Twin, the Field Assistant walkthrough and the water-savings calculator.

The **live platform** makes the workflow work end to end:

- **Farmer Portal** (`/app/portal/`): KPIs; a farm switcher for several farms in one browser; a live Digital Farm Twin in 3D or as a seven-layer map, with streaming sparklines and workers shown in the zone of their task (simulated location, no GPS); a Workers page with who is on shift and task assignment; a Control page to open or close valves, start or stop the pump and set schedules (simulated commands, no equipment connected); explainable alerts that show observed vs baseline readings; issues on a lifecycle board; tasks; the impact ledger and environmental report; the water budget; device tokens; demo simulation controls; and an **AI Copilot** that uses Claude with farm-data tools, or a labelled rule-based fallback when no key is set.
- **Field Assistant** (`/app/field/`, mobile-first): tasks, a leak-measurement wizard with stopwatch and live L/min, repair, follow-up measurement, verification with projected savings, issue reporting with photo, and history. Open it on a phone from the portal's QR code.
- **API** (`server/`): Hono + SQLite. It provides demo sandboxes and real accounts, a telemetry simulator, device ingest (ESP32 sketch in `hardware/`), rule-based detection with evidence, the issue lifecycle, measurement verification, an impact ledger that counts each repair once, and server-sent events. See [docs/API.md](docs/API.md).

Honesty rules hold throughout. Demo telemetry is **simulated** and labelled as such. Alerts are possible causes, not diagnoses. Savings are projections from verified before/after measurements under comparable conditions, any leakage left after a repair is shown, and nothing has been field-validated yet.

## Tested by real people
Two friends of the team tested LiwaFlow in December 2026, in separate demo sessions on a desktop. Each completed all 6 tasks: review the dashboard, investigate an alert, ask the Copilot, create a repair task, record the repair and check the impact ledger.

| | Tester 1 | Tester 2 |
|---|---|---|
| Tasks completed | 6 of 6 | 6 of 6 |
| Before the repair | 600 mL in 30 s (1.2 L/min) | 1,500 mL in 60 s (1.5 L/min) |
| After the repair | 0 mL in 30 s (0 L/min) | 300 mL in 60 s (0.3 L/min) |
| Projected avoided leakage | 144 L/day | 144 L/day |

The testers entered demo measurements, so these figures show that the workflow and calculation work. They are not water saved on a farm. The projection assumes two 60-minute irrigation cycles a day.

**What we changed:** tester 2 edited the prefilled pressure, got 1.414 instead of 1.4 and could not save. Tapping the field now selects the whole value, and the error appears next to it. The result page also says when no leak was measured after a repair.

**Not tested yet:** a full run on a real phone, and any use on a working farm.

## Run locally

Use Node.js 22.18 or later and npm. The public site needs no environment variables.

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). To run the live platform as well, start the API in a second terminal:

```sh
cd server
npm install
npm run dev
```

Then open [http://localhost:3000/app/](http://localhost:3000/app/) and choose **Farm manager** or **Field worker**. The site calls `NEXT_PUBLIC_API_URL`, which defaults to `http://localhost:8788`. The Copilot uses Claude when `ANTHROPIC_API_KEY` is set in `server/.env` and answers in rule-based mode otherwise.

Checks:

```sh
npm run lint && npm run typecheck && npm test && npm run build
cd server && npm test && npm run typecheck && npm run build
```

The site uses Next.js App Router, TypeScript, Tailwind CSS and Lucide. Page composition and styles live in `app/` (the platform in `app/app/`), interactive UI in `components/` (the platform in `components/platform/`), demo data, calculation logic and the API client in `lib/`, and local images in `public/images/`.

**Demo script (about 3 minutes):** start a manager demo → Simulation → *Pipe leak* in Zone A → watch the twin and the alert appear (about 30 s) → *Create issue & field task* → *Field app* (or scan the QR code on a phone) → measure before (e.g. 450 mL in 30 s) → Start repair → Mark repaired → measure after (e.g. 30 mL in 30 s) → Verify → back in the portal, the impact ledger updates and the Zone A alert resolves.

## Deployment

`npm run build` exports the site to `out/`; the build reads `NEXT_PUBLIC_API_URL` (set it as a repository variable for the deploy workflow). The API runs on AWS (EC2, Docker Compose, Caddy with automatic HTTPS) at `https://flow-api.13-61-38-98.sslip.io`, next to the Liwa Roots API; [`deployment/aws/`](deployment/aws/README.md) holds the setup, deploy, backup and teardown scripts. Preview the export with `python3 -m http.server 4173 --bind 127.0.0.1 --directory out`.

A push to `main` in this repository runs the checks, builds the site and publishes it through GitHub Pages at [liwa-system.pagik.eu](https://liwa-system.pagik.eu/) (see [`deploy.yml`](.github/workflows/deploy.yml)). The [deployment runbook](docs/DEPLOYMENT.md) describes an earlier setup with a separate publication repository.

Photography-style imagery is generated; the sources register records each file. The site uses locally bundled Archivo (SIL Open Font License) and offers a guided "Take a tour" on the home page and in the demo portal. See the sources register for provenance and official references. The ecosystem section links to the [Liwa Roots website](https://tatweer.pagik.eu).

## Documentation
- [Product specification](docs/PRODUCT.md)
- [API and platform backend](docs/API.md)
- [ESP32 flow node](hardware/esp32-flow-node/README.md)
- [Design direction](docs/DESIGN.md)
- [Technology and candidate hardware](docs/TECHNOLOGY.md)
- [Sources and asset register](docs/SOURCES.md)
- [GitHub Pages deployment](docs/DEPLOYMENT.md)
- [API hosting on AWS](deployment/aws/README.md)
- [Roadmap](docs/ROADMAP.md)
