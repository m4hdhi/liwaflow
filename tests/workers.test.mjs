import assert from "node:assert/strict";
import test from "node:test";
import { initials, teamSummary, workerStates } from "../lib/workers.ts";
import { plotStatus, zoneGrid } from "../lib/farm-layout.ts";

const task = (id, assigneeId, status, extra = {}) => ({ id, number: 1, title: id, instructions: "", status, createdAt: 0, updatedAt: 10, completedAt: null, issueId: null, zone: null, assigneeId, assignee: null, issueStatus: null, issueNumber: null, issueType: null, ...extra });
const team = [{ id: "m", role: "manager", name: "Farm manager (demo)" }, { id: "w", role: "worker", name: "Field worker (demo)" }];

test("a worker with an active task is working in that task's zone", () => {
  const tasks = [task("old", "w", "done", { zone: "D", updatedAt: 5, completedAt: 5 }), task("open", "w", "open", { zone: "B", updatedAt: 30 }), task("now", "w", "in_progress", { issueId: "i1", updatedAt: 20 })];
  const [manager, worker] = workerStates(team, tasks, [{ id: "i1", zone: "C" }], [{ at: 99, actor: "Field worker (demo)" }]);
  assert.equal(manager.working, false);
  assert.equal(manager.lastActivity, null);
  assert.equal(worker.working, true);
  assert.equal(worker.task.id, "now");
  assert.equal(worker.zone, "C");
  assert.equal(worker.openTasks, 2);
  assert.equal(worker.lastActivity, 99);
});

test("farm-wide tasks have no location and finished work means off shift", () => {
  assert.equal(workerStates(team, [task("t", "w", "open")], [], [])[1].zone, null);
  assert.equal(workerStates(team, [task("t", "w", "done")], [], [])[1].working, false);
});

test("the summary counts people on shift, open tasks and tasks done today", () => {
  const tasks = [task("a", "w", "in_progress"), task("b", null, "open"), task("c", "w", "done", { completedAt: 500 }), task("d", "w", "done", { completedAt: 50 })];
  assert.deepEqual(teamSummary(workerStates(team, tasks, [], []), tasks, 100), { onShift: 1, openTasks: 2, doneToday: 1 });
});

test("initials ignore the demo marker", () => {
  assert.equal(initials("Field worker (demo)"), "FW");
  assert.equal(initials("Aisha"), "A");
});

const reading = freshness => ({ freshness });
const zone = (alerts, openIssues, freshness = "current") => ({ alerts, openIssues, readings: { flow: reading("current"), pressure: reading(freshness), moisture: reading("current"), ec: reading("current") } });

test("plot status shows the worst condition first", () => {
  assert.equal(plotStatus(zone([{}], [{}], "stale")), "alert");
  assert.equal(plotStatus(zone([], [{}], "missing")), "issue");
  assert.equal(plotStatus(zone([], [], "missing")), "stale");
  assert.equal(plotStatus(zone([], [])), "normal");
});

test("zones are laid out four across, six for large farms", () => {
  assert.deepEqual(zoneGrid(3), { cols: 3, rows: 1 });
  assert.deepEqual(zoneGrid(8), { cols: 4, rows: 2 });
  assert.deepEqual(zoneGrid(26), { cols: 6, rows: 5 });
});
