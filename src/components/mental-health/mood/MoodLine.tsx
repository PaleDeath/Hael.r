import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { WEATHER, weatherAt } from '../../../utils/weather';
import { DayNotes } from './MoodDetails';
import { dayOf, daysBetween, pattern, ymd, type Mood } from './records';

const dateText = (date: string) => dayOf(date)!.toLocaleDateString('en-GB', {
  weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
});
const y = (mood: number) => 100 - ((mood - 1) / 9) * 100;

interface Props {
  entries: Mood[];
  day: Mood;
  onChoose: (entry: Mood) => void;
}

/** One column per calendar day. The arrows also reach entries outside the current window. */
export default function MoodLine({ entries, day, onChoose }: Props) {
  const now = new Date();
  const [span, setSpan] = useState(7);
  const currentDot = useRef<HTMLButtonElement>(null);
  const index = entries.indexOf(day);
  const offset = Math.floor(daysBetween(dayOf(day.date)!, now) / span) * span;
  const dates = Array.from({ length: span }, (_, i) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset - (span - 1) + i),
  );
  const byDate = new Map(entries.map((e) => [e.date, e]));
  const days = dates.map((d) => byDate.get(ymd(d)));
  const word = WEATHER[weatherAt(day.mood)].word;
  const found = pattern(entries);
  let last = -Infinity;
  const path = days.map((entry, i) => {
    if (!entry) return '';
    const command = i - last <= 3 ? 'L' : 'M';
    last = i;
    return `${command}${((i + 0.5) / span) * 100} ${y(entry.mood)}`;
  }).join('');

  return (
    <section className="ml">
      <div className="ml-head">
        <div aria-live="polite" aria-atomic="true">
          <time className="hp-part" dateTime={day.date}>{dateText(day.date)}</time>
          <h1 className="pg-title">{word}<span>.</span></h1>
        </div>
        <div className="ml-skip">
          <button type="button" aria-label="Previous entry" disabled={index === entries.length - 1}
            onClick={() => onChoose(entries[index + 1])}><ArrowLeft size={23} strokeWidth={1.4} /></button>
          <button type="button" aria-label="Next entry" disabled={!index}
            onClick={() => onChoose(entries[index - 1])}><ArrowRight size={23} strokeWidth={1.4} /></button>
        </div>
      </div>
      <div className="ml-range">
        <p>{entries.length === 1 ? '1 day logged' : `${entries.length} days logged`}</p>
        {[7, 35].map((n) => (
          <button key={n} type="button" aria-pressed={span === n} onClick={() => setSpan(n)}>
            {n === 7 ? 'Week' : '5 weeks'}
          </button>
        ))}
      </div>
      <div className="ml-chart" data-dense={span === 35 || undefined} role="group" aria-label="Mood by day, clearer days higher up">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          {WEATHER.map((w) => <line key={w.word} x1="0" x2="100" y1={y(w.score)} y2={y(w.score)} />)}
          <path d={path} />
        </svg>
        {days.map((entry, i) => !entry ? <span key={i} /> : (
          <button key={i} type="button" className="ml-dot" aria-pressed={entry === day}
            ref={entry === day ? currentDot : null} tabIndex={entry === day ? 0 : -1}
            aria-label={`${dateText(entry.date)}, ${WEATHER[weatherAt(entry.mood)].word}`}
            aria-keyshortcuts="ArrowLeft ArrowRight"
            onKeyDown={(event) => {
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
              event.preventDefault();
              const next = entries[index + (event.key === 'ArrowLeft' ? 1 : -1)];
              if (!next) return;
              onChoose(next);
              requestAnimationFrame(() => currentDot.current?.focus({ preventScroll: true }));
            }}
            onClick={() => onChoose(entry)} style={{ '--level': `${y(entry.mood)}%` } as React.CSSProperties} />
        ))}
      </div>
      <div className="ml-axis" aria-hidden>
        {span === 7 ? dates.map((d) => <span key={ymd(d)}>{d.toLocaleDateString('en-GB', { weekday: 'short' })}</span>)
          : [dates[0], dates[span - 1]].map((d) => <span key={ymd(d)}>{d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>)}
      </div>
      <DayNotes day={day} />
      {entries.length === 1 && <p className="pg-note ml-first">Your first day is here. A dot appears each day you log a mood.</p>}
      {found && <p className="mo-found">{found}</p>}
    </section>
  );
}
