import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock3, Keyboard, Layers, Play, RotateCcw, Target } from 'lucide-react';
import { Link } from 'react-router-dom';
import { readLocalBrainSessions } from '../../services/brain-training-local.storage';
import { AREAS, type Game } from './games';
import { dailySet } from './records';
import { catalogue, home, lengthOf, play } from './library';
import { Training } from './Training';
import { averageSpeed, type Tally } from './useGame';
import GameStage from './GameStage';

type Mode = 'intro' | 'practice' | 'game';

export default function GameFrame({ game }: { game: Game }) {
  const [mode, setMode] = useState<Mode>('intro');
  const [run, setRun] = useState(0);
  const [history, setHistory] = useState(() => readLocalBrainSessions().filter((s) => s.gameType === game.id));
  const best = Math.max(0, ...history.map((s) => s.score));
  const startAt = Math.max(1, (history[history.length - 1]?.level ?? 1) - 2);
  const area = AREAS[game.area];

  const start = (to: Mode) => {
    window.scrollTo(0, 0);
    setMode(to);
    setRun((n) => n + 1);
    setHistory(readLocalBrainSessions().filter((s) => s.gameType === game.id));
  };

  if (mode === 'intro') return (
    <Training name={game.name} figure={area.figure}>
      <Link to={catalogue(game.area)} className="bt-back"><ArrowLeft size={18} /> All games</Link>
      <section className="bt-intro">
        <p className="hp-part">{area.name}</p>
        <h1 className="pg-title">{game.name}<span>.</span></h1>
        <p className="hp-body">{game.how}</p>
        <div className="bt-facts">
          <span>{game.seconds ? <Clock3 size={18} /> : <Layers size={18} />}{lengthOf(game)}</span>
          <span>Level {startAt}</span>
          {history.length > 0 && <span>Best {best}</span>}
        </div>
        <div className="pg-actions">
          <button className="hp-button" type="button" onClick={() => start('game')}>
            <Play size={16} fill="currentColor" /> Start game
          </button>
          <button className="bt-try" type="button" onClick={() => start('practice')}>
            <Target size={19} strokeWidth={1.5} /> Try a round
          </button>
        </div>
        {game.keys && <p className="bt-keys pg-note"><Keyboard size={18} strokeWidth={1.4} /> {game.keys}</p>}
      </section>
    </Training>
  );

  return (
    <GameStage key={run} game={game} practice={mode === 'practice'} startAt={startAt}
      intro={() => start('intro')} retry={() => start('practice')} begin={() => start('game')}
      result={(tally, saved) => (
        <Result game={game} tally={tally} saved={saved} best={history.length ? best : null} again={() => start('game')} />
      )} />
  );
}

interface ResultProps {
  game: Game;
  tally: Tally;
  saved: string;
  best: number | null;
  again: () => void;
}

function Result({ game, tally: t, saved, best, again }: ResultProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);
  const speed = averageSpeed(t);
  const next = dailySet(readLocalBrainSessions()).remaining.find((g) => g.id !== game.id);
  const title = !t.total ? 'Time’s up' : game.id === 'reaction-time' && speed ? `${speed} ms` : `${t.score} points`;
  const comparison = best === null ? '' : t.score > best ? 'A new best on this device.' :
    t.score === best ? 'You matched your best.' : `Your best here is ${best}.`;

  return (
    <Training name={game.name} figure={AREAS[game.area].figure}>
      <Link to={home} className="bt-back"><ArrowLeft size={18} /> Brain training</Link>
      <section className="bt-finish">
        <p className="hp-part">{game.name}</p>
        <h1 className="pg-title" ref={heading} tabIndex={-1}>{title}<span>.</span></h1>
        <p className="hp-body">
          {t.total ? `${t.right} of ${t.total} right. ${comparison}` : 'No answers this time. You can try a round at your own pace.'}
        </p>
        {t.total > 0 && (
          <dl className="bt-results">
            <div><dt>Accuracy</dt><dd>{Math.round(t.right / t.total * 100)}%</dd></div>
            {speed > 0 && game.id === 'reaction-time'
              ? <div><dt>Score</dt><dd>{t.score}</dd></div>
              : <div><dt>Level</dt><dd>{t.top}</dd></div>}
            {speed > 0 && game.id !== 'reaction-time'
              ? <div><dt>Average</dt><dd>{speed} ms</dd></div>
              : <div><dt>Best score</dt><dd>{Math.max(t.score, best ?? 0)}</dd></div>}
          </dl>
        )}
        <div className="pg-actions">
          <button className="hp-button" type="button" onClick={again}><RotateCcw size={17} /> Play again</button>
          <Link className="bt-next" to={next ? play(next) : home + '/progress'}>
            {next ? `Next · ${next.name}` : 'View progress'} <ArrowRight size={18} />
          </Link>
        </div>
        <p role="status" className="pg-note">{saved}</p>
      </section>
    </Training>
  );
}
