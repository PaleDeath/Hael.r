/**
 * Turns the sculpted brain (scripts/brain-source.glb, ~11 MB) into the point cloud
 * the home page draws (public/brain.bin, ~1 MB).
 *
 *   node scripts/bake-brain.mjs
 *
 * Output: COUNT records, stored as three planes so it compresses well:
 *   int16 x,y,z  | int8 nx,ny,nz | uint8 cavity (0 = ridge, 255 = deep fold)
 * Positions are centred and scaled so the longest side spans -1..1.
 * Points are ordered so that any prefix is evenly spread: phones just read fewer.
 */
import fs from 'node:fs';
import assert from 'node:assert';

const COUNT = 98304; // 384 x 256 texels
const PREFIX = 40960; // 256 x 160 texels, the phone budget
const SRC = new URL('./brain-source.glb', import.meta.url);
const OUT = new URL('../public/brain.bin', import.meta.url);

// ── read the glb ────────────────────────────────────────────────────────────
const file = fs.readFileSync(SRC);
const jsonLen = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLen).toString());
const bin = file.subarray(28 + jsonLen);
const read = (id) => {
  const a = gltf.accessors[id];
  const v = gltf.bufferViews[a.bufferView];
  const Type = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType];
  const n = a.count * { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
  const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return new Type(new Uint8Array(bin.subarray(start, start + n * Type.BYTES_PER_ELEMENT)).buffer);
};
const prim = gltf.meshes[0].primitives[0];
const P = read(prim.attributes.POSITION);
const N = read(prim.attributes.NORMAL);
const I = read(prim.indices);

const min = [Infinity, Infinity, Infinity];
const max = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < P.length; i++) {
  min[i % 3] = Math.min(min[i % 3], P[i]);
  max[i % 3] = Math.max(max[i % 3], P[i]);
}
const mid = min.map((m, k) => (m + max[k]) / 2);
const scale = 2 / Math.max(...min.map((m, k) => max[k] - m));

// ── seeded random, so a re-bake gives the same file ─────────────────────────
let seed = 7;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ── area-weighted candidates ────────────────────────────────────────────────
const tris = I.length / 3;
const cdf = new Float64Array(tris);
let area = 0;
for (let t = 0; t < tris; t++) {
  const [a, b, c] = [I[t * 3] * 3, I[t * 3 + 1] * 3, I[t * 3 + 2] * 3];
  const u = [0, 1, 2].map((k) => P[b + k] - P[a + k]);
  const v = [0, 1, 2].map((k) => P[c + k] - P[a + k]);
  area += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
  cdf[t] = area;
}
const CANDIDATES = 1_400_000;
const cp = new Float32Array(CANDIDATES * 3);
const cn = new Float32Array(CANDIDATES * 3);
for (let i = 0; i < CANDIDATES; i++) {
  const r = rnd() * area;
  let lo = 0;
  let hi = tris - 1;
  while (lo < hi) {
    const m = (lo + hi) >> 1;
    if (cdf[m] < r) lo = m + 1;
    else hi = m;
  }
  let u = rnd();
  let v = rnd();
  if (u + v > 1) [u, v] = [1 - u, 1 - v];
  for (let k = 0; k < 3; k++) {
    const [a, b, c] = [I[lo * 3] * 3 + k, I[lo * 3 + 1] * 3 + k, I[lo * 3 + 2] * 3 + k];
    cp[i * 3 + k] = (P[a] * (1 - u - v) + P[b] * u + P[c] * v - mid[k]) * scale;
    cn[i * 3 + k] = N[a] * (1 - u - v) + N[b] * u + N[c] * v;
  }
}

// ── keep points that are at least r apart: even like stippling, not clumpy ───
const cellOf = (p, i, r) =>
  (Math.floor((p[i * 3] + 2) / r) * 4096 + Math.floor((p[i * 3 + 1] + 2) / r)) * 4096 +
  Math.floor((p[i * 3 + 2] + 2) / r);
const near = (grid, p, i, r, fn) => {
  const c = cellOf(p, i, r);
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) {
        const list = grid.get(c + (x * 4096 + y) * 4096 + z);
        if (list) for (const j of list) if (fn(j)) return true;
      }
  return false;
};
const thin = (r, keep, limit) => {
  const grid = new Map();
  const put = (i) => {
    const c = cellOf(cp, i, r);
    grid.has(c) ? grid.get(c).push(i) : grid.set(c, [i]);
  };
  keep.forEach(put);
  const out = [...keep];
  const used = new Set(keep);
  for (let i = 0; i < CANDIDATES && out.length <= limit; i++) {
    if (used.has(i)) continue;
    const hit = near(grid, cp, i, r, (j) => {
      const [x, y, z] = [0, 1, 2].map((k) => cp[i * 3 + k] - cp[j * 3 + k]);
      return x * x + y * y + z * z < r * r;
    });
    if (!hit) {
      out.push(i);
      put(i);
    }
  }
  return out;
};
const fill = (keep, target) => {
  let lo = 0.002;
  let hi = 0.06;
  let best;
  for (let k = 0; k < 11; k++) {
    const r = (lo + hi) / 2;
    const got = thin(r, keep, target);
    if (got.length >= target) {
      best = got;
      lo = r;
    } else hi = r;
  }
  return best.slice(0, target);
};
const picked = fill(fill([], PREFIX), COUNT);
assert.equal(picked.length, COUNT);

// ── cavity: how far the neighbourhood rises above each point's own surface ──
const R = 0.07;
const grid = new Map();
for (const i of picked) {
  const c = cellOf(cp, i, R);
  grid.has(c) ? grid.get(c).push(i) : grid.set(c, [i]);
}
const cavity = picked.map((i) => {
  let sum = 0;
  let n = 0;
  near(grid, cp, i, R, (j) => {
    const d = [0, 1, 2].map((k) => cp[j * 3 + k] - cp[i * 3 + k]);
    const len = Math.hypot(...d);
    if (j !== i && len < R) {
      sum += (d[0] * cn[i * 3] + d[1] * cn[i * 3 + 1] + d[2] * cn[i * 3 + 2]) / len;
      n++;
    }
    return false;
  });
  return n ? sum / n : 0;
});
const sorted = [...cavity].sort((a, b) => a - b);
const [low, high] = [sorted[Math.floor(COUNT * 0.05)], sorted[Math.floor(COUNT * 0.95)]];

// ── write ───────────────────────────────────────────────────────────────────
const out = Buffer.alloc(COUNT * 10);
picked.forEach((i, o) => {
  const len = Math.hypot(cn[i * 3], cn[i * 3 + 1], cn[i * 3 + 2]) || 1;
  for (let k = 0; k < 3; k++) {
    out.writeInt16LE(Math.round(cp[i * 3 + k] * 32767), (o * 3 + k) * 2);
    out.writeInt8(Math.round((cn[i * 3 + k] / len) * 127), COUNT * 6 + o * 3 + k);
  }
  out[COUNT * 9 + o] = Math.round(Math.min(1, Math.max(0, (cavity[o] - low) / (high - low))) * 255);
});
fs.writeFileSync(OUT, out);
console.log(`brain.bin: ${COUNT} points, ${(out.length / 1024).toFixed(0)} KB, size`, min.map((m, k) => ((max[k] - m) * scale).toFixed(2)));
