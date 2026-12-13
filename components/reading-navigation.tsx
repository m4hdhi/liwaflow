"use client";

import { List, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const chapters = [
  ["home", "Home"],
  ["solutions", "The problem"],
  ["water-vision", "Research & evidence"],
  ["technology", "Our solution"],
  ["why-liwaflow", "Why LiwaFlow"],
  ["workflow", "How it works"],
  ["platform", "Explore the platform"],
  ["impact", "Environmental impact"],
  ["ecosystem", "Liwa Systems ecosystem"],
  ["pilot-roadmap", "Pilot roadmap"],
] as const;

export function ReadingNavigation() {
  const [position, setPosition] = useState({ progress: 0, active: "home" });
  const [open, setOpen] = useState(false);
  const navigation = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const contents = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const targets = chapters.flatMap(([id]) => {
      const element = document.getElementById(id);
      return element ? [element] : [];
    });
    let frame = 0;
    const update = () => {
      frame = 0;
      const viewport = document.documentElement.clientHeight;
      const range = document.documentElement.scrollHeight - viewport;
      const progress = range > 0 ? Math.round(100 * Math.min(1, Math.max(0, window.scrollY / range))) : 0;
      const current = range > 0 && window.scrollY >= range - 1
        ? targets.at(-1)
        : targets.findLast(target => target.getBoundingClientRect().top <= viewport * 0.35);
      const active = current?.id ?? "home";
      setPosition(value => value.progress === progress && value.active === active ? value : { progress, active });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const revealAnchor = () => {
      const target = document.getElementById(window.location.hash.slice(1));
      let disclosure = target?.parentElement?.closest<HTMLDetailsElement>("details:not([open])");
      if (!target || !disclosure) return;
      while (disclosure) {
        disclosure.open = true;
        disclosure = disclosure.parentElement?.closest<HTMLDetailsElement>("details:not([open])");
      }
      target.scrollIntoView();
    };
    const resize = new ResizeObserver(schedule);
    resize.observe(document.body);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("hashchange", revealAnchor);
    revealAnchor();
    schedule();
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("hashchange", revealAnchor);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const active = contents.current?.querySelector<HTMLAnchorElement>('[aria-current="location"]');
    active?.focus({ preventScroll: true });
    const list = contents.current;
    if (active && list) {
      list.scrollTop += active.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 3;
    }

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !navigation.current?.contains(event.target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus({ preventScroll: true });
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  return <nav ref={navigation} className="reading-navigation" aria-label="Page contents">
    <button ref={trigger} type="button" className="reading-trigger" aria-expanded={open}
      aria-controls="reading-contents" aria-label={`Page contents, ${position.progress}% through the page`}
      onClick={() => setOpen(!open)}>
      {open ? <X size={18} aria-hidden="true" /> : <List size={18} aria-hidden="true" />}
      <span className="reading-track" aria-hidden="true"><span style={{ height: `${position.progress}%` }} /></span>
      <span className="reading-percent" aria-hidden="true">{position.progress}%</span>
    </button>
    <div className="reading-panel" id="reading-contents" hidden={!open}>
      <div className="reading-panel-title"><strong>On this page</strong><span>{position.progress}% through</span></div>
      <ol ref={contents}>
        {chapters.map(([id, label]) => <li key={id}><a href={`#${id}`}
          aria-current={position.active === id ? "location" : undefined}
          onClick={event => {
            if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
            const target = document.getElementById(id);
            if (!target) return;
            if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
            target.focus({ preventScroll: true });
            setOpen(false);
          }}>{label}</a></li>)}
      </ol>
    </div>
  </nav>;
}
