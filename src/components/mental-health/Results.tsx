import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useArt } from '../field/art';
import Page, { Dots } from '../page/Page';
import { LEVELS, NAMES, ranked } from './analyzer';
import { PICTURE } from './QuizPage';
import { removeCheckIn, type CheckIn } from './records';
import type { MentalHealthCategory } from './types';

/** Something to do about it, already in the app. */
const NEXT: Record<MentalHealthCategory, { to: string; state?: object; label: string }> = {
  anxiety: { to: '/meditation', state: { start: 'breathing-1' }, label: 'Breathe with a guide' },
  depression: { to: '/mood-tracker', label: 'Log how today feels' },
  stress: { to: '/meditation', state: { start: 'body-scan-1' }, label: 'Try the body scan' },
  sleep: { to: '/meditation', state: { start: 'sleep-1' }, label: 'Play the sleep meditation' },
  social: { to: '/community', label: 'See what others are saying' },
};

const KEPT: Record<string, string> = {
  account: 'Kept in your account.',
  device: 'Kept on this device only.',
  nowhere: 'This browser would not let us keep it, so print it if you want a copy.',
};

/** The five topics, heaviest first, against the time before. */
export function Topics({ entry, previous }: { entry: CheckIn; previous?: CheckIn }) {
  return (
    <ul className="pg-rows">
      {ranked(entry.result).map(({ c, score, severity, summary }) => {
        const before = previous?.result.categories[c]?.score;
        const change = before === undefined ? 0 : score - Math.min(100, before);
        return (
          <li key={c} className="as-topic">
            <p className="pg-row-name">{NAMES[c]}</p>
            <p className="as-level">
              <Dots value={score / 5} of={20} label={`${score} out of 100`} />
              <span>
                {LEVELS[severity]}
                {Math.abs(change) >= 10 && (change < 0 ? ', easier than last time' : ', heavier than last time')}
              </span>
            </p>
            <p className="pg-note">{summary}</p>
          </li>
        );
      })}
    </ul>
  );
}

interface ResultsProps {
  entry: CheckIn;
  previous?: CheckIn;
  kept: string;
  /** They said they have thought about dying or hurting themselves. */
  unsafe: boolean;
  onAgain: () => void;
}

export default function Results({ entry, previous, kept, unsafe, onAgain }: ResultsProps) {
  const [removed, setRemoved] = useState(false);
  const top = ranked(entry.result)[0];
  const calm = top.severity === 'low';
  useArt({ figure: calm ? 'clear' : PICTURE[top.c], x: 0.52, scale: 1.02, unrest: calm ? 0 : top.score / 250 });

  return (
    <Page name="Your check-in">
      {unsafe && (
        <section className="as-hold">
          <h1 className="pg-title-small">Thank you for being honest about that.</h1>
          <p className="hp-body">
            You said there have been days you thought about dying, or hurting yourself. Please don’t hold that alone.
            Someone can talk with you right now, whatever the hour.
          </p>
          <div className="pg-actions">
            <a href="tel:14416" className="hp-button">
              Call 14416
            </a>
            <a href="https://findahelpline.com" target="_blank" rel="noreferrer" className="hp-link">
              Find a line outside India
            </a>
          </div>
          <p className="pg-note as-hold-note">
            14416 is Tele-MANAS: free, and open day and night across India. If you are in danger this minute, call your
            local emergency number.
          </p>
        </section>
      )}
      {unsafe ? (
        <h2 className="pg-title-small pg-section">{entry.result.overallAnalysis}</h2>
      ) : (
        <h1 className="pg-title">{entry.result.overallAnalysis}</h1>
      )}

      <section className="pg-section">
        <Topics entry={entry} previous={previous} />
      </section>

      <section className="pg-section">
        <h2 className="pg-h2">{calm ? 'To keep it that way' : 'What tends to help'}</h2>
        <ul className="as-help">
          {entry.result.recommendations.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <div className="pg-actions no-print">
          <Link to={NEXT[top.c].to} state={NEXT[top.c].state} className="hp-button">
            {NEXT[top.c].label}
          </Link>
          <button type="button" className="hp-link" onClick={() => window.print()}>
            Print or save as PDF
          </button>
        </div>
      </section>

      <section className="pg-section pg-note">
        <p>
          Ten questions can’t diagnose anything. If this has lasted more than a couple of weeks, or is getting in the way
          of your days, a doctor is the right next step. You can bring them this page.
        </p>
        <p className="as-kept no-print" aria-live="polite">
          {removed ? 'Deleted.' : KEPT[kept]}
        </p>
        <div className="pg-actions no-print as-kept-actions">
          <Link to="/assessment-history" className="hp-link">
            Past check-ins
          </Link>
          <button type="button" className="hp-link" onClick={onAgain}>
            Start over
          </button>
          {kept === 'device' && !removed && (
            <button type="button" className="hp-link" onClick={async () => setRemoved(await removeCheckIn(entry))}>
              Don’t keep this one
            </button>
          )}
        </div>
      </section>
    </Page>
  );
}
