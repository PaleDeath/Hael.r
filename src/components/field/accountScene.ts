import { KIND, type Shape } from '../home/shapes';
import { recoveryShapes } from './recoveryScene';
import { portrait } from './portrait';

const TAU = 2 * Math.PI;
const { plain, accent } = KIND;

// The eight petals in the bow echo the small mark beside Hael.r.
const key: Shape = (put, i, u, r) => {
  const a = r() * TAU;
  const c = Math.cos(a), s = Math.sin(a);
  // Work along the shaft from the centre of the bow, then lay it on a diagonal.
  const place = (x: number, y: number, z: number, shade: number, tone: number) =>
    put([0.5 - 0.8 * x + 0.6 * y, 0.39 - 0.6 * x - 0.8 * y, z], shade, tone);
  if (u < 0.21) {
    const inset = i % 5 === 0;
    const b = r() * TAU;
    const tube = inset ? 0.009 : 0.036;
    const radius = (inset ? 0.405 : 0.47) + tube * Math.sin(b);
    return place(radius * c, radius * s, tube * Math.cos(b), 0.42 + c * 0.26, inset ? accent : plain);
  }
  if (u < 0.43) {
    const petal = i % 8 * TAU / 8;
    const x = 0.211 + 0.18 * c;
    const y = (i % 3 ? 0.094 : 0.053) * s;
    const ox = Math.cos(petal), oy = Math.sin(petal);
    return place(ox * x - oy * y, oy * x + ox * y, 0.051 * s, 0.53, i % 3 ? accent : plain);
  }
  if (u < 0.454) {
    const radius = 0.053 * Math.sqrt(r());
    return place(radius * c, radius * s, 0.04, 0.7, accent);
  }
  if (u < 0.69) {
    const x = 0.47 + r() * 1.26;
    const radius = 0.058 + 0.01 * Math.cos(7 * a);
    return place(x, radius * c, radius * s, 0.16 + 0.52 * c * c, plain);
  }
  if (u < 0.818) {
    // Turned collars around the stem, wider at the bow.
    const [centre, width, radius] = collars[i % collars.length];
    const t = 2 * r() - 1;
    const d = 0.052 + radius * Math.sqrt(1 - t * t);
    return place(centre + width * t, d * c, d * s, 0.6, i % collars.length === 1 ? plain : accent);
  }
  const tooth = i % 3;
  const edge = r() < 0.58;
  const x = 1.24 + tooth * 0.146 + (edge && i % 2 ? Math.round(r()) : r()) * 0.102;
  const length = tooth === 1 ? 0.18 : 0.285;
  const y = 0.038 + length * (edge && i % 2 === 0 ? 1 : r());
  return place(x, y, (r() - 0.5) * 0.067, edge ? 0.68 : 0.17, plain);
};
const collars = [[0.528, 0.028, 0.071], [0.615, 0.064, 0.075], [0.708, 0.026, 0.054],
  [1.137, 0.025, 0.039], [1.716, 0.02, 0.024]];

// Sample an arch by distance. The same profile draws the jamb, the door and its inset panels.
function arch(t: number, inset: number, bottom: number) {
  const radius = 0.5 - inset;
  const height = 0.26 - bottom;
  const d = t * (2 * height + Math.PI * radius);
  if (d < height) return [inset, bottom + d];
  const angle = (d - height) / radius;
  if (angle < Math.PI) return [0.5 - radius * Math.cos(angle), 0.26 + radius * Math.sin(angle)];
  return [1 - inset, 0.26 - (d - height - Math.PI * radius)];
}

const doorway: Shape = (put, i, u, r) => {
  if (u < 0.21) {
    const inset = [0, -0.025, -0.078][i % 3];
    const [x, y] = arch(r(), inset, -0.6);
    return put([x - 0.69, y, r() * 0.04], 0.74, inset === -0.025 ? accent : plain);
  }
  if (u < 0.53) {
    // The moving leaf projects towards us. Its depth also marks which points swing on the hinge.
    const panel = (x: number, y: number, depth: number, shade: number, tone = 0) =>
      put([0.31 + 0.28 * x - 0.96 * depth, y, 0.13 + 0.96 * x + 0.28 * depth], shade, tone);
    if (u < 0.51) {
      if (u < 0.355) {
        const inset = i % 3 ? 0 : 0.092;
        const [x, y] = arch(r(), inset, inset ? -0.075 : -0.6);
        return panel(x, y, inset ? 0 : i % 2 * 0.035, 0.76);
      }
      if (u < 0.421) {
        const line = i % 5;
        if (line < 2) return panel(line ? 0.908 : 0.092, -0.18 - 0.33 * r(), 0, 0.5);
        return panel(0.092 + 0.816 * r(), [-0.075, -0.18, -0.51][line - 2], 0, 0.6);
      }
      if (u < 0.44) return panel(r(), -0.6, 0, 0.8);
      const x = r();
      return panel(x, -0.6 + r() * (0.86 + Math.sqrt(x * (1 - x))), 0, 0.06);
    }
    const a = TAU * r(), d = 0.032 * Math.sqrt(r());
    return panel(0.855 + d * Math.cos(a), -0.127 + d * Math.sin(a), -0.04, 0.92, accent);
  }
  if (u < 0.627) {
    const a = r() * TAU;
    const d = 0.168 * (i % 4 ? Math.sqrt(r()) : 1);
    return put([-0.235 + d * Math.cos(a), 0.32 + d * Math.sin(a), -0.33], 0.64, accent);
  }
  if (u < 0.827) {
    // Successive ridges deepen towards the threshold.
    const t = r();
    const k = i % 5;
    const height = 0.078 * Math.sin(t * 6.8 + 1.4 * k) + 0.032 * Math.sin(t * 12 - k);
    const line = r() < 0.55;
    const y = 0.006 - 0.112 * k + height - (line ? 0 : r() * 0.13);
    return put([t - 0.69, Math.max(y, -0.6), -0.2 + k * 0.045], line ? 0.56 : 0.08, k === 1 ? accent : plain);
  }
  if (u < 0.87) return put([r() - 0.69, -0.6 + r() * 0.012, 0.04], 0.58);
  // A fine copper path through the hills, dispersing into individual dots at the near end.
  const t = Math.sqrt(r());
  const spread = t ** 8;
  const x = -0.23 + 0.15 * t * Math.sin(12 * t) - 0.55 * spread;
  const y = -0.15 - 0.76 * t;
  return put([x + (r() - 0.5) * (0.2 * t * t + spread * 0.24), y + (r() - 0.5) * spread * 0.18, 0.078], 0.65 - spread * 0.54, accent);
};

export const accountShapes = { key, doorway, portrait, ...recoveryShapes };
export const accountFigures: Record<string, number> = {
  key: 1, doorway: 2, sealedMail: 3, openMail: 4, openLock: 5, closedLock: 6, portrait: 7,
};

export const accountMotion = /* glsl */ `
uniform vec2 uAccount, uPreviousAccount;
vec3 accountPoint(vec3 p, vec3 grain, vec2 pose) {
  float focus = pose.y;
  if (pose.x == 1.) {
    // Turn the key about its long axis. The angle depends only on field focus.
    vec2 axis = vec2(0.6, -0.8);
    float offset = dot(p.xy - vec2(0.5, 0.39), axis);
    float a = 0.21 * sin(uTime * 0.83) + focus * 0.63;
    p.xy += axis * (offset * (cos(a) - 1.) - p.z * sin(a));
    p.z = offset * sin(a) + p.z * cos(a);
    p.y += 0.031 * sin(uTime + p.x * 0.6);
  } else if (pose.x == 3. || pose.x == 4.) {
    float a = 0.06 + 0.038 * sin(uTime * 0.68) - 0.11 * focus;
    if (pose.x == 4. && p.z < -0.08 && p.z > -0.2) {
      p.y += 0.036 * (1. + sin(uTime * 1.04)) * smoothstep(0.09, 0.4, p.y);
    }
    p.xy = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy;
    p.y += 0.035 * sin(uTime + p.x * 0.3) + 0.072 * focus;
  } else if (pose.x == 7.) {
    float drift = 0.018 * sin(uTime * 0.6 + p.y * 4.);
    p.x += (drift + 0.065 * focus) * smoothstep(-0.42, 0.55, p.x);
    if (p.z == -0.22) p.xy += (p.xy - vec2(0.039, 0.356)) * (0.17 * focus + 0.057 * sin(uTime));
  } else if (pose.x >= 5.) {
    if (pose.x == 5.) {
      p.y += (0.027 * sin(uTime * 1.18) - 0.104 * focus) * smoothstep(0.12, 0.35, p.y);
    }
    p.y += 0.022 * sin(uTime * 0.9);
  } else if (p.z > 0.1) {
    float a = 0.046 * sin(uTime * 0.72) + focus * 0.19;
    vec2 hinge = vec2(0.31, 0.13);
    p.xz = hinge + mat2(cos(a), -sin(a), sin(a), cos(a)) * (p.xz - hinge);
  } else if (p.z < -0.3) {
    p.y += 0.036 * sin(uTime * 0.55) + focus * 0.055;
  } else if (p.z > 0.07) {
    p.xy += 0.064 * smoothstep(0.53, 0.97, -p.y) * sin(uTime * (grain.xy + 0.5) + grain.yz * 7.);
  }
  return p;
}
`;
