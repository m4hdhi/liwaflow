/** Illustrative 3D models of the equipment types LiwaFlow could read. Not manufacturers' drawings. */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { glide, mesh, plantMaterial, scatter, standard, tuftGeometry, type FarmScene } from "./farm-kit";

const gap = 6.5;

export function studioReflections(renderer: THREE.WebGLRenderer) {
  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(new RoomEnvironment(), 0.04).texture;
  generator.dispose();
  return texture;
}

function dialFace(title: string, unit: string, marks: string[]) {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fbfdfb";
  context.fillRect(0, 0, size, size);
  context.translate(size / 2, size / 2);
  context.strokeStyle = context.fillStyle = "#143c3d";
  context.textAlign = "center";
  context.textBaseline = "middle";
  for (let i = 0; i <= 30; i++) {
    const angle = Math.PI * (0.75 + (1.5 * i) / 30);
    const inner = i % 6 ? 100 : 90;
    context.lineWidth = i % 6 ? 2 : 5;
    context.beginPath();
    context.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
    context.lineTo(Math.cos(angle) * 112, Math.sin(angle) * 112);
    context.stroke();
  }
  context.font = "700 24px sans-serif";
  marks.forEach((mark, index) => {
    const angle = Math.PI * (0.75 + (1.5 * index) / (marks.length - 1));
    context.fillText(mark, Math.cos(angle) * 72, Math.sin(angle) * 72);
  });
  context.font = "700 19px sans-serif";
  context.fillText(title, 0, 78);
  context.fillText(unit, 0, 100);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createEquipment(selected: () => number): FarmScene {
  const root = new THREE.Group();
  const wind = { value: 0 };
  const white = standard(0xf4f5ef, { roughness: 0.38 });
  const brass = standard(0xc79a4b, { roughness: 0.28, metalness: 0.85 });
  const steel = standard(0xb9c6c6, { roughness: 0.22, metalness: 0.9 });
  const dark = standard(0x23302f, { roughness: 0.6 });
  const teal = standard(0x17605c, { roughness: 0.45 });
  const water = new THREE.MeshStandardMaterial({ color: 0x3fcabf, emissive: 0x148079, emissiveIntensity: 0.4, roughness: 0.08, transparent: true, opacity: 0.86 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xf2fffc, transparent: true, opacity: 0.22, roughness: 0.03, side: THREE.DoubleSide, depthWrite: false });
  const led = new THREE.MeshBasicMaterial({ color: 0x53f0c4, toneMapped: false });
  const needle = standard(0xe2572b, { roughness: 0.4 });

  const stands = Array.from({ length: 5 }, (_, index) => {
    const stand = new THREE.Group();
    stand.position.x = index * gap;
    const turntable = new THREE.Group();
    stand.add(mesh(new THREE.CylinderGeometry(1.42, 1.5, 0.16, 72), standard(0xe9cf9f), [0, -0.08, 0]), turntable);
    root.add(stand);
    return turntable;
  });
  const [flow, pressure, soil, tank, gateway] = stands;
  const radio = (x: number, y: number, z: number) => {
    const box = new THREE.Group();
    box.position.set(x, y, z);
    box.add(
      mesh(new THREE.BoxGeometry(0.5, 0.62, 0.24), white),
      mesh(new THREE.BoxGeometry(0.42, 0.12, 0.02), teal, [0, 0.14, 0.125]),
      mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.62, 10), dark, [0.16, 0.6, 0]),
      mesh(new THREE.SphereGeometry(0.03, 12, 10), led, [-0.14, -0.12, 0.125], false),
    );
    return box;
  };
  const cable = (points: THREE.Vector3Tuple[]) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point))), 48, 0.025, 8), dark);
  const pointer = (length: number) => {
    const group = new THREE.Group();
    group.add(mesh(new THREE.BoxGeometry(length, 0.035, 0.015), needle, [length * 0.4, 0, 0]), mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 20).rotateX(Math.PI / 2), dark));
    return group;
  };

  // 1. Water meter on a pipe.
  const along = (geometry: THREE.BufferGeometry) => geometry.rotateZ(Math.PI / 2);
  flow.add(mesh(along(new THREE.CylinderGeometry(0.22, 0.22, 2.3, 36)), steel, [0, 0.62, 0]));
  for (const x of [-0.72, 0.72]) flow.add(mesh(along(new THREE.CylinderGeometry(0.34, 0.34, 0.26, 6)), brass, [x, 0.62, 0]));
  for (const x of [-0.95, 0.95]) flow.add(mesh(new THREE.BoxGeometry(0.16, 0.42, 0.42), dark, [x, 0.21, 0]));
  flow.add(mesh(new THREE.CylinderGeometry(0.5, 0.42, 0.46, 48), brass, [0, 0.72, 0]));
  const meter = new THREE.Group();
  meter.position.set(0, 1.08, 0.06);
  meter.rotation.x = -0.72;
  meter.add(
    mesh(new THREE.CylinderGeometry(0.54, 0.5, 0.26, 56).rotateX(Math.PI / 2), teal),
    mesh(new THREE.CircleGeometry(0.47, 56), new THREE.MeshStandardMaterial({ map: dialFace("FLOW", "L/min", ["0", "10", "20", "30", "40"]), roughness: 0.5 }), [0, 0, 0.134], false),
  );
  const flowNeedle = pointer(0.36);
  flowNeedle.position.z = 0.15;
  const star = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 6).rotateX(Math.PI / 2), led, [0, 0.16, 0.145], false);
  meter.add(flowNeedle, star);
  flow.add(meter, radio(0.95, 1.35, -0.3), cable([[0.4, 0.95, -0.2], [0.65, 0.78, -0.5], [0.95, 1.02, -0.32]]));

  // 2. Pressure gauge and sensor on a riser.
  pressure.add(
    mesh(along(new THREE.CylinderGeometry(0.2, 0.2, 2.3, 36)), steel, [0, 0.42, 0]),
    mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.62, 32), steel, [0, 0.8, 0]),
    mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.18, 6), brass, [0, 1.02, 0]),
    mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.3, 6).rotateZ(Math.PI / 2), brass, [0, 0.42, 0]),
  );
  for (const x of [-0.9, 0.9]) pressure.add(mesh(new THREE.BoxGeometry(0.16, 0.3, 0.42), dark, [x, 0.15, 0]));
  const gauge = new THREE.Group();
  gauge.position.set(0, 1.52, 0.02);
  gauge.add(
    mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.2, 56).rotateX(Math.PI / 2), steel),
    mesh(new THREE.CircleGeometry(0.46, 56), new THREE.MeshStandardMaterial({ map: dialFace("PRESSURE", "bar", ["0", "1", "2", "3", "4"]), roughness: 0.5 }), [0, 0, 0.104], false),
  );
  const pressureNeedle = pointer(0.36);
  pressureNeedle.position.z = 0.12;
  gauge.add(pressureNeedle);
  pressure.add(gauge, radio(-0.98, 1.2, -0.28), cable([[-0.16, 0.9, -0.1], [-0.5, 0.75, -0.42], [-0.98, 0.88, -0.3]]));

  // 3. Soil probe in a block of ground, cut open so the steel pins are visible.
  soil.add(
    mesh(new THREE.BoxGeometry(1.9, 0.5, 0.9), standard(0x7d5636, { roughness: 1 }), [0, 0.25, -0.36]),
    mesh(new THREE.BoxGeometry(1.9, 0.3, 0.9), standard(0x5e3f29, { roughness: 1 }), [0, 0.6, -0.36]),
    mesh(new THREE.BoxGeometry(1.9, 0.12, 0.9), standard(0xd8a768, { roughness: 1 }), [0, 0.81, -0.36]),
  );
  const head = new THREE.Group();
  head.position.set(0.1, 1.02, 0.17);
  head.add(mesh(new THREE.BoxGeometry(0.46, 0.34, 0.18), white), mesh(new THREE.BoxGeometry(0.34, 0.06, 0.02), teal, [0, 0.04, 0.1]));
  for (const x of [-0.14, 0, 0.14]) {
    head.add(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 12), steel, [x, -0.43, 0]), mesh(new THREE.ConeGeometry(0.022, 0.08, 12).rotateX(Math.PI), steel, [x, -0.75, 0]));
  }
  soil.add(head, radio(0.78, 1.5, -0.4), mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 10), steel, [0.78, 1, -0.4]), cable([[0.1, 1.18, 0.14], [0.2, 1.5, 0], [0.5, 1.42, -0.25], [0.7, 1.3, -0.36]]));
  const wetness = [0, 1, 2].map(index => {
    const ring = mesh(new THREE.RingGeometry(0.94, 1, 48), new THREE.MeshBasicMaterial({ color: 0x74f0dc, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), [0.1, 0.5, 0.105 + index * 0.002], false);
    soil.add(ring);
    return ring;
  });
  soil.add(scatter(tuftGeometry(4, 0x6c9f4f, 0.3), plantMaterial(wind), [{ x: -0.6, z: -0.3, y: 0.86 }, { x: -0.2, z: -0.55, y: 0.86, scale: 0.8 }]));

  // 4. Tank with a level sensor hanging in the water.
  const level = mesh(new THREE.CylinderGeometry(0.76, 0.76, 1.7, 56).translate(0, 0.85, 0), water, [0, 0.1, 0], false);
  tank.add(
    level,
    mesh(new THREE.CylinderGeometry(0.82, 0.82, 1.8, 56, 1, true), glass, [0, 0.96, 0], false),
    mesh(new THREE.CylinderGeometry(0.9, 0.94, 0.12, 56), teal, [0, 0.05, 0]),
    mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.1, 56), teal, [0, 1.9, 0]),
    mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.34, 20), steel, [0, 0.42, 0]),
    cable([[0, 0.58, 0], [0.02, 1.2, 0], [0, 1.9, 0]]),
    radio(0, 2.28, 0),
  );
  for (const y of [0.5, 0.95, 1.4]) tank.add(mesh(new THREE.TorusGeometry(0.825, 0.01, 6, 64).rotateX(Math.PI / 2), white, [0, y, 0], false));

  // 5. Connection box that sends the readings.
  gateway.add(
    mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 16), steel, [0, 0.5, -0.1]),
    mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.08, 32), dark, [0, 0.04, -0.1]),
    mesh(new THREE.BoxGeometry(1.25, 0.95, 0.36), white, [0, 1.28, 0]),
    mesh(new THREE.BoxGeometry(1.08, 0.78, 0.02), standard(0xdfe9e4, { roughness: 0.3 }), [0, 1.28, 0.19]),
    mesh(new THREE.BoxGeometry(0.5, 0.26, 0.02), dark, [-0.2, 1.4, 0.205]),
  );
  for (const x of [-0.4, 0, 0.4]) gateway.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 16), dark, [x, 0.74, 0]));
  for (const x of [-0.5, 0.5]) gateway.add(mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.85, 12), dark, [x, 2.15, 0]));
  const blinkers = [0.18, 0.3, 0.42].map(x => {
    const light = mesh(new THREE.SphereGeometry(0.035, 12, 10), led, [x, 1.46, 0.21], false);
    gateway.add(light);
    return light;
  });
  const signals = [0, 1, 2].map(() => {
    const ring = mesh(new THREE.TorusGeometry(1, 0.012, 6, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1d8f82, transparent: true, depthWrite: false, toneMapped: false }), [0, 2.5, 0], false);
    gateway.add(ring);
    return ring;
  });

  let position = selected();
  return {
    root,
    view: () => ({ from: [selected() * gap + 1, selected() > 2 ? 2.8 : 2.5, selected() > 2 ? 9.8 : 8.1], at: [selected() * gap, selected() > 2 ? 1.22 : 0.98, 0] }),
    update: ({ time, delta, still }) => {
      const index = selected();
      position = still ? index : glide(position, index, delta, 3);
      wind.value = time;
      stands.forEach((turntable, number) => {
        const near = Math.max(0, 1 - Math.abs(position - number));
        turntable.rotation.y = still ? -0.3 : Math.sin(time * 0.45 + number) * 0.5 - 0.1;
        turntable.scale.setScalar(0.5 + near * 0.5);
        if (turntable.parent) turntable.parent.visible = near > 0.02;
      });
      const clock = still ? 1 : time;
      // Needles sit at -135 degrees for zero and sweep 270 degrees clockwise.
      const read = (share: number) => Math.PI * (1.25 - 1.5 * share);
      flowNeedle.rotation.z = read(0.55 + Math.sin(clock * 1.1) * 0.05 + Math.max(0, Math.sin(clock * 0.6)) * 0.25);
      star.rotation.z = clock * 5;
      pressureNeedle.rotation.z = read(0.6 + Math.sin(clock * 1.4) * 0.02 - Math.max(0, Math.sin(clock * 0.6)) * 0.25);
      wetness.forEach((ring, number) => {
        const progress = still ? (number + 1) / 4 : (time * 0.4 + number / 3) % 1;
        ring.scale.setScalar(0.08 + progress * 0.3);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.9;
      });
      level.scale.y = 0.62 + Math.sin(clock * 0.7) * 0.2;
      blinkers.forEach((light, number) => light.scale.setScalar(Math.sin(clock * 3 - number * 1.1) > 0 ? 1.15 : 0.5));
      signals.forEach((ring, number) => {
        const progress = still ? (number + 1) / 4 : (time * 0.45 + number / 3) % 1;
        ring.scale.setScalar(0.1 + progress * 1.05);
        (ring.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.8;
      });
    },
  };
}
