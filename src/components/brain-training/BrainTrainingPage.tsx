import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import type { UserProgress } from '../../services/brain-training.service';
import { readLocalBrainSessions } from '../../services/brain-training-local.storage';
import { useArt } from '../field/art';
import type { Figure } from '../field/figures';
import { ymd } from '../mental-health/mood/records';
import Page from '../page/Page';
import { AREAS, gamesIn, todaysThree, type Area, type Game } from './games';
import { loadProgress, whenOf } from './records';
import './brain-training.css';

export default function BrainTrainingPage() {
  const { isAuthenticated, loading } = useAuth();
  const [progress, setProgress] = useState<UserProgress | null>(null);
  const [figure, setFigure] = useState<Figure>('brain');
  const [played] = useState(() => {
    const today = ymd(new Date());
    return new Set(readLocalBrainSessions().filter((s) => ymd(whenOf(s)) === today).map((s) => s.gameType));
  });
  useArt({ figure, x: 0.57, scale: figure === 'brain' ? 1.08 : 1 });

  useEffect(() => {
    if (loading) return;
    let live = true;
    loadProgress(isAuthenticated).then((p) => live && setProgress(p));
    return () => {
      live = false;
    };
  }, [isAuthenticated, loading]);

  const three = todaysThree();
  const next = three.find((g) => !played.has(g.id));

  const row = (g: Game, side: string) => (
    <li key={g.id}>
      <Link
        to={`/brain-training/game/${g.id}`}
        className="pg-row"
        onMouseEnter={() => setFigure(AREAS[g.area].figure)}
        onFocus={() => setFigure(AREAS[g.area].figure)}
      >
        <span className="pg-row-name">{g.name}</span>
        <span className="pg-row-side">{side}</span>
      </Link>
    </li>
  );

  return (
    <Page name="Brain training">
      <h1 className="pg-title">Wake it up.</h1>
      <p className="hp-body">
        Fifteen small games, a minute or two each. Three are picked for you every day. All of them are free, always.
      </p>
      <section className="pg-section" onMouseLeave={() => setFigure('brain')}>
        <h2 className="pg-h2">{next ? 'Today’s three' : 'Today’s three, done.'}</h2>
        <ul className="pg-rows">{three.map((g) => row(g, played.has(g.id) ? 'Done' : AREAS[g.area].name))}</ul>
        <div className="pg-actions">
          {next && (
            <Link to={`/brain-training/game/${next.id}`} className="hp-button">
              {played.size ? 'Play the next one' : 'Play the first one'}
            </Link>
          )}
          <Link to="/brain-training/progress" className="hp-link">
            Your progress
          </Link>
        </div>
      </section>

      {(Object.keys(AREAS) as Area[]).map((area) => (
        <section key={area} className="pg-section bt-group" onMouseLeave={() => setFigure('brain')}>
          <h2 className="pg-h2">{AREAS[area].name}</h2>
          <ul className="pg-rows">
            {gamesIn(area).map((g) => {
              const best = progress?.bestScoresByType[g.id];
              return row(g, best ? `Best ${best}` : g.seconds ? `${g.seconds} sec` : `${g.rounds} rounds`);
            })}
          </ul>
        </section>
      ))}

      <p className="pg-section pg-note bt-honest">
        What the research says: practice makes you better at the games. Whether it carries over to the rest of life is still
        argued about. Play because it is a good few minutes, and because it is nice to beat yesterday.
      </p>
    </Page>
  );
}
