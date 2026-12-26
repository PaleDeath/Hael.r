import type { Answer, MentalHealthCategory, Question } from './types';

/*
 * Adapted from the GAD-7, PHQ-9, PSS, ISI and LSAS, with a few of our own in the same voice so a
 * return visit does not repeat itself. Mixing them means the result is a prompt for reflection,
 * not a validated score, and the pages say so.
 */

const scale = (...labels: string[]): Answer[] => labels.map((text, value) => ({ text, value }));
/** Good things happening often should lower the score. */
const reversed = (options: Answer[]): Answer[] => options.map((o) => ({ ...o, value: options.length - 1 - o.value }));

const DAYS = scale('Not at all', 'Several days', 'More than half the days', 'Nearly every day');
const OFTEN = scale('Never', 'Rarely', 'Sometimes', 'Often', 'Very often');
const MUCH = scale('Not at all', 'Slightly', 'Moderately', 'A lot', 'Extremely');

/** The stretch of time each topic asks about. */
export const WINDOW: Record<MentalHealthCategory, string> = {
  anxiety: 'Over the past two weeks',
  depression: 'Over the past two weeks',
  stress: 'Over the past month',
  sleep: 'Over the past two weeks',
  social: 'In general, lately',
};

/** Asked only when the answers around it call for it. */
export const SENSITIVE = 'dep-6';

const ask = (category: MentalHealthCategory, id: string, text: string, options: Answer[], weight = 1): Question => ({
  id,
  text,
  category,
  options,
  weight,
});

export const allQuestions: Question[] = [
  ask('anxiety', 'anx-1', 'How often have you felt nervous, anxious or on edge?', DAYS),
  ask('anxiety', 'anx-2', 'How often have you worried too much about different things?', DAYS),
  ask('anxiety', 'anx-3', 'How often have you had trouble relaxing?', DAYS),
  ask('anxiety', 'anx-4', 'How often have you been so restless that it was hard to sit still?', DAYS),
  ask('anxiety', 'anx-5', 'How often have you felt afraid, as if something awful might happen?', DAYS, 1.5),
  ask('anxiety', 'anx-6', 'How often has worry kept you from something you wanted to do?', DAYS, 1.5),
  ask('anxiety', 'anx-7', 'How often has your body felt it: a tight chest, a clenched jaw, a racing heart?', DAYS),
  ask('anxiety', 'anx-8', 'How often have small things annoyed you more than they should?', DAYS),

  ask('depression', 'dep-1', 'How often have you had little interest or pleasure in things you usually enjoy?', DAYS),
  ask('depression', 'dep-2', 'How often have you felt down, depressed or hopeless?', DAYS, 1.5),
  ask('depression', 'dep-4', 'How often have you felt tired, or had little energy?', DAYS),
  ask('depression', 'dep-5', 'How often have you felt bad about yourself, or that you have let people down?', DAYS, 1.5),
  ask('depression', SENSITIVE, 'How often have you thought you would be better off dead, or of hurting yourself?', DAYS, 2),
  ask('depression', 'dep-7', 'How often has it been hard to concentrate on something like reading or a film?', DAYS),
  ask('depression', 'dep-8', 'How often has starting an ordinary task felt like too much?', DAYS),
  ask('depression', 'dep-9', 'How often have you had no appetite, or eaten far more than you wanted?', DAYS),

  ask('stress', 'str-1', 'How often have you felt unable to control the important things in your life?', OFTEN),
  ask('stress', 'str-2', 'How often have you felt confident about handling your own problems?', reversed(OFTEN)),
  ask('stress', 'str-3', 'How often have you felt that things were going your way?', reversed(OFTEN)),
  ask('stress', 'str-4', 'How often have difficulties piled up so high that you could not get over them?', OFTEN, 1.5),
  ask('stress', 'str-5', 'How often have you been upset by something you did not see coming?', OFTEN),
  ask('stress', 'str-6', 'How often have you had real time to recover between one demand and the next?', reversed(OFTEN)),
  ask('stress', 'str-7', 'How often have you found you could not cope with everything you had to do?', OFTEN, 1.5),

  ask('sleep', 'slp-1', 'How much trouble have you had falling asleep?', MUCH),
  ask('sleep', 'slp-2', 'How much trouble have you had staying asleep?', MUCH),
  ask('sleep', 'slp-3', 'How do you feel about the way you are sleeping?', scale('Very happy with it', 'Happy with it', 'Neither way', 'Unhappy with it', 'Very unhappy with it')),
  ask('sleep', 'slp-4', 'How much has poor sleep got in the way of your days?', MUCH, 1.5),
  ask('sleep', 'slp-5', 'How worried are you about your sleep?', MUCH),
  ask('sleep', 'slp-6', 'How often have you woken up feeling rested?', reversed(OFTEN)),
  ask('sleep', 'slp-7', 'How often has your mind been too busy to let you sleep?', OFTEN),

  ask('social', 'soc-1', 'How anxious do you feel when you meet someone new?', MUCH),
  ask('social', 'soc-2', 'How often do you avoid places where you would have to meet new people?', OFTEN),
  ask('social', 'soc-3', 'How anxious do you feel speaking up in a group?', MUCH),
  ask('social', 'soc-4', 'How hard is it on you when someone criticises or rejects you?', MUCH),
  ask('social', 'soc-5', 'How often do you turn down plans you would have liked to say yes to?', OFTEN, 1.5),
  ask('social', 'soc-6', 'How often have you felt alone, even with people around?', OFTEN, 1.5),
  ask('social', 'soc-7', 'How often can you reach someone you trust when things are hard?', reversed(OFTEN)),
  ask('social', 'soc-8', 'How often do you replay a conversation afterwards, worrying how you came across?', OFTEN),
];

export const questionById = (id: string) => allQuestions.find((q) => q.id === id);
