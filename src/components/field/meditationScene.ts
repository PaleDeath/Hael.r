import { KIND, onSphere, type Shape } from '../home/shapes';

const TAU = 2 * Math.PI;

/** Three overlapping whorls. The rims and ribs hold the shape as it opens. */
export const bloom: Shape = (put, _i, u, r) => {
  if (u < 0.07) {
    const [x, y, z] = onSphere(r);
    const radius = 0.112 * Math.sqrt(r());
    return put([radius * x, radius * y, 0.23 + radius * z], 0.95, KIND.accent);
  }
  if (u < 0.135) {
    const a = r() * TAU;
    const d = r() < 0.6 ? 1.055 + r() * 0.009 : 0.78 + 0.42 * r();
    return put([d * Math.cos(a), d * Math.sin(a), (r() - 0.5) * 0.22], r() * 0.55, KIND.accent);
  }
  const ring = u < 0.5 ? 0 : u < 0.8 ? 1 : 2;
  const count = [12, 12, 8][ring];
  const angle = (Math.floor(r() * count) + ring * 0.5) * TAU / count;
  const edge = r() < 0.33;
  const t = Math.sqrt(r());
  const side = edge ? (r() < 0.5 ? -1 : 1) : r() * 2 - 1;
  const radius = 0.085 + t * [0.905, 0.705, 0.42][ring];
  const arc = Math.sin(t * Math.PI);
  const theta = angle + side * Math.pow(arc, 0.68) * (ring === 2 ? 0.5 : 0.34)
    + (ring === 1 ? -1 : 1) * (t - 0.6) * 0.4;
  const z = (ring - 1) * 0.125 + arc * (0.22 - side * side * 0.17);
  const shade = edge ? 0.92 : 0.05 + 0.48 * (1 - t) + 0.17 * side * side;
  put([Math.cos(theta) * radius, Math.sin(theta) * radius, z], shade, ring === 2 ? KIND.accent : KIND.plain);
};

/** The frame is fixed. Copper grains start in the upper bulb or in the narrow stream. */
export const hourglass: Shape = (put, _i, u, r) => {
  const angle = r() * TAU;
  const side = r() < 0.5 ? -1 : 1;
  const x = Math.cos(angle), z = Math.sin(angle);
  if (u < 0.17) {
    const d = 0.55 + r() * 0.085;
    return put([x * d, side * (0.87 + r() * 0.055), z * d], 0.25 + r() * 0.68);
  }
  if (u < 0.24) {
    const a = Math.floor(r() * 3) * TAU / 3 + Math.PI / 2;
    return put([0.606 * Math.cos(a) + x * 0.013, side * r() * 0.88, 0.606 * Math.sin(a) + z * 0.013], 0.6);
  }
  if (u < 0.66) {
    const h = r();
    const d = 0.024 + 0.51 * Math.sin(h * Math.PI * 0.67) ** 1.3;
    return put([d * x, side * h * 0.87, d * z], 0.08 + 0.82 * Math.abs(x) ** 7);
  }
  if (u < 0.68) return put([x * 0.009, -r() * 0.8, z * 0.009], 0.95, KIND.accent);
  const h = Math.cbrt(r());
  const d = h * Math.sqrt(r()) * 0.475;
  put([x * d, 0.72 * h, z * d], 0.39 + r() * 0.58, KIND.accent);
};

// Kept separate from the weather material codes. The moon is also used outside meditation.
export const movements: Record<string, number> = {
  ripples: 1, seated: 2, moon: 3, lotus: 4, flame: 5, roots: 6, heart: 7, waves: 8, hourglass: 9,
};

export const meditationMotion = /* glsl */ `
uniform float uPractice, uProgress;

vec3 practicePoint(vec3 p, vec3 grain, float accent) {
  float d = length(p.xy);
  if (uPractice == 1.) {
    // Petal tips trail behind the centre. Delay varies within each petal.
    float b = uBreath * (1.0 - 0.12 * grain.x);
    float a = 0.16 * sin(0.29 * uTime + p.z * 3.) + b * (p.z - 0.18) * 1.25;
    p.xy = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xy;
    p.xy *= 0.96 + 0.04 * sin(uTime * 0.65 - d * 3. + grain.z * 0.36) + b * (0.17 - p.z * 0.26);
    p.z += 0.13 * b * sin(d * 3.);
  } else if (uPractice == 2.) {
    if (accent > 0.5) p.y += 0.61 * sin(uTime * 0.59);
  } else if (uPractice == 3.) {
    if (accent > 0.5) p.y += 0.04 * sin(uTime * 0.7 + p.x * 5.);
  } else if (uPractice == 4.) {
    float b = uBreath + 0.18 * sin(uTime * 0.53);
    p.xz *= 1. + b * 0.13;
    p.y -= b * length(p.xz) * 0.14;
  } else if (uPractice == 5.) {
    if (accent > 0.5) p.x += pow(max(0., p.y + 0.1), 2.) * (sin(2.4 * uTime) * 0.07 + 0.04 * sin(4.1 * uTime + p.y * 4.));
  } else if (uPractice == 6.) {
    p.x += smoothstep(-0.18, 1., p.y) * 0.048 * sin(uTime * 0.71 + p.y + p.x);
  } else if (uPractice == 7.) {
    p *= 1. + (0.1 + 0.24 * accent) * uBreath;
  } else if (uPractice == 8.) {
    if (accent < 0.5) p.y += 0.035 * sin(4.2 * p.x - 1.3 * uTime + p.z * 10.);
  } else if (uPractice == 9. && accent > 0.5) {
    // Transfer each grain once. The pile grows from the base, never from skipping time twice.
    if (p.y < 0.) {
      p.y = -fract(grain.z + 1.4 * uTime) * (0.8 - 0.56 * uProgress);
      if (uProgress >= 0.9999) p.y = -0.32 - 0.49 * grain.x;
    } else if (grain.y < uProgress) {
      p.y = -0.83 + uProgress * (0.58 - 0.58 * length(p.xz)) * grain.z;
    } else {
      p *= pow(max(0., 1. - uProgress), 0.33333);
    }
  }
  return p;
}
`;
