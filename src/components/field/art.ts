import { useEffect } from 'react';
import type { Figure } from './figures';

export interface Art {
  figure: Figure;
  /** Share of half the screen, from the centre. Phones ignore x and put the figure at the top. */
  x: number;
  y: number;
  scale: number;
  /** 0 hides the dots */
  alpha: number;
  /** 0 = still, 1 = shaking apart */
  unrest: number;
  /** 0 = empty lungs, 1 = full */
  breath: number;
  night: boolean;
  /** Phones: stay put instead of scrolling away with the page */
  pinned: boolean;
  /** Phones: a smaller figure, for pages where the words need the room */
  short: boolean;
  /** Keep the question and its choices together on short screens. */
  checkIn: boolean;
  /** The first question can pick up the brain from the home page. */
  fromBrain: boolean;
  /** Keep the meditation player in step with its audio or silent clock. */
  meditation: boolean;
  training: boolean;
  playing: boolean;
  progress: number;
}

const REST: Art = {
  figure: 'dot',
  x: 0.5,
  y: 0,
  scale: 1,
  alpha: 1,
  unrest: 0,
  breath: 0,
  night: false,
  pinned: false,
  short: false,
  checkIn: false,
  fromBrain: false,
  meditation: false,
  training: false,
  playing: true,
  progress: 0,
};

/** Written by the pages, read by the field each frame. It outlives them, so dots carry over between pages. */
export const art: Art = { ...REST };

export function pulseArt() {
  window.dispatchEvent(new Event('haelr-art-pulse'));
}

export function useArt(next: Partial<Art> | null) {
  const key = next && JSON.stringify(next);
  useEffect(() => {
    // A nested view, such as the completed check-in, can take over the field.
    if (!key) return;
    Object.assign(art, REST, JSON.parse(key));
    window.dispatchEvent(new Event('haelr-art'));
    const root = document.documentElement;
    if (art.night) {
      root.dataset.tone = root.dataset.menuTone = root.dataset.cursorTone = 'dark';
      return () => {
        delete root.dataset.tone;
        delete root.dataset.menuTone;
        delete root.dataset.cursorTone;
      };
    }
  }, [key]);
}
