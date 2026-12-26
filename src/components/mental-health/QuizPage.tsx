import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { recordAssessmentDay } from '../../services/wellness-local.service';
import { prefersReducedMotion } from '../../utils/motion';
import { useArt } from '../field/art';
import type { Figure } from '../field/figures';
import Page, { Dots } from '../page/Page';
import { analyzeResponses } from './analyzer';
import Results from './Results';
import { LENGTH, nextQuestion, weightOf } from './questionLogic';
import { questionById, SENSITIVE, WINDOW } from './questions';
import { loadCheckIns, recentQuestions, saveCheckIn, type CheckIn } from './records';
import type { MentalHealthCategory } from './types';
import './assessment.css';

export const PICTURE: Record<MentalHealthCategory, Figure> = {
  anxiety: 'knot',
  depression: 'cloud',
  stress: 'stones',
  sleep: 'moon',
  social: 'pair',
};

interface Step {
  id: string;
  why: string;
}

export default function QuizPage() {
  const { isAuthenticated } = useAuth();
  const [steps, setSteps] = useState<Step[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState<{ entry: CheckIn; previous?: CheckIn; kept: string } | null>(null);
  const recent = useRef<string[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const wait = useRef<number>();

  const step = steps[steps.length - 1];
  const question = step && questionById(step.id);

  useArt(
    question && !done
      ? { figure: PICTURE[question.category], x: 0.52, scale: 1.02, short: true, unrest: weightOf(answers, question.category) }
      : { figure: 'tree', x: 0.57, scale: 0.95 },
  );

  useEffect(() => () => window.clearTimeout(wait.current), []);
  useEffect(() => {
    if (!step) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const begin = () => {
    recent.current = recentQuestions();
    const { question: first, why } = nextQuestion({}, [], recent.current);
    setAnswers({});
    setDone(null);
    setSteps([{ id: first.id, why }]);
  };

  const finish = async (all: Record<string, number>, path: string[]) => {
    const entry = { date: new Date().toISOString(), result: analyzeResponses(all), answers: all, questionPath: path };
    recordAssessmentDay();
    const [previous] = await loadCheckIns(isAuthenticated);
    setDone({ entry: { ...entry, id: entry.date }, previous, kept: '' });
    window.scrollTo(0, 0);
    const kept = await saveCheckIn(entry, isAuthenticated);
    setDone((d) => d && { ...d, kept });
  };

  const choose = useCallback(
    (value: number) => {
      if (!question || picked !== null) return;
      setPicked(value);
      const all = { ...answers, [question.id]: value };
      // Long enough to see the choice land.
      wait.current = window.setTimeout(
        () => {
          setAnswers(all);
          setPicked(null);
          const path = steps.map((s) => s.id);
          if (path.length >= LENGTH) return void finish(all, path);
          const { question: next, why } = nextQuestion(all, path, recent.current);
          setSteps([...steps, { id: next.id, why }]);
        },
        prefersReducedMotion() ? 120 : 420,
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [question, picked, answers, steps],
  );

  const back = () => {
    if (picked !== null || steps.length < 2) return;
    const previous = steps[steps.length - 2].id;
    // Later questions depended on these answers, so both go.
    const rest = { ...answers };
    delete rest[previous];
    if (question) delete rest[question.id];
    setAnswers(rest);
    setSteps(steps.slice(0, -1));
  };

  useEffect(() => {
    if (!question || done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= question.options.length) choose(question.options[n - 1].value);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [question, done, choose]);

  if (done) return <Results {...done} unsafe={(done.entry.answers[SENSITIVE] ?? 0) > 0} onAgain={begin} />;

  if (!question) {
    return (
      <Page name="Assessment">
        <h1 className="pg-title">How have you really been?</h1>
        <p className="hp-body">
          Ten questions, about two minutes. They follow your answers: say sleep has been hard and it asks more about
          sleep. Next time it asks different ones.
        </p>
        <div className="pg-actions">
          <button type="button" className="hp-button" onClick={begin}>
            Begin
          </button>
          <Link to="/assessment-history" className="hp-link">
            Past check-ins
          </Link>
        </div>
      </Page>
    );
  }

  return (
    <Page name="Assessment" art="short">
      <div className="as-top">
        <Dots value={steps.length} of={LENGTH} label={`Question ${steps.length} of ${LENGTH}`} />
        {steps.length > 1 && (
          <button type="button" className="hp-link" onClick={back}>
            Back
          </button>
        )}
      </div>
      <section key={question.id} className="as-ask">
        <p className="as-why">{step.why || `${WINDOW[question.category]}.`}</p>
        <h1 ref={heading} tabIndex={-1} className="pg-title-small">
          {question.text}
        </h1>
        <ul className="as-options" data-picked={picked !== null || undefined}>
          {question.options.map((o, i) => (
            <li key={o.text}>
              <button type="button" onClick={() => choose(o.value)} data-on={picked === o.value || undefined}>
                <i style={{ '--size': i } as React.CSSProperties} />
                {o.text}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </Page>
  );
}
