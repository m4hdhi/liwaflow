"use client";

import { Box, ClipboardList, Clock, MapPin, UserRound, Users } from "lucide-react";
import { useState } from "react";
import { ago, api, ApiError, type Zone } from "../../lib/api";
import { plotStatus, plotStatusLabel, zoneGrid } from "../../lib/farm-layout";
import { initials, type TeamMember, type WorkerState } from "../../lib/workers";
import { ErrorNote } from "./kit";

export const SIMULATED_LOCATION = "Simulated location: based on the assigned task. No GPS tracking in this demo.";

type Props = {
  token: string;
  me: string;
  states: WorkerState[] | null;
  summary: { onShift: number; openTasks: number; doneToday: number };
  zones: Zone[];
  now: number;
  error: string | null;
  showOnTwin: (zone: string) => void;
  openIssue: (id: string) => void;
  onAssigned: () => void;
};

export function WorkersView({ token, me, states, summary, zones, now, error, showOnTwin, openIssue, onAssigned }: Props) {
  const workers = states?.filter(state => state.member.role === "worker") ?? [];
  return (
    <section>
      <div className="pf-view-head">
        <div>
          <p className="eyebrow">Team</p>
          <h1>Workers</h1>
          <p className="pf-view-text">Who is on shift, what they are working on and where. A worker with an open or in-progress task is working now; everyone else is off shift.</p>
        </div>
      </div>
      <ErrorNote message={error} />
      <div className="pf-kpis pf-kpis-3">
        <div className="pf-kpi"><Users size={18} /><span className="pf-kpi-label">On shift now</span><strong>{summary.onShift}</strong><span className="fine">of {states?.length ?? 0} team members</span></div>
        <div className="pf-kpi"><ClipboardList size={18} /><span className="pf-kpi-label">Open tasks</span><strong>{summary.openTasks}</strong><span className="fine">open or in progress</span></div>
        <div className="pf-kpi"><Clock size={18} /><span className="pf-kpi-label">Tasks done today</span><strong>{summary.doneToday}</strong><span className="fine">since midnight, this device&apos;s time</span></div>
      </div>
      <div className="pf-grid-2 pf-grid-wide-left">
        <div className="pf-card">
          <h2>Team</h2>
          {!states ? <div className="pf-skeleton" aria-busy="true" aria-label="Loading" /> : (
            <ul className="pf-people">
              {states.map(state => <Person key={state.member.id} state={state} me={me === state.member.id} now={now} showOnTwin={showOnTwin} openIssue={openIssue} />)}
            </ul>
          )}
        </div>
        <div className="pf-card">
          <h2><MapPin size={18} /> Where people are working</h2>
          <WorkerMap zones={zones} states={states ?? []} />
          <p className="pf-sim-note">{SIMULATED_LOCATION}</p>
          <p className="fine">Workers who are off shift, or on a farm-wide task, are not shown on the map.</p>
        </div>
      </div>
      {!!workers.length && <AssignTask token={token} workers={workers.map(state => state.member)} zones={zones} onAssigned={onAssigned} />}
    </section>
  );
}

function Person({ state, me, now, showOnTwin, openIssue }: { state: WorkerState; me: boolean; now: number; showOnTwin: (zone: string) => void; openIssue: (id: string) => void }) {
  const { member, task, zone, working } = state;
  return (
    <li className="pf-person">
      <span className={working ? "pf-avatar pf-avatar-on" : "pf-avatar"} aria-hidden="true">{initials(member.name)}</span>
      <div className="pf-person-body">
        <p className="pf-person-name"><strong>{member.name}</strong>{me && <span className="pf-tag">You</span>}<span className="pf-tag">{member.role === "manager" ? "Manager" : "Field worker"}</span></p>
        <p className={working ? "pf-shift pf-shift-on" : "pf-shift"}><span aria-hidden="true" />{working ? "Working now" : "Off shift"}</p>
        {task ? (
          <p className="pf-person-task">
            {task.issueId ? <button type="button" className="pf-link" onClick={() => openIssue(task.issueId!)}>#{task.number} {task.title}</button> : <span>#{task.number} {task.title}</span>}
            <span className="fine"> · {task.status.replace("_", " ")} · {zone ? `Zone ${zone}` : "Farm-wide"}{state.openTasks > 1 ? ` · ${state.openTasks - 1} more open` : ""}</span>
          </p>
        ) : <p className="fine">No open task.</p>}
        <p className="fine">Last activity {ago(state.lastActivity, now)}</p>
      </div>
      {zone && <button type="button" className="pf-ghost pf-person-action" onClick={() => showOnTwin(zone)}><Box size={15} /> Show on 3D twin</button>}
    </li>
  );
}

const statusFill = { normal: "#e4f5ea", issue: "#fdf3da", alert: "#fde3de", stale: "#eef0ed" } as const;
const statusStroke = { normal: "#8fcfab", issue: "#e7c06a", alert: "#e79a8c", stale: "#bcc4c0" } as const;

/** A small plan of the zones with each working worker in the zone of their active task. */
export function WorkerMap({ zones, states }: { zones: Zone[]; states: WorkerState[] }) {
  const { cols, rows } = zoneGrid(zones.length || 1);
  const cell = { w: 100, h: 74 };
  const placed = states.filter(state => state.working && state.zone && zones.some(zone => zone.code === state.zone));
  const label = placed.length
    ? `Farm plan. ${placed.map(state => `${state.member.name} in Zone ${state.zone}`).join(". ")}. ${SIMULATED_LOCATION}`
    : `Farm plan with ${zones.length} zones. Nobody is on shift in a zone right now.`;
  return (
    <svg className="pf-worker-map" viewBox={`-4 -4 ${cols * cell.w + 8} ${rows * cell.h + 8}`} role="img" aria-label={label}>
      {zones.map((zone, index) => {
        const x = (index % cols) * cell.w;
        const y = Math.floor(index / cols) * cell.h;
        const status = plotStatus(zone);
        const here = placed.filter(state => state.zone === zone.code);
        return (
          <g key={zone.code}>
            <rect x={x + 3} y={y + 3} width={cell.w - 6} height={cell.h - 6} rx="8" fill={statusFill[status]} stroke={statusStroke[status]} strokeWidth="1.5" />
            <text x={x + 11} y={y + 21} className="pf-map-code">{zone.code}</text>
            <text x={x + 11} y={y + cell.h - 11} className="pf-map-crop">{plotStatus(zone) === "normal" ? zone.crop : plotStatusLabel[status]}</text>
            {here.map((state, slot) => (
              <g key={state.member.id} transform={`translate(${x + cell.w - 22 - slot * 24}, ${y + 24})`}>
                <circle r="11" className="pf-map-dot" />
                <text className="pf-map-initials" textAnchor="middle" dy="3.5">{initials(state.member.name)}</text>
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

function AssignTask({ token, workers, zones, onAssigned }: { token: string; workers: TeamMember[]; zones: Zone[]; onAssigned: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const element = event.currentTarget;
    const form = Object.fromEntries(new FormData(element)) as Record<string, string>;
    setError(null);
    setDone(null);
    try {
      await api("/api/tasks", { token, body: { title: form.title, instructions: form.instructions, zone: form.zone || undefined, assigneeId: form.assignee } });
      setDone(`Task sent to ${workers.find(worker => worker.id === form.assignee)?.name ?? "the worker"}. It appears in their field app.`);
      element.reset();
      onAssigned();
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : "Could not assign the task."); }
  }
  return (
    <form className="pf-card pf-form pf-assign" onSubmit={submit}>
      <h2><UserRound size={18} /> Assign a field task</h2>
      <div className="pf-assign-grid">
        <label>Worker<select name="assignee" required>{workers.map(worker => <option key={worker.id} value={worker.id}>{worker.name}</option>)}</select></label>
        <label>Zone<select name="zone" defaultValue={zones[0]?.code ?? ""}>{zones.map(zone => <option key={zone.code} value={zone.code}>Zone {zone.code} · {zone.crop}</option>)}<option value="">Farm-wide</option></select></label>
        <label className="pf-assign-title">Task<input name="title" required minLength={3} maxLength={120} placeholder="Check drippers on line 2" /></label>
      </div>
      <label>Instructions<textarea name="instructions" rows={2} maxLength={1500} /></label>
      <ErrorNote message={error} />
      {done && <p className="pf-banner" role="status">{done}</p>}
      <div className="pf-row"><button className="pf-button">Assign task</button><span className="fine">The worker shows as working in that zone until the task is done.</span></div>
    </form>
  );
}
