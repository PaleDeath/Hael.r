import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { field, poseFor, SCENES, type Pose, type SceneName } from './field';
import type { Brain } from './shapes';
import { fragmentShader, groundFragment, groundVertex, PULSES, TRAIL, vertexShader } from './shader';
import { prefersReducedMotion } from '../../utils/motion';

const CAMERA_Z = 7;
const FOV = 30;
const [NEAR, FAR] = [1, 30];
const HALF_H = Math.tan((FOV * Math.PI) / 360) * CAMERA_Z;

/** Kept as plain sRGB numbers: the shader writes them out untouched, and dusk blends evenly. */
const color = (hex: string) => new THREE.Color(hex).convertLinearToSRGB();
const PAPER = color('#f5f5f0');
const NIGHT = color('#12100e');
const INK = color('#1a1a1a');
const CHALK = color('#e9e2d6');
const COPPER = color('#b0632f');
const EMBER = color('#f09a5c');
/** An overcast sky for the middle of the mood dial. */
const GREY = color('#dcddd7');
const buffer = new THREE.Vector2();

const LAST = SCENES.length - 1;
const WEATHER = SCENES.indexOf('weather');
const damp = THREE.MathUtils.damp;
const smooth = (t: number) => t * t * (3 - 2 * t);

/** The page goes dark for three chapters; breathing and mood decide how it comes back. */
const nightFor = (name: SceneName, pose: Pose) => {
  if (name === 'breath') return field.breaths >= 3 ? 0 : 1;
  if (name === 'weather') return field.mood < 0.4 ? 1 : 0;
  return pose.night;
};

type Baked = Brain & { layers: Float32Array };
let baked: Promise<Baked> | undefined;

/** Loads and shapes the dots once per visit, in a worker. */
function bake(count: number): Promise<Baked> {
  baked ??= new Promise<Baked>((resolve, reject) => {
    field.load = 0.05;
    const worker = new Worker(new URL('./bake.worker.ts', import.meta.url), { type: 'module' });
    const fail = (e: unknown) => {
      baked = undefined;
      worker.terminate();
      reject(e);
    };
    worker.onerror = fail;
    worker.onmessage = ({ data }) => {
      if (data.error) fail(data.error);
      else if (data.layers) {
        worker.terminate();
        resolve(data);
      } else field.load = data.progress;
    };
    worker.postMessage(count);
  });
  return baked;
}

interface Stop {
  layer: number;
  top: number;
  hold: number;
}

/** Each [data-scene] element holds its scene while it fills the screen; the gaps between are the morphs. */
function measure(root: HTMLElement): Stop[] {
  const vh = window.innerHeight;
  return [...root.querySelectorAll<HTMLElement>('[data-scene]')].map((el) => {
    const top = el.getBoundingClientRect().top + window.scrollY;
    return { layer: SCENES.indexOf(el.dataset.scene as SceneName), top, hold: Math.max(0, el.offsetHeight - vh) };
  });
}

function stageAt(stops: Stop[], y: number): number {
  if (!stops.length) return 1;
  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    if (y <= s.top + s.hold) {
      const prev = stops[i - 1];
      if (y >= s.top || !prev) return s.layer;
      const start = prev.top + prev.hold;
      return prev.layer + smooth((y - start) / (s.top - start)) * (s.layer - prev.layer);
    }
  }
  return stops[stops.length - 1].layer;
}

function Dots({ brain, columns, root }: { brain: Baked; columns: number; root: HTMLElement }) {
  const group = useRef<THREE.Points>(null);
  const { size, gl, camera } = useThree();
  const calm = useMemo(prefersReducedMotion, []);
  const stops = useRef<Stop[]>([]);
  const now = useRef({ awake: false, stage: 0, frames: 0, pulse: 0, px: 0, py: 0, night: 0, base: 0, tone: '', menu: '', cursor: '', near: -1, air: 0 });

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const normal = new Float32Array(brain.count * 3);
    const cavity = new Float32Array(brain.count);
    for (let i = 0; i < brain.count; i++) {
      normal.set(brain.surface.subarray(i * 4, i * 4 + 3), i * 3);
      cavity[i] = brain.surface[i * 4 + 3];
    }
    // "position" carries the cortex normal; real positions live in the layer texture.
    g.setAttribute('position', new THREE.BufferAttribute(normal, 3));
    g.setAttribute('aCavity', new THREE.BufferAttribute(cavity, 1));
    return g;
  }, [brain]);

  const [material, ground, hidden, depth] = useMemo(() => {
    const shapes = new THREE.DataArrayTexture(brain.layers, columns, brain.count / columns, SCENES.length);
    shapes.type = THREE.FloatType;
    shapes.needsUpdate = true;
    const target = new THREE.WebGLRenderTarget(2, 2, { depthTexture: new THREE.DepthTexture(2, 2) });
    const dots = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: {
        uShapes: { value: shapes },
        uWidth: { value: columns },
        uLast: { value: LAST },
        uStage: { value: 0 },
        uTime: { value: 0 },
        uSize: { value: 2 },
        uBase: { value: 0 },
        uBloom: { value: new THREE.Vector3(0, 0, -1) },
        uAspect: { value: 1 },
        uUnrest: { value: 0 },
        uBreath: { value: 0 },
        uBreathLag: { value: 0 },
        uMood: { value: 0.5 },
        uFocus: { value: CAMERA_Z },
        uSeed: { value: new THREE.Vector4(0, 0, 0, 0.03) },
        uTrail: { value: Array.from({ length: TRAIL }, () => new THREE.Vector4()) },
        uPulse: { value: Array.from({ length: PULSES }, () => new THREE.Vector3(0, 0, 9)) },
        uDepth: { value: target.depthTexture },
        uNearFar: { value: new THREE.Vector2(NEAR, FAR) },
        uInk: { value: INK },
        uChalk: { value: CHALK },
        uCopper: { value: COPPER },
        uEmber: { value: EMBER },
      },
    });
    const solid = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      defines: { SOLID: '' },
      colorWrite: false,
      uniforms: dots.uniforms,
    });
    const surfaces = new THREE.Scene();
    const copy = new THREE.Points(geometry, solid);
    copy.frustumCulled = false;
    copy.matrixAutoUpdate = copy.matrixWorldAutoUpdate = false;
    surfaces.add(copy);
    const behind = new THREE.ShaderMaterial({
      vertexShader: groundVertex,
      fragmentShader: groundFragment,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uBase: dots.uniforms.uBase,
        uBloom: dots.uniforms.uBloom,
        uAspect: dots.uniforms.uAspect,
        uPixel: { value: 0.002 },
        uPaper: { value: PAPER.clone() },
        uNight: { value: NIGHT },
      },
    });
    return [dots, behind, surfaces, target];
  }, [brain, columns, geometry]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.uniforms.uShapes.value.dispose();
      material.dispose();
      ground.dispose();
      ((hidden.children[0] as THREE.Points).material as THREE.Material).dispose();
      depth.depthTexture?.dispose();
      depth.dispose();
    },
    [geometry, material, ground, hidden, depth],
  );

  useEffect(() => {
    const read = () => {
      stops.current = measure(root);
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(root);
    window.addEventListener('resize', read);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', read);
    };
  }, [root]);

  useFrame((_, rawDelta) => {
    const points = group.current;
    if (!points) return;
    const dt = Math.min(rawDelta, 0.05);
    const s = now.current;
    const u = material.uniforms;
    const aspect = size.width / size.height;
    const halfW = HALF_H * aspect;
    const tall = aspect < 0.95;

    // The menu pins <body>, which reads as scroll 0: hold still until it closes.
    const pinned = document.body.style.position === 'fixed';
    const target = pinned ? s.stage : stageAt(stops.current, window.scrollY);

    // While the opening plays (see Arrival) it drives the scene; after that the scroll does.
    const arriving = field.dawn < 1;
    if (field.arrive < 1) s.stage = field.arrive;
    else if (s.frames === 0 && (calm || window.scrollY > size.height * 0.5)) s.stage = target;
    else s.stage = damp(s.stage, arriving ? 1 : target, 5, dt);

    const from = Math.min(LAST, Math.floor(s.stage));
    const to = Math.min(LAST, from + 1);
    const t = s.stage - from;
    const [A, B] = [poseFor(SCENES[from], tall), poseFor(SCENES[to], tall)];
    const at = (k: keyof Pose) => A[k] + (B[k] - A[k]) * t;

    const time = (u.uTime.value += calm ? 0 : dt);
    const lean = calm ? 0 : 1;
    s.px = damp(s.px, field.pointer.x, 3, dt);
    s.py = damp(s.py, field.pointer.y, 3, dt);
    const centred = arriving ? field.spin : 0;
    // Narrow windows shrink the field so it never leaves the screen.
    const scale = at('scale') * (tall ? 1 : Math.min(1, aspect / 1.6)) * (1 + centred * 0.2);
    points.position.set(at('x') * halfW, at('y') * HALF_H * (1 - centred), 0);
    points.scale.setScalar(scale);
    points.rotation.set(
      at('rx') + lean * (Math.sin(time * 0.4) * 0.03 - s.py * 0.12),
      at('ry') - field.spin * 4 + lean * (Math.sin(time * 0.23) * 0.14 + s.px * 0.22),
      0,
    );

    // Day and night never cross-fade: the new one spreads out from the field until it fills the screen.
    const q = smooth(Math.min(1, Math.max(0, (t - 0.15) / 0.6)));
    const goal = nightFor(SCENES[from], A) * (1 - q) + nightFor(SCENES[to], B) * q;
    s.night = arriving ? 1 - field.dawn : damp(s.night, goal, 5, dt);
    if (arriving && field.dawn === 0) s.base = 1;
    if (Math.abs(s.night - goal) < 0.002) s.night = goal;
    if (s.night === 0 || s.night === 1) s.base = s.night;
    const spread = Math.abs(s.night - s.base);
    const [cx, cy] = [at('x') * aspect, at('y') * (1 - centred)];
    const far = Math.hypot(aspect + Math.abs(cx), 1 + Math.abs(cy));
    const radius = calm ? (spread > 0.5 ? far : -1) : spread > 0 ? spread * far : -1;
    const toneAt = (x: number, y: number) =>
      Math.hypot(x * aspect - cx, y - cy) < radius === (s.base === 0) ? 'dark' : 'light';
    u.uBase.value = s.base;
    u.uBloom.value.set(cx, cy, radius);
    u.uAspect.value = aspect;
    u.uStage.value = s.stage;
    u.uUnrest.value = at('unrest') * (calm ? 0.4 : 0.8 + 0.35 * Math.sin(time * 1.2));
    // Damped twice, so pressing or letting go mid-breath bends the motion and never jerks it.
    s.air = damp(s.air, field.breath, 9, dt);
    u.uBreath.value = damp(u.uBreath.value, s.air, 9, dt);
    u.uBreathLag.value = damp(u.uBreathLag.value, u.uBreath.value, 2.2, dt);
    u.uMood.value = damp(u.uMood.value, field.mood, 3.5, dt);
    u.uSize.value = gl.getPixelRatio() * Math.sqrt(98304 / brain.count) * (tall ? 1.15 : 1.0) * (size.height / 420) * Math.sqrt(scale / 1.2);

    // The full stop it starts from, or the one it comes to rest in.
    const dot =
      root.querySelector('[data-stop="load"]') ??
      root.querySelector(s.stage < LAST / 2 ? '[data-stop="first"]' : '[data-stop="last"]');
    if (dot) {
      const r = dot.getBoundingClientRect();
      u.uSeed.value.set(
        ((r.left + r.width / 2) / size.width - 0.5) * 2 * halfW,
        -((r.top + r.height / 2) / size.height - 0.5) * 2 * HALF_H,
        0,
        (r.width / 2 / size.height) * 2 * HALF_H,
      );
    }

    // The pointer's wake: each point chases the one ahead, so it bends and settles like water.
    const trail = u.uTrail.value as THREE.Vector4[];
    const [wx, wy] = [field.pointer.x * halfW, field.pointer.y * HALF_H];
    if (!s.awake) {
      // Starts where the pointer is, or its first move would sweep across from the centre.
      for (const p of trail) p.set(wx, wy, 0, 0);
      s.awake = field.pointer.active && !arriving;
    }
    trail.forEach((p, i) => {
      const [ox, oy] = [p.x, p.y];
      const ahead = trail[i - 1];
      p.x = damp(p.x, ahead ? ahead.x : wx, ahead ? 14 : 16, dt);
      p.y = damp(p.y, ahead ? ahead.y : wy, ahead ? 14 : 16, dt);
      const pull = 0.09 / Math.max(dt, 0.001);
      const [vx, vy] = calm ? [0, 0] : [(p.x - ox) * pull, (p.y - oy) * pull];
      const cap = Math.min(1, 0.42 / (Math.hypot(vx, vy) + 1e-5));
      p.z = damp(p.z, vx * cap, 5, dt);
      p.w = damp(p.w, vy * cap, 5, dt);
    });
    const pulses = u.uPulse.value as THREE.Vector3[];
    for (const p of pulses) p.z += dt;
    if (field.pressed) {
      field.pressed = false;
      if (!calm) pulses[s.pulse++ % PULSES].set(wx, wy, 0);
    }

    const overcast = Math.max(0, 1 - Math.abs(s.stage - WEATHER)) * Math.max(0, 1 - Math.abs(u.uMood.value - 0.5) * 4);
    ground.uniforms.uPaper.value.copy(PAPER).lerp(GREY, overcast);
    ground.uniforms.uPixel.value = 2 / size.height;

    // Record the nearest surfaces first; the dots read them to know what is hidden.
    gl.getDrawingBufferSize(buffer);
    const [bw, bh] = [Math.ceil(buffer.x / 2), Math.ceil(buffer.y / 2)];
    if (depth.width !== bw || depth.height !== bh) depth.setSize(bw, bh);
    points.updateMatrixWorld();
    hidden.children[0].matrixWorld.copy(points.matrixWorld);
    gl.setRenderTarget(depth);
    gl.clear();
    gl.render(hidden, camera);
    gl.setRenderTarget(null);
    if (s.frames++ === 2) field.ready = true;

    // Words, menu and cursor each take the tone of the ground they stand on.
    const html = document.documentElement.dataset;
    const tone = s.night > 0.5 ? 'dark' : 'light';
    if (tone !== s.tone) html.tone = s.tone = tone;
    const menu = toneAt(1 - 120 / size.width, 1 - 90 / size.height);
    if (menu !== s.menu) html.menuTone = s.menu = menu;
    const cursor = toneAt(field.pointer.x, field.pointer.y);
    if (cursor !== s.cursor) html.cursorTone = s.cursor = cursor;
    const near = Math.round(s.stage);
    if (near !== s.near) root.dataset.now = SCENES[(s.near = near)];
  });

  return (
    <>
      <mesh material={ground} frustumCulled={false} renderOrder={0}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <points ref={group} geometry={geometry} material={material} frustumCulled={false} renderOrder={1} />
    </>
  );
}

/** The dots behind the home page. Everything else on the page works without it. */
export default function MindField({ root }: { root: HTMLElement }) {
  const [brain, setBrain] = useState<Baked | null>(null);
  const [sharpness, setSharpness] = useState(1.75);
  // Phones draw 256 x 160 dots, everything else 384 x 256.
  const small = useMemo(() => window.innerWidth < 768 || (navigator.hardwareConcurrency ?? 8) <= 4, []);

  useEffect(() => {
    let live = true;
    field.ready = false;
    bake(small ? 40960 : 98304)
      .then((b) => {
        field.load = 1;
        if (live) setBrain(b);
      })
      .catch((e) => {
        console.error('Home scene unavailable:', e);
        field.failed = true;
      });
    return () => {
      live = false;
      const html = document.documentElement.dataset;
      delete html.tone;
      delete html.menuTone;
      delete html.cursorTone;
    };
  }, [small]);

  return (
    <Canvas
      dpr={[1, Math.min(sharpness, small ? 1.5 : 1.75)]}
      camera={{ position: [0, 0, CAMERA_Z], fov: FOV, near: NEAR, far: FAR }}
      gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
      flat
      linear
      style={{ pointerEvents: 'none' }}
    >
      {/* Smooth beats sharp: a machine that can't keep up draws fewer pixels. */}
      {brain && <PerformanceMonitor onDecline={() => setSharpness((v) => Math.max(1, v - 0.25))} />}
      {brain && <Dots brain={brain} columns={brain.count === 40960 ? 256 : 384} root={root} />}
    </Canvas>
  );
}
