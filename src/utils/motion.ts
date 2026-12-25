/** Shared motion values so every page settles the same way. */
export const MOTION = {
  panel: 0.6,
  enter: 'power3.out',
} as const;

const KEY = 'haelr_motion';

/** Follows the system setting unless the visitor has chosen for themselves. */
export function prefersReducedMotion(): boolean {
  try {
    const chosen = localStorage.getItem(KEY);
    if (chosen) return chosen === 'off';
  } catch {
    // Storage blocked: the system setting decides.
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function chooseMotion(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // Storage blocked: nothing to remember.
  }
}
