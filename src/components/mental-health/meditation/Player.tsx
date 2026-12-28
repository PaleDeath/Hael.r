import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { prefersReducedMotion } from '../../../utils/motion';
import { art, useArt } from '../../field/art';
import { COUNTS_FROM } from './records';
import { quietTimer, type Sitting } from './sittings';
import { usePlayback } from './usePlayback';
import './player.css';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const ticks = Array.from({ length: 60 }, (_, i) => (
  <path key={i} d={i % 5 ? 'M0 -98v1.2' : 'M0 -98v3.2'} transform={`rotate(${i * 6})`} />
));

interface Props {
  sitting: Sitting;
  onRecord: (seconds: number, completed: boolean) => void;
  onLeave: () => void;
  onSwitch: (sitting: Sitting) => void;
}

export default function Player({ sitting, onLeave, onRecord, onSwitch }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const dial = useRef<HTMLDivElement>(null);
  const calm = prefersReducedMotion();
  const [frame, setFrame] = useState({ y: 0.16, scale: 0.44 });
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [idle, setIdle] = useState(false);
  const { audio, mediaEvents, at, duration, phase, toggle, seek, leave, listened } = usePlayback(sitting, onRecord);
  const playing = phase === 'playing';
  const ended = phase === 'ended';
  const failed = phase === 'failed';
  const progress = Math.min(1, at / duration);
  const cues = sitting.timer === 'breath';
  const cue = at % 10 < 4 ? 'Breathe in' : 'Breathe out';
  const minutes = Math.round(listened / 60);
  const line = sitting.lines?.filter(([from]) => from <= at).pop()?.[1];
  const label = failed ? 'Try again' : ended ? 'Play again' : playing || phase === 'loading' ? 'Pause' : 'Play';

  useArt({ ...frame, x: 0, figure: sitting.figure, pinned: true, night: true, meditation: true, progress: calm ? 0.4 : 0 });

  // Size the single shared drawing to the space between the header and the controls.
  useLayoutEffect(() => {
    const box = dialog.current!;
    const orbit = dial.current!;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    box.showModal();
    const measure = () => {
      const { top, height } = orbit.getBoundingClientRect();
      const screen = document.querySelector('.pf')?.clientHeight || window.innerHeight;
      const fit = sitting.figure === 'ripples' || sitting.figure === 'waves' ? 0.675 : 0.77;
      setFrame({ y: 1 - (top * 2 + height) / screen, scale: (height / screen) * fit });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    observer.observe(orbit);
    observer.observe(orbit.parentElement!);
    return () => {
      observer.disconnect();
      box.close();
      root.style.overflow = overflow;
    };
  }, [sitting.figure]);

  // Completing, replaying or retrying replaces the control that held keyboard focus.
  useLayoutEffect(() => {
    dialog.current?.querySelector<HTMLButtonElement>('.mp-play')?.focus({ preventScroll: true });
  }, [ended, failed]);

  useEffect(() => {
    // The same playhead controls the words and petals, including after a pause or seek.
    const t = at % 10;
    const b = t < 4 ? t / 4 : (10 - t) / 6;
    art.playing = playing;
    art.breath = calm ? 0 : b * b * (3 - 2 * b);
    art.progress = calm ? 0.4 : progress;
  }, [at, calm, playing, progress, frame]);

  useEffect(() => {
    if (!playing || calm) return;
    let timer: number;
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), 5000);
    };
    wake();
    const events = ['pointermove', 'pointerdown', 'keydown'] as const;
    events.forEach((name) => window.addEventListener(name, wake));
    return () => {
      window.clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, wake));
    };
  }, [playing, calm]);

  const close = () => {
    leave();
    onLeave();
  };

  const skip = (seconds: number) => (
    <button type="button" className="mp-skip" aria-label={seconds < 0 ? 'Back 15 seconds' : 'Forward 15 seconds'}
      onClick={() => seek(at + seconds)}>
      <RotateCcw size={30} strokeWidth={1.15} aria-hidden />
      <span aria-hidden>15</span>
    </button>
  );

  return (
    <dialog ref={dialog} className="hp mp" aria-label={sitting.name}
      data-calm={calm || undefined} data-idle={(playing && idle) || undefined}
      onCancel={(e) => { e.preventDefault(); close(); }}
      onKeyDown={(e) => {
        if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          if (!e.repeat) toggle();
        }
      }}>
      {sitting.audio && <audio ref={audio} src={encodeURI(sitting.audio)} {...mediaEvents} />}
      <div className="mp-top">
        <button type="button" className="mp-close" onClick={close}>
          <X size={20} strokeWidth={1.5} aria-hidden /> {ended || failed ? 'Close' : 'End session'}
        </button>
        {sitting.audio && !failed ? (
          <div className="mp-volume">
            <button type="button" aria-label={muted || !volume ? 'Unmute' : 'Mute'} onClick={() => {
              if (!audio.current) return;
              if (!volume) {
                audio.current.volume = 1;
                setVolume(1);
              }
              audio.current.muted = !(muted || !volume);
              setMuted(audio.current.muted);
            }}>
              {muted || !volume ? <VolumeX size={22} /> : <Volume2 size={22} />}
            </button>
            <input type="range" aria-label="Volume" className="pg-range" min={0} max={1} step={0.01}
              value={muted ? 0 : volume} aria-valuetext={`${Math.round((muted ? 0 : volume) * 100)} percent`}
              onChange={(e) => {
                if (!audio.current) return;
                audio.current.volume = e.target.valueAsNumber;
                audio.current.muted = false;
                setVolume(e.target.valueAsNumber);
                setMuted(false);
              }} />
          </div>
        ) : <span>{sitting.audio ? 'Guided audio' : sitting.timer ? `${sitting.minutes} min` : sitting.name}</span>}
      </div>

      <div className="mp-stage">
        <div className="mp-dial" ref={dial} aria-hidden>
          <svg viewBox="-101 -101 202 202">
            <circle r="100" />
            <g>{ticks}</g>
            <circle className="mp-elapsed" r="100" transform="rotate(-90)" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - progress} />
            <circle className="mp-bead" r="1.55" cy="-100" transform={`rotate(${progress * 360})`} />
          </svg>
        </div>
      </div>

      <div className="mp-foot">
        <div className="mp-caption" aria-live="polite">
          {failed ? (
            <h1>The recording couldn’t play.</h1>
          ) : ended ? (
            <h1>Session complete<span>.</span></h1>
          ) : sitting.timer ? (
            <h1 className={cues ? 'mp-cue' : undefined} key={cues ? cue : 'timer'}>{cues ? cue : sitting.name}<span>.</span></h1>
          ) : line ? (
            <h1 className="mp-line" key={line}>{line}</h1>
          ) : <h1>{sitting.name}<span>.</span></h1>}
        </div>
        {failed || ended ? (
          <div className="mp-finish">
            <p>{failed ? 'Check your connection or sit in silence instead.' :
              listened >= COUNTS_FROM ? `You sat for ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.` :
                'Take a moment before you get up.'}</p>
            <div>
              <button className="mp-play hp-button" type="button" onClick={toggle}><RotateCcw size={17} /> {label}</button>
              {failed ? (
                <button className="hp-link" type="button" onClick={() => {
                  leave();
                  onSwitch(quietTimer(5, false));
                }}>5 minutes of quiet</button>
              ) : <button type="button" className="hp-link" onClick={close}>Done</button>}
            </div>
          </div>
        ) : (
          <>
            {sitting.timer ? (
              <p className="mp-time" role="timer">{clock(Math.ceil(duration - at))}</p>
            ) : (
              <div className="mp-seek">
                <span>{clock(at)}</span>
                <div>
                  <i style={{ width: `${progress * 100}%` }} />
                  <input type="range" className="pg-range" min={0} max={duration} step={1} value={at}
                    onChange={(e) => seek(e.target.valueAsNumber)} aria-label="Position"
                    aria-valuetext={`${clock(at)} of ${clock(duration)}`} />
                </div>
                <span>{clock(duration)}</span>
              </div>
            )}
            <div className="mp-controls">
              {!sitting.timer && skip(-15)}
              <button type="button" className="mp-play" aria-label={label} onClick={toggle}>
                {playing || phase === 'loading' ? <Pause size={24} fill="currentColor" /> : <Play size={23} fill="currentColor" />}
              </button>
              {!sitting.timer && skip(15)}
            </div>
            {phase === 'loading' && <span role="status" className="mp-loading">Loading…</span>}
          </>
        )}
      </div>
    </dialog>
  );
}
