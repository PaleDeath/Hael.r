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
};

/** Written by the pages, read by the field each frame. It outlives them, so dots carry over between pages. */
export const art: Art = { ...REST };

export function useArt(next: Partial<Art>) {
  const key = JSON.stringify(next);
  useEffect(() => {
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
