import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, PencilLine, Plus } from 'lucide-react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import { useAuth } from '../../../contexts/AuthContext';
import { prefersReducedMotion } from '../../../utils/motion';
import { WEATHER, weatherAt } from '../../../utils/weather';
import { pulseArt, useArt } from '../../field/art';
import MoodScale from '../../page/MoodScale';
import Page, { Loading } from '../../page/Page';
import MoodDetails, { DayNotes } from './MoodDetails';
import MoodLine from './MoodLine';
import { dayOf, daysBetween, detailsOf, hasDetails, loadMoods, NO_EXTRAS, saveMood, ymd, type Mood } from './records';
import './mood.css';

const descriptions = ['Overwhelmed or on edge.', 'Low or worn out.', 'Somewhere in the middle.', 'A little lighter.', 'Content or at ease.'];

function since(entries: Mood[], today: Mood): string {
  const before = entries.find((e) => e.date < today.date);
  if (!before) return 'Your first entry. You can change it any time today.';
  const days = daysBetween(dayOf(before.date)!, new Date());
  const when = days === 1 ? 'Yesterday' : `${days} days ago`;
  const previous = WEATHER[weatherAt(before.mood)].word;
  return `${when} you chose ${previous}${weatherAt(today.mood) === weatherAt(before.mood) ? ' too' : ''}.`;
}

export default function MoodTracker() {
  const { isAuthenticated, loading } = useAuth();
  const { state } = useLocation();
  // Browser history retains link state across reloads. Only a new visit brings a draft.
  const carried = useNavigationType() === 'PUSH' ? state?.mood : undefined;
  const [entries, setEntries] = useState<Mood[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useArt(entries ? null : { figure: WEATHER[weatherAt(carried ?? 5)].figure, x: 0.47 });

  useEffect(() => {
    if (loading) return;
    let live = true;
    setFailed(false);
    setEntries(null);
    loadMoods(isAuthenticated).then(
      (all) => { if (live) setEntries(all); },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
  }, [isAuthenticated, loading, attempt]);

  return (
    <Page name="Mood">
      {entries && !loading ? (
        <Journal initial={entries} carried={carried} signedIn={isAuthenticated} />
      ) : failed ? (
        <section>
          <p className="pg-error" role="alert">We couldn’t load your mood log.</p>
          <button type="button" className="hp-link" onClick={() => setAttempt(attempt + 1)}>Try again</button>
        </section>
      ) : <Loading>Opening your mood log…</Loading>}
    </Page>
  );
}

type Mode = 'choose' | 'details' | 'saved';

function Journal({ initial, carried, signedIn }: { initial: Mood[]; carried?: number; signedIn: boolean }) {
  const [entries, setEntries] = useState(initial);
  const date = new Date();
  const today = entries.find((e) => e.date === ymd(date));
  const [at, setAt] = useState(() => weatherAt(carried ?? today?.mood ?? 5));
  const [draft, setDraft] = useState(() => today ? detailsOf(today) : NO_EXTRAS);
  const [mode, setMode] = useState<Mode>(today && !carried ? 'saved' : 'choose');
  const historyDay = useLocation().state?.historyDay;
  const [history, setHistory] = useState(!!historyDay);
  const [selected, setSelected] = useState(entries.find(e => e.date === historyDay)?.date ?? entries[0]?.date);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const body = useRef<HTMLDivElement>(null);

  const day = entries.find((e) => e.date === selected) ?? entries[0];
  const shown = history && day ? weatherAt(day.mood) : at;
  const details = hasDetails(draft);
  const saved = mode === 'saved' && today;
  const heavyRun = entries.length >= 3 && entries.slice(0, 3).every((e) => e.mood <= 3);
  const panel = history ? 'history' : mode;
  useArt({ figure: WEATHER[shown].figure, x: 0.47, y: 0.04, scale: 0.98, unrest: [1, 0.25, 0.1, 0, 0][shown] });

  useEffect(() => {
    window.scrollTo(0, 0);
    body.current?.focus({ preventScroll: true });
  }, [panel]);

  const cancel = () => {
    setAt(weatherAt(today?.mood ?? 5));
    setDraft(today ? detailsOf(today) : NO_EXTRAS);
    setMode(today ? 'saved' : 'choose');
    setError('');
  };

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      // Editing a note on an older, ten-point entry keeps the original score.
      const score = today && weatherAt(today.mood) === at ? today.mood : WEATHER[at].score;
      const entry = await saveMood(score, draft, today, signedIn);
      if (!entry) throw new Error('No entry saved');
      setEntries([entry, ...entries.filter((e) => e.date !== entry.date)]);
      setSelected(entry.date);
      setMode('saved');
      if (!prefersReducedMotion()) pulseArt();
    } catch {
      setError('We couldn’t save this. Your changes are still here. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mo">
      <div className="mo-switch" role="group" aria-label="Mood log">
        <button type="button" aria-pressed={!history} disabled={busy} onClick={() => setHistory(false)}>Today</button>
        <button type="button" aria-pressed={history} disabled={busy} onClick={() => setHistory(true)}>History</button>
        {!history && (today && !saved ? (
          <button type="button" className="mo-cancel" disabled={busy} onClick={cancel}>Cancel</button>
        ) : (
          <time dateTime={ymd(date)}>
            <span>{date.toLocaleDateString('en-GB', { weekday: 'long' })} </span>
            {date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}
          </time>
        ))}
      </div>
      <div className="mo-body" key={panel} ref={body} tabIndex={-1}>
        {history ? day ? (
          <MoodLine entries={entries} day={day} onChoose={(entry) => setSelected(entry.date)} />
        ) : (
          <section className="mo-empty">
            <h1 className="pg-title">No entries yet.</h1>
            <p className="hp-body">Each day you save a mood, a dot will appear here.</p>
            <button type="button" className="hp-link" onClick={() => setHistory(false)}>Back to today</button>
          </section>
        ) : (
          <>
            {mode === 'details' ? (
              <section className="mo-editor">
                <p className="hp-part">{WEATHER[at].word} today</p>
                <h1 className="pg-title-small">A little more.</h1>
                <fieldset disabled={busy}>
                  <legend className="sr-only">Optional details for today</legend>
                  <MoodDetails value={draft} onChange={setDraft} />
                </fieldset>
              </section>
            ) : (
              <section className="mo-sky">
                {saved ? (
                  <p className="mo-confirm" role="status"><Check size={18} aria-hidden />
                    {saved.cloud ? 'Saved to your account' : 'Saved on this device'}
                  </p>
                ) : <label className="hp-part" htmlFor="mood">How does today feel?</label>}
                <div key={at} className="mo-feeling">
                  <h1 className="pg-title">{WEATHER[at].word}<span>.</span></h1>
                  <p>{saved ? since(entries, saved) : descriptions[at]}</p>
                </div>
                {saved ? <DayNotes day={saved} /> : (
                  <fieldset disabled={busy}>
                    <MoodScale id="mood" value={at} onChange={setAt} />
                  </fieldset>
                )}
              </section>
            )}
            <div className="pg-actions mo-actions">
              {saved ? (
                <button type="button" className="hp-button" onClick={() => setMode('choose')}>
                  Change mood <PencilLine size={18} strokeWidth={1.5} aria-hidden />
                </button>
              ) : (
                <button type="button" className="hp-button" disabled={busy} onClick={save}>
                  {busy ? 'Saving…' : today ? 'Save changes' : 'Save mood'} <ArrowRight size={19} strokeWidth={1.6} aria-hidden />
                </button>
              )}
              {mode !== 'details' && (
                <button type="button" className="mo-add" disabled={busy} onClick={() => setMode('details')}>
                  {details ? <PencilLine size={16} aria-hidden /> : <Plus size={18} aria-hidden />}
                  {details ? 'Edit details' : 'Add details'}
                </button>
              )}
              {mode === 'details' && (
                <button type="button" className="hp-link" disabled={busy} onClick={() => setMode('choose')}>Back to mood</button>
              )}
            </div>
            {error && <p className="pg-error" role="alert">{error}</p>}
            {heavyRun && mode !== 'details' && (
              <section className="mo-support">
                <h2 className="pg-h2">Three hard ones in a row.</h2>
                <p className="pg-note">That is a lot to carry by yourself. You could tell someone you trust how it has been.</p>
                <Link to="/assessment" state={{ checkIn: 'start' }} className="hp-link">Take the ten questions</Link>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
