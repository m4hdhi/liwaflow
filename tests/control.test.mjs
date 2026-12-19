import assert from "node:assert/strict";
import test from "node:test";
import { CONFIRM_MS, describe, emptyControl, parseControl, pending, queue, settle, valveOf } from "../lib/control.ts";

test("a valve command is sending first, then confirmed and applied after a second", () => {
  let state = queue(emptyControl(), { kind: "valve", zone: "C", value: "closed" }, "Manager", 1000, "c1");
  assert.equal(valveOf(state, "C"), "open");
  assert.equal(pending(state).length, 1);
  assert.equal(settle(state, 1000 + CONFIRM_MS - 1), state);
  state = settle(state, 1000 + CONFIRM_MS);
  assert.equal(valveOf(state, "C"), "closed");
  assert.equal(state.log[0].status, "confirmed");
  assert.equal(state.log[0].user, "Manager");
});

test("commands apply in the order they were sent", () => {
  let state = queue(emptyControl(), { kind: "pump", value: "stopped" }, "M", 0, "a");
  state = queue(state, { kind: "pump", value: "running" }, "M", 10, "b");
  assert.equal(settle(state, 5000).pump, "running");
});

test("schedules keep the start time on this device and log as saved", () => {
  const state = queue(emptyControl(), { kind: "schedule", zone: "A", start: "06:30", minutes: 30, cycles: 2 }, "M", 0, "s");
  assert.equal(state.startTimes.A, "06:30");
  assert.equal(state.log[0].status, "saved");
  assert.equal(describe(state.log[0].command), "Schedule Zone A: 06:30, 30 min × 2 a day");
});

test("missing or broken storage starts with the pump running and valves open", () => {
  assert.deepEqual(parseControl(null), emptyControl());
  assert.deepEqual(parseControl("nope"), emptyControl());
  assert.equal(parseControl(JSON.stringify({ pump: "stopped" })).pump, "stopped");
});
