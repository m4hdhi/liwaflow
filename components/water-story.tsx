"use client";

import { ArrowDown, ArrowUpRight, Check, Droplets, Gauge, Pause, Play, Radio, TriangleAlert, Wrench } from "lucide-react";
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
const stepTime = 7000;

export function WaterStory() {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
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
      if (stage.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(true);
    })();
    return () => { closed = true; stage.current?.dispose(); stage.current = undefined; };
  }, []);

  useEffect(() => {
    current.current = step;
    stage.current?.refresh();
    if (!playing) return;
    const timer = setTimeout(() => setStep((step + 1) % steps.length), stepTime);
    return () => clearTimeout(timer);
  }, [step, playing]);

  const toggle = () => { stage.current?.pause(playing); setPlaying(!playing); };
  const choose = (index: number) => { stage.current?.pause(false); setPlaying(false); setStep(index); };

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
    <div className="story-steps wrap">
      <button type="button" className="story-play" onClick={toggle} aria-label={playing ? "Pause the animation" : "Play the animation"}>
        {playing ? <Pause size={17} /> : <Play size={17} />}
      </button>
      <ol>
        {steps.map(({ title, text }, index) => <li key={title}>
          <button type="button" aria-pressed={step === index} onClick={() => choose(index)}>
            <i aria-hidden="true"><em data-running={playing && step === index} style={{ animationDuration: `${stepTime}ms` }} /></i>
            <strong>{index + 1}. {title}</strong><span>{text}</span>
          </button>
        </li>)}
      </ol>
      <p className="story-note">3D model of a fictional farm. Values are simulated.</p>
    </div>
  </>;
}
