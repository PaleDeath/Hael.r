import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useArt } from '../field/art';
import type { Figure } from '../field/figures';
import Page, { Dots } from '../page/Page';
import './auth.css';
import './recovery.css';

interface PageProps {
  title: string;
  step: 1 | 2 | 3;
  figure: Figure;
  from?: string;
  children: ReactNode;
}

export function RecoveryPage({ title, step, figure, from = '/', children }: PageProps) {
  const [focused, setFocused] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useArt({ figure, x: 0.47, y: 0.045, short: true, progress: focused ? 1 : 0 });

  useEffect(() => {
    setFocused(false);
    heading.current?.focus({ preventScroll: true });
    if ((heading.current?.getBoundingClientRect().top ?? 0) < 0) window.scrollTo(0, 0);
  }, [title]);

  return (
    <Page name="Password recovery" art="short">
      <div className="au recover">
        <nav className="au-nav" aria-label="Account">
          {from === '/profile' && step < 3 ?
            <Link to="/profile" replace><ArrowLeft size={17} aria-hidden /> Back to profile</Link> :
            <Link to="/login" replace state={{ from }}><ArrowLeft size={17} aria-hidden /> Back to sign in</Link>}
          <span className="recover-steps">
            Password recovery
            <Dots value={step} of={3} label={`Step ${step} of 3`} />
          </span>
        </nav>
        <section key={title} aria-labelledby="recovery-heading"
          onFocus={(e) => setFocused(e.target instanceof HTMLInputElement)} onBlur={() => setFocused(false)}>
          <h1 ref={heading} id="recovery-heading" className="pg-title" tabIndex={-1}>{title}<span>.</span></h1>
          {children}
        </section>
      </div>
    </Page>
  );
}

export function RecoverySubmit({ busy, label, waiting }: { busy: boolean; label: string; waiting: string }) {
  return (
    <button type="submit" className="hp-button" disabled={busy} data-pending={busy || undefined}>
      <span>{label}</span><ArrowRight size={19} strokeWidth={1.6} aria-hidden />
      {busy && <span className="au-working">{waiting}</span>}
    </button>
  );
}
