import { useState } from 'react';
import { Choices, int, pick, shuffle, type RoundProps } from '../round';

/** Four options: the answer and near misses, never the same number twice. */
export function near(answer: number, spread = 3): number[] {
  const out = new Set([answer]);
  const steps = shuffle([1, -1, 2, -2, 10, -10, spread, -spread, spread + 1, -spread - 1]);
  for (const s of steps) {
    if (out.size === 4) break;
    if (answer + s >= 0 || answer < 0) out.add(answer + s);
  }
  for (let k = 1; out.size < 4; k++) out.add(answer + 10 + k);
  return shuffle([...out]);
}

export function sum(level: number): { text: string; answer: number } {
  const kinds: (() => [string, number])[] = [
    () => {
      const [a, b] = [int(3, 9 + level * 6), int(3, 9 + level * 6)];
      return [`${a} + ${b}`, a + b];
    },
    () => {
      const [a, b] = [int(3, 8 + level * 6), int(2, 8 + level * 4)];
      return [`${a + b} − ${a}`, b];
    },
    () => {
      const [a, b] = [int(2, Math.min(5 + level, 12)), int(3, Math.min(6 + level, 12))];
      return [`${a} × ${b}`, a * b];
    },
    () => {
      const [a, b] = [int(2, Math.min(4 + level, 12)), int(3, 12)];
      return [`${a * b} ÷ ${a}`, b];
    },
    () => {
      const [a, b, c] = [int(2, 9), int(3, 9), int(2, 19)];
      return [`${a} × ${b} + ${c}`, a * b + c];
    },
  ];
  const [text, answer] = pick(kinds.slice(0, Math.min(1 + level, kinds.length)))();
  return { text, answer };
}

export function MentalMath({ level, mark }: RoundProps) {
  const [{ text, answer, options }] = useState(() => {
    const s = sum(level);
    return { ...s, options: near(s.answer) };
  });
  return (
    <>
      <p className="bt-ask">Work it out.</p>
      <p className="bt-big">{text}</p>
      <Choices options={options} answer={answer} onPick={(ok) => mark(ok, ok ? undefined : { say: `${text} = ${answer}` })} />
    </>
  );
}

export function sequence(level: number): { shown: number[]; answer: number; rule: string } {
  const kinds: (() => { all: number[]; rule: string })[] = [
    () => {
      const [a, d] = [int(1, 12), int(2, 4 + level)];
      return { all: Array.from({ length: 6 }, (_, i) => a + d * i), rule: `Add ${d} each time.` };
    },
    () => {
      const d = int(2, 4 + level);
      const a = d * 5 + int(3, 20);
      return { all: Array.from({ length: 6 }, (_, i) => a - d * i), rule: `Take away ${d} each time.` };
    },
    () => {
      const [a, k] = [int(1, 4), int(2, level > 4 ? 3 : 2)];
      return { all: Array.from({ length: 6 }, (_, i) => a * k ** i), rule: k === 2 ? 'Double it each time.' : 'Three times bigger each time.' };
    },
    () => {
      const [a, d] = [int(1, 9), int(1, 3)];
      const all = [a];
      for (let i = 0; i < 5; i++) all.push(all[i] + d + i);
      return { all, rule: 'The gap grows by one each time.' };
    },
    () => {
      const [a, up, down] = [int(4, 15), int(5, 9), int(1, 4)];
      const all = [a];
      for (let i = 0; i < 5; i++) all.push(all[i] + (i % 2 ? -down : up));
      return { all, rule: `Add ${up}, then take away ${down}.` };
    },
    () => {
      const from = int(1, 6);
      return { all: Array.from({ length: 6 }, (_, i) => (from + i) ** 2), rule: 'Square numbers, one after another.' };
    },
    () => {
      const all = [int(1, 5), int(2, 7)];
      while (all.length < 6) all.push(all[all.length - 1] + all[all.length - 2]);
      return { all, rule: 'Each one is the two before it added together.' };
    },
  ];
  const { all, rule } = pick(kinds.slice(Math.max(0, level - 4), Math.min(1 + level, kinds.length)))();
  return { shown: all.slice(0, 5), answer: all[5], rule };
}

export function NumberSequences({ level, mark }: RoundProps) {
  const [{ shown, answer, rule, options }] = useState(() => {
    const s = sequence(level);
    return { ...s, options: near(s.answer, Math.abs(s.shown[4] - s.shown[3]) || 3) };
  });
  return (
    <>
      <p className="bt-ask">What comes next?</p>
      <p className="bt-big bt-line">
        {shown.map((n, i) => (
          <span key={i}>{n}</span>
        ))}
        <span className="bt-gap" aria-label="blank" />
      </p>
      <Choices options={options} answer={answer} onPick={(ok) => mark(ok, { say: ok ? rule : `${answer}. ${rule}` })} />
    </>
  );
}

type Fraction = [number, number];

/** Two or three fractions, never equal, closer together as the level goes up. */
export function fractions(level: number): Fraction[] {
  const top = Math.min(4 + level, 12);
  const gap = Math.max(0.05, 0.34 - level * 0.05);
  const many = level > 5 ? 3 : 2;
  for (;;) {
    const list = Array.from({ length: many }, (): Fraction => {
      const under = int(2, top);
      return [int(1, under - 1), under];
    });
    const values = list.map(([a, b]) => a / b).sort((a, b) => a - b);
    const gaps = values.slice(1).map((v, i) => v - values[i]);
    if (gaps.every((g) => g >= gap && g <= gap + 0.3)) return list;
  }
}

export function FractionFrenzy({ level, mark }: RoundProps) {
  const [list] = useState(() => fractions(level));
  const [over, setOver] = useState(false);
  const biggest = list.reduce((a, b) => (a[0] / a[1] > b[0] / b[1] ? a : b));
  return (
    <>
      <p className="bt-ask">Which is bigger?</p>
      <div className="bt-fractions" data-over={over || undefined}>
        <Choices
          bare
          options={list.map((f) => f.join('/'))}
          answer={biggest.join('/')}
          keys={list.length === 2 ? ['ArrowLeft', 'ArrowRight'] : undefined}
          label={(f) => f.replace('/', ' over ')}
          show={(f) => {
            const [a, b] = f.split('/').map(Number);
            return (
              <span className="bt-fraction">
                <b>{a}</b>
                <b>{b}</b>
                {/* The answer explains itself: both drawn to the same length. */}
                <i style={{ '--part': a / b } as React.CSSProperties} />
              </span>
            );
          }}
          onPick={(ok) => {
            setOver(true);
            mark(ok);
          }}
        />
      </div>
    </>
  );
}
