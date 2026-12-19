"use client";

import { CheckCircle2, Droplets, RotateCcw, Wrench } from "lucide-react";
import { useState } from "react";
import { calculateImpact, referenceScenario } from "../lib/impact";

const fields = [
  { key: "before", label: "Leak before repair", unit: "L/min", step: "any" },
  { key: "after", label: "Leak after repair", unit: "L/min", step: "any" },
  { key: "minutes", label: "Irrigation per cycle", unit: "min", step: "any" },
  { key: "cycles", label: "Cycles per day", unit: "cycles", step: "1" },
] as const;

const defaults = {
  before: String(referenceScenario.before), after: String(referenceScenario.after),
  minutes: String(referenceScenario.minutes), cycles: String(referenceScenario.cycles),
};
const format = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat("en", { maximumFractionDigits: 1 });
const number = (value: string) => value === "" ? NaN : Number(value);

export function Calculator() {
  const [values, setValues] = useState(defaults);
  const result = calculateImpact({
    before: number(values.before), after: number(values.after),
    minutes: number(values.minutes), cycles: number(values.cycles),
  });
  const worsening = !result.error && Number(values.after) > Number(values.before);

  return (
    <div className="calculator">
      <div className="calculator-fields">
        <div className="calculator-top"><h3>Water savings calculator</h3>
          <button className="reset" type="button" onClick={() => setValues(defaults)}><RotateCcw size={15} /> Reset example</button>
        </div>
        <p className="muted">Illustrative measurements from joint J-04, Zone C.</p>
        <ol className="calc-steps" aria-label="Measure, repair, measure again">
          <li data-tone="alert"><Droplets size={18} aria-hidden="true" /><span>Before<strong>{values.before || "–"} L/min</strong></span></li>
          <li data-tone="issue"><Wrench size={18} aria-hidden="true" /><span>Repair<strong>J-04</strong></span></li>
          <li data-tone="normal"><CheckCircle2 size={18} aria-hidden="true" /><span>After<strong>{values.after || "–"} L/min</strong></span></li>
        </ol>
        <div className="input-grid">
          {fields.map(({ key, label, unit, step }) => <label key={key}>{label}
            <span className="input-shell">
              <input type="number" min="0" step={step} value={values[key]} aria-label={label}
                onChange={event => setValues({ ...values, [key]: event.target.value })} />
              <span>{unit}</span>
            </span>
          </label>)}
        </div>
        <p className="fine">Projections assume comparable measurements, an unchanged irrigation schedule and a lasting repair.</p>
      </div>
      <div className="calculator-output" aria-live="polite" data-worsening={worsening}>
        {result.error ? <p>{result.error}</p> : <>
          <p className="eyebrow">{worsening ? "Projected increase in leakage" : "Projected avoided leakage"}</p>
          <div className="result-big">{format.format(Math.abs(result.daily))} <span>L/day</span></div>
          <div className="result-grid">
            <div><strong>{format.format(Math.abs(result.monthly))} L</strong><span>Over 30 days</span></div>
            <div><strong>{format.format(Math.abs(result.annual))} L</strong><span>Over 365 days</span></div>
          </div>
          <p className="fine">{format.format(result.beforeDaily)} L/day before · {format.format(result.afterDaily)} L/day after</p>
          <p className="fine">{result.reduction === null ? "Percentage change: N/A (zero baseline)" : `${percent.format(Math.abs(result.reduction))}% ${worsening ? "increase" : "reduction"} in leak rate`}</p>
        </>}
      </div>
    </div>
  );
}
