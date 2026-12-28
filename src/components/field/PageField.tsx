import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../utils/motion';
import { coverPose } from '../home/field';
import { art } from './art';
import { COUNT, brainPoints, figurePoints, viewOf, type Figure } from './figures';
import { particleMotion } from './particleMotion';
import { isWeather } from './weatherScene';
import { meditationMotion, movements } from './meditationScene';
import { trainingFigures, trainingMotion } from './trainingScene';
import { conversationFigures, communityMotion } from './communityScene';
import { accountFigures, accountMotion } from './accountScene';
import { treeAt } from './canopy';
import { orbitAt } from './orrery';
import '../page/page.css';

const VERTEX = `
precision highp float;
attribute vec4 before;
attribute vec4 after;
attribute float seed;
uniform float uMix, uTime, uUnrest, uBreath, uAspect, uDot, uPulse, uAlpha;
uniform vec4 uPlace;
uniform mat3 uTurn;
uniform vec3 uPointer;
uniform vec3 uFollow;
varying float vShade;
varying float vAccent;

${particleMotion}
${meditationMotion}
${trainingMotion}
${communityMotion}
${accountMotion}

// See weatherScene.ts. Only the sky uses material codes above 1.
vec3 weatherMotion(vec4 point) {
  vec3 p = point.xyz;
  float kind = floor(point.w);
  if (kind < 2.0) return p;
  if (kind < 4.0) {
    float swell = sin(p.x * 6.0 + p.z * 40.0 - uTime * 1.35);
    p.y += swell * (0.007 + uUnrest * 0.032) * smoothstep(0.0, 0.14, p.z);
    p.x += 0.021 * sin(uTime + p.z * 48.0 + 2.8 * p.x);
  } else if (kind == 4.0) {
    float start = (0.24 - p.y) / 0.55;
    float fall = fract(start + uTime * (0.85 + p.z * 2.0 + uUnrest * 0.45));
    p.x -= (fall - start) * (0.07 + uUnrest * 0.21);
    p.y = 0.24 - fall * 0.55;
  } else if (kind == 6.0) {
    p.x += 0.046 * sin(0.42 * uTime + 3.0 * p.z + p.y);
    p.y += 0.011 * cos(0.67 * uTime + 3.0 * p.x);
  } else if (kind == 8.0) {
    p.x += 0.08 * sin(uTime * 0.34);
    p.y += 0.034 * cos(uTime * 0.72 + p.x);
  } else if (kind == 9.0) {
    float roll = sin(1.35 * uTime - 0.9);
    p.x += (p.y + 0.49) * roll * (0.035 + uUnrest * 0.08);
    p.y += roll * (0.008 + uUnrest * 0.025);
  }
  return p;
}

void main() {
  // Each point keeps its own departure time across the check-in.
  float m = clamp(uMix * 1.5 - seed * 0.5, 0.0, 1.0);
  m = m * m * m * (m * (m * 6.0 - 15.0) + 10.0);
  vec3 p = mix(weatherMotion(before), weatherMotion(after), m);
  float air = sin(m * 3.14159);
  vec3 grain = particleSeed(seed * 8192.0);
  vec3 path = particlePath(grain, uTime);
  float sky = mix(step(2.0, before.w), step(2.0, after.w), m);
  // Keep the boat and horizon together. A particle crossing the sky can wander further.
  if (sky > 0.0) air *= smoothstep(0.01, 0.35, distance(before.xyz, after.xyz));
  if (uPractice > 0.) {
    p = mix(p, practicePoint(p, grain, floor(after.w)), m);
  }
  if (uTraining > 0.) {
    p += (trainingPoint(after.xyz, grain, floor(after.w)) - after.xyz) * m;
    // On return from a game each dot settles around its own destination.
    float loose = 1. - uAlpha;
    p += path * loose * loose * (0.4 + grain.y * 0.7);
  }
  if (uCommunity > 0.) {
    p += (conversationPoint(after.xyz, grain) - after.xyz) * m;
  }
  // Release each point from the turned key or open door, including its focus pose.
  if (uPreviousAccount.x > 0. && uMix < 1.) {
    p += (accountPoint(before.xyz, grain, uPreviousAccount) - before.xyz) * (1. - m);
  }
  if (uAccount.x > 0.) {
    p += (accountPoint(after.xyz, grain, uAccount) - after.xyz) * m;
  }
  p += wander(path, grain.z) * (uPractice + uTraining + uCommunity + uAccount.x > 0. ? 0.62 : mix(1.4, 0.56, sky));
  p += path * (air * (0.08 + grain.x * 0.16) + (1.0 - sky) * uUnrest * 0.028);
  // A quiet outward ripple acknowledges every choice with the same gesture.
  float lift = 0.0;
  if (uPulse < 1.0) {
    float front = (length(p.xy) - uPulse * (1.8 + grain.y * 0.65)) * 4.8;
    lift = exp(-front * front) * smoothstep(0.0, 0.09, uPulse) * (1.0 - uPulse);
    p += (p * 0.17 + path * 0.055) * lift;
  }
  p = uTurn * p;

  float near = 4.2 / (4.2 - p.z);
  vec2 at = p.xy * near * uPlace.z;
  vec2 screen = vec2(uPlace.x * uAspect, uPlace.y) + at;

  // Stagger the hit. The slower pressure outlasts the push for a short rebound.
  vec2 cursor = mix(uPointer.xy, uFollow.xy, grain.y * grain.y);
  float span = clamp(uPlace.z * 2.0, 0.48, 1.0);
  vec2 away = (screen - vec2(cursor.x * uAspect, cursor.y)) / span;
  float pressure = uPointer.z * 1.4 - uFollow.z * 0.52;
  float push = pressure * exp(-dot(away, away) * 17.0) * span;
  vec2 outward = away / (0.035 + length(away));
  screen += (outward + path.xy * 0.3) * push * (0.085 + grain.z * 0.19);

  gl_Position = vec4(screen.x / uAspect, screen.y, 0.0, 1.0);
  gl_PointSize = uDot * near * (0.67 + 0.68 * grain.x) * (1.0 + push * 0.28 + lift * 0.42);
  vShade = mix(fract(before.w), fract(after.w), m);
  vAccent = max(mix(mod(floor(before.w), 2.0), mod(floor(after.w), 2.0), m), lift);
}`;

const FRAGMENT = `
precision highp float;
uniform vec3 uInk, uCopper;
uniform float uAlpha, uDot;
varying float vShade;
varying float vAccent;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float edge = 1.0 - smoothstep(1.0 - 2.4 / uDot, 1.0, d);
  float a = edge * uAlpha * mix(0.16, 0.95, vShade);
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(uInk, uCopper, vAccent), a);
}`;

// Our shader emits sRGB directly. Keep this local so returning to Home preserves its palette.
const color = (hex: number) => new THREE.Color(hex).convertLinearToSRGB();
const DAY = { ink: color(0x1a1a1a), copper: color(0xa0562a) };
const NIGHT = { ink: color(0xf1ebe0), copper: color(0xf09a5c) };
const MORPH_SECONDS = 1.7;

/** One set of dots behind every page. Changing page or topic makes them travel to a new figure. */
export default function PageField() {
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = holder.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: 'high-performance' });
    } catch {
      return; // No WebGL: the pages stand on their own.
    }
    el.appendChild(renderer.domElement);
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

    const geometry = new THREE.BufferGeometry();
    const before = new THREE.BufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const after = new THREE.BufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage);
    // Keep a particle's timing as it moves between tools. A slight sweep gives
    // direction without bunching all the dots in each column together.
    const seed = Float32Array.from({ length: COUNT }, (_, i) => (i / COUNT) * 0.1 + Math.random() * 0.9);
    geometry.setAttribute('before', before);
    geometry.setAttribute('after', after);
    geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    geometry.setDrawRange(0, COUNT);
    // The phone illustration is small. Every fourth dot keeps its outline legible
    // and needs a quarter of the vertex work. The points are sorted across the shape.
    const sparse = new THREE.BufferAttribute(Uint16Array.from({ length: COUNT / 4 }, (_, i) => i * 4), 1);
    const half = new THREE.BufferAttribute(Uint16Array.from({ length: COUNT / 2 }, (_, i) => i * 2), 1);

    const u = {
      uMix: { value: 1 },
      uTime: { value: 0 },
      uPulse: { value: 1 },
      uUnrest: { value: 0 },
      uBreath: { value: 0 },
      uPractice: { value: 0 },
      uTraining: { value: 0 },
      uCommunity: { value: 0 },
      uAccount: { value: new THREE.Vector2() },
      uPreviousAccount: { value: new THREE.Vector2() },
      uProgress: { value: 0 },
      uAspect: { value: 1 },
      uDot: { value: 3 },
      uAlpha: { value: 0 },
      uPlace: { value: new THREE.Vector4(0.5, 0, 0.6, 0) },
      uTurn: { value: new THREE.Matrix3() },
      uPointer: { value: new THREE.Vector3() },
      uFollow: { value: new THREE.Vector3() },
      uInk: { value: DAY.ink.clone() },
      uCopper: { value: DAY.copper.clone() },
    };
    const material = new THREE.RawShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: u,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(points);
    const camera = new THREE.Camera();

    const calm = prefersReducedMotion();
    const pointer = { x: 0, y: 0, on: 0 };
    const turn = new THREE.Matrix4();
    const rotation = new THREE.Euler();
    let shown: Figure | null = null;
    let wanted: Figure | null = null;
    let [rx, ry] = [0, 0];
    let narrow = false;
    let height = 1;
    let dotSize = 1;
    let gone = false;
    let entered = false;
    let weather = false;
    let selection = 0;

    const travelTo = (figure: Figure, data: Float32Array) => {
      if (gone || wanted !== figure) return;
      const [a, b] = [before.array as Float32Array, after.array as Float32Array];
      const first = shown === null;
      if (art.fromBrain && !entered && !calm && coverPose.brain) {
        entered = true;
        a.set(brainPoints(coverPose.brain));
        rx = coverPose.rx;
        // A visitor can turn the brain several times. Return by the shortest arc.
        const target = viewOf(figure)[1];
        const angle = coverPose.ry - target;
        ry = target + Math.atan2(Math.sin(angle), Math.cos(angle));
        u.uPlace.value.set(coverPose.x, coverPose.y, coverPose.scale, coverPose.y);
        u.uAlpha.value = 1;
      } else {
        // Resume from wherever each dot has reached, even on a quick second answer.
        if (first) [rx, ry] = viewOf(figure);
        for (let i = 0; i < COUNT; i++) {
          const raw = Math.min(1, Math.max(0, u.uMix.value * 1.5 - seed[i] * 0.5));
          const m = raw * raw * raw * (raw * (raw * 6 - 15) + 10);
          const o = i * 4;
          for (let k = 0; k < 3; k++) a[o + k] = first ? data[o + k] * 0.55 : a[o + k] + (b[o + k] - a[o + k]) * m;
          a[o + 3] = first ? data[o + 3] : m > 0.5 ? b[o + 3] : a[o + 3];
        }
      }
      weather = isWeather(figure);
      u.uCommunity.value = conversationFigures[figure] ?? 0;
      // An interrupted transition already has mixed coordinates in the before buffer.
      if (u.uMix.value === 1) u.uPreviousAccount.value.copy(u.uAccount.value);
      else u.uPreviousAccount.value.set(0, 0);
      u.uAccount.value.set(accountFigures[figure] ?? 0, 0);
      b.set(figure === 'canopy' ? treeAt(data, selection) : figure === 'orrery' ? orbitAt(data, selection) : data);
      before.needsUpdate = after.needsUpdate = true;
      u.uMix.value = calm ? 1 : 0;
      shown = figure;
      if (calm) draw(0);
    };

    const choose = () => {
      const interactive = wanted === 'canopy' || wanted === 'orrery';
      if (art.figure === wanted && (!interactive || selection === art.progress)) return;
      selection = art.progress;
      const figure = (wanted = art.figure);
      const data = figurePoints(figure);
      if (data instanceof Float32Array) travelTo(figure, data);
      else data.then((d) => travelTo(figure, d)).catch(() => undefined);
    };

    const size = () => {
      const { clientWidth: w, clientHeight: h } = el;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h);
      height = h;
      narrow = w < 900;
      u.uAspect.value = w / h;
      dotSize = Math.max(2.1, Math.min(3.4, h / 300)) * dpr;
      if (calm) draw(0);
    };

    const draw = (dt: number) => {
      const ease = (rate: number) => (calm ? 1 : 1 - Math.exp(-dt * rate));
      const place = u.uPlace.value;
      const scrolled = window.scrollY / (height / 2);
      // Phones: the figure sits above the words and scrolls away with them.
      const x = narrow ? 0 : Math.min(art.x, 0.5);
      const compact = height < 740;
      const account = u.uAccount.value;
      const tall = art.meditation || art.training || u.uCommunity.value > 0;
      const illustrated = tall || account.x > 0 || shown === 'canopy' || shown === 'orrery' || shown === 'compass';
      const top = weather || tall ? 0.55 : art.checkIn ? (compact ? 0.69 : 0.64) : art.short ? 0.61 : 0.46;
      const y = narrow && !art.pinned ? top : art.y;
      const portrait = art.checkIn ? (compact ? 0.128 : 0.164) : art.short ? 0.192 : 0.282;
      const scale = art.pinned ? art.scale : art.scale * (narrow
        ? Math.min(portrait, u.uAspect.value * 0.72)
        : 0.62 * Math.min(1, u.uAspect.value / 1.78));
      const k = ease(2.6);
      const fit = illustrated || (narrow && (art.checkIn || weather)) ? ease(7) : k;
      place.x += (x - place.x) * fit;
      place.w += (y - place.w) * fit;
      place.y = place.w + (narrow && !art.pinned ? scrolled : 0);
      place.z += (scale - place.z) * fit;
      u.uAlpha.value += (art.alpha - u.uAlpha.value) * ease(art.alpha ? 3 : 8);
      u.uUnrest.value += (art.unrest - u.uUnrest.value) * ease(1.6);
      u.uPractice.value = art.meditation ? (movements[art.figure] ?? 0) : 0;
      u.uTraining.value = art.training ? (trainingFigures[art.figure] ?? 0) : 0;
      u.uProgress.value = art.progress;
      if (account.x > 0 && !calm) account.y += (art.progress - account.y) * ease(3.6);
      u.uBreath.value += (art.breath - u.uBreath.value) * ease(8);
      const tone = art.night ? NIGHT : DAY;
      u.uInk.value.lerp(tone.ink, ease(4));
      u.uCopper.value.lerp(tone.copper, ease(4));

      const [vx, vy] = viewOf(shown ?? 'dot');
      const t = u.uTime.value;
      rx += (vx - rx) * k;
      ry += (vy - ry) * k;
      const lean = calm ? 0 : 1;
      rotation.set(
        rx + lean * (Math.sin(t * 0.21) * 0.035 - pointer.y * 0.04),
        ry + lean * (Math.sin(t * 0.17) * 0.11 + pointer.x * 0.07),
        0,
      );
      u.uTurn.value.setFromMatrix4(turn.makeRotationFromEuler(rotation));
      const p = u.uPointer.value;
      const tail = u.uFollow.value;
      p.x += (pointer.x - p.x) * ease(38);
      p.y += (pointer.y - p.y) * ease(38);
      p.z += (pointer.on - p.z) * ease(32);
      tail.lerp(p, ease(7));
      pointer.on *= Math.exp(-dt * 12);
      const small = narrow && (weather || illustrated);
      u.uDot.value = small ? dotSize * 0.8 : dotSize;
      geometry.setIndex(narrow && art.checkIn ? sparse : small ? half : null);
      renderer.render(scene, camera);
    };

    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      // Frame times can land just before the clock reading above; a step backwards would throw the easing off.
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      if (art.playing) u.uTime.value += dt;
      u.uPulse.value = Math.min(1, u.uPulse.value + dt);
      u.uMix.value = Math.min(1, u.uMix.value + dt / MORPH_SECONDS);
      // Nothing to see: leave the graphics card alone.
      const hidden = art.alpha === 0 && u.uAlpha.value < 0.01;
      renderer.domElement.style.visibility = hidden ? 'hidden' : '';
      if (hidden) return;
      draw(dt);
    };

    const onPointer = (e: PointerEvent) => {
      if (!e.isPrimary || (e.target as Element).closest('button, a, input, textarea, dialog')) return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = 1 - (e.clientY / window.innerHeight) * 2;
      if (u.uPointer.value.z < 0.01 || e.type === 'pointerdown') {
        u.uPointer.value.set(pointer.x, pointer.y, 0);
        u.uFollow.value.copy(u.uPointer.value);
      }
      pointer.on = 1;
    };
    const onLeave = () => (pointer.on = 0);
    const onPulse = () => (u.uPulse.value = 0);
    const onArt = () => {
      if ((art.checkIn || art.training) && !art.alpha) u.uAlpha.value = 0;
      choose();
      if (calm) draw(0);
    };
    const onCalmScroll = () => narrow && draw(0);

    size();
    choose();
    window.addEventListener('haelr-art', onArt);
    const sizes = new ResizeObserver(size);
    sizes.observe(el);
    if (calm) window.addEventListener('scroll', onCalmScroll, { passive: true });
    else {
      window.addEventListener('haelr-art-pulse', onPulse);
      window.addEventListener('pointermove', onPointer, { passive: true });
      window.addEventListener('pointerdown', onPointer, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
      frame = requestAnimationFrame(loop);
    }

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('haelr-art', onArt);
      window.removeEventListener('haelr-art-pulse', onPulse);
      sizes.disconnect();
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('scroll', onCalmScroll);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={holder} className="pf" aria-hidden />;
}
