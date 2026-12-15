"use client";

import { MessageSquarePlus, X } from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useId, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { api, API_URL, ApiError, parseSession, sessionSnapshot, subscribeSession, type IssueStatus, type Session } from "../../lib/api";

// ---- Hooks --------------------------------------------------------------------------------------

export function useSession(): Session | null {
  const raw = useSyncExternalStore(subscribeSession, sessionSnapshot, () => null);
  return useMemo(() => parseSession(raw), [raw]);
}

const noop = () => () => undefined;
/** False during prerender and hydration, true once running in the browser. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

let clockNow = Date.now();
const clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | null = null;
function subscribeClock(listener: () => void) {
  clockListeners.add(listener);
  if (!clockTimer) clockTimer = setInterval(() => { clockNow = Date.now(); clockListeners.forEach(fn => fn()); }, 1000);
  return () => {
    clockListeners.delete(listener);
    if (!clockListeners.size && clockTimer) { clearInterval(clockTimer); clockTimer = null; }
  };
}
/** A shared one-second clock for "x seconds ago" labels and the stopwatch. */
export const useNow = () => useSyncExternalStore(subscribeClock, () => clockNow, () => 0);

export function useResource<T>(token: string | null | undefined, path: string | null) {
  const [state, setState] = useState<{ data: T | null; error: string | null; path: string | null }>({ data: null, error: null, path: null });
  const load = useCallback(async () => {
    if (!token || !path) return;
    try {
      const data = await api<T>(path, { token });
      setState({ data, error: null, path });
    } catch (error) {
      setState(current => ({ ...current, error: error instanceof ApiError ? error.message : "Something went wrong." }));
    }
  }, [token, path]);
  useEffect(() => { void load(); }, [load]);
  return { data: state.path === path ? state.data : null, error: state.error, reload: load };
}

export type LiveState = "connecting" | "live" | "offline";

/** Workspace server-sent events. Reconnects automatically (EventSource retry). */
export function useLiveEvents(token: string | null | undefined, onEvent: (type: string, data: unknown) => void) {
  const [state, setState] = useState<LiveState>("connecting");
  const handle = useEffectEvent(onEvent);
  useEffect(() => {
    if (!token) return;
    const source = new EventSource(`${API_URL}/api/events?token=${encodeURIComponent(token)}`);
    const types = ["telemetry", "alerts.changed", "issues.changed", "impact.changed", "zones.changed", "activity"];
    const listeners = types.map(type => {
      const listener = (event: MessageEvent) => { try { handle(type, JSON.parse(event.data)); } catch { handle(type, null); } };
      source.addEventListener(type, listener);
      return [type, listener] as const;
    });
    source.addEventListener("ready", () => setState("live"));
    source.onerror = () => setState(source.readyState === EventSource.CLOSED ? "offline" : "connecting");
    return () => {
      listeners.forEach(([type, listener]) => source.removeEventListener(type, listener));
      source.close();
    };
  }, [token]);
  return state;
}

/** Coalesces bursts of events into one reload per key. */
export function useDebouncedReload(reloaders: Record<string, () => unknown>, delay = 500) {
  const pending = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(reloaders);
  useEffect(() => { latest.current = reloaders; });
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  return useCallback((...keys: string[]) => {
    keys.forEach(key => pending.current.add(key));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const due = [...pending.current];
      pending.current.clear();
      due.forEach(key => latest.current[key]?.());
    }, delay);
  }, [delay]);
}

// ---- Small components ---------------------------------------------------------------------------

export function Sparkline({ points, baseline, label, width = 160, height = 40, tone = "normal" }: {
  points: { ts: number; value: number }[]; baseline?: number; label: string; width?: number; height?: number; tone?: "normal" | "alert" | "muted";
}) {
  if (points.length < 2) return <svg className="pf-spark" width={width} height={height} role="img" aria-label={`${label}: not enough data`} />;
  const values = points.map(point => point.value).concat(baseline != null ? [baseline] : []);
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = (index: number) => (index / (points.length - 1)) * (width - 4) + 2;
  const y = (value: number) => height - 3 - ((value - min) / span) * (height - 6);
  const path = points.map((point, index) => `${index ? "L" : "M"}${x(index).toFixed(1)},${y(point.value).toFixed(1)}`).join(" ");
  const last = points.at(-1)!;
  return (
    <svg className={`pf-spark pf-spark-${tone}`} width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img"
      aria-label={`${label}: latest ${last.value}${baseline != null ? `, baseline ${baseline}` : ""}`}>
      {baseline != null && <line x1="0" x2={width} y1={y(baseline)} y2={y(baseline)} className="pf-spark-base" />}
      <path d={path} className="pf-spark-line" />
      <circle cx={x(points.length - 1)} cy={y(last.value)} r="2.6" className="pf-spark-dot" />
    </svg>
  );
}

export function SimBadge({ simulated }: { simulated: boolean }) {
  return simulated
    ? <span className="pf-badge pf-badge-sim" title="Readings in this sandbox are generated by the LiwaFlow simulator, not field sensors.">Simulated telemetry</span>
    : <span className="pf-badge pf-badge-live" title="Readings come from registered devices or manual entries.">Live farm data</span>;
}

export function LiveDot({ state }: { state: LiveState }) {
  const label = state === "live" ? "Live" : state === "connecting" ? "Connecting…" : "Offline";
  return <span className={`pf-live pf-live-${state}`} role="status"><span aria-hidden="true" />{label}</span>;
}

const statusTone: Record<IssueStatus, string> = {
  Reported: "amber", Investigating: "amber", "In repair": "blue", "Awaiting verification": "violet", Verified: "green", "Needs further repair": "red",
};
export const StatusBadge = ({ status }: { status: IssueStatus }) => <span className={`pf-status pf-tone-${statusTone[status]}`}>{status}</span>;
export const SeverityBadge = ({ severity }: { severity: string }) => <span className={`pf-sev pf-sev-${severity}`}>{severity}</span>;

export function Modal({ open, onClose, title, children, wide = false }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog ref={ref} className={wide ? "pf-modal pf-modal-wide" : "pf-modal"} aria-labelledby={titleId} onClose={onClose}
      onClick={event => { if (event.target === ref.current) onClose(); }}>
      <div className="pf-modal-head">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="pf-icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button>
      </div>
      <div className="pf-modal-body">{open && children}</div>
    </dialog>
  );
}

export function ErrorNote({ message }: { message: string | null | undefined }) {
  return message ? <p className="pf-error" role="alert">{message}</p> : null;
}

/** Tester feedback, stored with the workspace for the Milestone 3 user tests. */
export function FeedbackButton({ token, page }: { token: string; page: string }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setState("sending");
    try {
      await api("/api/feedback", { token, body: { rating: rating ?? undefined, message, page } });
      setState("sent");
      setMessage("");
    } catch { setState("error"); }
  }
  return (
    <>
      <button type="button" className="pf-ghost" onClick={() => { setOpen(true); setState("idle"); }} aria-label="Feedback"><MessageSquarePlus size={16} /> <span className="pf-label">Feedback</span></button>
      <Modal open={open} onClose={() => setOpen(false)} title="Send feedback">
        {state === "sent" ? <p>Thank you. Your feedback was saved with this workspace.</p> : (
          <form className="pf-form" onSubmit={submit}>
            <fieldset className="pf-rating">
              <legend>How useful was this?</legend>
              {[1, 2, 3, 4, 5].map(value => (
                <label key={value}><input type="radio" name="rating" checked={rating === value} onChange={() => setRating(value)} /><span>{value}</span></label>
              ))}
            </fieldset>
            <label>What worked, what was confusing?<textarea required rows={4} value={message} onChange={event => setMessage(event.target.value)} /></label>
            {state === "error" && <p className="pf-error">Could not send feedback. Try again.</p>}
            <button className="pf-button" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send feedback"}</button>
          </form>
        )}
      </Modal>
    </>
  );
}
