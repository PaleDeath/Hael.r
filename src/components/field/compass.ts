import { KIND, type Shape } from '../home/shapes';

const tau = Math.PI * 2;
const angle = Math.PI * 0.21;

// A compass rose, with a small break in the rim where the loose dots drift away.
export const compass: Shape = (put, i, u, r) => {
  if (u < 0.47) {
    const a = r() * tau;
    const loose = Math.exp(-(((a - 0.61) / 0.38) ** 2));
    const d = [0.68, 0.75, 0.784][i % 3] + r() * 0.008 + loose * r() ** 2 * 0.4;
    return put([d * Math.cos(a), d * Math.sin(a), 0.032 * Math.cos(i) + loose * (r() - 0.5)],
      0.68 - loose * 0.43, i % 3 ? KIND.plain : KIND.accent);
  }
  if (u < 0.6) {
    const k = i % 60, a = tau * k / 60;
    const d = 0.64 - r() * (k % 5 ? 0.042 : 0.108);
    return put([d * Math.cos(a), d * Math.sin(a), 0], 0.69);
  }
  if (u < 0.64) {
    const a = tau * r(), d = 0.078 * Math.sqrt(r());
    return put([d * Math.cos(a), d * Math.sin(a), 0.16], 0.9, KIND.accent);
  }
  const k = i % 8, a = angle + k * tau / 8;
  const north = k === 2;
  const t = r(), width = (1 - t) * (k % 2 ? 0.072 : 0.116);
  const d = 0.091 + t * (north ? 0.824 : k === 6 ? 0.486 : k % 2 ? 0.26 : 0.39);
  const cross = width * (i % 3 ? 2 * r() - 1 : Math.sign(r() - 0.5));
  put([d * Math.cos(a) - cross * Math.sin(a), d * Math.sin(a) + cross * Math.cos(a), width - Math.abs(cross)],
    cross < 0 ? 0.9 : 0.22, north ? KIND.accent : KIND.plain);
};
