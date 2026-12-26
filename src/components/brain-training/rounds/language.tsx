import { useMemo, useState } from 'react';
import { Choices, draw, shuffle, useKeys, type RoundProps } from '../round';
import { PASSAGES, SCRAMBLES, SYNONYMS, type Passage } from './words';

/** Tiles in the wrong order. Tap or type them into a word. */
export function WordBuilder({ level, mark, store }: RoundProps) {
  const length = Math.min(3 + Math.ceil(level / 1.5), 8);
  const [{ accepted, tiles }] = useState(() => {
    const accepted = draw(store, `scramble${length}`, SCRAMBLES[length]).split(' ');
    let tiles = shuffle([...accepted[0]]);
    while (accepted.includes(tiles.join(''))) tiles = shuffle(tiles);
    return { accepted, tiles };
  });
  const [used, setUsed] = useState<number[]>([]);
  const [state, setState] = useState<'open' | 'right' | 'wrong' | 'shown'>('open');

  const add = (i: number) => {
    if (state === 'right' || state === 'shown' || used.includes(i) || used.length === tiles.length) return;
    const next = [...used, i];
    setState('open');
    setUsed(next);
    if (next.length < tiles.length) return;
    if (accepted.includes(next.map((k) => tiles[k]).join(''))) {
      setState('right');
      mark(true);
    } else setState('wrong');
  };
  const undo = () => {
    if (state === 'right' || state === 'shown') return;
    setState('open');
    setUsed((u) => u.slice(0, -1));
  };
  useKeys((key) => {
    if (key === 'Backspace') return undo();
    const i = tiles.findIndex((c, k) => c === key.toLowerCase() && !used.includes(k));
    if (i >= 0) add(i);
  });

  return (
    <>
      <p className="bt-ask">{state === 'wrong' ? 'Not a word we know. Take some back.' : 'Put the letters in order.'}</p>
      <p className="bt-slots" data-state={state} aria-live="polite" aria-label={used.map((k) => tiles[k]).join('') || 'empty'}>
        {tiles.map((_, i) => (
          <span key={i}>{state === 'shown' ? accepted[0][i] : tiles[used[i]]}</span>
        ))}
      </p>
      <div className="bt-tiles">
        {tiles.map((c, i) => (
          <button key={i} type="button" onClick={() => add(i)} disabled={used.includes(i) || state === 'shown'}>
            {c}
          </button>
        ))}
      </div>
      <div className="pg-actions bt-under">
        <button type="button" className="hp-link" onClick={undo}>
          Take one back
        </button>
        <button
          type="button"
          className="hp-link"
          onClick={() => {
            if (state === 'right' || state === 'shown') return;
            setState('shown');
            mark(false, { say: `It was ${accepted[0]}.` });
          }}
        >
          Show me
        </button>
      </div>
    </>
  );
}

export function SynonymChallenge({ level, mark, store }: RoundProps) {
  const [{ word, answer, options }] = useState(() => {
    const tier = Math.min(Math.floor((level - 1) / 2), 2);
    const [word, answer] = draw(store, `synonyms${tier}`, SYNONYMS[tier]);
    const others = shuffle(SYNONYMS[tier].map((p) => p[1]).filter((w) => w !== answer)).slice(0, 3);
    return { word, answer, options: shuffle([answer, ...others]) };
  });
  return (
    <>
      <p className="bt-ask">What means nearly the same?</p>
      <p className="bt-big">{word}</p>
      <Choices options={options} answer={answer} onPick={(ok) => mark(ok, ok ? undefined : { say: `${word}, ${answer}` })} />
    </>
  );
}

/** Read it, then it goes away, then two questions. */
export function ReadingComprehension({ level, mark, store }: RoundProps) {
  const [{ passage, at }] = useState(() => {
    const open = store.reading as { passage: Passage; at: number } | undefined;
    if (open && open.at < open.passage.asks.length) return open;
    const tier = Math.min(Math.floor((level - 1) / 1.5), 2);
    return (store.reading = { passage: draw(store, `passages${tier}`, PASSAGES[tier]), at: 0 });
  });
  const [reading, setReading] = useState(at === 0);
  const [question, answer, wrong] = passage.asks[at];
  const options = useMemo(() => shuffle([answer, ...wrong]), [answer, wrong]);

  if (reading) {
    return (
      <article className="bt-read">
        <h2 className="pg-h2">{passage.title}</h2>
        <p>{passage.text}</p>
        <button type="button" className="hp-button" onClick={() => setReading(false)}>
          Ask me
        </button>
      </article>
    );
  }
  return (
    <div className="bt-question">
      <p className="bt-ask">{passage.title}</p>
      <p className="pg-title-small">{question}</p>
      <Choices
        options={options}
        answer={answer}
        onPick={(ok) => {
          store.reading = { passage, at: at + 1 };
          mark(ok);
        }}
      />
    </div>
  );
}
