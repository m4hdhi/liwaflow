import Image from "next/image";
import {
  Activity, ArrowRight, ArrowUpRight, ClipboardCheck, Droplets, Fingerprint,
  GitBranch, Handshake, Network, Plug, QrCode, Sprout, Waves,
} from "lucide-react";
import { IntelligenceLab } from "./intelligence-lab";
import { budget, research } from "../lib/intelligence";
import { sources } from "../lib/farm";

export function WaterVision() {
  return <section tabIndex={0} className="vision-policy section wrap" id="water-vision" aria-labelledby="water-vision-title">
    <header className="section-heading">
      <p className="eyebrow">Abu Dhabi · 2025–2026</p>
      <h2 id="water-vision-title">Aligned with Abu Dhabi’s Water-Smart Agriculture Vision.</h2>
      <p className="lede">In December 2026, ADAFSA announced the Water-Smart Agriculture Programme under the Abu Dhabi Agricultural Transformation Strategy 2040. It covers precision irrigation, crop productivity, soil health, farm energy, AI and robotics.</p>
    </header>
    <p className="eyebrow">Government targets announced 9 December 2026</p>
    <dl className="policy-metrics">
      <div><dt>50%</dt><dd>Lower irrigation water use per hectare by 2040 against the strategy baseline</dd></div>
      <div><dt>358M m³</dt><dd>Annual water savings by 2033 through expanded precision irrigation</dd></div>
      <div><dt>≈23%</dt><dd>Lower annual water use in date palm cultivation by 2032</dd></div>
    </dl>
    <p className="fine">These are government targets rather than reported outcomes. At the announcement, ADAFSA reported providing collective irrigation services to over 6,500 farms across the emirate. LiwaFlow is an independent prototype. <a className="inline-link" href={research.programme}>Programme announcement ↗</a></p>
    <div className="policy-context">
      <div><strong>15 Dec 2025 · Smart metering</strong><p>The DoE and ADAFSA AI-powered smart meter project covered 80 Al Wathba farms when announced. <a href={research.meters}>DoE ↗</a></p></div>
      <div><strong>20 Nov 2025 · Groundwater protection</strong><p>EAD began its well-preservation campaign in Al Dhafra, with the first phase in Zayed City. <a href={research.wells}>EAD announcement ↗</a></p></div>
      <div><strong>22 Mar 2026 · World Water Day</strong><p>ADAFSA highlighted water scarcity, rising salinity and declining groundwater as regional pressures. <a href={research.waterDay}>ADAFSA statement ↗</a></p></div>
    </div>
  </section>;
}

const principles = [
  [Plug, "Connect existing equipment", "Start with the hardware a farm already uses and add compatible sensors where useful."],
  [Activity, "Learn from each zone", "Use local operating conditions and verified history to improve future adaptive baselines."],
  [Handshake, "Bring workers into the loop", "Pair readings with field observations, photos and measurements."],
  [ClipboardCheck, "Verify every improvement", "Record comparable measurements before and after maintenance."],
  [Network, "Learn across farms", "Explore opt-in benchmarking and shared fault patterns among comparable farms."],
  [Sprout, "Connect farm operations and income", "Let owners reinvest existing Liwa Roots revenue and use LiwaFlow to evaluate improvements."],
] as const;

export function Advantage() {
  return <section tabIndex={0} className="section wrap" id="why-liwaflow">
    <p className="eyebrow">Why LiwaFlow</p><h2>Give every reading a next step.</h2>
    <p className="lede">LiwaFlow is an intelligent farm water and sustainability platform designed to connect existing agricultural technology, machine learning, field operations and measurable environmental improvements.</p>
    <dl className="approach-table">
      <div><dt>Manual management</dt><dd>Workers inspect irrigation directly and record observations or repairs as part of their rounds.</dd></div>
      <div><dt>Monitoring-focused setups</dt><dd>Continuous readings, trends and alerts help staff decide where to investigate.</dd></div>
      <div><dt>Advanced smart irrigation</dt><dd><a href={research.netafim}>Netafim GrowSphere</a> supports irrigation and fertigation management. <a href={research.wiseconn}>WiseConn DropControl</a> combines third-party data and irrigation control. <a href={sources.thingsboard}>ThingsBoard Smart Irrigation</a> offers a digital twin template with moisture tracking, scheduling and alarms.</dd></div>
      <div><dt>LiwaFlow · Proposed approach</dt><dd>Combine manual and connected observations with a worker-led maintenance record, repair verification and environmental reporting. The public site previews those workflows. Adaptive diagnostics, forecasting, regional learning and Liwa Roots synchronization are planned.</dd></div>
    </dl>
    <h3 className="vision-subheading">The LiwaFlow Advantage</h3>
    <ul className="principle-list">{principles.map(([Icon, title, text]) => <li key={title}><Icon size={22} /><div><strong>{title}</strong><p>{text}</p></div></li>)}</ul>
  </section>;
}

export function IntelligenceVision() {
  return <section tabIndex={0} className="intelligence-band" id="intelligence">
    <div className="section wrap">
      <p className="eyebrow">LiwaFlow Intelligence · Proposed analytics</p>
      <h2>See Intelligence in Action.</h2>
      <p className="lede">A change in flow can mean different things in different zones. Combine readings and operating context to surface a possible cause, show the evidence and give the field team something specific to check.</p>
      <IntelligenceLab />
      <div className="intelligence-notes">
        <div><h3>Inputs that explain the change</h3><p>Flow, pressure, tank levels, soil moisture, soil temperature and electrical conductivity describe current conditions. Schedules, weather, crops, maintenance records, observations and photographs explain what changed around them.</p></div>
        <div><h3>From rules to trained models</h3><p>Planned capabilities include multivariate anomaly detection, adaptive baselines, possible fault classification, recurring issue detection, forecasts and explainable recommendations.</p>
          <details><summary>Explore candidate methods</summary><p>Evaluate Isolation Forest for anomaly detection, Random Forest or XGBoost for possible fault classification, time-series models for consumption forecasting and computer vision for future photo inspection. Each needs representative data, calibration and field validation.</p></details>
          <p className="fine"><a href={research.hydro}>HydroNeuro, Sensors, 10 May 2026 ↗</a> demonstrates a research approach to hydraulic anomaly detection. LiwaFlow’s demo uses local rules and illustrative data.</p>
        </div>
      </div>
    </div>
  </section>;
}

export function AdaptiveBaselines() {
  return <div className="baseline-panel">
    <div><p className="eyebrow">Adaptive baselines · Illustrative</p><h3>Every zone has its own normal.</h3><p>Future models could account for crop and variety, plant age, soil, season, weather, irrigation schedule, pump state and historical water use and maintenance. Verified field observations give those models better examples to learn from.</p></div>
    <div className="baseline-bars" aria-label="Illustrative expected flow by zone">
      {[[22, "A · Medjool"], [24, "B · Khalas"], [16, "F · Vegetables"]].map(([flow, label]) => <div key={label}><span>{label}</span><meter min={0} max={30} value={Number(flow)} aria-label={`${label} example baseline`} /><strong>{flow} L/min</strong></div>)}
      <small>Example flow baselines under each zone’s operating conditions.</small>
    </div>
  </div>;
}

export function MaintenancePassport() {
  return <section tabIndex={0} className="passport-band" id="maintenance">
    <div className="section wrap">
      <p className="eyebrow">Asset records · Concept preview</p><h2>Smart Maintenance Passport.</h2>
      <p className="lede">Give every pump, pipe, valve, filter, irrigation joint, meter and pressure or soil sensor a field identity. Recurring faults can inform preventive maintenance when technicians have a consistent history to review.</p>
      <article className="passport-sheet">
        <header><Fingerprint size={27} /><div><h3>Irrigation joint J-04</h3><p>Zone C · Branch line · Example plantation</p></div><span className="passport-qr"><QrCode size={28} /> QR label preview</span></header>
        <dl className="passport-data">
          <div><dt>Installation</dt><dd>Compression joint on lateral pipe · Example installation record</dd></div>
          <div><dt>Previous faults</dt><dd>Repeated wet patch and pressure drop observed at the same fitting.</dd></div>
          <div><dt>Example measurements</dt><dd>Example completed visit · 1.2 L/min before repair · 0.1 L/min after a comparable field recheck.</dd></div>
          <div><dt>Verification</dt><dd>Illustrative follow-up complete. Inspect the remaining leak and recheck the fitting at the next visit.</dd></div>
        </dl>
        <figure className="asset-evidence">
          <div className="asset-photo"><Image src="/images/maintenance-joint.webp" alt="Illustrative compression fitting on a sandy date palm irrigation line" fill sizes="(max-width: 480px) 100vw, 420px" /></div>
          <figcaption>Generated field reference · Future records can attach paired photos, timestamps and measurement conditions.</figcaption>
        </figure>
      </article>
    </div>
  </section>;
}

const sumPlanned = budget.reduce((sum, day) => sum + day.planned, 0);
const sumExpected = budget.reduce((sum, day) => sum + ("observed" in day ? day.observed : day.projected), 0);

export function WaterAndSoil() {
  return <section tabIndex={0} className="section wrap" id="water-budget">
    <p className="eyebrow">Water planning · Illustrative week</p><h2>Water Budget and Forecasting.</h2>
    <p className="lede">A future forecast could combine irrigation history, crops, weather and pump conditions. A budget deviation calls for a review of operating conditions and crop water requirements.</p>
    <figure className="budget-chart">
      <figcaption><strong>{sumExpected.toFixed(1)} m³ expected for the week</strong><span>{sumPlanned.toFixed(1)} m³ planned · +{(sumExpected - sumPlanned).toFixed(1)} m³ projected deviation</span></figcaption>
      <div className="budget-legend"><span>Planned</span><span>Observed</span><span>Projected</span></div>
      <ul>{budget.map(day => {
        const observed = "observed" in day;
        const value = observed ? day.observed : day.projected;
        return <li key={day.day}><strong>{day.day}</strong><div className="budget-tracks"><meter min={0} max={3.2} value={day.planned} aria-label={`${day.day} planned ${day.planned} cubic metres`} /><meter className={observed ? "observed" : "projected"} min={0} max={3.2} value={value} aria-label={`${day.day} ${observed ? "observed" : "projected"} ${value} cubic metres`} /></div><span>{day.planned.toFixed(1)} / {value.toFixed(1)} m³</span></li>;
      })}</ul>
    </figure>
    <div className="soil-layout">
      <figure>
        <svg viewBox="0 0 420 215" role="img" aria-labelledby="soil-title">
          <title id="soil-title">Root zone, moisture and EC probe, irrigation water and example salt accumulation near the wetting edge</title>
          <rect x="0" y="73" width="420" height="142" fill="#dfbd8e" />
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
      <div><p className="eyebrow">Soil and salinity intelligence</p><h3>Look below the surface.</h3><p>Interpret moisture, temperature and EC alongside irrigation-water quality, historical samples, weather and irrigation. Elevated EC calls for a calibration check, further soil and water measurements and agronomic review before changing irrigation.</p></div>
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
  return <section tabIndex={0} className="section wrap" id="regional-intelligence">
    <div className="split regional-split">
      <div><p className="eyebrow">Liwa Systems · Long-term concept</p><h2>Regional Farm Intelligence Network.</h2><p className="lede">With informed participation, comparable farms could benchmark anonymized operations and share recurring equipment fault patterns. Regional trends could help new farms prioritize initial checks and help the network understand resource pressures.</p><p className="lede">The concept requires consent, permissions, aggregation rules and clear governance. A shared dataset and trained regional model are future work.</p></div>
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
  return <section tabIndex={0} className="pilot-band" id="pilot-roadmap" aria-label="From Prototype to Real Farms">
    <div className="section wrap">
      <p className="eyebrow">Proposed validation roadmap</p><h2>From Prototype to Real Farms.</h2>
      <ol className="pilot-steps">
        {[["Controlled prototype", "Exercise simulated sensor and field scenarios."], ["Small-scale field pilot", "Check usability and repair verification under real conditions."], ["Model development", "Compare trained models with simple rules on time-separated or farm-separated data."], ["Network expansion", "Explore rollout through participating Liwa Roots farms after field validation."]].map(([title, text]) => <li key={title}><strong>{title}</strong><p>{text}</p></li>)}
      </ol>
      <p className="lede">Evaluate time to detect and repair, false alarms, share of repairs with follow-up measurements, comparable water consumption, crop and soil indicators, and worker usability and adoption.</p>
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
  return <ol className="ecosystem-flow full-ecosystem">{stages.map(([Icon, title, text]) => <li key={title}><Icon size={24} /><h3>{title}</h3><p>{text}</p></li>)}</ol>;
}
