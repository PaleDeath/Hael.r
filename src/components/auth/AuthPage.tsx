import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useArt } from '../field/art';
import Page from '../page/Page';
import { AccountField, PasswordField } from './AccountField';
import ForgotPassword from './ForgotPassword';
import { authMessage, validate, type FieldErrors, type FieldName } from './authForm';
import './auth.css';

type Mode = 'login' | 'register' | 'forgot';
type Method = 'email' | 'google';

export default function AuthPage({ defaultTab = 'login' }: { defaultTab?: Mode }) {
  const { isAuthenticated, currentUser } = useAuth();
  const { state } = useLocation();
  const from = typeof state?.from === 'string' ? state.from : '/';
  const community = from.startsWith('/community/');
  const writing = from.split('?')[0] === '/community/new';
  const joining = defaultTab === 'register';
  const [pending, setPending] = useState<Method | null>(null);
  const [email, setEmail] = useState('');

  if (currentUser?.email && defaultTab === 'forgot') return <ForgotPassword key={currentUser.uid} email={currentUser.email} from="/profile" />;
  if (isAuthenticated) return <Navigate to={from} replace />;
  if (defaultTab === 'forgot') return <ForgotPassword email={email} setEmail={setEmail} from={from} />;

  return (
    <Page name={joining ? 'Sign up' : 'Sign in'} art="short">
      <div className="au" data-joining={joining || undefined}>
        <nav className="au-nav" aria-label="Account">
          {(['login', 'register'] as const).map((mode) => (
            <Link
              key={mode} to={'/' + mode} replace state={{ from }}
              aria-current={mode === defaultTab ? 'page' : undefined}
              aria-disabled={!!pending || undefined}
              onClick={(e) => { if (pending) e.preventDefault(); }}
            >
              {mode === 'login' ? 'Sign in' : 'Sign up'}
            </Link>
          ))}
          <Link className="au-guest" to={writing ? '/community' : community ? from : '/'}>
            {community ? 'Back to community' : 'Continue as guest'} <ArrowUpRight size={16} aria-hidden />
          </Link>
        </nav>
        <section key={defaultTab} aria-labelledby="au-heading">
          <h1 id="au-heading" className="pg-title">{joining ? 'Nice to meet you' : 'Welcome back'}<span>.</span></h1>
          {community ? (
            <p className="au-intro">
              {writing ? 'You can write your post' : 'You’ll return to the conversation'} once you {joining ? 'sign up' : 'sign in'}.
            </p>
          ) : joining && (
            <p className="au-intro">Save your check-ins across devices and join conversations.</p>
          )}
          <AccountForm joining={joining} email={email} setEmail={setEmail} pending={pending} setPending={setPending} from={from} />
        </section>
      </div>
    </Page>
  );
}

// Switching routes keeps just the email in the page. Password, visibility and errors start fresh.
interface FormProps {
  from: string;
  joining: boolean;
  email: string;
  setEmail: (value: string) => void;
  pending: Method | null;
  setPending: (method: Method | null) => void;
}

function AccountForm({ joining, email, setEmail, pending, setPending, from }: FormProps) {
  const { login, register, loginWithGoogle } = useAuth();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const [focused, setFocused] = useState(false);
  useArt({ figure: joining ? 'doorway' : 'key', x: 0.47, y: 0.045, short: true, progress: focused ? 1 : 0 });

  const run = async (method: Method, attempt: () => Promise<{ success: boolean; error?: unknown }>) => {
    if (pending) return;
    setPending(method);
    setErrors({});
    setMessage('');
    try {
      const result = await attempt();
      if (!result.success) setMessage(authMessage(result.error));
    } catch (error) {
      setMessage(authMessage(error));
    } finally {
      setPending(null);
    }
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    const form = e.currentTarget;
    const emailInput = form.elements.namedItem('email') as HTMLInputElement;
    const { fields, errors } = validate(new FormData(form), joining, emailInput.validity.typeMismatch);
    const first = Object.keys(errors)[0];
    if (first) {
      setErrors(errors);
      setMessage('');
      (form.elements.namedItem(first) as HTMLInputElement).focus();
      return;
    }
    run('email', () => joining ? register(fields) : login(fields.email, fields.password));
  };

  return (
    <form
      className="au-form" onSubmit={submit} noValidate aria-busy={!!pending}
      onFocus={(e) => setFocused(e.target instanceof HTMLInputElement)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
      onInput={(e) => {
        const name = (e.target as HTMLInputElement).name as FieldName;
        if (errors[name]) setErrors({ ...errors, [name]: undefined });
        setMessage('');
      }}
    >
      <fieldset disabled={!!pending}>
        {joining && (
          <div className="au-names">
            <AccountField name="firstName" label="First name" autoComplete="given-name" error={errors.firstName} />
            <AccountField name="lastName" label="Last name" autoComplete="family-name" error={errors.lastName} />
          </div>
        )}
        <AccountField name="email" type="email" label="Email address" autoComplete="email"
          value={email} onChange={(e) => setEmail(e.target.value)} inputMode="email"
          autoCorrect="off" autoCapitalize="none" spellCheck={false} error={errors.email} />
        <PasswordField joining={joining} error={errors.password} />
      </fieldset>
      {!joining && (
        <Link className="au-forgot" to="/forgot-password" state={{ from }}
          aria-disabled={!!pending || undefined} onClick={(e) => { if (pending) e.preventDefault(); }}>
          Forgot password?
        </Link>
      )}
      {message && <p className="au-error" role="alert">{message}</p>}
      <div className="pg-actions">
        <button type="submit" className="hp-button" disabled={!!pending} data-pending={pending === 'email' || undefined}>
          <span>{joining ? 'Sign up' : 'Sign in'}</span>
          <ArrowRight size={19} strokeWidth={1.6} aria-hidden />
          {pending === 'email' && <span className="au-working">{joining ? 'Signing up…' : 'Signing in…'}</span>}
        </button>
        <button type="button" className="au-google" disabled={!!pending} onClick={() => run('google', loginWithGoogle)}>
          <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden>
            <path d="M22.6 12.25c0-.78-.07-1.53-.19-2.25H12v4.26h5.95A6.06 6.06 0 0 1 12 18.8a6.8 6.8 0 1 1 0-13.6c1.75 0 3.24.6 4.45 1.75l3.2-3.13A11 11 0 1 0 12 23c6.4 0 10.6-4.51 10.6-10.75Z" />
          </svg>
          {pending === 'google' ? 'Opening Google…' : 'Continue with Google'}
        </button>
      </div>
    </form>
  );
}
