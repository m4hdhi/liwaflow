import { beforeEach, describe, expect, it } from "vitest";
import type { Ctx } from "../src/domain/context.js";
import { runDetection } from "../src/domain/engine.js";
import { addMeasurement, createIssueFromAlert, getIssue, reportIssue, transitionIssue, verifyIssue } from "../src/domain/issues.js";
import { environmentReport } from "../src/domain/reports.js";
import { createDemoWorkspace } from "../src/domain/workspace.js";
import { testCtx, userById, workspaceById } from "./helpers.js";

let ctx: Ctx;
let wsId: string, managerId: string, workerId: string;
const conditions = { pressureBar: 1.8, pumpState: "running" as const, valveState: "open" as const };

beforeEach(() => {
  ctx = testCtx();
  const created = createDemoWorkspace(ctx);
  wsId = created.workspace.id; managerId = created.managerId; workerId = created.workerId;
});

const leakAlert = () => ctx.db.prepare("SELECT id FROM alerts WHERE workspace_id = ? AND rule = 'possible_leak' AND status = 'open'").pluck().get(wsId) as string;
const ledgerCount = () => ctx.db.prepare("SELECT COUNT(*) FROM impact_ledger WHERE workspace_id = ?").pluck().get(wsId) as number;

describe("demo workspace seed", () => {
  it("seeds 8 zones, open alerts and one verified example repair", () => {
    expect(ctx.db.prepare("SELECT COUNT(*) FROM zones WHERE workspace_id = ?").pluck().get(wsId)).toBe(8);
    const rules = ctx.db.prepare("SELECT rule FROM alerts WHERE workspace_id = ?").pluck().all(wsId);
    expect(rules).toEqual(expect.arrayContaining(["possible_leak", "low_moisture", "sensor_fault"]));
    expect(ledgerCount()).toBe(1);
  });

  it("does not duplicate alerts when detection runs again", () => {
    const before = ctx.db.prepare("SELECT COUNT(*) FROM alerts WHERE workspace_id = ?").pluck().get(wsId);
    runDetection(ctx, workspaceById(ctx, wsId), Date.now());
    runDetection(ctx, workspaceById(ctx, wsId), Date.now());
    expect(ctx.db.prepare("SELECT COUNT(*) FROM alerts WHERE workspace_id = ?").pluck().get(wsId)).toBe(before);
  });
});

describe("issue lifecycle", () => {
  it("runs alert → issue → measurements → verified, and counts the impact once", () => {
    const manager = userById(ctx, managerId), worker = userById(ctx, workerId);
    const issueId = createIssueFromAlert(ctx, manager, leakAlert(), {});
    expect(getIssue(ctx, wsId, issueId).status).toBe("Reported");
    expect(() => createIssueFromAlert(ctx, manager, leakAlert() ?? "x", {})).toThrow();

    addMeasurement(ctx, worker, issueId, { phase: "before", collectedMl: 600, seconds: 30, ...conditions });
    expect(getIssue(ctx, wsId, issueId).status).toBe("Investigating");
    expect(() => addMeasurement(ctx, worker, issueId, { phase: "after", collectedMl: 50, seconds: 30, ...conditions })).toThrow();

    transitionIssue(ctx, worker, issueId, "In repair");
    transitionIssue(ctx, worker, issueId, "Awaiting verification", "Replaced joint");
    addMeasurement(ctx, worker, issueId, { phase: "after", collectedMl: 50, seconds: 30, ...conditions });
    const outcome = verifyIssue(ctx, worker, issueId);
    expect(outcome.outcome).toBe("verified");
    expect(outcome.issue.status).toBe("Verified");
    expect(outcome.issue.verificationNote).toContain("Residual leakage 0.10 L/min remains.");
    expect(ledgerCount()).toBe(2);
    expect(() => verifyIssue(ctx, worker, issueId)).toThrow();
    expect(ledgerCount()).toBe(2);

    const report = environmentReport(ctx, workspaceById(ctx, wsId));
    expect(report.totals.count).toBe(2);
    expect(report.totals.dailyL).toBeCloseTo(66 + 132, 5); // seeded example + this repair (60 min × 2 cycles)
  });

  it("reports remaining leakage only when the follow-up measured some", () => {
    const manager = userById(ctx, managerId), worker = userById(ctx, workerId);
    const issueId = createIssueFromAlert(ctx, manager, leakAlert(), {});
    addMeasurement(ctx, worker, issueId, { phase: "before", collectedMl: 600, seconds: 30, ...conditions });
    transitionIssue(ctx, worker, issueId, "In repair");
    transitionIssue(ctx, worker, issueId, "Awaiting verification", "Replaced joint");
    addMeasurement(ctx, worker, issueId, { phase: "after", collectedMl: 0, seconds: 30, ...conditions });
    const note = verifyIssue(ctx, worker, issueId).issue.verificationNote;
    expect(note).toContain("No leak was measured after the repair.");
    expect(note).not.toContain("Residual");
  });

  it("requires a before measurement before a leak repair can await verification", () => {
    const issueId = createIssueFromAlert(ctx, userById(ctx, managerId), leakAlert(), {});
    transitionIssue(ctx, userById(ctx, workerId), issueId, "In repair");
    expect(() => transitionIssue(ctx, userById(ctx, workerId), issueId, "Awaiting verification")).toThrow(/before/i);
  });

  it("keeps incomparable measurements provisional and adds no impact", () => {
    const worker = userById(ctx, workerId);
    const issueId = createIssueFromAlert(ctx, userById(ctx, managerId), leakAlert(), {});
    addMeasurement(ctx, worker, issueId, { phase: "before", collectedMl: 600, seconds: 30, ...conditions });
    transitionIssue(ctx, worker, issueId, "In repair");
    transitionIssue(ctx, worker, issueId, "Awaiting verification");
    addMeasurement(ctx, worker, issueId, { phase: "after", collectedMl: 50, seconds: 30, pressureBar: 2.6, pumpState: "running", valveState: "open" });
    const outcome = verifyIssue(ctx, worker, issueId);
    expect(outcome.outcome).toBe("provisional");
    expect(outcome.issue.status).toBe("Awaiting verification");
    expect(ledgerCount()).toBe(1);
  });

  it("marks a worse after-rate as increased loss needing further repair", () => {
    const worker = userById(ctx, workerId);
    const issueId = createIssueFromAlert(ctx, userById(ctx, managerId), leakAlert(), {});
    addMeasurement(ctx, worker, issueId, { phase: "before", collectedMl: 300, seconds: 30, ...conditions });
    transitionIssue(ctx, worker, issueId, "In repair");
    transitionIssue(ctx, worker, issueId, "Awaiting verification");
    addMeasurement(ctx, worker, issueId, { phase: "after", collectedMl: 450, seconds: 30, ...conditions });
    const outcome = verifyIssue(ctx, worker, issueId);
    expect(outcome.outcome).toBe("needs_further_repair");
    expect(outcome.issue.status).toBe("Needs further repair");
    expect(ledgerCount()).toBe(1);
  });

  it("verifies non-leak issues with a note and no savings", () => {
    const worker = userById(ctx, workerId);
    const issueId = reportIssue(ctx, worker, { zoneCode: "E", type: "low_moisture", description: "Dry patch near row 4" });
    transitionIssue(ctx, worker, issueId, "In repair");
    transitionIssue(ctx, worker, issueId, "Awaiting verification");
    expect(() => verifyIssue(ctx, worker, issueId, "")).toThrow();
    expect(verifyIssue(ctx, worker, issueId, "Emitters cleaned; wetting pattern restored").outcome).toBe("verified");
    expect(ledgerCount()).toBe(1);
  });

  it("rejects skipping lifecycle steps", () => {
    const issueId = createIssueFromAlert(ctx, userById(ctx, managerId), leakAlert(), {});
    expect(() => transitionIssue(ctx, userById(ctx, workerId), issueId, "Verified")).toThrow();
  });
});
