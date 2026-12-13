import Image from "next/image";
import {
  ArrowDown, ArrowRight, ArrowUpRight, ChartNoAxesCombined, ClipboardCheck,
  MapPin, Radio, ScanLine, Wrench,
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
  IntelligenceVision, MaintenancePassport, PilotRoadmap, RegionalVision, WaterAndSoil, WaterVision,
} from "../components/vision-sections";
import { equipment, sources } from "../lib/farm";

const workflow = [
  { Icon: ScanLine, title: "Find the problem", verbs: "Monitor · Understand", text: "Start with a worker’s observation or a change in readings. Confirm what’s happening at the fitting." },
  { Icon: Wrench, title: "Act in the field", verbs: "Predict · Act", text: "Use the available evidence to prioritize an inspection. Record where the repair took place and what changed." },
  { Icon: ClipboardCheck, title: "Verify the repair", verbs: "Verify · Learn", text: "Repeat the measurement under comparable conditions. Keep a history so recurring problems are visible." },
  { Icon: ChartNoAxesCombined, title: "Track the impact", verbs: "Measure impact", text: "Use the measured difference and irrigation schedule to estimate how much leakage could be avoided." },
];

export default function Home() {
  return <>
    <a className="skip-link" href="#main">Skip to content</a>
    <div className="hero" id="home">
      <Image className="hero-image" src="/images/oasis.webp" alt="" fill preload sizes="100vw" />
      <div className="hero-shade" />
      <Navigation />
      <div className="hero-content wrap">
        <p className="hero-kicker"><span /> FARM WATER INTELLIGENCE</p>
        <h1>Protect every drop.<br /><em>Empower every farm.</em></h1>
        <p className="hero-copy">Connect irrigation technology, field teams and water-saving verification on farms in Liwa.</p>
        <div className="actions">
          <a className="button primary" href="#farm-twin">Explore the Platform <ArrowUpRight size={19} /></a>
          <a className="button secondary" href="#intelligence">Try the Intelligence Lab <ArrowDown size={17} /></a>
        </div>
        <a className="hero-ecosystem" href="#ecosystem">Part of Liwa Systems <ArrowRight size={15} /></a>
      </div>
      <div className="hero-foot wrap"><span><MapPin size={15} /> Liwa, Al Dhafra · UAE</span><span>Illustrative landscape</span></div>
    </div>
    <ReadingNavigation />
    <main id="main" className="reading-page">
      <section tabIndex={0} className="section wrap split challenge" id="solutions">
        <div className="section-copy">
          <p className="eyebrow">The water challenge</p>
          <h2>Growing agriculture.<br />Limited resources.</h2>
          <p>Irrigation depends heavily on scarce groundwater in the Emirate of Abu Dhabi. Uneven irrigation can leave parts of a field dry, and saline irrigation water can degrade soil over time. <a className="inline-link" href={sources.ead}>Groundwater report ↗</a> · <a className="inline-link" href={sources.soil}>Soil report ↗</a></p>
          <p>When records are scattered across equipment and field notes, it’s harder to decide which repair comes first. LiwaFlow starts with one job a farm can measure: fixing a leak and checking how much water still escapes.</p>
        </div>
        <figure className="image-panel challenge-image">
          <Image src="/images/irrigation.webp" alt="Illustration of water leaking from a pipe fitting in a date palm grove" fill sizes="(max-width: 760px) 100vw, 50vw" />
          <figcaption>Illustrative field scene</figcaption>
        </figure>
      </section>
      <WaterVision />
      <Advantage />
      <section tabIndex={0} className="workflow-band" id="workflow" aria-label="The LiwaFlow approach">
        <div className="section wrap">
          <p className="eyebrow">The LiwaFlow approach</p>
          <h2>More than monitoring.<br />Built for action.</h2>
          <p className="lede">Start with field reports. Add compatible equipment as the farm needs it. Keep the repair and its follow-up measurement together.</p>
          <ol className="workflow">
            {workflow.map(({ Icon, title, verbs, text }) => <li key={title}><Icon size={25} /><p className="eyebrow">{verbs}</p><h3>{title}</h3><p>{text}</p></li>)}
          </ol>
        </div>
      </section>
      <section tabIndex={0} className="section wrap" id="technology">
        <div className="section-heading">
          <p className="eyebrow">From the source to the field</p>
          <h2>Explore the intelligent farm.</h2>
          <p className="lede">Follow the water through an example plantation. Select a point to see what the equipment or field worker contributes.</p>
        </div>
        <FarmDiagram />
      </section>
      <section tabIndex={0} className="equipment-band" id="connected-equipment" aria-label="Connected technology">
        <div className="section wrap">
          <p className="eyebrow">Connected technology</p>
          <h2>Your existing infrastructure.<br />New possibilities.</h2>
          <p className="lede">Candidate equipment spans the source, pipes and soil. Compatibility depends on the specific meter, device variant, power and connectivity at the farm.</p>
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
              <p className="fine"><a className="inline-link" href={sources.thingsboard}>ThingsBoard’s Smart Irrigation reference <ArrowUpRight size={14} /></a> informs the proposed telemetry layer. A compatible LoRaWAN gateway, such as the <a className="inline-link" href="https://www.milesight.com/iot/product/lorawan-gateway/ug65">Milesight UG65</a>, can relay device data from a sheltered installation. Device integration remains a future phase.</p>
            </div>
          </div>
        </div>
      </section>
      <IntelligenceVision />
      <section tabIndex={0} className="section wrap" id="farm-twin">
        <div className="section-heading">
          <p className="eyebrow">Farmer Portal preview</p>
          <h2>Understand your farm.<br />Not just your sensors.</h2>
          <p className="lede">Explore a fictional plantation zone by zone. Switch layers to inspect water, soil, infrastructure, issue history and data quality.</p>
        </div>
        <FarmTwin />
        <AdaptiveBaselines />
      </section>
      <section tabIndex={0} className="field-band" id="field-assistant">
        <div className="section wrap field-layout">
          <div className="section-copy">
            <p className="eyebrow">Field Assistant preview</p>
            <h2>Empowering the people who care for our farms.</h2>
            <p>Pick a zone or fitting, add an optional photo and record what you measured. Complete the task, then return for a follow-up reading. A field report can start with a measuring cup and a timer.</p>
            <p>Worker confirmations and repeat measurements can improve future training data. The proposed field interface includes QR scanning, multilingual and offline reporting, and high-contrast controls for outdoor use.</p>
          </div>
          <figure className="image-panel field-image">
            <Image src="/images/technician.webp" alt="Illustration of a farm technician inspecting tubing beneath date palms" fill sizes="(max-width: 760px) 100vw, 35vw" />
            <figcaption>Illustrative field scene</figcaption>
          </figure>
          <FieldPreview />
          <FieldWorkflow />
        </div>
      </section>
      <MaintenancePassport />
      <WaterAndSoil />
      <section tabIndex={0} className="section wrap" id="impact">
        <div className="section-heading">
          <p className="eyebrow">Environmental impact</p>
          <h2>Small repairs.<br />Meaningful impact.</h2>
          <p className="lede">A follow-up measurement shows what changed at the fitting. Try the example to see how the difference adds up over a typical schedule.</p>
        </div>
        <Calculator />
        <ImpactPassport />
      </section>
      <RegionalVision />
      <section tabIndex={0} className="ecosystem-band" id="ecosystem">
        <div className="section wrap">
          <p className="eyebrow">Liwa Systems ecosystem</p>
          <h2>Two platforms.<br />One sustainable future.</h2>
          <p className="lede">Designed to work alongside Liwa Roots. Farm owners can choose to reinvest existing income in irrigation improvements and use LiwaFlow to evaluate the result.</p>
          <EcosystemFlow />
          <p className="fine ecosystem-note">Technical synchronization is planned. Farm improvements can use existing farm income.</p>
          <a className="ecosystem-link" href="https://github.com/m4hdhi/liwaroots">Explore Liwa Roots <ArrowUpRight size={16} /></a>
        </div>
      </section>
      <PilotRoadmap />
      <section tabIndex={0} className="section wrap" id="experience" aria-label="Experience LiwaFlow">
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
