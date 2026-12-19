import assert from "node:assert/strict";
import test from "node:test";
import { findStep, homeTour, portalTour, progressLabel, readTourChoice, saveTourChoice, tourStorageKey } from "../lib/tour.ts";

const memory = () => {
  const data = new Map();
  return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key) };
};

test("the home tour follows the page from the problem to the demo", () => {
  assert.deepEqual(homeTour.map(step => step.id), ["problem", "sensors", "twin", "field", "saving", "ecosystem", "try"]);
  assert.equal(homeTour.at(-1).target, undefined);
  assert.ok(homeTour.find(step => step.id === "saving").text.includes("projection"));
});

test("the portal tour highlights the switcher, overview and sidebar sections", () => {
  assert.deepEqual(portalTour.map(step => step.id), ["switcher", "overview", "twin", "alerts", "workers", "control", "simulation"]);
  for (const step of portalTour) assert.ok(step.target?.length, `${step.id} has a target`);
});

test("a step whose target is missing is skipped in both directions", () => {
  const steps = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
  const available = step => step.id !== "b" && step.id !== "d";
  assert.equal(findStep(steps, 1, 1, available), 2);
  assert.equal(findStep(steps, 1, -1, available), 0);
  assert.equal(findStep(steps, 3, 1, available), -1);
  assert.equal(findStep(steps, -1, -1, available), -1);
});

test("the choice is remembered per tour under a versioned key", () => {
  const storage = memory();
  assert.equal(tourStorageKey("home"), "liwaflow.tour.home.v1");
  assert.equal(readTourChoice(storage, "home"), null);
  saveTourChoice(storage, "home", "skipped");
  assert.equal(readTourChoice(storage, "home"), "skipped");
  assert.equal(readTourChoice(storage, "portal"), null);
  storage.setItem(tourStorageKey("portal"), "something else");
  assert.equal(readTourChoice(storage, "portal"), null);
});

test("blocked storage never breaks the tour", () => {
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); }, removeItem() {} };
  assert.equal(readTourChoice(blocked, "home"), null);
  assert.doesNotThrow(() => saveTourChoice(blocked, "home", "done"));
  assert.equal(progressLabel(1, 7), "2 of 7");
});
