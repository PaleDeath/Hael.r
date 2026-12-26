import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';
import { prefersReducedMotion } from '../../../utils/motion';
import { art, useArt } from '../../field/art';
import { COUNTS_FROM } from './records';
import type { Sitting } from './sittings';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

interface PlayerProps {
  sitting: Sitting;
  /** Called with the seconds really listened to, and whether it ran to the end. */
  onLeave: (seconds: number, ended: boolean) => void;
}

export default function Player({ sitting, onLeave }: PlayerProps) {
  const audio = useRef<HTMLAudioElement>(null);
  const silent = !sitting.audio;
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const [length, setLength] = useState(sitting.minutes * 60);
  const [failed, setFailed] = useState(false);
  const [ended, setEnded] = useState(false);
  const [idle, setIdle] = useState(false);
  const listened = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  useArt({ figure: sitting.figure, x: 0, y: 0.3, scale: 0.92, night: true, pinned: true });

  // The whole screen is the player: nothing behind it can be reached.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLButtonElement>('.mp-play')?.focus();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  // The dots breathe while it plays: in for four and a half seconds, out for six and a half.
  useEffect(() => {
    if (!playing || prefersReducedMotion()) {
      art.breath = 0;
      return;
    }
    let frame = 0;
    const start = performance.now();
    const breathe = (now: number) => {
      const t = ((now - start) / 1000) % 11;
      const part = t < 4.5 ? t / 4.5 : 1 - (t - 4.5) / 6.5;
      art.breath = part * part * (3 - 2 * part);
      frame = requestAnimationFrame(breathe);
    };
    frame = requestAnimationFrame(breathe);
    return () => {
      cancelAnimationFrame(frame);
      art.breath = 0;
    };
  }, [playing]);

  const finish = useCallback(() => {
    setPlaying(false);
    setEnded(true);
  }, []);

  // One clock for both kinds. Only time that was really played counts, so skipping ahead adds nothing.
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = window.setInterval(() => {
      const now = performance.now();
      const passed = (now - last) / 1000;
      last = now;
      if (silent) setAt((t) => Math.min(length, t + passed));
      else if (audio.current) {
        if (audio.current.paused || audio.current.readyState < 3) return;
        setAt(audio.current.currentTime);
      }
      listened.current += passed;
    }, 250);
    return () => window.clearInterval(tick);
  }, [playing, silent, length]);

  useEffect(() => {
    if (silent && playing && at >= length) finish();
  }, [silent, playing, at, length, finish]);

  // The controls step back when nobody is touching anything.
  useEffect(() => {
    if (!playing) return setIdle(false);
    let timer = window.setTimeout(() => setIdle(true), 4000);
    const wake = () => {
      setIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(true), 4000);
    };
    const events = ['pointermove', 'pointerdown', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, wake));
    return () => {
      window.clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, wake));
    };
  }, [playing]);

  const toggle = async () => {
    if (playing) {
      audio.current?.pause();
      return setPlaying(false);
    }
    if (ended) seek(0);
    setEnded(false);
    if (audio.current) {
      try {
        await audio.current.play();
      } catch {
        return setFailed(true);
      }
    }
    setPlaying(true);
  };

  const seek = (to: number) => {
    if (audio.current) audio.current.currentTime = to;
    setAt(to);
  };

  const leave = () => {
    audio.current?.pause();
    onLeave(listened.current, ended);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') leave();
    if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'BUTTON') {
      e.preventDefault();
      toggle();
    }
    if (e.key === 'Tab') {
      const stops = [...box.current!.querySelectorAll<HTMLElement>('button, input')];
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      if (document.activeElement === edge) {
        e.preventDefault();
        stops[e.shiftKey ? stops.length - 1 : 0].focus();
      }
    }
  };

  const line = sitting.lines?.filter(([from]) => from <= at).pop()?.[1];
  const minutes = Math.round(listened.current / 60);

  return (
    <div
      ref={box}
      className="hp mp"
      role="dialog"
      aria-modal="true"
      aria-label={sitting.name}
      data-idle={idle || undefined}
      data-calm={prefersReducedMotion() || undefined}
      onKeyDown={onKeyDown}
    >
      {sitting.audio && (
        <audio
          ref={audio}
          src={encodeURI(sitting.audio)}
          preload="metadata"
          onLoadedMetadata={(e) => Number.isFinite(e.currentTarget.duration) && setLength(e.currentTarget.duration)}
          onEnded={finish}
          onPause={() => setPlaying(false)}
          onError={() => setFailed(true)}
        />
      )}
      <button type="button" className="mp-close" onClick={leave}>
        <X size={20} strokeWidth={1.5} aria-hidden /> Leave
      </button>

      <div className="mp-foot">
        <h1 className="pg-title-small">{ended ? 'That’s it.' : sitting.name}</h1>
        <p className="mp-line" aria-live="polite">
          <span key={line ?? String(ended)}>
            {failed
              ? 'The recording would not load. Check your connection, or try another one.'
              : ended
                ? listened.current >= COUNTS_FROM
                  ? `${minutes === 1 ? 'One minute' : `${minutes} minutes`} you gave yourself. Take a moment before you get up.`
                  : 'Take a moment before you get up.'
                : silent && (playing || at > 0)
                  ? line
                  : sitting.about}
          </span>
        </p>
        <div className="mp-controls">
          <button type="button" className="mp-play" onClick={toggle} disabled={failed} aria-label={playing ? 'Pause' : ended ? 'Play again' : 'Play'}>
            {playing ? <Pause size={24} strokeWidth={1.5} aria-hidden /> : ended ? <RotateCcw size={22} strokeWidth={1.5} aria-hidden /> : <Play size={24} strokeWidth={1.5} aria-hidden />}
          </button>
          <div className="mp-seek">
            <input
              className="pg-range"
              type="range"
              min={0}
              max={Math.floor(length)}
              value={Math.min(Math.floor(at), Math.floor(length))}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label="Position"
              aria-valuetext={`${clock(at)} of ${clock(length)}`}
              style={{ '--at': `${(at / length) * 100}%` } as React.CSSProperties}
            />
            <p>
              <span>{clock(at)}</span>
              <span>{clock(length)}</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
