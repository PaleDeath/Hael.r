import meditationService from '../../../services/firebase.meditation.service';
import { daysBetween } from '../mood/records';
import type { Sitting } from './sittings';

const KEY = 'meditationSessions';

export interface Sat {
  id: string;
  type: string;
  minutes: number;
  date: Date;
}

/** Shorter than this and it was a look around, not a sitting. */
export const COUNTS_FROM = 60;

interface Stored {
  id: string;
  type: string;
  duration: number;
  date: string;
  completed: boolean;
}

function readLocal(): Stored[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(saved) ? saved.filter((s) => s && !Number.isNaN(Date.parse(s.date)) && s.duration > 0) : [];
  } catch {
    return [];
  }
}

export async function readPractice(signedIn: boolean) {
  const all: Sat[] = readLocal().map((s) => ({ id: String(s.id), type: s.type, minutes: s.duration, date: new Date(s.date) }));
  let failed = false;
  if (signedIn) {
    const res = await meditationService.getUserMeditationSessions(365);
    failed = !res.success;
    if (res.success && 'sessions' in res) {
      for (const s of res.sessions ?? []) all.push({ id: s.id!, type: s.type, minutes: s.duration, date: s.createdAt });
    }
  }
  return { entries: all.sort((a, b) => b.date.getTime() - a.date.getTime()), failed };
}

export async function loadSat(signedIn: boolean): Promise<Sat[]> {
  return (await readPractice(signedIn)).entries;
}

export async function saveSat(sitting: Sitting, seconds: number, completed: boolean, signedIn: boolean): Promise<Sat | null> {
  const minutes = Math.round(seconds / 6) / 10;
  const sat: Sat = { id: crypto.randomUUID(), type: sitting.type, minutes, date: new Date() };
  if (signedIn) {
    const res = await meditationService.createMeditationSession({ type: sitting.type, duration: minutes, completed });
    if (res.success) return sat;
  }
  try {
    const stored: Stored = { id: sat.id, type: sitting.type, duration: minutes, date: sat.date.toISOString(), completed };
    localStorage.setItem(KEY, JSON.stringify([...readLocal(), stored]));
    return sat;
  } catch {
    return null;
  }
}

/** Minutes sat on each of the last `days` days, oldest first. */
export function perDay(all: Sat[], days: number, now = new Date()): number[] {
  const out = Array<number>(days).fill(0);
  for (const s of all) {
    const ago = daysBetween(s.date, now);
    if (ago >= 0 && ago < days) out[days - 1 - ago] += s.minutes;
  }
  return out;
}
