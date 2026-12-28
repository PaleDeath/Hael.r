import { useEffect, useRef, useState } from 'react';
import { Choices, int, pick, useKeys, type RoundProps } from '../round';
import { streamOf } from './focus';

const SHAPES = ['circle', 'square', 'triangle', 'cross', 'half', 'diamond'] as const;
const PATHS: Record<(typeof SHAPES)[number], string> = {
  circle: 'M50 14a36 36 0 1 1 0 72 36 36 0 0 1 0-72Z',
  square: 'M18 18h64v64H18Z',
  triangle: 'M50 16 86 82H14Z',
  cross: 'M38 14h24v24h24v24H62v24H38V62H14V38h24Z',
  half: 'M14 68a36 36 0 0 1 72 0Z',
  diamond: 'M50 10 84 50 50 90 16 50Z',
};

/** Is this the same card as the one just before it? */
export function SpeedMatch({ level, mark, skip, store }: RoundProps) {
  const [{ card, before, start }] = useState(() => {
    const before = store.card as string | undefined;
    const kinds = SHAPES.slice(0, Math.min(3 + Math.floor(level / 2), SHAPES.length));
    const all = kinds.flatMap((k) => (level > 3 ? [`${k} full`, `${k} line`] : [`${k} full`]));
    const card = before && Math.random() < 0.5 ? before : pick(all.filter((c) => c !== before));
    return { card, before, start: performance.now() };
  });
  const first = !before;
  useEffect(() => {
    if (!first) return;
    const t = window.setTimeout(() => {
      store.card = card;
      skip();
    }, 1300);
    return () => window.clearTimeout(t);
  }, [first, card, skip, store]);

  const [shape, style] = card.split(' ') as [(typeof SHAPES)[number], string];
  return (
    <>
      <p className="bt-ask">{first ? 'Remember this one.' : 'Same as the one before?'}</p>
      <svg className="bt-shape" viewBox="0 0 100 100" role="img" aria-label={`${style === 'line' ? 'hollow' : 'solid'} ${shape}`} data-line={style === 'line' || undefined}>
        <path d={PATHS[shape]} />
      </svg>
      {first ? (
        <div className="bt-choices bt-ghost" aria-hidden />
      ) : (
        <Choices
          options={['Different', 'Same']}
          answer={card === before ? 'Same' : 'Different'}
          keys={['ArrowLeft', 'ArrowRight']}
          onPick={(ok) => {
            store.card = card;
            mark(ok, { ms: performance.now() - start });
          }}
        />
      )}
    </>
  );
}

/** Letters go by fast. One of them is a digit. */
export function RapidVisual({ level, mark }: RoundProps) {
  const [{ letters, digit, options }] = useState(() => streamOf(level));
  const [at, setAt] = useState(-1);
  const pace = Math.max(85, 260 - level * 24);
  useEffect(() => {
    if (at >= letters.length) return;
    const t = window.setTimeout(() => setAt((i) => i + 1), at < 0 ? 700 : pace);
    return () => window.clearTimeout(t);
  }, [at, letters.length, pace]);

  const over = at >= letters.length;
  return (
    <>
      <p className="bt-ask">{over ? 'Which number was it?' : 'One of these is a number.'}</p>
      <p className="bt-big bt-heavy bt-stream" aria-hidden>
        {at < 0 ? <i className="bt-point" /> : over ? '?' : letters[at]}
      </p>
      {over ? (
        <Choices options={options} answer={digit} onPick={(ok) => mark(ok, ok ? undefined : { say: `It was ${digit}.` })} />
      ) : (
        <div className="bt-choices bt-ghost" aria-hidden />
      )}
    </>
  );
}

/** Wait for the dot, then hit anything. */
export function ReactionTime({ mark }: RoundProps) {
  const [state, setState] = useState<'wait' | 'go' | 'done'>('wait');
  const [text, setText] = useState('Wait for it.');
  const from = useRef(0);
  const done = state === 'done';
  useEffect(() => {
    if (done) return;
    let frame = 0;
    const t = window.setTimeout(() => {
      setState('go');
      // Count from the frame the dot is really drawn on.
      frame = requestAnimationFrame(() => (from.current = performance.now()));
    }, int(1300, 4200));
    return () => {
      window.clearTimeout(t);
      cancelAnimationFrame(frame);
    };
  }, [done]);

  const hit = () => {
    if (state === 'done') return;
    setState('done');
    if (state === 'wait' || !from.current) {
      setText('Too soon.');
      return mark(false, { say: 'The dot had not come yet.' });
    }
    const ms = Math.max(0, performance.now() - from.current);
    setText(`${Math.round(ms)} ms`);
    mark(true, { ms, points: Math.max(5, Math.round((650 - ms) / 5)) });
  };
  useKeys((key, e) => {
    if (key !== ' ' && key !== 'Enter') return;
    if (e.target instanceof HTMLButtonElement && !e.target.matches('.bt-field')) return;
    e.preventDefault();
    hit();
  });

  return (
    <button
      type="button"
      className="bt-field"
      data-state={state}
      // Down, not click: a click waits for the finger to lift.
      onPointerDown={(e) => { if (e.isPrimary && e.button === 0) hit(); }}
      onClick={(e) => { if (e.detail === 0) hit(); }}
    >
      <i aria-hidden />
      <span aria-live="assertive">{state === 'go' ? 'Now.' : text}</span>
    </button>
  );
}
