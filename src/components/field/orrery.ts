import { KIND, onSphere, shadeOf, type Shape } from '../home/shapes';

const tau = Math.PI * 2;
const angle = [-2.36, -0.1, 1.37, -0.95, 2.81, 0.57, -1.93];

/** Seven orbits around a stippled copper sun, one for each day in view.
 * Draw the rings in their own plane so they can turn without changing depth order. */
export const orrery: Shape = (put, i, u, r) => {
  const a = r() * tau;
  if (u < 0.255) {
    const n = onSphere(r);
    if (n[2] < 0) n[2] *= -1;
    return put([n[0] * 0.214, n[1] * 0.214, n[2] * 0.214],
      0.21 + 0.68 * shadeOf(n), KIND.accent);
  }
  if (u < 0.318) {
    const radius = 0.234 + 0.055 * r() ** 3;
    return put([radius * Math.cos(a), radius * Math.sin(a), 0], 0.5, KIND.accent);
  }
  const k = i % 7;
  const orbit = 0.341 + k * 0.11;
  if (u < 0.652) {
    const radius = orbit + (r() - 0.5) * 0.007;
    return put([radius * Math.cos(a), radius * Math.sin(a), 0], 0.38);
  }
  if (u < 0.925) {
    const n = onSphere(r);
    const size = [0.047, 0.062, 0.037, 0.074, 0.057, 0.068, 0.051][k];
    return put([
      orbit * Math.cos(angle[k]) + size * n[0],
      orbit * Math.sin(angle[k]) + size * n[1],
      size * n[2],
    ], 0.2 + shadeOf(n) * 0.76);
  }
  const d = 0.28 + r() * 0.84;
  return put([d * Math.cos(a), d * Math.sin(a), (r() - 0.5) * 0.5], r() * 0.33, i % 3 ? KIND.plain : KIND.accent);
};

/** Selecting a day brings its planet to the top. No continuous CPU simulation. */
export function orbitAt(points: Float32Array, day: number): Float32Array {
  if (!day) return points;
  const next = points.slice();
  const a = angle[day - 1], sin = Math.cos(a), cos = Math.sin(a);
  const orbit = 0.341 + (day - 1) * 0.11;
  for (let i = 0; i < next.length; i += 4) {
    const x = points[i], y = points[i + 1];
    if (Math.hypot(x, y) < 0.29) continue;
    next[i] = x * cos - y * sin;
    next[i + 1] = x * sin + y * cos;
    if (Math.hypot(next[i], next[i + 1] - orbit) < 0.084 || Math.abs(Math.hypot(x, y) - orbit) < 0.005) {
      next[i + 3] = 1.88;
    }
  }
  return next;
}
