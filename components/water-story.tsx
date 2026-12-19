"use client";

import { ArrowDown, ArrowUpRight, Check, Droplets, Gauge, Radio, TriangleAlert, Wrench } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { leakScenario } from "../lib/intelligence";
import { calculateImpact, referenceScenario } from "../lib/impact";
import type { Stage } from "../lib/three/farm-kit";

const [flow, pressure] = leakScenario.readings;
const saving = calculateImpact(referenceScenario);
const steps = [
  { title: "Watch", text: "Sensors read every zone." },
  { title: "Spot", text: "Flow up, pressure down: a possible leak." },
  { title: "Fix", text: "Measure, repair, measure again." },
  { title: "Prove", text: "See the projected water saving." },
];

export function WaterStory() {
  const [step, setStep] = useState(0);
  const [drawn, setDrawn] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bars = useRef<HTMLDivElement>(null);
  const current = useRef(0);
  const stage = useRef<Stage | undefined>(undefined);

  useEffect(() => {
    let closed = false;
    void (async () => {
      const [{ mountStage }, { createWaterFarm }] = await Promise.all([import("../lib/three/farm-kit"), import("../lib/three/water-farm")]);
      if (closed || !canvas.current) return;
      stage.current = mountStage(canvas.current, createWaterFarm(() => current.current), {
        fov: 24,
        shift: aspect => aspect > 1.15 ? { x: 0.19, y: -0.01, zoom: Math.min(1, aspect / 1.6) } : { x: 0, y: 0.06, zoom: Math.min(0.92, aspect * 0.98) },
        onReady: () => setDrawn(true),
      });
    })();
    return () => { closed = true; stage.current?.dispose(); stage.current = undefined; };
  }, []);

  // The hero stays pinned while the visitor scrolls through its track: each quarter of the scroll shows one step.
  useEffect(() => {
    const track = canvas.current?.closest<HTMLElement>(".hero-track");
    if (!track) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = track.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const progress = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 0;
      const raw = progress * steps.length;
      const next = Math.min(steps.length - 1, Math.floor(raw));
      bars.current?.style.setProperty("--fill", String(Math.min(1, raw - next)));
      setStep(next);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); };
  }, []);

  useEffect(() => {
    current.current = step;
    stage.current?.refresh();
  }, [step]);

  // Scroll to a step, or past the hero after the last one.
  const goTo = (index: number) => {
    const track = canvas.current?.closest<HTMLElement>(".hero-track");
    if (!track) return;
    const top = track.getBoundingClientRect().top + window.scrollY;
    const total = track.offsetHeight - window.innerHeight;
    const target = index >= steps.length ? top + track.offsetHeight : top + total * ((index + 0.2) / steps.length);
    window.scrollTo({ top: target, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  return <>
    <div className="story-stage" data-step={step} data-drawn={drawn}>
      <Image className="story-poster" src="/images/oasis.webp" alt="" fill preload sizes="100vw" />
      <canvas ref={canvas} role="img" aria-label="3D model of a date farm. Pipes carry groundwater to eight zones, one joint leaks, a worker repairs it, and a column shows the projected saving." />
      <div className="story-tags" aria-hidden="true">
        <span data-anchor="sensors" data-show="0"><b><Radio size={14} />Sensor</b></span>
        <span data-anchor="groundwater" data-show="0"><b><Droplets size={14} />Groundwater</b></span>
        <span data-anchor="flow" data-show="1"><b className="warn"><TriangleAlert size={14} />Flow {flow.samples.at(-1)} {flow.unit} ↑</b></span>
        <span data-anchor="pressure" data-show="1"><b className="warn"><Gauge size={14} />Pressure {pressure.samples.at(-1)} {pressure.unit} ↓</b></span>
        <span data-anchor="repair" data-show="2"><b><Wrench size={14} />{referenceScenario.before} → {referenceScenario.after} L/min</b></span>
        <span data-anchor="saved" data-show="3"><b className="good"><Check size={15} />{saving.error ? "" : `${Math.round(saving.daily)} L a day`}<small>projected</small></b></span>
      </div>
    </div>
    <div className="hero-content wrap">
      <h1>Protect<br />every drop.</h1>
      <p className="hero-copy">LiwaFlow finds leaks on date farms, guides the repair and shows the water saved.</p>
      <div className="actions">
        <Link className="button primary" href="/app/">Try the live demo <ArrowUpRight size={19} /></Link>
        <a className="button secondary" href="#equipment">See how it works <ArrowDown size={17} /></a>
      </div>
    </div>
    <div className="story-steps wrap" ref={bars}>
      <button type="button" className="story-play" onClick={() => goTo(step + 1)} aria-label={step < steps.length - 1 ? `Next step: ${steps[step + 1].title}` : "Continue down the page"}>
        <ArrowDown size={17} />
      </button>
      <ol>
        {steps.map(({ title, text }, index) => <li key={title}>
          <button type="button" aria-pressed={step === index} data-done={index < step} onClick={() => goTo(index)}>
            <i aria-hidden="true"><em /></i>
            <strong>{index + 1}. {title}</strong><span>{text}</span>
          </button>
        </li>)}
      </ol>
      <p className="story-note">Scroll to follow the four steps. 3D model of a fictional farm. Values are simulated.</p>
    </div>
  </>;
}
