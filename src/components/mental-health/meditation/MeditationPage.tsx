import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../../contexts/AuthContext';
import { useArt } from '../../field/art';
import Page from '../../page/Page';
import { daysBetween } from '../mood/records';
import Player from './Player';
import { COUNTS_FROM, loadSat, perDay, saveSat, type Sat } from './records';
import { SITTINGS, type Sitting } from './sittings';
import './meditation.css';

export default function MeditationPage() {
  const { isAuthenticated, loading } = useAuth();
  const asked = (useLocation().state as { start?: string } | null)?.start;
  const [open, setOpen] = useState<Sitting | null>(null);
  const [near, setNear] = useState<Sitting>(SITTINGS.find((s) => s.id === asked) ?? SITTINGS[0]);
  const [sat, setSat] = useState<Sat[] | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (loading) return;
    let live = true;
    loadSat(isAuthenticated).then((all) => live && setSat(all));
    return () => {
      live = false;
    };
  }, [isAuthenticated, loading]);

  const leave = async (seconds: number, ended: boolean) => {
    const sitting = open!;
    setOpen(null);
    if (seconds < COUNTS_FROM) return;
    const saved = await saveSat(sitting, seconds, ended, isAuthenticated);
    if (saved) setSat((all) => [saved, ...(all ?? [])]);
    setNote(saved ? `${sitting.name}, added.` : 'This browser would not let us keep that one.');
  };

  return (
    <>
      <Page name="Meditation">
        <PageArt sitting={near} away={!!open} />
        <h1 className="pg-title">Sit for a while.</h1>
        <p className="hp-body">Pick one, press play and put the phone down. Headphones help. Eyes closed helps more.</p>
        <section className="pg-section md-list" aria-label="Meditations">
          <ul className="pg-rows">
            {SITTINGS.map((s) => (
              <li key={s.id} data-near={near.id === s.id || undefined}>
                <button
                  type="button"
                  className="pg-row"
                  onMouseEnter={() => setNear(s)}
                  onFocus={() => setNear(s)}
                  onClick={() => {
                    setNear(s);
                    setOpen(s);
                  }}
                >
                  <span>
                    <span className="pg-row-name">{s.name}</span>
                    <span className="md-about">{s.about}</span>
                  </span>
                  <span className="pg-row-side">{s.minutes} min</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="pg-section">
          {sat && <Journey sat={sat} />}
          <p className="pg-note md-saved" role="status">
            {note}
          </p>
        </section>
        <section className="pg-section">
          <h2 className="pg-h2">What it is good for</h2>
          <p className="hp-body md-good">
            People who sit regularly tend to feel less stressed and fall asleep more easily. It is a skill, so the first
            few can feel like nothing. Ten minutes most days does more than an hour once a month. If sitting quietly makes
            things worse, stop, and try a walk.
          </p>
        </section>
      </Page>
      {open && createPortal(<Player key={open.id} sitting={open} onLeave={leave} />, document.body)}
    </>
  );
}

/** Hands the dots over while the player is open, and takes them back after. */
function PageArt({ sitting, away }: { sitting: Sitting; away: boolean }) {
  return away ? null : <Resting sitting={sitting} />;
}
function Resting({ sitting }: { sitting: Sitting }) {
  // The ripples and the sea are wider than the rest.
  const wide = sitting.figure === 'ripples' || sitting.figure === 'waves';
  useArt({ figure: sitting.figure, x: wide ? 0.6 : 0.54, scale: wide ? 0.82 : 1.05 });
  return null;
}

const DAYS = 28;

function Journey({ sat }: { sat: Sat[] }) {
  if (!sat.length) {
    return (
      <>
        <h2 className="pg-h2">Your sitting</h2>
        <p className="pg-note md-empty">
          Nothing yet, and that is a fine place to start. After your first minute or more, the time you have given yourself
          adds up here.
        </p>
      </>
    );
  }
  const minutes = sat.reduce((sum, s) => sum + s.minutes, 0);
  const days = perDay(sat, DAYS);
  const ago = daysBetween(sat[0].date, new Date());
  const now = new Date();
  return (
    <>
      <h2 className="md-total">
        {Math.max(1, Math.round(minutes))} {Math.round(minutes) > 1 ? 'minutes' : 'minute'}
      </h2>
      <p className="hp-body md-good">
        given to yourself, over {sat.length} {sat.length === 1 ? 'sitting' : 'sittings'}. The last one was{' '}
        {ago === 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`}.
      </p>
      <ul className="md-days" aria-label="The last four weeks">
        {days.map((m, i) => {
          const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (DAYS - 1 - i));
          const text = `${day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}: ${m ? `${Math.max(1, Math.round(m))} min` : 'nothing'}`;
          return (
            <li key={i} title={text} style={{ '--s': m ? Math.min(1, 0.42 + Math.sqrt(m / 40) * 0.58) : 0.2 } as React.CSSProperties} data-on={m > 0 || undefined}>
              <span className="sr-only">{text}</span>
            </li>
          );
        })}
      </ul>
      <p className="pg-note">The last four weeks. Today is the last dot.</p>
    </>
  );
}
