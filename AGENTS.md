# LiwaFlow repository instructions

## Mission and scope
LiwaFlow is a Farm Water Intelligence & Sustainability Platform for agricultural farms in Liwa, Al Dhafra, UAE (Tatweer Hackathon Edition 2, Track 1: Environment). It complements Liwa Roots, which supports farm revenue, agricultural memberships, agrotourism and local products. LiwaFlow focuses on water resources, field maintenance and environmental outcomes. Do not add separate member sponsorships, payments or a member portal.

Before a substantial task, read `docs/PRODUCT.md`, `docs/DESIGN.md`, `docs/ROADMAP.md` and relevant phase instructions in `docs/tasks/`. Consult `docs/TECHNOLOGY.md` for proposed equipment and integration boundaries. The user's latest explicit instruction takes precedence over these planning documents. Record significant approved changes in the relevant docs. Do not silently extend the requested phase.

## Current phase
Phases 2–5 are implemented as a working platform: the LiwaFlow API in `server/` (Hono, SQLite, demo sandboxes, telemetry simulator, rule-based detection, issue lifecycle, impact ledger, device ingest, Copilot) and the Farmer Portal and Field Assistant under `app/app/`. See README and `docs/API.md`. Keep the public site's previews intact. Do not add physical irrigation control, real payments or new external services without approval. No placeholder routes or dead CTAs.

## Engineering
- Inspect the repository and preserve existing approved work. Do not overwrite unrelated files or reset Git history.
- If starting from an empty app, prefer Next.js App Router, TypeScript, Tailwind CSS and Lucide. Use stable compatible dependencies, CSS or lightweight motion, and SVG for technical graphics. If scaffolding refuses a nonempty folder, scaffold in a temporary directory and merge intentionally; preserve these documents and existing Git metadata.
- Keep UI, demo data and calculation logic separate; use reusable components and strict types. Avoid speculative abstractions and unnecessary dependencies.
- Keep Phase 1 runnable without API keys, paid services or network-dependent runtime assets. Store visual assets locally where permitted.
- No credentials, tokens or secrets in source, client bundles or commits. Do not create accounts, purchase services or modify global Codex settings.
- Prepare for future telemetry adapters only where useful; do not implement a live integration or physical irrigation control in Phase 1.

## Product and design
- Use original, premium visual storytelling: desert agriculture, water, technical diagrams, human field work. Avoid repetitive cards, generic AI aesthetics, duplicated photos and clutter.
- Maintain the design relationship with Liwa Roots without assuming its exact assets or code are available. Use a distinct teal/water identity for LiwaFlow.
- English first; responsive, keyboard accessible, readable in bright light where relevant, reduced-motion friendly. Do not make colour the only status indicator.
- Mark prototype previews, simulated readings and projected savings clearly, near the values or feature. Never invent installed devices, real farm data, partners, endorsements, AI capabilities or integrations. Sensor anomalies are possible causes, not confirmed diagnoses.
- Cite reliable sources for material local environmental claims and manufacturer specifications. Verify current ThingsBoard plan/licence before integration. Document image rights and geographic provenance; do not represent an illustration or unrelated farm as a verified photo of Liwa.
- Follow the water-saving formulas in `docs/PRODUCT.md`. A repair is not verified without a comparable follow-up measurement; residual leakage is not zero. Forecast savings are not measured annual outcomes.

## Delivery and validation
- Run appropriate install, lint, typecheck, tests and production build. Test calculations, interaction states, navigation and responsive layouts. Where possible, inspect the rendered site on desktop and mobile.
- Report only checks actually run, with failures and limitations. List significant decisions or deviations. Keep README and roadmap aligned with implemented features.
- Do not deploy, push, or proceed to another phase unless requested. Deliver a working implementation for the requested phase, not merely a plan.

## GitHub Pages publication
- Develop in `m4hdhi/liwaflow`. The publication repository `icymust/liwaflow` owns the deployment workflow. Keep the source-side workflow template in sync when making approved publication changes.
- Keep Phase 1 compatible with a static export in `out/`, using the origin root of the configured Pages domain. Keep ThingsBoard credentials and future server-side integrations outside the Pages site and its build.
- Follow `docs/DEPLOYMENT.md` for publication, domain configuration, validation and rollback.

## Phase 1.1 public demonstrations
Follow `docs/tasks/PHASE-01-1-INTELLIGENCE.md` for the rule-based Intelligence Lab, Farm Twin layers and the research, maintenance and validation sections. Mark simulated readings, missing values and future models near the feature. Treat government targets and historical observations as distinct from LiwaFlow metrics. The canonical URL follows the active Pages configuration.
