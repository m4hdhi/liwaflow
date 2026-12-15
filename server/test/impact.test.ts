import { describe, expect, it } from "vitest";
import { compareConditions, leakRateLpm, projectImpact } from "../src/domain/impact.js";

describe("leak rate", () => {
  it("converts collected millilitres over seconds to L/min", () => {
    expect(leakRateLpm(600, 30)).toBeCloseTo(1.2);
    expect(leakRateLpm(50, 30)).toBeCloseTo(0.1);
    expect(leakRateLpm(0, 10)).toBe(0);
  });
  it("rejects zero or negative seconds and negative volumes", () => {
    expect(() => leakRateLpm(100, 0)).toThrow(RangeError);
    expect(() => leakRateLpm(100, -5)).toThrow(RangeError);
    expect(() => leakRateLpm(-1, 10)).toThrow(RangeError);
  });
});

describe("impact projection", () => {
  it("matches the PRODUCT.md reference example", () => {
    const result = projectImpact({ before: 1.2, after: 0.1, minutes: 60, cycles: 2 });
    expect(result.daily).toBe(132);
    expect(result.monthly).toBe(3960);
    expect(result.annual).toBe(48180);
    expect(result.reduction).toBeCloseTo(91.67, 2);
  });
  it("reports negative savings when leakage got worse", () => {
    expect(projectImpact({ before: 0.5, after: 0.8, minutes: 30, cycles: 2 }).daily).toBe(-18);
  });
  it("validates schedule inputs", () => {
    expect(() => projectImpact({ before: 1, after: 0, minutes: 800, cycles: 2 })).toThrow(/1,440/);
    expect(() => projectImpact({ before: 1, after: 0, minutes: 60, cycles: 1.5 })).toThrow(/whole number/);
    expect(() => projectImpact({ before: Number.NaN, after: 0, minutes: 60, cycles: 2 })).toThrow();
  });
});

describe("comparable conditions", () => {
  const base = { pressureBar: 2.0, pumpState: "running", valveState: "open" };
  it("accepts matching states within pressure tolerance", () => {
    expect(compareConditions(base, { ...base, pressureBar: 2.15 }, 0.2).comparable).toBe(true);
  });
  it("flags pump, valve and pressure differences", () => {
    const result = compareConditions(base, { pressureBar: 2.5, pumpState: "off", valveState: "closed" }, 0.2);
    expect(result.comparable).toBe(false);
    expect(result.reasons).toHaveLength(3);
  });
});
