import type { ComponentType } from 'react';
import type { Figure } from '../field/figures';
import type { RoundProps } from './round';
import { AttentionTrainer, ColorMatch, DualTask } from './rounds/focus';
import { ReadingComprehension, SynonymChallenge, WordBuilder } from './rounds/language';
import { MemoryMatrix, SequenceRecall, WordPairs } from './rounds/memory';
import { FractionFrenzy, MentalMath, NumberSequences } from './rounds/numbers';
import { RapidVisual, ReactionTime, SpeedMatch } from './rounds/speed';

export type Area = 'memory' | 'focus' | 'speed' | 'numbers' | 'language';

export const AREAS: Record<Area, { name: string; figure: Figure }> = {
  memory: { name: 'Memory', figure: 'tiles' },
  focus: { name: 'Focus', figure: 'eye' },
  speed: { name: 'Speed', figure: 'comet' },
  numbers: { name: 'Numbers', figure: 'abacus' },
  language: { name: 'Language', figure: 'letters' },
};

export interface Game {
  /** Saved with every result, so these never change. */
  id: string;
  name: string;
  area: Area;
  how: string;
  /** Either a clock or a number of rounds */
  seconds?: number;
  rounds?: number;
  /** Shown before starting, for people at a keyboard */
  keys: string;
  Round: ComponentType<RoundProps>;
}

const NUMBERS = 'Number keys answer.';

export const GAMES: Game[] = [
  { id: 'memory-matrix', name: 'Lit tiles', area: 'memory', how: 'Some tiles light up, then go dark. Tap the same ones.', rounds: 10, keys: 'Use the arrow keys to move and Enter to pick.', Round: MemoryMatrix },
  { id: 'sequence-recall', name: 'In order', area: 'memory', how: 'Dots light up one after another. Repeat them in the same order.', rounds: 8, keys: 'Use keys 1 to 9 to repeat the pattern.', Round: SequenceRecall },
  { id: 'word-pairs', name: 'Word pairs', area: 'memory', how: 'Learn a few odd couples, then say what went with what.', rounds: 12, keys: NUMBERS, Round: WordPairs },
  { id: 'color-match', name: 'Ink and word', area: 'focus', how: 'Say the colour of the ink. Ignore what the word says.', seconds: 60, keys: NUMBERS, Round: ColorMatch },
  { id: 'attention-trainer', name: 'Middle arrow', area: 'focus', how: 'Follow the middle arrow. The ones beside it will try to mislead you.', seconds: 60, keys: 'Left and right arrow keys answer.', Round: AttentionTrainer },
  { id: 'dual-task', name: 'Two rules', area: 'focus', how: 'Check a number and a letter against two rules at once.', seconds: 60, keys: NUMBERS, Round: DualTask },
  { id: 'speed-match', name: 'Same or not', area: 'speed', how: 'Is this shape the same as the one just before it?', seconds: 60, keys: 'Left arrow for different, right arrow for same.', Round: SpeedMatch },
  { id: 'rapid-visual', name: 'Spot the number', area: 'speed', how: 'Letters fly past. One of them is a number. Which?', rounds: 10, keys: NUMBERS, Round: RapidVisual },
  { id: 'reaction-time', name: 'Wait for it', area: 'speed', how: 'Wait for the dot to turn copper, then tap as fast as you can.', rounds: 5, keys: 'Space works too.', Round: ReactionTime },
  { id: 'mental-math', name: 'Quick sums', area: 'numbers', how: 'Sums that get harder as you get them right.', seconds: 60, keys: NUMBERS, Round: MentalMath },
  { id: 'number-sequences', name: 'What comes next', area: 'numbers', how: 'Find the rule in a row of numbers.', rounds: 8, keys: NUMBERS, Round: NumberSequences },
  { id: 'fraction-frenzy', name: 'Bigger slice', area: 'numbers', how: 'Pick the biggest fraction. They get closer as you go.', seconds: 60, keys: 'Use the number keys from left to right.', Round: FractionFrenzy },
  { id: 'word-builder', name: 'Unscramble', area: 'language', how: 'The letters of a word, in the wrong order. Put them right.', seconds: 90, keys: 'You can type.', Round: WordBuilder },
  { id: 'synonym-challenge', name: 'Same meaning', area: 'language', how: 'Find the word that means nearly the same.', seconds: 60, keys: NUMBERS, Round: SynonymChallenge },
  { id: 'reading-comprehension', name: 'Read, then recall', area: 'language', how: 'Read a short passage. It goes away, and you get two questions.', rounds: 6, keys: NUMBERS, Round: ReadingComprehension },
];

export const gamesIn = (area: Area) => GAMES.filter((g) => g.area === area);

/** Three games from three areas. The same three all day, different tomorrow. */
export function todaysThree(day = new Date()): Game[] {
  const n = Math.floor(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate()) / 864e5);
  const areas = Object.keys(AREAS) as Area[];
  return [0, 1, 3].map((step) => {
    const list = gamesIn(areas[(n + step) % areas.length]);
    return list[Math.floor(n / areas.length + step) % list.length];
  });
}
