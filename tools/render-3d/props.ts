/** Small low-poly props for still pictures, built with the site's own farm kit. Render tool only. */
import * as THREE from "three";
import { mesh, palmGeometry, person, plantMaterial, standard, type FarmScene } from "../../lib/three/farm-kit";

/** A field worker checking a drip line with a phone, under a young date palm. */
export function createWorkerProp(): FarmScene {
  const root = new THREE.Group();
  const wind = { value: 0 };
  root.add(mesh(new THREE.CylinderGeometry(1.55, 1.65, 0.16, 64), standard(0xe8d5b5, { roughness: 0.95 }), [0, -0.08, 0]));
  root.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.012, 40), standard(0x9b7148, { roughness: 1 }), [0.52, 0.006, 0.2]));

  // Drip line with emitters and a little wet patch.
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.7, 12).rotateZ(Math.PI / 2), standard(0x1d2b2a, { roughness: 0.55 }));
  line.position.set(0, 0.04, 0.42);
  line.castShadow = true;
  root.add(line);
  for (const x of [-0.9, -0.3, 0.3, 0.9]) root.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 12).rotateZ(Math.PI / 2), standard(0x2f9fd8), [x, 0.04, 0.42]));
  root.add(mesh(new THREE.SphereGeometry(0.035, 12, 10), new THREE.MeshStandardMaterial({ color: 0x7cc8ee, roughness: 0.05, transparent: true, opacity: 0.85 }), [0.3, 0.02, 0.5], false));

  const palm = new THREE.Mesh(palmGeometry({ height: 1.25, fronds: 11, reach: 0.95, dates: 4, seed: 7 }), plantMaterial(wind));
  palm.position.set(0.72, 0, -0.55);
  palm.castShadow = true;
  root.add(palm);

  const worker = person({ clothes: 0x2f9fd8, legs: 0x24403d, head: 0xf5c242 }, 1.05);
  worker.group.position.set(-0.35, 0, 0.05);
  worker.group.rotation.y = 0.5;
  worker.arms[1].rotation.x = -1.05;
  worker.arms[1].rotation.z = 0.05;
  worker.arms[0].rotation.x = -0.75;
  worker.arms[0].rotation.z = -0.05;
  const phone = new THREE.Group();
  phone.add(
    mesh(new THREE.BoxGeometry(0.1, 0.17, 0.018), standard(0x102f30, { roughness: 0.35 })),
    mesh(new THREE.BoxGeometry(0.085, 0.145, 0.002), new THREE.MeshBasicMaterial({ color: 0x9de7cf, toneMapped: false }), [0, 0, 0.011], false),
  );
  phone.position.set(0, 0.5, 0.2);
  phone.rotation.x = -0.55;
  worker.group.add(phone);
  root.add(worker.group);

  return {
    root,
    update: ({ time }) => { wind.value = time; },
    view: () => ({ from: [1.4, 2.9, 5.6], at: [0.05, 0.62, 0] }),
  };
}

/** A cut-away block of soil: drip emitter and wetted bulb, palm roots, a soil probe and pale salt near the wetting edge. */
export function createSoilSlice(): FarmScene & { points: Record<string, THREE.Vector3> } {
  const root = new THREE.Group();
  const wind = { value: 0 };
  const width = 3.4;
  const depth = 1.5;
  const front = depth / 2;
  const layers: [number, number][] = [[0.95, 0xdcb27a], [0.55, 0xb9824e], [0.35, 0x8a5a3a]];
  let top = 0;
  for (const [height, color] of layers) {
    root.add(mesh(new THREE.BoxGeometry(width, height, depth), standard(color, { roughness: 1 }), [0, top - height / 2, 0]));
    top -= height;
  }
  root.add(mesh(new THREE.BoxGeometry(width, 0.08, depth), standard(0x2f9fd8, { roughness: 0.3, emissive: 0x0b5279, emissiveIntensity: 0.25 }), [0, top - 0.04, 0]));

  // Wetted bulb under the emitter and the root zone, drawn on the cut face.
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.62, 40, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8fd3f2, roughness: 0.4, transparent: true, opacity: 0.72 }));
  bulb.scale.set(1.25, 1.05, 0.16);
  bulb.position.set(-0.15, 0.002, front);
  root.add(bulb);
  const rootMaterial = standard(0x5d4630, { roughness: 0.9 });
  const rootLine = (points: THREE.Vector3Tuple[]) => {
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(point => new THREE.Vector3(...point))), 24, 0.025, 6), rootMaterial);
    root.add(tube);
  };
  const base: THREE.Vector3Tuple = [0.35, 0, front + 0.02];
  rootLine([base, [0.2, -0.3, front + 0.02], [-0.25, -0.55, front + 0.02]]);
  rootLine([base, [0.4, -0.35, front + 0.02], [0.5, -0.8, front + 0.02]]);
  rootLine([base, [0.6, -0.25, front + 0.02], [0.95, -0.5, front + 0.02]]);
  rootLine([base, [0.1, -0.2, front + 0.02], [-0.55, -0.32, front + 0.02]]);

  const palm = new THREE.Mesh(palmGeometry({ height: 1.35, fronds: 11, reach: 0.95, dates: 4, seed: 11 }), plantMaterial(wind));
  palm.position.set(0.35, 0, 0);
  palm.castShadow = true;
  root.add(palm);

  // Drip line with an emitter above the bulb and a drop of water.
  root.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, width, 12).rotateZ(Math.PI / 2), standard(0x1d2b2a, { roughness: 0.5 }), [0, 0.035, front - 0.18]));
  root.add(mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.07, 12).rotateZ(Math.PI / 2), standard(0x2f9fd8), [-0.15, 0.035, front - 0.18]));
  root.add(mesh(new THREE.SphereGeometry(0.04, 12, 10), new THREE.MeshStandardMaterial({ color: 0x7cc8ee, roughness: 0.05 }), [-0.15, 0.03, front - 0.1], false));

  // Soil probe at the front edge: white head, prongs down the cut face.
  const probeX = 1.25;
  root.add(mesh(new THREE.BoxGeometry(0.3, 0.28, 0.18), standard(0xf4f5ef, { roughness: 0.4 }), [probeX, 0.16, front - 0.1]));
  root.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.01), new THREE.MeshBasicMaterial({ color: 0x53f0c4, toneMapped: false }), [probeX, 0.2, front - 0.005], false));
  for (const x of [-0.08, 0, 0.08]) root.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 8), standard(0xb9c6c6, { metalness: 0.85, roughness: 0.25 }), [probeX + x, -0.3, front + 0.015]));

  // Pale salt crust near the edge of the wetted area.
  const salt = standard(0xfff7e3, { roughness: 0.6 });
  for (const [x, z] of [[-1.05, 0.55], [-1.18, 0.35], [-0.95, 0.2], [-1.3, 0.6], [0.72, 0.62], [0.85, 0.45]] as const) {
    root.add(mesh(new THREE.BoxGeometry(0.09, 0.012, 0.07), salt, [x, 0.006, z], false));
  }

  return {
    root,
    update: ({ time }) => { wind.value = time; },
    view: () => ({ from: [1.6, 2.3, 8.6], at: [0.1, -0.15, 0] }),
    points: {
      water: new THREE.Vector3(-0.15, 0.05, front - 0.18),
      probe: new THREE.Vector3(probeX, 0.32, front - 0.1),
      roots: new THREE.Vector3(0.35, -0.45, front),
      salt: new THREE.Vector3(-1.15, 0.01, 0.45),
      deep: new THREE.Vector3(-0.9, -1.7, front),
    },
  };
}
