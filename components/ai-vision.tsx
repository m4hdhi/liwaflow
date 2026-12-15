import {
  AudioLines, Box, Brain, Cpu, Eye, Languages, MessageSquare, Network,
  Radio, ScanSearch, Sparkles,
} from "lucide-react";
import Link from "next/link";
import { zoneHistory } from "../lib/farm";
import { leakScenario } from "../lib/intelligence";

const technologies = [
  [Sparkles, "Artificial Intelligence", "Help farm teams decide which conditions need attention first."],
  [Brain, "Machine Learning", "Learn typical irrigation patterns and flag changes worth checking."],
  [Box, "Digital Twin", "See readings, equipment and work history on a zone-level farm map."],
  [Radio, "AIoT", "Combine connected sensor readings with analytics to surface emerging irrigation issues."],
  [ScanSearch, "Explainable AI", "Show the readings and records behind a suggested inspection."],
  [MessageSquare, "Generative AI", "Turn farm records into summaries and answers in plain language."],
  [Eye, "Computer Vision", "Help review field photos for visible signs of equipment damage."],
  [Cpu, "Edge AI", "Analyze readings on compatible field devices when connectivity is limited."],
  [Network, "Collaborative Intelligence", "Help consenting farms learn from recurring issues across similar sites."],
] as const;

export function AIVision() {
  const [flow, pressure] = leakScenario.readings;
  const zone = zoneHistory[leakScenario.zone];

  return <div className="ai-vision">
    <article className="copilot-preview" id="ai-copilot" aria-labelledby="copilot-title">
      <div className="copilot-intro">
        <p className="eyebrow">Concept preview · Scripted conversation</p>
        <h3 id="copilot-title">LiwaFlow AI Copilot</h3>
        <p>Ask about farm conditions, water use or maintenance priorities. The concept draws on farm records to explain unusual readings and summarize environmental performance.</p>
        <p className="copilot-future"><Languages aria-hidden="true" size={16} /> Multilingual support <AudioLines aria-hidden="true" size={16} /> Voice interaction</p>
      </div>
      <div className="copilot-chat">
        <ol aria-label="Example conversation about Zone C">
          <li className="copilot-question"><strong>Farm manager</strong><p>Why is Zone {leakScenario.zone} flagged, and what should I check first?</p></li>
          <li className="copilot-answer">
            <strong><Sparkles aria-hidden="true" size={16} />LiwaFlow Copilot</strong>
            <p>Flow reached <b>{flow.samples.at(-1)} {flow.unit}</b> versus {flow.baseline} expected. Pressure fell to <b>{pressure.samples.at(-1)} {pressure.unit}</b> versus {pressure.baseline} expected.</p>
            <p>Priority asset: {zone.asset}. A previous pressure drop prompted an inspection. Measure leakage at the fitting to confirm the cause.</p>
          </li>
        </ol>
        <p className="copilot-live"><Link className="inline-link" href="/app/">Ask the working Copilot in the live demo</Link>. It answers from each sandbox&apos;s data and labels whether Claude or the rule-based fallback answered.</p>
      </div>
    </article>
    <details className="technical-note ai-technologies">
      <summary>Explore the technologies behind LiwaFlow</summary>
      <p className="fine">The Digital Twin and rule-based explanations are interactive demos. The other capabilities describe the AI concept.</p>
      <ul>{technologies.map(([Icon, name, benefit]) => <li key={name}><Icon aria-hidden="true" size={19} /><div><strong>{name}</strong><p>{benefit}</p></div></li>)}</ul>
    </details>
  </div>;
}
