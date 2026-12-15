import assert from "node:assert/strict";
import test from "node:test";
import { numberProblem } from "../lib/number-field.ts";

const pressure = (value, validity) => numberProblem({ value, min: "0", max: "20", step: "0.01", validity }, "the line pressure", "1.40");

test("a value the form accepts has no problem", () => {
  assert.equal(pressure("1.4", {}), null);
});

test("explains the tester's 1.414 bar and shows a value that saves", () => {
  assert.equal(pressure("1.414", { stepMismatch: true }), "1.414 has too many decimals. Use up to 2, for example 1.40.");
});

test("explains whole numbers, limits, missing values and text", () => {
  assert.match(numberProblem({ value: "600.5", min: "0", max: "", step: "1", validity: { stepMismatch: true } }, "the collected water", "600"), /whole number, for example 600/);
  assert.match(pressure("24", { rangeOverflow: true, stepMismatch: false }), /24 is too high. The highest value is 20/);
  assert.match(pressure("-1", { rangeUnderflow: true }), /lowest value is 0/);
  assert.match(pressure("", { valueMissing: true }), /Enter the line pressure/);
  assert.match(pressure("", { badInput: true }), /as a number/);
});
