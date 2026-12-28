import { type ReactNode, Suspense, useEffect, useRef } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { ArrowRight, RefreshCw } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useArt } from '../field/art';
import Navbar from '../Navbar';
import Rosette from '../Rosette';
import Page, { Loading } from './Page';

function Opening() {
  return <Page name="Opening" art={false} width="full">
    <div className="pg-opening">
      <Rosette petals={8} />
      <Loading>Opening Hael.r…</Loading>
    </div>
  </Page>;
}

export function Notice({ failed = false }: { failed?: boolean }) {
  const { pathname } = useLocation();
  const heading = useRef<HTMLHeadingElement>(null);
  useArt({ figure: 'compass', x: 0.47, short: true });
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [pathname]);
  return <Page name={failed ? 'Page unavailable' : 'Page not found'} art="short">
    <section className="pg-notice">
      <p className="hp-part">{failed ? 'Page unavailable' : '404 · Page not found'}</p>
      <h1 className="pg-title" ref={heading} tabIndex={-1}>
        {failed ? 'Something went wrong' : 'We can’t find this page'}<span>.</span>
      </h1>
      <p className="hp-body">{failed ? 'This page didn’t open properly. You can reload it or choose another place to go.' :
        'The link may have changed. You can start from home or pick up where you left off.'}</p>
      <div className="pg-actions">
        {failed ? <button className="hp-button" onClick={() => window.location.reload()}>
          Reload page <RefreshCw size={17} aria-hidden />
        </button> : <Link className="hp-button" to="/">Go home <ArrowRight size={19} aria-hidden /></Link>}
        {failed && pathname !== '/' ? <Link className="hp-link" to="/">Go home</Link> :
          <Link className="hp-link" to="/dashboard">Open dashboard</Link>}
      </div>
    </section>
  </Page>;
}

/** Reset after navigation without remounting a form when its search parameters change. */
export function RouteBoundary({ children, onMotion }: { children: ReactNode; onMotion: () => void }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKeys={[pathname]} fallback={<><Navbar onMotion={onMotion} /><Notice failed /></>}>
    <Suspense fallback={<Opening />}>{children}</Suspense>
  </ErrorBoundary>;
}
