import { useState } from 'react';
import { Choices, int, pick, shuffle, type RoundProps } from '../round';

const INKS: Record<string, string> = { Blue: 'var(--bt-blue)', Red: 'var(--bt-red)', Gold: 'var(--bt-gold)', Black: 'var(--ink)' };
const NAMES = Object.keys(INKS);

/** The word says one colour and is printed in another. */
export function ColorMatch({ level, mark }: RoundProps) {
  const [{ word, ink }] = useState(() => {
    const ink = pick(NAMES);
    const clash = Math.random() < Math.min(0.45 + level * 0.08, 0.9);
    return { ink, word: clash ? pick(NAMES.filter((n) => n !== ink)) : ink };
  });
  return (
    <>
      <p className="bt-ask">What colour is it printed in?</p>
      <p className="bt-big bt-heavy" style={{ color: INKS[ink] }}>
        {word}
      </p>
      <Choices options={NAMES} answer={ink} onPick={(ok) => mark(ok)} />
    </>
  );
}

/** Which way does the middle arrow point, whatever the others do? */
export function AttentionTrainer({ level, mark }: RoundProps) {
  const [{ way, row, start }] = useState(() => {
    const way = pick(['Left', 'Right']);
    const other = way === 'Left' ? 'Right' : 'Left';
    const against = Math.random() < Math.min(0.4 + level * 0.07, 0.8);
    const each = Math.min(2 + Math.floor(level / 3), 4);
    const side = () =>
      Array.from({ length: each }, () => (level > 4 ? pick([way, other]) : against ? other : way));
    return { way, row: [...side(), way, ...side()], start: performance.now() };
  });
  return (
    <>
      <p className="bt-ask">Which way does the middle one point?</p>
      <p className="bt-arrows" role="img" aria-label={`Middle arrow points ${way.toLowerCase()}`}>
        {row.map((w, i) => (
          <svg key={i} viewBox="0 0 24 24" data-flip={w === 'Left' || undefined} aria-hidden>
            <path d="M4 12h15M13 5.5 19.5 12 13 18.5" />
          </svg>
        ))}
      </p>
      <Choices
        options={['Left', 'Right']}
        answer={way}
        keys={['ArrowLeft', 'ArrowRight']}
        onPick={(ok) => mark(ok, { ms: performance.now() - start })}
      />
    </>
  );
}

const VOWELS = 'AEIU';
const CONSONANTS = 'BCDFGHJKLMNPRSTVZ';
const RULES = ['Neither', 'Even number', 'Vowel', 'Both'];

/** Two rules at the same time: is the number even, is the letter a vowel? */
export function DualTask({ level, mark }: RoundProps) {
  const [{ number, letter, answer, flip }] = useState(() => {
    const even = Math.random() < 0.5;
    const vowel = Math.random() < 0.5;
    const top = level < 3 ? 4 : level < 6 ? 49 : 499;
    return {
      number: int(1, top) * 2 + (even ? 0 : 1),
      letter: pick([...(vowel ? VOWELS : CONSONANTS)]),
      answer: RULES[(even ? 1 : 0) + (vowel ? 2 : 0)],
      flip: level > 3 && Math.random() < 0.5,
    };
  });
  return (
    <>
      <p className="bt-ask">Even number? Vowel? Both? Neither?</p>
      <p className="bt-big bt-two" data-flip={flip || undefined}>
        <span>{number}</span>
        <span>{letter}</span>
      </p>
      <Choices options={RULES} answer={answer} onPick={(ok) => mark(ok, ok ? undefined : { say: answer })} />
    </>
  );
}

const DIGITS = '23456789';

/** Kept here with its letters: a stream too quick to read, with one digit in it. */
export const streamOf = (level: number) => {
  const length = 9 + Math.min(level, 6);
  const digit = pick([...DIGITS]);
  const letters = Array.from({ length }, () => '');
  letters.forEach((_, i) => {
    letters[i] = pick([...CONSONANTS].filter((c) => c !== letters[i - 1]));
  });
  letters[int(3, length - 3)] = digit;
  return { letters, digit, options: shuffle([digit, ...shuffle([...DIGITS].filter((d) => d !== digit)).slice(0, 3)]) };
};
