import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Minus, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { prefersReducedMotion } from '../../utils/motion';
import { useArt } from '../field/art';
import Page, { Dots } from '../page/Page';
import { LEVELS, NAMES, ranked } from './analyzer';
import { assessmentArt } from './assessmentArt';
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

const KEPT = {
  account: 'Kept in your account.',
  device: 'Kept on this device only.',
  nowhere: 'This browser would not let us keep it, so print it if you want a copy.',
};

interface TopicProps {
  entry: CheckIn;
  previous?: CheckIn;
  open: MentalHealthCategory | null;
  onToggle: (c: MentalHealthCategory) => void;
}

/** A single expanded topic keeps the same comparison visible across dates. */
export function Topics({ entry, previous, open, onToggle }: TopicProps) {
  const expandedRow = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (!open) return;
    expandedRow.current?.scrollIntoView({
      block: 'nearest',
      behavior: prefersReducedMotion() ? 'instant' : 'smooth',
    });
  }, [open]);

  return (
    <ul className="pg-rows">
      {ranked(entry.result).map(({ c, score, severity, summary }) => {
        const before = previous?.result.categories[c]?.score;
        const change = before === undefined ? 0 : score - Math.min(100, before);
        const comparison = Math.abs(change) >= 10 ? (change < 0 ? 'Easier than last time.' : 'Heavier than last time.') : '';
        const expanded = open === c;
        const Icon = expanded ? Minus : Plus;
        return (
          <li key={c} className="as-detail" ref={expanded ? expandedRow : null}>
            <button type="button" aria-expanded={expanded} aria-controls={`as-${c}`} onClick={() => onToggle(c)}>
              <span className="pg-row-name">{NAMES[c]}</span>
              <Dots value={score / 5} of={20} label={`${score} out of 100`} />
              <span className="as-state">{LEVELS[severity]}</span>
              <Icon size={18} strokeWidth={1.5} aria-hidden />
            </button>
            <p hidden={!expanded} id={`as-${c}`} className="pg-note">
              {summary} {comparison}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

interface ResultsProps {
  entry: CheckIn;
  previous?: CheckIn;
  kept: keyof typeof KEPT | null;
  /** They said they have thought about dying or hurting themselves. */
  unsafe: boolean;
  onAgain: () => void;
}

export default function Results({ entry, previous, kept, unsafe, onAgain }: ResultsProps) {
  const [removed, setRemoved] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const [open, setOpen] = useState<MentalHealthCategory | null>(null);
  const top = ranked(entry.result)[0];
  const calm = top.severity === 'low';
  const next = NEXT[top.c];
  const date = new Date(entry.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const topic = open ?? (calm ? 'clear' : top.c);
  const unrest = topic === 'clear' ? 0 : entry.result.categories[topic].score / 250;
  useArt({ ...assessmentArt(topic, unrest), alpha: unsafe ? 0 : 1 });
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <Page name="Your check-in" art={unsafe ? false : 'short'}>
      {unsafe && (
        <section className="as-hold">
          <h1 className="pg-title-small" ref={heading} tabIndex={-1}>Thank you for being honest about that.</h1>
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
      <section className="as-result">
        <p className="hp-part">Your check-in <span aria-hidden>·</span> <time dateTime={entry.date}>{date}</time></p>
        {unsafe ? (
          <h2 className="pg-title-small">{entry.result.overallAnalysis}</h2>
        ) : (
          <h1 ref={heading} tabIndex={-1} className="pg-title-small">{entry.result.overallAnalysis}</h1>
        )}
        <div className="pg-actions no-print">
          <Link to={next.to} state={next.state} className="hp-button">
            {next.label} <ArrowUpRight size={18} strokeWidth={1.6} aria-hidden />
          </Link>
          <Link to="/assessment-history" className="hp-link">Past check-ins</Link>
        </div>
      </section>
      <section className="as-topics" aria-label="Your five topics">
        <Topics entry={entry} previous={previous} open={open} onToggle={c => setOpen(open === c ? null : c)} />
      </section>

      <section className="pg-section">
        <h2 className="pg-h2">{calm ? 'To keep it that way' : 'What tends to help'}</h2>
        <ul className="as-help">
          {entry.result.recommendations.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </section>

      <section className="pg-section pg-note">
        <p>
          Ten questions can’t diagnose anything. If this has lasted more than a couple of weeks, or is getting in the way
          of your days, a doctor is the right next step. You can bring them this page.
        </p>
        <p className="as-kept no-print" aria-live="polite">
          {removed ? 'Deleted.' : kept ? KEPT[kept] : 'Saving your check-in…'}
        </p>
        <div className="pg-actions no-print as-kept-actions">
          <button type="button" className="hp-link" onClick={() => window.print()}>
            Print or save as PDF
          </button>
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
