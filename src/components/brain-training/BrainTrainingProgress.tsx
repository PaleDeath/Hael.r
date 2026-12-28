import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { UserProgress } from '../../services/brain-training.service';
import { Dots, Loading } from '../page/Page';
import { AREAS, GAMES, gamesIn, type Area } from './games';
import { areas, catalogue, home, play, useProgress } from './library';
import { Training } from './Training';
import './progress.css';

/** Ids come from the service, which also awards them for signed-in people. */
const MARKS: [string, string, string][] = [
  ['first_score', 'First one', 'Finish a game'],
  ['perfect_accuracy', 'Every one right', 'Finish a game with 100% accuracy'],
  ['score_master', 'A thousand', 'Score 1000 in one game'],
  ['speed_demon', 'Under 300', 'Average below 300 ms in Wait for it'],
  ['memory_streak', 'Five days of memory', 'A memory game five days running'],
  ['attention_master', 'Eye on the middle', 'Twenty-five games of Middle arrow'],
  ['cognitive_scholar', 'One hundred', 'Finish a hundred games'],
];

function totalTime(seconds: number) {
  if (seconds < 60) return `${seconds} sec`;
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

function Summary({ progress }: { progress: UserProgress }) {
  const [peek, setPeek] = useState<Area | null>(null);
  const count = (id: string) => progress.gamesPlayedByType[id] ?? 0;
  const played = GAMES.filter((g) => count(g.id) > 0);
  const spread = areas.map((area) => ({
    area,
    n: gamesIn(area).reduce((sum, g) => sum + count(g.id), 0),
  }));
  const most = Math.max(15, ...spread.map((a) => a.n));
  const earned = MARKS.filter(([id]) => progress.achievements.includes(id)).length;

  return (
    <Training current="Progress" name="Brain training progress" figure={peek ? AREAS[peek].figure : 'brain'}>
      <section className="bt-progress">
        <h1 className="pg-title">{progress.totalGamesPlayed} {progress.totalGamesPlayed === 1 ? 'game' : 'games'}<span>.</span></h1>
        <dl className="bt-results">
          <div><dt>Play time</dt><dd>{totalTime(progress.totalPlayTime)}</dd></div>
          <div><dt>Accuracy</dt><dd>{Math.round(progress.averageAccuracy)}%</dd></div>
          <div><dt>Points</dt><dd>{progress.totalScore.toLocaleString()}</dd></div>
        </dl>
        <h2>Games by area</h2>
        <ul className="bt-spread" onMouseLeave={() => setPeek(null)}>
          {spread.map(({ area, n }) => (
            <li key={area}>
              <Link to={catalogue(area)} onMouseEnter={() => setPeek(area)} onFocus={() => setPeek(area)} onBlur={() => setPeek(null)}>
                {AREAS[area].name}
                <Dots value={n ? Math.max(1, n / most * 15) : 0} of={15} label={`${n} played`} />
                <span aria-hidden>{n}</span>
                <ArrowUpRight size={17} aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <details>
          <summary>Best scores <span>{played.length} of {GAMES.length} games</span><ChevronDown size={19} /></summary>
          <ul onMouseLeave={() => setPeek(null)}>
            {played.map((g) => (
              <li key={g.id}>
                <Link className="bt-best" to={play(g)} onMouseEnter={() => setPeek(g.area)} onFocus={() => setPeek(g.area)} onBlur={() => setPeek(null)}>
                  {g.name}
                  <span>{count(g.id)} {count(g.id) === 1 ? 'game' : 'games'}</span>
                  <b>{progress.bestScoresByType[g.id] ?? 0}</b>
                  <ArrowUpRight size={17} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </details>
        <details>
          <summary>Milestones <span>{earned} of {MARKS.length} earned</span><ChevronDown size={19} /></summary>
          <ul className="bt-marks">
            {MARKS.map(([id, name, how]) => {
              const got = progress.achievements.includes(id);
              return (
                <li key={id}>
                  <i aria-hidden>{got && <Check size={16} />}</i>
                  <div>
                    <b>{name}</b>
                    <span className="sr-only">{got ? ' earned' : ' not yet earned'}</span>
                    <p className="pg-note">{how}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </details>
      </section>
    </Training>
  );
}

export default function BrainTrainingProgress() {
  const { progress, failed, retry } = useProgress();
  if (progress) return <Summary progress={progress} />;
  return (
    <Training current="Progress" name="Brain training progress" figure="brain">
      <section>
        {failed ? <>
          <p role="alert" className="hp-body">We couldn’t load your scores.</p>
          <button className="hp-link" type="button" onClick={retry}>Try again</button>
        </> : progress === undefined ? <Loading>Loading scores…</Loading> : <>
          <h1 className="pg-title">No games yet<span>.</span></h1>
          <p className="hp-body">Finish a game to see your scores here. Practice rounds don’t count.</p>
          <div className="pg-actions">
            <Link to={home} className="hp-button">See today’s three <ArrowRight size={18} /></Link>
          </div>
        </>}
      </section>
    </Training>
  );
}
