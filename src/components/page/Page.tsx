import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { prefersReducedMotion } from '../../utils/motion';
import './page.css';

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
      <Link to="/" className="pg-home" aria-label="Hael.r, home">
        Hael<i />r
      </Link>
      <main className="pg-main">{children}</main>
      <footer className="pg-foot">
        <p>
          Hael.r is a place to check in, not a medical service. If you need someone now, call <a href="tel:14416">14416</a>{' '}
          (Tele-MANAS, India, free at any hour) or find a line near you at{' '}
          <a href="https://findahelpline.com" target="_blank" rel="noreferrer">
            findahelpline.com
          </a>
          .
        </p>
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
