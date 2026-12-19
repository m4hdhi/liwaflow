import Image from "next/image";
import {
  ArrowRight, ArrowUpRight, ChartNoAxesCombined, ClipboardCheck, Gauge, Map, Radio, ScanLine, Wrench,
} from "lucide-react";
import { Calculator } from "../components/calculator";
import { EquipmentArt } from "../components/equipment-art";
import { FarmDiagram } from "../components/farm-diagram";
import { FarmTwin } from "../components/farm-twin";
import { FieldPreview } from "../components/field-preview";
import { FilmBand } from "../components/film-band";
import { HomeTour } from "../components/home-tour";
import { ReadingNavigation } from "../components/reading-navigation";
import { Brand, Navigation } from "../components/navigation";
import { EquipmentStage } from "../components/equipment-stage";
import { WaterStory } from "../components/water-story";
import { KeepOneOpen } from "../components/keep-one-open";
import {
  AdaptiveBaselines, Advantage, EcosystemFlow, FieldWorkflow, ImpactPassport,
  IntelligenceVision, MaintenancePassport, PilotRoadmap, RegionalVision, repairSteps, WaterAndSoil, WaterVision,
} from "../components/vision-sections";
import { equipment, sources } from "../lib/farm";

const leakWorkflow = [
  [ScanLine, "Zone C flow rises and pressure drops."],
  [Gauge, "The readings suggest a possible leak."],
  [Map, "A field task points to joint J-04."],
  [Wrench, "The worker finds and repairs the leak."],
  [ClipboardCheck, "A follow-up measurement checks the repair."],
  [ChartNoAxesCombined, "The change in leakage informs the estimate."],
] as const;

export default function Home() {
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <div className="hero-track" id="home">
      <div className="hero">
        <Navigation />
        <WaterStory />
      </div>
    </div>
    <ReadingNavigation />
    <KeepOneOpen />
    <main id="main" className="reading-page">
      <FilmBand id="solutions" titleId="solutions-title" film="/video/leak-repair.mp4" poster="/images/leak-at-dawn.webp"
        label="Film: water sprays from a leaking pipe joint on a date farm at dawn. Gloved hands tighten the joint and the spray stops.">
        <h2 id="solutions-title">One small leak drains the groundwater every day.</h2>
        <p>It’s hard to see, and hard to tell if the repair worked.</p>
      </FilmBand>
      <section className="section wrap" id="equipment" aria-labelledby="equipment-title">
        <div className="section-heading">
          <h2 id="equipment-title">Small sensors. Clear answers.</h2>
          <p className="lede">Drag a model to turn it.</p>
        </div>
        <EquipmentStage />
        <p className="fine stage-note">Illustrative 3D models. This MVP uses simulated readings, and no equipment is connected yet.</p>
      </section>
      <div id="platform">
        <section className="section wrap" id="farm-twin" aria-labelledby="farm-twin-title">
          <div className="section-heading">
            <h2 id="farm-twin-title">Tap a zone. See what’s wrong.</h2>
          </div>
          <FarmTwin />
        </section>
        <section className="field-band" id="field-assistant" aria-labelledby="field-title">
          <div className="section wrap field-layout">
            <div className="section-copy">
              <h2 id="field-title">The repair, on a phone.</h2>
              <p>Measure, repair, measure again.</p>
            </div>
            <figure className="image-panel field-image">
              <Image src="/images/technician.webp" alt="A farm technician inspecting tubing beneath date palms" fill sizes="(max-width: 760px) 100vw, 35vw" />
            </figure>
            <FieldPreview />
          </div>
        </section>
      </div>
      <section className="section wrap" id="impact" aria-labelledby="impact-title">
        <div className="section-heading">
          <h2 id="impact-title">Small repair. Big saving.</h2>
          <p className="lede">Change the numbers and see the projected saving.</p>
        </div>
        <Calculator />
      </section>
      <section className="photo-band" id="ecosystem" aria-labelledby="ecosystem-title">
        <Image src="/images/oasis.webp" alt="Date palm groves between desert dunes" fill sizes="100vw" />
        <div className="wrap photo-copy">
          <h2 id="ecosystem-title">LiwaFlow cares for the water. Liwa Roots brings the visitors.</h2>
          <p>Two apps designed for the same farms.</p>
          <a className="button primary" href="https://tatweer.pagik.eu">Open Liwa Roots <ArrowUpRight size={18} /></a>
        </div>
      </section>
      <section className="section wrap" id="details" aria-labelledby="details-title">
        <h2 id="details-title">More details</h2>
        <div className="more-list">
          <details name="more-details" open><summary>How it works, step by step</summary>
            <div className="more-body more-dark" id="workflow">
              <ol className="workflow leak-workflow">
                {leakWorkflow.map(([Icon, text], index) => <li key={text}><Icon aria-hidden="true" size={22} /><h3>{repairSteps[index]}</h3><p>{text}</p></li>)}
              </ol>
            </div>
          </details>
          <details name="more-details"><summary>Water targets and research</summary><WaterVision /></details>
          <details name="more-details"><summary>How the equipment connects</summary>
            <div className="more-body" id="technology">
              <FarmDiagram />
              <div className="equipment-list">
                {equipment.map(item => <article key={item.model}>
                  <EquipmentArt kind={item.key} /><div><p className="eyebrow">{item.purpose}</p><h3>{item.model}</h3><p>{item.description}</p>
                    <a className="inline-link" href={item.url}>Manufacturer documentation <ArrowUpRight size={14} /></a>
                  </div>
                </article>)}
              </div>
              <div className="connection">
                <Radio size={26} />
                <div><p className="eyebrow">Proposed data path</p>
                  <p className="connection-path">Equipment <ArrowRight /> Connectivity <ArrowRight /> Telemetry platform <ArrowRight /> LiwaFlow <ArrowRight /> Farm teams</p>
                  <details className="technical-note"><summary>Technical Architecture</summary><p className="fine"><a className="inline-link" href={sources.thingsboard}>ThingsBoard’s Smart Irrigation reference <ArrowUpRight size={14} /></a> informs the proposed telemetry layer. A compatible LoRaWAN gateway, such as the <a className="inline-link" href="https://www.milesight.com/iot/product/lorawan-gateway/ug65">Milesight UG65</a>, can relay device data from a sheltered installation. Check the meter and device variant, power and connectivity for each farm.</p></details>
                </div>
              </div>
            </div>
          </details>
          <details name="more-details"><summary>What makes LiwaFlow different</summary><Advantage /></details>
          <details name="more-details"><summary>Intelligence Lab: try the leak detection</summary>
            <IntelligenceVision />
            <div className="more-body"><h3>Adaptive baselines</h3><AdaptiveBaselines /></div>
          </details>
          <details name="more-details"><summary>Repair history, water and soil</summary>
            <div className="more-body" id="farm-history"><FieldWorkflow /><MaintenancePassport /><WaterAndSoil /><ImpactPassport /></div>
          </details>
          <details name="more-details"><summary>From prototype to real farms</summary>
            <PilotRoadmap />
            <div className="more-body more-dark"><EcosystemFlow /></div>
            <div className="more-body"><RegionalVision /></div>
          </details>
        </div>
      </section>
    </main>
    <footer>
      <div className="wrap footer-grid">
        <div><Brand /><p>Farm Water Intelligence &amp; Sustainability Platform<br />Liwa · Al Dhafra · UAE</p></div>
        <nav aria-label="Footer"><a href="#equipment">Equipment</a><a href="#farm-twin">Farm map</a><a href="#impact">Savings</a><a href="#details">More details</a></nav>
        <div><strong>Tatweer Hackathon Edition 2</strong><p>Track 1 · Environment</p><a href={sources.ead}>Environment Agency – Abu Dhabi <ArrowUpRight size={14} /></a></div>
      </div>
    </footer>
    <HomeTour />
  </>;
}
