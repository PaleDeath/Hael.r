import type { Art } from '../field/art';
import type { Figure } from '../field/figures';
import type { MentalHealthCategory } from './types';

const PICTURE: Record<MentalHealthCategory, Figure> = {
  anxiety: 'knot',
  depression: 'cloud',
  stress: 'stones',
  sleep: 'moon',
  social: 'pair',
};

/** Keep each topic's drawing in the same place from the questions through the results. */
export function assessmentArt(topic: MentalHealthCategory | 'clear', unrest: number): Partial<Art> {
  return {
    figure: topic === 'clear' ? 'clear' : PICTURE[topic],
    scale: 0.94,
    short: true,
    checkIn: true,
    unrest,
  };
}
