/**
 * Saved farms for the farm switcher. The API ties each session to one workspace, so the list of
 * farms (one saved session per workspace) lives on this device only. Pure functions, no storage.
 */
import type { Session } from "./api";

export type FarmEntry = Session & {
  /** Name chosen on this device. Empty means the default name. */
  label?: string;
  /** Order number for demo farms, so their default names ("Demo farm 2") never shift. */
  number?: number;
  addedAt: number;
  usedAt: number;
};

export const MAX_LABEL = 40;

export function toSession(entry: FarmEntry): Session {
  const session: Session = { token: entry.token, role: entry.role, user: entry.user, workspace: entry.workspace };
  if (entry.demoTokens) session.demoTokens = entry.demoTokens;
  return session;
}

export function farmLabel(entry: Pick<FarmEntry, "label" | "number" | "workspace">) {
  const custom = entry.label?.trim();
  if (custom) return custom;
  return entry.workspace.kind === "demo" ? `Demo farm ${entry.number ?? 1}` : entry.workspace.farm.name;
}

/** Adds a session to the list, or refreshes the saved session of the same farm. */
export function upsertFarm(list: FarmEntry[], session: Session, now: number): FarmEntry[] {
  const existing = list.find(entry => entry.workspace.id === session.workspace.id);
  if (existing) return list.map(entry => (entry === existing ? { ...existing, ...toSession({ ...existing, ...session }), usedAt: now } : entry));
  const number = session.workspace.kind === "demo"
    ? Math.max(0, ...list.filter(entry => entry.workspace.kind === "demo").map(entry => entry.number ?? 1)) + 1
    : undefined;
  return [...list, { ...toSession({ ...session, addedAt: now, usedAt: now }), number, addedAt: now, usedAt: now }];
}

/** Demo sandboxes expire after 7 days; their saved sessions go with them. */
export const pruneFarms = (list: FarmEntry[], now: number) =>
  list.filter(entry => !entry.workspace.expiresAt || entry.workspace.expiresAt > now);

export const removeFarm = (list: FarmEntry[], workspaceId: string) => list.filter(entry => entry.workspace.id !== workspaceId);

/** A revoked or expired token (401) removes every farm saved with it. */
export const removeToken = (list: FarmEntry[], token: string) => list.filter(entry => entry.token !== token);

export function renameFarm(list: FarmEntry[], workspaceId: string, label: string): FarmEntry[] {
  const clean = label.replace(/\s+/g, " ").trim().slice(0, MAX_LABEL);
  return list.map(entry => (entry.workspace.id === workspaceId ? { ...entry, label: clean || undefined } : entry));
}

/** The farm to open next, for example after signing out of the current one. */
export const mostRecent = (list: FarmEntry[]) => [...list].sort((a, b) => b.usedAt - a.usedAt)[0] ?? null;

export function parseFarms(raw: string | null): FarmEntry[] {
  if (!raw) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value)) return [];
    return value.filter((entry): entry is FarmEntry =>
      !!entry && typeof entry === "object" && typeof entry.token === "string" && !!entry.workspace && typeof entry.workspace.id === "string" && !!entry.user);
  } catch {
    return [];
  }
}
