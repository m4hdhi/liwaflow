import { describe, expect, it } from "vitest";
import { detect, type Metric, type Sample, type ZoneInput } from "../src/domain/detection.js";

const now = 1_800_000_000_000;
const series = (values: number[], stepMs = 4000, endAt = now): Sample[] => values.map((value, index) => ({ ts: endAt - (values.length - 1 - index) * stepMs, value }));
const steady = (value: number, count = 10) => series(Array.from({ length: count }, (_, index) => value * (1 + (index % 2 ? 0.01 : -0.01))));

function zone(overrides: Partial<Record<Metric, Sample[]>> = {}): ZoneInput {
  return {
    code: "A",
    configured: { flow: 22, pressure: 2.4, moisture: 28, ec: 2.0 },
    samples: { flow: steady(22), pressure: steady(2.4), moisture: steady(28), ec: steady(2.0), ...overrides },
  };
}
const rules = (input: ZoneInput) => detect(input, now).map(finding => finding.rule);

describe("rule-based detection", () => {
  it("raises nothing for readings near baseline", () => {
    expect(rules(zone())).toEqual([]);
  });

  it("flags a possible leak when flow rises and pressure falls, with evidence", () => {
    const [finding] = detect(zone({ flow: steady(33), pressure: steady(1.5) }), now);
    expect(finding.rule).toBe("possible_leak");
    expect(finding.severity).toBe("high");
    expect(finding.evidence.readings.map(reading => reading.metric)).toEqual(expect.arrayContaining(["flow", "pressure"]));
    expect(finding.summary).toMatch(/above baseline/);
  });

  it("does not call a flow rise alone a leak", () => {
    expect(rules(zone({ flow: steady(33) }))).not.toContain("possible_leak");
  });

  it("flags a possible blockage when flow falls and pressure rises", () => {
    expect(rules(zone({ flow: steady(13), pressure: steady(2.9) }))).toContain("possible_blockage");
  });

  it("flags low moisture and rising EC", () => {
    expect(rules(zone({ moisture: steady(12) }))).toContain("low_moisture");
    expect(rules(zone({ ec: series([2.9, 2.95, 3.0, 3.0, 3.05, 3.1]) }))).toContain("rising_ec");
  });

  it("does not flag EC that is high but clearly falling", () => {
    expect(rules(zone({ ec: series([3.6, 3.5, 3.4, 3.0, 2.9, 2.8]) }))).not.toContain("rising_ec");
  });

  it("flags a stale channel as a sensor fault and does not run flow rules on it", () => {
    const stale = series([22, 22.1, 21.9], 4000, now - 60_000);
    const found = rules(zone({ flow: stale, pressure: steady(1.5) }));
    expect(found).toContain("sensor_fault");
    expect(found).not.toContain("possible_leak");
  });

  it("treats a channel that never reported as not installed", () => {
    expect(rules(zone({ ec: [] }))).toEqual([]);
  });

  it("flags out-of-range and flatlined readings", () => {
    expect(rules(zone({ pressure: steady(25) }))).toContain("sensor_fault");
    expect(rules(zone({ moisture: series(Array(20).fill(28)) }))).toContain("sensor_fault");
  });
});
