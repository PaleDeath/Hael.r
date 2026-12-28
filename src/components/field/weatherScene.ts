import { WEATHER } from '../../utils/weather';
import { random } from '../home/shapes';

export type WeatherFigure = (typeof WEATHER)[number]['figure'];

export function isWeather(figure: string): figure is WeatherFigure {
  return WEATHER.some((w) => w.figure === figure);
}

// The low bit picks ink or copper. The other bits tell the vertex shader how to move the point.
const WATER = 2, GLINT = 3, RAIN = 4, CLOUD = 6, SUN = 7, BIRD = 8, SAIL = 9, BOLT = 11;
const TAU = Math.PI * 2;

/** A bank of overlapping lobes with a flat, wind-blown base. */
const lobes = [
  [-0.76, 0.07, 0.205], [-0.54, 0.17, 0.24], [-0.32, 0.25, 0.28],
  [0.04, 0.36, 0.4], [0.4, 0.19, 0.31], [0.66, 0.09, 0.205], [0.81, 0.052, 0.13],
];
const bolt = [[-0.3, 0.26], [-0.48, 0.02], [-0.33, 0.045], [-0.56, -0.29]];

/** Reuse the same sample for the same dot in each sky. A swell stays a swell,
 * the boat stays afloat, and only the changing parts of the sky have far to travel. */
export function weatherPoints(figure: WeatherFigure, count: number): Float32Array {
  const points = new Float32Array(count * 4);
  const storm = figure === 'stormy';
  const wet = storm || figure === 'heavy';
  const clear = figure === 'clearSky';
  const breaks = figure === 'clearing';
  const light = clear || breaks;
  const sunX = breaks ? 0.39 : -0.27;
  const sunY = breaks ? 0.48 : 0.38;
  const radius = breaks ? 0.32 : 0.418;
  const cloudX = breaks ? -0.27 : wet ? -0.07 : -0.16;
  const cloudY = wet ? 0.23 : breaks ? 0.03 : 0.13;
  const cloudScale = breaks ? 0.74 : storm ? 1.11 : 0.98;
  const height = (x: number) => {
    let h = 0;
    for (const [cx, cy, size] of lobes) {
      const d = size * size - (x - cx) ** 2;
      if (d > 0) h = Math.max(h, cy + Math.sqrt(d));
    }
    return h;
  };

  for (let i = 0; i < count; i++) {
    const r = random(i + 8242);
    const part = r(), u = r(), v = r();
    const put = (x: number, y: number, z: number, kind: number, shade: number) => {
      const o = i * 4;
      points[o] = x;
      points[o + 1] = y;
      points[o + 2] = z;
      points[o + 3] = kind + Math.min(0.98, Math.max(0.01, shade));
    };
    if (part < 0.33) {
      // Broken lines of ink recede towards a single fine horizon.
      const stroke = random(Math.floor(u * 610) + 64);
      const row = Math.floor(stroke() * 24);
      const depth = (row / 23) ** 1.5;
      const x = (stroke() - 0.5) * (2.33 - depth * 0.54) + (v - 0.5) * 0.2;
      const y = -0.36 - depth * 0.55 + (r() - 0.5) * (0.003 + depth * 0.009);
      const ripple = Math.sin(x * 7 + row * 0.57) + 0.45 * Math.sin(x * 16 - row * 1.2);
      const glint = (light && Math.abs(x - sunX) < 0.04 + r() * (0.25 + depth * 0.14))
        || (y < -0.52 && Math.abs(x - 0.32) < 0.1 * r());
      const behindBoat = y > -0.54 && Math.abs(x - 0.32) < 0.19;
      const shade = (0.15 + 0.61 * r()) * (1 - 0.57 * depth);
      put(x, y + ripple * (0.003 + depth * (storm ? 0.046 : 0.014)), depth * 0.37,
        glint ? GLINT : WATER, behindBoat ? 0.01 : glint ? 0.95 : shade);
    } else if (part < 0.385) {
      // Two curved sails, a mast and a low hull. The larger sail reefs in rough weather.
      const side = r();
      let x, y;
      if (side < 0.16) {
        x = (u - 0.5) * 0.395 * (1 - v * 0.28);
        y = -v * 0.045 + x * x * 0.57;
      } else if (side < 0.23) {
        x = 0;
        y = u * 0.41;
      } else {
        const left = side < 0.69;
        const t = Math.sqrt(u);
        y = (1 - t) * (left ? (storm ? 0.24 : 0.35) : 0.24) + 0.033;
        const edge = v < 0.13 ? 0 : v > 0.84 ? 1 : v;
        x = (left ? -1 : 1) * (0.02 + edge * t * (left ? 0.16 : 0.112) + Math.sin(t * Math.PI) * 0.02);
      }
      put(0.32 + x - y * (storm ? 0.36 : 0.036), -0.5 + y, 0.24, SAIL, 0.62 + r() * 0.36);
    } else if (wet && part < 0.55) {
      if (storm && part < 0.411) {
        const line = Math.floor(u * 3);
        const [x, y] = bolt[line], [dx, dy] = bolt[line + 1];
        put(x + (dx - x) * v + (r() - 0.5) * 0.024, y + (dy - y) * v, 0.21, BOLT, 0.95);
      } else {
        // A few dots per drop, all travelling on their own clock.
        const drop = random(Math.floor(u * 560) + 57);
        const t = drop() + v * 0.074;
        put((drop() - 0.54) * 1.58 - (storm ? 0.28 : 0.07) * t, 0.24 - t * 0.55, drop() * 0.32, RAIN, 0.22 + v * 0.45);
      }
    } else if (!wet && part < 0.407) {
      const bird = Math.floor(u * 5);
      const wing = v * 2 - 1;
      const x = [0.65, 0.86, 1.03, 0.82, 0.51][bird];
      const y = [0.02, 0.135, 0.23, 0.29, -0.056][bird] - (light ? 0 : 0.075);
      const span = [0.074, 0.056, 0.046, 0.035, 0.041][bird];
      put(x + wing * span, y + span * (Math.sin(Math.abs(wing) * 2.3) * 0.39 - wing * 0.09), 0.19, BIRD, 0.91);
    } else {
      if (clear || (breaks && part < 0.67)) {
        // Alternate long and short rays around a stippled disc.
        const ray = u < 0.24;
        const spoke = Math.floor(r() * 56);
        const angle = TAU * (ray ? spoke / 56 : v);
        const distance = radius * (ray ? 1.09 + v * (spoke % 2 ? 0.19 : 0.48) : Math.sqrt(1 - r() ** 2));
        const x = sunX + Math.cos(angle) * distance;
        const y = sunY + Math.sin(angle) * distance;
        const behind = breaks && y < cloudY + height((x - cloudX) / cloudScale) * cloudScale;
        if (!behind) {
          put(x, y, -0.09, SUN, ray ? 0.4 + r() * 0.55 : 0.12 + r() * 0.63);
          continue;
        }
      }
      const x = (breaks ? r() : u) * 1.9 - 0.965;
      const top = height(x);
      const t = r() < 0.26 ? (r() < 0.5 ? v ** 4 : 1 - v ** 4) : v;
      const noise = Math.sin(x * 30 + t * 4) * 0.009 + Math.cos(x * 53 - t * 7) * 0.006;
      const y = t * top + (1 - t) * (0.04 * Math.cos(5 * x) - 0.05) + noise;
      const z = Math.sin(t * Math.PI) * top * 0.36 + r() * 0.08;
      const fold = Math.hypot(x + 0.17, y - 0.09) - 0.32;
      const shadow = Math.sign(fold) * Math.exp(-Math.abs(fold) * 16) * 0.42;
      const shade = (wet ? 0.18 : 0.02) + (1 - t) * 0.63 + shadow + r() * 0.23 + 0.19 * Math.sin(x * 13 - t * 4);
      put(cloudX + x * cloudScale, cloudY + y * cloudScale, z, CLOUD, shade);
    }
  }
  return points;
}
