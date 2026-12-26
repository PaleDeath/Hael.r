import { useState } from 'react';
import { WEATHER, weatherAt } from '../../../utils/weather';
import { dayOf, daysBetween, type Mood } from './records';

const DAYS = 35;
const [W, H, PAD] = [700, 250, 16];

const x = (daysAgo: number) => W - PAD - (daysAgo / (DAYS - 1)) * (W - PAD * 2);
const y = (mood: number) => H - PAD - ((mood - 1) / 9) * (H - PAD * 2);

/** One dot a day, clearer days higher up. Choosing a dot reads that day back. */
export default function MoodLine({ entries }: { entries: Mood[] }) {
  const now = new Date();
  const seen = entries
    .map((e) => ({ e, ago: daysBetween(dayOf(e.date)!, now) }))
    .filter(({ ago }) => ago >= 0 && ago < DAYS)
    .reverse();
  const [chosen, setChosen] = useState<string | null>(null);
  const day = seen.find(({ e }) => e.id === chosen)?.e ?? seen[seen.length - 1]?.e;
  if (!day) return <p className="pg-note">Nothing in this stretch. Today would be a good first dot.</p>;

  // Lines join days up to three apart. A longer gap is left open.
  const path = seen
    .map(({ e, ago }, i) => `${i && seen[i - 1].ago - ago <= 3 ? 'L' : 'M'}${x(ago).toFixed(1)} ${y(e.mood).toFixed(1)}`)
    .join('');

  const details = [
    day.energy ? `Energy ${day.energy} of 10` : '',
    day.sleep ? `${day.sleep} hours of sleep` : '',
    [...day.activities, ...day.tags].join(', '),
  ].filter(Boolean);

  return (
    <div className="ml">
      <div className="ml-chart">
        <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
          {WEATHER.map((w) => (
            <line key={w.word} x1={0} x2={W} y1={y(w.score)} y2={y(w.score)} className="ml-rule" />
          ))}
          <path d={path} className="ml-path" pathLength={1} />
        </svg>
        {seen.map(({ e, ago }) => (
          <button
            key={e.id}
            type="button"
            className="ml-dot"
            aria-pressed={e.id === day.id}
            aria-label={`${dayOf(e.date)!.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}: ${WEATHER[weatherAt(e.mood)].word}`}
            style={{ left: `${(x(ago) / W) * 100}%`, top: `${(y(e.mood) / H) * 100}%` }}
            onClick={() => setChosen(e.id)}
            onMouseEnter={() => setChosen(e.id)}
          />
        ))}
      </div>
      <p className="ml-axis" aria-hidden>
        <span>Five weeks ago</span>
        <span>Today</span>
      </p>
      <div className="ml-day" aria-live="polite">
        <p>
          <b>{WEATHER[weatherAt(day.mood)].word}</b>{' '}
          {dayOf(day.date)!.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        {details.length > 0 && <p className="pg-note">{details.join(' · ')}</p>}
        {day.notes && <p className="ml-note">{day.notes}</p>}
      </div>
    </div>
  );
}
