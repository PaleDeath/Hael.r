import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../../contexts/AuthContext';
import { WEATHER, weatherAt } from '../../../utils/weather';
import { useArt } from '../../field/art';
import Page from '../../page/Page';
import MoodLine from './MoodLine';
import { dayOf, daysBetween, loadMoods, NO_EXTRAS, pattern, saveMood, ymd, type Extras, type Mood } from './records';
import './mood.css';

const ACTIVITIES = [
  ['exercise', 'Exercise'],
  ['meditation', 'Meditation'],
  ['reading', 'Reading'],
  ['socializing', 'People'],
  ['work', 'Work'],
  ['hobbies', 'A hobby'],
  ['nature', 'Outside'],
  ['rest', 'Rest'],
];
const FEELINGS = [
  ['calm', 'Calm'],
  ['happy', 'Happy'],
  ['motivated', 'Motivated'],
  ['focused', 'Focused'],
  ['energetic', 'Energetic'],
  ['tired', 'Tired'],
  ['distracted', 'Distracted'],
  ['stressed', 'Stressed'],
  ['anxious', 'Anxious'],
  ['sad', 'Sad'],
];

const NUMBERS = ['', '', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'];
const ago = (days: number) => (days === 1 ? 'Yesterday' : days < 8 ? `${NUMBERS[days]} days ago` : `${days} days ago`);

function since(entries: Mood[]): string {
  const before = entries[1];
  if (!before) return 'That is your first one. Come back tomorrow, or the day after. A few of these start to show a pattern.';
  const days = daysBetween(dayOf(before.date)!, new Date());
  const [now, then] = [weatherAt(entries[0].mood), weatherAt(before.mood)];
  const word = WEATHER[then].word.toLowerCase();
  if (now > then) return `${ago(days)} it was ${word}. Something has eased.`;
  if (now < then) return `${ago(days)} it was ${word}. It moves, and it will move again.`;
  return `${ago(days)} it was ${word} too.`;
}

export default function MoodTracker() {
  const { isAuthenticated, loading } = useAuth();
  const carried = (useLocation().state as { mood?: number } | null)?.mood;
  const [entries, setEntries] = useState<Mood[] | null>(null);
  const [at, setAt] = useState(carried ? weatherAt(carried) : 2);
  const [asking, setAsking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);

  const today = entries?.find((e) => e.date === ymd(new Date()));
  const shown = asking || !today ? at : weatherAt(today.mood);
  useArt({ figure: WEATHER[shown].figure, x: 0.5, y: 0.02, scale: 1.12, unrest: [1, 0.35, 0.12, 0, 0][shown] });

  useEffect(() => {
    if (loading) return;
    let live = true;
    loadMoods(isAuthenticated).then((all) => {
      if (!live) return;
      setEntries(all);
      const now = all.find((e) => e.date === ymd(new Date()));
      if (now && !carried) {
        setAt(weatherAt(now.mood));
        setAsking(false);
      }
    });
    return () => {
      live = false;
    };
  }, [isAuthenticated, loading, carried]);

  const save = async (mood: number, extras: Extras) => {
    setBusy(true);
    setError('');
    const saved = await saveMood(mood, extras, today, isAuthenticated);
    setBusy(false);
    if (!saved) {
      setError('That did not save. Your browser or connection got in the way. Try once more.');
      return false;
    }
    setEntries((all) => [saved, ...(all ?? []).filter((e) => e.date !== saved.date)]);
    return true;
  };

  if (!entries) return <Page name="Mood">{null}</Page>;

  const heavyRun = entries.length > 2 && entries.slice(0, 3).every((e) => e.mood <= 3);
  const found = pattern(entries);

  return (
    <Page name="Mood">
      {asking || !today ? (
        <section className="mo-ask">
          <label htmlFor="mood" className="hp-part">
            How is it in there today?
          </label>
          <h1 className="pg-title mo-word" aria-live="polite">
            <span key={at}>{WEATHER[at].word}.</span>
          </h1>
          <input
            id="mood"
            className="pg-range mo-dial"
            type="range"
            min={0}
            max={WEATHER.length - 1}
            value={at}
            onChange={(e) => setAt(Number(e.target.value))}
            aria-valuetext={WEATHER[at].word}
          />
          <p className="mo-ends" aria-hidden>
            <span>{WEATHER[0].word}</span>
            <span>{WEATHER[4].word}</span>
          </p>
          <div className="pg-actions">
            <button
              type="button"
              className="hp-button"
              disabled={busy}
              onClick={async () => {
                if (await save(WEATHER[at].score, today ?? NO_EXTRAS)) {
                  setAsking(false);
                  window.scrollTo(0, 0);
                  requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
                }
              }}
            >
              {today ? 'Change today' : 'Save today'}
            </button>
            {today && (
              <button type="button" className="hp-link" onClick={() => setAsking(false)}>
                Leave it as it was
              </button>
            )}
          </div>
        </section>
      ) : (
        <>
          <h1 ref={heading} tabIndex={-1} className="pg-title">
            {WEATHER[weatherAt(today.mood)].word}, today.
          </h1>
          <p className="hp-body">{since(entries)}</p>
          <div className="pg-actions">
            <button type="button" className="hp-link" onClick={() => setAsking(true)}>
              Change it
            </button>
          </div>
        </>
      )}
      {error && (
        <p className="pg-error" role="alert">
          {error}
        </p>
      )}

      {heavyRun && (
        <section className="pg-section">
          <h2 className="pg-h2">Three hard ones in a row.</h2>
          <p className="hp-body mo-tight">
            That is a lot to carry by yourself. Tell someone you trust how it has been, or take the ten questions and see
            what is behind it.
          </p>
          <div className="pg-actions">
            <Link to="/assessment" className="hp-link">
              Take the ten questions
            </Link>
          </div>
        </section>
      )}

      {today && !asking && <Details key={today.id} today={today} busy={busy} onSave={(extras) => save(today.mood, extras)} />}

      {entries.length > 0 && (
        <section className="pg-section">
          <h2 className="pg-h2">The last five weeks</h2>
          <MoodLine entries={entries} />
          {found && <p className="mo-found">{found}</p>}
          <p className="pg-note mo-count">
            {entries.length === 1 ? 'One check-in' : `${entries.length} check-ins`} so far. There is no streak to lose
            here. Gaps are fine.
          </p>
        </section>
      )}
    </Page>
  );
}

/** Everything past the one question is optional, so it comes after the save. */
function Details({ today, busy, onSave }: { today: Mood; busy: boolean; onSave: (extras: Extras) => Promise<boolean> }) {
  const kept = today.energy > 0 || today.sleep > 0 || today.activities.length + today.tags.length > 0 || !!today.notes;
  const [open, setOpen] = useState(false);
  const [extras, setExtras] = useState<Extras>({
    energy: today.energy,
    sleep: today.sleep,
    activities: today.activities,
    notes: today.notes,
    tags: today.tags,
  });
  const set = (change: Partial<Extras>) => setExtras((e) => ({ ...e, ...change }));
  const flip = (key: 'activities' | 'tags', value: string) =>
    set({ [key]: extras[key].includes(value) ? extras[key].filter((v) => v !== value) : [...extras[key], value] });

  if (!open) {
    return (
      <section className="pg-section mo-more">
        <p className="hp-body mo-tight">{kept ? 'Today has a few details with it.' : 'That is enough for today. If you want, say what was in it.'}</p>
        <button type="button" className="hp-link" onClick={() => setOpen(true)}>
          {kept ? 'See or change them' : 'Add a little more'}
        </button>
      </section>
    );
  }

  const chips = (key: 'activities' | 'tags', list: string[][], label: string) => (
    <fieldset className="mo-field">
      <legend className="pg-label">{label}</legend>
      <div className="pg-chips">
        {list.map(([value, name]) => (
          <button key={value} type="button" className="pg-chip" aria-pressed={extras[key].includes(value)} onClick={() => flip(key, value)}>
            {name}
          </button>
        ))}
      </div>
    </fieldset>
  );

  return (
    <form
      className="pg-section mo-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await onSave(extras)) setOpen(false);
      }}
    >
      <div className="mo-field">
        <label htmlFor="energy" className="pg-label">
          Energy <output>{extras.energy ? `${extras.energy} of 10` : 'not set'}</output>
        </label>
        <input
          id="energy"
          className="pg-range"
          type="range"
          min={1}
          max={10}
          value={extras.energy || 5}
          onChange={(e) => set({ energy: Number(e.target.value) })}
          onClick={(e) => set({ energy: Number(e.currentTarget.value) })}
          data-unset={!extras.energy || undefined}
        />
      </div>
      <div className="mo-field">
        <label htmlFor="sleep" className="pg-label">
          Sleep last night <output>{extras.sleep ? `${extras.sleep} hours` : 'not set'}</output>
        </label>
        <input
          id="sleep"
          className="pg-range"
          type="range"
          min={1}
          max={14}
          step={0.5}
          value={extras.sleep || 7.5}
          onChange={(e) => set({ sleep: Number(e.target.value) })}
          onClick={(e) => set({ sleep: Number(e.currentTarget.value) })}
          data-unset={!extras.sleep || undefined}
        />
      </div>
      {chips('activities', ACTIVITIES, 'What was in the day?')}
      {chips('tags', FEELINGS, 'How did it feel?')}
      <div className="mo-field">
        <label htmlFor="notes" className="pg-label">
          A note to yourself
        </label>
        <textarea id="notes" className="pg-input" rows={3} maxLength={1000} value={extras.notes} onChange={(e) => set({ notes: e.target.value })} />
      </div>
      <div className="pg-actions">
        <button type="submit" className="hp-button" disabled={busy}>
          {busy ? 'Saving' : 'Save these'}
        </button>
        <button type="button" className="hp-link" onClick={() => setOpen(false)}>
          Not now
        </button>
      </div>
    </form>
  );
}
