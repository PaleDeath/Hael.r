/** Shared by the two point shaders. A dot keeps its own timing through every
 * change of shape. There is no per-frame random sampling or CPU position buffer. */
export const particleMotion = /* glsl */ `
vec3 particleSeed(float index) {
  vec3 p = fract(index * vec3(0.1031, 0.11369, 0.13787));
  p += dot(p, p.yzx + 19.19);
  return fract((p.xxy + p.yzz) * p.zyx);
}

// Offsets from an anchor, so even a slow frame cannot leave a dot stranded.
// Most move a fraction of the distance between dots. A few wander much further.
vec3 particlePath(vec3 seed, float time) {
  vec3 phase = fract(seed * vec3(11.7, 17.3, 13.1)) * 6.283185 + time * (0.5 + seed.yzx);
  return sin(phase) * 0.78 + cos(phase.zxy * 1.53 + seed.yzx * 4.0) * 0.22;
}

float freedom(float weight) {
  return smoothstep(0.83, 1.0, weight);
}

vec3 wander(vec3 path, float weight) {
  return path * (0.0018 + weight * weight * 0.006 + freedom(weight) * 0.035);
}
`;
