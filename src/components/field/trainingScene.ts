import { KIND, type Shape } from '../home/shapes';

/** Twenty-seven visible plates. Each has a fine rim, a side wall and a stippled face. */
export const puzzle: Shape = (put, i, u, r) => {
  const face = i % 3;
  const cell = Math.floor(i / 3) % 9;
  const col = cell % 3 - 1;
  const row = Math.floor(cell / 3) - 1;
  const copper = [1, 6, 13, 17, 20, 21].includes(face * 9 + cell);
  const rim = u < 0.33;
  const wall = !rim && u < 0.46;
  const half = 0.181;
  let a = (2 * r() - 1) * half;
  let b = (2 * r() - 1) * half;
  if (rim || wall) {
    if (r() < 0.5) a = Math.sign(a) * half;
    else b = Math.sign(b) * half;
  }
  const x = 0.435 * col + a;
  const y = 0.435 * row + b;
  const z = 0.435 + half - (wall ? r() * 0.052 : r() * 0.005);
  const shade = rim ? 0.92 : wall ? 0.5 : (copper ? 0.58 : [0.26, 0.46, 0.06][face]) + r() * 0.18;
  put(face === 0 ? [x, y, z] : face === 1 ? [z, y, x] : [x, z, y], shade, copper ? KIND.accent : KIND.plain);
};

export const trainingFigures: Record<string, number> = {
  puzzle: 1, tiles: 2, eye: 3, comet: 4, abacus: 5, letters: 6,
};

export const trainingMotion = /* glsl */ `
uniform float uTraining;
vec3 trainingPoint(vec3 p, vec3 grain, float accent) {
  if (uTraining == 1.) {
    // Separate the three layers just before one turns, then nest them again.
    float row = floor(p.y / 0.435 + 0.5);
    float beat = uTime * 0.32;
    float which = mod(floor(beat), 3.) - 1.;
    float t = fract(beat);
    float turn = smoothstep(0.05, 0.48, t) - smoothstep(0.55, 1., t);
    float activeLayer = 1. - step(0.5, abs(row - which));
    float a = turn * activeLayer * (which == 0. ? -0.42 : 0.38);
    p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
    p.y += row * turn * 0.068;
    p += p * (0.018 * sin(uTime * 1.2 + grain.x * 0.5));
  } else if (uTraining == 2.) {
    vec2 tile = floor(p.xy / 0.46);
    p.z += (0.045 + accent * 0.12) * sin(1.8 * uTime - dot(tile, vec2(1.4, 0.83)));
  } else if (uTraining == 3. && p.z > 0.06) {
    // The pupil and iris glance together.
    p.xy += vec2(0.17 * sin(1.2 * uTime), 0.054 * cos(1.8 * uTime)) + uFollow.xy * 0.065;
  } else if (uTraining == 4. && accent < 0.5) {
    float slip = sin(2.9 * uTime + p.x * 4. + grain.x * 3.);
    p.xy += vec2(0.09, 0.052) * slip;
  } else if (uTraining == 5. && accent > 0.5) {
    p.x += 0.27 * sin(uTime * 1.1);
  } else if (uTraining == 6.) {
    p.y += 0.045 * sin(uTime * 1.2 + p.x * 3. + grain.y * 0.2);
  }
  return p;
}
`;
