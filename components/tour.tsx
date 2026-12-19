"use client";

import {
  ArrowLeft, ArrowRight, Bell, Building2, ChevronDown, ClipboardCheck, Compass, Droplets, FlaskConical, Gauge,
  LayoutDashboard, Leaf, SlidersHorizontal, Smartphone, Sprout, TriangleAlert, Users, Wrench, X,
} from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  findStep, progressLabel, readTourChoice, saveTourChoice, tourStartKey,
  type FrameKind, type TourId, type TourStep, type TourWelcome,
} from "../lib/tour";

const tourEvent = "liwaflow:tour";
const tourEndEvent = "liwaflow:tour-end";
const gap = 10;

/** Starts a tour mounted on the current page. */
export function startTour(id: TourId) {
  window.dispatchEvent(new CustomEvent<TourId>(tourEvent, { detail: id }));
}

/** Closes a running tour as finished, for example after a button on its last step. */
export function endTour(id: TourId) {
  window.dispatchEvent(new CustomEvent<TourId>(tourEndEvent, { detail: id }));
}

export function TourButton({ tour, className, label, children, onClick }: {
  tour: TourId; className?: string; label?: string; children: ReactNode; onClick?: () => void;
}) {
  return <button type="button" className={className} aria-label={label} onClick={() => { onClick?.(); startTour(tour); }}>{children}</button>;
}

type Rect = { top: number; left: number; width: number; height: number };
type Phase = "idle" | "welcome" | "step";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isPhone = () => window.matchMedia("(max-width: 760px)").matches;
const storage = () => { try { return window.localStorage; } catch { return undefined; } };

function visibleTarget(step: TourStep): HTMLElement | null {
  for (const selector of step.target ?? []) {
    const element = document.querySelector<HTMLElement>(selector);
    if (element && element.getClientRects().length > 0) return element;
  }
  return null;
}
const available = (step: TourStep) => !step.target || visibleTarget(step) !== null;

function focusable(root: HTMLElement) {
  return [...root.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])")];
}

/**
 * One reusable guided tour: an optional first-visit welcome, then steps that scroll to a part of the page,
 * dim the rest with a moving cut-out and explain it in a small card with an animated frame.
 */
export function GuidedTour({ id, steps, welcome, offer, offerAfter, scroll = "section", finale }: {
  id: TourId;
  steps: readonly TourStep[];
  welcome: TourWelcome;
  /** Offer the welcome on the first visit. */
  offer: boolean;
  /** Wait for this element before offering, for example the drawn hero. */
  offerAfter?: string;
  /** "section": scroll the page so the target sits in view; "nearest": scroll only as needed, also sideways. */
  scroll?: "section" | "nearest";
  /** Extra buttons on the last step; they can call endTour(id). */
  finale?: ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [index, setIndex] = useState(0);
  const [hole, setHole] = useState<Rect | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const textId = useId();

  const begin = useCallback(() => {
    const first = findStep(steps, 0, 1, available);
    if (first < 0) return;
    if (!returnFocus.current && document.activeElement instanceof HTMLElement && document.activeElement !== document.body) returnFocus.current = document.activeElement;
    setIndex(first);
    setPhase("step");
  }, [steps]);

  const close = useCallback((choice: "done" | "skipped") => {
    saveTourChoice(storage(), id, choice);
    setPhase("idle");
    setHole(null);
    const back = returnFocus.current;
    returnFocus.current = null;
    if (back?.isConnected) back.focus({ preventScroll: true });
  }, [id]);

  const go = useCallback((from: number, direction: 1 | -1) => {
    const next = findStep(steps, from, direction, available);
    if (next >= 0) setIndex(next);
    else if (direction === 1) close("done");
  }, [steps, close]);

  // First visit: offer the welcome; a restart request (event, ?tour=1 or a flag from /app/) starts at once.
  useEffect(() => {
    const listener = (event: Event) => { if ((event as CustomEvent<TourId>).detail === id) begin(); };
    const ended = (event: Event) => { if ((event as CustomEvent<TourId>).detail === id) close("done"); };
    window.addEventListener(tourEvent, listener);
    window.addEventListener(tourEndEvent, ended);
    // Read the request now, but only clear it when the tour starts, so a re-run effect still sees it.
    let requested = false;
    try {
      requested = (id === "home" && new URL(window.location.href).searchParams.get("tour") === "1") || window.sessionStorage.getItem(tourStartKey) === id;
    } catch { /* Storage blocked. */ }
    const consume = () => {
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has("tour")) {
          url.searchParams.delete("tour");
          window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
        }
        if (window.sessionStorage.getItem(tourStartKey) === id) window.sessionStorage.removeItem(tourStartKey);
      } catch { /* Storage blocked. */ }
      begin();
    };
    let timer = 0;
    const started = performance.now();
    const wait = (then: () => void, delay: number) => {
      const check = () => {
        const ready = !offerAfter || document.querySelector(offerAfter) || performance.now() - started > 4000;
        timer = window.setTimeout(ready ? then : check, ready ? delay : 200);
      };
      check();
    };
    if (requested) wait(consume, 400);
    else if (offer && !readTourChoice(storage(), id)) wait(() => setPhase(current => (current === "idle" ? "welcome" : current)), 1000);
    return () => { window.removeEventListener(tourEvent, listener); window.removeEventListener(tourEndEvent, ended); window.clearTimeout(timer); };
  }, [id, offer, offerAfter, begin, close]);

  const step = phase === "step" ? steps[index] : undefined;

  // Scroll the target into view, then keep the cut-out on it while the page scrolls or resizes.
  useLayoutEffect(() => {
    if (!step) return;
    const target = visibleTarget(step);
    const behavior: ScrollBehavior = reducedMotion() ? "auto" : "smooth";
    const sheet = () => (isPhone() ? (card.current?.offsetHeight ?? 0) + gap : 0);
    if (target) {
      if (scroll === "nearest") {
        target.scrollIntoView({ block: "nearest", inline: "center", behavior });
      } else {
        const rect = target.getBoundingClientRect();
        const room = window.innerHeight - sheet();
        const offset = rect.height + 32 < room ? (room - rect.height) / 2 : (isPhone() ? 12 : 24);
        window.scrollTo({ top: Math.max(0, rect.top + window.scrollY - offset), behavior });
      }
    }
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (!target?.isConnected) { setHole(null); return; }
      const rect = target.getBoundingClientRect();
      const pad = 8;
      const bottomLimit = window.innerHeight - sheet() - 6;
      const top = Math.max(rect.top - pad, 6);
      const left = Math.max(rect.left - pad, 6);
      const bottom = Math.min(rect.bottom + pad, bottomLimit);
      const right = Math.min(rect.right + pad, document.documentElement.clientWidth - 6);
      setHole({ top, left, width: Math.max(0, right - left), height: Math.max(0, bottom - top) });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const settle = window.setTimeout(measure, 700);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.clearTimeout(settle);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [step, scroll]);

  // Move focus into the card when it opens.
  useEffect(() => {
    if (phase === "idle") return;
    const root = card.current;
    if (!root) return;
    if (phase === "welcome" && document.activeElement && document.activeElement !== document.body) return;
    if (!root.contains(document.activeElement)) (root.querySelector<HTMLElement>("[data-primary]") ?? root).focus({ preventScroll: true });
  }, [phase, index]);

  // Keyboard: Esc skips, arrows move, Tab stays inside the step card.
  useEffect(() => {
    if (phase === "idle") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (event.key === "Escape") { event.preventDefault(); close("skipped"); return; }
      if (phase !== "step") return;
      if (event.key === "ArrowRight") { event.preventDefault(); go(index + 1, 1); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); go(index - 1, -1); }
      else if (event.key === "Tab" && card.current) {
        const items = focusable(card.current);
        if (!items.length) return;
        const first = items[0], last = items[items.length - 1];
        const active = document.activeElement;
        if (!card.current.contains(active)) { event.preventDefault(); first.focus(); }
        else if (event.shiftKey && active === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [phase, index, go, close]);

  if (phase === "idle") return null;

  if (phase === "welcome") {
    return (
      <div ref={card} className="tour-welcome" role="dialog" aria-modal="false" aria-labelledby={titleId} aria-describedby={textId} tabIndex={-1}>
        <button type="button" className="tour-close" onClick={() => close("skipped")} aria-label="Close and skip the tour"><X size={18} /></button>
        <div className="tour-welcome-art" aria-hidden="true"><Compass size={26} /></div>
        <div>
          <h2 id={titleId} className="tour-title">{welcome.title}</h2>
          <p id={textId} className="tour-text">{welcome.text}</p>
          <div className="tour-actions">
            <button type="button" className="tour-primary" data-primary onClick={begin}>{welcome.start} <ArrowRight size={16} /></button>
            <button type="button" className="tour-quiet" onClick={() => close("skipped")}>{welcome.skip}</button>
          </div>
        </div>
      </div>
    );
  }

  if (!step) return null;
  const last = findStep(steps, index + 1, 1, available) < 0;
  const first = findStep(steps, index - 1, -1, available) < 0;
  const centred = !hole;
  const style = hole
    ? { transform: `translate(${hole.left}px, ${hole.top}px)`, width: hole.width, height: hole.height }
    : undefined;

  return (
    <div className="tour-layer" data-centred={centred}>
      <div className="tour-backdrop" aria-hidden="true" />
      <div className="tour-hole" aria-hidden="true" style={style} />
      <div ref={card} className="tour-card" data-side={step.side ?? "right"} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={textId} tabIndex={-1}>
        <button type="button" className="tour-close" onClick={() => close("skipped")} aria-label="Skip the tour"><X size={18} /></button>
        <TourFrame key={step.id} kind={step.frame} />
        <div className="tour-body" key={`${step.id}-body`}>
          <p className="tour-count">{progressLabel(index, steps.length)}</p>
          <h2 id={titleId} className="tour-title">{step.title}</h2>
          <p id={textId} className="tour-text" aria-live="polite">{step.text}</p>
          {last && finale}
        </div>
        <div className="tour-foot">
          <ol className="tour-dots" aria-hidden="true">
            {steps.map((item, dot) => <li key={item.id} data-active={dot === index} data-done={dot < index} />)}
          </ol>
          <div className="tour-nav">
            <button type="button" className="tour-quiet" onClick={() => close("skipped")}>Skip</button>
            <button type="button" className="tour-ghost" onClick={() => go(index - 1, -1)} disabled={first} aria-label="Back"><ArrowLeft size={16} /> <span>Back</span></button>
            <button type="button" className="tour-primary" data-primary onClick={() => go(index + 1, 1)}>{last ? "Finish" : "Next"} {!last && <ArrowRight size={16} />}</button>
          </div>
        </div>
      </div>
    </div>
  );
}

const Pic = ({ src, w, h, className, style }: { src: string; w: number; h: number; className?: string; style?: React.CSSProperties }) =>
  <Image src={src} alt="" width={w} height={h} className={className} style={style} />;

/** A small animated picture for each step. Motion stops with reduced motion. */
function TourFrame({ kind }: { kind: FrameKind }) {
  const tone = {
    film: "water", sensors: "water", twin: "water", phone: "sun", saving: "leaf", ecosystem: "leaf", demo: "deep",
    switcher: "deep", kpis: "water", twin3d: "water", alerts: "coral", workers: "sun", control: "deep", simulation: "coral",
  }[kind];
  return (
    <div className="tour-frame" data-tone={tone} aria-hidden="true">
      {kind === "film" && <><Pic src="/images/leak-at-dawn.webp" w={1536} h={864} className="tour-zoom" /><span className="tour-frame-tag">Illustration</span></>}
      {kind === "sensors" && <div className="tour-row">
        {["flow", "pressure", "soil"].map((name, i) => <Pic key={name} src={`/images/3d/equipment-${name}.webp`} w={640} h={480} className="tour-float" style={{ animationDelay: `${i * -1.1}s` }} />)}
      </div>}
      {kind === "twin" && <><Pic src="/images/3d/farm-map.webp" w={1440} h={900} className="tour-zoom" /><span className="tour-pin" style={{ left: "58%", top: "46%" }} /></>}
      {kind === "phone" && <div className="tour-row">
        <Pic src="/images/3d/worker.webp" w={720} h={600} className="tour-float tour-tall" />
        <Sequence icons={[Gauge, Wrench, ClipboardCheck]} />
      </div>}
      {kind === "saving" && <><div className="tour-row"><Sequence icons={[TriangleAlert, Wrench, Droplets]} /></div><span className="tour-frame-tag tour-tag-leaf">Projected</span></>}
      {kind === "ecosystem" && <><Pic src="/images/3d/water-farm.webp" w={1440} h={814} className="tour-zoom" /><span className="tour-badges"><b><Droplets size={14} /> LiwaFlow</b><b><Sprout size={14} /> Liwa Roots</b></span></>}
      {kind === "demo" && <div className="tour-row"><Sequence icons={[LayoutDashboard, Smartphone, Leaf]} /></div>}
      {kind === "switcher" && <div className="tour-row"><span className="tour-chip tour-float"><Building2 size={18} /> Farm <ChevronDown size={16} /></span></div>}
      {kind === "kpis" && <div className="tour-bars">{[52, 80, 38, 66].map((h, i) => <i key={i} style={{ height: `${h}%`, animationDelay: `${i * 0.12}s` }} />)}</div>}
      {kind === "twin3d" && <><Pic src="/images/3d/water-farm.webp" w={1440} h={814} className="tour-zoom" /><span className="tour-pin" style={{ left: "44%", top: "52%" }} /></>}
      {kind === "alerts" && <div className="tour-row"><span className="tour-icon tour-ring"><Bell size={30} /></span></div>}
      {kind === "workers" && <div className="tour-row"><Pic src="/images/3d/worker.webp" w={720} h={600} className="tour-float tour-tall" /><span className="tour-icon"><Users size={26} /></span></div>}
      {kind === "control" && <div className="tour-row"><span className="tour-icon tour-float"><SlidersHorizontal size={30} /></span><Pic src="/images/3d/equipment-pressure.webp" w={640} h={480} className="tour-float" style={{ animationDelay: "-1.4s" }} /></div>}
      {kind === "simulation" && <div className="tour-row"><Sequence icons={[FlaskConical, Droplets, Bell]} /></div>}
    </div>
  );
}

function Sequence({ icons }: { icons: readonly React.ComponentType<{ size?: number }>[] }) {
  return (
    <span className="tour-sequence">
      {icons.map((Icon, i) => <span key={i} className="tour-icon" style={{ animationDelay: `${i * 0.9}s` }}><Icon size={24} /></span>)}
    </span>
  );
}
