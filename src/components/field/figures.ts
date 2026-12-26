import { buildShapes, KIND, lerp, onSphere, random, readBrain, shadeOf, type Put, type Shape, type V3 } from '../home/shapes';

/** Dots on every page after the first one. */
export const COUNT = 15000;

const TAU = Math.PI * 2;
const none = new Float32Array(0);
const home = buildShapes({ count: 0, position: none, surface: none });
const ACCENT = KIND.accent;

/** A direction on the side that faces the reader, so solids look solid. */
function facing(r: () => number): V3 {
  let n = onSphere(r);
  while (n[2] < -0.12) n = onSphere(r);
  return n;
}
const at = (c: V3, n: V3, rx: number, ry = rx, rz = rx): V3 => [c[0] + n[0] * rx, c[1] + n[1] * ry, c[2] + n[2] * rz];

/** A round bar from a to b. */
function bar(a: V3, b: V3, ra: number, rb: number, r: () => number): [V3, number] {
  const t = r();
  const n = facing(r);
  const w = lerp(ra, rb, t);
  return [[lerp(a[0], b[0], t) + n[0] * w, lerp(a[1], b[1], t) + n[1] * w, lerp(a[2], b[2], t) + n[2] * w], shadeOf(n)];
}

type Puff = [x: number, y: number, z: number, radius: number];
const CLOUD: Puff[] = [
  [-0.62, -0.05, 0, 0.27],
  [-0.3, 0.13, 0.05, 0.36],
  [0.08, 0.24, 0, 0.42],
  [0.45, 0.08, 0.05, 0.34],
  [0.74, -0.06, 0, 0.23],
  [0.05, -0.07, 0.14, 0.3],
  [-0.34, -0.1, 0.12, 0.24],
  [0.4, -0.12, 0.12, 0.23],
];
const BANK: Puff[] = CLOUD.map(([x, y, z, s]) => [x * 1.25, y * 0.55, z, s * 0.74]);

/** The outside of a heap of balls: points buried in a neighbour are thrown back. */
function puff(cloud: Puff[], move: V3, r: () => number): [V3, number] {
  for (;;) {
    const [x, y, z, s] = cloud[Math.floor(r() * cloud.length)];
    const n = facing(r);
    const p = at([x, y, z], n, s);
    if (cloud.every((c) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) > c[3] - 0.004)) {
      return [[p[0] + move[0], p[1] + move[1], p[2] + move[2]], shadeOf(n)];
    }
  }
}

const rain = (put: Put, r: () => number, slant: number, lines: number, shade: number) => {
  const line = Math.floor(r() * lines);
  const g = random(line + 3);
  const top = -0.28 - g() * 0.25;
  const t = r() * (0.2 + g() * 0.3);
  const x = ((line + 0.5) / lines - 0.5) * 1.5 + (g() - 0.5) * 0.02;
  put([x - t * slant, top - t - g() * 0.35, (g() - 0.5) * 0.3], shade);
};

const sun = (put: Put, c: V3, radius: number, r: () => number) => {
  if (r() < 0.28) {
    const ray = Math.floor(r() * 28);
    const a = (ray / 28) * TAU;
    const d = radius * (1.18 + r() * (ray % 2 ? 0.22 : 0.42));
    return put([c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d, c[2]], 0.7, ACCENT);
  }
  const n = facing(r);
  put(at(c, n, radius), 0.35 + 0.6 * shadeOf(n), ACCENT);
};

const sea = (put: Put, y: number, r: () => number) => {
  const line = Math.floor(r() * 17);
  const x = (r() - 0.5) * 2.5;
  const swell = Math.sin(x * 4.2 + line * 0.55) * 0.012 * (1 + line * 0.1);
  put([x, y - Math.pow(line / 16, 1.35) * 0.62 + swell, line * 0.03], 0.35 + line * 0.03);
};

const BOLT: V3[] = [
  [0.12, -0.2, 0.3],
  [-0.06, -0.55, 0.3],
  [0.09, -0.55, 0.3],
  [-0.1, -1, 0.3],
];

const STARS = [
  [0.34, 0.12, 0.05],
  [0.62, 0.5, 0.026],
  [0.95, 0.22, 0.034],
  [0.7, -0.32, 0.026],
  [1.12, -0.12, 0.02],
  [0.3, -0.42, 0.02],
  [1.02, 0.68, 0.02],
];

/** Crescent moon with a few stars. */
const moon: Shape = (put, _i, _u, r) => {
  if (r() < 0.12) {
    const [x, y, size] = STARS[Math.floor(r() * STARS.length)];
    return put(at([x, y, 0], facing(r), size), 0.9, ACCENT);
  }
  for (;;) {
    const n = facing(r);
    const lit = Math.hypot(n[0] - 0.42, n[1] - 0.16);
    if (lit > 0.92 || r() < 0.05) return put(at([-0.12, 0, 0], n, 0.8), lit > 0.92 ? 0.35 + 0.6 * shadeOf(n) : 0.12);
  }
};

const person = (put: Put, x: number, turn: number, kind: number, r: () => number) => {
  const n = facing(r);
  const k = r();
  if (k < 0.34) return put(at([x + turn * 0.04, 0.45, 0], n, 0.21, 0.26, 0.23), shadeOf(n), kind);
  if (k < 0.4) return put([x + n[0] * 0.09, 0.1 + r() * 0.12, n[2] * 0.09], shadeOf(n), kind);
  n[1] = Math.abs(n[1]);
  // Shoulders: squarer than a ball.
  const square = 1 + 0.16 * Math.abs(n[0] * n[1]) * 2;
  put(at([x, -0.7, 0], n, 0.46 * square, 0.8 * square, 0.32), shadeOf(n), kind);
};

/** Grown once: branches above the ground, roots below it. */
const grown = (() => {
  const r = random(17);
  const limbs: { a: V3; b: V3; w: number; root: boolean }[] = [];
  const tips: V3[] = [];
  const grow = (a: V3, angle: number, length: number, w: number, depth: number, root: boolean) => {
    const b: V3 = [a[0] + Math.sin(angle) * length, a[1] + Math.cos(angle) * length, a[2] + (r() - 0.5) * length * 0.8];
    limbs.push({ a, b, w, root });
    if (depth === 0) return void (root || tips.push(b));
    for (const side of [-1, 1]) grow(b, angle + side * (0.28 + r() * 0.35), length * (0.72 + r() * 0.12), w * 0.62, depth - 1, root);
  };
  grow([0, -0.18, 0], 0, 0.36, 0.06, 5, false);
  for (const angle of [2.1, 2.7, 3.2, 3.7, 4.2]) grow([0, -0.16, 0], angle, 0.22, 0.04, 3, true);
  return { limbs, tips };
})();

/** Petals in three opening rings. */
const lotus: Shape = (put, _i, _u, r) => {
  if (r() < 0.07) {
    const n = facing(r);
    return put(at([0, -0.02, 0], n, 0.11), shadeOf(n), ACCENT);
  }
  const ring = r() < 0.45 ? 2 : r() < 0.6 ? 1 : 0;
  const petals = [6, 9, 12][ring];
  const big = 1.32;
  const a = ((Math.floor(r() * petals) + ring * 0.5) / petals) * TAU;
  const u = Math.sqrt(r());
  const edge = r() < 0.35;
  const v = edge ? (r() < 0.5 ? -1 : 1) : r() * 2 - 1;
  const width = Math.sin(Math.PI * Math.pow(u, 0.75)) * 0.17 * v;
  const open = [0.35, 0.75, 1.15][ring];
  const reach = [0.62, 0.85, 1][ring] * u;
  const out = Math.sin(open * (0.35 + 0.65 * u)) * reach;
  const up = Math.cos(open * (0.35 + 0.65 * u)) * reach + v * v * 0.05;
  put([(Math.cos(a) * out - Math.sin(a) * width) * big, (up - 0.3) * big, (Math.sin(a) * out + Math.cos(a) * width) * big], edge ? 0.9 : 0.2 + 0.35 * (1 - u));
};

/** Letters are drawn once on a small canvas and read back as dots. */
let ink: { x: number; y: number; accent: boolean }[] | null = null;
function letters() {
  if (ink) return ink;
  const [w, h] = [320, 200];
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', {
    willReadFrequently: true,
  })!;
  c.font = '300 210px Inter, system-ui, sans-serif';
  c.textBaseline = 'alphabetic';
  c.fillText('A', 12, 176);
  c.fillText('a', 176, 176);
  const px = c.getImageData(0, 0, w, h).data;
  ink = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (px[(y * w + x) * 4 + 3] > 120) ink.push({ x: (x - w / 2) / 125, y: (h / 2 - y) / 125, accent: x > 172 });
  return ink;
}

const SEATED: [V3, V3, number, number][] = [
  [[0, 0.3, 0], [0, -0.4, 0], 0.18, 0.21],
  [[-0.2, 0.34, 0], [0.2, 0.34, 0], 0.09, 0.09],
  [[0, 0.4, 0], [0, 0.56, 0], 0.07, 0.065],
  [[-0.2, 0.33, 0], [-0.4, -0.02, 0.1], 0.07, 0.055],
  [[0.2, 0.33, 0], [0.4, -0.02, 0.1], 0.07, 0.055],
  [[-0.4, -0.02, 0.1], [-0.52, -0.36, 0.26], 0.055, 0.04],
  [[0.4, -0.02, 0.1], [0.52, -0.36, 0.26], 0.055, 0.04],
  [[-0.14, -0.4, 0.05], [-0.62, -0.46, 0.2], 0.12, 0.09],
  [[0.14, -0.4, 0.05], [0.62, -0.46, 0.2], 0.12, 0.09],
  [[-0.6, -0.5, 0.2], [0.12, -0.56, 0.38], 0.075, 0.055],
  [[0.6, -0.5, 0.2], [-0.12, -0.53, 0.3], 0.075, 0.055],
];

/** Below zero inside a heart; the further below, the thicker it is there. */
const heart = (x: number, y: number) => x * x + (y - 0.62 * Math.sqrt(Math.abs(x))) ** 2 - 0.62;

/** Fourteen days, today in front. A line stops where a nearer day stands in front of it. */
const days = (() => {
  const r = random(8);
  return Array.from({ length: 14 }, (_, k) => {
    const bumps = Array.from({ length: 3 }, () => [(r() - 0.5) * 1.2, 0.09 + r() * 0.13, 0.08 + r() * 0.34]);
    return (x: number) =>
      -0.72 + k * 0.088 + 0.012 * Math.sin(x * 23 + k * 2.6) + bumps.reduce((y, [c, w, h]) => y + h * Math.exp(-(((x - c) / w) ** 2)), 0);
  });
})();

const FIGURES = {
  /** The full stop from the name. */
  dot: (put, _i, _u, r) => {
    const n = facing(r);
    put(at([0, 0, 0], n, 0.78), shadeOf(n), ACCENT);
  },
  tree: home.assessment,
  ripples: home.meditation,
  hills: (put, _i, _u, r) => {
    for (;;) {
      const x = (r() - 0.5) * 2.1;
      const k = Math.floor(r() * days.length);
      const under = r() < 0.22;
      const y = days[k](x) - (under ? r() * 0.09 : 0);
      if (days.slice(0, k).some((d) => d(x) > y)) continue;
      return put([x, y, -k * 0.03], under ? 0.12 : 0.9 - k * 0.025, k ? KIND.plain : ACCENT);
    }
  },

  // A board of tiles. Some are the ones to remember.
  tiles: (put, _i, _u, r) => {
    const [col, row] = [Math.floor(r() * 4), Math.floor(r() * 4)];
    const lit = [1, 6, 8, 11, 14].includes(row * 4 + col);
    const [cx, cy] = [(col - 1.5) * 0.46, (1.5 - row) * 0.46];
    const lift = lit ? 0.06 : 0;
    let [x, y] = [(r() - 0.5) * 0.38, (r() - 0.5) * 0.38];
    const k = r();
    if (k < 0.45) {
      // edges
      if (r() < 0.5) x = Math.sign(x) * 0.19;
      else y = Math.sign(y) * 0.19;
      return put([cx + x, cy + y, lift], 0.9, lit ? ACCENT : KIND.plain);
    }
    if (k < 0.62 && lit) {
      if (r() < 0.5) x = Math.sign(x) * 0.19;
      else y = Math.sign(y) * 0.19;
      return put([cx + x, cy + y, r() * lift], 0.35, ACCENT);
    }
    put([cx + x, cy + y, lift], lit ? 0.65 : 0.14, lit ? ACCENT : KIND.plain);
  },
  crowd: home.community,

  // A knot of worry, with one loose end to pull.
  knot: (put, _i, _u, r) => {
    const t = r();
    const n = onSphere(r);
    const thread = 0.013;
    const path = (s: number): V3 => {
      const a = s * TAU;
      return [
        0.42 * Math.sin(a * 7) + 0.24 * Math.sin(a * 11 + 1.3) + 0.1 * Math.sin(a * 3 + 2),
        0.42 * Math.sin(a * 8 + 2.1) + 0.24 * Math.sin(a * 5 + 0.4) + 0.1 * Math.sin(a * 13),
        0.42 * Math.sin(a * 9 + 4) + 0.22 * Math.cos(a * 4),
      ];
    };
    if (t > 0.86) {
      const k = (t - 0.86) / 0.14;
      const from = path(1);
      const p: V3 = [lerp(from[0], -1.25, k), from[1] - k * 0.55 + Math.sin(k * 9) * 0.09 * (1 - k * 0.4), from[2] * (1 - k)];
      return put(at(p, n, 0.02), 0.85, ACCENT);
    }
    const p = path(t / 0.86);
    put(at(p, n, thread), 0.25 + 0.65 * Math.max(0, (p[2] + 0.7) / 1.4));
  },

  // A low sky, with a small light still in it.
  cloud: (put, _i, _u, r) => {
    const k = r();
    if (k < 0.62) {
      const [p, s] = puff(CLOUD, [0, 0.22, 0], r);
      return put(p, Math.min(0.99, s * 0.75 + 0.25));
    }
    if (k < 0.9) return rain(put, r, 0.04, 46, 0.55);
    const n = facing(r);
    put(at([0.52, -0.86, 0.1], n, 0.085), 0.5 + 0.5 * shadeOf(n), ACCENT);
  },

  // Everything resting on one small stone.
  stones: (put, _i, _u, r) => {
    const pile: [x: number, y: number, w: number, h: number][] = [
      [0.02, -0.8, 0.2, 0.12],
      [-0.05, -0.53, 0.36, 0.16],
      [0.07, -0.17, 0.5, 0.21],
      [-0.06, 0.27, 0.64, 0.24],
      [0.08, 0.73, 0.52, 0.23],
    ];
    const pick = r();
    const k = pick < 0.09 ? 0 : pick < 0.22 ? 1 : pick < 0.44 ? 2 : pick < 0.75 ? 3 : 4;
    const [x, y, w, h] = pile[k];
    const n = facing(r);
    // Pebbles: flatter on top than a ball, and never quite even.
    const flat = Math.sign(n[1]) * Math.pow(Math.abs(n[1]), 0.72);
    const uneven = 1 + 0.07 * n[0] * (k % 2 ? 1 : -1);
    put(at([x, y, 0], [n[0], flat * uneven, n[2]], w, h, w * 0.8), shadeOf([n[0] * 0.6, n[1] * 1.2, n[2] * 0.8]), k ? KIND.plain : ACCENT);
  },

  moon,

  pair: (put, _i, _u, r) => {
    const k = r();
    if (k < 0.05) {
      const t = r();
      return put([lerp(-0.3, 0.3, t), 0.5 + Math.sin(t * Math.PI) * 0.24, 0.1], 0.8, ACCENT);
    }
    person(put, k < 0.52 ? -0.56 : 0.56, k < 0.52 ? 1 : -1, k < 0.52 ? KIND.plain : ACCENT, r);
  },

  stormy: (put, _i, _u, r) => {
    const k = r();
    if (k < 0.56) {
      const [p, s] = puff(CLOUD, [0, 0.3, 0], r);
      return put([p[0] * 1.12, p[1], p[2]], Math.min(0.99, s * 0.5 + 0.5));
    }
    if (k < 0.9) return rain(put, r, 0.42, 80, 0.8);
    const s = Math.floor(r() * 3);
    const t = r();
    const [a, b] = [BOLT[s], BOLT[s + 1]];
    put([lerp(a[0], b[0], t) + (r() - 0.5) * 0.045, lerp(a[1], b[1], t) + 0.05, 0.3], 0.95, ACCENT);
  },
  heavy: (put, _i, _u, r) => {
    if (r() < 0.68) {
      const [p, s] = puff(CLOUD, [0, 0.3, 0], r);
      return put(p, Math.min(0.99, s * 0.65 + 0.32));
    }
    rain(put, r, 0.05, 58, 0.55);
  },
  grey: (put, _i, _u, r) => {
    const [p, s] = r() < 0.55 ? puff(BANK, [-0.12, 0.34, 0], r) : puff(BANK, [0.18, -0.3, 0.2], r);
    put(p, s * 0.72 + 0.12);
  },
  clearing: (put, _i, _u, r) => {
    // The sun is behind: what the cloud covers is not drawn.
    if (r() < 0.36) {
      const visible: Put = (p, shade, kind) => {
        if (CLOUD.some(([x, y, , s]) => Math.hypot(p[0] - x + 0.16, p[1] - y + 0.24) < s)) again = true;
        else put(p, shade, kind);
      };
      let again = true;
      while (again) {
        again = false;
        sun(visible, [0.36, 0.42, 0], 0.38, r);
      }
      return;
    }
    const [p, s] = puff(CLOUD, [-0.16, -0.24, 0], r);
    put(p, s * 0.7 + 0.05);
  },
  clear: (put, _i, _u, r) => {
    if (r() < 0.55) return sun(put, [0, 0.32, 0], 0.5, r);
    sea(put, -0.42, r);
  },

  // Someone sitting, with attention passing through them.
  seated: (put, _i, _u, r) => {
    const k = r();
    if (k < 0.1) {
      const a = r() * TAU;
      const d = 0.86 + (r() - 0.5) * 0.03;
      return put([Math.cos(a) * d, 0.08 + Math.sin(a) * 0.05, Math.sin(a) * d * 0.4], 0.9, ACCENT);
    }
    if (k < 0.26) {
      const n = facing(r);
      return put(at([0, 0.72, 0.02], n, 0.17, 0.21, 0.18), shadeOf(n));
    }
    const weigh = k < 0.5 ? 0 : 1 + Math.floor(r() * (SEATED.length - 1));
    const [a, b, ra, rb] = SEATED[weigh];
    const [p, s] = bar(a, b, ra, rb, r);
    put(p, s);
  },

  lotus,

  flame: (put, _i, _u, r) => {
    const k = r();
    if (k < 0.42) {
      const t = r();
      const w = 0.2 * Math.sin(Math.PI * Math.pow(t, 0.62)) * (1 - t * 0.25);
      const n = facing(r);
      return put([n[0] * w + Math.sin(t * 3) * 0.02, -0.02 + t * 0.78, n[2] * w], 0.35 + 0.6 * shadeOf(n), ACCENT);
    }
    if (k < 0.5) return put([(r() - 0.5) * 0.016, -0.16 + r() * 0.2, 0], 0.95);
    if (k < 0.62) {
      const a = r() * TAU;
      const d = 0.5 + 0.13 * Math.floor(r() * 4);
      return put([Math.cos(a) * d, 0.3 + Math.sin(a) * d, -0.2], 0.3 - d * 0.18);
    }
    const a = r() * Math.PI;
    const top = r() < 0.16;
    const w = 0.23 * (top ? Math.sqrt(r()) : 1);
    put([Math.cos(a) * w, top ? -0.16 + Math.sin(a) * w * 0.12 : lerp(-1, -0.16, r()), Math.sin(a) * w], shadeOf([Math.cos(a), 0, Math.sin(a)]));
  },

  // Branches above, roots below: the roots are the point.
  roots: (put, _i, _u, r) => {
    const k = r();
    if (k < 0.34) {
      const tip = grown.tips[Math.floor(r() * grown.tips.length)];
      const n = facing(r);
      return put(at(tip, n, 0.085), shadeOf(n) * 0.8);
    }
    if (k < 0.4) return put([(r() - 0.5) * 1.9, -0.18, 0], 0.5);
    const limb = grown.limbs[Math.floor(r() * grown.limbs.length)];
    const [p, s] = bar(limb.a, limb.b, limb.w * 0.5, limb.w * 0.34, r);
    put(p, s, limb.root ? ACCENT : KIND.plain);
  },

  heart: (put, _i, _u, r) => {
    const inner = r() < 0.16;
    for (;;) {
      const [x, y] = [(r() - 0.5) * 1.8, (r() - 0.5) * 2.4];
      const v = heart(x, y);
      if (v > 0) continue;
      const z = Math.sqrt(-v);
      const rim = Math.max(0, 1 - z / 0.42);
      const size = inner ? 0.34 : 0.95;
      const shade = 0.16 + 0.75 * rim * rim + 0.28 * Math.max(0, x * 0.6 - y * 0.5);
      return put([x * size, (y - 0.1) * size, z * 0.5 * size], inner ? 0.4 + shade * 0.6 : shade, inner ? ACCENT : KIND.plain);
    }
  },

  waves: (put, _i, _u, r) => {
    if (r() < 0.16) {
      const n = facing(r);
      n[1] = Math.abs(n[1]);
      return put(at([0, 0.08, -0.2], n, 0.4), 0.35 + 0.6 * shadeOf(n), ACCENT);
    }
    sea(put, 0.06, r);
  },

  // Attention.
  eye: (put, _i, _u, r) => {
    const k = r();
    if (k < 0.12) {
      const n = facing(r);
      return put(at([0, 0, 0.2], n, 0.13), 0.6 + 0.4 * shadeOf(n), ACCENT);
    }
    if (k < 0.45) {
      const ray = Math.floor(r() * 96);
      const a = (ray / 96) * TAU;
      const d = 0.17 + r() * (ray % 3 ? 0.2 : 0.25);
      return put([Math.cos(a) * d, Math.sin(a) * d, 0.16], 0.4 + (d > 0.36 ? 0.45 : 0.1));
    }
    const x = (r() - 0.5) * 2;
    const lash = Math.floor(r() * 9);
    const lid = Math.pow(1 - x * x, 0.8) * (0.44 + lash * 0.055);
    put([x * 1.02, r() < 0.62 ? lid : -lid * 0.86, 0], 0.95 - lash * 0.095);
  },

  // Speed.
  comet: (put, _i, _u, r) => {
    if (r() < 0.24) {
      const n = facing(r);
      return put(at([0.62, 0.36, 0.1], n, 0.24), 0.3 + 0.7 * shadeOf(n), ACCENT);
    }
    const line = Math.floor(r() * 34);
    const g = random(line + 60);
    const [y, z, length] = [(g() - 0.5) * 0.46, (g() - 0.5) * 0.4, 0.5 + g() * 1.3];
    const t = Math.pow(r(), 1.5) * length;
    put([0.56 - t * 0.87 - y * 0.5, 0.36 - t * 0.5 + y * 0.87 * (1 - t * 0.35), z], Math.max(0.1, 0.9 - (t / length) * 0.8));
  },

  // Numbers.
  abacus: (put, _i, _u, r) => {
    const k = r();
    if (k < 0.26) {
      const side = Math.floor(r() * 4);
      const [a, b]: [V3, V3] =
        side < 2
          ? [[side ? 0.92 : -0.92, -0.74, 0], [side ? 0.92 : -0.92, 0.74, 0]]
          : [[-0.92, side === 2 ? 0.74 : -0.74, 0], [0.92, side === 2 ? 0.74 : -0.74, 0]];
      const [p, s] = bar(a, b, 0.045, 0.045, r);
      return put(p, s);
    }
    const row = Math.floor(r() * 5);
    const y = 0.52 - row * 0.26;
    if (k < 0.31) return put([(r() - 0.5) * 1.8, y, 0], 0.6);
    const left = [4, 2, 6, 3, 5][row];
    const bead = Math.floor(r() * 8);
    const x = bead < left ? -0.8 + bead * 0.13 : 0.8 - (7 - bead) * 0.13;
    const n = facing(r);
    put(at([x, y, 0.02], n, 0.062, 0.115, 0.11), shadeOf(n), row === 2 && bead < left ? ACCENT : KIND.plain);
  },

  // Words.
  letters: (put, _i, _u, r) => {
    const all = letters();
    const p = all[Math.floor(r() * all.length)];
    put([p.x + (r() - 0.5) * 0.01, p.y + (r() - 0.5) * 0.01, (r() - 0.5) * 0.16], 0.45 + r() * 0.5, p.accent ? ACCENT : KIND.plain);
  },
} satisfies Record<string, Shape>;

export type Figure = keyof typeof FIGURES | 'brain';

/** Tilt and turn each figure is seen from. */
const VIEW: Partial<Record<Figure, [rx: number, ry: number]>> = {
  tree: [0.08, 0.25],
  hills: [0, 0.12],
  ripples: [0.95, 0],
  tiles: [-0.62, 0.42],
  crowd: [0.1, 0.2],
  lotus: [0.42, 0.2],
  brain: [0.05, -0.55],
  waves: [0.2, 0],
  letters: [0, -0.2],
  abacus: [0.05, -0.3],
  heart: [0, 0.22],
};
export const viewOf = (figure: Figure) => VIEW[figure] ?? [0, 0];

/**
 * Orders the dots by where they land on screen: thin strips left to right, each one bottom to top.
 * Every figure uses the same order, so dot n in one is near dot n in the next and they travel as a flow.
 */
function sweep(points: Float32Array, figure: Figure): Float32Array {
  const [rx, ry] = viewOf(figure);
  const [cx, sx, cy, sy] = [Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry)];
  const n = points.length / 4;
  const across = new Float32Array(n);
  const up = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [points[i * 4], points[i * 4 + 1], points[i * 4 + 2]];
    across[i] = cy * x + sy * z;
    up[i] = cx * y - sx * (cy * z - sy * x);
  }
  const order = Uint32Array.from({ length: n }, (_, i) => i).sort((a, b) => across[a] - across[b]);
  const strip = Math.ceil(Math.sqrt(n));
  const out = new Float32Array(points.length);
  for (let from = 0; from < n; from += strip) {
    order
      .subarray(from, from + strip)
      .sort((a, b) => up[a] - up[b])
      .forEach((dot, k) => out.set(points.subarray(dot * 4, dot * 4 + 4), (from + k) * 4));
  }
  return out;
}

const made = new Map<Figure, Float32Array | Promise<Float32Array>>();

/** xyz + (1 for copper, 0 for ink) + shade, four numbers a dot. Drawn once, then remembered. */
export function figurePoints(figure: Figure): Float32Array | Promise<Float32Array> {
  const known = made.get(figure);
  if (known) return known;
  const own = new Float32Array(COUNT * 4);
  if (figure === 'brain') {
    const wait = fetch('/brain.bin')
      .then((res) => {
        if (!res.ok) throw new Error(`brain.bin: ${res.status}`);
        return res.arrayBuffer();
      })
      .then((buf) => {
        const { position, surface } = readBrain(buf, COUNT);
        for (let i = 0; i < COUNT; i++) {
          const n: V3 = [surface[i * 4], surface[i * 4 + 1], surface[i * 4 + 2]];
          const shade = Math.min(0.97, shadeOf(n) * 0.7 + (1 - surface[i * 4 + 3]) * 0.4);
          own.set([position[i * 3], position[i * 3 + 1], position[i * 3 + 2], Math.max(0, shade)], i * 4);
        }
        const points = sweep(own, 'brain');
        made.set('brain', points);
        return points;
      })
      .catch((err) => {
        made.delete('brain');
        throw err;
      });
    made.set('brain', wait);
    return wait;
  }
  const r = random(figure.length * 31 + figure.charCodeAt(0));
  let o = 0;
  const put: Put = (p, shade = 0, kind = 0) => {
    own.set([p[0], p[1], p[2], (kind === ACCENT ? 1 : 0) + Math.min(0.99, Math.max(0, shade))], o);
  };
  const shape: Shape = FIGURES[figure];
  for (let i = 0; i < COUNT; i++) {
    o = i * 4;
    shape(put, i, r(), r);
  }
  const points = sweep(own, figure);
  made.set(figure, points);
  return points;
}
