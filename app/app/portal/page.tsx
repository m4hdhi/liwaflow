"use client";

import {
  Activity, AlertTriangle, BarChart3, Bell, ClipboardList, Compass, Cpu, Droplets, FlaskConical, Gauge, KeyRound, LayoutDashboard, Leaf, LogOut, Map as MapIcon,
  Printer, RefreshCw, SlidersHorizontal, Smartphone, Sparkles, Trash2, Users, Wrench,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ago, api, API_URL, ApiError, fmt, issueStatuses, rememberFarm, signOut, switchDemoRole,
  type Alert, type Device, type EnvironmentReport, type Issue, type IssueDetail, type Overview, type Session, type Task, type WaterBudget, type Zone,
} from "../../../lib/api";
import { valveOf } from "../../../lib/control";
import { teamSummary, workerStates, type TeamMember } from "../../../lib/workers";
import { ControlView, useControl } from "../../../components/platform/control";
import { CopilotPanel, type CopilotRequest } from "../../../components/platform/copilot";
import { FarmSwitcher } from "../../../components/platform/farms";
import { WorkersView } from "../../../components/platform/workers";
import { endTour, GuidedTour, TourButton } from "../../../components/tour";
import { portalTour, portalWelcome } from "../../../lib/tour";
import {
  ErrorNote, FeedbackButton, LiveDot, Modal, SeverityBadge, SimBadge, StatusBadge,
  useDebouncedReload, useHydrated, useLiveEvents, useNow, useResource, useSession,
} from "../../../components/platform/kit";
import { ShareToPhone } from "../../../components/platform/share";
import { FarmTwin } from "../../../components/platform/twin";

const views = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "twin", label: "Digital Farm Twin", icon: MapIcon },
  { id: "alerts", label: "Alerts", icon: Bell },
  { id: "issues", label: "Issues", icon: Wrench },
  { id: "tasks", label: "Tasks", icon: ClipboardList },
  { id: "workers", label: "Workers", icon: Users },
  { id: "impact", label: "Impact & water", icon: Leaf },
  { id: "devices", label: "Devices", icon: Cpu },
  { id: "control", label: "Control", icon: SlidersHorizontal },
  { id: "simulation", label: "Simulation", icon: FlaskConical },
] as const;
type View = (typeof views)[number]["id"];

export default function PortalPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const session = useSession();
  // The open section survives switching farms; everything else reloads for the new farm.
  const [view, setView] = useState<View>("overview");
  useEffect(() => { if (hydrated && !session) router.replace("/app/"); }, [hydrated, session, router]);
  useEffect(() => { if (session) rememberFarm(session); }, [session]);
  if (!session) return <main className="pf-loading" aria-busy="true">Loading…</main>;
  if (session.role !== "manager") return <WrongRole session={session} />;
  return <Portal key={session.workspace.id} session={session} view={view} setView={setView} />;
}

function WrongRole({ session }: { session: Session }) {
  const router = useRouter();
  return (
    <main className="pf-loading">
      <div className="pf-card pf-narrow">
        <h1>The portal is for farm managers</h1>
        <p>You are signed in as {session.user.name}, a field worker.</p>
        <div className="pf-row">
          {session.demoTokens && <button className="pf-button" onClick={() => void switchDemoRole(session, "manager")}>Switch to manager (demo)</button>}
          <button className="pf-ghost" onClick={() => router.push("/app/field/")}>Open the field app</button>
        </div>
      </div>
    </main>
  );
}

function Portal({ session, view, setView }: { session: Session; view: View; setView: (view: View) => void }) {
  const router = useRouter();
  const token = session.token;
  const now = useNow();
  const [twinFocus, setTwinFocus] = useState<{ zone: string; at: number } | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotRequest, setCopilotRequest] = useState<CopilotRequest | null>(null);
  const [focusAlert, setFocusAlert] = useState<string | null>(null);
  const [issueId, setIssueId] = useState<string | null>(null);

  const overview = useResource<Overview>(token, "/api/overview");
  const zones = useResource<{ zones: Zone[] }>(token, "/api/zones");
  const alerts = useResource<{ alerts: Alert[] }>(token, "/api/alerts");
  const issues = useResource<{ issues: Issue[] }>(token, "/api/issues");
  const tasks = useResource<{ tasks: Task[] }>(token, "/api/tasks");
  const report = useResource<EnvironmentReport>(token, "/api/reports/environment");
  const budget = useResource<WaterBudget>(token, "/api/reports/water-budget?days=7");
  const devices = useResource<{ devices: Device[] }>(token, "/api/devices");
  const me = useResource<{ team: TeamMember[] }>(token, "/api/me");
  const control = useControl(session.workspace.id);

  const reload = useDebouncedReload({
    overview: overview.reload, zones: zones.reload, alerts: alerts.reload, issues: issues.reload, tasks: tasks.reload,
    report: report.reload, budget: budget.reload, devices: devices.reload,
  });
  const live = useLiveEvents(token, type => {
    if (type === "telemetry") reload("zones");
    if (type === "activity") reload("tasks");
    if (type === "zones.changed") reload("zones");
    if (type === "alerts.changed") reload("alerts", "overview", "zones");
    if (type === "issues.changed") reload("issues", "tasks", "overview", "zones", "report");
    if (type === "impact.changed") reload("report", "overview");
    if (type === "activity") reload("overview");
  });

  const simulated = session.workspace.simulation;
  const openAlerts = alerts.data?.alerts ?? [];
  const visibleViews = views.filter(item => item.id !== "simulation" || simulated);
  const zoneList = zones.data?.zones ?? [];
  const team = useMemo(() => (me.data && tasks.data && issues.data
    ? workerStates(me.data.team, tasks.data.tasks, issues.data.issues, overview.data?.activity ?? [])
    : null), [me.data, tasks.data, issues.data, overview.data]);
  const summary = teamSummary(team ?? [], tasks.data?.tasks ?? [], new Date(now).setHours(0, 0, 0, 0));
  const onSite = (team ?? []).filter(state => state.working && state.zone).map(state => ({ id: state.member.id, name: state.member.name, zone: state.zone! }));
  const closedValves = zoneList.filter(zone => valveOf(control, zone.code) === "closed").map(zone => zone.code);

  function show(next: View) {
    setFocusAlert(null);
    setView(next);
  }

  function showOnTwin(zone: string) {
    setTwinFocus({ zone, at: Date.now() });
    show("twin");
  }

  async function leaveFarm() {
    const next = await signOut(session);
    if (!next) router.replace("/app/");
    else if (next.role !== "manager") router.replace("/app/field/");
  }

  function openAlert(id: string) {
    setFocusAlert(id);
    setView("alerts");
  }

  function askCopilot(text: string) {
    setCopilotOpen(true);
    setCopilotRequest({ id: Date.now(), text });
  }

  async function openFieldApp() {
    if (!session.demoTokens) return router.push("/app/field/");
    await switchDemoRole(session, "worker");
    router.push("/app/field/");
  }

  return (
    <div className={copilotOpen ? "pf-shell pf-shell-copilot" : "pf-shell"}>
      <header className="pf-top">
        <Link className="pf-brand" href="/app/"><Image src="/liwaflow-mark.svg" alt="" width={25} height={34} />Liwa<span>Flow</span></Link>
        <FarmSwitcher session={session} />
        <SimBadge simulated={simulated} />
        <LiveDot state={live} />
        <div className="pf-top-actions">
          <button type="button" className={copilotOpen ? "pf-button" : "pf-ghost pf-ghost-light"} onClick={() => { setCopilotRequest(null); setCopilotOpen(!copilotOpen); }} aria-pressed={copilotOpen}>
            <Sparkles size={16} /> <span className="pf-label">Copilot</span>
          </button>
          <TourButton tour="portal" className="pf-ghost" label="Tour of the dashboard"><Compass size={16} /> <span className="pf-label">Tour</span></TourButton>
          <ShareToPhone session={session} />
          {session.demoTokens && <button type="button" className="pf-ghost" onClick={openFieldApp} aria-label="Field app"><Smartphone size={16} /> <span className="pf-label">Field app</span></button>}
          <FeedbackButton token={token} page="portal" />
          <button type="button" className="pf-ghost" onClick={leaveFarm} aria-label="Sign out of this farm" title="Sign out of this farm"><LogOut size={16} /></button>
        </div>
      </header>

      <nav className="pf-side" aria-label="Portal sections">
        {visibleViews.map(item => {
          const Icon = item.icon;
          const count = item.id === "alerts" ? openAlerts.length : item.id === "issues" ? overview.data?.issues.open : undefined;
          return (
            <button key={item.id} type="button" data-view={item.id} aria-current={view === item.id ? "page" : undefined} onClick={() => show(item.id)}>
              <Icon size={17} /> <span>{item.label}</span>{!!count && <em>{count}</em>}
            </button>
          );
        })}
        <p className="pf-side-note">Signed in as {session.user.name}</p>
      </nav>

      <main className="pf-main" id="main">
        {view === "overview" && <OverviewView data={overview.data} alerts={openAlerts} zones={zones.data?.zones ?? []} now={now} go={show} openAlert={openAlert} openCopilot={() => askCopilot("What should I check first today?")} simulated={simulated} />}
        {view === "twin" && (
          <section>
            <ViewHead eyebrow="Digital Farm Twin" title="Every zone, live" text="See the farm in 3D, tinted by each zone's status, or switch to the map to look at it through water, soil, infrastructure, maintenance history or data quality. Select a zone for trends and assets." />
            {zones.data ? <FarmTwin zones={zones.data.zones} simulated={simulated} now={now} workers={onSite} focus={twinFocus} pumpRunning={control.pump === "running"} closedValves={closedValves} /> : <Skeleton />}
          </section>
        )}
        {view === "alerts" && <AlertsView token={token} alerts={openAlerts} error={alerts.error} onChanged={() => reload("alerts", "issues", "tasks", "overview")} openIssue={setIssueId} now={now} focusId={focusAlert} />}
        {view === "issues" && <IssuesView issues={issues.data?.issues ?? []} openIssue={setIssueId} />}
        {view === "tasks" && <TasksView token={token} tasks={tasks.data?.tasks ?? []} zones={zones.data?.zones ?? []} onChanged={() => reload("tasks")} openIssue={setIssueId} />}
        {view === "workers" && <WorkersView token={token} me={session.user.id} states={team} summary={summary} zones={zoneList} now={now} error={me.error ?? tasks.error}
          showOnTwin={showOnTwin} openIssue={setIssueId} onAssigned={() => reload("tasks", "overview")} />}
        {view === "impact" && <ImpactView report={report.data} budget={budget.data} />}
        {view === "devices" && <DevicesView token={token} devices={devices.data?.devices ?? []} zones={zones.data?.zones ?? []} onChanged={() => reload("devices", "zones")} now={now} />}
        {view === "control" && <ControlView session={session} zones={zoneList} onScheduleSaved={() => reload("zones", "report")} />}
        {view === "simulation" && simulated && <SimulationView token={token} zones={zones.data?.zones ?? []} />}
      </main>

      {copilotOpen && <aside className="pf-copilot-drawer"><CopilotPanel token={token} simulated={simulated} onClose={() => { setCopilotOpen(false); setCopilotRequest(null); }} focusZone={openAlerts[0]?.zone} request={copilotRequest} /></aside>}
      <GuidedTour id="portal" steps={portalTour} welcome={portalWelcome} offer={!!session.demoTokens} scroll="nearest"
        finale={simulated ? <div className="tour-demo"><button type="button" className="tour-demo-button" onClick={() => { endTour("portal"); show("simulation"); }}><FlaskConical size={18} /> Open Simulation</button></div> : null} />
      <Modal open={!!issueId} onClose={() => setIssueId(null)} title="Issue record" wide>
        {issueId && <IssueRecord token={token} issueId={issueId} />}
      </Modal>
    </div>
  );
}

function ViewHead({ eyebrow, title, text, action }: { eyebrow: string; title: string; text?: string; action?: React.ReactNode }) {
  return (
    <div className="pf-view-head">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        {text && <p className="pf-view-text">{text}</p>}
      </div>
      {action}
    </div>
  );
}

const Skeleton = () => <div className="pf-skeleton" aria-busy="true" aria-label="Loading" />;

// ---- Overview -----------------------------------------------------------------------------------

function OverviewView({ data, alerts, zones, now, go, openAlert, openCopilot, simulated }: {
  data: Overview | null; alerts: Alert[]; zones: Zone[]; now: number; go: (view: View) => void; openAlert: (id: string) => void; openCopilot: () => void; simulated: boolean;
}) {
  if (!data) return <Skeleton />;
  const kpis = [
    { label: "Open alerts", value: data.alerts.open, note: `${data.alerts.high} high priority`, icon: Bell, view: "alerts" as View, tone: "alert" },
    { label: "Open issues", value: data.issues.open, note: `${data.issues.byStatus["Awaiting verification"]} awaiting verification`, icon: Wrench, view: "issues" as View, tone: "repair" },
    { label: "Verified repairs", value: data.impact.count, note: "Each counted once in the ledger", icon: Activity, view: "impact" as View, tone: "leaf" },
    { label: "Projected avoided leakage", value: `${fmt(data.impact.dailyL, 0)} L/day`, note: `${fmt(data.impact.annualM3, 1)} m³/year projection`, icon: Droplets, view: "impact" as View, tone: "water" },
  ];
  return (
    <section>
      <ViewHead eyebrow="Farm overview" title={data.farm.name}
        text={simulated ? "Demo sandbox: telemetry is simulated by LiwaFlow so you can run the full workflow. Detection, workflow and verification are real." : undefined} />
      <div className="pf-kpis">
        {kpis.map(kpi => {
          const Icon = kpi.icon;
          return (
            <button key={kpi.label} type="button" className="pf-kpi" data-tone={kpi.tone} onClick={() => go(kpi.view)}>
              <Icon size={18} /><span className="pf-kpi-label">{kpi.label}</span>
              <strong>{kpi.value}</strong><span className="fine">{kpi.note}</span>
            </button>
          );
        })}
      </div>
      <div className="pf-grid-2">
        <div className="pf-card">
          <div className="pf-card-head"><h2>Needs attention</h2><button type="button" className="pf-link" onClick={() => go("alerts")}>All alerts</button></div>
          {alerts.length ? (
            <ul className="pf-attention">
              {alerts.slice(0, 4).map(alert => (
                <li key={alert.id}>
                  <button type="button" className="pf-attention-item" onClick={() => openAlert(alert.id)}>
                    <AlertTriangle size={16} className={`pf-sev-icon-${alert.severity}`} />
                    <div><strong>Zone {alert.zone}: {alert.title}</strong><p>{alert.summary}</p><span className="fine">{alert.status} · opened {ago(alert.openedAt, now)}</span></div>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="fine">No active alerts. Readings are within configured tolerance.</p>}
          <button type="button" className="pf-copilot-cta" onClick={openCopilot}><Sparkles size={16} /> Ask the Copilot what to check first</button>
        </div>
        <div className="pf-card">
          <h2>Today&apos;s water</h2>
          <div className="pf-water-today">
            <div><span className="fine">Planned</span><strong>{fmt(data.water.todayPlannedM3, 1)} m³</strong></div>
            <div><span className="fine">Observed so far</span><strong>{fmt(data.water.todayObservedM3, 1)} m³</strong></div>
          </div>
          <p className="fine">{data.water.method}</p>
          <h3 className="pf-subhead">Data quality</h3>
          <p className="pf-dq-summary"><span className="pf-dq-current">{data.dataQuality.current} current</span><span className="pf-dq-stale">{data.dataQuality.stale} stale</span><span className="pf-dq-missing">{data.dataQuality.missing} missing</span></p>
          <p className="fine">Stale or missing channels are treated as unknown, never as zero.</p>
        </div>
      </div>
      <div className="pf-grid-2">
        <div className="pf-card">
          <h2>Zones at a glance</h2>
          <div className="pf-mini-zones">
            {zones.map(zone => (
              <button key={zone.code} type="button" onClick={() => go("twin")} className={zone.alerts.some(alert => alert.severity === "high") ? "pf-mini-alert" : zone.alerts.length ? "pf-mini-watch" : ""}>
                <strong>{zone.code}</strong><span>{zone.readings.flow.freshness === "current" ? `${fmt(zone.readings.flow.value)} L/min` : "—"}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="pf-card">
          <h2>Activity</h2>
          <ol className="pf-activity">
            {data.activity.slice(0, 8).map((item, index) => <li key={index}><span>{item.summary}</span><span className="fine">{ago(item.at, now)}{item.actor ? ` · ${item.actor}` : ""}</span></li>)}
          </ol>
        </div>
      </div>
    </section>
  );
}

// ---- Alerts -------------------------------------------------------------------------------------

function AlertsView({ token, alerts, error, onChanged, openIssue, now, focusId }: {
  token: string; alerts: Alert[]; error: string | null; onChanged: () => void; openIssue: (id: string) => void; now: number; focusId?: string | null;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  useEffect(() => {
    if (focusId) document.getElementById(`alert-${focusId}`)?.scrollIntoView({ block: "start" });
  }, [focusId]);
  async function act(alert: Alert, action: "acknowledge" | "issue") {
    setBusy(alert.id + action);
    setActionError(null);
    try {
      const result = await api<{ issue?: IssueDetail }>(`/api/alerts/${alert.id}/${action}`, { token, body: {} });
      onChanged();
      if (result.issue) openIssue(result.issue.id);
    } catch (caught) {
      setActionError(caught instanceof ApiError ? caught.message : "Action failed.");
    } finally { setBusy(null); }
  }
  return (
    <section>
      <ViewHead eyebrow="Explainable detection" title="Alerts" text="Each alert shows the readings, baselines and tolerance behind it. Alerts are possible causes to check in the field, not diagnoses." />
      <ErrorNote message={error ?? actionError} />
      {!alerts.length && <div className="pf-card"><p>No active alerts. When readings move outside tolerance, an alert appears here within seconds.</p></div>}
      <div className="pf-alerts">
        {alerts.map(alert => (
          <article key={alert.id} id={`alert-${alert.id}`} className={`pf-alert pf-alert-${alert.severity}${alert.id === focusId ? " pf-alert-focus" : ""}`}>
            <header>
              <div>
                <p className="eyebrow">Zone {alert.zone} · {alert.crop}{alert.asset ? ` · ${alert.asset.name}` : ""}</p>
                <h2>{alert.title}</h2>
              </div>
              <div className="pf-alert-tags"><SeverityBadge severity={alert.severity} /><span className="pf-tag">{alert.status}</span></div>
            </header>
            <p>{alert.summary}</p>
            <div className="pf-table-scroll"><table className="pf-evidence">
              <caption className="sr-only">Evidence</caption>
              <thead><tr><th scope="col">Reading</th><th scope="col">Observed</th><th scope="col">Baseline</th><th scope="col">Deviation</th><th scope="col">Recent</th></tr></thead>
              <tbody>
                {alert.evidence.readings.map(reading => (
                  <tr key={reading.metric}>
                    <th scope="row">{reading.label}</th>
                    <td>{reading.observed == null ? "unknown" : `${reading.observed} ${reading.unit}`}</td>
                    <td>{reading.baseline} {reading.unit}<span className="fine"> ({reading.baselineSource})</span></td>
                    <td className={Math.abs(reading.deviationPct ?? 0) >= 15 ? "pf-dev-strong" : ""}>{reading.deviationPct == null ? "—" : `${reading.deviationPct > 0 ? "+" : ""}${reading.deviationPct}%`}</td>
                    <td className="fine">{reading.recent.join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            {alert.evidence.explanation && <p className="fine">{alert.evidence.explanation}</p>}
            <p><strong>Suggested check:</strong> {alert.suggestion}</p>
            <footer>
              <span className="fine">{alert.method} · opened {ago(alert.openedAt, now)}, updated {ago(alert.updatedAt, now)}</span>
              <div className="pf-row">
                {alert.status === "open" && <button type="button" className="pf-ghost" disabled={!!busy} onClick={() => act(alert, "acknowledge")}>Acknowledge</button>}
                {alert.issueId
                  ? <button type="button" className="pf-ghost" onClick={() => openIssue(alert.issueId!)}>View issue</button>
                  : <button type="button" className="pf-button" disabled={!!busy} onClick={() => act(alert, "issue")}>{busy === alert.id + "issue" ? "Creating…" : "Create issue & field task"}</button>}
              </div>
            </footer>
          </article>
        ))}
      </div>
    </section>
  );
}

// ---- Issues -------------------------------------------------------------------------------------

function IssuesView({ issues, openIssue }: { issues: Issue[]; openIssue: (id: string) => void }) {
  return (
    <section>
      <ViewHead eyebrow="Maintenance lifecycle" title="Issues" text="Reported → Investigating → In repair → Awaiting verification → Verified. Only verified leak repairs with comparable before/after measurements reach the impact ledger." />
      <div className="pf-board">
        {issueStatuses.map(status => {
          const items = issues.filter(issue => issue.status === status);
          return (
            <div key={status} className="pf-column">
              <h2><StatusBadge status={status} /> <span>{items.length}</span></h2>
              {items.map(issue => (
                <button key={issue.id} type="button" className="pf-issue-card" onClick={() => openIssue(issue.id)}>
                  <strong>#{issue.number} {issue.title}</strong>
                  <span>Zone {issue.zone}{issue.asset ? ` · ${issue.asset.name}` : ""}</span>
                  {issue.latestBeforeLpm != null && <span className="fine">Before {fmt(issue.latestBeforeLpm, 2)} L/min{issue.latestAfterLpm != null ? ` → after ${fmt(issue.latestAfterLpm, 2)} L/min` : ""}</span>}
                  {issue.seeded && <span className="pf-tag">Demo example</span>}
                </button>
              ))}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function IssueRecord({ token, issueId }: { token: string; issueId: string }) {
  const { data, error } = useResource<{ issue: IssueDetail }>(token, `/api/issues/${issueId}`);
  if (error) return <ErrorNote message={error} />;
  if (!data) return <Skeleton />;
  const issue = data.issue;
  return (
    <div className="pf-record">
      <div className="pf-record-head">
        <div><p className="eyebrow">Issue #{issue.number} · Zone {issue.zone}{issue.asset ? ` · ${issue.asset.name}` : ""}</p><h3>{issue.title}</h3></div>
        <StatusBadge status={issue.status} />
      </div>
      <p>{issue.description}</p>
      {issue.verificationNote && <p className="pf-note">{issue.verificationNote}</p>}
      {issue.impact && (
        <div className="pf-impact-box">
          <div><span>Before</span><strong>{fmt(issue.impact.beforeLpm, 2)} L/min</strong></div>
          <div><span>After</span><strong>{fmt(issue.impact.afterLpm, 2)} L/min</strong></div>
          <div><span>Projected avoided</span><strong>{fmt(issue.impact.dailyL, 0)} L/day</strong></div>
          <div><span>Per year</span><strong>{fmt(issue.impact.annualL / 1000, 1)} m³</strong></div>
          <p className="fine">Projection at {issue.schedule.minutesPerCycle} min × {issue.schedule.cyclesPerDay} cycles/day. {issue.impact.afterLpm > 0 ? "Residual leakage remains and is not counted." : "No leak was measured after the repair."} Not a measured saving at the well.{issue.impact.seeded ? " Demo example record." : ""}</p>
        </div>
      )}
      <div className="pf-grid-2">
        <div>
          <h4>Measurements</h4>
          {issue.measurements.length ? (
            <div className="pf-table-scroll"><table className="pf-table">
              <thead><tr><th>Phase</th><th>Collected</th><th>Rate</th><th>Conditions</th></tr></thead>
              <tbody>{issue.measurements.map(m => (
                <tr key={m.id}><td>{m.phase}</td><td>{m.collectedMl} mL / {m.seconds} s</td><td><strong>{fmt(m.rateLpm, 3)} L/min</strong></td><td className="fine">{m.pressureBar != null ? `${m.pressureBar} bar · ` : ""}pump {m.pumpState} · valve {m.valveState}</td></tr>
              ))}</tbody>
            </table></div>
          ) : <p className="fine">No measurements yet.</p>}
          <h4>Tasks</h4>
          <ul className="pf-plain">{issue.tasks.map(task => <li key={task.id}>#{task.number} {task.title} · {task.status.replace("_", " ")}{task.assignee ? ` · ${task.assignee}` : ""}</li>)}</ul>
        </div>
        <div>
          <h4>History</h4>
          <ol className="pf-history">{issue.history.map((entry, index) => (
            <li key={index}><strong>{entry.status}</strong>{entry.note ? ` — ${entry.note}` : ""}<span className="fine"> {new Date(entry.at).toLocaleString("en-AE", { dateStyle: "medium", timeStyle: "short" })}{entry.actor ? ` · ${entry.actor}` : ""}</span></li>
          ))}</ol>
        </div>
      </div>
    </div>
  );
}

// ---- Tasks --------------------------------------------------------------------------------------

function TasksView({ token, tasks, zones, onChanged, openIssue }: { token: string; tasks: Task[]; zones: Zone[]; onChanged: () => void; openIssue: (id: string) => void }) {
  const [error, setError] = useState<string | null>(null);
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = Object.fromEntries(new FormData(formElement)) as Record<string, string>;
    setError(null);
    try {
      await api("/api/tasks", { token, body: { title: form.title, instructions: form.instructions, zone: form.zone || undefined } });
      formElement.reset();
      onChanged();
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : "Could not create the task."); }
  }
  return (
    <section>
      <ViewHead eyebrow="Field operations" title="Tasks" text="Tasks created from alerts follow their issue's lifecycle. Standalone tasks cover routine checks." />
      <div className="pf-grid-2 pf-grid-wide-left">
        <div className="pf-card">
          <div className="pf-table-scroll"><table className="pf-table">
            <thead><tr><th>#</th><th>Task</th><th>Zone</th><th>Assignee</th><th>Status</th></tr></thead>
            <tbody>{tasks.map(task => (
              <tr key={task.id}>
                <td>{task.number}</td>
                <td>{task.issueId ? <button type="button" className="pf-link" onClick={() => openIssue(task.issueId!)}>{task.title}</button> : task.title}{task.issueStatus && <div><StatusBadge status={task.issueStatus} /></div>}</td>
                <td>{task.zone ?? "—"}</td><td>{task.assignee ?? "Unassigned"}</td><td>{task.status.replace("_", " ")}</td>
              </tr>
            ))}</tbody>
          </table></div>
        </div>
        <form className="pf-card pf-form" onSubmit={create}>
          <h2>New task</h2>
          <label>Title<input name="title" required minLength={3} maxLength={120} placeholder="Check filter B-02 pressure drop" /></label>
          <label>Zone<select name="zone" defaultValue=""><option value="">Farm-wide</option>{zones.map(zone => <option key={zone.code} value={zone.code}>Zone {zone.code} · {zone.crop}</option>)}</select></label>
          <label>Instructions<textarea name="instructions" rows={3} maxLength={1500} /></label>
          <ErrorNote message={error} />
          <button className="pf-button">Create task</button>
        </form>
      </div>
    </section>
  );
}

// ---- Impact & water -----------------------------------------------------------------------------

function ImpactView({ report, budget }: { report: EnvironmentReport | null; budget: WaterBudget | null }) {
  if (!report) return <Skeleton />;
  const maxM3 = Math.max(1, ...(budget?.days ?? []).flatMap(day => [day.plannedM3, day.observedM3 ?? 0]));
  return (
    <section className="pf-print">
      <ViewHead eyebrow="Environmental report" title="Impact ledger"
        text="One row per verified intervention, counted once. Figures are projections of avoided leakage from comparable before/after measurements."
        action={<button type="button" className="pf-ghost pf-no-print" onClick={() => window.print()}><Printer size={16} /> Print report</button>} />
      {report.simulated && <p className="pf-banner">Demo sandbox: telemetry is simulated, and the Zone D record is a labelled demo example. Repairs you verify here are computed from the measurements you enter.</p>}
      <div className="pf-kpis">
        <div className="pf-kpi" data-tone="leaf"><Activity size={18} /><span className="pf-kpi-label">Verified interventions</span><strong>{report.totals.count}</strong></div>
        <div className="pf-kpi" data-tone="water"><Droplets size={18} /><span className="pf-kpi-label">Avoided leakage / day</span><strong>{fmt(report.totals.dailyL, 0)} L</strong></div>
        <div className="pf-kpi" data-tone="water"><Gauge size={18} /><span className="pf-kpi-label">Per 30 days</span><strong>{fmt(report.totals.monthlyL / 1000, 2)} m³</strong></div>
        <div className="pf-kpi" data-tone="leaf"><Leaf size={18} /><span className="pf-kpi-label">Per year (projection)</span><strong>{fmt(report.totals.annualM3, 1)} m³</strong></div>
      </div>
      <div className="pf-card">
        <div className="pf-table-scroll"><table className="pf-table">
          <thead><tr><th>Issue</th><th>Zone</th><th>Before</th><th>After (residual)</th><th>Schedule</th><th>Avoided / day</th><th>Per year</th><th>Verified</th></tr></thead>
          <tbody>{report.verifiedInterventions.map(row => (
            <tr key={row.issueId}>
              <td>#{row.issueNumber} {row.title}{row.seeded && <span className="pf-tag">Demo example</span>}</td><td>{row.zone}</td>
              <td>{fmt(row.beforeLpm, 2)} L/min</td><td>{fmt(row.afterLpm, 2)} L/min</td><td>{row.schedule}</td>
              <td><strong>{fmt(row.dailyL, 0)} L</strong></td><td>{fmt(row.annualM3, 1)} m³</td><td>{new Date(row.verifiedAt).toLocaleDateString("en-AE")}</td>
            </tr>
          ))}</tbody>
        </table></div>
        {!!report.pendingVerification.length && <p className="fine">Pending verification (not counted): {report.pendingVerification.map(item => `#${item.number} Zone ${item.zone} (${item.status})`).join(", ")}</p>}
      </div>
      <div className="pf-grid-2">
        <div className="pf-card">
          <h2><BarChart3 size={18} /> Water budget, last 7 days</h2>
          <div className="pf-bars" role="img" aria-label="Planned versus observed daily irrigation volume">
            {budget?.days.map(day => (
              <div key={day.date} className="pf-bar-day">
                <div className="pf-bar-pair">
                  <span className="pf-bar-planned" style={{ height: `${(day.plannedM3 / maxM3) * 100}%` }} title={`Planned ${fmt(day.plannedM3, 1)} m³`} />
                  <span className="pf-bar-observed" style={{ height: `${((day.observedM3 ?? 0) / maxM3) * 100}%` }} title={`Observed ${fmt(day.observedM3, 1)} m³`} />
                </div>
                <span>{day.label}</span>
              </div>
            ))}
          </div>
          <p className="fine"><span className="pf-key pf-key-planned" /> planned <span className="pf-key pf-key-observed" /> observed · {budget?.method}</p>
        </div>
        <div className="pf-card">
          <h2>Methodology</h2>
          <ul className="pf-plain">{report.methodology.map(line => <li key={line}>{line}</li>)}</ul>
        </div>
      </div>
    </section>
  );
}

// ---- Devices ------------------------------------------------------------------------------------

function DevicesView({ token, devices, zones, onChanged, now }: { token: string; devices: Device[]; zones: Zone[]; onChanged: () => void; now: number }) {
  const [created, setCreated] = useState<{ token: string; name: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function register(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setError(null);
    try {
      const result = await api<{ token: string; device: { name: string } }>("/api/devices", { token, body: { name: form.name, zone: form.zone } });
      setCreated({ token: result.token, name: result.device.name });
      onChanged();
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : "Could not register the device."); }
  }
  async function revoke(id: string) {
    await api(`/api/devices/${id}`, { method: "DELETE", token }).catch(() => undefined);
    onChanged();
  }
  const curl = created && `curl -X POST ${API_URL}/api/ingest \\\n  -H "Content-Type: application/json" \\\n  -H "X-Device-Token: ${created.token}" \\\n  -d '{"readings":[{"metric":"flow","value":21.8},{"metric":"pressure","value":2.35}]}'`;
  return (
    <section>
      <ViewHead eyebrow="Connected sensors" title="Devices" text="Register an ESP32 flow node or a ThingsBoard rule-chain webhook. Device readings are labelled as device data and run through the same detection rules." />
      <div className="pf-grid-2">
        <form className="pf-card pf-form" onSubmit={register}>
          <h2><KeyRound size={18} /> Register a device</h2>
          <label>Name<input name="name" required minLength={2} maxLength={60} placeholder="ESP32 flow node, Zone B" /></label>
          <label>Zone<select name="zone" required>{zones.map(zone => <option key={zone.code} value={zone.code}>Zone {zone.code} · {zone.crop}</option>)}</select></label>
          <ErrorNote message={error} />
          <button className="pf-button">Create device token</button>
          {created && curl && (
            <div className="pf-token">
              <p><strong>{created.name}</strong>: copy this token now. It is shown only once.</p>
              <code>{created.token}</code>
              <pre>{curl}</pre>
            </div>
          )}
        </form>
        <div className="pf-card">
          <h2>Registered devices</h2>
          {devices.length ? (
            <div className="pf-table-scroll"><table className="pf-table">
              <thead><tr><th>Device</th><th>Zone</th><th>Token</th><th>Last seen</th><th /></tr></thead>
              <tbody>{devices.map(device => (
                <tr key={device.id}><td>{device.name}</td><td>{device.zone}</td><td><code>{device.tokenHint}</code></td><td>{ago(device.lastSeenAt, now)}</td>
                  <td><button type="button" className="pf-icon-button" aria-label={`Revoke ${device.name}`} onClick={() => revoke(device.id)}><Trash2 size={15} /></button></td></tr>
              ))}</tbody>
            </table></div>
          ) : <div className="pf-empty-art">
            <Image src="/images/3d/equipment-gateway.webp" alt="" width={640} height={480} sizes="160px" />
            <p className="fine">No devices yet. See <code>hardware/esp32-flow-node</code> in the repository for a YF-S201 flow sensor and pressure transducer sketch.</p>
          </div>}
        </div>
      </div>
    </section>
  );
}

// ---- Simulation ---------------------------------------------------------------------------------

const scenarios = [
  { type: "leak", label: "Pipe leak", text: "Flow rises, pressure falls" },
  { type: "blockage", label: "Blockage", text: "Flow falls, pressure rises" },
  { type: "low_moisture", label: "Low moisture", text: "Root-zone moisture drops" },
  { type: "high_ec", label: "Rising EC", text: "Soil EC climbs" },
  { type: "sensor_fault", label: "Sensor fault", text: "Flow channel stops reporting" },
  { type: "normal", label: "Restore normal", text: "Clear the condition" },
];

function SimulationView({ token, zones }: { token: string; zones: Zone[] }) {
  const [zone, setZone] = useState("A");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function inject(type: string) {
    setError(null);
    try {
      const result = await api<{ unfoldsOverSeconds: number }>("/api/sim/scenario", { token, body: { zone, type } });
      setMessage(type === "normal" ? `Zone ${zone} restored to normal conditions.` : `Injected into Zone ${zone}. Watch the twin and alerts: it develops over about ${result.unfoldsOverSeconds} seconds.`);
    } catch (caught) { setError(caught instanceof ApiError ? caught.message : "Could not inject the scenario."); }
  }
  return (
    <section>
      <ViewHead eyebrow="Demo controls" title="Simulation" text="Inject a condition into a zone of this sandbox. The simulator changes the generated telemetry; the detection engine, alerts and workflow respond exactly as they would to device data." />
      <div className="pf-card">
        <div className="pf-zone-picker" role="radiogroup" aria-label="Zone">
          {zones.map(item => (
            <button key={item.code} type="button" role="radio" aria-checked={zone === item.code} onClick={() => setZone(item.code)}>
              <strong>{item.code}</strong><span>{item.simulation?.condition && item.simulation.condition !== "normal" ? item.simulation.condition.replace("_", " ") : item.crop}</span>
            </button>
          ))}
        </div>
        <div className="pf-scenarios">
          {scenarios.map(item => (
            <button key={item.type} type="button" className={item.type === "normal" ? "pf-scenario pf-scenario-reset" : "pf-scenario"} onClick={() => inject(item.type)}>
              {item.type === "normal" ? <RefreshCw size={18} /> : <FlaskConical size={18} />}<strong>{item.label}</strong><span>{item.text}</span>
            </button>
          ))}
        </div>
        {message && <p className="pf-banner" role="status">{message}</p>}
        <ErrorNote message={error} />
        <p className="fine">Repairs also affect the simulation: when a worker marks a repair complete, the simulated condition in that zone clears and the alert auto-resolves after readings stay normal.</p>
      </div>
    </section>
  );
}
