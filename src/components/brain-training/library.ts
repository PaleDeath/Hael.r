import { useEffect, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import type { UserProgress } from '../../services/brain-training.service';
import { AREAS, type Area, type Game } from './games';
import { loadProgress } from './records';

export const home = '/brain-training';
export const catalogue = (area: Area | 'all' = 'memory') => `${home}?area=${area}`;
export const play = (game: Game) => `${home}/game/${game.id}`;
export const lengthOf = (game: Game) => game.seconds ? `${game.seconds} sec` : `${game.rounds} rounds`;
export const areas = Object.keys(AREAS) as Area[];

export function useProgress() {
  const { isAuthenticated, loading } = useAuth();
  const [progress, setProgress] = useState<UserProgress | null>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    if (loading) return;
    let live = true;
    setFailed(false);
    setProgress(undefined);
    loadProgress(isAuthenticated).then(
      (result) => { if (live) setProgress(result); },
      () => { if (live) setFailed(true); },
    );
    return () => { live = false; };
  }, [isAuthenticated, loading, attempt]);
  return { progress, failed, retry: () => retry(attempt + 1) };
}
