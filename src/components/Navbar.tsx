import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowUpRight, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { prefersReducedMotion } from '../utils/motion';
import Rosette from './Rosette';
import './navigation.css';

declare global {
  interface Window {
    lenis?: { stop: () => void; start: () => void; scrollTo: (top: number, options: { duration: number }) => void };
  }
}

const pages = [
  { path: '/', label: 'Home', hint: 'Explore the mind, one small detail at a time.', petals: 8 },
  { path: '/dashboard', label: 'Dashboard', hint: 'See your week, one day at a time.', petals: 9 },
  { path: '/assessment', label: 'Assessment', hint: 'Take a moment with ten short questions.', petals: 10 },
  { path: '/assessment-history', label: 'History', hint: 'Look back at your past check-ins.', petals: 12 },
  { path: '/mood-tracker', label: 'Mood', hint: 'Log how today feels and see the pattern over time.', petals: 5 },
  { path: '/meditation', label: 'Meditation', hint: 'Choose a quiet place to begin.', petals: 6 },
  { path: '/brain-training', label: 'Brain training', hint: 'Play a game of memory, attention or speed.', petals: 4 },
  { path: '/community', label: 'Community', hint: 'Read what others are sharing or start a conversation.', petals: 7 },
];

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link className="site-brand" to="/" onClick={onClick} aria-label="Hael.r home">
      <Rosette compact petals={8} />
      <span>Hael<i />r</span>
    </Link>
  );
}

function hasHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem('savedAssessments') || '[]');
    return Array.isArray(saved) && saved.length > 0;
  } catch {
    return false;
  }
}

export default function Navbar({ onMotion }: { onMotion?: () => void }) {
  const calm = prefersReducedMotion();
  const { pathname } = useLocation();
  const { isAuthenticated, userProfile, currentUser, logout } = useAuth();
  const current = pages.find(p => p.path === pathname || pathname.startsWith(p.path + '/'));
  const [preview, setPreview] = useState(pages[0]);
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const name = userProfile?.firstName || currentUser?.displayName?.split(' ')[0] || 'Your account';

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const menu = dialog.current!;
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = 'hidden';
    window.lenis?.stop();
    menu.showModal();
    return () => {
      menu.close();
      html.style.overflow = overflow;
      window.lenis?.start();
    };
  }, [open]);

  const close = () => setOpen(false);
  const signOut = async () => {
    setLeaving(true);
    setFailed(false);
    try {
      if ((await logout()).success) close();
      else setFailed(true);
    } catch {
      setFailed(true);
    } finally {
      setLeaving(false);
    }
  };

  return (
    <nav className="site-nav" aria-label="Main" data-calm={calm || undefined}>
      <div className="site-bar">
        <Brand />
        {current && current.path !== '/' && <span className="site-place">{current.label}</span>}
        {pathname === '/profile' && <span className="site-place">Profile</span>}
        {current && isAuthenticated && pathname !== '/dashboard' && <Link className="site-week" to="/dashboard">Dashboard</Link>}
        {current && (
          <Link className="site-account" to={isAuthenticated ? '/profile' : '/login'} aria-label={isAuthenticated ? 'Your profile' : undefined}>
            {isAuthenticated ? name : 'Sign in'}
          </Link>
        )}
      </div>
      <button
        className="site-menu"
        aria-haspopup="dialog"
        aria-controls="nav-overlay-dialog"
        aria-expanded={open}
        onClick={() => {
          setPreview(current ?? pages[0]);
          setFailed(false);
          setSaved(hasHistory());
          setOpen(true);
        }}
      >
        Menu <span aria-hidden />
      </button>
      <dialog id="nav-overlay-dialog" className="site-directory" ref={dialog} aria-label="Menu" onCancel={close} data-lenis-prevent>
        <div className="site-sheet">
          <div className="site-sheet-head">
            <Brand onClick={close} />
            <button className="site-close" onClick={close}>Close <X size={25} strokeWidth={1.3} /></button>
          </div>
          <div className="site-map">
            {open && (
              <div className="site-preview" aria-hidden="true">
                <Rosette petals={preview.petals} />
                <p key={preview.path}>{preview.hint}</p>
              </div>
            )}
            <ol onMouseLeave={() => setPreview(current ?? pages[0])}>
              {pages.map((p, i) => (
                <li key={p.path}>
                  <Link to={p.path} onClick={close} aria-current={p === current ? 'page' : undefined}
                    onMouseEnter={() => setPreview(p)} onFocus={() => setPreview(p)}>
                    <small aria-hidden>0{i + 1}</small>
                    {p.label}
                    {saved && p.path === '/assessment-history' && <i aria-label="Saved check-ins" />}
                    <ArrowUpRight aria-hidden strokeWidth={1.2} />
                  </Link>
                </li>
              ))}
            </ol>
          </div>
          <div className="site-sheet-foot">
            {onMotion && (
              <button className="site-motion" onClick={onMotion}>Turn motion {calm ? 'on' : 'off'}</button>
            )}
            {isAuthenticated ? (
              <>
                {failed && <span role="alert">Couldn’t sign out. Try again.</span>}
                <Link to="/profile" onClick={close}>Profile <ArrowUpRight size={17} /></Link>
                <button onClick={signOut} disabled={leaving}>{leaving ? 'Signing out…' : 'Sign out'}</button>
              </>
            ) : (
              <><Link to="/login" onClick={close}>Sign in</Link><Link to="/register" onClick={close}>Create an account <ArrowUpRight size={17} /></Link></>
            )}
          </div>
        </div>
      </dialog>
    </nav>
  );
}
