import { useCallback, useEffect, useRef, useState } from 'react';
import { COUNTS_FROM } from './records';
import type { Sitting } from './sittings';

type Phase = 'loading' | 'playing' | 'paused' | 'ended' | 'failed';

/** The playhead can jump in either direction. The time spent in a session only advances during playback. */
export function usePlayback(sitting: Sitting, onRecord: (seconds: number, completed: boolean) => void) {
  const audio = useRef<HTMLAudioElement>(null);
  const [phase, setPhase] = useState<Phase>(sitting.audio ? 'loading' : 'playing');
  const [at, setAt] = useState(0);
  const [duration, setDuration] = useState(sitting.minutes * 60);
  const cursor = useRef(0);
  const listened = useRef(0);
  const previous = useRef<number | null>(null);
  const recorded = useRef(false);

  const sample = useCallback(() => {
    if (previous.current === null) return;
    const now = performance.now();
    const elapsed = Math.max(0, (now - previous.current) / 1000);
    previous.current = now;
    const media = audio.current;
    if (media?.seeking) return;
    const next = media ? media.currentTime : Math.min(cursor.current + elapsed, duration);
    listened.current += Math.max(0, next - cursor.current);
    cursor.current = next;
    setAt(next);
  }, [duration]);

  const record = useCallback((complete: boolean) => {
    if (recorded.current) return;
    recorded.current = true;
    const seconds = Math.round(listened.current * 1000) / 1000;
    if (seconds >= COUNTS_FROM) onRecord(seconds, complete);
  }, [onRecord]);

  const finish = useCallback(() => {
    sample();
    previous.current = null;
    setPhase('ended');
    record(true);
  }, [sample, record]);

  const play = useCallback(async () => {
    const media = audio.current;
    if (!media) {
      previous.current = performance.now();
      setPhase('playing');
      return;
    }
    setPhase('loading');
    try {
      await media.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setPhase(error instanceof DOMException && error.name === 'NotAllowedError' ? 'paused' : 'failed');
    }
  }, []);

  useEffect(() => {
    // The library's play button is the gesture that opens the player.
    const media = audio.current;
    void play();
    return () => {
      previous.current = null;
      media?.pause();
    };
  }, [play]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      sample();
      if (!audio.current && cursor.current >= duration) finish();
    }, 150);
    return () => window.clearInterval(timer);
  }, [phase, duration, sample, finish]);

  const seek = (seconds: number) => {
    sample();
    const target = Math.max(0, Math.min(duration, seconds));
    if (audio.current) audio.current.currentTime = target;
    cursor.current = target;
    setAt(target);
  };

  const pause = () => {
    sample();
    previous.current = null;
    setPhase('paused');
  };

  const toggle = () => {
    if (phase === 'playing' || phase === 'loading') {
      pause();
      audio.current?.pause();
      return;
    }
    if (phase === 'ended') {
      seek(0);
      listened.current = 0;
      recorded.current = false;
    }
    if (phase === 'failed') audio.current?.load();
    void play();
  };

  const leave = () => {
    sample();
    previous.current = null;
    audio.current?.pause();
    record(false);
  };

  const mediaEvents = {
    // The browser can refine the length of a variable-bit-rate recording after a seek.
    onDurationChange() {
      const seconds = audio.current?.duration;
      if (seconds && Number.isFinite(seconds)) setDuration(seconds);
    },
    onPlaying() {
      previous.current = performance.now();
      setPhase('playing');
    },
    onWaiting() {
      if (audio.current?.paused) return;
      sample();
      previous.current = null;
      setPhase('loading');
    },
    onSeeking() {
      // Includes seeks made by the operating system's media controls.
      if (audio.current) cursor.current = audio.current.currentTime;
    },
    onPause() {
      if (audio.current?.paused && !audio.current.ended && !audio.current.error) pause();
    },
    onEnded: finish,
    onError() {
      previous.current = null;
      setPhase('failed');
    },
  };

  return { audio, mediaEvents, at, duration, phase, toggle, seek, leave, listened: listened.current };
}
