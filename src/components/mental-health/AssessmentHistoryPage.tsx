import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useArt } from '../field/art';
import Page, { Loading } from '../page/Page';
import ConfirmModal from '../ui/ConfirmModal';
import { NAMES } from './analyzer';
import { CATEGORIES } from './questionLogic';
import { readHistory, removeCheckIn, type CheckIn } from './records';
import type { MentalHealthCategory } from './types';
import { dayOf, ymd } from './mood/records';
import { Topics } from './Results';
import './assessment.css';
import './history.css';

const date = (entry: CheckIn) => dayOf(entry.date) ?? new Date(entry.date);
const day = (entry: CheckIn) => date(entry).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const time = (entry: CheckIn) => date(entry).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const newCheckIn = <Link to="/assessment" state={{ checkIn: 'start' }} className="hp-button">Check in <ArrowRight size={19} /></Link>;

export default function AssessmentHistoryPage() {
  const { currentUser, loading } = useAuth();
  return <Page name="Past check-ins" art="short">
    <History key={currentUser?.uid} signedIn={!!currentUser} loading={loading} />
  </Page>;
}

function History({ signedIn, loading }: { signedIn: boolean; loading: boolean }) {
  const [history, setHistory] = useState<Awaited<ReturnType<typeof readHistory>>>();
  const historyDay = useLocation().state?.historyDay;
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const [topic, setTopic] = useState<MentalHealthCategory | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const entries = history?.entries ?? [];
  const entry = entries[index];
  const heading = useRef<HTMLHeadingElement>(null);
  const count = entries.length - index;
  useArt({ figure: 'canopy', x: 0.48, y: 0.04, scale: 1.05, short: true, progress: count });

  useEffect(() => {
    if (loading) return;
    let live = true;
    readHistory(signedIn).then(value => {
      if (!live) return;
      const selected = historyDay ? value.entries.findIndex(item => ymd(date(item)) === historyDay) : 0;
      setIndex(Math.max(0, selected));
      setHistory(value);
    });
    return () => { live = false; };
  }, [signedIn, loading, attempt, historyDay]);

  const select = (next: number) => {
    setIndex(next);
    setMessage('');
  };

  async function remove() {
    if (busy || !history) return;
    setBusy(true);
    const removed = await removeCheckIn(entry).catch(() => false);
    setBusy(false);
    setConfirm(false);
    if (!removed) return setMessage('We couldn’t delete that check-in. Please try again.');
    setHistory({ ...history, entries: entries.filter(item => item !== entry) });
    setIndex(Math.max(0, Math.min(index, entries.length - 2)));
    setMessage('Check-in deleted.');
    setTopic(null);
    requestAnimationFrame(() => heading.current?.focus());
  }

  if (!history || loading) return <Loading>Opening your check-ins…</Loading>;
  return <section className="ah">
    <p className="hp-part">Assessment history</p>
    <h1 className="pg-title" ref={heading} tabIndex={-1}>Past check-ins<span>.</span></h1>
    {history.failed && <p role="alert" className="pg-note ah-warning">
      Some account check-ins couldn’t load.{' '}
      <button className="hp-link" onClick={() => { select(0); setHistory(undefined); setAttempt(attempt + 1); }}>Try again</button>
    </p>}
    {entry ? <>
      <div className="ah-date">
        <div aria-live="polite" aria-atomic="true">
          <time dateTime={entry.date}>{day(entry)}</time>
          <p>{time(entry)} · {entry.cloud ? 'In your account' : 'On this device'}</p>
        </div>
        {entries.length > 1 && <div className="ah-arrows">
          <button aria-label="Previous check-in" disabled={count === 1} onClick={() => select(index + 1)}><ArrowLeft /></button>
          <button aria-label="Next check-in" disabled={!index} onClick={() => select(index - 1)}><ArrowRight /></button>
        </div>}
      </div>
      {entries.length > 1 && <Timeline {...{ entries, index, select }} />}
      <div className="ah-read">
        <h2 className="pg-h2">Your five topics</h2>
        <Topics entry={entry} previous={entries[index + 1]} open={topic} onToggle={c => setTopic(topic === c ? null : c)} />
      </div>
      <div className="pg-actions">
        {newCheckIn}
        <button type="button" className="hp-link" onClick={() => setConfirm(true)}>Delete this check-in</button>
      </div>
      <ConfirmModal isOpen={confirm} loading={busy} onClose={() => setConfirm(false)} onConfirm={remove}
        title="Delete this check-in?" confirmText="Delete it" cancelText="Keep it"
        message={`Your answers from ${day(entry)} at ${time(entry)} will be gone for good.`} />
    </> : <>
      {!history.failed && <p className="hp-body">After your first check-in, you can come back here to see how things change over time.</p>}
      <div className="pg-actions">{newCheckIn}</div>
    </>}
    <p className="pg-note" role="status">{message}</p>
  </section>;
}

interface TimelineProps {
  entries: CheckIn[];
  index: number;
  select: (index: number) => void;
}

function Timeline({ entries, index, select }: TimelineProps) {
  const start = Math.max(0, Math.min(index - 3, entries.length - 7));
  const window = entries.slice(start, start + 7).reverse();
  const current = useRef<HTMLButtonElement>(null);
  return <div className="ah-timeline">
    <div className="ah-chart" role="group" aria-label="Choose a check-in, oldest on the left">
      <div aria-hidden="true">{CATEGORIES.map(c => <span key={c}>{NAMES[c]}</span>)}</div>
      {window.map((item, i) => {
        const at = start + window.length - i - 1;
        const label = CATEGORIES.map(c => {
          const score = item.result.categories[c]?.score;
          return NAMES[c] + ' ' + (score === undefined ? 'unavailable' : Math.min(100, Math.round(score)));
        });
        return <button key={at} ref={index === at ? current : null} aria-pressed={at === index}
          aria-label={day(item) + ', ' + time(item) + '. ' + label.join(', ')}
          onClick={() => select(at)}
          onKeyDown={event => {
            const next = ({ ArrowLeft: at + 1, ArrowRight: at - 1, Home: entries.length - 1, End: 0 } as Record<string, number>)[event.key];
            if (next === undefined) return;
            event.preventDefault();
            select(Math.max(0, Math.min(entries.length - 1, next)));
            requestAnimationFrame(() => current.current?.focus({ preventScroll: true }));
          }}>
          {CATEGORIES.map(c => {
            const score = item.result.categories[c]?.score;
            const radius = 0.19 + 0.81 * Math.sqrt(Math.min(100, Math.max(0, score)) / 100);
            return <span key={c}>{score != null && <i style={{ transform: `scale(${radius})` }} />}</span>;
          })}
          <small>{date(item).getDate()}<br />{date(item).toLocaleString('en-GB', { month: 'short' })}</small>
        </button>;
      })}
    </div>
    <div className="ah-legend">
      <p>Bigger dots mean heavier days.</p>
      <label>{entries.length - index} of {entries.length} <ChevronDown size={17} />
        <select aria-label="Jump to a check-in" value={index} onChange={e => select(Number(e.target.value))}>
          {entries.map((item, i) => <option key={i} value={i}>{day(item)} · {time(item)}</option>)}
        </select>
      </label>
    </div>
  </div>;
}
