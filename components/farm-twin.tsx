"use client";

import { AlertCircle, Compass, Droplets, Gauge, Layers3, Sprout } from "lucide-react";
import { useState } from "react";
import { zoneHistory, zones } from "../lib/farm";

const layers = ["Overview", "Issues", "Water", "Soil", "Infrastructure", "History", "Data quality"] as const;

export function FarmTwin() {
  const [layer, setLayer] = useState<(typeof layers)[number]>("Issues");
  const [selected, setSelected] = useState(2);
  const zone = zones[selected];
  const history = zoneHistory[zone.id];
  const hasIssue = ["B", "C", "E", "G", "H"].includes(zone.id);
  const mapLabel = (plot: (typeof zones)[number]) => {
    const record = zoneHistory[plot.id];
    switch (layer) {
      case "Overview": return plot.crop;
      case "Water": return plot.id === "H" ? "Flow unavailable" : `${plot.flow} L/min`;
      case "Soil": return `${plot.moisture}% VWC`;
      case "Infrastructure": return record.asset;
      case "History": return plot.id === "D" ? "Verified repair" : plot.id === "C" ? "Recurring issue" : "View timeline";
      case "Data quality": return record.quality;
      default: return record.state;
    }
  };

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
              const flagged = ["B", "C", "E", "G", "H"].includes(plot.id);
              return <button type="button" key={plot.id} data-zone={plot.id} data-flagged={flagged} aria-pressed={selected === index} onClick={() => setSelected(index)}>
                <strong>Zone {plot.id}</strong>
                <span>{mapLabel(plot)}</span>
              </button>;
            })}
          </div>
        </div>
        <div className="twin-detail" aria-live="polite">
          <p className="eyebrow">{zone.crop}</p>
          <h3>Zone {zone.id}</h3>
          <p className={hasIssue ? "zone-status flagged" : "zone-status"}>{hasIssue && <AlertCircle size={15} />}{history.state}</p>
          <dl className="readings">
            <div><dt><Droplets size={15} /> Flow</dt><dd>{zone.id === "H" ? "Unavailable" : `${zone.flow} L/min`}</dd></div>
            <div><dt><Gauge size={15} /> Pressure</dt><dd>{zone.pressure} bar</dd></div>
            <div><dt><Sprout size={15} /> Moisture</dt><dd>{zone.moisture}% VWC</dd></div>
          </dl>
          <p className="fine"><strong>Suggested inspection</strong><br />{history.action}</p>
          <details className="technical-note">
            <summary>Asset, data quality and history</summary>
            {"cause" in zone && <p className="fine">{zone.cause}</p>}
            <p className="fine"><strong>{history.asset}</strong> · {history.quality}</p>
            <ol className="zone-timeline">{history.entries.map(entry => <li key={entry}>{entry}</li>)}</ol>
          </details>
        </div>
      </div>
    </div>
  );
}
