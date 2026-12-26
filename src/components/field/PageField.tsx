import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { prefersReducedMotion } from '../../utils/motion';
import { art } from './art';
import { COUNT, figurePoints, viewOf, type Figure } from './figures';
import '../page/page.css';

const VERTEX = `
precision highp float;
attribute vec4 before;
attribute vec4 after;
attribute float seed;
uniform float uMix, uTime, uUnrest, uBreath, uAspect, uDot;
uniform vec4 uPlace;
uniform mat3 uTurn;
uniform vec3 uPointer;
varying float vShade;
varying float vAccent;

void main() {
  // Neighbours leave together: the delay follows the order of the dots, with a little of their own.
  float m = clamp(uMix * 1.5 - seed * 0.5, 0.0, 1.0);
  m = m * m * m * (m * (m * 6.0 - 15.0) + 10.0);
  vec3 p = mix(before.xyz, after.xyz, m);
  float air = sin(m * 3.14159);
  vec3 drift = vec3(
    sin(p.y * 3.1 + uTime * 0.5 + seed * 5.0),
    cos(p.x * 2.7 + uTime * 0.43 + seed * 4.0),
    sin(p.x * 2.3 - uTime * 0.37 + seed * 6.0)
  );
  p += drift * (0.005 + air * 0.13 + uUnrest * 0.028);
  p *= 1.0 + uBreath * 0.17;
  p = uTurn * p;

  float near = 4.2 / (4.2 - p.z);
  vec2 at = p.xy * near * uPlace.z;
  vec2 screen = vec2(uPlace.x * uAspect, uPlace.y) + at;

  // The cursor parts the dots, softly.
  vec2 away = screen - vec2(uPointer.x * uAspect, uPointer.y);
  float push = uPointer.z * exp(-dot(away, away) * 26.0);
  screen += normalize(away + 0.0001) * push * 0.075;

  gl_Position = vec4(screen.x / uAspect, screen.y, 0.0, 1.0);
  gl_PointSize = uDot * near * (0.8 + 0.45 * fract(seed * 91.7)) * (1.0 + push * 0.5);
  vShade = mix(fract(before.w), fract(after.w), m);
  vAccent = mix(floor(before.w), floor(after.w), m);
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

const DAY = { ink: new THREE.Color(0x1a1a1a), copper: new THREE.Color(0xa0562a) };
const NIGHT = { ink: new THREE.Color(0xf1ebe0), copper: new THREE.Color(0xf09a5c) };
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
    THREE.ColorManagement.enabled = false;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

    const geometry = new THREE.BufferGeometry();
    const before = new THREE.BufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const after = new THREE.BufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const seed = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) seed[i] = (i / COUNT) * 0.7 + Math.random() * 0.3;
    geometry.setAttribute('before', before);
    geometry.setAttribute('after', after);
    geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    geometry.setDrawRange(0, COUNT);

    const u = {
      uMix: { value: 1 },
      uTime: { value: 0 },
      uUnrest: { value: 0 },
      uBreath: { value: 0 },
      uAspect: { value: 1 },
      uDot: { value: 3 },
      uAlpha: { value: 0 },
      uPlace: { value: new THREE.Vector4(0.5, 0, 0.6, 0) },
      uTurn: { value: new THREE.Matrix3() },
      uPointer: { value: new THREE.Vector3() },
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
    let shown: Figure | null = null;
    let wanted: Figure | null = null;
    let [rx, ry] = [0, 0];
    let narrow = false;
    let height = 1;
    let gone = false;

    const travelTo = (figure: Figure, data: Float32Array) => {
      if (gone || wanted !== figure) return;
      const [a, b] = [before.array as Float32Array, after.array as Float32Array];
      const first = shown === null;
      // Mid-journey the dots start again from wherever they are.
      for (let i = 0; i < COUNT; i++) {
        const raw = Math.min(1, Math.max(0, u.uMix.value * 1.5 - seed[i] * 0.5));
        const m = raw * raw * raw * (raw * (raw * 6 - 15) + 10);
        const o = i * 4;
        for (let k = 0; k < 3; k++) a[o + k] = first ? data[o + k] * 0.55 : a[o + k] + (b[o + k] - a[o + k]) * m;
        a[o + 3] = first ? data[o + 3] : m > 0.5 ? b[o + 3] : a[o + 3];
      }
      b.set(data);
      before.needsUpdate = after.needsUpdate = true;
      u.uMix.value = calm ? 1 : 0;
      if (first) [rx, ry] = viewOf(figure);
      shown = figure;
      if (calm) draw(0);
    };

    const choose = () => {
      if (art.figure === wanted) return;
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
      u.uDot.value = Math.max(2.1, Math.min(3.4, h / 300)) * dpr;
      if (calm) draw(0);
    };

    const draw = (dt: number) => {
      const ease = (rate: number) => (calm ? 1 : 1 - Math.exp(-dt * rate));
      const place = u.uPlace.value;
      const scrolled = window.scrollY / (height / 2);
      // Phones: the figure sits above the words and scrolls away with them.
      const x = narrow ? 0 : art.x;
      const y = narrow && !art.pinned ? (art.short ? 0.62 : 0.46) : art.y;
      const scale = 0.72 * art.scale * (narrow ? (art.pinned ? 0.6 : art.short ? 0.32 : 0.46) : Math.min(1, u.uAspect.value / 1.7));
      const k = ease(2.6);
      place.x += (x - place.x) * k;
      place.w += (y - place.w) * k;
      place.y = place.w + (narrow && !art.pinned ? scrolled : 0);
      place.z += (scale - place.z) * k;
      u.uAlpha.value += (art.alpha - u.uAlpha.value) * ease(art.alpha ? 3 : 8);
      u.uUnrest.value += (art.unrest - u.uUnrest.value) * ease(1.6);
      u.uBreath.value += (art.breath - u.uBreath.value) * ease(5);
      const tone = art.night ? NIGHT : DAY;
      u.uInk.value.lerp(tone.ink, ease(4));
      u.uCopper.value.lerp(tone.copper, ease(4));

      const [vx, vy] = viewOf(shown ?? 'dot');
      const t = u.uTime.value;
      rx += (vx - rx) * k;
      ry += (vy - ry) * k;
      const lean = calm ? 0 : 1;
      const turn = new THREE.Matrix4().makeRotationFromEuler(
        new THREE.Euler(rx + lean * (Math.sin(t * 0.21) * 0.05 - pointer.y * 0.05), ry + lean * (Math.sin(t * 0.17) * 0.16 + pointer.x * 0.09), 0),
      );
      u.uTurn.value.setFromMatrix4(turn);
      const p = u.uPointer.value;
      p.x += (pointer.x - p.x) * ease(9);
      p.y += (pointer.y - p.y) * ease(9);
      p.z += ((calm ? 0 : pointer.on) - p.z) * ease(4);
      renderer.render(scene, camera);
    };

    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      // Frame times can land just before the clock reading above; a step backwards would throw the easing off.
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      u.uTime.value += dt;
      u.uMix.value = Math.min(1, u.uMix.value + dt / MORPH_SECONDS);
      // Nothing to see: leave the graphics card alone.
      const hidden = art.alpha === 0 && u.uAlpha.value < 0.01;
      renderer.domElement.style.visibility = hidden ? 'hidden' : '';
      if (hidden) return;
      draw(dt);
    };

    const onPointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = 1 - (e.clientY / window.innerHeight) * 2;
      pointer.on = 1;
    };
    const onLeave = () => (pointer.on = 0);
    const onArt = () => {
      choose();
      if (calm) draw(0);
    };
    const onCalmScroll = () => narrow && draw(0);

    size();
    choose();
    window.addEventListener('haelr-art', onArt);
    const sizes = new ResizeObserver(size);
    sizes.observe(el);
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    if (calm) window.addEventListener('scroll', onCalmScroll, { passive: true });
    else frame = requestAnimationFrame(loop);

    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      window.removeEventListener('haelr-art', onArt);
      sizes.disconnect();
      window.removeEventListener('pointermove', onPointer);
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
