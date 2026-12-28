import { KIND, type Shape, type V3 } from '../home/shapes';

const TAU = 2 * Math.PI;
type Point = [number, number];

/** Sample by distance, so even the shortest curves at the lips and nose stay legible. */
function path(points: Point[]) {
  const lengths = points.map(([x, y], i) => i ? Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0);
  const total = lengths.reduce((a, b) => a + b);
  return (t: number) => {
    let i = 1, d = total * t;
    while (i < points.length - 1 && d > lengths[i]) d -= lengths[i++];
    const a = points[Math.max(0, i - 2)], b = points[i - 1], c = points[i], e = points[Math.min(i + 1, points.length - 1)];
    const u = d / lengths[i];
    const at = (k: number) => b[k] + 0.5 * u * (c[k] - a[k] + u * (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]
      + u * (3 * b[k] - 3 * c[k] + e[k] - a[k])));
    return [at(0), at(1)];
  };
}

const profile = path([
  [-0.59, -0.83], [-0.55, -0.64], [-0.54, -0.47], [-0.49, -0.4], [-0.34, -0.41],
  [-0.278, -0.38], [-0.268, -0.303], [-0.287, -0.247], [-0.242, -0.202],
  [-0.235, -0.177], [-0.268, -0.152], [-0.223, -0.132], [-0.231, -0.103],
  [-0.251, -0.044], [-0.174, -0.015], [-0.17, 0.018], [-0.236, 0.119],
  [-0.266, 0.205], [-0.25, 0.302], [-0.286, 0.494], [-0.389, 0.637],
  [-0.53, 0.722], [-0.733, 0.746], [-0.93, 0.683], [-1.085, 0.53],
  [-1.141, 0.338], [-1.11, 0.105], [-0.99, -0.114], [-0.914, -0.29],
  [-0.947, -0.48], [-1.104, -0.701],
]);
const eyelid = path([[-0.535, 0.242], [-0.455, 0.21], [-0.362, 0.211], [-0.313, 0.232]]);

/** Two profiles, each drawn in fine contour lines, with a few strands passing between them. */
const voices: Shape = (put, i, u, r) => {
  if (u < 0.033) {
    const x = 0.439 * (r() - 0.5);
    return put([x, -0.143 + 0.005 * (r() - 0.5), 0.34 + (i % 3) * 0.025], r(), KIND.accent);
  }
  const side = i % 2 ? 1 : -1;
  const tone = side > 0 ? KIND.plain : KIND.accent;
  const t = r();
  if (u < 0.061) {
    const [x, y] = eyelid(t);
    return put([side * (x - 0.055), y + r() * 0.019, 0.068], 0.85, tone);
  }
  const [x, y] = profile(t);
  const line = r() < 0.59;
  const depth = u < 0.35 ? 0 : line ? Math.floor(1 + r() * 18) / 19 : r();
  const k = depth ** 1.2;
  const dx = (x + 0.79) * (1 - k * 0.72);
  const bend = k * Math.sin(6.5 * y + 0.8) * 0.115;
  const spread = 0.004 + (line ? 0.012 : 0.096) * k;
  const end = Math.min(1, Math.min(t, 1 - t) * 14);
  put([
    side * (dx - 0.845 + bend + (r() - 0.5) * spread),
    y + k * (0.14 - 0.33 * y) + (r() - 0.5) * spread,
    -k * 0.24 + (r() - 0.5) * 0.036,
  ], end * (depth === 0 ? 0.92 : (line ? 0.56 : 0.15) * (1 - 0.7 * k)), tone);
};

/** An outline in front, a copper answer just behind it. */
const dialogue: Shape = (put, i, u, r) => {
  const back = i % 5 < 2;
  const k = back ? 0.86 : 1;
  const cx = back ? 0.41 : -0.33;
  const cy = back ? -0.18 : 0.22;
  const z = back ? -0.22 : 0.13;
  const tone = back ? KIND.accent : KIND.plain;
  const a = r() * TAU;
  if (!back && u < 0.17) {
    const x = (i % 3 - 1) * 0.24;
    const radius = 0.066 * Math.sqrt(r());
    return put([cx + x + radius * Math.cos(a), cy + radius * Math.sin(a), 0.36], 0.8, KIND.accent);
  }
  const rim = u < 0.61;
  const radius = rim ? 1 - (i % 3) * 0.036 - r() * 0.006 : Math.sqrt(r());
  const tail = Math.max(0, 1 - Math.abs(a - 4.13) / 0.21);
  const x = k * (back ? -1 : 1) * (0.716 * Math.cos(a) - 0.14 * tail) * radius + cx;
  const y = k * (0.518 * Math.sin(a) - 0.28 * tail) * radius + cy;
  const behind = back && ((x + 0.33) / 0.77) ** 2 + ((y - 0.22) / 0.54) ** 2 < 1;
  put([x, y, z + 0.08 * (1 - radius)], behind ? 0 : rim ? 0.82 : 0.04, tone);
};

const trail = path([[-1.12, -0.4], [-0.81, -0.62], [-0.5, -0.5], [-0.48, -0.29],
  [-0.665, -0.33], [-0.68, -0.57], [-0.42, -0.717], [-0.12, -0.692], [0.17, -0.42]]);
const tip: V3 = [0.99, 0.77, 0];
const folds: [V3, V3][] = [
  [[-0.93, 0.23, 0], [-0.22, -0.03, 0.12]],
  [[-0.22, -0.03, 0.12], [0.08, -0.47, -0.1]],
  [[0.08, -0.47, -0.1], [0.14, -0.14, 0.22]],
  [[-0.06, -0.03, 0.24], [0.67, -0.454, 0.18]],
];

const plane: Shape = (put, i, u, r) => {
  if (u < 0.13) {
    const t = r();
    const [x, y] = trail(t);
    return put([x, y + (r() - 0.5) * 0.02, -0.22], Math.sin(t * 52) > 0 ? 0.75 : 0.06, KIND.accent);
  }
  const index = [0, 0, 1, 2, 3, 3][i % 6];
  const [a, b] = folds[index];
  const edge = u < 0.5;
  const v = edge && r() < 0.28 ? 1 : Math.sqrt(r());
  const mix = edge && v < 1 ? i % 7 < 3 ? 0 : 1 : r();
  const at = (n: number) => tip[n] * (1 - v) + v * (a[n] * (1 - mix) + b[n] * mix);
  put([at(0), at(1), at(2)], edge ? 0.94 : [0.24, 0.76, 0.35, 0.09][index], index === 1 || index === 2 ? KIND.accent : KIND.plain);
};

const lens: Shape = (put, i, u, r) => {
  const a = r() * TAU;
  if (u < 0.25) {
    const t = r() * 0.68 + 0.195;
    return put([t + 0.07 * Math.cos(a), -t + 0.07 * Math.cos(a), 0.1 * Math.sin(a)], 0.6, KIND.accent);
  }
  const rim = u < 0.68;
  const d = rim ? 0.68 + (i % 4) * 0.024 : Math.sqrt(r()) * 0.6;
  return put([Math.cos(a) * d - 0.21, Math.sin(a) * d + 0.22, rim ? r() * 0.09 : -0.1],
    rim ? 0.9 : r() * 0.46, !rim && r() < 0.48 ? KIND.accent : KIND.plain);
};

export const communityShapes = { voices, dialogue, plane, lens };
export const conversationFigures: Record<string, number> = { voices: 1, dialogue: 2, plane: 3, lens: 4, crowd: 5 };

export const communityMotion = /* glsl */ `
uniform float uCommunity;
vec3 conversationPoint(vec3 p, vec3 grain) {
  if (uCommunity == 1.) {
    if (p.z > 0.3) {
      float wave = sin(uTime * 2.25 - p.x * 19. + p.z * 82. + grain.y * 0.12);
      p.y += (1. - smoothstep(0.04, 0.23, abs(p.x))) * wave * (0.052 + 0.006 * grain.x);
    } else {
      p.x += 0.013 * sin(uTime * 0.72 + p.y * 2. + p.z * 13.);
    }
  } else if (uCommunity == 2. && p.z > 0.32) {
    p.y += 0.041 * sin(uTime * 3.5 - p.x * 7. + grain.x * 0.12);
  } else if (uCommunity == 3.) {
    p.y += sin(uTime * 1.12 + p.x * 0.9) * (p.z < -0.15 ? 0.022 : 0.058);
    p.z += 0.09 * cos(uTime * 0.8) * p.y;
  } else if (uCommunity == 4. && p.z < 0.) {
    p.xy += grain.xy * sin(1.4 * uTime + p.y * 6.) * 0.052;
  } else if (uCommunity == 5.) {
    p.z += sin(uTime + p.y * 2.1 + p.x) * 0.14;
  }
  return p;
}
`;
