import { KIND, type Put, type Shape } from '../home/shapes';

const TAU = 2 * Math.PI;
const { plain, accent } = KIND;

// Carry the flower on the key over to the seal and the letterhead.
function stamp(put: Put, i: number, r: () => number, y: number, size: number, z: number) {
  const a = TAU * r();
  if (i % 5 < 2) {
    const radius = size * (i % 5 ? 0.93 : 1 + Math.sin(16 * a) * 0.026);
    return put([radius * Math.cos(a), y + radius * Math.sin(a), z], 0.84, accent);
  }
  const x = size * (0.44 + 0.34 * Math.cos(a)), h = size * 0.17 * Math.sin(a);
  const angle = i % 8 * (TAU / 8);
  put([x * Math.cos(angle) - h * Math.sin(angle), y + x * Math.sin(angle) + h * Math.cos(angle), z + 0.02], 0.7, accent);
}

function envelope(open: boolean): Shape {
  const w = open ? 0.84 : 0.93;
  const bottom = open ? -0.77 : -0.55;
  const top = open ? 0.2 : 0.55;
  const tip = open ? -0.326 : -0.06;
  return (put, i, u, r) => {
    const t = r(), side = i % 2 ? 1 : -1;
    if (open && u < 0.39) {
      // Draw only the exposed part of the sheet. Its depth lets it lift independently.
      if (u < 0.13) return stamp(put, i, r, 0.597, 0.151, -0.13);
      if (u < 0.243) {
        const line = i % 3;
        const x = -0.472 + (line === 2 ? 0.58 : 0.944) * t;
        return put([x, 0.313 - line * 0.123 + r() * 0.008, -0.13], 0.68);
      }
      if (u < 0.295) return put([(2 * t - 1) * 0.682, 0.85, -0.15], 0.85);
      if (u < 0.373) return put([side * 0.682, 0.104 + t * 0.746, -0.15], 0.82);
      return put([side * (0.682 + 0.158 * t), 0.344 - 0.144 * t, -0.22], 0.65, accent);
    }
    if (!open && u < 0.245) return stamp(put, i, r, tip, 0.198, 0.158);

    // The flap, side folds and double-stitched edge.
    const x = side * w * t;
    if (u < 0.515) {
      const along = open ? t : 0.18 + t * 0.82;
      const inset = i % 3 === 0;
      return put([side * w * along, tip + (top - tip) * along + (inset ? 0.032 : 0), 0.07],
        inset ? 0.46 : 0.83, inset ? accent : plain);
    }
    if (u < 0.6) {
      const along = 0.285 + t * 0.715;
      return put([side * w * along, bottom + (1 - along) * (tip + 0.28 * (top - tip) - bottom) / 0.715, 0.046], 0.72);
    }
    if (u < 0.876) {
      const inset = i % 4 === 0 ? 0.034 : 0;
      const z = r() * 0.036;
      if (i % 3 === 0) return put([side * (w - inset), bottom + t * (top - bottom), z], 0.78);
      return put([x, open || i % 5 < 3 ? bottom + inset : top - inset, z], inset ? 0.42 : 0.86);
    }
    const y = bottom + r() * ((open ? tip + (top - tip) * t : top) - bottom);
    put([x, y, 0.039], 0.04, r() < 0.22 ? accent : plain);
  };
}

function lock(closed: boolean): Shape {
  return (put, i, u, r) => {
    const a = TAU * r(), t = r();
    if (u < 0.355) {
      // Bent copper tube. The left end stays anchored when the shackle lifts.
      const radius = 0.35 + 0.064 * Math.cos(a);
      const z = 0.064 * Math.sin(a);
      const crown = closed ? 0.4 : 0.54;
      const ink = i % 5 ? accent : plain;
      const shade = 0.23 + Math.abs(Math.cos(a)) * 0.57;
      if (i % 3) return put([radius * Math.cos(Math.PI * t), crown + radius * Math.sin(Math.PI * t), z], shade, ink);
      const side = i % 2 ? -1 : 1;
      const start = !closed && side > 0 ? 0.36 : 0.1;
      return put([side * radius, start + (crown - start) * t, z], shade, ink);
    }
    if (u < 0.538) {
      if (closed) {
        if (i % 3 === 0) return put([0.287 * Math.cos(a), -0.34 + 0.287 * Math.sin(a), 0.19], 0.79, accent);
        const up = i % 5 >= 2;
        const x = up ? -0.043 + 0.207 * t : -0.153 + 0.11 * t;
        const y = up ? -0.442 + 0.218 * t : -0.337 - 0.105 * t;
        return put([x, y + (r() - 0.5) * 0.038, 0.19], 0.86, accent);
      }
      if (i % 5 < 3) {
        const d = 0.13 * Math.sqrt(r());
        return put([d * Math.cos(a), -0.245 + d * Math.sin(a), 0.19], 0.87);
      }
      return put([(r() - 0.5) * (0.072 + 0.15 * t), -0.302 - 0.273 * t, 0.19], 0.87);
    }
    const side = i % 2 ? 1 : -1;
    const inset = i % 7 < 2;
    const d = inset ? 0.075 : 0.126;
    const edge = i % 4 ? 0.15 : 0.3 * r() - 0.15;
    const shade = inset ? 0.36 : 0.72;
    if (u < 0.72) return put([t - 0.5, -0.34 + side * (0.33 + d), edge], shade);
    if (u < 0.819) return put([side * (0.5 + d), -0.67 + 0.66 * t, edge], shade);
    if (u < 0.9) {
      const x = Math.cos(a), y = Math.sin(a);
      return put([Math.sign(x) * 0.5 + d * x, -0.34 + Math.sign(y) * 0.33 + d * y, edge], shade);
    }
    put([(t - 0.5) * 1.15, r() * 0.78 - 0.73, 0.139], 0.07);
  };
}

export const recoveryShapes = {
  sealedMail: envelope(false),
  openMail: envelope(true),
  openLock: lock(false),
  closedLock: lock(true),
};
