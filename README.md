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
The Phase 1.3 homepage leads from the water challenge and research through a basic monitoring comparison to grouped product previews, environmental impact and Liwa Systems. The public website includes the six-scenario Intelligence Lab, a seven-layer Farm Twin, regional research, maintenance and environmental passports, water budgeting, a regional intelligence concept and a validation roadmap. It includes the interactive farm illustration, eight-zone Digital Farm Twin, Field Assistant walkthrough, and water savings calculator. The previews use a fictional plantation, simulated readings and projected savings.

## Run locally

Use Node.js 22.18 or later and npm. No API keys or environment variables are required.

```sh
npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The site uses Next.js App Router, TypeScript, Tailwind CSS and Lucide. Page composition and styles live in `app/`, interactive UI in `components/`, demo data and calculation logic in `lib/`, and local images in `public/images/`.

## Deployment

`npm run build` exports the site to `out/`. Preview the export with `python3 -m http.server 4173 --bind 127.0.0.1 --directory out`.

The Liwa Systems publication repository, `icymust/liwaflow`, pulls the approved source from `m4hdhi/liwaflow` and publishes it through GitHub Pages at [liwa-system.pagik.eu](https://liwa-system.pagik.eu/). See the [deployment runbook](docs/DEPLOYMENT.md) for first-time setup, DNS and rollback.

Photography-style imagery is generated and labelled as illustrative. The site uses locally bundled Geist. See the sources register for provenance and official references. The ecosystem section links to the [Liwa Roots website](https://tatweer.pagik.eu).

## Documentation
- [Product specification](docs/PRODUCT.md)
- [Design direction](docs/DESIGN.md)
- [Technology and candidate hardware](docs/TECHNOLOGY.md)
- [Sources and asset register](docs/SOURCES.md)
- [Phase 1.1 brief](docs/tasks/PHASE-01-1-INTELLIGENCE.md)
- [GitHub Pages deployment](docs/DEPLOYMENT.md)
- [Roadmap](docs/ROADMAP.md)
- [Phase 1 implementation brief](docs/tasks/PHASE-01-PUBLIC-WEBSITE.md)
