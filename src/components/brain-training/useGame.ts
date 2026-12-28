import { useCallback, useEffect, useRef, useState } from 'react';
import { useBrainTraining } from '../../hooks/useBrainTraining';
import type { Game } from './games';
import { step, type MarkOptions, type RoundProps } from './round';

type Phase = 'count' | 'play' | 'paused' | 'done';

interface Feedback {
  right: boolean;
  say?: string;
  points: number;
}

export interface Tally {
  right: number;
  total: number;
  score: number;
  top: number;
  times: number[];
  run: number;
  nextLevel: number;
  since: number | null;
  store: RoundProps['store'];
}

export const averageSpeed = (t: Tally) =>
  t.times.length ? Math.round(t.times.reduce((a, b) => a + b, 0) / t.times.length) : 0;

/** A new run owns its timers, puzzle store and score, even on a replay. */
export function useGame(game: Game, practice: boolean, startAt: number) {
  const { saveGameResult } = useBrainTraining();
  const [phase, setPhase] = useState<Phase>(practice ? 'play' : 'count');
  const [count, setCount] = useState(3);
  const [round, setRound] = useState(0);
  const [level, setLevel] = useState(startAt);
  const [left, setLeft] = useState(game.seconds ?? 0);
  const remaining = useRef(left);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [saved, setSaved] = useState('');
  const tally = useRef<Tally>({
    right: 0, total: 0, score: 0, top: startAt, times: [], run: 0, nextLevel: startAt, since: null, store: {},
  }).current;
  const answered = useRef(false);
  const finished = useRef(false);
  const pausedAt = useRef(0);

  useEffect(() => {
    if (phase !== 'count') return;
    const t = window.setTimeout(() => {
      if (count > 1) return setCount(count - 1);
      tally.since = performance.now();
      setPhase('play');
    }, 700);
    return () => window.clearTimeout(t);
  }, [phase, count, tally]);

  const finish = useCallback(async () => {
    if (practice || finished.current) return;
    finished.current = true;
    setPhase('done');
    if (!tally.total) return;
    const speed = averageSpeed(tally);
    setSaved('Saving…');
    const { session, deferredSync } = await saveGameResult({
      gameType: game.id,
      score: tally.score,
      level: tally.top,
      accuracy: Math.round((tally.right / tally.total) * 100),
      ...(speed ? { reactionTime: speed } : {}),
      duration: Math.max(0, Math.round((performance.now() - tally.since!) / 1000)),
      details: { right: tally.right, total: tally.total },
    });
    setSaved(!session ? 'We couldn’t save this game.' : deferredSync ? 'Saved on this device for now.' : '');
  }, [practice, game.id, saveGameResult, tally]);

  const next = useCallback(() => {
    if (!practice && game.rounds && tally.total >= game.rounds) return void finish();
    answered.current = false;
    setFeedback(null);
    setLevel(tally.nextLevel);
    setRound((r) => r + 1);
  }, [game.rounds, tally, practice, finish]);

  const mark = useCallback((right: boolean, { ms, say, points }: MarkOptions = {}) => {
    if (answered.current || finished.current) return;
    answered.current = true;
    const added = right && !practice ? points ?? level * 10 : 0;
    setFeedback({ right, say, points: added });
    if (practice) return;
    tally.total += 1;
    if (right) {
      tally.right += 1;
      tally.score += added;
      if (ms && ms > 0) tally.times.push(ms);
    }
    const now = step(level, tally.run, right);
    tally.run = now.run;
    tally.nextLevel = now.level;
    tally.top = Math.max(tally.top, now.level);
  }, [level, practice, tally]);

  useEffect(() => {
    if (phase !== 'play' || practice || !feedback) return;
    const t = window.setTimeout(next, feedback.say ? 1700 : feedback.right ? 420 : 950);
    return () => window.clearTimeout(t);
  }, [phase, practice, feedback, next]);

  // Explanations stay on screen without using up time on the clock.
  const timed = !!game.seconds && !practice && phase === 'play' && !feedback?.say;
  useEffect(() => {
    if (!timed) return;
    let last = performance.now();
    const tick = () => {
      const now = performance.now();
      const passed = Math.max(0, now - last) / 1000;
      last = now;
      // Preserve fractions of a second across pauses. Only repaint when the label changes.
      remaining.current = Math.max(0, remaining.current - passed);
      setLeft(Math.ceil(remaining.current));
    };
    const t = window.setInterval(tick, 100);
    return () => { window.clearInterval(t); tick(); };
  }, [timed]);
  useEffect(() => {
    if (timed && left <= 0) void finish();
  }, [timed, left, finish]);

  const pause = useCallback(() => {
    if (practice || finished.current || phase === 'paused') return;
    pausedAt.current = performance.now();
    setPhase('paused');
  }, [practice, phase]);

  const resume = useCallback(() => {
    if (tally.since === null) return setPhase('count');
    tally.since += Math.max(0, performance.now() - pausedAt.current);
    // Deal a fresh question. An answer already marked still counts, including the last one.
    setPhase('play');
    next();
  }, [tally, next]);

  useEffect(() => {
    if (phase !== 'play' && phase !== 'count') return;
    const onHide = () => { if (document.hidden) pause(); };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [phase, pause]);

  return { phase, round, count, left, level, tally, feedback, saved, mark, next, pause, resume };
}
