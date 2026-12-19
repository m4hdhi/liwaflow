/**
 * Small toolkit for the farm scenes: a render loop that only runs while it is visible, and
 * original low-poly models (palms, sand, pipes, people) built in code, so no model files load.
 */
import * as THREE from "three";

export type Frame = { time: number; delta: number; still: boolean };
export type CameraView = { from: THREE.Vector3Tuple; at: THREE.Vector3Tuple };
export type FarmScene = {
  root: THREE.Group;
  update: (frame: Frame) => void;
  /** Where the camera should be now; the stage moves there smoothly. */
  view: () => CameraView;
  /** Points that HTML labels with a matching data-anchor follow. */
  anchors?: Record<string, THREE.Vector3>;
};
export type StageOptions = {
  fov?: number;
  /** Share of the width and height the picture is moved by, for example to make room for a headline. */
  shift?: (aspect: number) => { x: number; y: number; zoom: number };
  sun?: THREE.Vector3Tuple;
  sunColor?: number;
  skyColor?: number;
  groundColor?: number;
  shadowSize?: number;
  drag?: boolean;
  /** Soft studio reflections for metal and glass. */
  reflections?: (renderer: THREE.WebGLRenderer) => THREE.Texture;
  onReady?: () => void;
};

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Renders a scene into a canvas. Returns undefined when the browser has no WebGL. */
export function mountStage(canvas: HTMLCanvasElement, scene: FarmScene, options: StageOptions = {}) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return undefined;
  }
  const host = canvas.parentElement ?? canvas;
  const world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(options.fov ?? 26, 1, 1, 120);
  const still = reducedMotion();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearAlpha(0);

  world.add(new THREE.HemisphereLight(options.skyColor ?? 0xe4f3f0, options.groundColor ?? 0xb98a55, 1.5));
  const sun = new THREE.DirectionalLight(options.sunColor ?? 0xffdfae, 3.4);
  sun.position.set(...(options.sun ?? [-9, 13, 7]));
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(2048);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.03;
  const reach = options.shadowSize ?? 13;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 50 });
  world.add(sun, scene.root);
  const reflections = options.reflections?.(renderer);
  if (reflections) { world.environment = reflections; world.environmentIntensity = 0.55; }

  const start = scene.view();
  const from = new THREE.Vector3(...start.from);
  const at = new THREE.Vector3(...start.at);
  const wantedFrom = new THREE.Vector3();
  const wantedAt = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const projected = new THREE.Vector3();
  const pointer = { x: 0, y: 0 };
  const turn = { now: 0, wanted: 0, lift: 0 };
  let width = 0;
  let height = 0;
  let frameId = 0;
  let visible = false;
  let paused = false;
  let time = 0;
  let last = 0;
  let ready = false;
  let detail = 1;
  let slow = 0;
  let frames = 0;

  const draw = (delta: number) => {
    const view = scene.view();
    wantedFrom.set(...view.from);
    wantedAt.set(...view.at);
    const ease = still || !ready ? 1 : 1 - Math.exp(-delta * 1.9);
    from.lerp(wantedFrom, ease);
    at.lerp(wantedAt, ease);
    turn.now += (turn.wanted + pointer.x * 0.07 - turn.now) * (still ? 1 : 1 - Math.exp(-delta * 5));
    turn.lift += (pointer.y * 0.035 - turn.lift) * (still ? 1 : 1 - Math.exp(-delta * 5));
    offset.copy(from).sub(at).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn.now);
    camera.position.copy(at).add(offset);
    camera.position.y += offset.length() * turn.lift;
    camera.lookAt(at);
    scene.update({ time, delta, still });
    renderer.render(world, camera);
    for (const label of host.querySelectorAll<HTMLElement>("[data-anchor]")) {
      const anchor = scene.anchors?.[label.dataset.anchor ?? ""];
      if (!anchor) continue;
      projected.copy(anchor).project(camera);
      const x = ((projected.x + 1) / 2) * width;
      const half = ((label.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) / 2 + 8;
      const inside = THREE.MathUtils.clamp(x, half, width - half);
      label.style.transform = `translate(${inside}px, ${((1 - projected.y) / 2) * height}px)`;
      label.style.setProperty("--stem", `${THREE.MathUtils.clamp(x - inside, 22 - half, half - 22)}px`);
    }
    if (!ready) { ready = true; options.onReady?.(); }
  };

  const tick = (now: number) => {
    frameId = requestAnimationFrame(tick);
    const wait = now - last;
    const delta = Math.min(0.05, wait / 1000);
    last = now;
    // Slow device: draw fewer pixels instead of fewer frames. Long gaps are the browser pausing, not the scene.
    if (wait < 120) { slow += wait > 24 ? 1 : 0; frames += 1; }
    if (frames >= 50) {
      if (slow > 30 && detail > 0.5) { detail -= 0.17; resize(); }
      slow = frames = 0;
    }
    if (!paused) time += delta;
    draw(paused ? 0.016 : delta);
  };
  const run = () => {
    cancelAnimationFrame(frameId);
    if (!visible || document.hidden) return;
    if (still) { draw(0.016); return; }
    last = performance.now();
    frameId = requestAnimationFrame(tick);
  };

  const resize = () => {
    width = host.clientWidth;
    height = host.clientHeight;
    if (!width || !height) return;
    // Phones get a lower pixel count so the scene stays smooth.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, width < 700 ? 1.6 : 1.75) * detail);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const shift = options.shift?.(camera.aspect) ?? { x: 0, y: 0, zoom: 1 };
    camera.zoom = shift.zoom;
    camera.setViewOffset(width, height, -shift.x * width, -shift.y * height, width, height);
    camera.updateProjectionMatrix();
    if (visible) draw(0.016);
  };

  const onPointer = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    const box = host.getBoundingClientRect();
    pointer.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    pointer.y = ((event.clientY - box.top) / box.height) * 2 - 1;
  };
  let dragFrom: { x: number; turn: number } | undefined;
  const onDown = (event: PointerEvent) => { dragFrom = { x: event.clientX, turn: turn.wanted }; };
  const onDrag = (event: PointerEvent) => {
    if (!dragFrom) return;
    turn.wanted = dragFrom.turn - ((event.clientX - dragFrom.x) / Math.max(width, 1)) * 3.2;
    if (!options.drag) turn.wanted = THREE.MathUtils.clamp(turn.wanted, -0.6, 0.6);
    if (still) draw(0.016);
  };
  const onUp = () => { dragFrom = undefined; if (!options.drag) turn.wanted = 0; if (still) draw(0.016); };

  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  const sight = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; run(); }, { rootMargin: "80px" });
  sight.observe(canvas);
  document.addEventListener("visibilitychange", run);
  if (!still) host.addEventListener("pointermove", onPointer);
  canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onDrag);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  resize();

  const raycaster = new THREE.Raycaster();
  const aim = new THREE.Vector2();
  return {
    /** Draw once more, for example after the story moved on while motion is reduced. */
    refresh: () => { if (still && width) draw(0.016); },
    /** The first of `targets` under a screen point, for clickable models. */
    pick: (clientX: number, clientY: number, targets: THREE.Object3D[]) => {
      const box = canvas.getBoundingClientRect();
      if (!box.width || !box.height) return undefined;
      aim.set(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1);
      raycaster.setFromCamera(aim, camera);
      return raycaster.intersectObjects(targets, false)[0]?.object;
    },
    pause: (value: boolean) => { paused = value; },
    dispose: () => {
      cancelAnimationFrame(frameId);
      sizes.disconnect();
      sight.disconnect();
      document.removeEventListener("visibilitychange", run);
      host.removeEventListener("pointermove", onPointer);
      canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onDrag);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      world.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        for (const material of [object.material].flat() as THREE.Material[]) {
          const map = (material as THREE.MeshStandardMaterial).map;
          map?.dispose();
          material.dispose();
        }
      });
      reflections?.dispose();
      renderer.dispose();
    },
  };
}
export type Stage = NonNullable<ReturnType<typeof mountStage>>;

/** Repeatable random numbers, so the farm looks the same on every visit. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export const standard = (color: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, position: THREE.Vector3Tuple = [0, 0, 0], shadow = true) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(...position);
  item.castShadow = shadow;
  item.receiveShadow = shadow;
  return item;
}

/** Collects coloured triangles into one geometry. `sway` says how much a point moves in the wind. */
class Triangles {
  position: number[] = [];
  color: number[] = [];
  sway: number[] = [];
  private tint = new THREE.Color();
  add(points: THREE.Vector3[], color: number, shade = 1, sway = [0, 0, 0]) {
    this.tint.set(color).multiplyScalar(shade);
    points.forEach((point, index) => {
      this.position.push(point.x, point.y, point.z);
      this.color.push(this.tint.r, this.tint.g, this.tint.b);
      this.sway.push(sway[index] ?? 0);
    });
  }
  solid(geometry: THREE.BufferGeometry, color: number, shade = 1, sway = 0) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const points = flat.getAttribute("position");
    for (let i = 0; i < points.count; i += 3) {
      const corners = [0, 1, 2].map(corner => new THREE.Vector3().fromBufferAttribute(points, i + corner));
      this.add(corners, color, shade * (0.94 + ((i * 7) % 11) / 90), [sway, sway, sway]);
    }
    geometry.dispose();
  }
  build() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(this.position, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(this.color, 3));
    geometry.setAttribute("sway", new THREE.Float32BufferAttribute(this.sway, 1));
    geometry.computeVertexNormals();
    return geometry;
  }
}

export type PalmShape = { height: number; fronds: number; reach: number; dates?: number; seed: number };

/** A date palm: ringed trunk, arching fronds with separate leaflets, and optional date clusters. */
export function palmGeometry({ height, fronds, reach, dates = 0, seed }: PalmShape) {
  const random = seeded(seed);
  const shape = new Triangles();
  const lean = (random() - 0.5) * 0.16;
  const rings = Math.max(3, Math.round(height / 0.17));
  for (let ring = 0; ring < rings; ring++) {
    const along = ring / rings;
    const radius = 0.115 - along * 0.035;
    const part = new THREE.CylinderGeometry(radius * 1.24, radius * 0.86, height / rings + 0.012, 7, 1);
    part.rotateY(ring * 0.45);
    part.translate(lean * along * along, (ring + 0.5) * (height / rings), 0);
    shape.solid(part, ring % 2 ? 0x8d6a45 : 0x78583a);
  }
  const crown = new THREE.Vector3(lean, height, 0);
  const up = new THREE.Vector3(0, 1, 0);
  for (let frond = 0; frond < fronds; frond++) {
    const order = frond / fronds;
    const angle = frond * 2.39996 + random() * 0.3;
    const length = reach * (0.8 + random() * 0.28) * (0.8 + order * 0.28);
    const rise = 1.02 - order * 1.02;
    const droop = 0.5 + order * 0.52;
    const outward = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
    const side = new THREE.Vector3().crossVectors(outward, up).normalize();
    const spine = (t: number) => crown.clone()
      .addScaledVector(outward, length * (t - 0.12 * t * t))
      .addScaledVector(up, length * (rise * t - droop * t * t) + 0.03);
    const steps = 11;
    const green = [0x5f8a4c, 0x4f7d48, 0x6f9650, 0x44703f][frond % 4];
    for (let step = 0; step < steps; step++) {
      const t = step / steps;
      const a = spine(t);
      const b = spine(t + 1 / steps);
      const thick = 0.018 * (1 - t) + 0.005;
      shape.add([a.clone().addScaledVector(side, thick), a.clone().addScaledVector(side, -thick), b], 0x9aa35c, 1, [t * t, t * t, t * t]);
      if (step === 0) continue;
      const forward = b.clone().sub(a).normalize();
      const leaf = reach * 0.36 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.84)), 0.75);
      for (const direction of [1, -1]) {
        const tip = a.clone()
          .addScaledVector(side, direction * leaf * 0.82)
          .addScaledVector(forward, leaf * 0.62)
          .addScaledVector(up, -leaf * (0.2 + random() * 0.16));
        const root = a.clone().addScaledVector(forward, (length / steps) * 0.86);
        const corners = direction > 0 ? [a, root, tip] : [root, a, tip];
        shape.add(corners, green, 0.86 + random() * 0.3, [t * t, t * t, t * t * 1.25]);
      }
    }
  }
  for (let cluster = 0; cluster < dates; cluster++) {
    const angle = (cluster / dates) * Math.PI * 2 + 0.5;
    for (let fruit = 0; fruit < 9; fruit++) {
      const berry = new THREE.IcosahedronGeometry(0.036 + random() * 0.012, 0);
      berry.translate(
        lean + Math.cos(angle) * (0.2 + random() * 0.09), height - 0.1 - fruit * 0.026 - random() * 0.05,
        Math.sin(angle) * (0.2 + random() * 0.09),
      );
      shape.solid(berry, fruit % 3 ? 0xc9762b : 0xe0a03c);
    }
  }
  return shape.build();
}

/** A low tuft of leaves for vegetables, herbs and young plants. */
export function tuftGeometry(seed: number, color = 0x6fa052, size = 0.24) {
  const random = seeded(seed);
  const shape = new Triangles();
  for (let leaf = 0; leaf < 9; leaf++) {
    const angle = leaf * 2.4;
    const tip = new THREE.Vector3(Math.cos(angle) * size, size * (0.6 + random() * 0.6), Math.sin(angle) * size);
    const wide = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(size * 0.26);
    const middle = tip.clone().multiplyScalar(0.55);
    shape.add([new THREE.Vector3(), middle.clone().add(wide), tip], color, 0.85 + random() * 0.3, [0, 0.1, 0.2]);
    shape.add([new THREE.Vector3(), tip, middle.clone().sub(wide)], color, 0.75 + random() * 0.3, [0, 0.2, 0.1]);
  }
  return shape.build();
}

/** Round-crowned fruit tree for orchards. */
export function treeGeometry(seed: number, color = 0x5d8348, fruit = 0) {
  const random = seeded(seed);
  const shape = new Triangles();
  const trunk = new THREE.CylinderGeometry(0.05, 0.08, 0.6, 6);
  trunk.translate(0, 0.3, 0);
  shape.solid(trunk, 0x80603f);
  for (let puff = 0; puff < 6; puff++) {
    const ball = new THREE.IcosahedronGeometry(0.27 + random() * 0.12, 1);
    const angle = puff * 1.1;
    const spread = puff ? 0.24 : 0;
    ball.translate(Math.cos(angle) * spread, 0.78 + (puff % 3) * 0.14, Math.sin(angle) * spread);
    shape.solid(ball, color, 0.86 + random() * 0.28, 0.06);
  }
  for (let item = 0; item < fruit; item++) {
    const ball = new THREE.IcosahedronGeometry(0.055, 0);
    const angle = random() * Math.PI * 2;
    ball.translate(Math.cos(angle) * 0.46, 0.66 + random() * 0.42, Math.sin(angle) * 0.46);
    shape.solid(ball, 0xc4472f);
  }
  return shape.build();
}

export type Wind = { value: number };

/** Vertex-coloured material that bends plants in the wind. All plants share one clock. */
export function plantMaterial(wind: Wind) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  material.onBeforeCompile = shader => {
    shader.uniforms.wind = wind;
    shader.vertexShader = `attribute float sway;\nuniform float wind;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      float place = 0.0;
      #ifdef USE_INSTANCING
        place = instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.45;
      #endif
      transformed.x += sin(wind * 1.5 + place) * sway * 0.085;
      transformed.y += sin(wind * 2.3 + place * 1.7 + position.x * 3.0) * sway * 0.04;`);
  };
  return material;
}

export type Spot = { x: number; z: number; y?: number; scale?: number; turn?: number };

export function scatter(geometry: THREE.BufferGeometry, material: THREE.Material, spots: Spot[]) {
  const group = new THREE.InstancedMesh(geometry, material, spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach((spot, index) => {
    dummy.position.set(spot.x, spot.y ?? 0, spot.z);
    dummy.rotation.y = spot.turn ?? index * 2.1;
    dummy.scale.setScalar(spot.scale ?? 1);
    dummy.updateMatrix();
    group.setMatrixAt(index, dummy.matrix);
  });
  group.castShadow = true;
  group.receiveShadow = true;
  group.computeBoundingSphere();
  return group;
}

export type Layer = { depth: number; color: number; emissive?: number };

/** A block of desert cut out of the ground, with dunes on top and visible layers on its sides. */
export function desertBlock(options: {
  width: number; depth: number; power?: number; layers: Layer[];
  height: (x: number, z: number) => number; light?: number; dark?: number;
}) {
  const { width, depth, layers, height } = options;
  const power = options.power ?? 4;
  const group = new THREE.Group();
  const rim = (angle: number) => {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return 1 / Math.pow(Math.pow(Math.abs(c) / (width / 2), power) + Math.pow(Math.abs(s) / (depth / 2), power), 1 / power);
  };
  const segments = 160;
  const rings = 56;
  const position: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const light = new THREE.Color(options.light ?? 0xf0c98b);
  const dark = new THREE.Color(options.dark ?? 0xd29a5c);
  const tint = new THREE.Color();
  const point = (ring: number, segment: number) => {
    const angle = (segment / segments) * Math.PI * 2;
    const distance = (ring / rings) * rim(angle);
    return [Math.cos(angle) * distance, Math.sin(angle) * distance] as const;
  };
  for (let ring = 0; ring <= rings; ring++) {
    for (let segment = 0; segment <= segments; segment++) {
      const [x, z] = point(ring, segment);
      const y = height(x, z);
      position.push(x, y, z);
      const ripple = Math.sin(x * 5.2 + z * 2.1 + Math.sin(z * 1.4) * 1.6) * 0.5 + 0.5;
      tint.copy(dark).lerp(light, THREE.MathUtils.clamp(0.5 + y * 0.28 + ripple * 0.16, 0, 1));
      color.push(tint.r, tint.g, tint.b);
      if (ring < rings && segment < segments) {
        const a = ring * (segments + 1) + segment;
        const b = a + segments + 1;
        index.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const top = new THREE.BufferGeometry();
  top.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  top.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
  top.setIndex(index);
  top.computeVertexNormals();
  const surface = mesh(top, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  surface.castShadow = true;
  group.add(surface);

  let from = 0;
  layers.forEach((layer, number) => {
    const to = from - layer.depth;
    const wall: number[] = [];
    const faces: number[] = [];
    for (let segment = 0; segment <= segments; segment++) {
      const [x, z] = point(rings, segment);
      const shrink = (y: number) => 1 + y * 0.018;
      const upper = number === 0 ? height(x, z) : from;
      const wave = Math.sin(segment * 0.22 + number) * 0.05;
      const lower = number === layers.length - 1 ? to : to + wave;
      const upperWave = number === 0 ? 0 : Math.sin(segment * 0.22 + number - 1) * 0.05;
      wall.push(x * shrink(upper), upper + upperWave, z * shrink(upper), x * shrink(lower), lower, z * shrink(lower));
      if (segment < segments) faces.push(segment * 2, segment * 2 + 2, segment * 2 + 1, segment * 2 + 1, segment * 2 + 2, segment * 2 + 3);
    }
    const side = new THREE.BufferGeometry();
    side.setAttribute("position", new THREE.Float32BufferAttribute(wall, 3));
    side.setIndex(faces);
    side.computeVertexNormals();
    const strip = mesh(side, standard(layer.color, { emissive: layer.emissive ?? 0, emissiveIntensity: layer.emissive ? 0.55 : 0, side: THREE.DoubleSide, roughness: 0.95 }), [0, 0, 0], false);
    strip.receiveShadow = true;
    group.add(strip);
    from = to;
  });
  return group;
}

const pipePath = (points: THREE.Vector3Tuple[]) => {
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < points.length; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(...points[i - 1]), new THREE.Vector3(...points[i])));
  return path;
};

let pulse: HTMLCanvasElement | undefined;
function pulseImage() {
  if (pulse) return pulse;
  pulse = document.createElement("canvas");
  pulse.width = 64;
  pulse.height = 1;
  const context = pulse.getContext("2d")!;
  const gradient = context.createLinearGradient(0, 0, 64, 0);
  gradient.addColorStop(0, "#0b3b3a");
  gradient.addColorStop(0.45, "#2fb6a4");
  gradient.addColorStop(0.72, "#c6fff0");
  gradient.addColorStop(0.8, "#2fb6a4");
  gradient.addColorStop(1, "#0b3b3a");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 1);
  return pulse;
}

/** A pipe with light pulses that travel along it. Call `flow` every frame. */
export function pipe(points: THREE.Vector3Tuple[], radius = 0.055) {
  const path = pipePath(points);
  const length = path.getLength();
  const map = new THREE.CanvasTexture(pulseImage());
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.set(Math.max(1, length / 1.7), 1);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  const tube = mesh(new THREE.TubeGeometry(path, Math.max(8, Math.round(length * 7)), radius, 8), material);
  tube.receiveShadow = false;
  return { tube, material, flow: (distance: number) => { map.offset.x = -(distance / 1.7) % 1; } };
}

/** A simple friendly figure. Limbs are returned so a scene can move them. */
export function person(colors: { clothes: number; skin?: number; head?: number; legs?: number; robe?: boolean }, height = 0.78) {
  const group = new THREE.Group();
  const clothes = standard(colors.clothes);
  const skin = standard(colors.skin ?? 0xb98258);
  const body = mesh(colors.robe
    ? new THREE.CylinderGeometry(0.085, 0.15, 0.5, 12)
    : new THREE.CapsuleGeometry(0.1, 0.17, 4, 12), clothes, [0, colors.robe ? 0.29 : 0.41, 0]);
  const head = mesh(new THREE.SphereGeometry(0.085, 16, 12), skin, [0, 0.67, 0]);
  const cover = mesh(new THREE.SphereGeometry(0.096, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), standard(colors.head ?? 0xf6f0e2), [0, 0.685, -0.006]);
  group.add(body, head, cover);
  const limb = (x: number, y: number, length: number, material: THREE.Material, radius: number) => {
    const joint = new THREE.Group();
    joint.position.set(x, y, 0);
    joint.add(mesh(new THREE.CapsuleGeometry(radius, length, 3, 8), material, [0, -length / 2 - radius * 0.4, 0]));
    group.add(joint);
    return joint;
  };
  const arms = [limb(-0.13, 0.54, 0.19, clothes, 0.032), limb(0.13, 0.54, 0.19, clothes, 0.032)];
  arms[0].rotation.z = -0.16;
  arms[1].rotation.z = 0.16;
  const legs = colors.robe ? [] : [limb(-0.05, 0.29, 0.2, standard(colors.legs ?? 0x35504c), 0.042), limb(0.05, 0.29, 0.2, standard(colors.legs ?? 0x35504c), 0.042)];
  group.scale.setScalar(height / 0.78);
  return { group, arms, legs, head };
}

/** Moves a value towards a target at a steady, frame-rate independent pace. */
export const glide = (now: number, wanted: number, delta: number, speed = 3) => now + (wanted - now) * (1 - Math.exp(-delta * speed));
