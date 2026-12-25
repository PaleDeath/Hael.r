import { SUN_X } from './shapes';

export const TRAIL = 8;
export const PULSES = 3;

export const vertexShader = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2DArray;

uniform sampler2DArray uShapes;
uniform int uWidth;
uniform int uLast;
uniform float uStage;
uniform float uTime;
uniform float uSize;
uniform float uBase;       // settled tone: 0 paper, 1 night
uniform vec3 uBloom;       // the other tone spreading: screen xy, radius (half-heights)
uniform float uAspect;
uniform float uUnrest;
uniform float uBreath;
uniform float uBreathLag;  // the same breath, arriving late
uniform float uMood;
uniform float uFocus;      // distance at which uSize is exact
uniform vec4 uSeed;        // full stop: world xyz, radius
uniform vec4 uTrail[${TRAIL}];  // the pointer's wake: xy, velocity
uniform vec3 uPulse[${PULSES}]; // presses: xy, age
#ifndef SOLID
uniform sampler2D uDepth;  // how far the nearest surface is
uniform vec2 uNearFar;
#endif
uniform vec3 uInk;
uniform vec3 uChalk;
uniform vec3 uCopper;
uniform vec3 uEmber;

attribute float aCavity;

varying vec3 vColor;
varying float vAlpha;
varying float vNight;
varying float vSize;
varying float vGlow;

const vec3 LIGHT = vec3(-0.42, 0.68, 0.6);

float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

vec3 drift(vec3 p, float t) {
  return vec3(
    sin(p.y * 2.3 + t) + cos(p.z * 1.9 - t * 0.7),
    sin(p.z * 2.1 + t * 0.9) + cos(p.x * 2.5 + t * 0.6),
    sin(p.x * 1.8 - t * 0.8) + cos(p.y * 2.2 + t)
  ) * 0.5;
}

// Swell that turns to chop as the mood drops.
float sea(vec2 p, float storm) {
  float t = uTime * mix(0.35, 1.0, storm);
  float h = sin(p.x * 1.1 + t) * 0.05 + sin(p.y * 1.7 - t * 0.8 + p.x * 0.4) * 0.05;
  float c = sin(p.x * 2.7 - t * 1.3 + sin(p.y * 2.0 + t)) * 0.5 + sin(p.y * 4.1 + t * 1.1 + p.x * 1.6) * 0.3
          + sin(p.x * 7.3 + p.y * 3.1 - t * 2.1) * 0.13;
  return h + c * storm * 0.42;
}

struct Dot { vec3 at; float dark; float accent; float alpha; float solid; };

Dot place(int s, float id) {
  vec4 d = texelFetch(uShapes, ivec3(gl_VertexID % uWidth, gl_VertexID / uWidth, s), 0);
  int kind = int(floor(d.w));
  float shade = fract(d.w);
  Dot o = Dot(vec3(0.0), shade, 0.0, 1.0, 1.0);

  if (s == 0 || s == uLast) {
    o.at = uSeed.xyz + d.xyz * uSeed.w * 0.86;
    o.accent = 1.0;
    // A full stop needs far fewer dots than a brain.
    o.alpha = step(id, 0.12);
    o.solid = 0.0;
    return o;
  }

  vec3 p = d.xyz;
  bool cortex = s <= 2 || kind == 3;

  if (cortex) {
    vec3 n = normalize(mat3(modelMatrix) * position);
    float lit = max(0.0, dot(n, LIGHT));
    float rim = pow(1.0 - max(0.0, n.z), 3.0);
    o.dark = clamp(0.6 - lit * 0.74 + aCavity * aCavity * 0.95 + rim * 0.35, 0.0, 1.0);
    o.alpha = smoothstep(-0.12, 0.22, n.z);
    // Coming apart: loose patches lift off along their own normals.
    float loose = smoothstep(0.1, 1.0, drift(p * 2.4, uTime * 0.25).x + id * 0.2);
    p += position * uUnrest * loose * (0.1 + id * id * 0.6);
    if (kind == 3) { o.alpha *= 0.48; o.dark *= 0.7; o.solid = 0.0; }
  }
  if (kind == 1) {
    o.accent = 1.0;
    if (s == 4) {
      // An alarm that throbs and won't settle.
      vec3 c = vec3(sign(p.x) * 0.27, -0.26, 0.4);
      p = c + (p - c) * (1.0 + 0.1 * pow(0.5 + 0.5 * sin(uTime * 2.6), 2.0));
    }
  }
  if (kind == 2) {
    float fall = fract(p.y - uTime * (0.1 + id * 0.16));
    p.y = mix(-0.2, 0.2, fall);
    p.xz *= 1.0 + (1.0 - fall) * 0.35;
    p.xz += drift(p * 3.0 + id, uTime * 0.6).xz * 0.05;
    o.accent = 1.0;
    o.alpha = smoothstep(0.0, 0.15, fall) * smoothstep(1.0, 0.85, fall);
    o.solid = 0.0;
  }
  // The fibres fade before they reach the edge of the screen.
  if (s == 5) o.alpha *= smoothstep(1.32, 0.8, abs(p.y));
  if (kind == 4) {
    float storm = pow(1.0 - uMood, 1.4);
    float h = sea(p.xz, storm);
    float dx = sea(p.xz + vec2(0.05, 0.0), storm) - h;
    float dz = sea(p.xz + vec2(0.0, 0.05), storm) - h;
    p.y += h;
    o.dark = clamp(0.5 + dx * 9.0 - dz * 6.0, 0.05, 1.0);
    o.alpha = smoothstep(3.7, 2.6, abs(p.x)) * smoothstep(-2.6, -1.4, p.z);
    // The low sun lays a path on calm water.
    float path = smoothstep(0.55, 0.0, abs(p.x - ${SUN_X} + sin(p.z * 9.0 + uTime) * 0.06)) * smoothstep(0.35, 0.95, uMood);
    o.accent = path * step(0.45, id);
  }
  if (kind == 5) {
    p.y += mix(-0.75, 0.42, smoothstep(0.1, 1.0, uMood));
    o.accent = 1.0;
    o.alpha = smoothstep(0.12, 0.5, uMood) * smoothstep(-0.05, 0.05, p.y);
  }
  if (kind == 6) {
    float r = length(p.xz);
    float w = sin(r * 7.0 - uTime * 1.5);
    p.y += w * 0.07 * smoothstep(0.0, 0.4, r);
    o.dark = 0.45 + w * 0.4;
  }
  if (s == 6) {
    float far = length(d.xyz);
    vec3 n = d.xyz / far;
    float air = max(0.0, far - 1.0);
    // One side answers first and the rest follows. Neighbours stay together, so it swells like something soft.
    float b = mix(uBreath, uBreathLag, clamp(0.5 + drift(n * 1.3, uTime * 0.2).x * 0.5, 0.0, 1.0));
    float spin = air > 0.02 ? uTime * 0.09 + air * 2.0 : 0.0;
    n.xz = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * n.xz;
    p = n * (mix(0.64, 1.06, b) + drift(n * 1.5, uTime * 0.4).x * 0.04 + air * mix(1.3, 0.16, b));
    // Loose air stays around the ball, never across its face.
    float beside = smoothstep(0.95, 1.15, length(p.xy) / mix(0.64, 1.06, b));
    o.alpha = air > 0.02 ? 0.75 * exp(-air * 1.6) * beside : smoothstep(-0.05, 0.4, n.z);
    if (air < 0.02) o.dark = mix(0.5, o.dark, 0.7);
    o.accent = smoothstep(0.25, 0.95, b) * smoothstep(0.45, 0.55, id);
    o.solid = 0.0;
  }

  o.at = (modelMatrix * vec4(p, 1.0)).xyz;
  return o;
}

void main() {
  float id = hash(float(gl_VertexID % 7919) + 0.37);
  float id2 = hash(float(gl_VertexID % 6101) * 1.7 + 4.1);

  int from = clamp(int(floor(uStage)), 0, uLast);
  int to = min(from + 1, uLast);
  float t = uStage - float(from);
  Dot a = place(from, id);
  Dot b = place(to, id);
  // The change sweeps across, so one side has arrived while the other is still leaving.
  float turn = float(from) * 2.1 + 0.6;
  float lead = clamp(dot((a.at.xy + b.at.xy) * 0.5, vec2(cos(turn), sin(turn))) * 0.26 + 0.5, 0.0, 1.0);
  float m = smoothstep(0.0, 1.0, clamp(t * 1.9 - (lead * 0.88 + id2 * 0.12) * 0.9, 0.0, 1.0));
  vec3 at = mix(a.at, b.at, m);
  float flight = sin(m * 3.14159);
  // Neighbours share the same current, so a change flows.
  if (!(from == 1 && to == 2)) at += drift(at * 1.1 + id * 0.1, uTime * 0.3) * flight * 0.24;
  if (from == 0) {
    // The opening: the full stop bursts, and winds itself into a mind.
    vec2 arm = b.at.xy - uSeed.xy;
    at.xy += (arm * 0.5 + vec2(-arm.y, arm.x) * 1.1) * flight * (0.35 + id * 0.75);
    at.z += flight * (id2 - 0.4) * 2.4;
  }

  // The pointer drags the dots along with it, like a hand through water.
  vec2 pull = vec2(0.0);
  float touched = 0.0;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 away = at.xy - uTrail[i].xy;
    float f = exp(-dot(away, away) * 9.0);
    pull += (uTrail[i].zw + away * length(uTrail[i].zw) * 1.6) * f;
    touched += f;
  }
  pull /= max(1.0, touched);
  at.xy += pull * (0.6 + id * 0.6);
  at.z += length(pull) * (id2 - 0.2) * 0.8;

  for (int i = 0; i < ${PULSES}; i++) {
    float age = uPulse[i].z;
    vec2 hit = at.xy - uPulse[i].xy;
    float r = length(hit);
    float shock = exp(-pow((r - age * 1.9) * 2.8, 2.0)) * exp(-age * 1.6) * smoothstep(0.0, 0.22, age);
    at.xy += hit / (r + 0.15) * shock * (0.25 + id * 0.45);
    at.z += shock * id * 0.8;
  }

  float dark = mix(a.dark, b.dark, m);
  float accent = mix(a.accent, b.accent, m);
  float alpha = mix(a.alpha, b.alpha, m);

  // Ink on paper: shadow is made of bigger dots. At night the dots are the light, so it flips.
  vec4 view = viewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * view;
  float reach = distance(gl_Position.xy / gl_Position.w * vec2(uAspect, 1.0), uBloom.xy);
  vNight = mix(uBase, 1.0 - uBase, 1.0 - smoothstep(uBloom.z - 0.01, uBloom.z + 0.01, reach));
  float weight = mix(dark, 1.0 - dark * 0.8, vNight);
  float size = uSize * (0.34 + weight * 0.95) * (1.0 - flight * 0.12) * uFocus / -view.z;

  vColor = mix(mix(uInk, uChalk, vNight), mix(uCopper, uEmber, vNight), accent * (0.75 + 0.25 * id));
  // The full stop is a solid colour: piled-up light would turn it white.
  vGlow = vNight * (0.75 - accent * 0.7) * (from == 0 ? m : to == uLast ? 1.0 - m : 1.0);
  vAlpha = alpha * mix(0.5 + weight * 0.5, 0.18 + weight * 0.72, vNight);

#ifdef SOLID
  // Drawn first, unseen: fat dots that record how far the nearest surface is.
  float solid = alpha * mix(a.solid, b.solid, m) * (1.0 - flight);
  gl_PointSize = uSize * 2.6 * uFocus / -view.z; // this pass is half size
  // A dot that is leaving sinks back until it hides nothing: dropping it at once would make those behind blink.
  view.z -= (1.0 - smoothstep(0.25, 0.95, solid)) * 0.8;
  gl_Position = solid < 0.25 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * view;
#else
  // Whatever is behind that surface fades out by depth, so nothing blinks as shapes turn.
  vec2 uv = gl_Position.xy / gl_Position.w * 0.5 + 0.5;
  vec2 texel = 1.5 / vec2(textureSize(uDepth, 0));
  float hidden = 0.0;
  for (int i = 0; i < 8; i++) {
    // Two rings, so one dot passing in front dims it by degrees.
    float turn = float(i) * 0.7854;
    float z = texture2D(uDepth, uv + texel * vec2(cos(turn), sin(turn)) * (i % 2 == 0 ? 1.0 : 2.6)).r;
    float surface = uNearFar.x * uNearFar.y / (uNearFar.y - z * (uNearFar.y - uNearFar.x));
    hidden += smoothstep(0.08, 0.28, -view.z - surface);
  }
  vAlpha *= 1.0 - hidden * 0.125;
  // Dots thinner than a pixel fade instead of flickering.
  vSize = max(size, 1.3);
  vAlpha *= min(1.0, (size * size) / 1.69);
  gl_PointSize = vSize + 2.6;
#endif
}
`;

export const fragmentShader = /* glsl */ `
precision highp float;
varying vec3 vColor;
varying float vAlpha;
varying float vSize;
varying float vGlow;

void main() {
#ifdef SOLID
  if (length(gl_PointCoord - 0.5) > 0.5) discard;
  gl_FragColor = vec4(0.0);
#else
  // The edge is always about two pixels wide, so a dot glides between pixels.
  float d = length(gl_PointCoord - 0.5) * (vSize + 2.6);
  float a = (1.0 - smoothstep(vSize * 0.5 - 1.05, vSize * 0.5 + 1.05, d)) * vAlpha;
  if (a < 0.004) discard;
  // Premultiplied: lowering alpha while keeping colour slides from ink (covers) to light (adds).
  gl_FragColor = vec4(vColor * a, a * (1.0 - vGlow));
#endif
}
`;

/** The page behind the dots: one tone, with the other spreading out over it. */
export const groundVertex = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;
export const groundFragment = /* glsl */ `
precision highp float;
uniform float uBase;
uniform vec3 uBloom;
uniform float uAspect;
uniform float uPixel;
uniform vec3 uPaper;
uniform vec3 uNight;
varying vec2 vAt;
void main() {
  float reach = distance(vAt * vec2(uAspect, 1.0), uBloom.xy);
  float bloom = 1.0 - smoothstep(uBloom.z - uPixel, uBloom.z + uPixel, reach);
  gl_FragColor = vec4(mix(uPaper, uNight, mix(uBase, 1.0 - uBase, bloom)), 1.0);
}
`;
