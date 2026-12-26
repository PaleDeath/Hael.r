import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import type { UserProgress } from '../../services/brain-training.service';
import { useArt } from '../field/art';
import Page, { Dots } from '../page/Page';
import { AREAS, gamesIn, type Area } from './games';
import { loadProgress } from './records';
import './brain-training.css';

/** Ids come from the service, which also awards them for signed-in people. */
const MARKS: [string, string, string][] = [
  ['first_score', 'First one', 'Finish a game'],
  ['perfect_accuracy', 'Not one wrong', 'Every answer right in a game'],
  ['score_master', 'A thousand', 'Score 1000 in one game'],
  ['speed_demon', 'Under 300', 'Average below 300 ms in Wait for it'],
  ['memory_streak', 'Five days of memory', 'A memory game five days running'],
  ['attention_master', 'Eye on the middle', 'Twenty-five games of Middle arrow'],
  ['cognitive_scholar', 'One hundred', 'Finish a hundred games'],
];

export default function BrainTrainingProgress() {
  const { isAuthenticated, loading } = useAuth();
  const [progress, setProgress] = useState<UserProgress | null | undefined>(undefined);
  useArt({ figure: 'brain', x: 0.54, scale: 1.1 });

  useEffect(() => {
    if (loading) return;
    let live = true;
    loadProgress(isAuthenticated).then((p) => live && setProgress(p));
    return () => {
      live = false;
    };
  }, [isAuthenticated, loading]);

  if (progress === undefined) return <Page name="Brain training progress">{null}</Page>;
  if (!progress) {
    return (
      <Page name="Brain training progress">
        <h1 className="pg-title">No games yet.</h1>
        <p className="hp-body">Play one and your scores, your best and what you have earned will be here.</p>
        <div className="pg-actions">
          <Link to="/brain-training" className="hp-button">
            Pick a game
          </Link>
        </div>
      </Page>
    );
  }

  const count = (id: string) => progress.gamesPlayedByType[id] ?? 0;
  const areas = (Object.keys(AREAS) as Area[]).map((area) => ({
    area,
    n: gamesIn(area).reduce((sum, g) => sum + count(g.id), 0),
  }));
  const most = Math.max(1, ...areas.map((a) => a.n));
  const minutes = Math.round(progress.totalPlayTime / 60);

  return (
    <Page name="Brain training progress">
      <h1 className="pg-title">
        {progress.totalGamesPlayed} {progress.totalGamesPlayed === 1 ? 'game' : 'games'}.
      </h1>
      <p className="hp-body">
        {minutes > 0 && `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} of play, and `}
        {progress.averageAccuracy}% of answers right.
      </p>
      <div className="pg-actions">
        <Link to="/brain-training" className="hp-button">
          Play something
        </Link>
      </div>

      <section className="pg-section">
        <h2 className="pg-h2">Where you spend it</h2>
        <ul className="bt-bars">
          {areas.map(({ area, n }) => (
            <li key={area}>
              <span>{AREAS[area].name}</span>
              <Dots value={(n / most) * 20} of={20} label={`${n} games`} />
              <span className="pg-row-side">{n}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="pg-section">
        <h2 className="pg-h2">Your best</h2>
        <ul className="pg-rows">
          {(Object.keys(AREAS) as Area[]).flatMap(gamesIn).filter((g) => count(g.id)).map((g) => (
            <li key={g.id}>
              <Link to={`/brain-training/game/${g.id}`} className="pg-row">
                <span className="pg-row-name">{g.name}</span>
                <span className="pg-row-side">
                  {progress.bestScoresByType[g.id] ?? 0} in {count(g.id)} {count(g.id) === 1 ? 'game' : 'games'}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="pg-section">
        <h2 className="pg-h2">Earned</h2>
        <ul className="bt-marks">
          {MARKS.map(([id, name, how]) => {
            const got = progress.achievements.includes(id);
            return (
              <li key={id} data-got={got || undefined}>
                <i aria-hidden />
                <span>
                  <b>{name}</b>
                  <span className="pg-note">
                    {how}
                    <span className="sr-only">{got ? ', earned' : ', not yet'}</span>
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </Page>
  );
}
