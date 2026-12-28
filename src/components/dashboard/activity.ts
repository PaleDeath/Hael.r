import { readLocalBrainSessions } from '../../services/brain-training-local.storage';
import BrainTrainingService, { type GameSession } from '../../services/brain-training.service';
import { readPractice, type Sat } from '../mental-health/meditation/records';
import { dayOf, readMoodLog, ymd, type Mood } from '../mental-health/mood/records';
import { readHistory, type CheckIn } from '../mental-health/records';

interface Logs {
  moods: Pick<Mood, 'date' | 'mood'>[];
  checks: Pick<CheckIn, 'date'>[];
  sessions: Pick<Sat, 'date' | 'minutes'>[];
  games: Pick<GameSession, 'completedAt' | 'timestamp'>[];
}

export interface Day {
  date: Date;
  mood?: number;
  checks: number;
  minutes: number;
  games: number;
}

export const active = (d: Day) => d.mood != null || d.checks + d.minutes + d.games > 0;

/** Four seven-day windows ending today. Step by calendar date, even across clock changes. */
export function activity(logs: Logs, today: Date) {
  const days: Day[] = Array.from({ length: 28 }, (_, i) => ({
    date: new Date(today.getFullYear(), today.getMonth(), today.getDate() - 27 + i),
    checks: 0, minutes: 0, games: 0,
  }));
  const byDate = new Map(days.map(day => [ymd(day.date), day]));
  for (const entry of logs.moods) {
    const day = byDate.get(entry.date);
    if (day && Number.isFinite(entry.mood)) day.mood = entry.mood;
  }
  for (const check of logs.checks) {
    const date = dayOf(check.date);
    const day = date && byDate.get(ymd(date));
    if (day) day.checks++;
  }
  for (const sitting of logs.sessions) {
    const day = byDate.get(ymd(sitting.date));
    if (day && sitting.minutes > 0) day.minutes += sitting.minutes;
  }
  for (const game of logs.games) {
    const day = byDate.get(ymd(new Date(game.timestamp ?? game.completedAt ?? 0)));
    if (day) day.games++;
  }
  return days;
}

async function readGames(uid?: string) {
  const local = readLocalBrainSessions().filter(s => s && s.userId === 'local_user');
  if (!uid) return { entries: local, failed: false };
  try {
    const sessions = await BrainTrainingService.getInstance().recentSessions();
    // Signed-in games already have a cloud copy. Do not add the device mirror twice.
    return { entries: [...local, ...sessions], failed: false, limited: sessions.length >= 500 };
  } catch {
    return { entries: [...local, ...readLocalBrainSessions().filter(s => s?.userId === uid)], failed: true };
  }
}

/** Keep only the daily totals. The dashboard doesn't retain notes, answers or scores. */
export async function readActivity(uid?: string) {
  const [moods, checks, sessions, games] = await Promise.all([
    readMoodLog(!!uid), readHistory(!!uid), readPractice(!!uid), readGames(uid),
  ]);
  const days = activity({
    moods: moods.entries, checks: checks.entries, sessions: sessions.entries, games: games.entries,
  }, new Date());
  const missing = [
    moods.failed && 'mood', checks.failed && 'check-ins',
    sessions.failed && 'meditation', games.failed && 'games',
  ].filter(Boolean).join(', ');
  return { days, missing, limited: games.limited };
}
