import { useEffect, useMemo, useRef, useState } from 'react';
import { Choices, draw, int, shuffle, useKeys, type RoundProps } from '../round';

function useBoard(size: number, tap: (index: number) => void) {
  const board = useRef<HTMLDivElement>(null);
  useKeys((key, event) => {
    if (size === 3 && /^[1-9]$/.test(key)) return tap(Number(key) - 1);
    if (!key.startsWith('Arrow') || !board.current) return;
    const cells = Array.from(board.current.querySelectorAll('button'));
    const i = cells.findIndex((cell) => cell === document.activeElement);
    event.preventDefault();
    if (i < 0) return cells[0].focus();
    const offsets: Record<string, number> = {
      ArrowUp: -size, ArrowDown: size,
      ArrowLeft: i % size ? -1 : 0, ArrowRight: (i + 1) % size ? 1 : 0,
    };
    cells[i + offsets[key]]?.focus();
  });
  return board;
}

const NOUNS = [
  'river', 'button', 'candle', 'ladder', 'pepper', 'violin', 'anchor', 'pillow', 'tunnel', 'marble', 'garlic', 'feather',
  'helmet', 'island', 'jacket', 'kettle', 'lemon', 'mirror', 'needle', 'olive', 'pencil', 'rocket', 'saddle', 'tiger',
  'umbrella', 'valley', 'wallet', 'window', 'basket', 'carpet', 'desert', 'engine', 'forest', 'guitar', 'hammer', 'insect',
  'jungle', 'lantern', 'magnet', 'napkin', 'orchard', 'parrot', 'ribbon', 'shovel', 'teapot', 'whistle', 'zipper', 'biscuit',
];

/** A board of tiles: some light up, then you tap the same ones. */
export function MemoryMatrix({ level, mark }: RoundProps) {
  const size = level < 3 ? 3 : level < 7 ? 4 : 5;
  const count = Math.min(2 + level, Math.floor((size * size) / 2));
  const lit = useMemo(() => new Set(shuffle(Array.from({ length: size * size }, (_, i) => i)).slice(0, count)), [size, count]);
  const [showing, setShowing] = useState(true);
  const [found, setFound] = useState<number[]>([]);
  const [miss, setMiss] = useState<number | null>(null);
  const over = miss !== null || found.length === count;

  useEffect(() => {
    const t = window.setTimeout(() => setShowing(false), 850 + count * 170);
    return () => window.clearTimeout(t);
  }, [count]);

  const tap = (i: number) => {
    if (showing || over || found.includes(i)) return;
    if (!lit.has(i)) {
      setMiss(i);
      return mark(false, { say: `${found.length} of ${count}. These were the ones.` });
    }
    const next = [...found, i];
    setFound(next);
    if (next.length === count) mark(true);
  };

  const board = useBoard(size, tap);
  return (
    <>
      <p className="bt-ask" aria-live="polite">{showing ? `Remember these ${count}.` : `Tap the ${count} that were lit.`}</p>
      <div className="bt-board" ref={board} style={{ '--n': size } as React.CSSProperties} role="group" aria-label={`${size} by ${size} board`}>
        {Array.from({ length: size * size }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => tap(i)}
            aria-pressed={found.includes(i)}
            aria-label={`Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}${showing && lit.has(i) ? ', lit' : ''}`}
            data-state={(showing || over) && lit.has(i) ? 'lit' : found.includes(i) ? 'lit' : miss === i ? 'miss' : undefined}
          >{size === 3 && <kbd aria-hidden>{i + 1}</kbd>}</button>
        ))}
      </div>
    </>
  );
}

/** Nine dots light up one after another. Repeat them in order. */
export function SequenceRecall({ level, mark }: RoundProps) {
  const order = useMemo(() => {
    const out: number[] = [];
    while (out.length < level + 2) {
      const next = int(0, 8);
      if (next !== out[out.length - 1]) out.push(next);
    }
    return out;
  }, [level]);
  const beat = Math.max(330, 640 - level * 40);
  const [step, setStep] = useState(-1);
  const [done, setDone] = useState(0);
  const [flash, setFlash] = useState<{ at: number; ok: boolean } | null>(null);
  const showing = step < order.length;

  useEffect(() => {
    if (!showing) return;
    const t = window.setTimeout(() => setStep((s) => s + 1), step < 0 ? 500 : beat);
    return () => window.clearTimeout(t);
  }, [step, showing, beat]);
  useEffect(() => {
    if (!flash?.ok) return;
    const t = window.setTimeout(() => setFlash(null), 180);
    return () => window.clearTimeout(t);
  }, [flash]);

  const tap = (i: number) => {
    if (showing || done === order.length || flash?.ok === false) return;
    const ok = order[done] === i;
    setFlash({ at: i, ok });
    if (!ok) return mark(false, { say: `You had ${done} of ${order.length}.` });
    setDone(done + 1);
    if (done + 1 === order.length) mark(true);
  };

  const board = useBoard(3, tap);
  return (
    <>
      <p className="bt-ask" aria-live="polite">{showing ? 'Watch the order.' : `Now you. ${done} of ${order.length}.`}
        {showing && step >= 0 && <span className="sr-only">Dot {order[step] + 1}</span>}
      </p>
      <div className="bt-board bt-board-round" ref={board} style={{ '--n': 3 } as React.CSSProperties} role="group" aria-label="Nine dots">
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => tap(i)}
            aria-label={`Dot ${i + 1}`}
            data-state={showing && order[step] === i ? 'lit' : flash?.at === i ? (flash.ok ? 'lit' : 'miss') : undefined}
          ><kbd aria-hidden>{i + 1}</kbd></button>
        ))}
      </div>
    </>
  );
}

interface PairSet {
  all: [string, string][];
  asked: [string, string][];
}

/** Unrelated pairs to learn, then one asked at a time. Every option is from the set, so meaning gives nothing away. */
export function WordPairs({ level, mark, store }: RoundProps) {
  const [set] = useState<PairSet>(() => {
    const kept = store.pairs as PairSet | undefined;
    if (kept?.asked.length) return kept;
    const all = Array.from({ length: Math.min(3 + Math.floor(level / 2), 7) }, (): [string, string] => [
      draw(store, 'nouns', NOUNS),
      draw(store, 'nouns', NOUNS),
    ]);
    return (store.pairs = { all, asked: shuffle(all) } satisfies PairSet);
  });
  const [studying, setStudying] = useState(set.asked.length === set.all.length);
  const [left, right] = set.asked[0];
  const options = useMemo(
    () => shuffle([right, ...shuffle(set.all.map((p) => p[1]).filter((w) => w !== right)).slice(0, 3)]),
    [set, right],
  );

  if (studying) {
    return (
      <>
        <p className="bt-ask">Learn these together. A silly picture helps.</p>
        <ul className="bt-pairs">
          {set.all.map(([a, b]) => (
            <li key={a}>
              <span>{a}</span>
              <i aria-hidden />
              <span>{b}</span>
            </li>
          ))}
        </ul>
        <button type="button" className="hp-button" onClick={() => setStudying(false)}>
          I have them
        </button>
      </>
    );
  }
  return (
    <>
      <p className="bt-ask">What went with</p>
      <p className="bt-big">{left}</p>
      <Choices
        options={options}
        answer={right}
        onPick={(ok) => {
          store.pairs = { all: set.all, asked: set.asked.slice(1) };
          mark(ok, ok ? undefined : { say: `${left}, ${right}` });
        }}
      />
    </>
  );
}
