# Evidence and visual asset register

Phase 1 uses original conceptual diagrams, generated imagery and illustrative data. The register below records the sources used on the public site.

## Environmental claims to research before publishing
Prefer authoritative UAE sources, such as Environment Agency – Abu Dhabi (https://www.ead.gov.ae/), Abu Dhabi Agriculture and Food Safety Authority (https://www.adafsa.gov.ae/) and UAE Ministry of Climate Change and Environment (https://www.moccae.gov.ae/). Find specific relevant reports or pages on groundwater, agriculture, irrigation and salinity. Record the exact source, date, geographic scope and claim. Do not generalize UAE-wide statistics as Liwa-specific measurements.

## Technical claims
Consult manufacturer and ThingsBoard references in TECHNOLOGY.md. Check the exact model and feature, current pricing/licence if relevant, and applicable limits. Do not infer partnerships from a product reference.

## Register template (fill during implementation)
| Claim or asset | Exact source URL / local file | Publisher / creator | Publication or access date | Licence / permission | Notes |
|---|---|---|---|---|---|
| Example: groundwater context | Pending research | Pending | Pending | N/A | Do not publish an unsupported statistic |
| Example: hero image | Pending sourcing | Pending | Pending | Pending | Verify location and usage rights |

Generated or original diagrams should be identified as conceptual where appropriate. Clearly distinguish illustrative before/after imagery from photographs of the same actual repair. Include compact source links in the public website for material environmental and technical claims.

## Phase 1 references and assets

| Claim or asset | Source | Scope or usage |
|---|---|---|
| Groundwater reliance for irrigation | [EAD Abu Dhabi State of Environment Report 2024, chapter 5](https://www.ead.gov.ae/-/media/Project/EAD/EAD/Biodiversity/ADSOE-2024.pdf#page=47) | Emirate-level context |
| Saline irrigation water and soil degradation | [EAD report, soil chapter](https://www.ead.gov.ae/-/media/Project/EAD/EAD/Biodiversity/ADSOE-2024.pdf#page=34) | Emirate-level context |
| Flow measurement | [Dragino SW3L-LB/LS documentation](https://wiki.dragino.com/docs/LoRaWAN-End-Node/flow-pressure-weight-sensors/sw3l-lb/) | Candidate device and compatible meter |
| Larger-line flow monitoring | [Netafim product offering](https://www.netafim.com/en/products-and-solutions/product-offering/) | Octave Ultrasonic candidate |
| Device connectivity | [Milesight UG65](https://www.milesight.com/iot/product/lorawan-gateway/ug65) | Candidate for indoor or sheltered gateway placement |
| Pipe pressure and tank level | [Milesight EM500-PP](https://www.milesight.com/iot/product/lorawan-sensor/em500-pp), [EM500-SWL](https://www.milesight.com/iot/product/lorawan-sensor/em500-swl) | Candidate sensors |
| Soil moisture, temperature and EC | [Seeed Studio SenseCAP S2105](https://www.seeedstudio.com/SenseCAP-S2105-LoRaWAN-Soil-Temperature-Moisture-and-EC-Sensor-p-5358.html) | Candidate soil sensor |
| Compatible equipment inputs | [Milesight UC300](https://www.milesight.com/iot/product/iot-controller/uc300) | Candidate device controller |
| Smart Irrigation template | [ThingsBoard IoT Hub](https://thingsboard.io/iot-hub/solution-templates/smart-irrigation/) | Reference for proposed telemetry. Plans and licences need review before integration. |
| Oasis and technician | `public/images/{oasis,technician}.webp` | Generated with OpenAI ImageGen for LiwaFlow. The scenes are UAE-inspired and have no verified geographic provenance. |
| Farm diagram and equipment illustrations | `components/` | Original project SVGs. Equipment illustrations represent categories. |
| Archivo Variable | `@fontsource-variable/archivo` | Locally bundled (weight and width axes), SIL Open Font License 1.1, by Omnibus-Type. Replaced Geist on 19 December 2026 for capital headings. |
| Lucide icons | `lucide-react` | Bundled dependency under the ISC licence. |

Official reports and product references reviewed on 13–14 December 2026. The equipment list shows candidate examples.

## Phase 1.1 sources

Accessed 14 December 2026. Publication dates below identify the reference; the policy years identify future targets and the two farm counts describe reported scope at announcement.

| Reference | Publication date | Claim and scope |
|---|---|---|
| [ADAFSA Water-Smart Agriculture Programme, WAM](https://www.wam.ae/en/article/c3nydl9-adafsa-launches-water-smart-agriculture-programme) | 9 Dec 2026 | Targets: 50% lower per-hectare irrigation water use against strategy baseline by 2040, 358 million m³ annual savings by 2033 and approximately 23% lower annual date palm water use by 2032. Collective irrigation services reportedly reached over 6,500 farms at announcement. |
| [DoE and ADAFSA Smart Meter Project](https://www.doe.gov.ae/en/Media-Centre/News/Abu-Dhabi-Department-of-Energy-and-Abu-Dhabi-Agriculture-and-Food-Safety-Authority-Launch) | 15 Dec 2025 | The initiative covered 80 farms in Al Wathba at announcement. |
| [EAD groundwater well preservation campaign, WAM](https://www.wam.ae/en/article/bmt9o2g-ead-launches-groundwater-well-preservation) | 20 Nov 2025 | Emirate-wide campaign starting in Al Dhafra, with the first phase in Zayed City. |
| [ADAFSA World Water Day statement, WAM](https://www.wam.ae/en/article/bzbytmm-abu-dhabi-drives-water-sustainability-through) | 22 Mar 2026 | Abu Dhabi context on water scarcity, groundwater decline and rising salinity. |
| [Netafim GrowSphere](https://www.netafim.com/en/digital-farming/), [WiseConn integrations](https://wiseconn.com/integrations/), [ThingsBoard Smart Irrigation](https://thingsboard.io/iot-hub/solution-templates/smart-irrigation/) | Undated product pages | Vendor-described precision irrigation and fertigation, third-party integrations alongside monitoring and control, and irrigation digital twin with automated scheduling and alerts, respectively. |
| [HydroNeuro, Sensors 26(10), 3010](https://www.mdpi.com/1424-8220/26/10/3010) | 10 May 2026 | Research example of sensor-based hydraulic anomaly detection. No performance numbers are transferred to LiwaFlow. |

The historical EAD assessment cited on the homepage is the 2024 report edition. Its groundwater time series includes observations through 2023. The new wave, network and soil illustrations and charts are project-created conceptual figures. The requested LiwaFlow and Liwa Roots `.ae` vanity addresses were unavailable on the access date. The [Liwa Roots website](https://tatweer.pagik.eu) returned HTTP 200 and the Liwa Roots page title on 14 December 2026.

The maintenance passport image at `public/images/maintenance-joint.webp` was generated with OpenAI ImageGen for Phase 1.1. It depicts a representative irrigation fitting and has no verified field location.

## 3D scenes on the home page

| Asset | Source | Scope or usage |
|---|---|---|
| 3D farm and leak repair | `lib/three/water-farm.ts`, `lib/three/farm-kit.ts` | Original low-poly geometry built in code for LiwaFlow. It shows a fictional farm with simulated values. No external model files are used. |
| 3D equipment models | `lib/three/equipment.ts` | Original illustrations of equipment categories. They are not manufacturer models, and no equipment is connected to the MVP. Each links to a candidate product listed above. |
| Three.js 0.187 | `three` | Bundled dependency under the MIT licence. |
| 3D still pictures | `public/images/3d/*.webp`, rendered with `tools/render-3d/` | Added 19 December 2026. Still frames rendered from the project's own three.js models: `farm-map.webp` (zone twin, `lib/three/zone-twin.ts`, with the fictional preview zones), `water-farm.webp` (`lib/three/water-farm.ts`), `equipment-*.webp` (`lib/three/equipment.ts`), `worker.webp` and `soil-slice.webp` (small low-poly props in `tools/render-3d/props.ts`, built with `lib/three/farm-kit.ts`). Original work, no external models, no AI generation. They show fictional farms, illustrative equipment and simulated states, not real farms or installed devices. The render page is a tool and is not part of the site build. |

## Logo, banner and film

Added 16 December 2026. The team generated the picture, logo and film with AI tools, from prompts written for this project. They show a fictional farm and no real person, place or repair.

| Asset | Source | Scope or usage |
|---|---|---|
| `public/liwaflow-mark.svg`, `app/icon.svg` | AI-generated logo, traced to vector curves for this project | A date palm frond that becomes a water line, inside a drop. The first file is the version for dark backgrounds. |
| `public/images/leak-at-dawn.webp` | AI-generated picture, cropped to 16:9 | Still picture of the film. The glowing pipes are artistic. |
| `public/video/leak-repair.mp4` | AI-generated film made from the same picture, 8 seconds, no sound | Plays once on the home page, labelled "AI-generated film". It illustrates a repair and is no evidence of a real one. |
| `public/images/share.jpg` | The same picture with the logo and headline | Preview picture for shared links. |
