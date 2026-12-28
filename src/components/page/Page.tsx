import type { ReactNode } from 'react';
import { Helmet } from 'react-helmet-async';
import { ArrowUp } from 'lucide-react';
import Rosette from '../Rosette';
import { prefersReducedMotion } from '../../utils/motion';
import './page.css';

/** A short status for waiting on data within an open page. */
export function Loading({ children }: { children: ReactNode }) {
  return <p role="status" className="pg-wait pg-note">
    <span aria-hidden="true"><i /><i /><i /></span>{children}
  </p>;
}

interface PageProps {
  name: string;
  children: ReactNode;
  /** 'half' keeps the words on the left and leaves the right to the dots */
  width?: 'half' | 'full';
  /** Phones: leave room at the top for the dots */
  art?: boolean | 'short';
}

/** The frame every page after the home page shares. */
export default function Page({ name, children, width = 'half', art = true }: PageProps) {
  return (
    <div className="hp pg" data-calm={prefersReducedMotion() || undefined} data-width={width} data-art={art === true ? 'tall' : art || undefined}>
      <Helmet>
        <title>{`${name} · Hael.r`}</title>
      </Helmet>
      <main tabIndex={-1} className="pg-main">{children}</main>
      <footer className="pg-foot">
        <Rosette compact petals={8} />
        <p>
          Hael.r is a place to check in, not a medical service. If you need someone now, call <a href="tel:14416">14416</a>{' '}
          (Tele-MANAS, India, free at any hour) or find a line near you at{' '}
          <a href="https://findahelpline.com" target="_blank" rel="noreferrer">
            findahelpline.com
          </a>
          .
        </p>
        <button type="button" className="pg-top no-print" onClick={() => {
          document.querySelector<HTMLElement>('.pg-main')?.focus({ preventScroll: true });
          window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'instant' : 'smooth' });
        }}>Back to top <ArrowUp size={17} strokeWidth={1.6} aria-hidden /></button>
      </footer>
    </div>
  );
}

/** A row of full stops, filled up to a value. The one chart shape used across the pages. */
export function Dots({ value, of, label }: { value: number; of: number; label: string }) {
  const filled = Math.round(Math.min(of, Math.max(0, value)));
  return (
    <span className="pg-dots" role="img" aria-label={label}>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} data-on={i < filled || undefined} style={{ '--i': i } as React.CSSProperties} />
      ))}
    </span>
  );
}
