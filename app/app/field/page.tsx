"use client";

import {
  ArrowLeft, Camera, CheckCircle2, ChevronRight, ClipboardList, History, LayoutDashboard, LogOut, MapPin, Pause, Play, PlusCircle, RotateCcw, Timer, TriangleAlert, Wrench,
} from "lucide-react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import {
  api, ApiError, fmt, saveSession, signOut, switchDemoRole, uploadUrl,
  type Issue, type IssueDetail, type Measurement, type Session, type Task, type User, type VerifyResult, type Workspace, type Zone,
} from "../../../lib/api";
import { numberProblem } from "../../../lib/number-field";
import { ErrorNote, FeedbackButton, LiveDot, SimBadge, StatusBadge, useDebouncedReload, useHydrated, useLiveEvents, useNow, useResource, useSession } from "../../../components/platform/kit";
import { EquipmentStatus } from "../../../components/platform/control";

export default function FieldPage() {
  return <Suspense fallback={<main className="pf-loading">Loading…</main>}><FieldGate /></Suspense>;
}

function FieldGate() {
  const router = useRouter();
  const params = useSearchParams();
  const hydrated = useHydrated();
  const session = useSession();
  const share = params.get("share");
  const [joinError, setJoinError] = useState<string | null>(null);
  const redeemed = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    if (share) {
      // Redeem each share code once, even if the effect re-runs (StrictMode, session change).
      if (redeemed.current === share) return;
      redeemed.current = share;
      api<{ token: string; user: User; workspace: Workspace }>("/api/auth/join", { body: { code: share } })
        .then(result => {
          saveSession({ token: result.token, role: result.user.role, user: result.user, workspace: result.workspace });
          router.replace("/app/field/");
        })
        .catch(error => setJoinError(error instanceof ApiError ? error.message : "This link could not be opened."));
    } else if (!session) router.replace("/app/");
  }, [hydrated, share, session, router]);

  if (joinError) return <main className="pf-loading"><div className="pf-card pf-narrow"><h1>Link not valid</h1><p>{joinError}</p><a className="pf-button" href="/app/">Start a new demo</a></div></main>;
  if (!session || share) return <main className="pf-loading" aria-busy="true">Opening the field app…</main>;
  return <FieldApp session={session} />;
}

type Tab = "tasks" | "report" | "history";

function FieldApp({ session }: { session: Session }) {
  const router = useRouter();
  const params = useSearchParams();
  const token = session.token;
  const taskId = params.get("task");
  const tab = (params.get("tab") as Tab | null) ?? "tasks";
  const go = (query: string) => router.push(`/app/field/${query}`);

  const tasks = useResource<{ tasks: Task[] }>(token, session.role === "worker" ? "/api/tasks?mine=1" : "/api/tasks");
  const issues = useResource<{ issues: Issue[] }>(token, "/api/issues");
  const zones = useResource<{ zones: Zone[] }>(token, "/api/zones");
  const reload = useDebouncedReload({ tasks: tasks.reload, issues: issues.reload, zones: zones.reload });
  const live = useLiveEvents(token, type => {
    if (type === "issues.changed" || type === "impact.changed") reload("tasks", "issues");
    if (type === "zones.changed" || type === "alerts.changed") reload("zones");
  });

  const task = tasks.data?.tasks.find(item => item.id === taskId) ?? null;

  async function toManager() {
    await switchDemoRole(session, "manager");
    router.push("/app/portal/");
  }

  return (
    <div className="pf-field">
      <header className="pf-field-top">
        <div className="pf-field-brand"><Image src="/liwaflow-mark.svg" alt="" width={22} height={30} /><span>Field Assistant</span></div>
        <LiveDot state={live} />
      </header>
      <div className="pf-field-sub">
        <span>{session.user.name}</span>
        <SimBadge simulated={session.workspace.simulation} />
      </div>
      <main className="pf-field-main">
        {taskId ? (
          task ? <TaskDetail token={token} task={task} onBack={() => go("")} onChanged={() => reload("tasks", "issues")} />
            : tasks.data ? <div className="pf-card"><p>This task is not assigned to you or no longer exists.</p><button className="pf-ghost" onClick={() => go("")}>Back to tasks</button></div>
              : <div className="pf-skeleton" />
        ) : tab === "report" ? (
          <ReportIssue token={token} zones={zones.data?.zones ?? []} onCreated={id => { reload("tasks", "issues"); go(id ? `?task=${id}` : ""); }} />
        ) : tab === "history" ? (
          <FieldHistory issues={issues.data?.issues ?? []} />
        ) : (
          <>
            <TaskList tasks={tasks.data?.tasks ?? null} error={tasks.error} open={id => go(`?task=${id}`)} report={() => go("?tab=report")} />
            {zones.data && <EquipmentStatus session={session} zones={zones.data.zones} />}
          </>
        )}
        <div className="pf-field-footer">
          {session.demoTokens && <button type="button" className="pf-ghost" onClick={toManager}><LayoutDashboard size={15} /> Manager portal</button>}
          <FeedbackButton token={token} page="field" />
          <button type="button" className="pf-ghost" onClick={async () => { await signOut(session); router.replace("/app/"); }}><LogOut size={15} /> Sign out</button>
        </div>
      </main>
      <nav className="pf-field-tabs" aria-label="Field sections">
        <button type="button" aria-current={!taskId && tab === "tasks" ? "page" : undefined} onClick={() => go("")}><ClipboardList size={20} />Tasks</button>
        <button type="button" aria-current={!taskId && tab === "report" ? "page" : undefined} onClick={() => go("?tab=report")}><PlusCircle size={20} />Report</button>
        <button type="button" aria-current={!taskId && tab === "history" ? "page" : undefined} onClick={() => go("?tab=history")}><History size={20} />History</button>
      </nav>
    </div>
  );
}

// ---- Tasks --------------------------------------------------------------------------------------

function TaskList({ tasks, error, open, report }: { tasks: Task[] | null; error: string | null; open: (id: string) => void; report: () => void }) {
  if (error) return <ErrorNote message={error} />;
  if (!tasks) return <div className="pf-skeleton" />;
  const active = tasks.filter(task => task.status !== "done" && task.status !== "cancelled");
  const done = tasks.filter(task => task.status === "done");
  return (
    <section>
      <h1 className="pf-field-title">My tasks</h1>
      {!active.length && <div className="pf-card pf-empty-art">
        <Image src="/images/3d/worker.webp" alt="" width={720} height={600} sizes="150px" />
        <div className="pf-empty-text">
          <p>No open tasks. New tasks appear here as soon as the manager creates them.</p>
          <button type="button" className="pf-button" onClick={report}><PlusCircle size={16} /> Report a leak to start a repair</button>
        </div>
      </div>}
      <ul className="pf-task-list">
        {active.map(task => (
          <li key={task.id}>
            <button type="button" onClick={() => open(task.id)}>
              <span className="pf-task-zone"><MapPin size={14} />{task.zone ? `Zone ${task.zone}` : "Farm"}</span>
              <strong>{task.title}</strong>
              <span className="pf-task-meta">{task.issueStatus ? <StatusBadge status={task.issueStatus} /> : <span className="pf-tag">{task.status.replace("_", " ")}</span>}<ChevronRight size={18} /></span>
            </button>
          </li>
        ))}
      </ul>
      {!!done.length && <>
        <h2 className="pf-field-subtitle">Completed</h2>
        <ul className="pf-task-list pf-task-done">
          {done.slice(0, 6).map(task => (
            <li key={task.id}><button type="button" onClick={() => open(task.id)}><span className="pf-task-zone"><CheckCircle2 size={14} />{task.zone ? `Zone ${task.zone}` : "Farm"}</span><strong>{task.title}</strong><ChevronRight size={18} /></button></li>
          ))}
        </ul>
      </>}
    </section>
  );
}

function TaskDetail({ token, task, onBack, onChanged }: { token: string; task: Task; onBack: () => void; onChanged: () => void }) {
  const issueRes = useResource<{ issue: IssueDetail }>(token, task.issueId ? `/api/issues/${task.issueId}` : null);
  const [mode, setMode] = useState<"none" | "before" | "after">("none");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [result, setResult] = useState<VerifyResult | null>(null);

  const refresh = () => { void issueRes.reload(); onChanged(); };
  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError(null);
    try { await action(); refresh(); } catch (caught) { setError(caught instanceof ApiError ? caught.message : "Something went wrong."); } finally { setBusy(false); }
  }
  const transition = (to: string) => run(() => api(`/api/issues/${task.issueId}/transition`, { token, body: { to, note: note || undefined } }).then(() => setNote("")));
  const verify = () => run(async () => { setResult(await api<VerifyResult>(`/api/issues/${task.issueId}/verify`, { token, body: { note: note || undefined } })); setNote(""); });

  if (!task.issueId) {
    return (
      <section>
        <BackButton onBack={onBack} />
        <div className="pf-card">
          <p className="eyebrow">Task #{task.number}{task.zone ? ` · Zone ${task.zone}` : ""}</p>
          <h1 className="pf-field-title">{task.title}</h1>
          {task.instructions && <p>{task.instructions}</p>}
          <ErrorNote message={error} />
          <div className="pf-stack">
            {task.status === "open" && <button className="pf-button pf-big" disabled={busy} onClick={() => run(() => api(`/api/tasks/${task.id}`, { method: "PATCH", token, body: { status: "in_progress" } }))}><Play size={18} /> Start task</button>}
            {task.status !== "done" && <button className="pf-button pf-big" disabled={busy} onClick={() => run(() => api(`/api/tasks/${task.id}`, { method: "PATCH", token, body: { status: "done" } }))}><CheckCircle2 size={18} /> Mark done</button>}
            {task.status === "done" && <p className="pf-banner">Completed.</p>}
          </div>
        </div>
      </section>
    );
  }

  const issue = issueRes.data?.issue;
  if (!issue) return <section><BackButton onBack={onBack} /><div className="pf-skeleton" /></section>;
  const isLeak = issue.type === "leak";
  const before = latest(issue.measurements, "before");
  const after = latest(issue.measurements, "after");
  const afterIsCurrent = after && (!issue.history.length || after.createdAt >= lastStatusAt(issue, "Awaiting verification"));

  if (mode !== "none") {
    return <MeasureWizard token={token} issue={issue} phase={mode} reference={mode === "after" ? before : null}
      onCancel={() => setMode("none")} onSaved={() => { setMode("none"); refresh(); }} />;
  }

  return (
    <section>
      <BackButton onBack={onBack} />
      <div className="pf-card">
        <div className="pf-row pf-between"><p className="eyebrow">Issue #{issue.number} · Zone {issue.zone} · {issue.crop}</p><StatusBadge status={issue.status} /></div>
        <h1 className="pf-field-title">{issue.title}</h1>
        {issue.asset && <p className="pf-asset"><Wrench size={15} /> Start at <strong>{issue.asset.name}</strong></p>}
        <p>{issue.description}</p>
        {issue.alertId && <p className="fine">Flagged by rule-based detection: a possible cause to confirm on site, not a diagnosis.</p>}
        {issue.photoId && <Image className="pf-photo" src={uploadUrl(issue.photoId, token)} alt="Photo attached to the report" width={320} height={200} unoptimized />}
      </div>

      {isLeak && (
        <div className="pf-card">
          <h2 className="pf-field-subtitle">Leak measurements</h2>
          <div className="pf-measure-pair">
            <MeasureSummary label="Before repair" m={before} />
            <MeasureSummary label="After repair" m={afterIsCurrent ? after : null} />
          </div>
        </div>
      )}

      {result && <VerifyOutcome result={result} beforeHasPressure={before?.pressureBar != null} />}

      <div className="pf-card">
        <h2 className="pf-field-subtitle">Next step</h2>
        <ErrorNote message={error} />
        <NextStep issue={issue} isLeak={isLeak} hasBefore={!!before} hasAfter={!!afterIsCurrent} busy={busy} note={note} setNote={setNote}
          measure={setMode} transition={transition} verify={verify} />
      </div>

      <details className="pf-card pf-details">
        <summary>History ({issue.history.length})</summary>
        <ol className="pf-history">{issue.history.map((entry, index) => (
          <li key={index}><strong>{entry.status}</strong>{entry.note ? ` — ${entry.note}` : ""}<span className="fine"> {new Date(entry.at).toLocaleString("en-AE", { dateStyle: "medium", timeStyle: "short" })}{entry.actor ? ` · ${entry.actor}` : ""}</span></li>
        ))}</ol>
      </details>
    </section>
  );
}

const latest = (measurements: Measurement[], phase: "before" | "after") => measurements.filter(m => m.phase === phase).sort((a, b) => b.createdAt - a.createdAt)[0] ?? null;
const lastStatusAt = (issue: IssueDetail, status: string) => Math.max(0, ...issue.history.filter(entry => entry.status === status).map(entry => entry.at));

function BackButton({ onBack }: { onBack: () => void }) {
  return <button type="button" className="pf-back" onClick={onBack}><ArrowLeft size={18} /> Tasks</button>;
}

function MeasureSummary({ label, m }: { label: string; m: Measurement | null }) {
  return (
    <div className={m ? "pf-measure" : "pf-measure pf-measure-empty"}>
      <span>{label}</span>
      {m ? <>
        <strong>{fmt(m.rateLpm, 3)} L/min</strong>
        <small>{m.collectedMl} mL in {m.seconds} s · {m.pressureBar != null ? `${m.pressureBar} bar · ` : ""}pump {m.pumpState} · valve {m.valveState}</small>
      </> : <strong>Not measured</strong>}
    </div>
  );
}

function NextStep({ issue, isLeak, hasBefore, hasAfter, busy, note, setNote, measure, transition, verify }: {
  issue: IssueDetail; isLeak: boolean; hasBefore: boolean; hasAfter: boolean; busy: boolean; note: string; setNote: (value: string) => void;
  measure: (phase: "before" | "after") => void; transition: (to: string) => void; verify: () => void;
}) {
  const noteField = (label: string, required = false) => (
    <label className="pf-field-label">{label}<textarea rows={2} value={note} required={required} onChange={event => setNote(event.target.value)} maxLength={1000} /></label>
  );
  switch (issue.status) {
    case "Reported":
    case "Investigating":
      return <div className="pf-stack">
        {isLeak && !hasBefore && <><p>Measure the leak at the fitting <strong>before</strong> repairing it. This becomes the baseline for verified savings.</p>
          <button className="pf-button pf-big" onClick={() => measure("before")}><Timer size={18} /> Measure leak (before)</button></>}
        {isLeak && hasBefore && <button className="pf-ghost" onClick={() => measure("before")}><RotateCcw size={16} /> Re-measure before</button>}
        {(!isLeak || hasBefore) && <button className={isLeak ? "pf-button pf-big" : "pf-button pf-big"} disabled={busy} onClick={() => transition("In repair")}><Wrench size={18} /> Start repair</button>}
        {isLeak && !hasBefore && <p className="fine">If the leak cannot be measured safely, report it to the manager instead of guessing.</p>}
      </div>;
    case "In repair":
      return <div className="pf-stack">
        {isLeak && !hasBefore && <button className="pf-button pf-big" onClick={() => measure("before")}><Timer size={18} /> Measure leak (before)</button>}
        {noteField("What was repaired?")}
        <button className="pf-button pf-big" disabled={busy || (isLeak && !hasBefore)} onClick={() => transition("Awaiting verification")}><CheckCircle2 size={18} /> Mark repaired</button>
      </div>;
    case "Awaiting verification":
      return <div className="pf-stack">
        {isLeak ? <>
          {!hasAfter && <p>Run the zone at the <strong>same pressure, pump and valve state</strong> as the before measurement, then measure again at the fitting.</p>}
          <button className={hasAfter ? "pf-ghost" : "pf-button pf-big"} onClick={() => measure("after")}><Timer size={18} /> {hasAfter ? "Re-measure after" : "Measure leak (after)"}</button>
          {hasAfter && <>{noteField("Verification note (optional)")}<button className="pf-button pf-big" disabled={busy} onClick={verify}><CheckCircle2 size={18} /> Verify repair</button></>}
        </> : <>
          {noteField("How did you confirm the fix?", true)}
          <button className="pf-button pf-big" disabled={busy || !note.trim()} onClick={verify}><CheckCircle2 size={18} /> Verify repair</button>
        </>}
        <button className="pf-ghost" disabled={busy} onClick={() => transition("In repair")}><RotateCcw size={16} /> Back to repair</button>
      </div>;
    case "Needs further repair":
      return <div className="pf-stack">
        <p className="pf-warn"><TriangleAlert size={16} /> The follow-up measurement was not lower than before. Repair again, then re-measure.</p>
        <button className="pf-button pf-big" disabled={busy} onClick={() => transition("In repair")}><Wrench size={18} /> Repair again</button>
      </div>;
    case "Verified":
      return <p className="pf-banner"><CheckCircle2 size={16} /> Verified{issue.impact ? ` · ${fmt(issue.impact.dailyL, 0)} L/day projected avoided leakage, counted once in the impact ledger.` : "."}</p>;
  }
}

function VerifyOutcome({ result, beforeHasPressure }: { result: VerifyResult; beforeHasPressure: boolean }) {
  if (result.outcome === "verified") {
    const impact = result.impact;
    return (
      <div className="pf-card pf-result">
        <p className="eyebrow">Repair verified</p>
        {impact ? <>
          <p className="pf-result-big">{fmt(impact.daily, 0)} <span>L/day</span></p>
          <p>projected avoided leakage · {fmt(impact.reduction, 0)}% lower leak rate</p>
          <div className="pf-result-grid">
            <div><span>30 days</span><strong>{fmt(impact.monthly / 1000, 2)} m³</strong></div>
            <div><span>1 year</span><strong>{fmt(impact.annual / 1000, 1)} m³</strong></div>
          </div>
          <p className="fine">Projection from your two measurements at the zone&apos;s schedule. {impact.afterDaily > 0 ? "Residual leakage remains and is not counted." : "No leak was measured after the repair."} Added once to the impact ledger.</p>
        </> : <p>Recorded as verified. Non-leak repairs do not add projected savings.</p>}
      </div>
    );
  }
  if (result.outcome === "provisional") {
    return (
      <div className="pf-card pf-result pf-result-warn">
        <p className="eyebrow">Not comparable yet</p>
        <p>The conditions differ, so no savings were counted:</p>
        <ul className="pf-plain">{result.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>
        <p className="fine">{beforeHasPressure
          ? "Re-measure after under the same conditions as before."
          : "The before measurement has no line pressure and cannot be repeated after the repair, so this repair stays provisional and adds no savings. Record pressure on both measurements for the next leak."}</p>
      </div>
    );
  }
  return (
    <div className="pf-card pf-result pf-result-bad">
      <p className="eyebrow">Increased loss</p>
      <p>The leak rate rose by {fmt(result.increaseLpm, 3)} L/min after the repair. The issue needs further repair; nothing was added to the ledger.</p>
    </div>
  );
}

// ---- Measurement wizard -------------------------------------------------------------------------

function MeasureWizard({ token, issue, phase, reference, onCancel, onSaved }: {
  token: string; issue: IssueDetail; phase: "before" | "after"; reference: Measurement | null; onCancel: () => void; onSaved: () => void;
}) {
  const now = useNow();
  const [pumpState, setPump] = useState(reference?.pumpState ?? "running");
  const [valveState, setValve] = useState(reference?.valveState ?? "open");
  const [pressure, setPressure] = useState(reference?.pressureBar != null ? String(reference.pressureBar) : "");
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState("");
  const [ml, setMl] = useState("");
  const [notes, setNotes] = useState("");
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const elapsed = startedAt ? Math.max(0, (now - startedAt) / 1000) : null;
  const secondsValue = Number(seconds), mlValue = Number(ml);
  const rate = secondsValue > 0 && ml !== "" && mlValue >= 0 ? (mlValue / 1000) * (60 / secondsValue) : null;

  function toggleTimer() {
    if (startedAt) {
      setSeconds(((Date.now() - startedAt) / 1000).toFixed(1));
      setStartedAt(null);
    } else {
      setStartedAt(Date.now());
      setSeconds("");
    }
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!(secondsValue > 0)) return setError("Collection time must be more than 0 seconds.");
    setBusy(true); setError(null);
    try {
      await api(`/api/issues/${issue.id}/measurements`, { token, body: {
        phase, collectedMl: mlValue, seconds: secondsValue, pressureBar: pressure === "" ? undefined : Number(pressure),
        pumpState, valveState, notes: notes || undefined, photoId: photoId ?? undefined,
      } });
      onSaved();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not save the measurement.");
      setBusy(false);
    }
  }

  return (
    <form className="pf-wizard" onSubmit={save}>
      <button type="button" className="pf-back" onClick={onCancel}><ArrowLeft size={18} /> Cancel</button>
      <p className="eyebrow">Issue #{issue.number} · Zone {issue.zone}{issue.asset ? ` · ${issue.asset.name}` : ""}</p>
      <h1 className="pf-field-title">{phase === "before" ? "Measure the leak before repair" : "Measure again after repair"}</h1>

      <fieldset className="pf-step">
        <legend><span>1</span> Conditions</legend>
        {reference && <p className="fine">Before was measured with pump {reference.pumpState}, valve {reference.valveState}{reference.pressureBar != null ? ` at ${reference.pressureBar} bar` : ""}. Match these for a comparable result.</p>}
        <Segmented label="Pump" value={pumpState} options={["running", "off", "unknown"]} onChange={setPump} />
        <Segmented label="Valve" value={valveState} options={["open", "partly open", "closed", "unknown"]} onChange={setValve} />
        <NumberField label="Line pressure (bar)" name="the line pressure" example="1.40" inputMode="decimal" step="0.01" min="0" max="20" value={pressure} onValue={setPressure} />
        <p className="fine">{pressure !== ""
          ? "Savings are verified only when the before and after pressures match within the farm tolerance."
          : phase === "before"
            ? "Read it from the line gauge. Without it the repair can be recorded but its savings cannot be verified."
            : reference?.pressureBar != null
              ? `Enter the pressure now; the before measurement was at ${reference.pressureBar} bar.`
              : "The before measurement has no pressure, so this repair will stay provisional."}</p>
      </fieldset>

      <fieldset className="pf-step">
        <legend><span>2</span> Collect the leaking water</legend>
        <p className="fine">Hold a measuring container under the leak. Start the timer as you begin collecting and stop it when you remove the container.</p>
        <button type="button" className={startedAt ? "pf-stopwatch pf-stopwatch-on" : "pf-stopwatch"} onClick={toggleTimer} aria-live="polite">
          {startedAt ? <Pause size={22} /> : <Play size={22} />}
          <strong>{elapsed != null ? `${elapsed.toFixed(0)} s` : seconds ? `${seconds} s` : "Start timer"}</strong>
          <span>{startedAt ? "Tap to stop" : seconds ? "Tap to restart" : "Tap when collection starts"}</span>
        </button>
        <div className="pf-form-row">
          <NumberField label="Seconds" name="the collection time" example="30" inputMode="decimal" step="0.1" min="0.1" required value={seconds} onValue={setSeconds} />
          <NumberField label="Collected (mL)" name="the collected water" example="600" inputMode="numeric" step="1" min="0" required value={ml} onValue={setMl} />
        </div>
        <div className="pf-rate" aria-live="polite">
          <span>Leak rate</span>
          <strong>{rate == null ? "—" : `${fmt(rate, 3)} L/min`}</strong>
          {rate != null && <small>≈ {fmt(rate * issue.schedule.minutesPerCycle * issue.schedule.cyclesPerDay, 0)} L/day at {issue.schedule.minutesPerCycle} min × {issue.schedule.cyclesPerDay} cycles</small>}
          {phase === "after" && reference && rate != null && <small className={rate < reference.rateLpm ? "pf-good" : "pf-bad"}>{rate < reference.rateLpm ? `${fmt(reference.rateLpm - rate, 3)} L/min lower than before` : "Not lower than before"}</small>}
        </div>
      </fieldset>

      <fieldset className="pf-step">
        <legend><span>3</span> Notes &amp; photo (optional)</legend>
        <label className="pf-field-label">Notes<textarea rows={2} value={notes} onChange={event => setNotes(event.target.value)} maxLength={1000} /></label>
        <PhotoInput token={token} photoId={photoId} onChange={setPhotoId} />
      </fieldset>

      <ErrorNote message={error} />
      <button className="pf-button pf-big" disabled={busy || !!startedAt}>{busy ? "Saving…" : "Save measurement"}</button>
    </form>
  );
}

/**
 * A number reading. The tap that enters the field selects its value, so typing replaces a prefilled reading
 * instead of adding digits to it, and a value that cannot be saved is explained under the field.
 */
function NumberField({ label, name, example, value, onValue, ...limits }: {
  label: string; name: string; example: string; value: string; onValue: (value: string) => void;
} & Pick<React.ComponentProps<"input">, "inputMode" | "step" | "min" | "max" | "required">) {
  const problemId = useId();
  const entering = useRef(false);
  const [problem, setProblem] = useState<{ value: string; text: string } | null>(null);
  // A problem belongs to the value it was found in, so typing (or the timer) clears it.
  const shown = problem?.value === value ? problem.text : null;
  const check = (input: HTMLInputElement) => {
    const text = numberProblem(input, name, example);
    setProblem(text ? { value, text } : null);
  };
  return (
    <div className="pf-number">
      <label className="pf-field-label">{label}
        <input {...limits} type="number" value={value} aria-invalid={!!shown} aria-describedby={shown ? problemId : undefined}
          onFocus={() => { entering.current = true; }}
          onClick={event => { if (entering.current) event.currentTarget.select(); entering.current = false; }}
          onChange={event => { entering.current = false; onValue(event.target.value); }}
          onBlur={event => { entering.current = false; if (!event.currentTarget.validity.valueMissing) check(event.currentTarget); }}
          onInvalid={event => {
            const input = event.currentTarget;
            event.preventDefault();
            check(input);
            if (input.form?.querySelector("input:invalid") !== input) return;
            // Centred, because the field app's bottom tab bar would cover a field that is only just in view.
            input.focus({ preventScroll: true });
            input.select();
            input.scrollIntoView({ block: "center" });
          }}
          // Scrolling over a focused number field would change the reading; leaving the field lets the page scroll instead.
          onWheel={event => event.currentTarget.blur()} />
      </label>
      {shown && <p id={problemId} className="pf-number-problem" role="alert">{shown}</p>}
    </div>
  );
}

function Segmented({ label, value, options, labels, onChange }: { label: string; value: string; options: string[]; labels?: Record<string, string>; onChange: (value: string) => void }) {
  return (
    <div className="pf-segmented" role="radiogroup" aria-label={label}>
      <span>{label}</span>
      <div>{options.map(option => <button key={option} type="button" role="radio" aria-checked={value === option} onClick={() => onChange(option)}>{labels?.[option] ?? option}</button>)}</div>
    </div>
  );
}

function PhotoInput({ token, photoId, onChange }: { token: string; photoId: string | null; onChange: (id: string | null) => void }) {
  const [state, setState] = useState<"idle" | "uploading" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  async function upload(file: File | undefined) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setState("error"); setMessage("Photos must be 5 MB or smaller."); return; }
    setState("uploading"); setMessage(null);
    const form = new FormData();
    form.append("file", file);
    try {
      const result = await api<{ id: string }>("/api/uploads", { token, form });
      onChange(result.id);
      setState("idle");
    } catch (caught) {
      setState("error");
      setMessage(caught instanceof ApiError ? caught.message : "Upload failed.");
    }
  }
  return (
    <div className="pf-photo-input">
      <label className="pf-ghost pf-file">
        <Camera size={16} /> {photoId ? "Replace photo" : state === "uploading" ? "Uploading…" : "Add photo"}
        <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={event => void upload(event.target.files?.[0])} />
      </label>
      {photoId && <Image className="pf-photo" src={uploadUrl(photoId, token)} alt="Attached photo" width={160} height={100} unoptimized />}
      {message && <p className="pf-error">{message}</p>}
    </div>
  );
}

// ---- Report an issue ----------------------------------------------------------------------------

const issueTypes = [
  { value: "leak", label: "Leak" }, { value: "blockage", label: "Blockage / low flow" }, { value: "sensor_fault", label: "Sensor problem" },
  { value: "low_moisture", label: "Dry patch" }, { value: "high_ec", label: "Salinity sign" }, { value: "other", label: "Other" },
];

function ReportIssue({ token, zones, onCreated }: { token: string; zones: Zone[]; onCreated: (taskId: string | null) => void }) {
  const [zone, setZone] = useState("");
  const [asset, setAsset] = useState("");
  const [type, setType] = useState("leak");
  const [description, setDescription] = useState("");
  const [photoId, setPhotoId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const assets = zones.find(item => item.code === zone)?.assets ?? [];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true); setError(null);
    try {
      const result = await api<{ issue: IssueDetail }>("/api/issues", { token, body: { zone, asset: asset || undefined, type, description, photoId: photoId ?? undefined } });
      onCreated(result.issue.tasks[0]?.id ?? null);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not report the issue.");
      setBusy(false);
    }
  }

  return (
    <form className="pf-wizard" onSubmit={submit}>
      <h1 className="pf-field-title">Report an issue</h1>
      <p className="fine">Describe what you see. The manager is notified immediately and a task is created for you.</p>
      <label className="pf-field-label">Zone
        <select required value={zone} onChange={event => { setZone(event.target.value); setAsset(""); }}>
          <option value="" disabled>Choose a zone</option>
          {zones.map(item => <option key={item.code} value={item.code}>Zone {item.code} · {item.crop}</option>)}
        </select>
      </label>
      <label className="pf-field-label">Equipment (optional)
        <select value={asset} onChange={event => setAsset(event.target.value)} disabled={!zone}>
          <option value="">Not sure / none</option>
          {assets.map(item => <option key={item.code} value={item.code}>{item.name}</option>)}
        </select>
      </label>
      <Segmented label="Type" value={type} options={issueTypes.map(item => item.value)} labels={Object.fromEntries(issueTypes.map(item => [item.value, item.label]))} onChange={setType} />
      <label className="pf-field-label">What do you see?<textarea required rows={3} maxLength={1500} value={description} onChange={event => setDescription(event.target.value)} placeholder="Water pooling under the joint near row 12" /></label>
      <PhotoInput token={token} photoId={photoId} onChange={setPhotoId} />
      <ErrorNote message={error} />
      <button className="pf-button pf-big" disabled={busy || !zone}>{busy ? "Sending…" : "Send report"}</button>
    </form>
  );
}

// ---- History ------------------------------------------------------------------------------------

function FieldHistory({ issues }: { issues: Issue[] }) {
  const sorted = [...issues].sort((a, b) => b.updatedAt - a.updatedAt);
  return (
    <section>
      <h1 className="pf-field-title">Farm history</h1>
      <ul className="pf-history-list">
        {sorted.map(issue => (
          <li key={issue.id}>
            <div className="pf-row pf-between"><strong>#{issue.number} {issue.title}</strong><StatusBadge status={issue.status} /></div>
            <span className="fine">Zone {issue.zone}{issue.asset ? ` · ${issue.asset.name}` : ""} · {new Date(issue.updatedAt).toLocaleDateString("en-AE")}{issue.seeded ? " · demo example" : ""}</span>
            {issue.latestBeforeLpm != null && <span className="fine">{fmt(issue.latestBeforeLpm, 2)} L/min before{issue.latestAfterLpm != null ? ` → ${fmt(issue.latestAfterLpm, 2)} L/min after` : ""}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
