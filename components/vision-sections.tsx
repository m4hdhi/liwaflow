import Image from "next/image";
import {
  Activity, ArrowRight, ArrowUpRight, Brain, Check, ClipboardCheck, Cpu, Droplets, Eye, Fingerprint, Gauge, Map, MessageSquare, Minus, Radio, ScanSearch, Smartphone,
  GitBranch, Handshake, Network, QrCode, Sprout, Waves,
} from "lucide-react";
import { AIVision } from "./ai-vision";
import { IntelligenceLab } from "./intelligence-lab";
import { budget, research } from "../lib/intelligence";
import { sources } from "../lib/farm";

export function WaterVision() {
  return <section className="vision-policy section wrap" id="water-vision" aria-labelledby="water-vision-title">
    <header className="section-heading">
      <p className="eyebrow">Research &amp; evidence · 2025–2026</p>
      <h2 id="water-vision-title">Abu Dhabi’s Water-Smart Vision.</h2>
    </header>
    <p className="eyebrow">Government targets announced 9 December 2026</p>
    <dl className="policy-metrics">
      <div><dt>50%</dt><dd>Less irrigation water per hectare by 2040 against the strategy baseline</dd></div>
      <div><dt>358M m³</dt><dd>Annual savings by 2033 through precision irrigation</dd></div>
      <div><dt>≈23%</dt><dd>Lower annual water use for date palms by 2032</dd></div>
    </dl>
    <p className="fine">Government targets under Abu Dhabi’s Agricultural Transformation Strategy 2040. LiwaFlow is an independent prototype. <a className="inline-link" href={research.programme}>Programme announcement ↗</a></p>
    <details className="technical-note"><summary>Research &amp; Sources</summary>
    <p>The 2040 per-hectare target uses the strategy baseline. See EAD’s <a href={sources.ead}>groundwater assessment</a> and <a href={sources.soil}>soil context</a> for historical evidence. ADAFSA reported collective irrigation services for over 6,500 farms at launch. The programme spans precision irrigation, crop productivity, soil health, energy, AI and robotics.</p>
    <div className="policy-context">
      <div><strong>15 Dec 2025 · Smart metering</strong><p>The DoE and ADAFSA AI-powered smart meter project covered 80 Al Wathba farms when announced. <a href={research.meters}>DoE ↗</a></p></div>
      <div><strong>20 Nov 2025 · Groundwater protection</strong><p>EAD began its well-preservation campaign in Al Dhafra, with the first phase in Zayed City. <a href={research.wells}>EAD announcement ↗</a></p></div>
      <div><strong>22 Mar 2026 · World Water Day</strong><p>ADAFSA highlighted water scarcity, rising salinity and declining groundwater as regional pressures. <a href={research.waterDay}>ADAFSA statement ↗</a></p></div>
    </div></details>
  </section>;
}

const capabilities = [
  [Droplets, "Water consumption monitoring", true, "Simulated preview"],
  [Gauge, "Sensor readings and alerts", true, "Simulated preview"],
  [Map, "Digital Farm Twin", false, "Interactive demo"],
  [Brain, "Machine learning", false, "Planned"],
  [Activity, "AI-powered diagnostics", false, "Planned"],
  [ScanSearch, "Explainable AI", false, "Rule-based demo · AI planned"],
  [GitBranch, "Predictive analytics & maintenance", false, "Planned"],
  [MessageSquare, "Generative AI Copilot", false, "Concept preview"],
  [Eye, "Computer vision", false, "Planned"],
  [Cpu, "Edge AI", false, "Planned"],
  [Radio, "AIoT", false, "Planned"],
  [Smartphone, "Mobile Field Assistant", false, "Preview"],
  [ClipboardCheck, "Manual monitoring without IoT", false, "Preview"],
  [Fingerprint, "Digital maintenance passport", false, "Preview"],
  [ClipboardCheck, "Repair verification", false, "Preview"],
  [Droplets, "Water savings and impact reporting", false, "Calculator + preview"],
  [Network, "Collaborative farm intelligence", false, "Planned"],
  [Handshake, "Liwa Roots ecosystem", false, "Designed for integration"],
] as const;

export const repairSteps = ["Detect", "Understand", "Locate", "Resolve", "Verify", "Measure impact"] as const;

export function Advantage() {
  return <section className="section wrap" id="why-liwaflow">
    <p className="eyebrow">The LiwaFlow advantage</p><h2>More than smart irrigation.</h2>
    <p className="lede">LiwaFlow brings connected sensing, planned AI and field operations into one workflow for investigating and verifying irrigation issues.</p>
    <table className="approach-table">
      <caption className="sr-only">Basic sensor-monitoring workflow compared with LiwaFlow demonstrations and planned capabilities</caption>
      <thead><tr><th scope="col">Capability</th><th scope="col">Basic monitoring</th><th scope="col">LiwaFlow</th></tr></thead>
      <tbody>{capabilities.map(([Icon, name, basic, status]) => {
        const planned = status === "Planned" || status === "Designed for integration";
        return <tr key={name}>
          <th scope="row"><span className="comparison-label"><Icon aria-hidden="true" size={16} />{name}</span></th>
          <td><span className="comparison-basic">{basic ? <Check aria-hidden="true" size={16} /> : <Minus aria-hidden="true" size={16} />}<span className="sr-only">{basic ? "Included" : "Outside this workflow"}</span></span></td>
          <td><span className="comparison-status" data-planned={planned}>{!planned && <Check aria-hidden="true" size={16} />}{status}</span></td>
        </tr>;
      })}</tbody>
    </table>
    <p className="fine comparison-note">Comparison with a basic sensor-monitoring workflow. LiwaFlow includes implemented demonstrations and planned capabilities. Advanced irrigation platforms may offer additional features.</p>
    <details className="technical-note"><summary>Existing solutions and references</summary>
      <p><a href={research.netafim}>Netafim GrowSphere</a> supports irrigation and fertigation. <a href={research.wiseconn}>WiseConn DropControl</a> combines third-party data and irrigation control. <a href={sources.thingsboard}>ThingsBoard Smart Irrigation</a> offers a digital twin template with moisture tracking, scheduling and alarms.</p>
    </details>
    <div className="workflow-comparison" aria-label="Monitoring and repair workflows">
      {[
        { label: "Basic monitoring", steps: [[Gauge, "Sensors"], [Map, "Dashboard"], [Activity, "Alert"]] as const },
        { label: "LiwaFlow", steps: repairSteps.map((step, index) => [[Activity, Gauge, Map, Fingerprint, ClipboardCheck, Droplets][index], step] as const) },
      ].map(({ label, steps }) => <div key={label}><strong>{label}</strong><ol>{steps.map(([Icon, step], index) =>
        <li key={step}><Icon aria-hidden="true" size={14} />{step}{index < steps.length - 1 && <ArrowRight aria-hidden="true" size={12} />}</li>)}</ol></div>)}
    </div>
  </section>;
}

export function IntelligenceVision() {
  return <section className="intelligence-band" id="intelligence">
    <div className="section wrap lab-section">
      <p className="eyebrow">LiwaFlow Intelligence</p>
      <h2>Spot problems before they grow.</h2>
      <p className="lede">Understand unusual readings and know what to inspect.</p>
      <p className="lab-disclosure">Simulated data · Rule-based analysis · ML planned</p>
      <IntelligenceLab />
      <AIVision />
      <details className="technical-note intelligence-notes">
        <summary>How does the intelligence work?</summary>
        <div className="technical-grid">
          <div><h3>Inputs and architecture</h3><p>The demo compares local readings with fixed baselines. A future telemetry adapter could combine flow, pressure, tank levels, soil moisture, temperature and electrical conductivity with schedules, weather, crop records and field observations.</p></div>
          <div><h3>Candidate models</h3><p>Isolation Forest could help detect anomalies. Random Forest or XGBoost could help classify faults. Time-series models could forecast demand, and computer vision could support photo inspection.</p></div>
          <div><h3>Training and validation</h3><p>Calibrate sensors, collect representative field data and compare trained models against simple rules on time- or farm-separated examples. Track false alerts and verify suggested issues in the field.</p><p><a href={research.hydro}>HydroNeuro · Sensors, 10 May 2026 ↗</a> demonstrates local hydraulic anomaly detection on a controlled testbed. LiwaFlow would need its own device and field validation.</p></div>
        </div>
      </details>
    </div>
  </section>;
}

export function AdaptiveBaselines() {
  return <div className="baseline-panel">
    <div><p className="eyebrow">Adaptive baselines · Illustrative</p><h3>Every zone has its own normal.</h3><details className="technical-note"><summary>What affects a baseline?</summary><p>Crop and variety, plant age, soil, weather, irrigation schedule, pump state and maintenance history all matter. Field verification provides better examples for future models.</p></details></div>
    <div className="baseline-bars" aria-label="Illustrative expected flow by zone">
      {[[22, "A · Medjool"], [24, "B · Khalas"], [16, "F · Vegetables"]].map(([flow, label]) => <div key={label}><span>{label}</span><meter min={0} max={30} value={Number(flow)} aria-label={`${label} example baseline`} /><strong>{flow} L/min</strong></div>)}
      <small>Example flow baselines under each zone’s operating conditions.</small>
    </div>
  </div>;
}

export function MaintenancePassport() {
  return <section className="passport-band" id="maintenance">
    <div className="section wrap">
      <p className="eyebrow">Asset records · Concept preview</p><h2>Smart Maintenance Passport.</h2>

      <article className="passport-sheet">
        <header><Fingerprint size={27} /><div><h3>J-04 · Irrigation joint</h3><p>Zone C · Branch line</p></div><span className="passport-qr"><QrCode size={24} /> QR label preview</span></header>
        <div className="passport-record">
          <figure className="asset-evidence">
            <div className="asset-photo"><Image src="/images/maintenance-joint.webp" alt="Illustrative compression fitting on a sandy date palm irrigation line" fill sizes="(max-width: 760px) 100vw, 50vw" /></div>
            <figcaption>Generated field reference</figcaption>
          </figure>
          <div className="passport-history">
            <p className="eyebrow"><ClipboardCheck size={16} /> Example follow-up verified</p>
            <dl className="passport-measurements">
              <div><dt>Before repair</dt><dd>1.2 <small>L/min</small></dd></div>
              <div><dt>After repair</dt><dd>0.1 <small>L/min</small></dd></div>
            </dl>
            <ol className="record-timeline">
              <li><strong>Installed</strong> Compression joint fitted to lateral pipe.</li>
              <li><strong>Fault observed</strong> Wet patch and pressure drop recurred.</li>
              <li><strong>Follow-up</strong> Rechecked under comparable conditions. Inspect the remaining leak at the next visit.</li>
            </ol>
          </div>
        </div>
      </article>
    </div>
  </section>;
}

const sumPlanned = budget.reduce((sum, day) => sum + day.planned, 0);
const sumExpected = budget.reduce((sum, day) => sum + ("observed" in day ? day.observed : day.projected), 0);

export function WaterAndSoil() {
  return <section className="section wrap" id="water-budget">
    <p className="eyebrow">Water planning · Illustrative week</p><h2>Water Budget and Forecasting.</h2>

    <figure className="budget-chart">
      <figcaption className="budget-metrics">
        <div><strong>{sumPlanned.toFixed(1)} m³</strong><span>Weekly plan</span></div>
        <div><strong>{sumExpected.toFixed(1)} m³</strong><span>Expected use</span></div>
        <div><strong>+{(sumExpected - sumPlanned).toFixed(1)} m³</strong><span>Projected deviation</span></div>
      </figcaption>
      <div className="budget-legend"><span>Planned</span><span>Observed</span><span>Projected</span></div>
      <ul>{budget.map(day => {
        const observed = "observed" in day;
        const value = observed ? day.observed : day.projected;
        return <li key={day.day}><strong>{day.day}</strong><div className="budget-tracks"><meter min={0} max={3.2} value={day.planned} aria-label={`${day.day} planned ${day.planned} cubic metres`} /><meter className={observed ? "observed" : "projected"} min={0} max={3.2} value={value} aria-label={`${day.day} ${observed ? "observed" : "projected"} ${value} cubic metres`} /></div><span>{day.planned.toFixed(1)} / {value.toFixed(1)} m³</span></li>;
      })}</ul>
    </figure>
    <details className="technical-note"><summary>How the budget is estimated</summary><p>Expected use combines observed days and projections for the remaining days. A future forecast could account for irrigation history, crops, weather and pump conditions. Review operating conditions and crop water requirements before changing the plan.</p></details>
    <div className="soil-layout">
      <figure>
        <svg viewBox="0 0 420 215" role="img" aria-labelledby="soil-title">
          <title id="soil-title">Root zone, moisture and EC probe, irrigation water and example salt accumulation near the wetting edge</title>
          <rect x="0" y="73" width="420" height="142" fill="#dfbd8e" />
          <path d="M0 193H420V215H0Z" fill="#c99b6d" /><text x="305" y="209" fill="#173c36" fontSize="12" fontWeight="700">Deeper soil</text>
          <path d="M125 74Q131 184 235 192Q324 169 324 74" fill="#b4d5bd" />
          <path d="M219 75v-42m0 42q-13 32-59 67m59-67q11 45 68 72m-68-70 5 77m-5-113q-18-19-44-16m44 16q20-23 47-13" fill="none" stroke="#365744" strokeWidth="5" strokeLinecap="round" />
          <path d="M25 61h132v13" fill="none" stroke="#285957" strokeWidth="5" />
          <path d="M156 80v36m0-9-6-7m6 7 6-7" stroke="#237f90" strokeWidth="3" fill="none" />
          <path d="M291 54v60h-20" stroke="#184b49" strokeWidth="4" fill="none" />
          <path d="M110 107l7-5m218 17 7 5m-223 11 8 4m198 14 9 4" stroke="#fff5dc" strokeWidth="5" />
          <g fontSize="13" fill="#173c36" fontWeight="700"><text x="24" y="45">Irrigation water</text><text x="294" y="45">Soil probe</text><text x="190" y="179">Root zone</text><text x="12" y="164">Possible salt</text><text x="12" y="181">accumulation</text></g>
        </svg>
        <figcaption>Conceptual soil profile</figcaption>
      </figure>
      <div><p className="eyebrow">Soil and salinity intelligence</p><h3>Look below the surface.</h3><p>Interpret moisture, temperature and EC alongside water quality and irrigation history. Elevated EC calls for calibration checks, sampling and agronomic review.</p></div>
    </div>
  </section>;
}

export function ImpactPassport() {
  return <article className="impact-passport">
    <header><ClipboardCheck size={24} /><div><h3>Environmental Impact Passport</h3><p>Reporting preview · Example verification record</p></div></header>
    <dl className="passport-data">
      <div><dt>Illustrative field measurements</dt><dd>J-04: 1.2 L/min before, 0.1 L/min after.</dd></div>
      <div><dt>Projected effect</dt><dd>132 L/day avoided and 12 L/day remaining under the example schedule.</dd></div>
      <div><dt>Repair history and coverage</dt><dd>One example repair with a follow-up measurement at a single joint, linked to Zone C.</dd></div>
      <div><dt>Data quality and assumptions</dt><dd>Comparable conditions, two 60-minute cycles and stable repair effectiveness. Report the joint once. The zone flow anomaly does not count as a second saving.</dd></div>
    </dl>
  </article>;
}

export function RegionalVision() {
  return <section className="section wrap" id="regional-intelligence">
    <div className="split regional-split">
      <div><p className="eyebrow">Liwa Systems · Long-term concept</p><h2>Regional Farm Intelligence Network.</h2><p className="lede">Participating farms could benchmark anonymized operations and spot recurring faults.</p><details className="technical-note"><summary>Privacy and participation</summary><p>Sharing requires informed consent, permissions, aggregation rules and clear governance. A shared dataset and trained regional model are future work.</p></details></div>
      <figure className="network-figure">
        <svg viewBox="0 0 420 250" role="img" aria-labelledby="regional-title">
          <title id="regional-title">Three participating farms linked to an aggregation and privacy layer in LiwaFlow</title>
          <path d="M210 123 90 63m120 60 120-60m-120 60v82" stroke="#64ae99" strokeWidth="3" strokeDasharray="6 6" />
          <g fill="#d6ede0" stroke="#64ae99" strokeWidth="2"><rect x="53" y="43" width="74" height="40" rx="8" /><rect x="293" y="43" width="74" height="40" rx="8" /><rect x="173" y="185" width="74" height="40" rx="8" /></g>
          <rect x="142" y="95" width="136" height="56" rx="12" fill="#12514a" />
          <g fill="#173c36" fontSize="14" fontWeight="700" textAnchor="middle"><text x="90" y="68">Farm A</text><text x="330" y="68">Farm B</text><text x="210" y="210">Farm C</text></g>
          <g fill="#eafbf1" textAnchor="middle"><text x="210" y="119" fontSize="16" fontWeight="700">LiwaFlow</text><text x="210" y="137" fontSize="10">Consent + aggregation</text></g>
        </svg>
        <figcaption>Proposed sharing of aggregated data between participating farms.</figcaption>
      </figure>
    </div>
    <h3 className="vision-subheading">Start at the farm’s level of readiness.</h3>
    <ol className="adoption-model">
      <li><ClipboardCheck size={24} /><strong>Essential</strong><p>Manual observations and water-loss measurements, digital map, field tasks and maintenance history.</p></li>
      <li><GitBranch size={24} /><strong>Connected</strong><p>Compatible devices, ThingsBoard as a telemetry candidate, historical readings, monitoring and notifications.</p></li>
      <li><Waves size={24} /><strong>Intelligent</strong><p>Adaptive baselines, machine learning, forecasting, preventive maintenance and regional learning.</p></li>
    </ol>
    <p className="fine">Proposed technology maturity levels. The public site previews selected workflows.</p>
  </section>;
}

export function PilotRoadmap() {
  return <section className="pilot-band" id="pilot-roadmap" aria-label="From Prototype to Real Farms">
    <div className="section wrap">
      <p className="eyebrow">Proposed validation roadmap</p><h2>From Prototype to Real Farms.</h2>
      <ol className="pilot-steps">
        {[["Controlled prototype", "Exercise simulated sensor and field scenarios."], ["Small-scale field pilot", "Check usability and repair verification under real conditions."], ["Model development", "Compare trained models with simple rules on time-separated or farm-separated data."], ["Network expansion", "Explore rollout through participating Liwa Roots farms after field validation."]].map(([title, text]) => <li key={title}><strong>{title}</strong><p>{text}</p></li>)}
      </ol>
      <details className="technical-note"><summary>What the pilot would measure</summary><p>Time to detect and repair, false alarms, repair follow-up rates, comparable water consumption, crop and soil indicators, and worker usability and adoption.</p></details>
      <a className="inline-link" href="#intelligence">Explore the simulation <ArrowUpRight size={15} /></a>
    </div>
  </section>;
}

export function FieldWorkflow() {
  const labels = ["Sensor anomaly", "Suggested inspection", "Assigned field task", "Worker observation", "Repair", "Follow-up measurement", "Verified result", "Historical learning"];
  return <ol className="field-chain" aria-label="Proposed field verification workflow">
    {labels.map((label, index) => <li key={label}>{label}{index < labels.length - 1 && <ArrowRight size={15} aria-hidden="true" />}</li>)}
  </ol>;
}

export function EcosystemFlow() {
  const stages = [
    [Sprout, "Liwa Roots", "Memberships, local products, agrotourism and community participation."],
    [Handshake, "Farm revenue", "Owners choose how to reinvest existing revenue."],
    [GitBranch, "Farm improvements", "Repair, maintain and improve irrigation assets."],
    [Droplets, "LiwaFlow monitoring", "Check resource use, verify maintenance and document outcomes."],
    [Sprout, "More resilient farms", "Use results to guide the next improvement."],
  ] as const;
  return <ol className="ecosystem-flow full-ecosystem" aria-label="From farm revenue to measured improvements and reinvestment">{stages.map(([Icon, title, text]) => <li key={title}><Icon size={24} /><h3>{title}</h3><p>{text}</p></li>)}</ol>;
}
