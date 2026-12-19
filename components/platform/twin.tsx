"use client";

import { AlertTriangle, Box, CheckCircle2, CircleDashed, Map as MapIcon, Wrench } from "lucide-react";
import { useState } from "react";
import { ago, fmt, metricLabels, type Metric, type Zone } from "../../lib/api";
import { plotStatus, plotStatusLabel } from "../../lib/farm-layout";
import type { TwinWorker } from "../../lib/three/zone-twin";
import { Sparkline, StatusBadge } from "./kit";
import { FarmTwin3D, hasWebGL, statusIcon } from "./twin-3d";

export const layers = ["Overview", "Issues", "Water", "Soil", "Infrastructure", "History", "Data quality"] as const;
export type Layer = (typeof layers)[number];
const metrics: Metric[] = ["flow", "pressure", "moisture", "ec"];

const deviation = (zone: Zone, metric: Metric) => {
  const reading = zone.readings[metric];
  if (reading.value == null || reading.freshness !== "current" || !reading.baseline) return null;
  return ((reading.value - reading.baseline) / reading.baseline) * 100;
};
const signed = (value: number | null) => (value == null ? "unknown" : `${value > 0 ? "+" : ""}${fmt(value, 0)}%`);

function tone(zone: Zone, layer: Layer): "ok" | "watch" | "alert" | "unknown" {
  switch (layer) {
    case "Overview": return zone.alerts.some(alert => alert.severity === "high") ? "alert" : zone.alerts.length ? "watch" : "ok";
    case "Issues": return zone.openIssues.length ? (zone.openIssues.some(issue => issue.status === "Needs further repair") ? "alert" : "watch") : "ok";
    case "Water": {
      const flow = deviation(zone, "flow");
      if (flow == null) return "unknown";
      return Math.abs(flow) >= 20 ? "alert" : Math.abs(flow) >= 10 ? "watch" : "ok";
    }
    case "Soil": {
      const moisture = deviation(zone, "moisture"), ec = deviation(zone, "ec");
      if (moisture == null && ec == null) return "unknown";
      if ((moisture ?? 0) <= -30 || (ec ?? 0) >= 30) return "alert";
      return (moisture ?? 0) <= -15 || (ec ?? 0) >= 15 ? "watch" : "ok";
    }
    case "Infrastructure": return zone.alerts.some(alert => ["possible_leak", "possible_blockage"].includes(alert.rule)) ? "alert" : "ok";
    case "History": return zone.verifiedRepairs ? "ok" : "unknown";
    case "Data quality": {
      const states = metrics.map(metric => zone.readings[metric].freshness);
      return states.includes("missing") ? "alert" : states.includes("stale") ? "watch" : "ok";
    }
  }
}

function TileBody({ zone, layer, now }: { zone: Zone; layer: Layer; now: number }) {
  const flow = zone.readings.flow;
  switch (layer) {
    case "Overview":
      return <>
        <p className="pf-tile-value">{flow.freshness === "current" ? `${fmt(flow.value)} L/min` : "Flow unknown"}</p>
        <Sparkline points={flow.series} baseline={flow.baseline} label={`Zone ${zone.code} flow`} width={150} height={34} tone={zone.alerts.length ? "alert" : "normal"} />
        <p className="pf-tile-note">{zone.alerts[0]?.title ?? "No active alerts"}</p>
      </>;
    case "Issues":
      return zone.openIssues.length
        ? <ul className="pf-tile-list">{zone.openIssues.slice(0, 2).map(issue => <li key={issue.id}>#{issue.number} <StatusBadge status={issue.status} /></li>)}</ul>
        : <p className="pf-tile-note">No open issues</p>;
    case "Water":
      return <>
        <p className="pf-tile-value">{signed(deviation(zone, "flow"))} <small>flow vs baseline</small></p>
        <p className="pf-tile-note">{fmt(zone.readings.pressure.value, 2)} bar · {zone.schedule.minutesPerCycle} min × {zone.schedule.cyclesPerDay}/day</p>
      </>;
    case "Soil":
      return <>
        <p className="pf-tile-value">{fmt(zone.readings.moisture.value)}% <small>VWC ({signed(deviation(zone, "moisture"))})</small></p>
        <p className="pf-tile-note">EC {fmt(zone.readings.ec.value, 2)} dS/m ({signed(deviation(zone, "ec"))})</p>
      </>;
    case "Infrastructure":
      return <ul className="pf-tile-list">{zone.assets.slice(0, 3).map(asset => <li key={asset.code}><Wrench size={12} /> {asset.name}</li>)}</ul>;
    case "History":
      return <>
        <p className="pf-tile-value">{zone.verifiedRepairs} <small>verified repair{zone.verifiedRepairs === 1 ? "" : "s"}</small></p>
        <p className="pf-tile-note">{zone.history[0] ? `Last: #${zone.history[0].number} ${zone.history[0].status}` : "No maintenance history"}</p>
      </>;
    case "Data quality":
      return <>
        <ul className="pf-dq">{metrics.map(metric => <li key={metric} className={`pf-dq-${zone.readings[metric].freshness}`} title={`${metricLabels[metric]}: ${zone.readings[metric].freshness}`}>{metric}</li>)}</ul>
        <p className="pf-tile-note">Last reading {ago(Math.max(...metrics.map(metric => zone.readings[metric].at ?? 0)), now)} · {zone.devices.length ? `${zone.devices.length} device` : zone.readings.flow.source ?? "no source"}</p>
      </>;
  }
}

export type TwinMode = "3d" | "map";
/** 3D by default; the map when WebGL is missing or the visitor prefers reduced motion. */
const preferredMode = (): TwinMode => (hasWebGL() && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "3d" : "map");

export function FarmTwin({ zones, simulated, now, workers = [], focus = null, pumpRunning = true, closedValves = [] }: {
  zones: Zone[]; simulated: boolean; now: number; workers?: TwinWorker[];
  /** A request to show one zone in 3D, for example from the Workers page. */
  focus?: { zone: string; at: number } | null;
  pumpRunning?: boolean; closedValves?: string[];
}) {
  const [layer, setLayer] = useState<Layer>("Overview");
  const [mode, setMode] = useState<TwinMode>(() => (focus && hasWebGL() ? "3d" : preferredMode()));
  const [unavailable, setUnavailable] = useState(false);
  const [selected, setSelected] = useState<string | null>(focus?.zone ?? null);
  const [handled, setHandled] = useState(focus?.at ?? 0);
  if (focus && focus.at !== handled) {
    setHandled(focus.at);
    setSelected(focus.zone);
    if (hasWebGL()) setMode("3d");
  }
  const zone = zones.find(item => item.code === selected) ?? null;
  const plots = zones.map(item => ({ code: item.code, crop: item.crop, status: plotStatus(item) }));
  const placed = workers.filter(worker => zones.some(item => item.code === worker.zone));
  const toggle = (code: string) => setSelected(selected === code ? null : code);
  const show3d = mode === "3d" && !unavailable;

  return (
    <div className="pf-twin">
      <div className="pf-twin-bar">
        <div className="pf-mode" role="group" aria-label="Twin view">
          <button type="button" aria-pressed={show3d} disabled={unavailable} onClick={() => setMode("3d")}><Box size={15} /> 3D</button>
          <button type="button" aria-pressed={!show3d} onClick={() => setMode("map")}><MapIcon size={15} /> Map</button>
        </div>
        {!show3d && (
          <div className="pf-layers" role="tablist" aria-label="Twin layers">
            {layers.map(item => (
              <button key={item} type="button" role="tab" aria-selected={layer === item} onClick={() => setLayer(item)}>{item}</button>
            ))}
          </div>
        )}
      </div>
      {unavailable && <p className="pf-warn">The 3D view needs WebGL, which this browser does not provide. Showing the map instead.</p>}
      {show3d ? <>
        <FarmTwin3D zones={plots} workers={placed} selected={selected} onSelect={toggle} pumpRunning={pumpRunning} closedValves={closedValves}
          onUnavailable={() => { setUnavailable(true); setMode("map"); }} />
        <div className="pf-zone-strip" role="group" aria-label="Zones">
          {plots.map(item => (
            <button key={item.code} type="button" className={`pf-zone-chip pf-t3-${item.status}`} aria-pressed={selected === item.code} onClick={() => toggle(item.code)}
              aria-label={`Zone ${item.code}, ${item.crop}, ${plotStatusLabel[item.status]}${placed.some(worker => worker.zone === item.code) ? ", worker on site" : ""}`}>
              {statusIcon(item.status, 14)}<strong>{item.code}</strong><span>{plotStatusLabel[item.status]}</span>
            </button>
          ))}
        </div>
        <p className="fine pf-twin-legend">
          <span className="pf-legend-item"><span className="pf-key pf-key-ok" /> normal</span>
          <span className="pf-legend-item"><span className="pf-key pf-key-watch" /> open issue</span>
          <span className="pf-legend-item"><span className="pf-key pf-key-alert" /> alert</span>
          <span className="pf-legend-item"><span className="pf-key pf-key-unknown" /> stale data</span>
          {placed.length ? " · Figures show workers at the zone of their active task (simulated location, no GPS)" : ""}
          {!pumpRunning ? " · Pump stopped (simulated control)" : closedValves.length ? ` · Valve closed in Zone ${closedValves.join(", ")} (simulated control)` : ""}
          {simulated ? " · Simulated telemetry, refreshed live" : ""}
        </p>
        <p className="fine">Drag to turn the farm. Select a plot or a zone button for trends and assets.</p>
      </> : <>
        <div className="pf-twin-grid">
          {zones.map(item => {
            const state = tone(item, layer);
            return (
              <button key={item.code} type="button" className={`pf-tile pf-tile-${state}`} aria-pressed={selected === item.code}
                onClick={() => toggle(item.code)} aria-label={`Zone ${item.code}, ${item.crop}, ${state}`}>
                <span className="pf-tile-head">
                  <strong>Zone {item.code}</strong>
                  <span>{item.crop}</span>
                  {state === "alert" ? <AlertTriangle size={15} /> : state === "ok" ? <CheckCircle2 size={15} /> : <CircleDashed size={15} />}
                </span>
                <TileBody zone={item} layer={layer} now={now} />
              </button>
            );
          })}
        </div>
        <p className="fine pf-twin-legend">
          <span className="pf-key pf-key-ok" /> within tolerance <span className="pf-key pf-key-watch" /> watch <span className="pf-key pf-key-alert" /> needs attention <span className="pf-key pf-key-unknown" /> unknown
          {simulated ? " · Simulated telemetry, refreshed live" : ""}
        </p>
      </>}
      {zone && <ZoneDetail zone={zone} now={now} onClose={() => setSelected(null)} />}
    </div>
  );
}

function ZoneDetail({ zone, now, onClose }: { zone: Zone; now: number; onClose: () => void }) {
  return (
    <section className="pf-zone-detail" aria-label={`Zone ${zone.code} detail`}>
      <div className="pf-zone-detail-head">
        <div>
          <p className="eyebrow">Zone {zone.code} · {zone.crop}</p>
          <h3>{zone.alerts.length ? zone.alerts.map(alert => alert.title).join(" · ") : "Readings within tolerance"}</h3>
        </div>
        <button type="button" className="pf-ghost" onClick={onClose}>Close</button>
      </div>
      <div className="pf-metric-grid">
        {metrics.map(metric => {
          const reading = zone.readings[metric];
          return (
            <div key={metric} className="pf-metric">
              <p className="pf-metric-label">{metricLabels[metric]}</p>
              <p className="pf-metric-value">{reading.freshness === "current" ? fmt(reading.value, metric === "flow" || metric === "moisture" ? 1 : 2) : "Unknown"} <small>{reading.unit}</small></p>
              <Sparkline points={reading.series} baseline={reading.baseline} label={`${metricLabels[metric]} trend`} width={220} height={52}
                tone={reading.freshness !== "current" ? "muted" : Math.abs(deviation(zone, metric) ?? 0) >= 20 ? "alert" : "normal"} />
              <p className="fine">Baseline {reading.baseline} {reading.unit} · {signed(deviation(zone, metric))} · {reading.freshness} · {reading.source ?? "no source"} · {ago(reading.at, now)}</p>
            </div>
          );
        })}
      </div>
      <div className="pf-zone-columns">
        <div>
          <h4>Assets</h4>
          <ul className="pf-plain">{zone.assets.map(asset => <li key={asset.code}>{asset.name} <span className="fine">({asset.kind})</span></li>)}</ul>
        </div>
        <div>
          <h4>Open issues</h4>
          {zone.openIssues.length ? <ul className="pf-plain">{zone.openIssues.map(issue => <li key={issue.id}>#{issue.number} {issue.title} <StatusBadge status={issue.status} /></li>)}</ul> : <p className="fine">None</p>}
        </div>
        <div>
          <h4>Devices &amp; data</h4>
          {zone.devices.length ? <ul className="pf-plain">{zone.devices.map(device => <li key={device.id}>{device.name} · seen {ago(device.lastSeenAt, now)}</li>)}</ul> : <p className="fine">No registered device.</p>}
          {zone.simulation && zone.simulation.condition !== "normal" && (
            <p className="fine">Simulated condition: {zone.simulation.condition.replace("_", " ")} ({Math.round(zone.simulation.progress * 100)}% developed)</p>
          )}
        </div>
      </div>
    </section>
  );
}
