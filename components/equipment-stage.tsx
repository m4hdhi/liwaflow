"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, Droplets, Gauge, Plug, Sprout, Waves } from "lucide-react";
import { equipment } from "../lib/farm";
import type { Stage } from "../lib/three/farm-kit";

const items = [
  { key: "flow", name: "Water meter", text: "How much water goes in.", Icon: Droplets },
  { key: "pressure", name: "Pressure sensor", text: "A drop can mean a leak.", Icon: Gauge },
  { key: "soil", name: "Soil probe", text: "Too dry, or too salty?", Icon: Sprout },
  { key: "tank", name: "Tank level", text: "How much water is left.", Icon: Waves },
  { key: "gateway", name: "Connection box", text: "Sends every reading.", Icon: Plug },
] as const;

export function EquipmentStage() {
  const [selected, setSelected] = useState(0);
  const [drawn, setDrawn] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const current = useRef(0);
  const stage = useRef<Stage | undefined>(undefined);
  const item = items[selected];
  const example = equipment.find(entry => entry.key === item.key);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let closed = false;
    // The models load only when this part of the page is close.
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      void (async () => {
        const [{ mountStage }, { createEquipment, studioReflections }] = await Promise.all([import("../lib/three/farm-kit"), import("../lib/three/equipment")]);
        if (closed) return;
        stage.current = mountStage(element, createEquipment(() => current.current), {
          fov: 25, sun: [-5, 9, 7], sunColor: 0xfff0d8, shadowSize: 30, drag: true, reflections: studioReflections,
          shift: aspect => aspect > 1.5 ? { x: 0.16, y: -0.03, zoom: 1 } : { x: 0, y: 0.03, zoom: Math.min(1, aspect * 0.86) },
          onReady: () => setDrawn(true),
        });
      })();
    }, { rootMargin: "500px" });
    near.observe(element);
    return () => { closed = true; near.disconnect(); stage.current?.dispose(); stage.current = undefined; };
  }, []);

  useEffect(() => { current.current = selected; stage.current?.refresh(); }, [selected]);
  const move = (by: number) => setSelected(value => (value + by + items.length) % items.length);

  return <div className="equipment-stage" data-drawn={drawn}>
    <canvas ref={canvas} role="img" aria-label={`3D model: ${item.name}`} />
    <div className="equipment-info" aria-live="polite">
      <h3>{item.name}</h3>
      <p>{item.text}</p>
      {example && <a className="inline-link" href={example.url}>Example: {example.model} <ArrowUpRight size={14} /></a>}
      <div className="equipment-arrows">
        <button type="button" onClick={() => move(-1)} aria-label="Previous equipment"><ChevronLeft size={20} /></button>
        <button type="button" onClick={() => move(1)} aria-label="Next equipment"><ChevronRight size={20} /></button>
      </div>
    </div>
    <div className="equipment-tabs" role="group" aria-label="Choose equipment">
      {items.map(({ key, name, Icon }, index) => <button type="button" key={key} aria-pressed={index === selected} onClick={() => setSelected(index)}>
        <Icon size={18} aria-hidden="true" /><span>{name}</span>
      </button>)}
    </div>
  </div>;
}
