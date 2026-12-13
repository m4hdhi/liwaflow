"use client";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { zoneHistory } from "../lib/farm";
import { readingTicks, scenarios } from "../lib/intelligence";

type Reading = (typeof scenarios)[number]["readings"][number];

function ReadingChart({ reading }: { reading: Reading }) {
  const { label, unit, baseline, samples } = reading;
  const latest = samples.at(-1) ?? null;
  const ticks = readingTicks[unit];
  const min = ticks[0];
  const max = ticks.at(-1) ?? min;
  const y = (value: number) => 207 - ((value - min) / (max - min)) * 180;
  const x = (i: number) => 48 + (i / (samples.length - 1)) * 355;
  const deviation = latest === null ? null : Number((latest - baseline).toFixed(2));

  return <figure className="lab-reading">
    <figcaption>
      <strong>{label}</strong>
      <span className="lab-value">{latest === null ? "Unavailable" : <>{latest} <small>{unit}</small></>}</span>
      <span className="lab-deviation">{deviation === null ? "Deviation unavailable" : `${deviation > 0 ? "+" : ""}${deviation} ${unit} vs expected`}</span>
    </figcaption>
    <svg viewBox="0 0 430 259" role="img" aria-label={`${label} at minutes 0, 15, 30, 45 and 60: ${samples.map(value => value ?? "unavailable").join(", ")} ${unit}. Expected ${baseline} ${unit}.`}>
      <text x="48" y="16" className="chart-axis-label">{unit}</text>
      {ticks.map(tick => <g key={tick}>
        <line x1="48" x2="403" y1={y(tick)} y2={y(tick)} className="chart-grid" />
        <text x="38" y={y(tick) + 4} textAnchor="end" className="chart-tick">{tick}</text>
      </g>)}
      <line x1="48" x2="403" y1={y(baseline)} y2={y(baseline)} className="chart-baseline" />
      {samples.map((value, i) => {
        const prior = samples[i - 1];
        return <g key={i}>
          <text x={x(i)} y="230" textAnchor="middle" className="chart-tick">{i * 15}</text>
          {value === null
            ? <text x={x(i)} y="44" textAnchor="middle" className="chart-missing">×</text>
            : <>
              {prior != null && <line x1={x(i - 1)} x2={x(i)} y1={y(prior)} y2={y(value)} className="chart-observed" />}
              <circle cx={x(i)} cy={y(value)} r="4" className="chart-dot" />
            </>}
        </g>;
      })}
      <text x="222" y="251" textAnchor="middle" className="chart-axis-label">Irrigation time (min)</text>
    </svg>
    <div className="chart-legend">
      <span>Expected {baseline} {unit}</span>
      {samples.includes(null) && <span><b className="chart-missing">×</b> Missing sample</span>}
    </div>
  </figure>;
}

export function IntelligenceLab() {
  const [selected, setSelected] = useState(1);
  const scenario = scenarios[selected];
  return <div className="intelligence-lab">
    <div className="lab-switch" role="group" aria-label="Intelligence Lab scenarios">
      {scenarios.map(({ title, tab }, index) => <button type="button" key={title} aria-label={title} aria-pressed={index === selected} onClick={() => setSelected(index)}>{tab}</button>)}
    </div>
    <div className="chart-legend lab-shared-legend"><span><i className="observed-key" />Observed</span><span><i className="baseline-key" />Expected baseline</span></div>
    <div className="lab-charts">{scenario.readings.map(reading => <ReadingChart key={reading.label} reading={reading} />)}</div>
    <div className="lab-interpretation" aria-live="polite">
      <div><p className="eyebrow">Zone {scenario.zone}</p><h3>{scenario.title}</h3><p><strong>What the rules found:</strong> {scenario.summary}</p></div>
      <div><strong>Recommended action</strong><p>{scenario.action}</p>
        <a className="lab-zone-link" href="#farm-twin" onClick={() => {
          const section = document.getElementById("farm-twin");
          section?.querySelector<HTMLButtonElement>(`[data-zone="${scenario.zone}"]`)?.click();
        }}>Find Zone {scenario.zone} on the farm map <ArrowUpRight size={15} /></a>
      </div>
    </div>
    <details className="technical-note lab-scenario-note">
      <summary>Scenario details</summary>
      <div>
        <p>{scenario.explanation}</p>
        <p><strong>Farm record</strong> {zoneHistory[scenario.zone].entries[0]}.</p>
        <p>These example rules surface evidence for an inspection. Future models would show the basis for predictions and leave verification to the field team.</p>
        <p><strong>Field check</strong> {scenario.inspection}</p><p><strong>Follow-up</strong> {scenario.next}</p></div>
    </details>
  </div>;
}
