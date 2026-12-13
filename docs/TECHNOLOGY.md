# Technology and candidate integrations

## Phase 1 architecture
Use a self-contained public web application. Preferred stack if the repo has no existing app: Next.js App Router, TypeScript, Tailwind CSS, Lucide, custom SVG and CSS/limited motion. Use locally stored typed demonstration data and pure calculation utilities. Keep data and UI separate. Do not add a database, account system, live IoT connection or secrets. The site runs without external IoT access. Next.js exports static HTML and assets to `out/` for GitHub Pages at the root of the configured Pages domain. Images are pre-optimized locally and served directly. See [Deployment](DEPLOYMENT.md).

## Future architecture
Compatible equipment -> appropriate connectivity/gateway/network server -> telemetry platform (candidate: ThingsBoard) -> LiwaFlow server-side adapter -> LiwaFlow's own farmer and worker interfaces.

A future adapter should distinguish manual, simulated and actual telemetry, include units, timestamps and freshness, normalize identifiers, and support unavailable or stale readings. Do not put ThingsBoard tokens in frontend code. Actual remote ingestion and access control are later tasks. Host the adapter on a separate HTTPS backend with scoped credentials and authenticated, farm-authorized access. The static site can call that backend once a future phase implements it. LoRaWAN devices require compatible regional settings, gateway/network-server infrastructure and payload decoding. MQTT, HTTP, REST and Modbus/RS485 are candidate interfaces, not a guarantee of cross-vendor compatibility.

## ThingsBoard
Potential provider for device management, telemetry, history, alarms and integration. The Smart Irrigation template is a useful reference/demo, not LiwaFlow's own product. Prefer our original frontend rather than copying or embedding a third-party dashboard as the main experience. Free-tier availability, current quotas, template access, licences, embedding permissions and deployment costs must be checked against official terms before implementation. Do not assume cloud and self-hosted versions share a licence or that free plans cover production farms.

Official references to verify:
- https://thingsboard.io/
- https://thingsboard.io/pricing/
- https://thingsboard.io/iot-hub/solution-templates/smart-irrigation/
- https://thingsboard.io/docs/reference/rest-api/
- https://github.com/thingsboard/thingsboard

Phase 1: describe proposed integration only. Do not create accounts, install ThingsBoard, request credentials or configure real devices.

## Candidate hardware register
These are examples for research, not a tested bill of materials, certified integrations or partnerships. Verify current model names, specifications, device compatibility, data interfaces and imagery rights using manufacturer documentation before publishing.

| Purpose | Candidate | Why it matters | Verification reference |
|---|---|---|---|
| Water flow | Dragino SW3L-LB with a compatible meter/configuration | Monitor water volume and flow; check exact supported meter variant and interface | https://wiki.dragino.com/ |
| Agricultural flow measurement | Netafim water meters | Meter larger irrigation lines; check pulse or digital output options | https://www.netafim.com/ |
| Pipe pressure | Milesight EM500-PP | Monitor pressure deviations; check range, fittings and operating conditions | https://www.milesight.com/iot/product/lorawan-sensor/em500-pp |
| Soil | Seeed Studio SenseCAP S2105 | Candidate for moisture, temperature and EC monitoring; EC alone is not a salinity diagnosis | https://www.sensecap.io/ |
| Tank level | Milesight EM500-SWL | Monitor reservoir level; check mounting and measurement range | https://www.milesight.com/ |
| Existing equipment connection | Milesight UC300 or appropriate gateway | Connect compatible existing equipment; check model/interface options | https://www.milesight.com/iot/product/iot-controller/uc300 |
| Connectivity | Compatible LoRaWAN gateway/network server | Relay sensor data; validate regional frequency, coverage, power and integration | Manufacturer and network-server documentation |

Do not describe water-flow or pressure anomalies as proof of a leak. Use an appropriate baseline and confirm on site. Soil readings need sensor calibration and agronomic context. Equipment should be selected after inspecting pipe diameter, flow range, pressure, power, network coverage, water quality and farm requirements.

## Future optional physical prototype
A small low-voltage pump, tubing, removable fitting, container, measuring cup, timer and optionally ESP32 plus suitable flow sensor may demonstrate the detect/measure/repair/verify loop. Select a calibrated sensor whose operating range includes the expected flow; manually measure small leaks below sensor range. No purchases or hardware commitments are required for Phase 1. Physical deployment requires appropriate electrical and hydraulic safety review.

## Phase 1.1 simulation and validation

Typed local inputs drive deterministic scenarios and an example water budget. The frontend makes no model service or telemetry calls. Candidate methods include Isolation Forest, Random Forest or XGBoost, time-series forecasting and computer vision. Validate against simple rules on chronological or farm-separated holdouts, with calibrated sensors and representative normal and fault examples. Use worker-confirmed measurements to build reliable labels. A future backend would control permissions and consent for regional aggregation.

## AIoT, explanation and edge inference

A future AIoT pipeline could join compatible sensor readings with the Digital Farm Twin, maintenance history and field observations. An explanation should show key readings, expected conditions and relevant records so that staff can decide what to verify. Predictive analytics, computer vision and a generative assistant require evaluation on representative farm data, access controls and human review. Collaborative farm intelligence remains opt-in and subject to the regional governance described above.

Lightweight models may eventually flag deviations locally on compatible edge devices where connectivity is intermittent. [HydroNeuro](https://www.mdpi.com/1424-8220/26/10/3010) demonstrates local hydraulic anomaly inference on a controlled testbed. LiwaFlow requires its own evidence for device compatibility, field performance and operating constraints. The static website contains a scripted Copilot preview and local rule-based scenarios.
