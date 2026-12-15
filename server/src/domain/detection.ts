/**
 * Explainable, rule-based anomaly detection. No machine learning is claimed.
 * Each finding is a *possible* cause with the readings and baselines behind it;
 * a worker confirms conditions in the field.
 */

export const metrics = ["flow", "pressure", "moisture", "ec"] as const;
export type Metric = (typeof metrics)[number];

export const metricInfo: Record<Metric, { label: string; unit: string; min: number; max: number }> = {
  flow: { label: "Flow", unit: "L/min", min: 0, max: 500 },
  pressure: { label: "Pressure", unit: "bar", min: 0, max: 10 },
  moisture: { label: "Root-zone moisture", unit: "% VWC", min: 0, max: 100 },
  ec: { label: "Soil EC", unit: "dS/m", min: 0, max: 20 },
};

export type Rule = "possible_leak" | "possible_blockage" | "sensor_fault" | "low_moisture" | "rising_ec";

export type Sample = { ts: number; value: number };

export type ZoneInput = {
  code: string;
  configured: Record<Metric, number>;
  /** Rolling baseline from comparable recent readings, when it is close enough to the configured value. */
  rolling?: Partial<Record<Metric, number | null>>;
  /** Most recent samples per metric, oldest first. */
  samples: Record<Metric, Sample[]>;
};

export type Thresholds = {
  flowTolerance: number;      // fraction, e.g. 0.2 = 20 %
  pressureTolerance: number;  // fraction, e.g. 0.15 = 15 %
  moistureDrop: number;       // fraction below baseline
  ecRise: number;             // fraction above baseline
  staleMs: number;            // a metric with no sample for this long is missing
  flatlineCount: number;      // identical consecutive samples that count as a flatline
};

export const defaultThresholds: Thresholds = {
  flowTolerance: 0.2,
  pressureTolerance: 0.15,
  moistureDrop: 0.3,
  ecRise: 0.3,
  staleMs: 20_000,
  flatlineCount: 15,
};

export type EvidenceReading = {
  metric: Metric;
  label: string;
  unit: string;
  observed: number | null;
  baseline: number;
  configuredBaseline: number;
  baselineSource: "rolling" | "configured";
  deviationPct: number | null;
  recent: number[];
  lastSampleAt: number | null;
};

export type Finding = {
  rule: Rule;
  severity: "low" | "medium" | "high";
  title: string;
  summary: string;
  explanation: string;
  suggestion: string;
  assetKinds: string[];
  evidence: { readings: EvidenceReading[]; tolerance: Record<string, number>; detail?: string };
};

const OBSERVED_WINDOW = 3;
const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

function observed(samples: Sample[]) {
  if (!samples.length) return null;
  const recent = samples.slice(-OBSERVED_WINDOW);
  return recent.reduce((sum, sample) => sum + sample.value, 0) / recent.length;
}

function baselineFor(zone: ZoneInput, metric: Metric) {
  const rolling = zone.rolling?.[metric];
  return rolling != null && Number.isFinite(rolling)
    ? { value: rolling, source: "rolling" as const }
    : { value: zone.configured[metric], source: "configured" as const };
}

export function evidenceFor(zone: ZoneInput, metric: Metric): EvidenceReading {
  const samples = zone.samples[metric] ?? [];
  const value = observed(samples);
  const base = baselineFor(zone, metric);
  return {
    metric,
    label: metricInfo[metric].label,
    unit: metricInfo[metric].unit,
    observed: value == null ? null : round(value),
    baseline: round(base.value),
    configuredBaseline: zone.configured[metric],
    baselineSource: base.source,
    deviationPct: value == null || base.value === 0 ? null : round(((value - base.value) / base.value) * 100, 1),
    recent: samples.slice(-5).map(sample => round(sample.value)),
    lastSampleAt: samples.at(-1)?.ts ?? null,
  };
}

const deviation = (reading: EvidenceReading) => (reading.deviationPct == null ? null : reading.deviationPct / 100);

export function detect(zone: ZoneInput, now: number, thresholds: Thresholds = defaultThresholds): Finding[] {
  const findings: Finding[] = [];
  const flow = evidenceFor(zone, "flow");
  const pressure = evidenceFor(zone, "pressure");
  const moisture = evidenceFor(zone, "moisture");
  const ec = evidenceFor(zone, "ec");
  const fresh = (reading: EvidenceReading) => reading.lastSampleAt != null && now - reading.lastSampleAt <= thresholds.staleMs;
  const flowDev = fresh(flow) ? deviation(flow) : null;
  const pressureDev = fresh(pressure) ? deviation(pressure) : null;
  const tolerance = { flowPct: thresholds.flowTolerance * 100, pressurePct: thresholds.pressureTolerance * 100 };

  if (flowDev != null && pressureDev != null && flowDev >= thresholds.flowTolerance && pressureDev <= -thresholds.pressureTolerance) {
    findings.push({
      rule: "possible_leak",
      severity: flowDev >= thresholds.flowTolerance * 2 ? "high" : "medium",
      title: "Possible pipe leakage",
      summary: `Flow ${flow.observed} L/min is ${flow.deviationPct}% above baseline while pressure ${pressure.observed} bar is ${Math.abs(pressure.deviationPct!)}% below it.`,
      explanation: "Higher flow and lower pressure suggest a leak or another hydraulic abnormality. Zone flow deviation is distinct from leakage measured at a joint.",
      suggestion: "Check pump and valve state, then inspect the zone's joints and measure any leakage at the fitting under comparable conditions.",
      assetKinds: ["joint", "valve"],
      evidence: { readings: [flow, pressure], tolerance },
    });
  }

  if (flowDev != null && pressureDev != null && flowDev <= -thresholds.flowTolerance && pressureDev >= thresholds.pressureTolerance / 2) {
    findings.push({
      rule: "possible_blockage",
      severity: flowDev <= -thresholds.flowTolerance * 2 ? "high" : "medium",
      title: "Possible pipe blockage",
      summary: `Flow ${flow.observed} L/min is ${Math.abs(flow.deviationPct!)}% below baseline while upstream pressure rose to ${pressure.observed} bar.`,
      explanation: "Lower flow and higher upstream pressure suggest a possible restriction such as a clogged filter or partly closed valve.",
      suggestion: "Check filter condition and valve position. Compare upstream and downstream pressure.",
      assetKinds: ["filter", "valve"],
      evidence: { readings: [flow, pressure], tolerance },
    });
  }

  // Sensor faults: missing samples (while other channels report), flatlines and out-of-range values.
  const channels = [flow, pressure, moisture, ec];
  const anyFresh = channels.some(fresh);
  const faults: string[] = [];
  const faulty: EvidenceReading[] = [];
  for (const reading of channels) {
    const samples = zone.samples[reading.metric] ?? [];
    const info = metricInfo[reading.metric];
    // A channel that has never reported is treated as not installed, not as a fault.
    if (anyFresh && reading.lastSampleAt != null && !fresh(reading)) {
      const age = Math.round((now - reading.lastSampleAt) / 1000);
      faults.push(`${info.label} samples stopped ${age >= 120 ? `${Math.round(age / 60)} min` : `${age} s`} ago; the current value is unknown.`);
      faulty.push(reading);
      continue;
    }
    const latest = samples.at(-1)?.value;
    if (latest != null && (latest < info.min || latest > info.max)) {
      faults.push(`${info.label} reported ${latest} ${info.unit}, outside the plausible range ${info.min}–${info.max}.`);
      faulty.push(reading);
      continue;
    }
    const tail = samples.slice(-thresholds.flatlineCount);
    if (tail.length >= thresholds.flatlineCount && tail.every(sample => sample.value === tail[0].value)) {
      faults.push(`${info.label} has repeated exactly ${tail[0].value} ${info.unit} for ${tail.length} samples.`);
      faulty.push(reading);
    }
  }
  if (faults.length) {
    findings.push({
      rule: "sensor_fault",
      severity: "medium",
      title: "Possible sensor or communication fault",
      summary: faults[0],
      explanation: "Intermittent, frozen or implausible readings could indicate a device, battery, wiring or communications problem. Treat the affected channel as unknown.",
      suggestion: "Check the meter, battery, signal and timestamps. Confirm the reading independently in the field before acting on it.",
      assetKinds: faulty.some(reading => reading.metric === "moisture" || reading.metric === "ec") && !faulty.some(reading => reading.metric === "flow") ? ["probe"] : ["meter", "probe"],
      evidence: { readings: faulty, tolerance: { staleSeconds: thresholds.staleMs / 1000 }, detail: faults.join(" ") },
    });
  }

  const moistureDev = fresh(moisture) ? deviation(moisture) : null;
  if (moistureDev != null && moistureDev <= -thresholds.moistureDrop) {
    findings.push({
      rule: "low_moisture",
      severity: moistureDev <= -thresholds.moistureDrop * 1.6 ? "high" : "medium",
      title: "Low root-zone moisture",
      summary: `Moisture ${moisture.observed}% VWC is ${Math.abs(moisture.deviationPct!)}% below the zone baseline of ${moisture.baseline}%.`,
      explanation: "The probe is below its local baseline. Uneven emitter coverage, a blocked dripper or probe placement could contribute.",
      suggestion: "Check emitter coverage and wetting patterns, and confirm moisture at a representative location before changing the schedule.",
      assetKinds: ["probe", "emitter"],
      evidence: { readings: [moisture, flow], tolerance: { moistureDropPct: thresholds.moistureDrop * 100 } },
    });
  }

  const ecDev = fresh(ec) ? deviation(ec) : null;
  const ecRecent = zone.samples.ec ?? [];
  // "Not falling": the mean of the latest three samples is not clearly below the mean of the three before them (2 % noise margin).
  const meanOf = (items: Sample[]) => items.reduce((sum, item) => sum + item.value, 0) / items.length;
  const latestEc = ecRecent.slice(-3), earlierEc = ecRecent.slice(-6, -3);
  const rising = latestEc.length > 0 && (earlierEc.length === 0 || meanOf(latestEc) >= meanOf(earlierEc) * 0.98);
  if (ecDev != null && ecDev >= thresholds.ecRise && rising) {
    findings.push({
      rule: "rising_ec",
      severity: ecDev >= thresholds.ecRise * 2 ? "high" : "medium",
      title: "Elevated soil EC",
      summary: `Soil EC ${ec.observed} dS/m is ${ec.deviationPct}% above the zone baseline of ${ec.baseline} dS/m and not falling.`,
      explanation: "EC can change with dissolved salts, moisture, temperature and probe conditions. It is not a salinity diagnosis on its own.",
      suggestion: "Check probe calibration and arrange representative soil and irrigation-water measurements with an agronomist.",
      assetKinds: ["probe"],
      evidence: { readings: [ec, moisture], tolerance: { ecRisePct: thresholds.ecRise * 100 } },
    });
  }

  return findings;
}

/** Median of values, used to build a rolling baseline from comparable recent readings. */
export function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Accept a rolling baseline only when it stays close to the configured one, so an ongoing fault cannot become "normal". */
export function acceptRolling(rolling: number | null, configured: number, maxDrift = 0.15) {
  if (rolling == null || configured === 0) return null;
  return Math.abs(rolling - configured) / configured <= maxDrift ? rolling : null;
}
