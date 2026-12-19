"use client";

/** Client for the LiwaFlow API. Tokens live in localStorage on this device only. */

import { farmLabel, mostRecent, parseFarms, pruneFarms, removeFarm, removeToken, renameFarm, toSession, upsertFarm, type FarmEntry } from "./farms";

/** Production builds fall back to the hosted API; `next dev` uses a local server. */
const DEFAULT_API_URL = process.env.NODE_ENV === "production" ? "https://flow-api.13-61-38-98.sslip.io" : "http://localhost:8788";
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || DEFAULT_API_URL).replace(/\/$/, "");

export type Role = "manager" | "worker";
export type Metric = "flow" | "pressure" | "moisture" | "ec";
export type IssueStatus = "Reported" | "Investigating" | "In repair" | "Awaiting verification" | "Verified" | "Needs further repair";
export const issueStatuses: IssueStatus[] = ["Reported", "Investigating", "In repair", "Awaiting verification", "Needs further repair", "Verified"];

export type Workspace = { id: string; kind: "demo" | "live"; name: string; simulation: boolean; expiresAt: number | null; joinCode?: string; farm: { name: string; location: string } };
export type User = { id: string; role: Role; name: string; email: string | null };
export type Session = { token: string; role: Role; user: User; workspace: Workspace; demoTokens?: { manager: string; worker: string } };

export type Reading = { value: number | null; at: number | null; source: string | null; unit: string; baseline: number; freshness: "current" | "stale" | "missing"; series: { ts: number; value: number }[] };
export type Asset = { code: string; kind: string; name: string };
export type Zone = {
  code: string; crop: string; schedule: { minutesPerCycle: number; cyclesPerDay: number }; baselines: Record<Metric, number>;
  readings: Record<Metric, Reading>; alerts: { id: string; title: string; severity: string; rule: string }[];
  openIssues: { id: string; number: number; title: string; status: IssueStatus }[]; verifiedRepairs: number;
  history: { id: string; number: number; title: string; status: IssueStatus; at: number }[]; assets: Asset[];
  devices: { id: string; name: string; lastSeenAt: number | null }[]; simulation: { condition: string; progress: number } | null;
};
export type EvidenceReading = { metric: Metric; label: string; unit: string; observed: number | null; baseline: number; configuredBaseline: number; baselineSource: string; deviationPct: number | null; recent: number[]; lastSampleAt: number | null };
export type Alert = {
  id: string; zone: string; crop: string; asset: Asset | null; rule: string; severity: "high" | "medium" | "low"; status: string; title: string; summary: string;
  evidence: { readings: EvidenceReading[]; explanation?: string; tolerance?: Record<string, number> }; suggestion: string; issueId: string | null;
  openedAt: number; updatedAt: number; resolvedAt: number | null; method: string;
};
export type Measurement = { id: string; phase: "before" | "after"; collectedMl: number; seconds: number; rateLpm: number; pressureBar: number | null; pumpState: string; valveState: string; notes: string | null; photoId: string | null; recordedBy: string; createdAt: number };
export type Issue = {
  id: string; number: number; zone: string; crop: string; asset: Asset | null; alertId: string | null; type: string; typeLabel: string; title: string; description: string;
  severity: string; status: IssueStatus; verificationNote: string | null; photoId: string | null; seeded: boolean; createdAt: number; updatedAt: number; verifiedAt: number | null;
  latestBeforeLpm: number | null; latestAfterLpm: number | null;
};
export type IssueDetail = Issue & {
  history: { status: string; note: string | null; at: number; actor: string | null }[]; measurements: Measurement[];
  tasks: { id: string; number: number; title: string; status: string; assignee: string | null }[]; schedule: { minutesPerCycle: number; cyclesPerDay: number };
  impact: { beforeLpm: number; afterLpm: number; dailyL: number; monthlyL: number; annualL: number; reductionPct: number | null; projection: boolean; seeded: boolean; createdAt: number } | null;
};
export type Task = {
  id: string; number: number; title: string; instructions: string; status: "open" | "in_progress" | "done" | "cancelled"; createdAt: number; updatedAt: number; completedAt: number | null;
  issueId: string | null; zone: string | null; assigneeId: string | null; assignee: string | null; issueStatus: IssueStatus | null; issueNumber: number | null; issueType: string | null;
};
export type Overview = {
  farm: { name: string; location: string }; workspace: { kind: string; simulation: boolean };
  alerts: { open: number; high: number }; issues: { byStatus: Record<IssueStatus, number>; open: number }; tasks: { open: number; inProgress: number; done: number };
  impact: { count: number; dailyL: number; monthlyL: number; annualL: number; annualM3: number };
  water: { todayPlannedM3: number; todayObservedM3: number | null; method: string }; dataQuality: { current: number; stale: number; missing: number };
  activity: { type: string; summary: string; at: number; actor: string | null }[];
};
export type EnvironmentReport = {
  generatedAt: number; farm: { name: string; location: string };
  verifiedInterventions: { issueId: string; issueNumber: number; title: string; zone: string; beforeLpm: number; afterLpm: number; residualLpm: number; schedule: string; dailyL: number; monthlyL: number; annualL: number; annualM3: number; reductionPct: number | null; seeded: boolean; verifiedAt: number }[];
  totals: { count: number; dailyL: number; monthlyL: number; annualL: number; annualM3: number };
  pendingVerification: { id: string; number: number; zone: string; status: string; title: string }[]; openIssues: number;
  dataQuality: { zone: string; channels: Record<Metric, string> }[]; methodology: string[]; simulated: boolean;
};
export type WaterBudget = { method: string; days: { date: string; label: string; plannedM3: number; observedM3: number | null; zonesReporting: number; zones: number; partialDay: boolean }[] };
export type Device = { id: string; name: string; zone: string; tokenHint: string; lastSeenAt: number | null; createdAt: number };
export type VerifyResult =
  | { outcome: "verified"; impact: { beforeDaily: number; afterDaily: number; daily: number; monthly: number; annual: number; reduction: number | null } | null; issue: IssueDetail }
  | { outcome: "provisional"; reasons: string[]; issue: IssueDetail }
  | { outcome: "needs_further_repair"; increaseLpm: number; issue: IssueDetail };

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown; token?: string | null; form?: FormData } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["content-type"] = "application/json";
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? (options.body !== undefined || options.form ? "POST" : "GET"),
      headers,
      body: options.form ?? (options.body !== undefined ? JSON.stringify(options.body) : undefined),
    });
  } catch {
    throw new ApiError(0, "network", "Cannot reach the LiwaFlow server. Check your connection and try again.");
  }
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    if (response.status === 401 && options.token) dropToken(options.token);
    throw new ApiError(response.status, data?.error?.code ?? "error", data?.error?.message ?? `Request failed (${response.status}).`);
  }
  return data as T;
}

export const uploadUrl = (id: string, token: string) => `${API_URL}/api/uploads/${encodeURIComponent(id)}?token=${encodeURIComponent(token)}`;

// ---- Session store (localStorage + subscribers, for useSyncExternalStore) -----------------------

const KEY = "liwaflow.session.v1";
/** Every farm signed in on this device, one saved session per workspace (see lib/farms.ts). */
const FARMS_KEY = "liwaflow.farms.v1";
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());
let farmNotice: string | null = null;

export function subscribeSession(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === KEY || event.key === FARMS_KEY) listener(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}
export const sessionSnapshot = () => window.localStorage.getItem(KEY);
export const farmsSnapshot = () => window.localStorage.getItem(FARMS_KEY);
/** A short message after a saved farm was dropped (expired or signed out elsewhere). */
export const farmNoticeSnapshot = () => farmNotice;
export const parseSession = (raw: string | null): Session | null => {
  if (!raw) return null;
  try { return JSON.parse(raw) as Session; } catch { return null; }
};
const readFarms = () => pruneFarms(parseFarms(farmsSnapshot()), Date.now());
const writeFarms = (list: FarmEntry[]) => window.localStorage.setItem(FARMS_KEY, JSON.stringify(list));

/** Makes a session the active one and remembers its farm in the farm switcher. */
export function saveSession(session: Session) {
  window.localStorage.setItem(KEY, JSON.stringify(session));
  writeFarms(upsertFarm(readFarms(), session, Date.now()));
  emit();
}
export function clearSession() { window.localStorage.removeItem(KEY); emit(); }

/** Adds the active session to the saved farms if it is missing (sessions saved before the switcher existed). */
export function rememberFarm(session: Session) {
  const list = readFarms();
  if (list.some(entry => entry.workspace.id === session.workspace.id)) return;
  writeFarms(upsertFarm(list, session, Date.now()));
  emit();
}

/** Switches the active session to another saved farm. */
export function activateFarm(workspaceId: string) {
  const entry = readFarms().find(item => item.workspace.id === workspaceId);
  if (!entry) return null;
  const session = toSession(entry);
  saveSession(session);
  return session;
}

export function renameSavedFarm(workspaceId: string, label: string) {
  writeFarms(renameFarm(readFarms(), workspaceId, label));
  emit();
}

export function dismissFarmNotice() { farmNotice = null; emit(); }

/** A 401 means the token was revoked or expired: drop its farm and fall back to another saved farm. */
function dropToken(token: string) {
  const all = readFarms();
  const dropped = all.find(entry => entry.token === token);
  const rest = removeToken(all, token);
  writeFarms(rest);
  const active = parseSession(sessionSnapshot());
  if (active?.token === token) {
    const next = mostRecent(rest);
    if (next) {
      window.localStorage.setItem(KEY, JSON.stringify(toSession(next)));
      farmNotice = `${dropped ? farmLabel(dropped) : "That farm"} is no longer available (the session expired or was signed out). Now showing ${farmLabel(next)}.`;
    } else window.localStorage.removeItem(KEY);
  }
  emit();
}

/** Demo sandboxes keep both role tokens so one browser can switch between the portal and the field app. */
export async function switchDemoRole(session: Session, role: Role) {
  if (!session.demoTokens) return null;
  const token = session.demoTokens[role];
  const me = await api<{ user: User; workspace: Workspace }>("/api/me", { token });
  const next: Session = { ...session, token, role, user: me.user, workspace: me.workspace };
  saveSession(next);
  return next;
}

export async function startDemo(role: Role) {
  const result = await api<{ token: string; tokens: { manager: string; worker: string }; user: User; workspace: Workspace }>("/api/auth/demo", { body: { role } });
  const session: Session = { token: result.token, role, user: result.user, workspace: result.workspace, demoTokens: result.tokens };
  saveSession(session);
  return session;
}

export async function signIn(email: string, password: string) {
  const result = await api<{ token: string; user: User; workspace: Workspace }>("/api/auth/login", { body: { email, password } });
  const session: Session = { token: result.token, role: result.user.role, user: result.user, workspace: result.workspace };
  saveSession(session);
  return session;
}

/**
 * Signs out of the current farm only. Other saved farms stay; the most recently used one becomes
 * active. Returns that session, or null when no farm is left.
 */
export async function signOut(session: Session | null) {
  if (session && !session.demoTokens) await api("/api/auth/logout", { method: "POST", token: session.token }).catch(() => undefined);
  const rest = session ? removeFarm(readFarms(), session.workspace.id) : readFarms();
  writeFarms(rest);
  const next = mostRecent(rest);
  if (next) { saveSession(toSession(next)); return toSession(next); }
  clearSession();
  return null;
}

// ---- Copilot streaming (SSE over fetch) ---------------------------------------------------------

export type CopilotEvent = { event: "text"; delta: string } | { event: "tool"; label: string } | { event: "status"; message: string } | { event: "done"; mode: "claude" | "rules"; model: string | null };

export async function streamCopilot(token: string, messages: { role: "user" | "assistant"; content: string }[], onEvent: (event: CopilotEvent) => void, signal?: AbortSignal) {
  const response = await fetch(`${API_URL}/api/copilot/chat`, {
    method: "POST", signal,
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ messages }),
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data?.error?.code ?? "error", data?.error?.message ?? "The Copilot is unavailable.");
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index: number;
    while ((index = buffer.indexOf("\n\n")) >= 0) {
      const chunk = buffer.slice(0, index);
      buffer = buffer.slice(index + 2);
      const event = /^event: (.+)$/m.exec(chunk)?.[1];
      const data = chunk.split("\n").filter(line => line.startsWith("data: ")).map(line => line.slice(6)).join("\n");
      if (event && data) onEvent({ event, ...JSON.parse(data) } as CopilotEvent);
    }
  }
}

// ---- Formatting ---------------------------------------------------------------------------------

export const fmt = (value: number | null | undefined, digits = 1) =>
  value == null || Number.isNaN(value) ? "—" : value.toLocaleString("en-AE", { maximumFractionDigits: digits, minimumFractionDigits: 0 });

export function ago(ts: number | null | undefined, now: number) {
  if (!ts) return "never";
  const seconds = Math.max(0, Math.round((now - ts) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`;
  return `${Math.round(seconds / 86400)} d ago`;
}

export const metricLabels: Record<Metric, string> = { flow: "Flow", pressure: "Pressure", moisture: "Soil moisture", ec: "Soil EC" };
