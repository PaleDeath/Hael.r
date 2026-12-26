import { poseFor, SCENES, type SceneName } from './field';

/** Points in public/brain.bin (see scripts/bake-brain.mjs). Any prefix is evenly spread. */
const BAKED = 98304;

export interface Brain {
  count: number;
  position: Float32Array;
  /** normal xyz, cavity w */
  surface: Float32Array;
}

/** Tilt that stands the sculpt upright, facing the reader. */
const TILT = 1.3;

/** `count` points out of the raw file. */
export function readBrain(buf: ArrayBuffer, count: number): Brain {
  if (buf.byteLength !== BAKED * 10) throw new Error('brain.bin: unexpected size');
  const p = new Int16Array(buf, 0, BAKED * 3);
  const n = new Int8Array(buf, BAKED * 6, BAKED * 3);
  const c = new Uint8Array(buf, BAKED * 9, BAKED);
  const position = new Float32Array(count * 3);
  const surface = new Float32Array(count * 4);
  const [cos, sin] = [Math.cos(TILT), Math.sin(TILT)];
  for (let i = 0; i < count; i++) {
    const [x, y, z] = [p[i * 3] / 32767, p[i * 3 + 1] / 32767, p[i * 3 + 2] / 32767];
    position.set([x, y * cos - z * sin, y * sin + z * cos], i * 3);
    const [nx, ny, nz] = [n[i * 3] / 127, n[i * 3 + 1] / 127, n[i * 3 + 2] / 127];
    surface.set([nx, ny * cos - nz * sin, ny * sin + nz * cos, c[i] / 255], i * 4);
  }
  return { count, position, surface };
}

/** What a point is, stored in w as `kind + shade` (shade 0..0.99 = how dark it is drawn). */
export const KIND = { plain: 0, accent: 1, flow: 2, ghost: 3, sea: 4, sun: 5, ripple: 6 } as const;
/** Where the sun sits over the sea; the shader lays its reflection at the same place. */
export const SUN_X = 1.35;

export type V3 = [number, number, number];
export type Put = (p: V3, shade?: number, kind?: number) => void;
export type Shape = (put: Put, i: number, u: number, r: () => number) => void;

const TAU = Math.PI * 2;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function onSphere(r: () => number): V3 {
  const y = 1 - 2 * r();
  const a = r() * TAU;
  const s = Math.sqrt(1 - y * y);
  return [Math.cos(a) * s, y, Math.sin(a) * s];
}

/** Light from upper left, matching the shader, for shapes whose shading is fixed. */
export const shadeOf = (n: V3) => 0.95 - 0.8 * Math.max(0, n[0] * -0.42 + n[1] * 0.68 + n[2] * 0.6);

export const ball = (c: V3, radius: number, r: () => number): [V3, number] => {
  const n = onSphere(r);
  return [[c[0] + n[0] * radius, c[1] + n[1] * radius, c[2] + n[2] * radius], shadeOf(n)];
};

/** The hippocampus: a tapering tube that sweeps back, up and inward, with a curled head. */
function hippocampusPoint(r: () => number): [V3, number] {
  const side = r() < 0.5 ? -1 : 1;
  const t = Math.pow(r(), 0.85);
  const at = (s: number): V3 => [
    side * (0.3 - 0.02 * s - 0.17 * s * s),
    -0.3 + 0.1 * Math.sin(s * 2.4) + 0.27 * s * s,
    0.28 - 0.78 * s + 0.12 * Math.sin(s * Math.PI),
  ];
  const c = at(t);
  const radius = lerp(0.1, 0.028, Math.pow(t, 0.7)) * (1 + 0.1 * Math.sin(t * 46));
  const n = onSphere(r);
  return [[c[0] + n[0] * radius, c[1] + n[1] * radius, c[2] + n[2] * radius], shadeOf(n)];
}

function amygdalaPoint(r: () => number): [V3, number] {
  const side = r() < 0.5 ? -1 : 1;
  const n = onSphere(r);
  const taper = 1 - 0.35 * n[2];
  return [[side * 0.27 + n[0] * 0.115 * taper, -0.26 + n[1] * 0.1 * taper, 0.4 + n[2] * 0.15], shadeOf(n)];
}

/** A tree of answers, left to right. One route through it is yours. */
function buildTree() {
  const r = random(11);
  const limbs: { a: V3; b: V3; w: number; mine: boolean }[] = [];
  const grow = (a: V3, depth: number, spread: number, mine: boolean) => {
    if (depth === 6) return;
    const pick = r() < 0.5 ? 0 : 1;
    for (let k = 0; k < 2; k++) {
      const b: V3 = [
        a[0] + 0.36,
        a[1] + (k ? spread : -spread) * (0.8 + r() * 0.4),
        a[2] + (r() - 0.5) * 0.5,
      ];
      const own = mine && k === pick;
      limbs.push({ a, b, w: own ? 5 : 1.6 / (1 + depth * 0.25), mine: own });
      grow(b, depth + 1, spread * 0.56, own);
    }
  };
  grow([-1.1, 0, 0], 0, 0.46, true);
  let total = 0;
  const sums = limbs.map((l) => (total += l.w));
  return { limbs, sums, total };
}

const people = (() => {
  const r = random(23);
  return Array.from({ length: 46 }, () => {
    const n = onSphere(r);
    const d = 0.35 + 0.75 * Math.sqrt(r());
    return { at: [n[0] * d * 1.15, n[1] * d * 0.95, n[2] * d] as V3, size: 0.045 + r() * r() * 0.1, lit: r() < 0.16 };
  });
})();
const ties = people.flatMap((p, i) =>
  people
    .map((q, j) => ({ j, d: Math.hypot(...p.at.map((v, k) => v - q.at[k])) }))
    .filter((e) => e.j !== i)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .map((e) => [i, e.j] as const),
);

/** The dots that stay on the cortex while the parts inside it light up. */
const isGhost = (i: number) => (Math.imul(i + 1, 2654435761) >>> 0) / 4294967296 < 0.6;
/** Cortex dots carry their own normal, so in these scenes they can't swap places. */
const isFixed = (name: SceneName, i: number) =>
  name === 'brain' || name === 'carry' || ((name === 'hippocampus' || name === 'amygdala') && isGhost(i));

export function buildShapes(brain: Brain): Record<SceneName, Shape> {
  const tree = buildTree();
  const brainAt = (i: number): V3 => [brain.position[i * 3], brain.position[i * 3 + 1], brain.position[i * 3 + 2]];
  const seed: Shape = (put, _i, u, r) => {
    const a = r() * TAU;
    const d = Math.sqrt(u);
    put([Math.cos(a) * d, Math.sin(a) * d, 0], 0.9, KIND.accent);
  };
  const whole: Shape = (put, i) => put(brainAt(i));
  const shell = Math.ceil(brain.count * 0.55);
  let onShell = 0;

  return {
    seed,
    brain: whole,
    carry: whole,

    hippocampus: (put, i, _u, r) => {
      if (isGhost(i)) return put(brainAt(i), 0, KIND.ghost);
      const [p, s] = hippocampusPoint(r);
      put(p, s, KIND.accent);
    },

    amygdala: (put, i, _u, r) => {
      if (isGhost(i)) return put(brainAt(i), 0, KIND.ghost);
      const memory = r() < 0.3;
      const [p, s] = memory ? hippocampusPoint(r) : amygdalaPoint(r);
      put(p, s, memory ? KIND.plain : KIND.accent);
    },

    // The sending end above, the listening end below, and a gap messages must cross.
    synapse: (put, _i, _u, r) => {
      const k = r();
      if (k < 0.12) {
        const a = r() * TAU;
        const d = Math.sqrt(r()) * 0.55;
        return put([Math.cos(a) * d, r(), Math.sin(a) * d], 0.2, KIND.flow);
      }
      if (k < 0.28) {
        const v = Math.floor(r() * 26);
        const g = random(v + 90);
        const c: V3 = [(g() - 0.5) * 0.85, 0.34 + g() * 0.42, (g() - 0.5) * 0.85];
        const [p, s] = ball(c, 0.055, r);
        return put(p, s, KIND.accent);
      }
      const upper = k < 0.66;
      const t = Math.pow(r(), 0.8);
      const a = r() * TAU;
      // Radius along the stalk: flat face, swollen end, then a thin fibre running away.
      const q = Math.min(1, Math.max(0, (t - 0.12) / 0.5));
      const swell = Math.sqrt(Math.min(1, t / 0.14)) * (1 - 0.8 * q * q * (3 - 2 * q));
      const radius = 0.74 * swell * (1 + 0.04 * Math.sin(a * 5 + t * 9));
      const y = (upper ? 1 : -1) * (0.17 + t * 1.45);
      const n: V3 = [Math.cos(a), upper ? -0.3 : 0.3, Math.sin(a)];
      put([Math.cos(a) * radius + (upper ? 1 : -1) * t * t * 0.35, y, Math.sin(a) * radius], shadeOf(n));
    },

    // A skin of dots, and loose air around it that is drawn in and let go.
    breath: (put, _i, _u, r) => {
      if (onShell >= shell) {
        const n = onSphere(r);
        const far = 1.05 + 0.95 * Math.pow(r(), 2.2);
        return put([n[0] * far, n[1] * far, n[2] * far], 0.45);
      }
      // Evenly spread, then nudged: a perfect lattice shimmers as it swells.
      const y = 1 - (2 * (onShell + 0.5)) / shell;
      const a = onShell++ * 2.399963;
      const flat = Math.sqrt(1 - y * y);
      const nudge = Math.sqrt((4 * Math.PI) / shell);
      const v = [Math.cos(a) * flat, y, Math.sin(a) * flat].map((c) => c + (r() - 0.5) * nudge * 0.45);
      const l = Math.hypot(...v);
      const n: V3 = [v[0] / l, v[1] / l, v[2] / l];
      put(n, shadeOf(n));
    },

    weather: (put, _i, _u, r) => {
      if (r() < 0.07) {
        const n = onSphere(r);
        return put([SUN_X + n[0] * 0.3, n[1] * 0.3, -2.4 + n[2] * 0.05], 0.8, KIND.sun);
      }
      // Swell is drawn as engraved lines, closer together toward the horizon.
      const line = Math.floor(r() * 58) / 58;
      put([(r() - 0.5) * 7.4, 0, lerp(1.7, -2.6, Math.pow(line, 0.8))], 0.5, KIND.sea);
    },

    assessment: (put, _i, _u, r) => {
      const pick = r() * tree.total;
      const l = tree.limbs[tree.sums.findIndex((s) => s >= pick)];
      if (r() < 0.3) {
        const [p, s] = ball(l.b, l.mine ? 0.05 : 0.026, r);
        return put(p, s, l.mine ? KIND.accent : KIND.plain);
      }
      const t = r();
      const e = t * t * (3 - 2 * t);
      const w = l.mine ? 0.012 : 0.005;
      const n = onSphere(r);
      put(
        [lerp(l.a[0], l.b[0], t) + n[0] * w, lerp(l.a[1], l.b[1], e) + n[1] * w, lerp(l.a[2], l.b[2], e) + n[2] * w],
        0.6,
        l.mine ? KIND.accent : KIND.plain,
      );
    },

    // Fourteen days laid behind each other; the nearest one is today.
    mood: (put, _i, _u, r) => {
      const day = Math.floor(r() * 14);
      const x = (r() - 0.5) * 2;
      const g = random(day + 5);
      const [a, b, c, d] = [g(), g(), g(), g()];
      const hill = (at: number, w: number) => Math.exp(-(((x - (at - 0.5) * 1.1) / w) ** 2));
      const y = hill(a, 0.22) * (0.25 + b * 0.45) + hill(c, 0.14) * (0.12 + d * 0.38) + Math.sin(x * 21 + day * 3) * 0.012;
      const fill = r();
      const under = fill > 0.55;
      put([x * 1.1, under ? y * r() : y, 0.95 - day * 0.145], under ? 0.12 : 0.75, day === 0 ? KIND.accent : KIND.plain);
    },

    meditation: (put, _i, _u, r) => {
      const ring = Math.floor(Math.sqrt(r()) * 15);
      const a = r() * TAU;
      const d = 0.06 + ring * 0.082 + (r() - 0.5) * 0.016;
      put([Math.cos(a) * d, 0, Math.sin(a) * d], ring < 2 ? 0.9 : 0.6, ring < 2 ? KIND.accent : KIND.ripple);
    },

    // A memory grid: some tiles are the ones to remember.
    training: (put, _i, _u, r) => {
      const n = 3;
      const [cx, cy, cz] = [0, 0, 0].map(() => Math.floor(r() * n));
      const lit = (cx * 7 + cy * 4 + cz * 5 + cx * cy) % 6 === 0;
      const h = 0.21;
      const p: V3 = [(r() - 0.5) * 2, (r() - 0.5) * 2, (r() - 0.5) * 2];
      const axis = Math.floor(r() * 3);
      p[axis] = r() < 0.5 ? -1 : 1;
      if (r() < 0.6) p[(axis + 1) % 3] = r() < 0.5 ? -1 : 1; // weight the edges
      const face: V3 = [0, 0, 0];
      face[axis] = p[axis];
      const c = [cx, cy, cz].map((v) => (v - (n - 1) / 2) * 0.66);
      put([c[0] + p[0] * h, c[1] + p[1] * h, c[2] + p[2] * h], shadeOf(face), lit ? KIND.accent : KIND.plain);
    },

    community: (put, _i, _u, r) => {
      if (r() < 0.32) {
        const [a, b] = ties[Math.floor(r() * ties.length)];
        const t = r();
        const p = mix3(people[a].at, people[b].at, t);
        p[1] += Math.sin(t * Math.PI) * 0.06;
        return put(p, 0.45);
      }
      const who = people[Math.floor(r() * people.length)];
      const [p, s] = ball(who.at, who.size, r);
      put(p, s, who.lit ? KIND.accent : KIND.plain);
    },

    rest: seed,
  };
}

/**
 * The given dots ordered by where they land on screen: thin upright strips from left to right, each one
 * from bottom to top. Pairing two scenes in this order keeps neighbours together, so dots travel as a
 * flow; random pairs would cross and look like static.
 */
function sweep(points: Float32Array, name: SceneName, dots: number[]): Uint32Array {
  const { rx, ry } = poseFor(name, false);
  const [cx, sx, cy, sy] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry)];
  // Position in the high 15 bits, dot in the low 17: plain integers use the browser's fast sort.
  const key = (at: number, k: number) => Math.min(32767, Math.max(0, Math.floor((at + 4) * 4096))) * 131072 + k;
  const byX = new Uint32Array(dots.length);
  const height = new Float32Array(dots.length);
  for (let k = 0; k < dots.length; k++) {
    const o = dots[k] * 4;
    const [x, y, z] = [points[o], points[o + 1], points[o + 2]];
    byX[k] = key(cy * x + sy * z, k);
    height[k] = cx * y - sx * (cy * z - sy * x);
  }
  byX.sort();
  const strip = Math.ceil(Math.sqrt(dots.length));
  for (let from = 0; from < dots.length; from += strip) {
    const part = byX.subarray(from, from + strip);
    for (let k = 0; k < part.length; k++) part[k] = key(height[part[k] & 131071], part[k] & 131071);
    part.sort();
  }
  return byX.map((v) => dots[v & 131071]);
}

/** One RGBA layer per scene: xyz + (kind + shade). */
export function bakeLayers(brain: Brain, onProgress: (share: number) => void): Float32Array {
  const shapes = buildShapes(brain);
  const { count } = brain;
  const data = new Float32Array(count * 4 * SCENES.length);
  const layer = (n: number) => data.subarray(n * count * 4, (n + 1) * count * 4);

  const bake = (n: number, neighbour: number) => {
    const name = SCENES[n];
    const r = random(n * 101 + 3);
    const own = new Float32Array(count * 4);
    const free: number[] = [];
    let o = 0;
    const put: Put = (p, shade = 0, kind = KIND.plain) => {
      own[o] = p[0];
      own[o + 1] = p[1];
      own[o + 2] = p[2];
      own[o + 3] = kind + Math.min(0.99, Math.max(0, shade));
    };
    for (let i = 0; i < count; i++) {
      if (!isFixed(name, i)) free.push(i);
      o = i * 4;
      shapes[name](put, i, r(), r);
    }
    const out = layer(n);
    out.set(own);
    if (!free.length) return;
    const slots = sweep(layer(neighbour), SCENES[neighbour], free);
    const points = sweep(own, name, free);
    for (let k = 0; k < free.length; k++) {
      for (let c = 0; c < 4; c++) out[slots[k] * 4 + c] = own[points[k] * 4 + c];
    }
  };

  // The brain can't be reordered, so the opening pairs backwards from it and the rest forwards.
  bake(1, 1);
  bake(0, 1);
  for (let n = 2; n < SCENES.length; n++) {
    bake(n, n - 1);
    onProgress(n / (SCENES.length - 1));
  }
  return data;
}
