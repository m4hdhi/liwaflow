/** Shared by the 3D twin and the small workers map: where each zone sits, and how it is doing. */
import type { Zone } from "./api";

export type PlotStatus = "normal" | "alert" | "issue" | "stale";

export const plotStatusLabel: Record<PlotStatus, string> = {
  normal: "Normal", alert: "Alert", issue: "Open issue", stale: "Stale data",
};

/** Columns and rows for the zone plots: 4 across for most farms, 6 for very large ones. */
export function zoneGrid(count: number) {
  const cols = Math.max(1, count <= 4 ? count : count <= 12 ? 4 : 6);
  return { cols, rows: Math.max(1, Math.ceil(count / cols)) };
}

/** Worst first: an active alert, then an open issue, then stale or missing data. */
export function plotStatus(zone: Pick<Zone, "alerts" | "openIssues" | "readings">): PlotStatus {
  if (zone.alerts.length) return "alert";
  if (zone.openIssues.length) return "issue";
  if (Object.values(zone.readings).some(reading => reading.freshness !== "current")) return "stale";
  return "normal";
}
