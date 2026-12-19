"use client";

import { AlertTriangle, CheckCircle2, CircleDashed, UserRound, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { plotStatusLabel, type PlotStatus } from "../../lib/farm-layout";
import type { Stage } from "../../lib/three/farm-kit";
import type { TwinState, TwinWorker } from "../../lib/three/zone-twin";

export const statusIcon = (status: PlotStatus, size = 13) =>
  status === "alert" ? <AlertTriangle size={size} aria-hidden="true" />
    : status === "issue" ? <Wrench size={size} aria-hidden="true" />
      : status === "stale" ? <CircleDashed size={size} aria-hidden="true" />
        : <CheckCircle2 size={size} aria-hidden="true" />;

/** True when the browser can draw WebGL. Checked once, in the browser only. */
let webgl: boolean | undefined;
export function hasWebGL() {
  if (webgl === undefined) {
    try {
      const canvas = document.createElement("canvas");
      webgl = !!(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
    } catch { webgl = false; }
  }
  return webgl;
}

type Props = {
  zones: { code: string; crop: string; status: PlotStatus }[];
  workers: TwinWorker[];
  selected: string | null;
  onSelect: (code: string) => void;
  pumpRunning: boolean;
  closedValves: string[];
  onUnavailable: () => void;
};

/** The live zones as a 3D farm. three.js loads only when this view opens; the renderer is disposed on unmount. */
export function FarmTwin3D({ zones, workers, selected, onSelect, pumpRunning, closedValves, onUnavailable }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | undefined>(undefined);
  const targets = useRef<import("three").Object3D[]>([]);
  const twin = useRef<TwinState>({ statuses: {}, selected: null, workers: [], pumpRunning: true, closedValves: [] });
  const layout = useRef(zones);
  const handlers = useRef({ onSelect, onUnavailable });
  const [drawn, setDrawn] = useState(false);
  const layoutKey = zones.map(zone => `${zone.code}:${zone.crop}`).join("|");

  useEffect(() => {
    twin.current = { statuses: Object.fromEntries(zones.map(zone => [zone.code, zone.status])), selected, workers, pumpRunning, closedValves };
    layout.current = zones;
    handlers.current = { onSelect, onUnavailable };
    stage.current?.refresh();
  });

  useEffect(() => {
    let closed = false;
    void (async () => {
      const [{ mountStage }, { createZoneTwin }] = await Promise.all([import("../../lib/three/farm-kit"), import("../../lib/three/zone-twin")]);
      if (closed || !canvas.current) return;
      const scene = createZoneTwin(layout.current, () => twin.current);
      targets.current = scene.targets;
      stage.current = mountStage(canvas.current, scene, {
        fov: 26, drag: true, shadowSize: scene.shadowSize,
        shift: aspect => ({ x: 0, y: aspect < 1.3 ? 0.08 : 0, zoom: Math.min(1, aspect / (aspect < 1.3 ? 1.62 : 1.85)) }),
        onReady: () => setDrawn(true),
      });
      if (!stage.current) handlers.current.onUnavailable();
    })();
    return () => { closed = true; stage.current?.dispose(); stage.current = undefined; setDrawn(false); };
  }, [layoutKey]);

  // A click that did not drag selects the plot under the pointer.
  const down = useRef<{ x: number; y: number } | null>(null);
  const zoneAt = (event: React.PointerEvent | React.MouseEvent) => {
    const hit = stage.current?.pick(event.clientX, event.clientY, targets.current);
    return (hit?.userData.zone as string | undefined) ?? null;
  };

  return (
    <div className="pf-t3" data-drawn={drawn}>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`3D model of the farm with ${zones.length} zones. ${zones.filter(zone => zone.status !== "normal").map(zone => `Zone ${zone.code}: ${plotStatusLabel[zone.status]}`).join(". ") || "All zones normal"}. Use the zone buttons below to open a zone.`}
        onPointerDown={event => { down.current = { x: event.clientX, y: event.clientY }; }}
        onClick={event => {
          const start = down.current;
          if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) return;
          const code = zoneAt(event);
          if (code) handlers.current.onSelect(code);
        }}
        onPointerMove={event => {
          if (event.pointerType !== "mouse" || event.buttons) return;
          event.currentTarget.style.cursor = zoneAt(event) ? "pointer" : "grab";
        }}
      />
      {!drawn && <div className="pf-t3-loading" aria-hidden="true">Building the 3D farm…</div>}
      <div className="pf-t3-tags" aria-hidden="true">
        {zones.map(zone => (
          <span key={zone.code} className="pf-t3-tag" data-anchor={`zone-${zone.code}`}>
            <b className={`pf-t3-chip pf-t3-${zone.status}${selected === zone.code ? " pf-t3-chip-on" : ""}`}>{statusIcon(zone.status, 12)}{zone.code}</b>
          </span>
        ))}
        {workers.map(worker => (
          <span key={worker.id} className="pf-t3-tag" data-anchor={`worker-${worker.id}`}>
            <b className="pf-t3-person"><UserRound size={11} />{worker.name}</b>
          </span>
        ))}
      </div>
    </div>
  );
}
