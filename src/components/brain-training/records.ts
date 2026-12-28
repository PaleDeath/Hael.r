import BrainTrainingService, { type GameSession, type UserProgress } from '../../services/brain-training.service';
import { localSessionsToUserProgress, readLocalBrainSessions } from '../../services/brain-training-local.storage';
import { ymd } from '../mental-health/mood/records';
import { todaysThree } from './games';

export const whenOf = (s: GameSession) => new Date(s.timestamp ?? s.completedAt ?? 0);

/** A replay counts once. Only today's picks count towards the set. */
export function dailySet(sessions: GameSession[], now = new Date()) {
  const games = todaysThree(now);
  const today = ymd(now);
  const played = new Set(sessions.filter((s) => ymd(whenOf(s)) === today).map((s) => s.gameType));
  const remaining = games.filter((g) => !played.has(g.id));
  return { games, played, remaining, done: games.length - remaining.length };
}

/** What has been earned, worked out on the device. The ids match the ones the account keeps. */
export function earned(sessions: GameSession[]): string[] {
  const has = (yes: boolean, id: string) => (yes ? [id] : []);
  const fast = sessions.flatMap((s) => (s.gameType === 'reaction-time' && s.reactionTime ? [s.reactionTime] : []));
  const memoryDays = [...new Set(sessions.filter((s) => s.cognitiveArea === 'memory').map((s) => ymd(whenOf(s))))].sort();
  let run = 0;
  let longest = 0;
  memoryDays.forEach((d, i) => {
    const gap = i ? (Date.parse(d) - Date.parse(memoryDays[i - 1])) / 864e5 : 1;
    run = gap === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  return [
    ...has(sessions.length >= 1, 'first_score'),
    ...has(sessions.some((s) => s.score >= 1000), 'score_master'),
    ...has(longest >= 5, 'memory_streak'),
    ...has(sessions.some((s) => s.accuracy >= 100), 'perfect_accuracy'),
    ...has(fast.length > 0 && Math.min(...fast) < 300, 'speed_demon'),
    ...has(sessions.filter((s) => s.gameType === 'attention-trainer').length >= 25, 'attention_master'),
    ...has(sessions.length >= 100, 'cognitive_scholar'),
  ];
}

export async function loadProgress(signedIn: boolean): Promise<UserProgress | null> {
  if (signedIn) {
    const service = BrainTrainingService.getInstance();
    try {
      // Games played before signing in, or while offline, join the account first.
      await service.migrateGuestLocalSessionsToCloud();
      await service.flushPendingGameResultsFromLocalStorage();
      const progress = await service.getUserProgress();
      if (progress?.totalGamesPlayed) return progress;
    } catch {
      // Fall through to what this device knows.
    }
  }
  const sessions = readLocalBrainSessions();
  return sessions.length ? { ...localSessionsToUserProgress('local_user', sessions), achievements: earned(sessions) } : null;
}
