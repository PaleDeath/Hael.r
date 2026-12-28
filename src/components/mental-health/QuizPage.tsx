import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { recordAssessmentDay } from '../../services/wellness-local.service';
import { prefersReducedMotion } from '../../utils/motion';
import { pulseArt, useArt } from '../field/art';
import Page, { Dots } from '../page/Page';
import { analyzeResponses } from './analyzer';
import { assessmentArt } from './assessmentArt';
import Results from './Results';
import { LENGTH, nextQuestion, weightOf } from './questionLogic';
import { questionById, SENSITIVE, WINDOW } from './questions';
import { loadCheckIns, recentQuestions, saveCheckIn, type CheckIn } from './records';
import './assessment.css';

interface Step {
  id: string;
  why: string;
}

function firstStep(recent: string[]): Step {
  const { question, why } = nextQuestion({}, [], recent);
  return { id: question.id, why };
}

export default function QuizPage() {
  const { isAuthenticated } = useAuth();
  const entry = useLocation().state?.checkIn;
  const [recent, setRecent] = useState(recentQuestions);
  const [steps, setSteps] = useState<Step[]>(() =>
    entry === 'brain' || entry === 'start' ? [firstStep(recent)] : [],
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [picked, setPicked] = useState<number | null>(null);
  const [done, setDone] = useState<{
    entry: CheckIn;
    previous?: CheckIn;
    kept: Awaited<ReturnType<typeof saveCheckIn>> | null;
  } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const wait = useRef<number>();

  const step = steps[steps.length - 1];
  const question = step && questionById(step.id);

  const fromBrain = entry === 'brain' && steps.length === 1;
  const drawing = question
    ? { ...assessmentArt(question.category, weightOf(answers, question.category)), fromBrain }
    : { figure: 'tree' as const, x: 0.57, scale: 0.95 };
  useArt(done ? null : drawing);

  useEffect(() => () => window.clearTimeout(wait.current), []);
  useEffect(() => {
    if (!step) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  const begin = () => {
    const latest = recentQuestions();
    setRecent(latest);
    setAnswers({});
    setDone(null);
    setSteps([firstStep(latest)]);
  };

  const finish = useCallback(async (all: Record<string, number>, path: string[]) => {
    const date = new Date().toISOString();
    const result = { date, result: analyzeResponses(all), answers: all, questionPath: path };
    const completed = { ...result, id: date };
    // Never make the result or immediate support wait for storage.
    setDone({ entry: completed, kept: null });
    try {
      recordAssessmentDay();
    } catch {
      // Tracking the day is optional when browser storage is blocked.
    }
    const [previous] = await loadCheckIns(isAuthenticated).catch(() => []);
    const kept = await saveCheckIn(result, isAuthenticated).catch(() => 'nowhere' as const);
    setDone((d) => d?.entry === completed ? { ...d, previous, kept } : d);
  }, [isAuthenticated]);

  const choose = useCallback(
    (value: number) => {
      if (!question || picked !== null || wait.current !== undefined) return;
      setPicked(value);
      const calm = prefersReducedMotion();
      if (!calm) pulseArt();
      const all = { ...answers, [question.id]: value };
      // Long enough to see the choice land.
      wait.current = window.setTimeout(
        () => {
          wait.current = undefined;
          setAnswers(all);
          setPicked(null);
          const path = steps.map((s) => s.id);
          if (path.length >= LENGTH) return void finish(all, path);
          const { question: next, why } = nextQuestion(all, path, recent);
          setSteps([...steps, { id: next.id, why }]);
        },
        calm ? 120 : 420,
      );
    },
    [question, picked, answers, steps, recent, finish],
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
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element)?.closest?.('dialog')) return;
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
        <section className="as-intro">
          <p className="hp-part">Ten questions · About two minutes</p>
          <h1 className="pg-title">How have you been feeling?</h1>
          <p className="hp-body">
            The questions follow your answers. If sleep has been hard, for instance, you’ll get more questions about sleep.
          </p>
          <div className="pg-actions">
            <button type="button" className="hp-button" onClick={begin}>
              Begin <ArrowRight size={20} strokeWidth={1.55} aria-hidden />
            </button>
            <Link to="/assessment-history" className="hp-link">Past check-ins</Link>
          </div>
        </section>
      </Page>
    );
  }

  return (
    <Page name="Assessment" art="short">
      <div className="as-top" data-arriving={fromBrain || undefined}>
        <span className="as-count" aria-hidden>
          <b>{String(steps.length).padStart(2, '0')}</b> / {LENGTH}
        </span>
        <Dots value={steps.length} of={LENGTH} label={`Question ${steps.length} of ${LENGTH}`} />
        {steps.length > 1 ? (
          <button type="button" className="as-back" onClick={back} disabled={picked !== null}>
            <ArrowLeft size={16} strokeWidth={1.6} aria-hidden /> Back
          </button>
        ) : (
          <Link className="as-back" to="/assessment-history">Past check-ins</Link>
        )}
      </div>
      <section key={question.id} className="as-ask">
        <p className="as-why" id="as-context">{step.why || `${WINDOW[question.category]}.`}</p>
        <h1 ref={heading} tabIndex={-1} className="pg-title-small" aria-describedby="as-context">
          <span className="sr-only">Question {steps.length} of {LENGTH}. </span>
          {question.text}
        </h1>
        <ul className="as-options" data-picked={picked !== null || undefined}>
          {question.options.map((o, i) => (
            <li key={o.text}>
              <button type="button" onClick={() => choose(o.value)} data-on={picked === o.value || undefined}
                aria-pressed={picked === o.value} aria-disabled={picked !== null} aria-keyshortcuts={String(i + 1)}>
                <i aria-hidden style={{ '--size': i } as React.CSSProperties}>
                  {picked === o.value && <Check size={15} strokeWidth={2.2} />}
                </i>
                {o.text}
                <kbd aria-hidden>{i + 1}</kbd>
              </button>
            </li>
          ))}
        </ul>
        {steps.length === 1 && (
          <p className="as-info pg-note">
            The questions follow your answers. {isAuthenticated
              ? 'We save your check-in to your account when connected.'
              : 'We save your check-in on this device.'}
          </p>
        )}
      </section>
    </Page>
  );
}
