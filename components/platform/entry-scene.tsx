"use client";

import { Check, Droplets, Gauge, Radio, TriangleAlert, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { calculateImpact, referenceScenario } from "../../lib/impact";
import { leakScenario } from "../../lib/intelligence";
import type { Stage } from "../../lib/three/farm-kit";

const [flow, pressure] = leakScenario.readings;
const saving = calculateImpact(referenceScenario);

/** The demo farm from the home page, framed for the platform entry. `step` 0–3: watch, spot, fix, prove. */
export function EntryScene({ step }: { step: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef(step);
  const stage = useRef<Stage | undefined>(undefined);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    let closed = false;
    void (async () => {
      const [{ mountStage }, { createWaterFarm }] = await Promise.all([import("../../lib/three/farm-kit"), import("../../lib/three/water-farm")]);
      if (closed || !canvas.current) return;
      stage.current = mountStage(canvas.current, createWaterFarm(() => current.current), {
        fov: 24,
        shift: aspect => ({ x: 0, y: 0.02, zoom: aspect > 1.15 ? Math.min(1.05, aspect / 1.5) : Math.min(0.95, aspect * 1.02) }),
        onReady: () => setDrawn(true),
      });
    })();
    return () => { closed = true; stage.current?.dispose(); stage.current = undefined; };
  }, []);

  useEffect(() => {
    current.current = step;
    stage.current?.refresh();
  }, [step]);

  return (
    <div className="pf-scene" data-step={step} data-drawn={drawn}>
      <canvas ref={canvas} role="img" aria-label="3D model of a fictional date farm. Sensors watch eight zones, one joint leaks, a worker repairs it, and a column shows the projected saving." />
      <div className="story-tags" aria-hidden="true">
        <span data-anchor="sensors" data-show="0"><b><Radio size={14} />Sensor</b></span>
        <span data-anchor="groundwater" data-show="0"><b><Droplets size={14} />Groundwater</b></span>
        <span data-anchor="flow" data-show="1"><b className="warn"><TriangleAlert size={14} />Flow {flow.samples.at(-1)} {flow.unit} ↑</b></span>
        <span data-anchor="pressure" data-show="1"><b className="warn"><Gauge size={14} />Pressure {pressure.samples.at(-1)} {pressure.unit} ↓</b></span>
        <span data-anchor="repair" data-show="2"><b><Wrench size={14} />{referenceScenario.before} → {referenceScenario.after} L/min</b></span>
        <span data-anchor="saved" data-show="3"><b className="good"><Check size={15} />{saving.error ? "" : `${Math.round(saving.daily)} L a day`}<small>projected</small></b></span>
      </div>
    </div>
  );
}
