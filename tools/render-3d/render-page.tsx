"use client";

/**
 * Still-picture renderer for the public site. Not part of the site or its build.
 *
 * It draws one frame of the site's own three.js models (lib/three, plus ./props) at 2x into a transparent
 * canvas, and lists where each labelled point lands as a share of the picture, so buttons can sit on top.
 *
 * To use it: temporarily add app/render-3d/page.tsx containing
 *   export { default } from "../../tools/render-3d/render-page";
 * run `npm run dev`, open /render-3d/?shot=<name> in a browser with device scale 2, save the #shot canvas
 * as a transparent PNG (for example a Playwright element screenshot with omitBackground), convert it with
 * `cwebp -q 62..80 -alpha_q 50..80 -m 6` into public/images/3d/, copy the reported points into the component,
 * then delete app/render-3d again so the route never ships.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { zones as previewZones } from "../../lib/farm";
import type { CameraView, FarmScene } from "../../lib/three/farm-kit";
import type { TwinState } from "../../lib/three/zone-twin";

type Shot = {
  width: number;
  height: number;
  fov: number;
  zoom?: number;
  sun?: THREE.Vector3Tuple;
  sunColor?: number;
  exposure?: number;
  shadowSize?: number;
  reflections?: boolean;
  camera?: CameraView;
  build: () => Promise<FarmScene & { shadowSize?: number }>;
  /** Labelled points to report, as [name, point]. */
  points?: (scene: FarmScene) => [string, THREE.Vector3][];
};

const equipmentKinds = ["flow", "pressure", "soil", "tank", "gateway"] as const;

const previewState: TwinState = {
  statuses: { A: "normal", B: "issue", C: "alert", D: "normal", E: "issue", F: "normal", G: "issue", H: "stale" },
  selected: null,
  workers: [{ id: "w1", name: "Worker", zone: "C" }, { id: "w2", name: "Worker", zone: "F" }],
  pumpRunning: true,
  closedValves: [],
};

const shots: Record<string, Shot> = {
  "farm-map": {
    width: 800, height: 500, fov: 26, exposure: 1.18,
    build: async () => {
      const { createZoneTwin } = await import("../../lib/three/zone-twin");
      return createZoneTwin(previewZones.map(zone => ({ code: zone.id, crop: zone.crop })), () => previewState);
    },
    camera: { from: [0.8, 17.2, 12.6], at: [0.8, -0.8, -0.6] }, zoom: 0.68,
    // The middle of each plot, from the zone label point the twin already has.
    points: scene => previewZones.map(zone => {
      const tag = scene.anchors?.[`zone-${zone.id}`];
      return [zone.id, tag ? tag.clone().add(new THREE.Vector3(0.9, -1.75, 0.2)) : new THREE.Vector3()];
    }),
  },
  "water-farm": {
    width: 800, height: 452, fov: 28, exposure: 1.16,
    build: async () => {
      const { createWaterFarm } = await import("../../lib/three/water-farm");
      return createWaterFarm(() => 1);
    },
    camera: { from: [-8.5, 12.5, 21], at: [0.2, -0.2, 1.4] },
    // Source tank, main-line meter, pressure near the joint, a soil post, the gateway mast and the worker.
    points: () => [
      ["source", new THREE.Vector3(-8.1, 1.3, 0)], ["flow", new THREE.Vector3(-5.2, 0.25, 4.35)],
      ["pressure", new THREE.Vector3(1.9, 0.3, 4.35)], ["soil", new THREE.Vector3(-0.28, 0.66, 3.62)],
      ["gateway", new THREE.Vector3(8.2, 1.75, 2.7)], ["worker", new THREE.Vector3(4.6, 0.5, 5)],
    ],
  },
  ...Object.fromEntries(equipmentKinds.map((kind, index): [string, Shot] => [`equipment-${kind}`, {
    width: 320, height: 240, fov: 25, sun: [-5, 9, 7], sunColor: 0xfff0d8, shadowSize: 30, reflections: true, exposure: 1.14,
    build: async () => {
      const { createEquipment } = await import("../../lib/three/equipment");
      return createEquipment(() => index);
    },
  }])),
  "soil-slice": {
    width: 560, height: 380, fov: 28, exposure: 1.15,
    build: async () => (await import("./props")).createSoilSlice(),
    points: scene => Object.entries((scene as FarmScene & { points?: Record<string, THREE.Vector3> }).points ?? {}),
  },
  worker: {
    width: 360, height: 300, fov: 24, exposure: 1.15,
    build: async () => (await import("./props")).createWorkerProp(),
  },
};

export default function RenderPage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [report, setReport] = useState("");

  useEffect(() => {
    if (!canvas.current) return;
    const name = new URLSearchParams(window.location.search).get("shot") ?? "farm-map";
    const shot = shots[name];
    let renderer: THREE.WebGLRenderer | undefined;
    void (async () => {
      if (!shot) { setReport(JSON.stringify({ error: `Unknown shot. Try: ${Object.keys(shots).join(", ")}` })); return; }
      const scene = await shot.build();
      const element = canvas.current!;
      renderer = new THREE.WebGLRenderer({ canvas: element, antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(2);
      renderer.setSize(shot.width, shot.height);
      renderer.setClearAlpha(0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = shot.exposure ?? 1.12;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      const world = new THREE.Scene();
      world.add(new THREE.HemisphereLight(0xe4f3f0, 0xb98a55, 1.5));
      const sun = new THREE.DirectionalLight(shot.sunColor ?? 0xffdfae, 3.4);
      sun.position.set(...(shot.sun ?? [-9, 13, 7]));
      sun.castShadow = true;
      sun.shadow.mapSize.setScalar(4096);
      sun.shadow.radius = 5;
      sun.shadow.normalBias = 0.03;
      const reach = shot.shadowSize ?? scene.shadowSize ?? 13;
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 50 });
      world.add(sun, scene.root);
      if (shot.reflections) {
        const { studioReflections } = await import("../../lib/three/equipment");
        world.environment = studioReflections(renderer);
        world.environmentIntensity = 0.55;
      }

      const camera = new THREE.PerspectiveCamera(shot.fov, shot.width / shot.height, 1, 120);
      const view = shot.camera ?? scene.view();
      camera.position.set(...view.from);
      camera.lookAt(new THREE.Vector3(...view.at));
      camera.zoom = shot.zoom ?? 1;
      camera.updateProjectionMatrix();
      // A few still frames so every part settles where it belongs.
      for (let frame = 0; frame < 4; frame++) {
        scene.update({ time: 2 + frame * 0.016, delta: 0.016, still: true });
        renderer.render(world, camera);
      }
      const points = Object.fromEntries((shot.points?.(scene) ?? []).map(([key, point]) => {
        const at = point.clone().project(camera);
        return [key, { x: +(((at.x + 1) / 2) * 100).toFixed(1), y: +(((1 - at.y) / 2) * 100).toFixed(1) }];
      }));
      setReport(JSON.stringify({ shot: name, width: shot.width * 2, height: shot.height * 2, points }));
    })();
    return () => renderer?.dispose();
  }, []);

  return <main style={{ padding: 24, background: "transparent" }}>
    <style>{"html, body { background: transparent !important; }"}</style>
    <canvas id="shot" ref={canvas} />
    <pre id="report" data-done={report ? "true" : "false"}>{report}</pre>
  </main>;
}
