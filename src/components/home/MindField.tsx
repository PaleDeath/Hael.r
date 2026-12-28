import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import * as THREE from 'three';
import { coverPose, field, poseFor, SCENES, type Pose, type SceneName } from './field';
import type { Brain } from './shapes';
import { fragmentShader, groundFragment, groundVertex, PULSES, TRAIL, vertexShader } from './shader';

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
      // Give the dots the whole scroll distance. Each one eases on its own clock.
      return prev.layer + ((y - start) / (s.top - start)) * (s.layer - prev.layer);
    }
  }
  return stops[stops.length - 1].layer;
}

interface FieldProps {
  root: HTMLElement;
  onScene: (scene: SceneName) => void;
  calm: boolean;
}

function Dots({ brain, columns, root, onScene, calm }: FieldProps & { brain: Baked; columns: number }) {
  const group = useRef<THREE.Points>(null);
  const destination = useMemo(() => new THREE.Object3D(), []);
  const { size, gl, camera, invalidate } = useThree();
  const stops = useRef<Stop[]>([]);
  const now = useRef({ awake: false, stage: 0, frames: 0, pulse: 0, turn: 0, px: 0, py: 0, night: 0, base: 0, tone: '', menu: '', cursor: '', near: -1, air: 0 });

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
        uStill: { value: false },
        uDestination: { value: destination.matrix },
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
        uMoving: { value: false },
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
  }, [brain, columns, geometry, destination]);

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
    const redraw = () => invalidate();
    const read = () => {
      stops.current = measure(root);
      if (calm) redraw();
    };
    read();
    const ro = new ResizeObserver(read);
    ro.observe(root);
    window.addEventListener('resize', read);
    if (calm) {
      field.redraw = redraw;
      window.addEventListener('scroll', redraw, { passive: true });
    }
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', read);
      window.removeEventListener('scroll', redraw);
      if (field.redraw === redraw) field.redraw = undefined;
    };
  }, [root, calm, invalidate]);

  useFrame((_, rawDelta) => {
    const points = group.current;
    if (!points) return;
    const dt = Math.max(0, Math.min(rawDelta, 0.05));
    const s = now.current;
    const u = material.uniforms;
    const aspect = size.width / size.height;
    const halfW = HALF_H * aspect;
    const tall = aspect < 0.95;

    const target = stageAt(stops.current, window.scrollY);

    // While the opening plays (see Arrival) it drives the scene; after that the scroll does.
    const arriving = field.dawn < 1;
    if (field.arrive < 1) s.stage = field.arrive;
    else if (calm || (s.frames === 0 && !arriving)) s.stage = target;
    else {
      // Allow a little more time for one handoff, but keep up with chapter jumps.
      const rate = arriving || Math.abs(target - s.stage) > 1 ? 5 : 3.85;
      s.stage = damp(s.stage, arriving ? 1 : target, rate, dt);
    }
    // Let the shader skip the second shape once the scroll has settled.
    if (!arriving && Math.abs(s.stage - target) < 0.0001) s.stage = target;

    const from = Math.min(LAST, Math.floor(s.stage));
    const to = Math.min(LAST, from + 1);
    const progress = s.stage - from;
    const t = from > 0 ? smooth(progress) : progress;
    const [A, B] = [poseFor(SCENES[from], tall, size.height), poseFor(SCENES[to], tall, size.height)];
    const at = (k: keyof Pose) => A[k] + (B[k] - A[k]) * t;

    const time = (u.uTime.value += calm ? 0 : dt);
    const lean = calm ? 0 : 1;
    s.px = damp(s.px, field.pointer.x, 3, dt);
    s.py = damp(s.py, field.pointer.y, 3, dt);
    s.turn = calm ? field.turn : damp(s.turn, field.turn, 14, dt);

    const centred = arriving ? field.spin : 0;
    // Narrow windows shrink the field so it never leaves the screen.
    const cover = Math.max(0, 1 - Math.abs(s.stage - 1));
    const fit = tall ? Math.min(1, aspect / 0.42) : Math.min(1, aspect / 1.6);
    const scale = at('scale') * fit * (1 + centred * 0.2);
    const tilt = lean * (Math.sin(time * 0.4) * 0.023 - s.py * 0.07);
    const yaw = lean * (Math.sin(time * 0.23) * 0.09 + s.px * 0.12);
    if (from > 0 && !calm && !arriving) {
      // Keep both figures in their own positions. A dot can still be sitting
      // on the old surface while another has already reached the new one.
      points.position.set(A.x * halfW, A.y * HALF_H, 0);
      points.scale.setScalar(A.scale * fit);
      points.rotation.set(A.rx + tilt, A.ry + yaw + (from === 1 ? s.turn : 0), 0);
      if (progress > 0) {
        destination.position.set(B.x * halfW, B.y * HALF_H, 0);
        destination.scale.setScalar(B.scale * fit);
        destination.rotation.set(B.rx + tilt, B.ry + yaw, 0);
        destination.updateMatrix();
      }
    } else {
      points.position.set(at('x') * halfW * (1 - centred), at('y') * HALF_H * (1 - centred), 0);
      points.scale.setScalar(scale);
      points.rotation.set(at('rx') + tilt, at('ry') + s.turn * cover - field.spin * 4 + yaw, 0);
    }

    if (from === 1 && !calm) {
      coverPose.brain = brain;
      coverPose.x = points.position.x / halfW;
      coverPose.y = points.position.y / HALF_H;
      coverPose.scale = points.scale.x / HALF_H;
      coverPose.rx = points.rotation.x;
      coverPose.ry = points.rotation.y;
    }

    // Day and night never cross-fade: the new one spreads out from the field until it fills the screen.
    const q = smooth(Math.min(1, Math.max(0, (t - 0.15) / 0.6)));
    const goal = nightFor(SCENES[from], A) * (1 - q) + nightFor(SCENES[to], B) * q;
    s.night = arriving ? 1 - field.dawn : calm ? goal : damp(s.night, goal, 5, dt);
    if (arriving && field.dawn === 0) s.base = 1;
    if (Math.abs(s.night - goal) < 0.002) s.night = goal;
    if (s.night === 0 || s.night === 1) s.base = s.night;
    const spread = Math.abs(s.night - s.base);
    const [cx, cy] = [at('x') * aspect * (1 - centred), at('y') * (1 - centred)];
    const far = Math.hypot(aspect + Math.abs(cx), 1 + Math.abs(cy));
    const radius = calm ? (spread > 0.5 ? far : -1) : spread > 0 ? spread * far : -1;
    const toneAt = (x: number, y: number) =>
      Math.hypot(x * aspect - cx, y - cy) < radius === (s.base === 0) ? 'dark' : 'light';
    u.uBase.value = s.base;
    u.uBloom.value.set(cx, cy, radius);
    u.uAspect.value = aspect;
    u.uStage.value = s.stage;
    u.uStill.value = calm;
    u.uUnrest.value = at('unrest') * (calm ? 0.4 : 0.8 + 0.35 * Math.sin(time * 1.2));
    // Damped twice, so pressing or letting go mid-breath bends the motion and never jerks it.
    s.air = calm ? 0 : damp(s.air, field.breath, 9, dt);
    u.uBreath.value = damp(u.uBreath.value, s.air, 9, dt);
    u.uBreathLag.value = damp(u.uBreathLag.value, u.uBreath.value, 2.2, dt);
    u.uMood.value = calm ? field.mood : damp(u.uMood.value, field.mood, 3.5, dt);
    const weight = tall ? 1.08 - cover * 0.3 : 1;
    u.uSize.value = gl.getPixelRatio() * Math.sqrt(98304 / brain.count) * weight * (size.height / 420) * Math.sqrt(scale / 1.2);

    // The full stop it starts from, or the one it comes to rest in.
    const dot = arriving || s.stage > LAST - 1
      ? root.querySelector(arriving ? '[data-stop="load"]' : '[data-stop="last"]')
      : null;
    if (dot) {
      const r = dot.getBoundingClientRect();
      u.uSeed.value.set(
        ((r.left + r.width / 2) / size.width - 0.5) * 2 * halfW,
        -((r.top + r.height / 2) / size.height - 0.5) * 2 * HALF_H,
        0,
        (r.width / 2 / size.height) * 2 * HALF_H,
      );
    }

    // The front of the trail strikes quickly. The back follows the same curve
    // a fraction of a second later and pulls the displaced dots back through it.
    const trail = u.uTrail.value as THREE.Vector4[];
    const [wx, wy] = [field.pointer.x * halfW, field.pointer.y * HALF_H];
    if (!s.awake || field.pointer.reset) {
      // Starts where the pointer is, or its first move would sweep across from the centre.
      for (const p of trail) p.set(wx, wy, 0, 0);
      field.pointer.reset = false;
      s.awake = field.pointer.active && !arriving;
    }
    let moving = false;
    trail.forEach((p, i) => {
      const [ox, oy] = [p.x, p.y];
      const ahead = trail[i - 1];
      const follow = ahead ? 23 : 42;
      p.x = damp(p.x, ahead ? ahead.x : wx, follow, dt);
      p.y = damp(p.y, ahead ? ahead.y : wy, follow, dt);
      const dx = p.x - ox;
      const dy = p.y - oy;
      const distance = Math.hypot(dx, dy);
      // Lift slow movements, then roll off to a bounded impulse on a fast flick.
      const speed = distance / Math.max(dt, 0.001);
      const force = 0.58 * (1 - Math.exp(-0.72 * speed));
      const gain = force / Math.max(distance, 1e-6);
      const rate = force > Math.hypot(p.z, p.w) ? 34 : 13;
      p.z = damp(p.z, dx * gain, rate, dt);
      p.w = damp(p.w, dy * gain, rate, dt);
      if (Math.abs(p.z) + Math.abs(p.w) > 0.0005) moving = true;
    });
    u.uMoving.value = moving && !calm;
    const pulses = u.uPulse.value as THREE.Vector3[];
    for (const p of pulses) p.z += dt;
    if (field.pulse) {
      const { x, y } = field.pulse;
      field.pulse = null;
      if (!calm) pulses[s.pulse++ % PULSES].set(x * halfW, y * HALF_H, 0);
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
    if (near !== s.near) {
      s.near = near;
      onScene(SCENES[near]);
    }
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
export default function MindField({ root, onScene, calm }: FieldProps) {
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
      frameloop={calm ? 'demand' : 'always'}
      dpr={[1, Math.min(sharpness, small ? 1.5 : 1.75)]}
      camera={{ position: [0, 0, CAMERA_Z], fov: FOV, near: NEAR, far: FAR }}
      gl={{ antialias: false, alpha: true, powerPreference: 'high-performance' }}
      flat
      linear
      style={{ pointerEvents: 'none' }}
    >
      {/* Smooth beats sharp: a machine that can't keep up draws fewer pixels. */}
      {brain && !calm && <PerformanceMonitor onDecline={() => setSharpness((v) => Math.max(1, v - 0.25))} />}
      {brain && <Dots brain={brain} columns={brain.count === 40960 ? 256 : 384} root={root} onScene={onScene} calm={calm} />}
    </Canvas>
  );
}
