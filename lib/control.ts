/**
 * Simulated remote control. No equipment is connected: pump and valve commands are kept per
 * workspace on this device, take about a second to "confirm", and never change the telemetry.
 * The reducers are pure; the store at the bottom wraps localStorage for React.
 */

export type PumpState = "running" | "stopped";
export type ValveState = "open" | "closed";
export type Command =
  | { kind: "pump"; value: PumpState }
  | { kind: "valve"; zone: string; value: ValveState }
  | { kind: "schedule"; zone: string; start: string; minutes: number; cycles: number };
export type LogEntry = { id: string; at: number; user: string; command: Command; status: "sending" | "confirmed" | "saved" };
export type ControlState = { pump: PumpState; valves: Record<string, ValveState>; startTimes: Record<string, string>; log: LogEntry[] };

export const CONFIRM_MS = 1000;
const LOG_LIMIT = 40;

export const emptyControl = (): ControlState => ({ pump: "running", valves: {}, startTimes: {}, log: [] });
export const valveOf = (state: ControlState, zone: string): ValveState => state.valves[zone] ?? "open";
export const pending = (state: ControlState) => state.log.filter(entry => entry.status === "sending");

export function describe(command: Command) {
  switch (command.kind) {
    case "pump": return command.value === "running" ? "Start the main pump" : "Stop the main pump";
    case "valve": return `${command.value === "open" ? "Open" : "Close"} the valve of Zone ${command.zone}`;
    case "schedule": return `Schedule Zone ${command.zone}: ${command.start || "no start time"}, ${command.minutes} min × ${command.cycles} a day`;
  }
}

/** Queues a pump or valve command as "sending". Schedules are saved through the API, so they log as "saved". */
export function queue(state: ControlState, command: Command, user: string, now: number, id: string): ControlState {
  const status: LogEntry["status"] = command.kind === "schedule" ? "saved" : "sending";
  const startTimes = command.kind === "schedule" ? { ...state.startTimes, [command.zone]: command.start } : state.startTimes;
  return { ...state, startTimes, log: [{ id, at: now, user, command, status }, ...state.log].slice(0, LOG_LIMIT) };
}

/** Confirms every command that has been sending for at least CONFIRM_MS, and applies it. */
export function settle(state: ControlState, now: number): ControlState {
  let changed = false;
  let { pump, valves } = state;
  const log = [...state.log].reverse().map(entry => {
    if (entry.status !== "sending" || now - entry.at < CONFIRM_MS) return entry;
    changed = true;
    if (entry.command.kind === "pump") pump = entry.command.value;
    if (entry.command.kind === "valve") valves = { ...valves, [entry.command.zone]: entry.command.value };
    return { ...entry, status: "confirmed" as const };
  }).reverse();
  return changed ? { ...state, pump, valves, log } : state;
}

export function parseControl(raw: string | null): ControlState {
  if (!raw) return emptyControl();
  try {
    const value = JSON.parse(raw) as Partial<ControlState>;
    return {
      pump: value.pump === "stopped" ? "stopped" : "running",
      valves: value.valves && typeof value.valves === "object" ? value.valves : {},
      startTimes: value.startTimes && typeof value.startTimes === "object" ? value.startTimes : {},
      log: Array.isArray(value.log) ? value.log : [],
    };
  } catch {
    return emptyControl();
  }
}

// ---- Store (browser only) -----------------------------------------------------------------------

const key = (workspaceId: string) => `liwaflow.control.v1.${workspaceId}`;
const listeners = new Set<() => void>();

export function subscribeControl(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key?.startsWith("liwaflow.control.v1.")) listener(); };
  window.addEventListener("storage", onStorage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", onStorage); };
}
export const controlSnapshot = (workspaceId: string) => window.localStorage.getItem(key(workspaceId));

function update(workspaceId: string, change: (state: ControlState) => ControlState) {
  const before = parseControl(controlSnapshot(workspaceId));
  const after = change(before);
  if (after === before) return;
  window.localStorage.setItem(key(workspaceId), JSON.stringify(after));
  listeners.forEach(listener => listener());
}

/** Confirms commands left "sending", for example after a reload during the one-second wait. */
export const settleStored = (workspaceId: string) => update(workspaceId, state => settle(state, Date.now()));

export function sendCommand(workspaceId: string, command: Command, user: string) {
  const id = `cmd_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  update(workspaceId, state => queue(state, command, user, Date.now(), id));
  if (command.kind !== "schedule") setTimeout(() => settleStored(workspaceId), CONFIRM_MS + 50);
}
