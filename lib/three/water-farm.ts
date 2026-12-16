/** LiwaFlow's home scene: a date farm above its groundwater, and one leak from alert to repair. */
import * as THREE from "three";
import {
  desertBlock, glide, mesh, palmGeometry, person, pipe, plantMaterial, scatter, seeded, standard, tuftGeometry,
  type CameraView, type FarmScene, type Spot,
} from "./farm-kit";

const columns = [-5.7, -1.9, 1.9, 5.7];
const frontRow = 2.6;
const backRow = -0.75;
const frontMain = 4.35;
const backMain = 0.92;
const joint = new THREE.Vector3(0.4, 0.14, frontMain);

const views: CameraView[] = [
  { from: [-14.5, 23.5, 40.5], at: [0, -0.4, 0.4] },
  { from: [5.4, 4.6, 14.6], at: [0.5, 0.75, 3.9] },
  { from: [-2.2, 3.5, 13.2], at: [0.8, 0.7, 4] },
  { from: [16.8, 21.5, 38.5], at: [0.2, 0, 0.8] },
];

const duneHeight = (x: number, z: number) => {
  const back = THREE.MathUtils.smoothstep(-z, 2.5, 5.4);
  const sides = THREE.MathUtils.smoothstep(Math.abs(x), 8.1, 9.6);
  return back * (1.05 + 0.62 * Math.sin(x * 0.52 + 0.9) + 0.3 * Math.sin(x * 1.25 + z)) + sides * (0.22 + 0.16 * Math.sin(z * 1.1));
};

export function createWaterFarm(currentStep: () => number): FarmScene {
  const root = new THREE.Group();
  const wind = { value: 0 };
  const plants = plantMaterial(wind);
  const random = seeded(7);

  root.add(desertBlock({
    width: 19, depth: 12, height: duneHeight,
    layers: [
      { depth: 0.32, color: 0xdca868 }, { depth: 0.42, color: 0xb97e4b },
      { depth: 0.5, color: 0x8a5a3a }, { depth: 0.78, color: 0x1f8f8a, emissive: 0x27b8ab },
    ],
  }));

  // Planted zones: six of palms, one of vegetables and one new plantation.
  const soil = standard(0xa97a4b, { roughness: 1 });
  const wet = standard(0x7b5535, { roughness: 1 });
  const tall: Spot[] = [];
  const tallDates: Spot[] = [];
  const young: Spot[] = [];
  const greens: Spot[] = [];
  const pipes: ReturnType<typeof pipe>[] = [];
  const addPipe = (points: THREE.Vector3Tuple[], radius?: number) => {
    const line = pipe(points, radius);
    pipes.push(line);
    root.add(line.tube);
    return line;
  };
  for (const [rowIndex, z] of [frontRow, backRow].entries()) {
    columns.forEach((x, column) => {
      const vegetables = rowIndex === 1 && column === 1;
      const planting = rowIndex === 1 && column === 3;
      const bed = mesh(new THREE.BoxGeometry(3.35, 0.07, 2.5), soil, [x, 0.02, z], false);
      bed.receiveShadow = true;
      root.add(bed);
      const lines = vegetables ? [-0.85, -0.28, 0.28, 0.85] : [-0.62, 0.62];
      for (const line of lines) {
        const strip = mesh(new THREE.BoxGeometry(3.2, 0.08, vegetables ? 0.26 : 0.4), wet, [x, 0.022, z + line], false);
        strip.receiveShadow = true;
        root.add(strip);
        addPipe([[x - 1.5, 0.1, z + line], [x + 1.5, 0.1, z + line]], 0.026);
        const count = vegetables ? 10 : 4;
        for (let i = 0; i < count; i++) {
          const spot = {
            x: x - 1.3 + (2.6 * i) / (count - 1) + (random() - 0.5) * 0.08, z: z + line + (random() - 0.5) * 0.08, y: 0.05,
            scale: 0.9 + random() * 0.22, turn: random() * 6,
          };
          const row = vegetables ? greens : planting ? young : (i + column) % 3 ? tall : tallDates;
          row.push(spot);
        }
      }
      const main = rowIndex === 0 ? frontMain : backMain;
      addPipe([[x - 1.5, 0.12, main], [x - 1.5, 0.1, z + lines[0]]], 0.036);
    });
  }
  for (let i = 0; i < 9; i++) {
    const x = -8.3 + i * 2.05 + random();
    const z = -2.75 - random() * 1.7;
    tall.push({ x, z, y: duneHeight(x, z) - 0.05, scale: 0.75 + random() * 0.4, turn: random() * 6 });
  }
  root.add(
    scatter(palmGeometry({ height: 1.5, fronds: 19, reach: 0.95, seed: 3 }), plants, tall),
    scatter(palmGeometry({ height: 1.62, fronds: 20, reach: 0.98, dates: 5, seed: 11 }), plants, tallDates),
    scatter(palmGeometry({ height: 0.26, fronds: 9, reach: 0.46, seed: 5 }), plants, young),
    scatter(tuftGeometry(9), plants, greens),
  );

  // Pump house with a solar roof, storage tank and the well that reaches the groundwater.
  const white = standard(0xf3f0e6, { roughness: 0.5 });
  const steel = standard(0x8fa3a0, { roughness: 0.35, metalness: 0.6 });
  const house = new THREE.Group();
  house.position.set(-8.05, 0, 2.5);
  house.add(
    mesh(new THREE.BoxGeometry(1.15, 0.95, 1.2), standard(0xe9c796), [0, 0.47, 0]),
    mesh(new THREE.BoxGeometry(1.35, 0.1, 1.4), standard(0xc99b66), [0, 0.98, 0]),
    mesh(new THREE.BoxGeometry(0.36, 0.6, 0.04), standard(0x17494a), [0.22, 0.31, 0.61]),
  );
  const panel = mesh(new THREE.BoxGeometry(1.05, 0.05, 0.85), standard(0x173a5c, { roughness: 0.25, metalness: 0.5 }), [0, 1.24, 0]);
  panel.rotation.x = 0.42;
  house.add(panel);
  const tank = new THREE.Group();
  tank.position.set(-8.1, 0, 0);
  tank.add(
    mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.35, 36), white, [0, 0.75, 0]),
    mesh(new THREE.ConeGeometry(0.86, 0.3, 36), standard(0x2b7f7a, { roughness: 0.5 }), [0, 1.57, 0]),
    mesh(new THREE.CylinderGeometry(0.95, 1, 0.12, 36), standard(0xb98c5c), [0, 0.06, 0]),
  );
  for (const y of [0.35, 0.75, 1.15]) {
    const band = mesh(new THREE.TorusGeometry(0.805, 0.018, 6, 40), steel, [0, y, 0]);
    band.rotation.x = Math.PI / 2;
    tank.add(band);
  }
  root.add(house, tank);
  addPipe([[-8.1, 0.12, 0.8], [-8.1, 0.12, backMain], [7.3, 0.12, backMain]], 0.058);
  addPipe([[-7.4, 0.12, 2.9], [-7.4, 0.12, frontMain], [joint.x, 0.14, frontMain]], 0.07);
  const afterJoint = addPipe([[joint.x, 0.14, frontMain], [7.3, 0.14, frontMain]], 0.07);
  addPipe([[-6.6, -2, 5.52], [-6.6, 0.16, 5.68], [-6.6, 0.16, frontMain]], 0.085);
  root.add(mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.34, 20), steel, [-6.6, 0.17, 5.2]));

  // One sensor post per zone, and a gateway mast that collects their readings.
  const led = new THREE.MeshBasicMaterial({ color: 0x8ef5dc, toneMapped: false });
  const alarm = new THREE.MeshBasicMaterial({ color: 0xffb648, toneMapped: false });
  const lights: THREE.Mesh[] = [];
  let zoneLight: THREE.Mesh | undefined;
  for (const [row, z] of [frontRow, backRow].entries()) columns.forEach((x, column) => {
    const px = x + 1.62;
    const pz = z + 1.02;
    root.add(
      mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.6, 8), steel, [px, 0.3, pz]),
      mesh(new THREE.BoxGeometry(0.19, 0.2, 0.12), white, [px, 0.66, pz]),
    );
    const light = mesh(new THREE.SphereGeometry(0.045, 12, 10), led, [px, 0.82, pz], false);
    lights.push(light);
    root.add(light);
    if (row === 0 && column === 2) zoneLight = light;
  });
  const mast = new THREE.Vector3(8.2, 0, 2.7);
  root.add(
    mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.3, 10), steel, [mast.x, 1.15, mast.z]),
    mesh(new THREE.BoxGeometry(0.34, 0.42, 0.16), white, [mast.x, 1.75, mast.z]),
    mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 6), steel, [mast.x, 2.5, mast.z]),
  );
  const waves = [0, 1, 2].map(() => {
    const ring = mesh(new THREE.RingGeometry(0.93, 1, 64), new THREE.MeshBasicMaterial({ color: 0xa9f5e2, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), [mast.x, 2.55, mast.z], false);
    ring.rotation.x = -Math.PI / 2;
    root.add(ring);
    return ring;
  });

  // The leak at joint J-04: old fitting, spray, wet sand and a warning ring.
  const fitting = standard(0x39423f, { roughness: 0.5 });
  const coupling = mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.36, 20), fitting, joint.toArray());
  coupling.rotation.z = Math.PI / 2;
  const newCoupling = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.42, 20), standard(0x5fe0bf, { roughness: 0.35, emissive: 0x1d8f78, emissiveIntensity: 0.5 }), joint.toArray());
  newCoupling.rotation.z = Math.PI / 2;
  const puddle = mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: 0x5b3d27, roughness: 0.22, metalness: 0.1, transparent: true, opacity: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), [joint.x + 0.1, 0.03, joint.z + 0.32], false);
  puddle.rotation.x = -Math.PI / 2;
  puddle.receiveShadow = true;
  const warning = [0, 1].map(() => {
    const ring = mesh(new THREE.RingGeometry(0.92, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffb648, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }), [joint.x, 0.07, joint.z], false);
    ring.rotation.x = -Math.PI / 2;
    root.add(ring);
    return ring;
  });
  root.add(coupling, newCoupling, puddle);
  const dropCount = 260;
  const drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.02, 1), new THREE.MeshStandardMaterial({ color: 0xbdf3ff, emissive: 0x4cc7dc, emissiveIntensity: 0.55, roughness: 0.1 }), dropCount);
  drops.frustumCulled = false;
  const launch = Array.from({ length: dropCount }, () => ({
    phase: random(), angle: -0.5 + random() * Math.PI * 1.05, out: 0.35 + random() * 0.75, up: 1.7 + random() * 1.5, size: 0.55 + random() * 0.8,
  }));
  root.add(drops);
  const dummy = new THREE.Object3D();

  // A field worker and the measuring cup from the real field workflow.
  const worker = person({ clothes: 0x1f7f78, legs: 0x2f4a4a, head: 0xf2c14e }, 1.05);
  worker.group.position.set(4.6, 0, 5);
  root.add(worker.group);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xe9fffb, transparent: true, opacity: 0.28, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const water = new THREE.MeshStandardMaterial({ color: 0x43cfc4, emissive: 0x14857f, emissiveIntensity: 0.6, roughness: 0.15, transparent: true, opacity: 0.92 });
  const cup = new THREE.Group();
  cup.position.set(joint.x - 0.38, 0.02, joint.z + 0.62);
  const cupWater = mesh(new THREE.CylinderGeometry(0.135, 0.12, 0.36, 24).translate(0, 0.18, 0), water, [0, 0.01, 0], false);
  cup.add(mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.46, 24, 1, true), glass, [0, 0.23, 0], false), cupWater);
  root.add(cup);

  // Projected saving: a glass column that fills up.
  const column = new THREE.Group();
  column.position.set(5.2, 0, 5.05);
  const columnWater = mesh(new THREE.CylinderGeometry(0.56, 0.56, 2.2, 40).translate(0, 1.1, 0), water, [0, 0.1, 0], false);
  column.add(
    mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.6, 40, 1, true), glass, [0, 1.4, 0], false), columnWater,
    mesh(new THREE.CylinderGeometry(0.74, 0.8, 0.12, 40), standard(0x17494a, { roughness: 0.4 }), [0, 0.06, 0]),
  );
  for (const y of [0.65, 1.2, 1.75, 2.3]) {
    const mark = mesh(new THREE.TorusGeometry(0.625, 0.008, 6, 48), white, [0, y, 0], false);
    mark.rotation.x = Math.PI / 2;
    column.add(mark);
  }
  root.add(column);

  let step = -1;
  let since = 0;
  let leak = 0;
  let damp = 0;
  let fixed = 0;
  let fill = 0;
  let cupFill = 0;
  let distance = 0;
  let leakedDistance = 0;
  const anchors = {
    sensors: new THREE.Vector3(columns[0] + 1.62, 1.05, frontRow + 1.02),
    groundwater: new THREE.Vector3(-1.4, -1.7, 5.85),
    flow: new THREE.Vector3(joint.x - 0.15, 1.45, joint.z),
    pressure: new THREE.Vector3(joint.x + 1.5, 0.95, joint.z),
    repair: new THREE.Vector3(joint.x + 0.2, 1.75, joint.z),
    saved: new THREE.Vector3(5.2, 3.05, 5.05),
  };

  return {
    root,
    anchors,
    view: () => views[currentStep()] ?? views[0],
    update: ({ time, delta, still }) => {
      if (step !== currentStep()) { step = currentStep(); since = 0; }
      since += delta;
      const settle = (now: number, wanted: number, speed: number) => still ? wanted : glide(now, wanted, delta, speed);
      const repaired = step === 3 || (step === 2 && (still || since > 3.1));
      leak = settle(leak, step === 0 ? 0 : repaired ? 0.04 : 1, repaired ? 4 : 2.2);
      damp = settle(damp, step === 0 ? 0 : step === 3 ? 0.35 : 1, repaired ? 0.35 : 0.7);
      fixed = settle(fixed, repaired ? 1 : 0, 7);
      fill = settle(fill, step === 3 ? 0.86 : 0, step === 3 ? 0.85 : 6);
      cupFill = settle(cupFill, step === 2 ? (repaired ? 0.12 : 0.9) : 0.02, 1.1);
      wind.value = time;

      distance += delta * 1.25;
      leakedDistance += delta * (1.25 - leak * 1.05);
      for (const line of pipes) line.flow(line === afterJoint ? leakedDistance : distance);
      afterJoint.material.color.setScalar(1 - leak * 0.6);

      const beat = 0.75 + Math.sin(time * 4) * 0.25;
      lights.forEach((light, index) => light.scale.setScalar(0.85 + 0.35 * Math.max(0, Math.sin(time * 2.4 - index * 0.8))));
      if (zoneLight) {
        zoneLight.material = leak > 0.3 ? alarm : led;
        if (leak > 0.3) zoneLight.scale.setScalar(1.3 + beat);
      }
      waves.forEach((ring, index) => {
        const progress = still ? (index + 1) / 4 : (time * 0.32 + index / 3) % 1;
        ring.scale.setScalar(0.2 + progress * 1.7);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.5;
      });
      warning.forEach((ring, index) => {
        const progress = still ? 0.4 + index * 0.4 : (time * 0.55 + index / 2) % 1;
        ring.scale.setScalar(0.35 + progress * 1.35);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.95 * THREE.MathUtils.clamp(leak * 1.4 - 0.3, 0, 1);
      });

      puddle.scale.set(0.001 + damp * 1.25, 0.001 + damp * 0.78, 1);
      coupling.visible = fixed < 0.5;
      newCoupling.visible = fixed > 0.02;
      newCoupling.scale.setScalar(0.01 + fixed * (1 + Math.max(0, 1 - since / 4) * 0.05));
      launch.forEach((drop, index) => {
        const age = ((still ? 0.3 : time * 1.15) + drop.phase) % 1;
        const t = age * 0.95;
        const height = drop.up * t - 3.9 * t * t;
        const shown = index / dropCount < leak && height > -0.12;
        dummy.position.set(joint.x + Math.cos(drop.angle) * drop.out * t, joint.y + height, joint.z + Math.sin(drop.angle) * drop.out * t);
        dummy.scale.setScalar(shown ? drop.size : 0.0001);
        dummy.updateMatrix();
        drops.setMatrixAt(index, dummy.matrix);
      });
      drops.instanceMatrix.needsUpdate = true;

      // The worker walks to the joint, works on it, then steps back.
      const place = [[6.8, 5], [2.6, 5.15], [joint.x + 0.62, joint.z + 0.42], [2.3, 5.2]][step] ?? [6.8, 5];
      const before = worker.group.position.x;
      worker.group.position.x = settle(before, place[0], 1.5);
      worker.group.position.z = settle(worker.group.position.z, place[1], 1.5);
      const walking = Math.min(1, Math.abs(worker.group.position.x - before) / Math.max(delta, 0.001) / 0.5);
      const stride = Math.sin(time * 8) * 0.55 * walking;
      const working = step === 2 && since > 1 && !repaired;
      const bend = settle(worker.group.rotation.x, working || (still && step === 2) ? 0.5 : 0, 4);
      worker.group.rotation.x = bend;
      worker.group.rotation.y = settle(worker.group.rotation.y, step === 2 ? -2.2 : walking > 0.2 ? -1.5 : -0.4, 4);
      worker.legs[0].rotation.x = stride;
      worker.legs[1].rotation.x = -stride;
      worker.arms[0].rotation.x = working ? -1.2 + Math.sin(time * 7) * 0.25 : -stride * 0.8;
      worker.arms[1].rotation.x = working ? -1.35 - Math.sin(time * 7) * 0.25 : step === 3 ? -0.2 : stride * 0.8;

      cup.visible = step === 2;
      cupWater.scale.y = Math.max(0.02, cupFill);
      column.visible = step === 3 || fill > 0.02;
      columnWater.scale.y = Math.max(0.01, fill);
    },
  };
}
