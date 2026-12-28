import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Minus, Plus } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { readLocalBrainSessions } from '../../services/brain-training-local.storage';
import { Dots } from '../page/Page';
import { AREAS, gamesIn, type Area, type Game } from './games';
import { dailySet } from './records';
import { areas, home, lengthOf, play, useProgress } from './library';
import { Training } from './Training';

interface RowProps {
  game: Game;
  number?: number;
  done?: boolean;
  best?: number;
  preview?: (area: Area | null) => void;
}

function GameRow({ game, number, done, best, preview }: RowProps) {
  return (
    <li>
      <Link to={play(game)} className="bt-game" onMouseEnter={() => preview?.(game.area)}
        onFocus={() => preview?.(game.area)} onBlur={() => preview?.(null)}>
        {number && (
          <span className="bt-index" data-done={done || undefined}>
            {done ? <><Check size={19} /><span className="sr-only">Completed</span></> : String(number).padStart(2, '0')}
          </span>
        )}
        <span className="bt-game-name">{game.name}</span>
        <span className="bt-meta">
          {number ? AREAS[game.area].name : best !== undefined ? `Best ${best}` : null}
          {(number || best !== undefined) && ' · '}{lengthOf(game)}
        </span>
        <ArrowUpRight size={21} strokeWidth={1.4} aria-hidden />
      </Link>
    </li>
  );
}

function Today() {
  const [area, preview] = useState<Area | null>(null);
  const [date, setDate] = useState(() => new Date());
  useEffect(() => {
    const midnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    const id = window.setTimeout(() => setDate(new Date()), Math.max(0, midnight.getTime() - Date.now()));
    return () => window.clearTimeout(id);
  }, [date]);
  const [sessions] = useState(readLocalBrainSessions);
  const { games, played, remaining, done } = dailySet(sessions, date);
  const next = remaining[0];
  return (
    <Training current="Today" figure={area ? AREAS[area].figure : 'puzzle'}>
      <section className="bt-today">
        <p className="hp-part">{date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <h1 className="pg-title">{next ? 'Today’s three' : 'Three played'}<span>.</span></h1>
        <ol className="bt-list" onMouseLeave={() => preview(null)}>
          {games.map((game, i) => <GameRow key={game.id} game={game} number={i + 1} done={played.has(game.id)} preview={preview} />)}
        </ol>
        <div className="pg-actions">
          <Link className="hp-button" to={next ? play(next) : home + '/progress'}>
            {next ? done ? 'Continue' : 'Start playing' : 'View progress'} <ArrowRight size={19} strokeWidth={1.6} />
          </Link>
          <span className="bt-complete">
            <Dots value={done} of={3} label={`${done} of 3 games complete`} />
            {done} of 3
          </span>
        </div>
      </section>
    </Training>
  );
}

function Library({ selected }: { selected: Area | null }) {
  const { progress, failed, retry } = useProgress();
  const [preview, setPreview] = useState<Area | null>(null);
  const area = preview ?? selected;
  const [, setSearch] = useSearchParams();
  return (
    <Training current="All games" figure={area ? AREAS[area].figure : 'puzzle'}>
      <section className="bt-library">
        <h1 className="hp-part">15 games</h1>
        <div onMouseLeave={() => setPreview(null)}>
          {areas.map((key, i) => {
            const open = key === selected;
            return (
              <section className="bt-group" key={key}>
                <h2>
                  <button type="button" className="bt-fold" aria-expanded={open} aria-controls={'games-' + key}
                    onMouseEnter={() => setPreview(key)} onFocus={() => setPreview(key)} onBlur={() => setPreview(null)}
                    onClick={() => setSearch({ area: open ? 'all' : key }, { replace: true })}>
                    <span className="bt-index">0{i + 1}</span>
                    {AREAS[key].name}
                    {open ? <Minus strokeWidth={1.4} /> : <Plus strokeWidth={1.4} />}
                  </button>
                </h2>
                <ul hidden={!open} id={'games-' + key} onMouseEnter={() => setPreview(null)}>
                  {open && gamesIn(key).map((game) => (
                    <GameRow key={game.id} game={game} best={progress?.bestScoresByType[game.id]} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        {failed && <p className="pg-note" role="status">Scores unavailable. <button className="hp-link" onClick={retry}>Try again</button></p>}
      </section>
    </Training>
  );
}

export default function BrainTrainingPage() {
  const [search] = useSearchParams();
  const selected = search.get('area');
  return selected === null ? <Today /> : <Library selected={areas.find((key) => key === selected) ?? null} />;
}
