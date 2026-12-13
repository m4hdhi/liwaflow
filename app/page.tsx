import Image from "next/image";
import {
  ArrowDown, ArrowRight, ArrowUpRight, Box, Brain, ChartNoAxesCombined, ClipboardCheck,
  Droplets, Gauge, Map, MapPin, Plug, Radio, ScanLine, Sparkles, Wrench,
} from "lucide-react";
import { Calculator } from "../components/calculator";
import { EquipmentArt } from "../components/equipment-art";
import { FarmDiagram } from "../components/farm-diagram";
import { FarmTwin } from "../components/farm-twin";
import { FieldPreview } from "../components/field-preview";
import { ReadingNavigation } from "../components/reading-navigation";
import { Brand, Navigation } from "../components/navigation";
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
    <div className="hero" id="home">
      <Image className="hero-image" src="/images/oasis.webp" alt="" fill preload sizes="100vw" />
      <div className="hero-shade" />
      <Navigation />
      <div className="hero-content wrap">
        <p className="hero-kicker"><span /> AI-POWERED SUSTAINABLE AGRICULTURE</p>
        <h1>Protect every drop.<br /><em>Empower every farm.</em></h1>
        <p className="hero-copy">LiwaFlow is a farm management platform designed to combine AI, connected sensors and field operations to protect water and build more resilient farms.</p>
        <ul className="hero-technologies" aria-label="Core technologies">
          <li><Sparkles aria-hidden="true" size={15} />Artificial Intelligence</li>
          <li><Brain aria-hidden="true" size={15} />Machine Learning</li>
          <li><Radio aria-hidden="true" size={15} />IoT</li>
          <li><Box aria-hidden="true" size={15} />Digital Twin</li>
        </ul>
        <p className="hero-development">Interactive prototype · Advanced AI and ML in development</p>
        <div className="actions">
          <a className="button primary" href="#platform">Explore the Platform <ArrowUpRight size={19} /></a>
          <a className="button secondary" href="#intelligence">Try the Intelligence Lab <ArrowDown size={17} /></a>
        </div>
        <a className="hero-ecosystem" href="#ecosystem">Part of Liwa Systems <ArrowRight size={15} /></a>
      </div>
      <div className="hero-foot wrap"><span><MapPin size={15} /> Liwa, Al Dhafra · UAE</span><span>Illustrative landscape</span></div>
    </div>
    <ReadingNavigation />
    <main id="main" className="reading-page">
      <section className="section wrap split challenge" id="solutions">
        <div className="section-copy">
          <p className="eyebrow">The water challenge</p>
          <h2>Growing agriculture.<br />Limited resources.</h2>
          <p>Leaks and uneven irrigation waste scarce groundwater and leave parts of a field dry. Salts in irrigation water can build up and damage the soil.</p>
          <p>When readings and field notes live in different places, it’s harder to spot a leak and decide which repair comes first.</p>
        </div>
        <figure className="image-panel challenge-image">
          <Image src="/images/irrigation.webp" alt="Illustration of water leaking from a pipe fitting in a date palm grove" fill sizes="(max-width: 760px) 100vw, 50vw" />
          <figcaption>Illustrative field scene</figcaption>
        </figure>
      </section>
      <WaterVision />
      <section className="section wrap" id="technology">
        <div className="section-heading">
          <p className="eyebrow">Our solution</p>
          <h2>One platform. Healthier farms.</h2>
          <p className="lede">LiwaFlow connects farm equipment, analytics and field teams to identify irrigation problems, reduce water losses and verify improvements.</p>
        </div>
        <FarmDiagram />
        <ul className="solution-capabilities">
          <li><Plug size={20} />Connect existing infrastructure</li>
          <li><Gauge size={20} />Understand farm conditions</li>
          <li><Droplets size={20} />Improve environmental performance</li>
        </ul>
        <details className="technical-note chapter-details" id="connected-equipment"><summary>Compatible Equipment</summary>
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
              <details className="technical-note"><summary>Technical Architecture</summary><p className="fine"><a className="inline-link" href={sources.thingsboard}>ThingsBoard’s Smart Irrigation reference <ArrowUpRight size={14} /></a> informs the proposed telemetry layer. A compatible LoRaWAN gateway, such as the <a className="inline-link" href="https://www.milesight.com/iot/product/lorawan-gateway/ug65">Milesight UG65</a>, can relay device data from a sheltered installation. Check the meter and device variant, power and connectivity for each farm. Device integration remains a future phase.</p></details>
            </div>
          </div>
        </details>
      </section>
      <Advantage />
      <section className="workflow-band" id="workflow" aria-label="How it works">
        <div className="section wrap">
          <p className="eyebrow">How it works</p>
          <h2>From a reading to a verified repair.</h2>
          <p className="lede">Follow one illustrative leak in Zone C.</p>
          <ol className="workflow leak-workflow">
            {leakWorkflow.map(([Icon, text], index) => <li key={text}><Icon aria-hidden="true" size={22} /><h3>{repairSteps[index]}</h3><p>{text}</p></li>)}
          </ol>
        </div>
      </section>
      <section id="platform" aria-labelledby="platform-title">
        <header className="section wrap platform-heading">
          <p className="eyebrow">Product previews</p>
          <h2 id="platform-title">Explore the platform.</h2>
          <nav aria-label="Platform previews">
            <a href="#farm-twin">Farmer Portal</a><a href="#intelligence">Intelligence</a><a href="#field-assistant">Field Assistant</a><a href="#farm-history">Farm history &amp; sustainability</a>
          </nav>
        </header>
        <section className="section wrap" id="farm-twin">
          <div className="section-heading">
            <p className="eyebrow">Farmer Portal preview</p>
            <h2>Understand your farm.</h2>
            <p className="lede">Choose a zone or map layer to see its simulated readings and suggested inspection.</p>
          </div>
          <FarmTwin />
          <details className="technical-note chapter-details"><summary>Adaptive baselines</summary><AdaptiveBaselines /></details>
        </section>
        <IntelligenceVision />
        <section className="field-band" id="field-assistant">
          <div className="section wrap field-layout">
            <div className="section-copy">
              <p className="eyebrow">Field Assistant preview</p>
              <h2>Bring the field team into the loop.</h2>
              <p>Record what you find, attach evidence and return for a follow-up reading.</p>
              <details className="technical-note"><summary>Field tools and future capabilities</summary><p>A report can start with a measuring cup and timer. Field confirmations could support future training data. QR scanning, multilingual offline reporting and outdoor-friendly controls are planned.</p></details>
            </div>
            <figure className="image-panel field-image">
              <Image src="/images/technician.webp" alt="Illustration of a farm technician inspecting tubing beneath date palms" fill sizes="(max-width: 760px) 100vw, 35vw" />
              <figcaption>Illustrative field scene</figcaption>
            </figure>
            <FieldPreview />
            <details className="technical-note field-workflow-note"><summary>From suggested inspection to verified result</summary><FieldWorkflow /></details>
          </div>
        </section>
        <div className="wrap farm-history" id="farm-history">
          <details className="technical-note chapter-details">
            <summary>Farm History and Sustainability</summary>
            <a className="inline-link" href="#impact">Environmental reporting preview <ArrowUpRight size={14} /></a>
            <MaintenancePassport />
            <WaterAndSoil />
          </details>
        </div>
      </section>
      <section className="section wrap" id="impact">
        <div className="section-heading">
          <p className="eyebrow">Environmental impact</p>
          <h2>Small repairs.<br />Meaningful impact.</h2>
          <p className="lede">At joint J-04, the illustrative leak drops from 1.2 to 0.1 L/min after the repair. Use the calculator to estimate the difference over time.</p>
        </div>
        <Calculator />
        <details className="technical-note chapter-details"><summary>Environmental Impact Passport</summary><ImpactPassport /></details>
      </section>
      <section className="ecosystem-band" id="ecosystem">
        <div className="section wrap">
          <p className="eyebrow">Liwa Systems ecosystem</p>
          <h2>Two platforms.<br />One sustainable future.</h2>
          <p className="lede">Farm owners can reinvest existing Liwa Roots income and use LiwaFlow to verify the results.</p>
          <EcosystemFlow />
          <p className="fine ecosystem-note">Technical synchronization is planned.</p>
          <a className="ecosystem-link" href="https://tatweer.pagik.eu">Explore Liwa Roots <ArrowUpRight size={16} /></a>
          <details className="technical-note chapter-details ecosystem-future"><summary>Regional Farm Intelligence · Future opportunity</summary><RegionalVision /></details>
        </div>
      </section>
      <PilotRoadmap />
      <section className="section wrap" id="experience" aria-label="Experience LiwaFlow">
        <p className="eyebrow">Experience LiwaFlow</p>
        <h2>From the map to the field.</h2>
        <div className="preview-links">
          <a href="#farm-twin"><span><strong>Farmer Portal preview</strong><small>Monitor your farm. Manage resources. Track improvements.</small></span><ArrowUpRight /></a>
          <a href="#field-assistant"><span><strong>Field Assistant walkthrough</strong><small>Find problems. Report issues. Verify repairs.</small></span><ArrowUpRight /></a>
        </div>
      </section>
    </main>
    <footer>
      <div className="wrap footer-grid">
        <div><Brand /><p>Farm Water Intelligence &amp; Sustainability Platform<br />Liwa · Al Dhafra · UAE</p></div>
        <nav aria-label="Footer"><a href="#solutions">Solutions</a><a href="#technology">Technology</a><a href="#impact">Impact</a><a href="#ecosystem">Liwa Roots ecosystem</a></nav>
        <div><strong>Tatweer Hackathon Edition 2</strong><p>Track 1 · Environment</p><a href={sources.ead}>Environment Agency – Abu Dhabi <ArrowUpRight size={14} /></a></div>
      </div>
    </footer>
  </>;
}
