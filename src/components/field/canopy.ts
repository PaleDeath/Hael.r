import { KIND, lerp, random, type Shape, type V3 } from '../home/shapes';

type Limb = { base: V3; tip: V3; width: number; bend: number };
const limbs: Limb[] = [];
const buds: V3[] = [];
let root: Limb | undefined;

// A wind-shaped crown. Each fork starts on the curve of its parent.
function point({ base: a, tip: b, bend }: Limb, t: number): V3 {
  const bow = Math.sin(t * Math.PI) * bend;
  return [lerp(a[0], b[0], t) + bow, lerp(a[1], b[1], t) - bow * 0.62, lerp(a[2], b[2], t)];
}

function grow() {
  const r = random(289);
  const trunk: Limb = { base: [0, -0.76, 0], tip: [0.045, 0.36, 0], width: 0.052, bend: -0.074 };
  function branch(base: V3, tip: V3, depth: number) {
    const limb = { base, tip, width: 0.003 + 0.002 * depth ** 2, bend: (r() - 0.5) * (depth + 1) * 0.035 };
    // Sample long scaffold branches more often than short terminal twigs.
    for (let n = 0; n < 1 + depth ** 3; n++) limbs.push(limb);
    if (!depth) {
      buds.push(tip);
      return;
    }
    for (let i = -1; i <= 1; i++) {
      const t = i === 0 ? 1 : 0.48 + r() * 0.44;
      const start = point(limb, t);
      const reach = 0.054 * depth;
      branch(start, [
        start[0] + (tip[0] - base[0]) * 0.37 + (i + r() - 0.5) * reach,
        start[1] + (0.2 + r() * 0.78) * reach + 0.043,
        start[2] + (r() - 0.5) * reach * 2,
      ], depth - 1);
    }
  }
  for (let j = 0; j < 11; j++) {
    const t = j / 10;
    const base = point(trunk, 0.32 + 0.68 * t);
    const side = j % 2 ? 1 : -1;
    branch(base, [side * (0.53 - t * 0.47), -0.19 + t * 0.68, (r() - 0.5) * 0.47], 3);
  }
  return trunk;
}

export const canopy: Shape = (put, i, u, r) => {
  const trunk = (root ??= grow());
  const a = Math.PI * 2 * r();
  if (u < 0.094) {
    // Fine exposed roots, becoming loose soil further away.
    const d = r() ** 1.6;
    const x = Math.cos(a) * d;
    return put([x * 0.83, -0.779 + 0.063 * Math.exp(-d * 14) - d * r() * 0.085, 0.25 * d * Math.sin(a)],
      0.62 * (1 - d), i % 5 ? KIND.plain : KIND.accent);
  }
  if (u < 0.54) {
    const b = u < 0.166 ? trunk : limbs[Math.floor(r() * limbs.length)];
    const t = r(), w = b.width * (1 - 0.72 * t);
    const p = point(b, t);
    p[0] += w * Math.cos(a);
    p[2] += w * Math.sin(a);
    return put(p, 0.67 - 0.27 * Math.cos(a));
  }
  const k = Math.floor(r() * buds.length);
  const [x, y, z] = buds[k];
  const d = Math.sqrt(r());
  const dx = d * Math.cos(a), dy = d * Math.sin(a);
  const loose = i % 18 === 0;
  const w = loose ? 0.18 : 0.074;
  put([x + w * dx, y + w * (dy * 0.69 + dx * Math.sin(k) * 0.48), z + w * (r() - 0.5)],
    loose ? 0.31 : 0.76 - 0.32 * d + z * 0.39, k % 5 < 3 ? KIND.accent : KIND.plain);
};

/** Keep each particle on its own branch. A new date changes the spread and turn
 * of the crown, never the score. Only the current pose needs an extra buffer. */
export function treeAt(points: Float32Array, count: number): Float32Array {
  const pose = points.slice();
  const growth = 1 - Math.exp(-count / 5);
  const angle = Math.sin(count * 1.31) * 0.48;
  for (let i = 0; i < pose.length; i += 4) {
    const x = points[i], y = points[i + 1], z = points[i + 2];
    const top = Math.max(0, Math.min(1, (y + 0.54) * 1.3));
    const turn = angle * top;
    const spread = 1 - top * (1 - growth) * 0.54;
    pose[i] = (x * Math.cos(turn) - z * Math.sin(turn)) * spread + 0.064 * top * Math.sin(count + 3 * y);
    pose[i + 1] = y - Math.max(0, y + 0.4) * (1 - growth) * 0.27 + top * x * Math.sin(count * 1.6 + z * 5) * 0.11;
    pose[i + 2] = (z * Math.cos(turn) + x * Math.sin(turn)) * spread;
  }
  return pose;
}
