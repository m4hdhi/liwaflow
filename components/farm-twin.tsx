"use client";

import { AlertCircle, Compass, Droplets, Gauge, Layers3, Sprout } from "lucide-react";
import { useState } from "react";
import { zones } from "../lib/farm";

const layers = ["Issues", "Water", "Soil"] as const;

export function FarmTwin() {
  const [layer, setLayer] = useState<(typeof layers)[number]>("Issues");
  const [selected, setSelected] = useState(2);
  const zone = zones[selected];
  const hasIssue = "inspection" in zone;

  return (
    <div className="twin">
      <div className="twin-toolbar">
        <div className="twin-name"><span className="twin-icon"><Layers3 size={19} /></span>
          <div><strong>Digital Farm Twin</strong><small>Farmer Portal preview · Simulated readings</small></div>
        </div>
        <div className="layers" role="group" aria-label="Map layer">
          {layers.map(item => <button type="button" key={item} aria-pressed={layer === item} onClick={() => setLayer(item)}>{item}</button>)}
        </div>
      </div>
      <div className="twin-body">
        <div className="twin-map" data-layer={layer}>
          <div className="map-top"><span>Example plantation · 8 zones</span><Compass size={22} aria-hidden="true" /></div>
          <div className="map-plots" role="group" aria-label="Plantation zones">
            {zones.map((plot, index) => {
              const flagged = "inspection" in plot;
              return <button type="button" key={plot.id} data-flagged={flagged} aria-pressed={selected === index} onClick={() => setSelected(index)}>
                <strong>Zone {plot.id}</strong>
                <span>{layer === "Water" ? `${plot.flow} L/min` : layer === "Soil" ? `${plot.moisture}% VWC` : flagged ? "Flagged" : "No report"}</span>
              </button>;
            })}
          </div>
        </div>
        <div className="twin-detail" aria-live="polite">
          <p className="eyebrow">{zone.crop}</p>
          <h3>Zone {zone.id}</h3>
          <p className={hasIssue ? "zone-status flagged" : "zone-status"}>{hasIssue && <AlertCircle size={15} />}{zone.status}</p>
          <dl className="readings">
            <div><dt><Droplets size={15} /> Flow</dt><dd>{zone.flow} L/min</dd></div>
            <div><dt><Gauge size={15} /> Pressure</dt><dd>{zone.pressure} bar</dd></div>
            <div><dt><Sprout size={15} /> Moisture</dt><dd>{zone.moisture}% VWC</dd></div>
          </dl>
          {hasIssue && <p className="fine"><strong>Possible cause</strong><br />{zone.cause}</p>}
          <p className="fine"><strong>Suggested inspection</strong><br />{hasIssue ? zone.inspection : "No inspection logged for this example zone."}</p>
          <p className="fine"><strong>Example maintenance history</strong><br />{hasIssue ? zone.history : "No events recorded in the demo."}</p>
        </div>
      </div>
    </div>
  );
}
