import { SUN_X } from './shapes';
import { particleMotion } from '../field/particleMotion';

export const TRAIL = 8;
const HALF_TRAIL = TRAIL / 2;
export const PULSES = 3;

export const vertexShader = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2DArray;

uniform sampler2DArray uShapes;
uniform int uWidth;
uniform int uLast;
uniform float uStage;
uniform bool uStill;
uniform mat4 uDestination;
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
uniform bool uMoving;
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

${particleMotion}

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

Dot place(int s, vec3 seed, vec3 path, mat4 pose) {
  float id = seed.x;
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
  // A few of the opening points trace two inclined paths. Keeping them in the
  // camera plane lets the brain turn independently, with the back arcs occluded.
  if (s == 1 && gl_VertexID < 1740) {
    int i = gl_VertexID;
    bool marker = i < 4;
    bool outer = i < 2 || (i >= 4 && i < 704);
    bool dust = i >= 1120;
    float angle = outer ? float(i - 4) / 700.0 : float(i - 704) / 416.0;
    // A fine dotted line with some faster grains passing through it.
    float loose = freedom(seed.z);
    angle = angle * 6.283185 + uTime * (outer ? 0.065 : -0.045) * (1.0 + loose * id * 1.8);
    if (marker) angle = float(i % 2) * 3.14159 + uTime * (outer ? 0.14 : -0.1) + (outer ? 0.55 : 2.4);
    float tilt = outer ? 0.42 : -0.55;
    vec2 q = vec2(cos(angle) * (outer ? 1.205 : 1.11), sin(angle) * (outer ? 0.42 : 0.73));
    if (dust) {
      q = vec2(cos(angle) * 1.02, sin(angle) * 0.87) * (0.9 + id * 0.29);
      q += path.xy * (0.032 + seed.y * 0.085);
    } else if (!marker) q += path.xy * loose * 0.035;
    q = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * q;
    o.at = pose[3].xyz + length(pose[0].xyz) * vec3(q, sin(angle) * 1.12);
    o.solid = 0.0;
    o.accent = marker || outer || (dust && id > 0.55) ? 1.0 : 0.0;
    o.dark = marker ? 1.0 : dust ? id * 0.82 : 0.32 + 0.4 * loose;
    o.alpha = marker ? 1.0 : dust ? 0.33 : outer ? 0.81 : 0.54;
    return o;
  }
  bool cortex = s <= 2 || kind == 3;
  vec3 offset = wander(path, seed.z);

  if (cortex) {
    vec3 n = normalize(mat3(pose) * position);
    float lit = max(0.0, dot(n, LIGHT));
    float rim = pow(1.0 - max(0.0, n.z), 3.0);
    o.dark = clamp(0.6 - lit * 0.74 + aCavity * aCavity * 0.95 + rim * 0.35, 0.0, 1.0);
    o.alpha = smoothstep(-0.12, 0.22, n.z);
    if (s == 1) {
      float band = sin(4.0 * (p.y - p.z * 0.65) + uTime * 0.22 + p.x * 1.3);
      o.accent = smoothstep(0.66, 0.96, band) * smoothstep(0.2, 0.55, aCavity + id * 0.22);
    }
    // Occasionally lift away from the fold, drift across it and settle back.
    // Lifted dots shouldn't punch holes in the surface behind them.
    float lift = freedom(seed.z) * smoothstep(-0.25, 0.95, path.z);
    p += position * (0.13 * lift);
    o.solid *= 1.0 - smoothstep(0.06, 0.4, lift);
    o.alpha *= 1.0 - 0.3 * lift;
    if (uUnrest > 0.0) {
      float loose = smoothstep(0.1, 1.0, drift(p * 2.4, uTime * 0.25).x + id * 0.2);
      p += position * uUnrest * loose * (0.1 + id * id * 0.6);
    }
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
    offset *= vec3(1.5, 0.55, 0.65);
    float storm = pow(1.0 - uMood, 1.4);
    float h = sea(p.xz, storm);
    float dx = sea(p.xz + vec2(0.05, 0.0), storm) - h;
    float dz = sea(p.xz + vec2(0.0, 0.05), storm) - h;
    p.y += h;
    o.dark = clamp(0.5 + dx * 9.0 - dz * 6.0, 0.05, 1.0);
    o.alpha = smoothstep(3.7, 2.6, abs(p.x)) * smoothstep(-2.6, -1.4, p.z);
    // The low sun lays a path on calm water.
    float reflection = smoothstep(0.55, 0.0, abs(p.x - ${SUN_X} + sin(p.z * 9.0 + uTime) * 0.06)) * smoothstep(0.35, 0.95, uMood);
    o.accent = reflection * step(0.45, id);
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
    float spin = air > 0.02 ? uTime * (0.045 + seed.y * 0.09) + air * 2.0 : 0.0;
    n.xz = mat2(cos(spin), -sin(spin), sin(spin), cos(spin)) * n.xz;
    p = n * (mix(0.64, 1.06, b) + drift(n * 1.5, uTime * 0.4).x * 0.04 + air * mix(1.3, 0.16, b));
    // Loose air stays around the ball, never across its face.
    float beside = smoothstep(0.95, 1.15, length(p.xy) / mix(0.64, 1.06, b));
    o.alpha = air > 0.02 ? 0.75 * exp(-air * 1.6) * beside : smoothstep(-0.05, 0.4, n.z);
    if (air < 0.02) o.dark = mix(0.5, o.dark, 0.7);
    o.accent = smoothstep(0.25, 0.95, b) * smoothstep(0.45, 0.55, id);
    o.solid = 0.0;
    offset *= air > 0.02 ? 3.0 : 1.8;
  }

  // Branches and rings pack a whole surface into narrow lines. Vary how much
  // ink each dot carries there, preserving air between the individual marks.
  if (s == 8 || s == 10) o.alpha *= mix(0.035, 1.0, smoothstep(0.58, 0.8, seed.y));
  if (s == 12) o.alpha *= mix(0.08, 1.0, smoothstep(0.32, 0.58, seed.y));

  o.at = (pose * vec4(p + offset, 1.0)).xyz;
  return o;
}

// A small bias from each surface: follow a fold, rise off water, or skim a
// ring. The end of one journey is the start of the next.
vec3 surfaceBend(int scene, vec3 local) {
  vec3 n = local * inversesqrt(0.18 + dot(local, local));
  if (scene <= 2) return vec3(n.z, 0.25 * n.y, -n.x) * 0.30 + n * 0.06;
  if (scene == 5) return vec3(n.x, -n.y, n.z) * 0.30;
  if (scene == 7) return vec3(-n.x * 0.16, 0.48, -n.z * 0.25);
  if (scene == 8) return vec3(n.x * 0.16, 1.0 - n.y * n.y, n.z) * 0.28;
  if (scene == 9) return vec3(-n.y, n.z, n.x) * 0.34;
  if (scene == 10) return vec3(-n.z, n.x * 0.8, n.x) * 0.48;
  return n * 0.16;
}

// A continuous curve between this dot's two actual anchors. Timing and
// curvature are stable for a given dot and pair of scenes, including in reverse.
vec3 travel(vec3 a, vec3 b, vec3 seed, vec3 path, int from, float t, out float m, out float flight) {
  vec3 route = fract(seed.yzx * (7.13 + float(from) * 3.71) + seed.zxy * vec3(17.1, 11.3, 5.9));
  bool closing = from + 1 == uLast;
  // Short hops can finish before the last grains lift off. Across the page,
  // give even the quickest ones more time to cover the distance.
  float crossing = min(1.0, length(uDestination[3].xy - modelMatrix[3].xy) * 0.32);
  float duration = mix(0.38, 0.71, route.y) + crossing * 0.085;
  float depart = (1.0 - duration) * route.x;
  float arrive = depart + duration;
  float farBank = 1.0 - smoothstep(0.22, 2.2, a.x);
  if (from == 7) {
    // Let drops on the far side lift first, ahead of the incoming text.
    depart *= 1.0 - 0.86 * farBank;
  } else if (closing) {
    // The closing dot is in the wordmark, which scrolls up into view.
    depart = 0.05 + 0.27 * route.x;
    arrive = 0.84 + 0.11 * route.y;
  }
  // Linger where the speed peaks, even under a steady wheel or finger.
  if (!closing) t += 0.36 * t * (1.0 - t) * (1.0 - 2.0 * t);
  float u = clamp((t - depart) / (arrive - depart), 0.0, 1.0);
  u += (seed.z - 0.5) * 0.62 * u * (1.0 - u);
  m = u * u * (3.0 - 2.0 * u);
  flight = 4.0 * m * (1.0 - m);
  if (flight == 0.0) return mix(a, b, m);

  float originScale = length(modelMatrix[0].xyz);
  float targetScale = length(uDestination[0].xyz);
  vec3 start = (a - modelMatrix[3].xyz) / originScale;
  vec3 end = (b - uDestination[3].xyz) / targetScale;
  vec3 release = surfaceBend(from, start) * (0.26 + seed.y * 0.78);
  vec3 approach = closing ? vec3(0.0) : surfaceBend(from + 1, end) * (0.26 + seed.z * 0.78);

  // Each dot bends away and turns back by its own amount. Longer crossings
  // leave a little more room for the arc, with a few grains taking wide detours.
  float angle = route.z * 6.283185 + (seed.y - 0.5) * (u - 0.5) * 4.2;
  vec3 direction = vec3(cos(angle), sin(angle), seed.z * 2.0 - 1.0);
  float scale = mix(originScale, targetScale, m);
  float reach = 0.014 + 0.26 * seed.x * seed.x * seed.x + 0.026 * min(length(b - a) / scale, 2.0);
  vec3 offset = mix(release, approach, m) + direction * reach + path * (0.012 + 0.028 * seed.z);
  vec3 at = mix(a, b, m);
  if (from == 7) {
    at.x = mix(a.x, b.x, smoothstep(0.0, 1.0 - 0.18 * farBank, u));
    at.y = mix(a.y, b.y, smoothstep(0.0, 0.81, u));
    offset.y += (uAspect < 0.95 ? 0.18 : 0.76) * farBank * (1.0 - m);
  } else if (closing) {
    at.x = mix(a.x, b.x, smoothstep(0.0, 0.8, u));
    at.y = mix(a.y, b.y, m * (0.18 + 0.82 * m));
    if (uAspect < 0.95) offset.x += 0.18;
    offset *= 1.0 - m * m;
  } else if (from >= 8 && uAspect >= 0.95 && offset.x < 0.0) {
    // Shorten only the detours that would drift into the tools list.
    offset.x *= smoothstep(0.0, 0.42, at.x / scale);
  }
  return at + offset * scale * flight;
}

// Part the surface at the pointer and carry a little of it along the stroke.
vec3 impulse(vec3 at, vec4 wake, float span, vec3 seed) {
  vec2 away = (at.xy - wake.xy * (1.0 - at.z / uFocus)) / span;
  float pressure = exp(-dot(away, away) * 6.6);
  float speed = length(wake.zw);
  vec2 outward = away / (0.065 + length(away));
  vec2 curl = vec2(-wake.w, wake.z) * (seed.x - 0.5);
  vec2 push = outward * speed * 1.05 + wake.zw * 0.88 + curl * 0.72;
  return vec3(push, speed * (seed.x - 0.18)) * (0.66 + seed.z * 0.62) * pressure * span;
}

void main() {
  vec3 seed = particleSeed(float(gl_VertexID) + 0.5);
  vec3 path = particlePath(seed, uTime);
  float id = seed.x;
  float id2 = seed.y;

  int from = clamp(int(floor(uStage)), 0, uLast);
  int to = min(from + 1, uLast);
  float t = uStage - float(from);
  Dot a = place(from, seed, path, modelMatrix);
  Dot b = a;
  vec3 at = a.at;
  float m = 0.0;
  float flight = 0.0;
  float air = 0.0;
  // Only evaluate the destination while moving between figures.
  if (t > 0.0) {
    b = place(to, seed, path, from == 0 || uStill ? modelMatrix : uDestination);
    if (uStill) {
      m = smoothstep(0.0, 1.0, t);
      at = mix(a.at, b.at, m);
    } else if (from > 0) {
      at = travel(a.at, b.at, seed, path, from, t, m, flight);
      air = smoothstep(0.01, 0.48, flight);
    } else {
      // The opening unwinds from the loader's full stop.
      float lead = clamp(dot((a.at.xy + b.at.xy) * 0.5, vec2(cos(0.6), sin(0.6))) * 0.26 + 0.5, 0.0, 1.0);
      m = smoothstep(0.0, 1.0, t * 1.9 - mix(lead, id2, 0.38) * 0.9);
      at = mix(a.at, b.at, m);
      flight = sin(m * 3.14159);
      vec2 arm = b.at.xy - uSeed.xy;
      at.xy += (arm * 0.5 + vec2(-arm.y, arm.x) * 1.1) * flight * (0.35 + id * 0.75);
      at.z += flight * (id2 - 0.4) * 2.4;
    }
  }

  // Keep the reach of gestures proportional to the figure on small screens.
  float span = clamp(mix(length(modelMatrix[0].xyz), length(uDestination[0].xyz), m) / 1.3, 0.42, 1.0);
  // Two samples of the same stroke give a fast hit and a smaller rebound.
  if (uMoving) {
    float lag = id2 * id2 * ${HALF_TRAIL - 1}.0;
    int i = min(int(lag), ${HALF_TRAIL - 2});
    int j = i + ${HALF_TRAIL};
    vec4 hit = mix(uTrail[i], uTrail[i + 1], lag - float(i));
    vec4 echo = mix(uTrail[j], uTrail[j + 1], lag - float(i));
    at += (impulse(at, hit, span, seed) - impulse(at, echo, span, seed) * 0.37) * (1.0 - air * 0.5);
  }

  for (int i = 0; i < ${PULSES}; i++) {
    float age = uPulse[i].z;
    if (age > 2.6) continue;
    vec2 hit = (at.xy - uPulse[i].xy * (1.0 - at.z / uFocus)) / span;
    float r = length(hit);
    float wave = (r - age * (2.12 + id2 * 0.36)) * 4.1;
    float ring = exp(-wave * wave) - 0.34 * exp(-(wave + 1.6) * (wave + 1.6));
    float shock = ring * exp(-age * 2.75) * smoothstep(0.0, 0.065, age) * span;
    at.xy += (hit / (r + 0.075) + path.xy * 0.23) * shock * (0.21 + id * 0.39);
    at.z += shock * id * 0.56;
  }

  float dark = mix(a.dark, b.dark, m);
  float accent = mix(a.accent, b.accent, m);
  float alpha = mix(a.alpha, b.alpha, m);
  // Uncovering the back of a surface doubles its density. Keep a stable,
  // sparse set of sharp dots in flight so the eye can follow them across.
  float grain = fract(dot(seed, vec3(3.13, 27.17, 13.73)));
  float bead = smoothstep(0.896, 0.978, grain);
  float copper = smoothstep(0.983, 0.997, grain);
  alpha = mix(alpha, 0.006 + bead * 0.97, air);
  accent = mix(accent, to == uLast ? max(m, copper) : max(accent * 0.56, copper), air);
  dark = mix(dark, 0.58, air);

  // Ink on paper: shadow is made of bigger dots. At night the dots are the light, so it flips.
  vec4 view = viewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * view;
  float reach = distance(gl_Position.xy / gl_Position.w * vec2(uAspect, 1.0), uBloom.xy);
  vNight = mix(uBase, 1.0 - uBase, 1.0 - smoothstep(uBloom.z - 0.01, uBloom.z + 0.01, reach));
  float weight = mix(dark, 1.0 - dark * 0.8, vNight);
  float size = uSize * (0.34 + weight * 0.95) * (1.0 - flight * 0.12) * uFocus / -view.z;

  float breath = max(0.0, 1.0 - abs(uStage - 6.0));
  size *= (0.68 + 0.58 * id) * (1.0 - 0.27 * breath);
  float airSize = 0.47 + bead * (0.23 + 0.55 * seed.z) + 0.56 * copper;
  size = mix(size, uSize * airSize * mix(0.77, 1.0, smoothstep(0.6, 1.2, uAspect)) * uFocus / -view.z, air);
  if (gl_VertexID < 4) size = mix(size, uSize * 3.6, max(0.0, 1.0 - abs(uStage - 1.0)) * (1.0 - air));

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
