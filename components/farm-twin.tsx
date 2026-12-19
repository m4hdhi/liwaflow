"use client";

import Image from "next/image";
import { AlertCircle, AlertTriangle, CheckCircle2, CircleDashed, Compass, Droplets, Gauge, Layers3, Sprout, Wrench } from "lucide-react";
import { useState } from "react";
import { zoneHistory, zones } from "../lib/farm";

/** Where each zone sits on /images/3d/farm-map.webp, in percent. Measured by tools/render-3d. */
const spots: Record<string, { x: number; y: number }> = {
  A: { x: 28.4, y: 39.2 }, B: { x: 44.2, y: 39.2 }, C: { x: 60, y: 39.2 }, D: { x: 75.8, y: 39.2 },
  E: { x: 26.1, y: 59.5 }, F: { x: 43.6, y: 59.5 }, G: { x: 61, y: 59.5 }, H: { x: 78.5, y: 59.5 },
};
type Tone = "alert" | "issue" | "stale" | "normal";
const tones: Record<string, Tone> = { A: "normal", B: "issue", C: "alert", D: "normal", E: "issue", F: "normal", G: "issue", H: "stale" };
const toneIcon = (tone: Tone) => tone === "alert" ? <AlertTriangle size={13} aria-hidden="true" />
  : tone === "issue" ? <Wrench size={13} aria-hidden="true" />
    : tone === "stale" ? <CircleDashed size={13} aria-hidden="true" /> : <CheckCircle2 size={13} aria-hidden="true" />;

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
          <div className="map-stage">
            <Image src="/images/3d/farm-map.webp" alt="3D model of a fictional date farm with eight irrigated zones, a pump house and a storage tank" width={1440} height={900} sizes="(max-width: 760px) 100vw, 64vw" />
            <div className="map-plots" role="group" aria-label="Plantation zones">
              {zones.map((plot, index) => {
                const tone = tones[plot.id];
                return <button type="button" key={plot.id} data-zone={plot.id} data-tone={tone} aria-pressed={selected === index} onClick={() => setSelected(index)}
                  style={{ left: `${spots[plot.id].x}%`, top: `${spots[plot.id].y}%` }} aria-label={`Zone ${plot.id}: ${mapLabel(plot)}`}>
                  <b>{toneIcon(tone)}{plot.id}</b>
                  <span>{mapLabel(plot)}</span>
                </button>;
              })}
            </div>
          </div>
          <ul className="map-legend" aria-label="Legend">
            <li data-tone="alert"><AlertTriangle size={13} aria-hidden="true" /> Possible problem</li>
            <li data-tone="issue"><Wrench size={13} aria-hidden="true" /> Check suggested</li>
            <li data-tone="stale"><CircleDashed size={13} aria-hidden="true" /> Missing data</li>
            <li data-tone="normal"><CheckCircle2 size={13} aria-hidden="true" /> OK</li>
          </ul>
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
