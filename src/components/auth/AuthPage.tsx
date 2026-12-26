import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useArt } from '../field/art';
import Page from '../page/Page';
import './auth.css';

const SAID: Record<string, string> = {
  'auth/invalid-credential': 'That email and password don’t match. Try again.',
  'auth/wrong-password': 'That email and password don’t match. Try again.',
  'auth/user-not-found': 'That email and password don’t match. Try again.',
  'auth/invalid-email': 'That email doesn’t look right.',
  'auth/email-already-in-use': 'There is already an account with that email. Sign in instead.',
  'auth/weak-password': 'Pick a longer password.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
  'auth/network-request-failed': 'We could not get through. Check your connection.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow it, then try again.',
};
const CHANGED_MIND = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request'];

export default function AuthPage({ defaultTab = 'login' }: { defaultTab?: 'login' | 'register' }) {
  const { isAuthenticated, login, register, loginWithGoogle } = useAuth();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/';
  const navigate = useNavigate();
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const joining = defaultTab === 'register';
  useArt({ figure: 'dot', x: 0.54, scale: 0.95, short: true });

  if (isAuthenticated) return <Navigate to={from} replace />;

  const run = async (attempt: () => Promise<{ success: boolean; error?: unknown }>) => {
    setBusy(true);
    setError('');
    const result = await attempt().catch((e: unknown) => ({ success: false, error: e }));
    setBusy(false);
    if (result.success) return;
    const code = (result.error as { code?: string } | undefined)?.code ?? '';
    if (!CHANGED_MIND.includes(code)) setError(SAID[code] ?? 'That did not work. Try again in a moment.');
  };

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = (name: string) => String(form.get(name) ?? '').trim();
    const password = String(form.get('password') ?? '');
    run(() =>
      joining
        ? register({ email: value('email'), password, firstName: value('firstName'), lastName: value('lastName') })
        : login(value('email'), password),
    );
  };

  return (
    <Page name={joining ? 'Make an account' : 'Sign in'} art="short">
      <h1 className="pg-title">{joining ? 'Nice to meet you.' : 'Welcome back.'}</h1>
      <p className="hp-body">
        {joining
          ? 'An account keeps your check-ins with you on every device, and lets you write in the community. Everything else works without one.'
          : 'Your check-ins, wherever you left them.'}
      </p>
      <form className="au-form" onSubmit={submit} key={defaultTab}>
        {joining && (
          <div className="au-names">
            <div>
              <label htmlFor="firstName" className="pg-label">
                First name
              </label>
              <input id="firstName" name="firstName" className="pg-input" autoComplete="given-name" required />
            </div>
            <div>
              <label htmlFor="lastName" className="pg-label">
                Last name
              </label>
              <input id="lastName" name="lastName" className="pg-input" autoComplete="family-name" required />
            </div>
          </div>
        )}
        <div>
          <label htmlFor="email" className="pg-label">
            Email
          </label>
          <input id="email" name="email" type="email" className="pg-input" autoComplete="email" required />
        </div>
        <div>
          <label htmlFor="password" className="pg-label">
            Password
          </label>
          <div className="au-password">
            <input
              id="password"
              name="password"
              type={shown ? 'text' : 'password'}
              className="pg-input"
              autoComplete={joining ? 'new-password' : 'current-password'}
              minLength={joining ? 8 : undefined}
              aria-describedby={joining ? 'password-note' : undefined}
              required
            />
            <button type="button" className="hp-link" onClick={() => setShown(!shown)} aria-pressed={shown}>
              {shown ? 'Hide' : 'Show'}
            </button>
          </div>
          {joining && (
            <p id="password-note" className="pg-note">
              Eight characters or more.
            </p>
          )}
        </div>
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}
        <div className="pg-actions">
          <button type="submit" className="hp-button" disabled={busy}>
            {busy ? 'One moment' : joining ? 'Make my account' : 'Sign in'}
          </button>
          <button type="button" className="hp-link" disabled={busy} onClick={() => run(loginWithGoogle)}>
            Use Google instead
          </button>
        </div>
      </form>
      <p className="au-other">
        {joining ? 'Been here before?' : 'New here?'}{' '}
        <button
          type="button"
          className="hp-link"
          onClick={() => {
            setError('');
            navigate(joining ? '/login' : '/register', { replace: true, state: { from } });
          }}
        >
          {joining ? 'Sign in' : 'Make an account'}
        </button>
      </p>
    </Page>
  );
}
