import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { WEATHER, weatherAt } from '../../utils/weather';
import { useArt } from '../field/art';
import { ymd } from '../mental-health/mood/records';
import Page, { Loading } from '../page/Page';
import { active, readActivity, type Day } from './activity';
import './dashboard.css';

const plural = (n: number, noun: string) => n + ' ' + noun + (n === 1 ? '' : 's');
const label = (date: Date, year = false) => date.toLocaleDateString('en-GB', {
  day: 'numeric', month: 'short', year: year ? 'numeric' : undefined,
});
const mood = (n: number) => WEATHER[weatherAt(n)].word;

export default function Dashboard() {
  const { currentUser, loading } = useAuth();
  return <Page name="Dashboard" art="short">
    <Week key={currentUser?.uid} uid={currentUser?.uid} loading={loading} />
  </Page>;
}

function Week({ uid, loading }: { uid?: string; loading: boolean }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof readActivity>>>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  useArt({ figure: 'orrery', x: 0.47, y: 0.025, short: true, progress: selected === null ? 0 : selected + 1 });

  useEffect(() => {
    if (loading) return;
    let live = true;
    setFailed(false);
    setData(undefined);
    readActivity(uid).then(result => { if (live) setData(result); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [uid, loading, attempt]);

  function move(n: number) {
    setOffset(n);
    setSelected(null);
  }

  const week = data?.days.slice(-7 - offset, offset ? -offset : undefined);
  const day = selected === null ? null : week?.[selected];
  const retry = <button className="hp-link" onClick={() => setAttempt(attempt + 1)}>Try again</button>;

  return <section className="db">
    <p className="hp-part">Recent activity</p>
    <h1 className="pg-title">Your week<span>.</span></h1>
    {loading || (!failed && !week) ? <Loading>Gathering your week…</Loading> :
      failed || !week ? <p className="pg-note" role="alert">We couldn’t open your week. {retry}</p> : <>
        <div className="db-week">
          <h2 aria-live="polite">{label(week[0].date, week[0].date.getFullYear() !== week[6].date.getFullYear())} – {label(week[6].date, true)}</h2>
          <button aria-label="Previous week" disabled={offset >= 21} onClick={() => move(offset + 7)}><ArrowLeft /></button>
          <button aria-label="Next week" disabled={!offset} onClick={() => move(offset - 7)}><ArrowRight /></button>
        </div>
        <div className="db-calendar" role="group" aria-label="Choose a day to see the details">
          {week.map((d, i) => <button key={i} aria-pressed={i === selected} aria-current={!offset && i === 6 ? 'date' : undefined}
            aria-label={label(d.date) + (active(d) ? ', activity recorded' : ', no activity shown')}
            onClick={() => setSelected(selected === i ? null : i)}>
            <span>{d.date.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
            <time dateTime={ymd(d.date)}>{d.date.getDate()}</time>
            <i data-active={active(d) || undefined} />
          </button>)}
        </div>
        <div className="db-heading">
          <h2 aria-live="polite">{day ? day.date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
            : offset ? 'That week' : 'Last seven days'}</h2>
          {day ? <button className="hp-link" onClick={() => setSelected(null)}>Whole week</button> :
            offset ? <button className="hp-link" onClick={() => move(0)}>Back to today</button> : <span>Choose a day above</span>}
        </div>
        <Summary days={day ? [day] : week} />
        {data?.limited && <p className="pg-note">Only 500 games were loaded. Some may be missing.</p>}
        {data?.missing && <p className="pg-note db-warning" role="alert">
          Some account activity couldn’t load ({data.missing}). You may only see what’s on this device. {retry}
        </p>}
        <div className="db-foot">
          <p className="pg-note">{uid ? 'Recent activity from your account and this device.' : 'Showing activity saved on this device.'}</p>
          <Link to={uid ? '/profile' : '/login'} state={{ from: '/dashboard' }} className="hp-link">{uid ? 'Profile' : 'Sign in'}</Link>
        </div>
      </>}
  </section>;
}

function Summary({ days }: { days: Day[] }) {
  const single = days.length === 1;
  const moods = days.flatMap(d => d.mood == null ? [] : [d.mood]);
  const checks = days.reduce((n, d) => n + d.checks, 0);
  const minutes = days.reduce((n, d) => n + d.minutes, 0);
  const games = days.reduce((n, d) => n + d.games, 0);
  // A week opens its most recent entry for each tool. Picking one day narrows all three.
  const recent = [...days].reverse();
  const lastMood = recent.find(d => d.mood != null);
  const lastCheck = recent.find(d => d.checks);
  const lastSession = recent.find(d => d.minutes);
  const rows = [
    { title: 'Mood', to: '/mood-tracker', text: moods.length ? single ? mood(moods[0]) : plural(moods.length, 'day') : 'Log a mood',
      state: lastMood && { historyDay: ymd(lastMood.date) }, value: (d: Day) => d.mood },
    { title: 'Assessment', to: checks ? '/assessment-history' : '/assessment', text: checks ? plural(checks, 'check-in') : 'Check in',
      state: lastCheck && { historyDay: ymd(lastCheck.date) }, value: (d: Day) => d.checks },
    { title: 'Meditation', to: '/meditation', text: minutes ? +minutes.toFixed(1) + ' min' : 'Find a session',
      state: lastSession && { historyDay: ymd(lastSession.date) }, value: (d: Day) => d.minutes },
    { title: 'Brain training', to: games ? '/brain-training/progress' : '/brain-training',
      text: games ? plural(games, 'game') : 'Choose a game', value: (d: Day) => d.games },
  ];
  return <ul className="db-rows pg-rows">
    {rows.map(({ title, text, to, state, value: mark }) => <li key={title}>
      <Link to={to} state={state}>
        <span className="pg-row-name">{title}</span>
        {!single && <span className="db-marks" aria-hidden="true">
          {days.map((d, j) => {
            const value = mark(d);
            return <i key={j} data-on={!!value || undefined}
              style={title === 'Mood' && value ? { transform: `translateY(${(5 - value) * 2}px)` } : undefined} />;
          })}
        </span>}
        <span>{text}</span><ArrowUpRight aria-hidden size={20} strokeWidth={1.45} />
      </Link>
    </li>)}
  </ul>;
}
