# Roadmap

Current state: the Phase 1 public website is live on GitHub Pages. On the `feat/backend` branch, Phases 2–5 are implemented as a working platform: an API in `server/`, the Farmer Portal at `/app/portal/` and the Field Assistant at `/app/field/`. Demo sandboxes use simulated telemetry. Phase 6 (user testing and presentation evidence) is in progress.

| Phase | Scope | Completion gate |
|---|---|---|
| 1 (implemented locally) | Project foundation and Public Website | High-quality responsive site; interactive farm illustration, zone preview and water calculator; clear ecosystem story; verified claims; build and checks |
| 1.1 | Public intelligence expansion | Six-scenario lab, seven Farm Twin layers, maintenance and impact previews, sourced positioning and pilot roadmap |
| 1.3 | Homepage refinement | Chapter-level navigation, capability matrix, compact Intelligence Lab and grouped product previews |
| 2 (implemented, `feat/backend`) | Farmer Portal and Digital Farm Twin | Zone-grid twin with seven layers, live sparklines, zone details, alerts with evidence, issue board, tasks, impact ledger, water budget, devices, AI Copilot |
| 3 (implemented, `feat/backend`) | Field Assistant | Mobile tasks, issue reporting with photo, stopwatch measurement wizard, repair, follow-up and verification; shares live state with the portal over SSE; QR share-to-phone |
| 4 (implemented, `feat/backend`) | IoT and virtual sensors | Server-side simulator with injectable scenarios; device ingest with per-device tokens (ESP32 sketch in `hardware/`; a ThingsBoard rule-chain webhook can post to the same endpoint); source labels on every reading. ThingsBoard licensing is not yet reviewed |
| 5 (implemented, `feat/backend`) | End-to-end environmental workflow | Alert/report → investigate → repair → verify → impact ledger (counted once); residual leakage, provisional incomparable measurements and increased loss handled. Recurring-issue insights are not yet implemented |
| 6 (in progress) | Quality, evidence and hackathon presentation | Tested demo, accurate README, reproducible walkthrough, documented limitations and field-validation proposal |
| 6.1 (implemented, client side) | Multi-farm, workforce and control | Farm switcher over saved sessions; 3D zone twin from live zone data; Workers page with task-based simulated locations; Control page with simulated pump and valve commands and a command log, and schedules saved through the zones API. Real GPS, real actuators and server-side command storage are not implemented |

Phases 2–5 were started at the team's explicit request for the hackathon build. Update this document only to reflect actual implementation or approved changes. No field pilot has validated the detection thresholds or savings yet. Future enhancements include Farm Digital Passport, QR asset labels, multilingual and offline field reporting, predictive maintenance and additional crop/zone support. Avoid treating these ideas as committed features until reviewed.
