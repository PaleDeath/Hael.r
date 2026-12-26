import type { AnalysisResult, MentalHealthCategory } from './types';
import { CATEGORIES, weightOf } from './questionLogic';

type Severity = 'low' | 'moderate' | 'high';

export const NAMES: Record<MentalHealthCategory, string> = {
  anxiety: 'Worry',
  depression: 'Mood',
  stress: 'Stress',
  sleep: 'Sleep',
  social: 'People',
};

export const LEVELS: Record<Severity, string> = { low: 'Settled', moderate: 'Some strain', high: 'A lot' };

const SUMMARY: Record<MentalHealthCategory, Record<Severity, string>> = {
  anxiety: {
    low: 'Worry is not running the show right now.',
    moderate: 'Worry is taking up more room than it needs to.',
    high: 'Worry is with you most of the time. That is tiring, and it can be treated.',
  },
  depression: {
    low: 'Your mood is holding up.',
    moderate: 'Your mood has been low on a fair number of days.',
    high: 'Your mood has been low for a while. This is worth telling someone about.',
  },
  stress: {
    low: 'What you carry and what you can manage look about even.',
    moderate: 'The load is a bit more than you have room for.',
    high: 'You are carrying more than one person can recover from alone.',
  },
  sleep: {
    low: 'Sleep is doing its job.',
    moderate: 'Sleep is patchy. That makes everything else feel harder.',
    high: 'Sleep is badly disturbed. Fixing nights first often eases the rest.',
  },
  social: {
    low: 'Being around people is not costing you much.',
    moderate: 'People take some effort at the moment.',
    high: 'Being around people is hard right now, and it may be leaving you alone with this.',
  },
};

const HELP: Record<MentalHealthCategory, string[]> = {
  anxiety: [
    'When it rises, breathe out for longer than you breathe in. Six slow breaths is enough to feel it.',
    'Write the worry down with one next step beside it. If there is no step, it can wait until morning.',
    'Go easy on caffeine after midday. It feels a lot like worry.',
  ],
  depression: [
    'Pick one small thing you used to like and do it before you feel like it. The feeling tends to follow.',
    'Get outside in daylight once a day, even for ten minutes.',
    'Tell one person how it has really been. If it has lasted more than two weeks, make that person a doctor.',
  ],
  stress: [
    'Name the two things pressing hardest. Drop, delay or hand over one part of either this week.',
    'Guard one half hour a day that belongs to nobody else.',
    'Walk for ten minutes after the hardest part of the day. It helps your body stand down.',
  ],
  sleep: [
    'Get up at the same time every day, even after a bad night. It matters more than when you go to bed.',
    'If you are awake for twenty minutes, get up and do something dull in low light until you are sleepy.',
    'If it has gone on for a month, ask a doctor about CBT-I. It is the treatment with the best record.',
  ],
  social: [
    'Send one short message to someone easy. It does not need a reason.',
    'Choose small and short: one person, one hour, a clear end.',
    'After a conversation, name one thing that went fine before you replay the rest.',
  ],
};

const list = (names: string[]) => names.join(' and ');

export const analyzeResponses = (answers: Record<string, number>): AnalysisResult => {
  const categories = {} as AnalysisResult['categories'];
  for (const c of CATEGORIES) {
    const score = Math.round(weightOf(answers, c) * 100);
    const severity: Severity = score < 33 ? 'low' : score < 66 ? 'moderate' : 'high';
    categories[c] = { score, severity, summary: SUMMARY[c][severity] };
  }
  const ranked = [...CATEGORIES].sort((a, b) => categories[b].score - categories[a].score);
  const high = ranked.filter((c) => categories[c].severity === 'high').slice(0, 2);
  const some = ranked.filter((c) => categories[c].severity === 'moderate').slice(0, 2);
  const lead = high.length ? high : some;

  const overallAnalysis = high.length
    ? `${list(high.map((c, i) => (i ? NAMES[c].toLowerCase() : NAMES[c])))} ${high.length > 1 ? 'are' : 'is'} asking for the most.`
    : some.length
      ? `Mostly holding. ${list(some.map((c, i) => (i ? NAMES[c].toLowerCase() : NAMES[c])))} could use some care.`
      : 'Steady, all round.';

  return {
    categories,
    overallAnalysis,
    recommendations: lead.length
      ? lead.length > 1
        ? [...HELP[lead[0]].slice(0, 2), ...HELP[lead[1]].slice(0, 2)]
        : HELP[lead[0]]
      : ['Notice what has been working, and keep doing it.', 'Come back in a couple of weeks. Small changes are easier to catch early.'],
  };
};

/** Heaviest topic first. Older saved results could go past 100, so they are capped here. */
export const ranked = (result: AnalysisResult) =>
  CATEGORIES.filter((c) => result.categories[c])
    .map((c) => ({ c, ...result.categories[c], score: Math.min(100, Math.round(result.categories[c].score)) }))
    .sort((a, b) => b.score - a.score);
