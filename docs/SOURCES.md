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
| Oasis, pipe fitting and technician | `public/images/{oasis,irrigation,technician}.webp` | Generated with OpenAI ImageGen for LiwaFlow. The scenes are UAE-inspired and have no verified geographic provenance. |
| Brand mark, farm diagram and equipment illustrations | `app/icon.svg` and `components/` | Original project SVGs. Equipment illustrations represent categories. |
| Geist Variable | `@fontsource-variable/geist` | Locally bundled, SIL Open Font License 1.1. Used as a packaging alternative to Manrope or Inter. |
| Lucide icons | `lucide-react` | Bundled dependency under the ISC licence. |

Official reports and product references reviewed on 13–14 December 2026. The equipment list shows candidate examples.
