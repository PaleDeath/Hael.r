import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Headphones, List, Play } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../../contexts/AuthContext';
import { useArt } from '../../field/art';
import Page, { Dots } from '../../page/Page';
import Player from './Player';
import PracticeHistory from './PracticeHistory';
import Timer from './Timer';
import { loadSat, saveSat, type Sat } from './records';
import { quietTimer, SITTINGS, type Sitting } from './sittings';
import './meditation.css';

const tabs = ['Sessions', 'Timer', 'History'] as const;
type Tab = (typeof tabs)[number];

export default function MeditationPage() {
  const { isAuthenticated, loading } = useAuth();
  const { state } = useLocation();
  const asked = state?.start;
  const [tab, setTab] = useState<Tab>(state?.historyDay ? 'History' : 'Sessions');
  const [open, setOpen] = useState<Sitting | null>(null);
  const [index, setIndex] = useState(() => Math.max(0, SITTINGS.findIndex((s) => s.id === asked)));
  const [list, setList] = useState(false);
  const [preview, setPreview] = useState<Sitting | null>(null);
  const [minutes, setMinutes] = useState(5);
  const [cues, setCues] = useState(false);
  const [sat, setSat] = useState<Sat[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [note, setNote] = useState('');
  const back = useRef<HTMLButtonElement>(null);
  const browse = useRef<HTMLButtonElement>(null);
  const library = useRef<HTMLDivElement>(null);
  const opener = useRef<Element | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const selected = SITTINGS[index];
  const timer = quietTimer(minutes, cues);
  const figure = tab === 'Timer' ? timer.figure : tab === 'History' ? 'roots' : (preview ?? selected).figure;

  useArt(open ? null : {
    figure, x: 0.47, y: 0.04, meditation: true, progress: 0.38,
    scale: figure === 'waves' ? 0.88 : figure === 'flame' || figure === 'roots' ? 0.91 : 1,
  });

  useEffect(() => {
    if (loading) return;
    let live = true;
    setFailed(false);
    setSat(null);
    loadSat(isAuthenticated).then(
      (past) => { if (live) setSat((recent) => [...(recent ?? []), ...past]); },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
  }, [isAuthenticated, loading, attempt]);

  const record = useCallback(async (seconds: number, complete: boolean) => {
    if (!open) return;
    setNote('Saving your time…');
    const saved = await saveSat(open, seconds, complete, isAuthenticated).catch(() => null);
    if (saved) setSat((all) => [saved, ...(all ?? [])]);
    setNote(saved ? 'Session added to history.' : 'We couldn’t save this session.');
  }, [isAuthenticated, open]);

  const start = (sitting: Sitting) => {
    opener.current = document.activeElement;
    setNote('');
    setOpen(sitting);
  };
  const leave = () => {
    setOpen(null);
    requestAnimationFrame(() => {
      // Switching to a quiet timer after an audio error replaces the original button.
      const origin = opener.current;
      const target = origin instanceof HTMLButtonElement && origin.isConnected
        ? origin : library.current?.querySelector<HTMLButtonElement>('.hp-button, .md-row[data-near]');
      target?.focus({ preventScroll: true });
    });
  };
  const step = (by: number) => setIndex((i) => (i + by + SITTINGS.length) % SITTINGS.length);
  const showList = (show: boolean) => {
    setList(show);
    setPreview(null);
    window.scrollTo(0, 0);
    requestAnimationFrame(() => (show ? back : browse).current?.focus({ preventScroll: true }));
  };

  return (
    <>
      <Page name="Meditation">
        <div className="md" ref={library}>
          <div className="md-tabs" role="group" aria-label="Meditation">
            {tabs.map((name) => (
              <button key={name} type="button" aria-pressed={tab === name} onClick={() => {
                setTab(name);
                setPreview(null);
                setList(false);
                setNote('');
              }}>{name}</button>
            ))}
          </div>

          {tab === 'History' ? (
            <PracticeHistory sat={sat} failed={failed} initialDay={state?.historyDay}
              retry={() => setAttempt(attempt + 1)} choose={() => setTab('Sessions')} />
          ) : tab === 'Timer' ? (
            <Timer minutes={minutes} setMinutes={setMinutes} cues={cues} setCues={setCues} start={() => start(timer)} />
          ) : list ? (
            <section className="md-catalogue" onKeyDown={(e) => { if (e.key === 'Escape') showList(false); }}>
              <button type="button" className="md-back" ref={back} onClick={() => showList(false)}>
                <ArrowLeft size={17} strokeWidth={1.5} /> Back
              </button>
              <h1 className="sr-only">All sessions</h1>
              <ul className="pg-rows" onMouseLeave={() => setPreview(null)}>
                {SITTINGS.map((s, i) => (
                  <li key={s.id}>
                    <button type="button" className="md-row" data-near={figure === s.figure || undefined}
                      aria-label={`${s.audio ? 'Play' : 'Read'} ${s.name}, ${s.minutes} minutes`}
                      onMouseEnter={() => setPreview(s)} onFocus={() => setPreview(s)}
                      onClick={() => { setIndex(i); start(s); }}>
                      {s.audio ? <Play size={18} strokeWidth={1.5} aria-hidden /> : <BookOpen size={19} strokeWidth={1.5} aria-hidden />}
                      <span className="pg-row-name">{s.name}</span>
                      <span>{s.audio ? '' : 'Read · '}{s.minutes} min</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <section className="md-feature"
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                  e.preventDefault();
                  step(e.key === 'ArrowLeft' ? -1 : 1);
                }
              }}
              onTouchStart={({ touches }) => {
                touch.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
              }}
              onTouchEnd={(e) => {
                if (!touch.current) return;
                const dx = e.changedTouches[0].clientX - touch.current.x;
                const dy = e.changedTouches[0].clientY - touch.current.y;
                touch.current = null;
                if (Math.abs(dx) > Math.max(65, Math.abs(dy) * 1.5)) step(dx > 0 ? -1 : 1);
              }}>
              <div aria-live="polite" aria-atomic="true">
                <div key={selected.id} className="md-intro">
                  <p className="md-type">
                    {selected.audio ? <Headphones size={18} strokeWidth={1.6} /> : <BookOpen size={18} strokeWidth={1.6} />}
                    {selected.audio ? 'Guided audio' : 'Read along'} <span>·</span> {selected.minutes} min
                  </p>
                  <h1 className="pg-title">{selected.name}<span>.</span></h1>
                  <p className="hp-body">{selected.about}</p>
                </div>
              </div>
              <div className="pg-actions">
                <button type="button" className="hp-button" onClick={() => start(selected)}>
                  <Play size={16} fill="currentColor" /> {selected.audio ? 'Play session' : 'Start reading'}
                </button>
                <button type="button" className="md-browse" ref={browse} onClick={() => showList(true)}>
                  <List size={19} strokeWidth={1.55} /> All sessions
                </button>
              </div>
              <div className="md-switch">
                <span>{String(index + 1).padStart(2, '0')} <span>/ {String(SITTINGS.length).padStart(2, '0')}</span></span>
                <Dots value={index + 1} of={SITTINGS.length} label={`Session ${index + 1} of ${SITTINGS.length}`} />
                <button type="button" className="md-circle" aria-label="Previous session" onClick={() => step(-1)}>
                  <ArrowLeft size={22} strokeWidth={1.4} />
                </button>
                <button type="button" className="md-circle" aria-label="Next session" onClick={() => step(1)}>
                  <ArrowRight size={22} strokeWidth={1.4} />
                </button>
              </div>
            </section>
          )}
          <p role="status" className="md-note pg-note">{note}</p>
        </div>
      </Page>
      {open && createPortal(
        <Player key={open.id} sitting={open} onRecord={record} onLeave={leave} onSwitch={(next) => {
          setTab('Timer');
          setCues(false);
          setMinutes(next.minutes);
          setOpen(next);
        }} />,
        document.body,
      )}
    </>
  );
}
