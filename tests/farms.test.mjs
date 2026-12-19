import assert from "node:assert/strict";
import test from "node:test";
import { farmLabel, mostRecent, parseFarms, pruneFarms, removeFarm, removeToken, renameFarm, toSession, upsertFarm } from "../lib/farms.ts";

const workspace = (id, kind = "demo", expiresAt = null) => ({ id, kind, name: "Liwa demo plantation", simulation: kind === "demo", expiresAt, farm: { name: kind === "demo" ? "Liwa demo plantation (fictional)" : "Al Nakheel farm", location: "Liwa" } });
const session = (id, token, kind, expiresAt) => ({ token, role: "manager", user: { id: `u-${id}`, role: "manager", name: "Manager", email: null }, workspace: workspace(id, kind, expiresAt) });

test("demo farms get numbered default names that never shift", () => {
  let list = upsertFarm([], session("w1", "t1"), 1);
  list = upsertFarm(list, session("w2", "t2"), 2);
  list = upsertFarm(list, session("live", "t3", "live"), 3);
  assert.deepEqual(list.map(farmLabel), ["Demo farm 1", "Demo farm 2", "Al Nakheel farm"]);
  list = removeFarm(list, "w1");
  list = upsertFarm(list, session("w4", "t4"), 4);
  assert.deepEqual(list.map(farmLabel), ["Demo farm 2", "Al Nakheel farm", "Demo farm 3"]);
});

test("saving the same farm again updates its session and keeps its name", () => {
  let list = renameFarm(upsertFarm([], session("w1", "t1"), 1), "w1", "  North   block ");
  list = upsertFarm(list, { ...session("w1", "worker-token"), role: "worker" }, 5);
  assert.equal(list.length, 1);
  assert.equal(list[0].token, "worker-token");
  assert.equal(list[0].role, "worker");
  assert.equal(farmLabel(list[0]), "North block");
  assert.equal(list[0].usedAt, 5);
  assert.equal(farmLabel(renameFarm(list, "w1", "   ")[0]), "Demo farm 1");
});

test("expired sandboxes and revoked tokens are dropped", () => {
  const list = [session("old", "a", "demo", 100), session("new", "b", "demo", 900)].reduce((all, item, index) => upsertFarm(all, item, index), []);
  assert.deepEqual(pruneFarms(list, 500).map(entry => entry.workspace.id), ["new"]);
  assert.deepEqual(removeToken(list, "b").map(entry => entry.workspace.id), ["old"]);
});

test("the most recently used farm opens next, and the active session carries no local fields", () => {
  const list = [upsertFarm([], session("w1", "t1"), 10)[0], { ...upsertFarm([], session("w2", "t2"), 20)[0], number: 2 }];
  assert.equal(mostRecent(list).workspace.id, "w2");
  assert.equal(mostRecent([]), null);
  assert.deepEqual(Object.keys(toSession(list[0])).sort(), ["role", "token", "user", "workspace"]);
});

test("unreadable storage gives an empty list", () => {
  assert.deepEqual(parseFarms("{broken"), []);
  assert.deepEqual(parseFarms(JSON.stringify([{ token: 1 }])), []);
});
