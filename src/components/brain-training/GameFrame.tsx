import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useBrainTraining } from '../../hooks/useBrainTraining';
import { readLocalBrainSessions } from '../../services/brain-training-local.storage';
import { useArt } from '../field/art';
import Page, { Dots } from '../page/Page';
import { AREAS, todaysThree, type Game } from './games';
import { step, type MarkOptions, type RoundProps } from './round';
import './brain-training.css';

type Phase = 'intro' | 'count' | 'play' | 'paused' | 'done';

interface Tally {
  right: number;
  total: number;
  score: number;
  top: number;
  times: number[];
  /** Right answers in a row, or wrong ones below zero */
  run: number;
  since: number;
  store: RoundProps['store'];
}
const fresh = (level: number): Tally => ({ right: 0, total: 0, score: 0, top: level, times: [], run: 0, since: Date.now(), store: {} });

/** The part every game shares: the start, the clock, the score, the pause and the end. */
export default function GameFrame({ game }: { game: Game }) {
  const navigate = useNavigate();
  const { saveGameResult } = useBrainTraining();
  // Read once, so the result below is compared with what came before it.
  const [past] = useState(() => readLocalBrainSessions().filter((s) => s.gameType === game.id));
  const startAt = Math.max(1, (past[past.length - 1]?.level ?? 1) - 2);

  const [phase, setPhase] = useState<Phase>('intro');
  const [count, setCount] = useState(3);
  const [round, setRound] = useState(0);
  const [level, setLevel] = useState(startAt);
  const [left, setLeft] = useState(game.seconds ?? 0);
  const [feedback, setFeedback] = useState<{ right: boolean; say?: string } | null>(null);
  const [saved, setSaved] = useState('');
  const tally = useRef<Tally>(fresh(startAt));
  const timer = useRef<number>();
  const heading = useRef<HTMLHeadingElement>(null);

  const playing = phase === 'count' || phase === 'play' || phase === 'paused';
  const { figure } = AREAS[game.area];
  useArt(playing ? { figure: 'dot', alpha: 0, x: 0.5 } : { figure, x: 0.54, scale: 1.02 });

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const begin = () => {
    tally.current = fresh(startAt);
    setLevel(startAt);
    setLeft(game.seconds ?? 0);
    setFeedback(null);
    setSaved('');
    setCount(3);
    setPhase('count');
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    if (phase !== 'count') return;
    const t = window.setTimeout(() => {
      if (count > 1) return setCount(count - 1);
      tally.current.since = Date.now();
      setRound((r) => r + 1);
      setPhase('play');
    }, 650);
    return () => window.clearTimeout(t);
  }, [phase, count]);

  const finish = useCallback(async () => {
    window.clearTimeout(timer.current);
    setPhase('done');
    const t = tally.current;
    if (!t.total) return;
    const speed = t.times.length ? Math.round(t.times.reduce((a, b) => a + b, 0) / t.times.length) : undefined;
    const { session, deferredSync } = await saveGameResult({
      gameType: game.id,
      score: t.score,
      level: t.top,
      accuracy: Math.round((t.right / t.total) * 100),
      ...(speed && { reactionTime: speed }),
      duration: Math.round((Date.now() - t.since) / 1000),
      details: { right: t.right, total: t.total },
    });
    setSaved(!session ? 'This one could not be saved.' : deferredSync ? 'Kept on this device for now.' : '');
  }, [game.id, saveGameResult]);

  const next = useCallback(() => {
    setFeedback(null);
    if (game.rounds && tally.current.total >= game.rounds) return void finish();
    setRound((r) => r + 1);
  }, [game.rounds, finish]);

  const reading = !!feedback?.say;
  const mark = useCallback(
    (right: boolean, { ms, say, points }: MarkOptions = {}) => {
      const t = tally.current;
      t.total += 1;
      if (right) {
        t.right += 1;
        t.score += points ?? level * 10;
        if (ms) t.times.push(ms);
      }
      const now = step(level, t.run, right);
      t.run = now.run;
      t.top = Math.max(t.top, now.level);
      setFeedback({ right, say });
      timer.current = window.setTimeout(
        () => {
          setLevel(now.level);
          next();
        },
        say ? 1700 : right ? 420 : 950,
      );
    },
    [level, next],
  );

  // The clock stops while there is something to read.
  const timed = !!game.seconds && phase === 'play' && !reading;
  useEffect(() => {
    if (!timed) return;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const passed = (now - last) / 1000;
      last = now;
      setLeft((s) => Math.max(0, s - passed));
    };
    const t = window.setInterval(tick, 100);
    return () => {
      window.clearInterval(t);
      tick(); // The bit since the last tick counts too.
    };
  }, [timed]);
  useEffect(() => {
    if (game.seconds && phase === 'play' && left <= 0 && !reading) finish();
  }, [game.seconds, phase, left, reading, finish]);

  // Looking away pauses. Coming back deals a new round, so nothing was seen for free.
  useEffect(() => {
    if (phase !== 'play') return;
    const onHide = () => {
      if (!document.hidden) return;
      window.clearTimeout(timer.current);
      setPhase('paused');
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && playing && navigate('/brain-training');
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [playing, navigate]);

  useEffect(() => {
    if (phase === 'done') heading.current?.focus({ preventScroll: true });
  }, [phase]);

  if (phase === 'intro') {
    const best = Math.max(0, ...past.map((s) => s.score));
    return (
      <Page name={game.name}>
        <Link to="/brain-training" className="hp-part bt-area">
          {AREAS[game.area].name}
        </Link>
        <h1 className="pg-title">{game.name}</h1>
        <p className="hp-body">{game.how}</p>
        <p className="pg-note bt-facts">
          {game.seconds ? (game.seconds === 60 ? 'One minute' : `${game.seconds} seconds`) : `${game.rounds} rounds`}. It gets
          harder as you go. <span className="bt-keys">{game.keys}</span>
          {best > 0 && ` Your best is ${best}.`}
        </p>
        <div className="pg-actions">
          <button type="button" className="hp-button" onClick={begin}>
            Start
          </button>
          <Link to="/brain-training" className="hp-link">
            All games
          </Link>
        </div>
      </Page>
    );
  }

  if (phase === 'done') {
    return <Done game={game} tally={tally.current} best={Math.max(0, ...past.map((s) => s.score))} played={past.length} saved={saved} heading={heading} onAgain={begin} />;
  }

  const t = tally.current;
  return (
    <Page name={game.name} width="full" art={false}>
      <div className="bt-hud">
        {game.seconds ? (
          <Dots value={(left / game.seconds) * 20} of={20} label={`${Math.ceil(left)} seconds left`} />
        ) : (
          <Dots value={t.total} of={game.rounds!} label={`${t.total} of ${game.rounds} done`} />
        )}
        <p>
          <span>Level {level}</span>
          <b>{t.score}</b>
        </p>
        <button type="button" className="hp-link" onClick={() => navigate('/brain-training')}>
          Leave
        </button>
      </div>
      <section className="bt-stage" data-feedback={feedback ? (feedback.right ? 'right' : 'wrong') : undefined}>
        {phase === 'count' && (
          <p key={count} className="bt-count" aria-live="assertive">
            {count}
          </p>
        )}
        {phase === 'paused' && (
          <>
            <p className="bt-ask">Paused while you were away.</p>
            <button
              type="button"
              className="hp-button"
              onClick={() => {
                setFeedback(null);
                setPhase('play');
                next();
              }}
            >
              Carry on
            </button>
          </>
        )}
        {phase === 'play' && (
          <div key={round} className="bt-round">
            <game.Round level={level} mark={mark} skip={next} store={t.store} />
          </div>
        )}
        <p className="bt-say" role="status">
          {feedback && (
            <>
              <span className="sr-only">{feedback.right ? 'Right. ' : 'Not that one. '}</span>
              {feedback.say}
            </>
          )}
        </p>
      </section>
    </Page>
  );
}

interface DoneProps {
  game: Game;
  tally: Tally;
  best: number;
  played: number;
  saved: string;
  heading: React.RefObject<HTMLHeadingElement>;
  onAgain: () => void;
}

function Done({ game, tally: t, best, played, saved, heading, onAgain }: DoneProps) {
  const speed = t.times.length ? Math.round(t.times.reduce((a, b) => a + b, 0) / t.times.length) : 0;
  const suggested = todaysThree().find((g) => g.id !== game.id)!;
  const title =
    game.id === 'reaction-time' && speed ? `${speed} ms.` : t.total === 0 ? 'Time went quickly.' : t.right === t.total ? 'Every one.' : `${t.right} right.`;
  const compared =
    t.total === 0
      ? 'Nothing was answered, so nothing was saved.'
      : !played
        ? 'Your first go, so this is the one to beat.'
        : t.score > best
          ? `Your best so far. It was ${best}.`
          : `Your best is still ${best}.`;
  return (
    <Page name={game.name}>
      <h1 ref={heading} tabIndex={-1} className="pg-title">
        {title}
      </h1>
      <p className="hp-body">{compared}</p>
      {t.total > 0 && (
        <dl className="bt-results">
          <div>
            <dt>Score</dt>
            <dd>{t.score}</dd>
          </div>
          <div>
            <dt>Right</dt>
            <dd>
              {t.right} of {t.total}
            </dd>
          </div>
          {game.id !== 'reaction-time' && (
            <div>
              <dt>Level reached</dt>
              <dd>{t.top}</dd>
            </div>
          )}
          {speed > 0 && (
            <div>
              <dt>Average time</dt>
              <dd>{speed} ms</dd>
            </div>
          )}
        </dl>
      )}
      {saved && <p className="pg-note">{saved}</p>}
      <div className="pg-actions">
        <button type="button" className="hp-button" onClick={onAgain}>
          Again
        </button>
        <Link to={`/brain-training/game/${suggested.id}`} className="hp-link">
          Next: {suggested.name}
        </Link>
        <Link to="/brain-training" className="hp-link">
          All games
        </Link>
      </div>
    </Page>
  );
}
