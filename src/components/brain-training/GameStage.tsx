import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useArt } from '../field/art';
import Page, { Dots } from '../page/Page';
import Rosette from '../Rosette';
import { AREAS, type Game } from './games';
import { useGame, type Tally } from './useGame';
import './game-stage.css';

interface Props {
  game: Game;
  practice: boolean;
  startAt: number;
  intro: () => void;
  retry: () => void;
  begin: () => void;
  result: (tally: Tally, saved: string) => ReactNode;
}

function clock(seconds: number) {
  const s = Math.ceil(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Three ripples, one per beat. Only the numeral changes when motion is off.
const dial = Array.from({ length: 90 }, (_, i) => {
  const a = i * Math.PI / 45;
  return (
    <circle key={i} cx={90 * Math.sin(a)} cy={-90 * Math.cos(a)} r={i % 5 ? 0.56 : 1.08}
      style={{ animationDelay: `${i * 6 + (i % 4) * 12}ms` }} />
  );
});

export default function GameStage({ game, practice, startAt, intro, retry, begin, result }: Props) {
  const { phase, count, tally, round, left, level, next, mark, feedback, pause, resume, saved } = useGame(game, practice, startAt);
  const paused = phase === 'paused';
  const tried = practice && !!feedback;
  const stage = useRef<HTMLElement>(null);
  const pausedAction = useRef<HTMLButtonElement>(null);
  const practiceAction = useRef<HTMLButtonElement>(null);
  const number = Math.min(game.rounds ?? Infinity, tally.total + (feedback ? 0 : 1));
  const status = game.seconds ? clock(left) : `Round ${number} / ${game.rounds}`;
  // Keep the area drawing in place while rendering is suspended behind the puzzle.
  useArt(phase === 'done' ? null : { figure: AREAS[game.area].figure, alpha: 0, training: true });

  useLayoutEffect(() => {
    if (phase === 'done') return;
    const focus = paused ? pausedAction : tried ? practiceAction : stage;
    focus.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [phase, paused, tried, round]);

  useEffect(() => {
    if (phase === 'done') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat) return;
      if (practice) intro();
      else if (paused) resume();
      else pause();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, practice, paused, pause, resume, intro]);

  if (phase === 'done') return result(tally, saved);

  return (
    <Page name={game.name} width="full" art={false}>
      <div className="bt-play">
        <header className="bt-hud">
          <h1><Rosette compact petals={4} />{game.name}</h1>
          {practice ? (
            <button type="button" onClick={intro}><ArrowLeft size={18} /> Back</button>
          ) : paused ? (
            <button type="button" onClick={intro}><X size={18} /> End game</button>
          ) : (
            <button type="button" onClick={pause}><Pause size={17} fill="currentColor" /> Pause</button>
          )}
        </header>
        <div className="bt-meter">
          {practice ? <span>Practice · Unscored</span> : (
            <>
              <span role={game.seconds ? 'timer' : undefined}>{status}</span>
              <Dots value={game.seconds ? left / game.seconds * 20 : tally.total} of={game.rounds ?? 20}
                label={game.seconds ? `${Math.ceil(left)} seconds left` : `${tally.total} of ${game.rounds} done`} />
            </>
          )}
          <span>Level {level}</span>
          {!practice && <b>{tally.score} pts</b>}
        </div>

        <section className="bt-stage" ref={stage} tabIndex={-1} aria-label={game.name}>
          {phase === 'count' ? (
            <div className="bt-count" aria-live="assertive">
              <svg viewBox="-105 -105 210 210" aria-hidden>{dial}</svg>
              <span key={count}>{count}</span>
            </div>
          ) : paused ? (
            <div className="bt-paused">
              <h2 className="pg-title">Paused<span>.</span></h2>
              <p className="hp-body">{game.how}</p>
              <div className="pg-actions">
                <button type="button" className="hp-button" onClick={resume} ref={pausedAction}><Play size={17} fill="currentColor" /> Resume</button>
              </div>
              <p className="pg-note">Only finished games are saved.</p>
            </div>
          ) : (
            <>
              <div className="bt-round" key={round}>
                <game.Round level={level} mark={mark} skip={next} store={tally.store} />
              </div>
              <p className="bt-say" role="status" data-right={feedback?.right}>
                {feedback && <>
                  {feedback.right ? <Check size={20} /> : <X size={19} />}
                  {feedback.say || (feedback.right ? 'Right' : 'Not quite')}
                  {feedback.points > 0 && <b>+{feedback.points}</b>}
                </>}
              </p>
              {practice && (
                <div className="bt-practice">
                  {tried ? <>
                    <button type="button" className="hp-button" ref={practiceAction} onClick={begin}>Start game <Play size={15} fill="currentColor" /></button>
                    <button type="button" onClick={retry}><RotateCcw size={16} /> Try another</button>
                  </> : <button type="button" onClick={begin} className="pg-note">Skip to game <ArrowRight size={17} /></button>}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </Page>
  );
}
