import assert from "node:assert/strict";
import { test } from "node:test";
import { calculateImpact, referenceScenario } from "../lib/impact.ts";

test("matches the documented example, including residual leakage", () => {
  const result = calculateImpact(referenceScenario);
  assert.equal(result.beforeDaily, 144);
  assert.equal(result.afterDaily, 12);
  assert.equal(Math.round(result.daily), 132);
  assert.equal(Math.round(result.monthly), 3960);
  assert.equal(Math.round(result.annual), 48180);
  assert.equal(result.reduction.toFixed(1), "91.7");
});

test("covers equal rates, zero baseline and worsening leakage", () => {
  assert.equal(calculateImpact({ ...referenceScenario, after: 1.2 }).daily, 0);
  assert.equal(calculateImpact({ ...referenceScenario, before: 0 }).reduction, null);
  assert.equal(calculateImpact({ ...referenceScenario, before: 0 }).daily, -12);
  assert.ok(calculateImpact({ ...referenceScenario, after: 2 }).reduction < 0);
});

test("validates finite values and the daily schedule", () => {
  for (const input of [{ minutes: -1 }, { before: Infinity }, { after: NaN }, { cycles: 1.5 }, { minutes: 721 }, { before: Number.MAX_VALUE }]) {
    assert.ok(calculateImpact({ ...referenceScenario, ...input }).error);
  }
  assert.equal(calculateImpact({ ...referenceScenario, minutes: 720 }).error, undefined);
  assert.equal(calculateImpact({ ...referenceScenario, cycles: 0 }).daily, 0);
});
