import { useState } from 'react';
import { Loading } from '../../page/Page';
import { ArrowRight } from 'lucide-react';
import { dayOf, daysBetween } from '../mood/records';
import { perDay, type Sat } from './records';

interface Props {
  initialDay?: string;
  sat: Sat[] | null;
  failed: boolean;
  retry: () => void;
  choose: () => void;
}

const count = 28;
const time = (minutes: number) => {
  const rounded = Math.round(minutes);
  return `${rounded} ${rounded === 1 ? 'minute' : 'minutes'}`;
};

export default function PracticeHistory({ sat, failed, retry, choose, initialDay }: Props) {
  const [choice, setSelected] = useState<number | null>(() => {
    const date = initialDay && dayOf(initialDay);
    if (!date) return null;
    const offset = daysBetween(date, new Date());
    return offset >= 0 && offset < count ? count - 1 - offset : null;
  });
  if (failed) return (
    <section className="md-history">
      <p role="alert">We couldn’t load your history.</p>
      <button type="button" className="hp-link" onClick={retry}>Try again</button>
    </section>
  );
  if (!sat) return <Loading>Loading your history…</Loading>;
  if (!sat.length) return (
    <section className="md-history">
      <p className="hp-part">Your practice</p>
      <h1 className="pg-title">No sessions yet<span>.</span></h1>
      <p className="hp-body">Sit for a minute or more and your time will appear here.</p>
      <div className="pg-actions">
        <button type="button" className="hp-button" onClick={choose}>Choose a session <ArrowRight size={18} /></button>
      </div>
    </section>
  );

  const now = new Date();
  const days = perDay(sat, count, now);
  const last = daysBetween(sat[0].date, now);
  const selected = choice ?? (last >= 0 && last < count ? count - 1 - last : count - 1);
  const total = sat.reduce((sum, s) => sum + s.minutes, 0);
  const date = (i: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - (count - 1 - i));
  const day = (i: number) => i === count - 1 ? 'Today' :
    date(i).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const label = (i: number) => `${day(i)} · ${days[i] ? time(days[i]) : 'No sessions'}`;
  const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

  return (
    <section className="md-history">
      <p className="hp-part">
        Across {sat.length === 1 ? 'one session' : `${sat.length} sessions`}
        {last >= count && ` · Last on ${sat[0].date.toLocaleDateString('en-GB', { dateStyle: 'medium' })}`}
      </p>
      <h1 className="pg-title">{time(total)}<span>.</span></h1>
      <h2 id="md-weeks">The last four weeks</h2>
      <p className="pg-note" aria-live="polite">{label(selected)}</p>
      <div className="md-days" role="group" aria-labelledby="md-weeks" onKeyDown={(e) => {
        const by = offsets[e.key];
        if (!by) return;
        e.preventDefault();
        const next = selected + by;
        if (next < 0 || next >= count) return;
        setSelected(next);
        e.currentTarget.querySelectorAll('button')[next].focus();
      }}>
        {days.slice(0, 7).map((_, i) => (
          <span key={i} aria-hidden>{date(i).toLocaleDateString('en-GB', { weekday: 'short' })}</span>
        ))}
        {days.map((minutes, i) => (
          <button type="button" key={i} tabIndex={i === selected ? 0 : -1} onClick={() => setSelected(i)} aria-pressed={i === selected}
            data-on={!!minutes || undefined} aria-label={label(i)}>
            <i style={{ '--size': minutes ? Math.min(1, 0.42 + Math.sqrt(minutes / 40) * 0.58) : 0.2 } as React.CSSProperties} />
          </button>
        ))}
      </div>
    </section>
  );
}
