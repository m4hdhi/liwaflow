# LiwaFlow

**Protect every drop. Empower every farm.**

Farm Water Intelligence & Sustainability Platform for Liwa, Al Dhafra, Abu Dhabi, UAE.

Tatweer Hackathon Edition 2 | Track 1: Environment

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

- **Farmer Portal** (`/app/portal/`): KPIs; a live Digital Farm Twin with seven layers and streaming sparklines; explainable alerts that show observed vs baseline readings; issues on a lifecycle board; tasks; the impact ledger and environmental report; the water budget; device tokens; demo simulation controls; and an **AI Copilot** that uses Claude with farm-data tools, or a labelled rule-based fallback when no key is set.
- **Field Assistant** (`/app/field/`, mobile-first): tasks, a leak-measurement wizard with stopwatch and live L/min, repair, follow-up measurement, verification with projected savings, issue reporting with photo, and history. Open it on a phone from the portal's QR code.
- **API** (`server/`): Hono + SQLite. It provides demo sandboxes and real accounts, a telemetry simulator, device ingest (ESP32 sketch in `hardware/`), rule-based detection with evidence, the issue lifecycle, measurement verification, an impact ledger that counts each repair once, and server-sent events. See [docs/API.md](docs/API.md).

Honesty rules hold throughout. Demo telemetry is **simulated** and labelled as such. Alerts are possible causes, not diagnoses. Savings are projections from verified before/after measurements under comparable conditions, residual leakage remains, and nothing has been field-validated yet.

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

The Liwa Systems publication repository, `icymust/liwaflow`, pulls the approved source from `m4hdhi/liwaflow` and publishes it through GitHub Pages at [liwa-system.pagik.eu](https://liwa-system.pagik.eu/). See the [deployment runbook](docs/DEPLOYMENT.md) for first-time setup, DNS and rollback.

Photography-style imagery is generated and labelled as illustrative. The site uses locally bundled Geist. See the sources register for provenance and official references. The ecosystem section links to the [Liwa Roots website](https://tatweer.pagik.eu).

## Documentation
- [Product specification](docs/PRODUCT.md)
- [API and platform backend](docs/API.md)
- [ESP32 flow node](hardware/esp32-flow-node/README.md)
- [Design direction](docs/DESIGN.md)
- [Technology and candidate hardware](docs/TECHNOLOGY.md)
- [Sources and asset register](docs/SOURCES.md)
- [Phase 1.1 brief](docs/tasks/PHASE-01-1-INTELLIGENCE.md)
- [GitHub Pages deployment](docs/DEPLOYMENT.md)
- [API hosting on AWS](deployment/aws/README.md)
- [Roadmap](docs/ROADMAP.md)
- [Phase 1 implementation brief](docs/tasks/PHASE-01-PUBLIC-WEBSITE.md)
