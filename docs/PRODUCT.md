# LiwaFlow product specification

## Purpose
Protect agricultural water resources and improve practical maintenance in Al Dhafra. Demonstrate a complete, measurable cycle of detecting, investigating, repairing and verifying irrigation problems. Date palm plantations are the primary demo, not a product restriction. Other crops and agricultural activities can be represented where relevant.

## Problem and audience
Farm owners and managers need current zone-level conditions, prioritized tasks, maintenance history and environmental outcomes. Workers need quick, low-friction reporting and practical instructions. Existing monitoring products may already offer advanced features; we are not claiming that any individual LiwaFlow feature is unique. Our proposed differentiation is a coherent sensor-agnostic, manual-first operational workflow and a shared farm ecosystem with Liwa Roots. Validate the value proposition with real users before making strong comparative claims.

## Product loop
Monitor -> Detect -> Investigate -> Prioritize -> Repair -> Verify -> Learn -> Measure impact.

The system accepts manual reports without IoT and can later ingest sensor telemetry. Increased flow and reduced pressure relative to an appropriate baseline may indicate a leak, but are not proof. Workers confirm conditions on site. Record before/after measurements and conditions. Keep open issues, provisional results, and verified repairs distinct. Use comparable irrigation conditions (including pressure and relevant valve/pump states) to verify reductions.

## Liwa Roots ecosystem
Liwa Roots: agrotourism, membership, local agricultural products, palm adoption/cultivation, community engagement and farm revenue.

LiwaFlow: water conservation, monitoring, infrastructure maintenance, resource efficiency and environmental reporting.

Both are intended to support the same farm network. Farmers may use existing revenue (including membership revenue) for plantation improvements at their discretion. No mandatory allocation percentage, new member payment, donation, environmental sponsorship or separate LiwaFlow member portal. Planned shared identity may use common farm and zone IDs; shared authentication, APIs and synchronization are not implemented. Never invent the Liwa Roots URL; use a verified link if supplied later. Use wording such as “Designed to work alongside Liwa Roots.”

## Interfaces
### Public Website (Phase 1)
Explain the problem, differentiated workflow, equipment, conceptual farm map, worker experience, environmental calculation and Liwa Roots relationship. Provide working interactive educational previews, not a fake operational dashboard. See the phase brief for section-level requirements.

### Farmer Portal (implemented on `feat/backend`, `/app/portal/`)
Implemented: overview KPIs; a Digital Farm Twin of the eight zones with the Overview, Issues, Water, Soil, Infrastructure, History and Data quality layers and live sparklines; zone details with freshness, source and baselines; alerts with evidence that convert into an issue and a field task; the issue lifecycle board; tasks; the impact ledger and environmental report; the water budget; device registration; demo simulation controls; the AI Copilot; and a QR code to open the field app on a phone. The original design brief follows.

Map-first desktop workspace, responsive. Initial navigation proposal: Overview, My Farm, Water Management, Sustainability (subject to review). Central Digital Farm Twin is a conceptual digital representation of plantation zones, crops, irrigation lines, valves, tanks, pumps, sensors and issues, rather than a validated physical simulation. Layers: overview, issues, water, soil, infrastructure; show history via selected zone details. Display current readings, last updated time, data source, baseline where appropriate, issue type, severity, assigned task and measurement history. Avoid equating “no reported issues” with proven health; represent missing/stale data. Preserve history even after repair. Surface recurring issues as rule-based observations rather than guaranteed predictions.

### Field Assistant (implemented on `feat/backend`, `/app/field/`)
Implemented: My Tasks, task detail, a measurement wizard (pump and valve state, pressure, stopwatch, mL → live L/min, optional photo), start repair, mark repaired, follow-up measurement, verification with the projected-savings result, Report Issue (zone, asset, type, note, photo) and History. State is shared live with the portal. QR asset labels, multilingual support, offline sync and voice notes are not implemented. The original design brief follows.

Mobile-first: My Tasks, Report Issue, History. Select zone or asset; photo optional; issue description/type; measurements; start repair; record completion; repeat measurement; verify. QR asset labels, multilingual support (Arabic, Urdu, Hindi as candidates), offline sync and voice notes may follow. Field reports and manager state should share a data model later. Design for outdoor use and minimal typing.

## Information model
Implemented in `server/migrations/001_init.sql`: workspaces (demo or live), users, sessions, farms, zones (crop, schedule, baselines), assets, devices, telemetry (source: simulated, device or manual), alerts (with evidence), issues and issue history, tasks, measurements, impact ledger (one row per verified issue), activity events and feedback. IDs are stable and every reading records its source. Farm Digital Passport remains a future shared view of assets, infrastructure, maintenance and environmental indicators.

Issue lifecycle (implemented): Reported -> Investigating -> In repair -> Awaiting verification -> Verified or Needs further repair. Incomparable measurements remain provisional. Verification tolerance must be configurable and justified; a demo tolerance is not an industry standard. A worsening rate must be visible as increased loss.

## Illustrative demonstration dataset
One fictional demo plantation, eight zones. The default illustrative irrigation schedule is two 60-minute cycles per day, not a recommended watering schedule. Use consistent zone IDs and labels across previews; these values are not agronomic targets.

| Zone | Crop | Flow L/min | Pressure bar | Soil moisture % VWC | Example condition |
|---|---|---:|---:|---:|---|
| A | Medjool | 22 | 2.4 | 28 | No reported issue |
| B | Khalas | 24 | 2.3 | 26 | No reported issue |
| C | Medjool | 34 | 1.4 | 39 | Possible leak (baseline example: 22 L/min, 2.4 bar) |
| D | Barhi | 20 | 2.4 | 27 | No reported issue |
| E | Khalas | 18 | 2.1 | 12 | Low moisture example |
| F | Vegetables | 16 | 2.2 | 29 | No reported issue |
| G | Date palms | 22 | 2.3 | 24 | Elevated soil EC flag (illustrative) |
| H | New plantation | 15 | 2.2 | 25 | No reported issue |

Zone C: example joint J-04 has a manually measured 1.2 L/min leak before repair, 0.1 L/min afterward. Zone flow readings are distinct from local joint leakage; do not infer the joint leakage value from the zone anomaly or count the same loss twice. Use fictional, relative or clearly labelled historical events. Do not claim that these readings came from Liwa.

## Impact methodology
Leak rate L/min = (collected mL / 1000) * (60 / measurement seconds). Duration must be greater than zero; collected volume may be zero.

Daily projected avoided leakage (L) = (before L/min - after L/min) * irrigation minutes per cycle * cycles per day.
30-day projection = daily value * 30.
365-day projection = daily value * 365.
Percentage reduction = (before - after) / before * 100 when before > 0; otherwise show N/A. Negative changes mean increased leakage, not savings. Nonnegative finite inputs only; cycles per day should be whole and total minutes cannot exceed 1440. Do not confuse irrigation leakage with all farm water use or measured savings at the well.

Reference scenario: before 1.2 L/min, after 0.1 L/min, 60 minutes/cycle, two cycles/day. Before daily leakage 144 L; after 12 L; difference 132 L/day; 3,960 L/30 days; 48,180 L/365 days (48.18 m3); reduction 91.7%. Assumes an unchanged schedule, comparable measurement conditions and persistent repair effectiveness. Residual leakage remains. No actual annual savings claimed.

Future impact reporting must avoid duplicate counting of repairs and distinguish telemetry, manual measurements and projections. Field validation is required before claiming real impact or agronomic efficacy.

## Non-goals
No payments, marketplace, member sponsorships, complex auth, real AI, automatic physical irrigation control or live telemetry in Phase 1. Future AI/predictive maintenance requires validated data and evaluation. Do not prescribe irrigation changes based on illustrative moisture or EC readings alone.

## Phase 1.1 public intelligence previews

The public story follows Monitor → Understand → Predict → Act → Verify → Learn. Existing farm equipment and manual reporting provide an entry point. The intelligence preview demonstrates six explainable scenarios and navigation to seven Farm Twin layers. Unavailable readings remain unknown. Zone assumptions vary by crop, plant age, soil and operating conditions. The asset and impact passports, water budget and soil profile illustrate how field evidence could inform future decisions. An environmental report counts each verified intervention once.

Liwa Systems is the umbrella for LiwaFlow and Liwa Roots. The proposed regional network uses informed participation and governed aggregation. Farms can progress from Essential to Connected to Intelligent as their infrastructure and data mature. Phase 1.1 includes no operational data sharing or trained model.

## AI-assisted farm operations

LiwaFlow’s AI vision combines the digital farm twin, connected environmental readings, farm records and field work. The public Intelligence Lab explains simulated anomalies using rules, observed values and zone baselines. A suggestion starts an inspection. A field observation or measurement establishes what happened.

The AI Copilot concept illustrates how a future assistant could retrieve authorized farm records, explain unusual readings, review water consumption, prioritize maintenance and summarize environmental results. The public conversation is scripted against the same Zone C fixture as the Intelligence Lab. Conversational generation, multilingual support and voice input are planned.

On `feat/backend` the platform includes a working Copilot. It answers from the signed-in workspace through read-only tools, and it can create a task for a manager only after explicit confirmation. It uses Claude when an API key is configured and a deterministic rule-based answer otherwise, and labels which mode answered. It follows the same honesty rules: anomalies are possible causes, missing data is unknown, simulated telemetry is labelled, and savings are projections. Multilingual support and voice input remain planned.
