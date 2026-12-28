import { KIND, type Shape } from '../home/shapes';

// Cross sections of a cameo, ordered by height. Catmull-Rom interpolation
// keeps the arc of the skull smooth without losing the nose or the lips.
const outline = [
  [-0.86, -0.82, 0.87], [-0.74, -0.55, 0.63], [-0.62, -0.23, 0.37],
  [-0.51, -0.12, 0.28], [-0.35, -0.13, 0.29], [-0.31, -0.19, 0.31],
  [-0.33, -0.374, 0.32], [-0.305, -0.442, 0.33], [-0.25, -0.454, 0.36],
  [-0.19, -0.443, 0.405], [-0.146, -0.484, 0.45], [-0.11, -0.466, 0.48],
  [-0.081, -0.504, 0.492], [-0.03, -0.478, 0.53], [0.02, -0.478, 0.55],
  [0.041, -0.579, 0.558], [0.071, -0.591, 0.57], [0.158, -0.529, 0.59],
  [0.244, -0.478, 0.6], [0.303, -0.495, 0.6], [0.44, -0.48, 0.565],
  [0.576, -0.43, 0.496], [0.71, -0.314, 0.376], [0.802, -0.16, 0.213],
  [0.842, 0.028, 0.028],
];
const last = outline.length - 1;
function section(at: number, axis: number) {
  const k = Math.floor(at), t = at - k;
  const a = outline[Math.max(0, k - 1)][axis], b = outline[k][axis];
  const c = outline[k + 1][axis], d = outline[Math.min(last, k + 2)][axis];
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

export const portrait: Shape = (put, i, u, r) => {
  const tau = 2 * Math.PI;
  if (u < 0.14) {
    // A copper sun with fine rays, tucked behind the temple.
    const a = r() * tau, d = i % 4 ? 0.244 * Math.sqrt(r()) : 0.26 + r() ** 3 * 0.11;
    return put([0.039 + d * Math.cos(a), 0.356 + d * Math.sin(a), -0.22], 0.86, KIND.accent);
  }
  const at = last * r(), y = section(at, 0);
  const left = section(at, 1), right = section(at, 2);
  const edge = u < 0.38;
  const a = edge ? (i % 3 ? Math.PI : 0) + r() * 0.12 : tau * (Math.floor(r() * 42) / 42 + y * 0.19);
  const d = (right - left) / 2;
  const x = left + d * (1 + Math.cos(a)), z = d * Math.sin(a) * 0.61;
  const drift = r() ** 10 * (0.025 + 0.19 * (x - left));
  put([x + drift, y + drift * Math.sin(a * 4) + (r() - 0.5) * 0.012, z],
    edge ? 0.81 : 0.22 + 0.25 * Math.sin(a), !edge && i % 7 === 0 ? KIND.accent : KIND.plain);
};
