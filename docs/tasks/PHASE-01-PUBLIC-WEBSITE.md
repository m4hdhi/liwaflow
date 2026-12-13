# Codex task: Phase 1 – Public Website

Repository: https://github.com/m4hdhi/liwaflow

## Assignment
Read AGENTS.md and all relevant docs in the repository before changing code. Inspect existing files and preserve the starter documentation and Git history. Implement a polished, working, responsive English-language public website at `/`. This is a real implementation task, not a request for a plan. The full Farmer Portal, Field Assistant and live ThingsBoard integration will be built in later, separately approved phases.

## Deliverables
Establish the frontend project, original brand mark/favicon, reusable design system, local visual asset library, typed illustrative data, public landing page, interactive technical farm illustration, interactive zone preview, working savings calculator and clear ecosystem messaging. Update README with actual run/build/test/deployment instructions; update docs to match implemented state. Do not create `.codex/config.toml` unless the user explicitly requests it.

## Navigation
Home, Solutions, Technology, Impact, Ecosystem; primary CTA Explore Platform. Use section anchors and an accessible mobile menu. All links and CTAs must work. No fake login or dead portal routes.

## Page story and section requirements

### 01 / Hero
Headline: “Protect every drop. Empower every farm.”
Supporting copy: “Intelligent water management connecting agricultural technology, people and sustainable farming in Liwa.”
Mention “Part of the Liwa Roots ecosystem” with wording that does not imply a live technical integration. Use an immersive landscape with green plantations and desert contrast, an original brand identity and restrained technical overlay. CTAs: Explore the Platform and Discover Our Technology.

### 02 / The Water Challenge
Headline: “Growing agriculture. Limited resources.”
Explain leaks, uneven irrigation, soil salinity risks, fragmented equipment data and maintenance prioritization. Show field infrastructure and worker photography with concise text. Research local/regional facts from authoritative sources, cite them and avoid fabricated numbers. Frame the leak maintenance problem as the MVP focus; other environmental use cases are proposed extensions.

### 03 / Beyond Smart Irrigation
Headline: “More than monitoring. Built for action.”
Explain the difference between collecting sensor data alone and a complete operational cycle: Monitor -> Detect -> Investigate -> Prioritize -> Repair -> Verify -> Learn -> Measure Impact. Use an original visual or narrative sequence, not an eight-card wall. A monitoring-only example is a conceptual comparison, not a claim that named competitors lack maintenance or analytics features. Emphasize manual-first entry, gradual equipment integration, field workers, zone history and measurable outcomes.

### 04 / Explore the Intelligent Farm
Signature section: a detailed original isometric or technical SVG illustration of an example plantation, with water source, tank, pump, main/branch pipes, date palm rows, zones, flow meters, pressure and soil sensors, gateway and field worker. Show water/data paths and interactive hotspots (minimum water source, flow, pressure, soil, gateway, worker). Each hotspot displays equipment/function/why it matters/how LiwaFlow could use it. Provide keyboard-accessible controls and mobile reflow. Label this as a conceptual illustration, not a live farm.

### 05 / Connected Technology
Headline: “Your existing infrastructure. New possibilities.”
Explain candidate hardware categories in TECHNOLOGY.md, with verified official model names, suitable local images or original illustrations, brief descriptions and links. Show equipment -> connectivity -> IoT platform -> LiwaFlow -> users. ThingsBoard is a proposed supporting technology, not an implemented integration. Verify current documentation before claiming free-tier details or technical compatibility. Do not make this an equipment shop or imply partnerships. Use informative editorial layouts, not only a repetitive product card grid.

### 06 / Farm Intelligence and Digital Farm Twin
Headline: “Understand your farm. Not just your sensors.”
Create a high-quality interactive conceptual Farmer Portal preview. The map is the central feature, near the top of the preview. Use the eight-zone dataset in PRODUCT.md with consistent IDs and states. Allow selection of a zone and switches for Issues, Water and Soil. Show crop, demo readings, issue status, possible cause, suggested inspection and example maintenance history for selected zones. Show example recurring issues. Distinguish missing/no reported issues from confirmed health. Clearly label all values as illustrative and features as preview. Do not implement full portal navigation, repair management or actual AI in this phase.

### 07 / Field Assistant
Headline: “Empowering the people who care for our farms.”
Use field worker photography and original mobile mockups. Show Today's Tasks, Report an Issue and Verify Repair. Explain location selection, photo reports, measurements, task completion and follow-up verification. Show how manual reporting works even without IoT. QR identification, multilingual support and offline reporting are future capabilities. The mockups should be readable and stylistically consistent with the future Farmer Portal. Do not create a full mobile app now.

### 08 / Environmental Impact
Headline: “Small repairs. Meaningful impact.”
Use an illustrative before/after repair, with clear disclosure that visuals/data are examples. Default: 1.2 L/min before, 0.1 L/min after, 60 minutes/cycle, two cycles/day. Projected avoided leakage: 132 L/day, 3,960 L/30 days, 48,180 L/365 days, 91.7% reduction. Residual leakage remains. Create a functional calculator with four adjustable inputs, clear units, comparisons and daily/monthly/annual values. Follow PRODUCT.md formulas, constraints, negative results and zero-baseline handling. Explicitly state comparable conditions, fixed schedule and persistent repair assumptions. Do not present estimates as actual measured water savings or extrapolate an unrelated farm-wide reduction.

### 09 / The Liwa Ecosystem
Headline: “Two platforms. One sustainable future.”
Explain Liwa Roots (agrotourism, membership, local products, community, farm revenue) and LiwaFlow (water, monitoring, maintenance, resource efficiency, environmental reporting) as complementary products for the same intended farm network. Use an original diagram to show how existing farm income can be allocated by owners to infrastructure improvements, with LiwaFlow helping evaluate them. No new membership payments, irrigation sponsorships or dedicated member portal. Say “Designed to work alongside Liwa Roots.” Do not invent a website URL, live synchronization or an existing API connection. Use a verified Liwa Roots link if available; otherwise display the brand name and leave a documented future link configuration.

### 10 / Experience LiwaFlow
Show two distinct, visually compelling entry points: Farmer Portal (“Monitor your farm. Manage resources. Track improvements.”) and Field Assistant (“Find problems. Report issues. Verify repairs.”). At this stage, link to the working conceptual map or worker walkthrough on the page, explicitly labelled as previews. Future routes can replace these targets when implemented.

### Footer
Brand, description, anchor links, Liwa Roots ecosystem, Tatweer Hackathon Edition 2, Track 1: Environment, Liwa/Al Dhafra/UAE, and appropriate source links. No implied endorsement.

## Visual quality
Follow DESIGN.md. Use cinematic imagery, original diagrams, large typography, clear narrative and varied layouts. Avoid repeated photos, generic gradients, unnecessary animation and endless identical cards. Store appropriately licensed assets locally, document sources, optimize load sizes and provide alt text. If tools cannot obtain suitable images, use original technical illustrations and report what needs replacing. Never use fake attribution. Keep mockups clearly distinguishable from real operational screens.

## Implementation and testing
Use existing app structure if suitable; otherwise scaffold Next.js App Router + TypeScript + Tailwind CSS with stable compatible dependencies. If the root contains documentation and scaffolding rejects it, scaffold temporarily and merge, preserving docs and Git. Use reusable section components, separate demo data and pure calculation logic, responsive layouts and accessible controls. No mandatory API keys or external runtime services. No backend/auth/payments/marketplace/real AI/live IoT/physical control.

Acceptance checks:
- Install and run the app; run production build, lint and typecheck using actual project scripts.
- Test calculator reference values (132, 3960, 48180, 91.7%), equal rates, zero baseline, worsening leakage, invalid inputs and schedule constraints.
- Test every hotspot, zone selection, map layer, CTA and mobile navigation.
- Inspect desktop/tablet/mobile rendered layouts where possible; ensure no horizontal overflow, dead links, broken images or missing keyboard focus.
- Review all claims, equipment sources, image rights, demo labels and roadmap labels.
- Keep README, SOURCES and ROADMAP accurate; record implementation decisions and outstanding limitations.

## Final response to user
Summarize implemented features, project structure, source/asset status, commands, checks actually run and results, deployment instructions and remaining limitations. Include visual review findings if performed. Do not claim checks or integrations that were not performed. Do not start Phase 2 without a separate instruction. Do not push or deploy unless requested.

Build the actual Phase 1 implementation now.
