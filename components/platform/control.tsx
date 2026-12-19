"use client";

import { CalendarClock, CheckCircle2, History, LoaderCircle, Lock, Power, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { api, ApiError, type Session, type Zone } from "../../lib/api";
import {
  controlSnapshot, describe, parseControl, pending, sendCommand, settleStored, subscribeControl, valveOf,
  type Command, type ControlState, type LogEntry,
} from "../../lib/control";
import { ErrorNote, Modal } from "./kit";

export const SIMULATED_CONTROL = "Simulated control. No equipment is connected in this demo.";

/** The simulated pump, valve and schedule state of one workspace, kept in this browser. */
export function useControl(workspaceId: string): ControlState {
  const snapshot = useCallback(() => controlSnapshot(workspaceId), [workspaceId]);
  const raw = useSyncExternalStore(subscribeControl, snapshot, () => null);
  useEffect(() => { settleStored(workspaceId); }, [workspaceId]);
  return useMemo(() => parseControl(raw), [raw]);
}

const isPending = (state: ControlState, match: (command: Command) => boolean) => pending(state).some(entry => match(entry.command));
const time = (at: number) => new Date(at).toLocaleTimeString("en-AE", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

export function ControlView({ session, zones, onScheduleSaved }: { session: Session; zones: Zone[]; onScheduleSaved: () => void }) {
  const workspaceId = session.workspace.id;
  const state = useControl(workspaceId);
  const canControl = session.role === "manager";
  const [confirmStop, setConfirmStop] = useState(false);
  const pumpName = zones.flatMap(zone => zone.assets).find(asset => asset.kind === "pump")?.name ?? "Main irrigation pump";
  const pumpBusy = isPending(state, command => command.kind === "pump");
  const send = (command: Command) => sendCommand(workspaceId, command, session.user.name);
  const closed = zones.filter(zone => valveOf(state, zone.code) === "closed").length;

  return (
    <section>
      <div className="pf-view-head">
        <div>
          <p className="eyebrow">Remote control</p>
          <h1>Pump, valves and schedules</h1>
          <p className="pf-view-text">Open or close each zone&apos;s valve, start or stop the pump and set irrigation schedules. Every command is logged with the time and who sent it.</p>
        </div>
      </div>
      <p className="pf-warn pf-control-warn"><TriangleAlert size={18} aria-hidden="true" /><span><strong>{SIMULATED_CONTROL}</strong> Pump and valve commands are confirmed by a simulator in this browser and do not change the simulated telemetry. Schedules are saved to the farm record.</span></p>
      {!canControl && <p className="pf-banner"><Lock size={16} aria-hidden="true" /> Only the farm manager can send commands. You can see the current state.</p>}

      <div className="pf-grid-2">
        <div className="pf-card pf-pump">
          <div className="pf-card-head"><h2><Power size={18} /> {pumpName}</h2><span className="pf-badge pf-badge-sim">Simulated</span></div>
          <p className={`pf-pump-state pf-pump-${state.pump}`}><span aria-hidden="true" />{state.pump === "running" ? "Running" : "Stopped"}</p>
          <p className="fine">{state.pump === "running" ? `Feeding ${zones.length - closed} of ${zones.length} zones${closed ? ` (${closed} valve${closed === 1 ? "" : "s"} closed)` : ""}.` : "No zone receives water while the pump is stopped."}</p>
          {canControl && (
            <button type="button" className={state.pump === "running" ? "pf-ghost pf-big pf-danger" : "pf-button pf-big"} disabled={pumpBusy}
              onClick={() => (state.pump === "running" ? setConfirmStop(true) : send({ kind: "pump", value: "running" }))}>
              {pumpBusy ? <><LoaderCircle size={17} className="pf-spin" /> Sending…</> : state.pump === "running" ? "Stop the pump" : "Start the pump"}
            </button>
          )}
          <CommandStatus entry={state.log.find(entry => entry.command.kind === "pump")} />
        </div>
        <div className="pf-card">
          <h2><History size={18} /> Command log</h2>
          {state.log.length ? (
            <ol className="pf-log">
              {state.log.slice(0, 12).map(entry => (
                <li key={entry.id}>
                  <span className="pf-log-time">{time(entry.at)}</span>
                  <span>{describe(entry.command)}<span className="fine"> · {entry.user}</span></span>
                  <LogStatus entry={entry} />
                </li>
              ))}
            </ol>
          ) : <p className="fine">No commands yet. Commands you send appear here.</p>}
        </div>
      </div>

      <div className="pf-card pf-valves">
        <h2><CalendarClock size={18} /> Zone valves and irrigation schedules</h2>
        <p className="fine">Minutes and cycles are saved to the farm record and used for projected water figures. The start time is kept in this browser only.</p>
        <ul className="pf-valve-list">
          {zones.map(zone => <ValveRow key={zone.code} zone={zone} state={state} canControl={canControl} send={send} token={session.token} onSaved={onScheduleSaved} />)}
        </ul>
      </div>

      <Modal open={confirmStop} onClose={() => setConfirmStop(false)} title="Stop the pump?">
        <div className="pf-stack">
          <p>Stopping <strong>{pumpName}</strong> cuts water to every zone until it is started again. Running irrigation cycles stop.</p>
          <p className="fine">{SIMULATED_CONTROL}</p>
          <div className="pf-row">
            <button type="button" className="pf-button pf-danger-solid" onClick={() => { setConfirmStop(false); send({ kind: "pump", value: "stopped" }); }}>Stop the pump</button>
            <button type="button" className="pf-ghost" onClick={() => setConfirmStop(false)}>Keep it running</button>
          </div>
        </div>
      </Modal>
    </section>
  );
}

function LogStatus({ entry }: { entry: LogEntry }) {
  if (entry.status === "sending") return <span className="pf-log-status pf-log-sending"><LoaderCircle size={13} className="pf-spin" /> Sending…</span>;
  if (entry.status === "saved") return <span className="pf-log-status pf-log-done"><CheckCircle2 size={13} /> Saved</span>;
  return <span className="pf-log-status pf-log-done"><CheckCircle2 size={13} /> Confirmed (simulated)</span>;
}

function CommandStatus({ entry }: { entry: LogEntry | undefined }) {
  if (!entry) return null;
  return <p className="pf-command-status" role="status">{describe(entry.command)}: {entry.status === "sending" ? "Sending…" : entry.status === "saved" ? "Saved" : "Confirmed (simulated)"}</p>;
}

function ValveRow({ zone, state, canControl, send, token, onSaved }: {
  zone: Zone; state: ControlState; canControl: boolean; send: (command: Command) => void; token: string; onSaved: () => void;
}) {
  const valve = valveOf(state, zone.code);
  const busy = isPending(state, command => command.kind === "valve" && command.zone === zone.code);
  const last = state.log.find(entry => entry.command.kind === "valve" && entry.command.zone === zone.code);
  const [start, setStart] = useState(state.startTimes[zone.code] ?? "06:00");
  const [minutes, setMinutes] = useState(String(zone.schedule.minutesPerCycle));
  const [cycles, setCycles] = useState(String(zone.schedule.cyclesPerDay));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState(false);
  const changed = start !== (state.startTimes[zone.code] ?? "06:00") || Number(minutes) !== zone.schedule.minutesPerCycle || Number(cycles) !== zone.schedule.cyclesPerDay;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setSavedAt(false);
    try {
      await api(`/api/zones/${zone.code}`, { method: "PATCH", token, body: { minutesPerCycle: Number(minutes), cyclesPerDay: Number(cycles) } });
      send({ kind: "schedule", zone: zone.code, start, minutes: Number(minutes), cycles: Number(cycles) });
      setSavedAt(true);
      onSaved();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save the schedule.");
    } finally { setSaving(false); }
  }

  return (
    <li className="pf-valve">
      <div className="pf-valve-zone">
        <strong>Zone {zone.code}</strong><span className="fine">{zone.crop}</span>
      </div>
      <div className="pf-valve-state">
        <span className={`pf-valve-pill pf-valve-${valve}`}>{valve === "open" ? "Valve open" : "Valve closed"}</span>
        {canControl && (
          <button type="button" className="pf-ghost" disabled={busy} onClick={() => send({ kind: "valve", zone: zone.code, value: valve === "open" ? "closed" : "open" })}
            aria-label={`${valve === "open" ? "Close" : "Open"} the valve of Zone ${zone.code}`}>
            {busy ? <><LoaderCircle size={15} className="pf-spin" /> Sending…</> : valve === "open" ? "Close valve" : "Open valve"}
          </button>
        )}
        {last && !busy && <span className="fine pf-valve-ok"><CheckCircle2 size={13} /> Confirmed (simulated)</span>}
      </div>
      <form className="pf-schedule" onSubmit={save} aria-label={`Schedule for Zone ${zone.code}`}>
        <label className="pf-field-label">Start<input type="time" value={start} required disabled={!canControl} onChange={event => setStart(event.target.value)} /></label>
        <label className="pf-field-label">Minutes<input type="number" min={1} max={1440} step={1} value={minutes} required disabled={!canControl} onChange={event => setMinutes(event.target.value)} /></label>
        <label className="pf-field-label">Cycles/day<input type="number" min={0} max={48} step={1} value={cycles} required disabled={!canControl} onChange={event => setCycles(event.target.value)} /></label>
        {canControl && <button className="pf-button" disabled={saving || !changed}>{saving ? "Saving…" : "Save"}</button>}
        {savedAt && !changed && <span className="fine pf-valve-ok" role="status"><CheckCircle2 size={13} /> Saved</span>}
        <ErrorNote message={error} />
      </form>
    </li>
  );
}

/** Read-only summary for the field app: workers see the equipment state but cannot change it. */
export function EquipmentStatus({ session, zones }: { session: Session; zones: Zone[] }) {
  const state = useControl(session.workspace.id);
  const closed = zones.filter(zone => valveOf(state, zone.code) === "closed").map(zone => zone.code);
  return (
    <div className="pf-card pf-equipment">
      <h2 className="pf-field-subtitle"><Power size={17} /> Equipment</h2>
      <p>Pump: <strong className={state.pump === "running" ? "pf-good" : "pf-bad"}>{state.pump === "running" ? "Running" : "Stopped"}</strong> · Valves: <strong>{closed.length ? `closed in Zone ${closed.join(", ")}` : "all open"}</strong></p>
      <p className="fine"><Lock size={12} aria-hidden="true" /> Only the farm manager can change equipment. {SIMULATED_CONTROL}</p>
    </div>
  );
}
