"use client";

import { useState } from "react";
import { ArrowUpRight, Activity } from "lucide-react";
import { scenarios } from "../lib/intelligence";

type Reading = (typeof scenarios)[number]["readings"][number];

function ReadingChart({ reading }: { reading: Reading }) {
  const { label, unit, baseline, samples } = reading;
  const latest = samples.at(-1) ?? null;
  const values = samples.filter((value): value is number => value !== null);
  const min = Math.min(baseline, ...values);
  const max = Math.max(baseline, ...values);
  const padding = Math.max((max - min) * 0.25, 0.1);
  const y = (value: number) => 95 - ((value - min + padding) / (max - min + 2 * padding)) * 82;
  const x = (i: number) => 15 + i * 60;
  const deviation = latest === null ? null : Math.round((latest - baseline) * 100) / 100;
  return <figure className="lab-reading">
    <figcaption><strong>{label}</strong><span>{latest === null ? "Unavailable" : `${latest} ${unit}`}</span></figcaption>
    <svg viewBox="0 0 270 120" role="img" aria-label={`${label} at minutes 0, 15, 30, 45 and 60: ${samples.map(v => v ?? "unavailable").join(", ")} ${unit}. Baseline ${baseline}.`}>
      <path d="M15 14H255M15 54H255M15 94H255" stroke="currentColor" opacity=".15" />
      <path d={`M15 ${y(baseline)}H255`} stroke="#facd87" strokeWidth="2" strokeDasharray="5 4" />
      {samples.map((value, i) => {
        const prior = samples[i - 1];
        return value === null
          ? <text key={i} x={x(i)} y="105" textAnchor="middle" fill="#facd87">×</text>
          : <g key={i}>
            {prior != null && <path d={`M${x(i - 1)} ${y(prior)}L${x(i)} ${y(value)}`} stroke="#a0ebd2" strokeWidth="3" />}
            <circle cx={x(i)} cy={y(value)} r="4" fill="#a0ebd2" />
          </g>;
      })}
      <text x="15" y="116" fill="currentColor" fontSize="10">0 min</text>
      <text x="255" y="116" fill="currentColor" textAnchor="end" fontSize="10">60 min</text>
    </svg>
    <p><span className="baseline-key" aria-hidden="true" /> Expected {baseline} {unit} · {deviation === null ? "Deviation unavailable" : `${deviation > 0 ? "+" : ""}${deviation} ${unit} vs baseline`}</p>
  </figure>;
}

export function IntelligenceLab() {
  const [selected, setSelected] = useState(1);
  const scenario = scenarios[selected];
  return <div className="intelligence-lab">
    <div className="lab-toolbar"><span><Activity size={19} /> Intelligence Lab</span><span>Interactive simulation using illustrative data. Machine learning integration is planned.</span></div>
    <div className="lab-switch" role="group" aria-label="Intelligence Lab scenarios">
      {scenarios.map(({ title }, index) => <button type="button" key={title} aria-pressed={index === selected} onClick={() => setSelected(index)}>{title}</button>)}
    </div>
    <div className="lab-content" aria-live="polite">
      <div className="lab-charts">{scenario.readings.map(reading => <ReadingChart key={reading.label} reading={reading} />)}</div>
      <div className="lab-detail">
        <p className="eyebrow">Zone {scenario.zone} · Rule-based preview</p><h3>{scenario.title}</h3>
        <p>{scenario.explanation}</p>
        <dl><dt>Field inspection</dt><dd>{scenario.inspection}</dd><dt>Proposed next action</dt><dd>{scenario.next}</dd></dl>
        <a href="#farm-twin" onClick={() => {
          const section = document.getElementById("farm-twin");
          section?.querySelector<HTMLButtonElement>(`[data-zone="${scenario.zone}"]`)?.click();
        }}>Find Zone {scenario.zone} on the farm map <ArrowUpRight size={15} /></a>
      </div>
    </div>
  </div>;
}
