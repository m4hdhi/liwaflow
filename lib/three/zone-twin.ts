/**
 * The portal's 3D Digital Farm Twin: the farm's live zones as plots in a grid, tinted by status,
 * with the pump house, tank, pipes and the workers placed in the zone of their active task.
 */
import * as THREE from "three";
import { zoneGrid, type PlotStatus } from "../farm-layout";
import {
  desertBlock, glide, mesh, palmGeometry, person, pipe, plantMaterial, scatter, seeded, standard, tuftGeometry,
  type CameraView, type FarmScene, type Spot,
} from "./farm-kit";

export type TwinWorker = { id: string; name: string; zone: string };
export type TwinState = {
  statuses: Record<string, PlotStatus>;
  selected: string | null;
  workers: TwinWorker[];
  pumpRunning: boolean;
  closedValves: string[];
};

const PITCH_X = 3.8;
const PITCH_Z = 3.6;
const BED_W = 3.35;
const BED_D = 2.5;
const statusColor: Record<PlotStatus, number> = { normal: 0x2f9a72, issue: 0xe0a43a, alert: 0xd4513c, stale: 0x98a29e };
const soilColor = new THREE.Color(0xa97a4b);

type Plot = {
  code: string; x: number; z: number; status: PlotStatus | null;
  bed: THREE.MeshStandardMaterial; curb: THREE.MeshStandardMaterial; beacon: THREE.MeshBasicMaterial; light: THREE.Mesh;
};
type Line = { flow: (distance: number) => void; material: THREE.MeshBasicMaterial; zone: string | null; distance: number };
type Figure = { model: ReturnType<typeof person>; phase: number; x: number; z: number; zone: string; anchor: THREE.Vector3 };

const cropKind = (crop: string) =>
  /veg|tomato|cucumber|herb|lettuce|green|fodder|alfalfa|grass/i.test(crop) ? "greens" : /new|young|nursery|seedling/i.test(crop) ? "young" : "palms";

export function createZoneTwin(zones: { code: string; crop: string }[], state: () => TwinState) {
  const root = new THREE.Group();
  const wind = { value: 0 };
  const plants = plantMaterial(wind);
  const random = seeded(17);
  const { cols, rows } = zoneGrid(zones.length);
  const width = cols * PITCH_X;
  const depth = rows * PITCH_Z;
  const gridLeft = -width / 2 + 1.3;
  const gridRight = gridLeft + width;
  const plotX = (col: number) => gridLeft + (col + 0.5) * PITCH_X;
  const plotZ = (row: number) => -depth / 2 + (row + 0.5) * PITCH_Z;

  const dune = (x: number, z: number) => {
    const back = THREE.MathUtils.smoothstep(-z, depth / 2 + 0.6, depth / 2 + 2.7);
    const sides = THREE.MathUtils.smoothstep(Math.abs(x), width / 2 + 2.8, width / 2 + 3.8);
    return back * (0.95 + 0.5 * Math.sin(x * 0.52 + 0.9) + 0.25 * Math.sin(x * 1.25 + z)) + sides * (0.2 + 0.14 * Math.sin(z * 1.1));
  };
  root.add(desertBlock({
    width: width + 7.8, depth: depth + 6.4, height: dune,
    layers: [
      { depth: 0.3, color: 0xdca868 }, { depth: 0.38, color: 0xb97e4b },
      { depth: 0.45, color: 0x8a5a3a }, { depth: 0.6, color: 0x1f8f8a, emissive: 0x27b8ab },
    ],
  }));

  const wet = standard(0x7b5535, { roughness: 1 });
  const steel = standard(0x8fa3a0, { roughness: 0.35, metalness: 0.6 });
  const white = standard(0xf3f0e6, { roughness: 0.5 });
  const tall: Spot[] = [];
  const dates: Spot[] = [];
  const young: Spot[] = [];
  const greens: Spot[] = [];
  const lines: Line[] = [];
  const addPipe = (points: THREE.Vector3Tuple[], radius: number, zone: string | null) => {
    const line = pipe(points, radius);
    lines.push({ flow: line.flow, material: line.material, zone, distance: random() * 2 });
    root.add(line.tube);
  };

  // Zone plots: a bed, drip lines, plants, a kerb and a beacon in the zone's status colour, and a hit box.
  const plots: Plot[] = [];
  const targets: THREE.Object3D[] = [];
  const hitGeometry = new THREE.BoxGeometry(PITCH_X - 0.25, 1.1, BED_D + 0.5);
  const hitMaterial = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  zones.forEach((zone, index) => {
    const x = plotX(index % cols);
    const z = plotZ(Math.floor(index / cols));
    const kind = cropKind(zone.crop);
    const bed = standard(0xa97a4b, { roughness: 1 });
    const bedMesh = mesh(new THREE.BoxGeometry(BED_W, 0.07, BED_D), bed, [x, 0.02, z], false);
    bedMesh.receiveShadow = true;
    root.add(bedMesh);
    const curb = standard(statusColor.normal, { roughness: 0.6 });
    for (const [w, d, dx, dz] of [[BED_W + 0.14, 0.07, 0, BED_D / 2 + 0.035], [BED_W + 0.14, 0.07, 0, -BED_D / 2 - 0.035], [0.07, BED_D, BED_W / 2 + 0.035, 0], [0.07, BED_D, -BED_W / 2 - 0.035, 0]]) {
      root.add(mesh(new THREE.BoxGeometry(w, 0.12, d), curb, [x + dx, 0.06, z + dz], false));
    }
    const rowsInBed = kind === "greens" ? [-0.85, -0.28, 0.28, 0.85] : [-0.62, 0.62];
    for (const line of rowsInBed) {
      const strip = mesh(new THREE.BoxGeometry(3.2, 0.08, kind === "greens" ? 0.26 : 0.4), wet, [x, 0.022, z + line], false);
      strip.receiveShadow = true;
      root.add(strip);
      addPipe([[x - 1.5, 0.1, z + line], [x + 1.5, 0.1, z + line]], 0.026, zone.code);
      const count = kind === "greens" ? 10 : 4;
      for (let i = 0; i < count; i++) {
        const spot = { x: x - 1.3 + (2.6 * i) / (count - 1) + (random() - 0.5) * 0.08, z: z + line + (random() - 0.5) * 0.08, y: 0.05, scale: 0.88 + random() * 0.22, turn: random() * 6 };
        (kind === "greens" ? greens : kind === "young" ? young : (i + index) % 3 ? tall : dates).push(spot);
      }
    }
    addPipe([[x - 1.5, 0.12, z + BED_D / 2 + 0.35], [x - 1.5, 0.1, z + rowsInBed[0]]], 0.034, zone.code);
    const post = [x + BED_W / 2 - 0.12, z - BED_D / 2 + 0.12] as const;
    root.add(mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.62, 8), steel, [post[0], 0.31, post[1]]));
    root.add(mesh(new THREE.BoxGeometry(0.2, 0.2, 0.12), white, [post[0], 0.68, post[1]]));
    const beacon = new THREE.MeshBasicMaterial({ color: statusColor.normal, toneMapped: false });
    const light = mesh(new THREE.SphereGeometry(0.075, 14, 10), beacon, [post[0], 0.88, post[1]], false);
    root.add(light);
    const hit = mesh(hitGeometry, hitMaterial, [x, 0.55, z], false);
    hit.userData.zone = zone.code;
    targets.push(hit);
    root.add(hit);
    plots.push({ code: zone.code, x, z, status: null, bed, curb, beacon, light });
  });

  // Palms on the dune behind the farm.
  for (let i = 0; i < cols * 2 + 2; i++) {
    const x = -width / 2 - 2.2 + i * ((width + 5) / (cols * 2 + 1)) + random() * 0.6;
    const z = -depth / 2 - 1.9 - random() * 1.2;
    tall.push({ x, z, y: dune(x, z) - 0.05, scale: 0.75 + random() * 0.4, turn: random() * 6 });
  }
  const instanced = [
    [palmGeometry({ height: 1.5, fronds: 19, reach: 0.95, seed: 3 }), tall],
    [palmGeometry({ height: 1.62, fronds: 20, reach: 0.98, dates: 5, seed: 11 }), dates],
    [palmGeometry({ height: 0.26, fronds: 9, reach: 0.46, seed: 5 }), young],
    [tuftGeometry(9), greens],
  ] as const;
  for (const [geometry, spots] of instanced) {
    if (spots.length) root.add(scatter(geometry, plants, spots));
    else geometry.dispose();
  }

  // Pump house with a solar roof, the storage tank, and the mains that feed every row.
  const headers = Array.from({ length: rows }, (_, row) => plotZ(row) + BED_D / 2 + 0.35);
  const houseZ = (headers[0] + headers[headers.length - 1]) / 2;
  const houseX = gridLeft - 1.75;
  const manifoldX = gridLeft - 0.55;
  const house = new THREE.Group();
  house.position.set(houseX, 0, houseZ);
  house.add(
    mesh(new THREE.BoxGeometry(1.1, 0.95, 1.15), standard(0xe9c796), [0, 0.47, 0]),
    mesh(new THREE.BoxGeometry(1.3, 0.1, 1.35), standard(0xc99b66), [0, 0.98, 0]),
    mesh(new THREE.BoxGeometry(0.04, 0.6, 0.36), standard(0x17494a), [0.56, 0.31, 0.2]),
  );
  const panel = mesh(new THREE.BoxGeometry(1, 0.05, 0.82), standard(0x173a5c, { roughness: 0.25, metalness: 0.5 }), [0, 1.24, 0]);
  panel.rotation.x = 0.42;
  const pumpLamp = new THREE.MeshBasicMaterial({ color: 0x8ef5dc, toneMapped: false });
  house.add(panel, mesh(new THREE.SphereGeometry(0.06, 12, 10), pumpLamp, [0.57, 0.78, -0.25], false));
  root.add(house);
  const tank = new THREE.Group();
  tank.position.set(houseX, 0, houseZ - 2.1);
  tank.add(
    mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.25, 32), white, [0, 0.7, 0]),
    mesh(new THREE.ConeGeometry(0.78, 0.28, 32), standard(0x2b7f7a, { roughness: 0.5 }), [0, 1.46, 0]),
    mesh(new THREE.CylinderGeometry(0.86, 0.9, 0.1, 32), standard(0xb98c5c), [0, 0.05, 0]),
  );
  root.add(tank);
  root.add(mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.34, 18), steel, [houseX + 0.85, 0.17, houseZ]));
  addPipe([[houseX, 0.12, houseZ - 1.4], [houseX, 0.12, houseZ - 0.6]], 0.06, null);
  addPipe([[houseX + 0.55, 0.13, houseZ], [manifoldX, 0.13, houseZ]], 0.07, null);
  if (rows > 1) addPipe([[manifoldX, 0.13, headers[0]], [manifoldX, 0.13, headers[headers.length - 1]]], 0.07, null);
  for (const z of headers) addPipe([[manifoldX, 0.12, z], [gridRight - 0.3, 0.12, z]], 0.058, null);

  // Highlight around the selected plot.
  const glow = new THREE.MeshBasicMaterial({ color: 0x9de7cf, toneMapped: false, transparent: true, opacity: 0.9 });
  const selection = new THREE.Group();
  for (const [w, d, dx, dz] of [[BED_W + 0.5, 0.08, 0, BED_D / 2 + 0.2], [BED_W + 0.5, 0.08, 0, -BED_D / 2 - 0.2], [0.08, BED_D + 0.48, BED_W / 2 + 0.21, 0], [0.08, BED_D + 0.48, -BED_W / 2 - 0.21, 0]]) {
    selection.add(mesh(new THREE.BoxGeometry(w, 0.05, d), glow, [dx, 0.16, dz], false));
  }
  selection.visible = false;
  root.add(selection);

  // Workers, created and removed as assignments change.
  const anchors: Record<string, THREE.Vector3> = {};
  for (const plot of plots) anchors[`zone-${plot.code}`] = new THREE.Vector3(plot.x - 0.9, 2.05, plot.z - 0.2);
  const figures = new Map<string, Figure>();
  const plotOf = new Map(plots.map(plot => [plot.code, plot]));
  const dispose = (object: THREE.Object3D) => object.traverse(item => {
    if (!(item instanceof THREE.Mesh)) return;
    item.geometry.dispose();
    (item.material as THREE.Material).dispose();
  });
  const syncWorkers = (workers: TwinWorker[], still: boolean, delta: number, time: number) => {
    const placed = workers.filter(worker => plotOf.has(worker.zone));
    for (const [id, figure] of figures) {
      if (placed.some(worker => worker.id === id)) continue;
      root.remove(figure.model.group);
      dispose(figure.model.group);
      figures.delete(id);
      delete anchors[`worker-${id}`];
    }
    const perZone = new Map<string, number>();
    placed.forEach(worker => {
      const plot = plotOf.get(worker.zone)!;
      const slot = perZone.get(worker.zone) ?? 0;
      perZone.set(worker.zone, slot + 1);
      let figure = figures.get(worker.id);
      // Workers walk the open path along the front (or, for a second worker, the back) of their plot, where palms do not hide them.
      const homeZ = plot.z + (slot % 2 ? -1 : 1) * (BED_D / 2 + 0.24);
      if (!figure) {
        const model = person({ clothes: 0x1f7f78, legs: 0x2f4a4a, head: 0xf2c14e }, 1.05);
        const ring = mesh(new THREE.RingGeometry(0.2, 0.3, 32), new THREE.MeshBasicMaterial({ color: 0x9de7cf, toneMapped: false, side: THREE.DoubleSide }), [0, 0.03, 0], false);
        ring.rotation.x = -Math.PI / 2;
        model.group.add(ring);
        figure = { model, phase: random() * 6, x: plot.x, z: homeZ, zone: worker.zone, anchor: new THREE.Vector3() };
        figures.set(worker.id, figure);
        anchors[`worker-${worker.id}`] = figure.anchor;
        root.add(model.group);
      }
      figure.zone = worker.zone;
      figure.x = still ? plot.x : glide(figure.x, plot.x, delta, 2);
      figure.z = still ? homeZ : glide(figure.z, homeZ, delta, 2);
      const walk = still ? 0.35 : time * 0.32 + figure.phase;
      const x = figure.x + Math.sin(walk) * 1.35;
      const { group, legs, arms } = figure.model;
      group.position.set(x, 0.04, figure.z);
      group.rotation.y = Math.cos(walk) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      const stride = still ? 0 : Math.sin(time * 6 + figure.phase) * 0.5;
      legs[0].rotation.x = stride;
      legs[1].rotation.x = -stride;
      arms[0].rotation.x = -stride * 0.8;
      arms[1].rotation.x = stride * 0.8;
      figure.anchor.set(x, 1.45, figure.z);
    });
  };

  const span = Math.max(width + 4.5, (depth + 3.5) * 1.75);
  const overview: CameraView = { from: [-0.04 * span, 0.72 * span, 1.02 * span], at: [0.9, -0.3, -0.1] };
  const focus = (plot: Plot): CameraView => ({ from: [plot.x - 2.2, 14.5, plot.z + 9.6], at: [plot.x, 1, plot.z] });

  const scene: FarmScene = {
    root,
    anchors,
    view: () => {
      const selected = state().selected;
      const plot = selected ? plotOf.get(selected) : undefined;
      return plot ? focus(plot) : overview;
    },
    update: ({ time, delta, still }) => {
      const current = state();
      wind.value = time;
      for (const plot of plots) {
        const status = current.statuses[plot.code] ?? "normal";
        if (plot.status !== status) {
          plot.status = status;
          plot.curb.color.setHex(statusColor[status]);
          plot.beacon.color.setHex(statusColor[status]);
          plot.bed.color.copy(soilColor).lerp(new THREE.Color(statusColor[status]), status === "normal" ? 0.08 : 0.26);
        }
        plot.light.scale.setScalar(status === "alert" && !still ? 1.1 + 0.45 * Math.max(0, Math.sin(time * 4)) : 1.1);
      }
      const closed = new Set(current.closedValves);
      for (const line of lines) {
        const flowing = current.pumpRunning && (!line.zone || !closed.has(line.zone));
        if (flowing && !still) line.distance += delta * 1.25;
        line.flow(line.distance);
        line.material.color.setScalar(flowing ? 1 : 0.42);
      }
      pumpLamp.color.setHex(current.pumpRunning ? 0x8ef5dc : 0x6b7774);
      const selected = current.selected ? plotOf.get(current.selected) : undefined;
      selection.visible = !!selected;
      if (selected) {
        selection.position.set(selected.x, 0, selected.z);
        glow.opacity = still ? 0.9 : 0.65 + 0.3 * Math.sin(time * 3);
      }
      syncWorkers(current.workers, still, delta, time);
    },
  };
  return { ...scene, targets, shadowSize: Math.max(width, depth) / 2 + 5 };
}
