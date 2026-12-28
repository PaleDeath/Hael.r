import type { MoodActivity, MoodEntry, MoodState, MoodTag } from '../types';
import moodService from '../../../services/firebase.mood.service';

const KEY = 'moodData';

export interface Mood extends MoodEntry {
  cloud?: boolean;
}
/** 0 in energy or sleep means it was not given. */
export type Extras = Pick<MoodEntry, 'energy' | 'sleep' | 'activities' | 'notes' | 'tags'>;
export const NO_EXTRAS: Extras = { energy: 0, sleep: 0, activities: [], notes: '', tags: [] };

/** Pick only the editable details. Early entries may not have every field. */
export function detailsOf({ energy = 0, sleep = 0, activities = [], notes = '', tags = [] }: Partial<Extras>): Extras {
  return { energy, sleep, activities, notes, tags };
}

export function hasDetails(day: Extras) {
  return !!(day.notes.trim() || day.energy || day.sleep || day.activities.length || day.tags.length);
}

export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The order this browser writes dates in, e.g. ['day','month','year']. */
const localOrder = () =>
  new Intl.DateTimeFormat().formatToParts(new Date(2024, 0, 2)).flatMap((p) => (p.type === 'literal' ? [] : [p.type]));

/** Older entries were saved the way the browser writes dates, which the Date parser misreads in most countries. */
export function dayOf(saved: string, order?: string[]): Date | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})(T)?/.exec(saved);
  if (iso) return iso[4] ? new Date(saved) : new Date(+iso[1], +iso[2] - 1, +iso[3]);
  const n = saved.match(/\d+/g)?.map(Number);
  if (!n || n.length < 3) return null;
  order ??= localOrder();
  const part = (name: string) => n[(order as string[]).indexOf(name)];
  const d = new Date(part('year'), part('month') - 1, part('day'));
  return Number.isNaN(d.getTime()) ? null : d;
}

export const daysBetween = (a: Date, b: Date) =>
  Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);

function readLocal(): Mood[] {
  try {
    const state = JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<MoodState>;
    return (state.entries ?? []).flatMap((e) => {
      const day = dayOf(e.date);
      return day ? [{ ...NO_EXTRAS, ...e, date: ymd(day) }] : [];
    });
  } catch {
    return [];
  }
}

function writeLocal(entries: Mood[]): boolean {
  try {
    const state: MoodState = { entries, streak: 0, lastEntryDate: entries[0]?.date ?? null };
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Newest first, one a day. */
function tidy(all: Mood[]): Mood[] {
  const seen = new Set<string>();
  return all.sort((a, b) => b.date.localeCompare(a.date)).filter((e) => !seen.has(e.date) && seen.add(e.date));
}

export async function readMoodLog(signedIn: boolean) {
  const local = readLocal();
  if (!signedIn) return { entries: tidy(local), failed: false };
  const res = await moodService.getUserMoodEntries(120);
  const cloud: Mood[] = (res.success && 'moodEntries' in res && res.moodEntries ? res.moodEntries : []).map((e) => ({
    id: e.id!,
    date: ymd(e.date),
    mood: e.mood,
    ...detailsOf(e),
    cloud: true,
  }));
  return { entries: tidy([...cloud, ...local]), failed: !res.success };
}

export async function loadMoods(signedIn: boolean): Promise<Mood[]> {
  return (await readMoodLog(signedIn)).entries;
}

/** Adds today, or changes it. Returns null when nothing could be kept anywhere. */
export async function saveMood(mood: number, extras: Extras, today: Mood | undefined, signedIn: boolean): Promise<Mood | null> {
  const data = {
    mood,
    ...detailsOf(extras),
    activities: extras.activities as MoodActivity[],
    tags: extras.tags as MoodTag[],
  };
  if (signedIn && (!today || today.cloud)) {
    if (today) {
      const res = await moodService.updateMoodEntry(today.id, data);
      return res.success ? { ...today, ...data } : null;
    }
    const res = await moodService.createMoodEntry(data);
    if (res.success && 'moodEntry' in res && res.moodEntry?.id) {
      return { id: res.moodEntry.id, date: ymd(new Date()), ...data, cloud: true };
    }
  }
  const entry: Mood = { id: today?.id ?? crypto.randomUUID(), date: ymd(new Date()), ...data };
  return writeLocal(tidy([entry, ...readLocal().filter((e) => e.date !== entry.date)])) ? entry : null;
}

const mean = (list: Mood[]) => list.reduce((sum, e) => sum + e.mood, 0) / list.length;

const IN_A_DAY: Record<string, string> = {
  exercise: 'exercise',
  meditation: 'meditation',
  reading: 'reading',
  socializing: 'people',
  work: 'work',
  hobbies: 'a hobby',
  nature: 'time outside',
  rest: 'rest',
};

/** The clearest link between a day's shape and its weather, or null until there is enough to say. */
export function pattern(entries: Mood[]): string | null {
  const found: { gap: number; text: string }[] = [];
  const compare = (withIt: Mood[], without: Mood[], clearer: string, heavier: string) => {
    if (withIt.length < 3 || without.length < 3) return;
    const gap = mean(withIt) - mean(without);
    if (Math.abs(gap) >= 1) found.push({ gap: Math.abs(gap), text: gap > 0 ? clearer : heavier });
  };
  const slept = entries.filter((e) => e.sleep > 0);
  compare(
    slept.filter((e) => e.sleep >= 7),
    slept.filter((e) => e.sleep < 7),
    'Days after seven hours of sleep or more have been clearer.',
    'More sleep has not meant clearer days for you, so far.',
  );
  const detailed = entries.filter((e) => e.activities.length);
  for (const [key, name] of Object.entries(IN_A_DAY)) {
    compare(
      detailed.filter((e) => e.activities.includes(key)),
      detailed.filter((e) => !e.activities.includes(key)),
      `Days with ${name} in them have been clearer.`,
      `Days with ${name} in them have been heavier.`,
    );
  }
  return found.sort((a, b) => b.gap - a.gap)[0]?.text ?? null;
}
