import type { MentalHealthCategory, Question } from './types';
import { allQuestions, questionById, SENSITIVE } from './questions';

export const LENGTH = 10;
export const CATEGORIES: MentalHealthCategory[] = ['anxiety', 'depression', 'stress', 'sleep', 'social'];

const TOPIC: Record<MentalHealthCategory, string> = {
  anxiety: 'worry',
  depression: 'your mood',
  stress: 'the pressure you are under',
  sleep: 'your sleep',
  social: 'being around people',
};

type Answers = Record<string, number>;

/** 0 to 1: how heavy the answers in a topic are, whatever scale each question uses. */
export function weightOf(answers: Answers, category: MentalHealthCategory): number {
  let sum = 0;
  let most = 0;
  for (const q of allQuestions) {
    if (q.category !== category || answers[q.id] === undefined) continue;
    sum += (answers[q.id] / (q.options.length - 1)) * q.weight;
    most += q.weight;
  }
  return most ? sum / most : 0;
}

/**
 * The next question. First one from each topic in a new order every time, then follow the answers:
 * heavier topics get more questions, up to three extra. Questions from recent check-ins wait their turn.
 */
export function nextQuestion(
  answers: Answers,
  path: string[],
  recent: string[],
  random = Math.random,
): { question: Question; why: string } {
  const asked = (c: MentalHealthCategory) => path.filter((id) => questionById(id)?.category === c).length;
  const pick = (c: MentalHealthCategory): Question | undefined => {
    const open = allQuestions.filter((q) => q.category === c && q.id !== SENSITIVE && !path.includes(q.id));
    const fresh = open.filter((q) => !recent.includes(q.id));
    const pool = fresh.length ? fresh : open;
    return pool[Math.floor(random() * pool.length)];
  };

  const unopened = CATEGORIES.filter((c) => !asked(c));
  if (unopened.length) {
    const category = unopened[Math.floor(random() * unopened.length)];
    return { question: pick(category)!, why: '' };
  }

  // A low mood is always asked about safety before the end.
  const low = weightOf(answers, 'depression');
  if (low >= 0.5 && !path.includes(SENSITIVE) && (asked('depression') >= 2 || path.length >= LENGTH - 1)) {
    return { question: questionById(SENSITIVE)!, why: 'This one is a hard question. You can take your time.' };
  }

  const ranked = CATEGORIES.filter((c) => asked(c) < 4)
    .map((c) => ({ c, pull: weightOf(answers, c) - 0.16 * (asked(c) - 1) + random() * 0.08 }))
    .sort((a, b) => b.pull - a.pull);
  const { c } = ranked[0];
  const weight = weightOf(answers, c);
  const why =
    weight >= 0.5
      ? `You said ${TOPIC[c]} has been hard, so a little more about that.`
      : weight >= 0.25
        ? `A little more about ${TOPIC[c]}.`
        : 'Nothing heavy there. One more to be sure.';
  return { question: pick(c)!, why };
}
