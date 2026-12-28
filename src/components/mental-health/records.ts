import type { AnalysisResult } from './types';
import assessmentService from '../../services/firebase.assessment.service';

const KEY = 'savedAssessments';

export interface CheckIn {
  id: string;
  date: string;
  result: AnalysisResult;
  answers: Record<string, number>;
  questionPath: string[];
  /** Kept in the account rather than on this device */
  cloud?: boolean;
}

function readLocal(): CheckIn[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]') as CheckIn[];
    return saved.filter((c) => c?.result?.categories && Number.isFinite(Date.parse(c.date)))
      .map((c) => ({ ...c, cloud: false, id: c.id ?? c.date }));
  } catch {
    return [];
  }
}

function writeLocal(all: CheckIn[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
    return true;
  } catch {
    return false; // Storage full or blocked.
  }
}

const newestFirst = (a: CheckIn, b: CheckIn) => Date.parse(b.date) - Date.parse(a.date);

/** Device entries and up to 100 recent check-ins from the account. Newest first. */
export async function readHistory(signedIn: boolean) {
  const local = readLocal();
  if (!signedIn) return { entries: local.sort(newestFirst), failed: false };
  const res = await assessmentService.getUserAssessments(1, 100, false).catch(() => null);
  if (!res?.success || !res.assessments) return { entries: local.sort(newestFirst), failed: true };
  const usable = res.assessments.filter(a => a.id && a.categories && Number.isFinite(a.createdAt?.getTime()));
  const cloud: CheckIn[] = usable.map((a) => ({
    id: a.id!,
    date: a.createdAt.toISOString(),
    result: {
      categories: a.categories as AnalysisResult['categories'],
      overallAnalysis: a.overallAnalysis,
      recommendations: a.recommendations,
    },
    answers: a.answers,
    questionPath: a.questionPath,
    cloud: true,
  }));
  return { entries: [...cloud, ...local].sort(newestFirst), failed: usable.length !== res.assessments.length };
}

export async function loadCheckIns(signedIn: boolean): Promise<CheckIn[]> {
  return (await readHistory(signedIn)).entries;
}

/** Says where it ended up, because people should know where their answers live. */
export async function saveCheckIn(entry: Omit<CheckIn, 'id' | 'cloud'>, signedIn: boolean): Promise<'account' | 'device' | 'nowhere'> {
  if (signedIn) {
    const res = await assessmentService.createAssessment({
      answers: entry.answers,
      questionPath: entry.questionPath,
      ...entry.result,
    });
    if (res.success) return 'account';
  }
  return writeLocal([...readLocal(), { ...entry, id: entry.date }]) ? 'device' : 'nowhere';
}

export async function removeCheckIn(entry: CheckIn): Promise<boolean> {
  if (entry.cloud) return (await assessmentService.deleteAssessment(entry.id)).success;
  return writeLocal(readLocal().filter((c) => c.id !== entry.id));
}

/** Questions from the last two check-ins on this device, so the next one can ask others. */
export const recentQuestions = () => readLocal().sort(newestFirst).slice(0, 2).flatMap((c) => c.questionPath ?? []);
