import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { openHostedAction, saveNewPassword, verifyPasswordLink } from '../../services/firebase.recovery.service';
import { PasswordField } from './AccountField';
import { resetErrors, type FieldErrors } from './authForm';
import { lostLink, readEmailAction, recoveryMessage } from './recovery';
import { RecoveryPage, RecoverySubmit } from './RecoveryPage';

type Phase = 'checking' | 'retry' | 'invalid' | 'choose' | 'done';

export default function ResetPassword() {
  const { search, hash } = useLocation();
  const navigate = useNavigate();
  const [action, setAction] = useState(() => readEmailAction(search));
  const [phase, setPhase] = useState<Phase>(action ? 'checking' : 'invalid');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const verification = useRef<Promise<string> | null>(null);
  const forwarded = useRef(false);

  // Keep the one-time code in this screen only. Ignore continueUrl, even on success.
  useLayoutEffect(() => {
    if (search || hash) navigate('/reset-password', { replace: true });
  }, [search, hash, navigate]);

  const finish = (next: 'done' | 'invalid') => {
    setAction(null);
    setEmail('');
    setPhase(next);
  };

  useEffect(() => {
    if (!action || phase !== 'checking') return;
    if (action.kind === 'other') {
      if (!forwarded.current) {
        forwarded.current = true;
        openHostedAction(action.mode, action.code);
      }
      return;
    }
    // Strict Mode can mount the effect twice. Share the in-flight verification.
    let live = true;
    verification.current ??= verifyPasswordLink(action.code);
    verification.current.then((address) => {
      if (!live) return;
      verification.current = null;
      setEmail(address);
      setPhase('choose');
    }, (error) => {
      if (!live) return;
      verification.current = null;
      if (lostLink(error)) return finish('invalid');
      setMessage(recoveryMessage(error));
      setPhase('retry');
    });
    return () => { live = false; };
  }, [action, phase]);

  if (phase === 'checking') {
    return (
      <RecoveryPage title="Checking link" figure="openLock" step={3}>
        <p className="au-intro" role="status">One moment while we check your link.</p>
      </RecoveryPage>
    );
  }

  if (phase === 'retry') {
    return (
      <RecoveryPage title="Let’s try again" figure="openLock" step={3}>
        <p className="au-intro" role="alert">{message}</p>
        <div className="pg-actions">
          <button type="button" className="hp-button" onClick={() => setPhase('checking')}>Try again</button>
          <Link className="hp-link" to="/forgot-password" replace>Get a new link</Link>
        </div>
      </RecoveryPage>
    );
  }

  if (phase === 'done') {
    return (
      <RecoveryPage title="Password saved" figure="closedLock" step={3}>
        <p className="au-intro">You can now sign in with your new password.</p>
        <div className="pg-actions">
          <Link className="hp-button" to="/login" replace>Sign in <ArrowRight size={19} aria-hidden /></Link>
        </div>
      </RecoveryPage>
    );
  }

  if (phase === 'invalid' || !action) {
    return (
      <RecoveryPage title="Link unavailable" figure="sealedMail" step={2}>
        <p className="au-intro">This link may have expired or already been used. You can request another one.</p>
        <div className="pg-actions">
          <Link className="hp-button" to="/forgot-password" replace>Get a new link <ArrowRight size={19} aria-hidden /></Link>
        </div>
      </RecoveryPage>
    );
  }

  return (
    <RecoveryPage title="New password" figure="openLock" step={3}>
      <p className="au-intro">Choose a new password for <strong>{email}</strong>.</p>
      <NewPassword code={action.code} email={email} finish={finish} />
    </RecoveryPage>
  );
}

interface PasswordProps {
  code: string;
  email: string;
  finish: (phase: 'done' | 'invalid') => void;
}

function NewPassword({ code, email, finish }: PasswordProps) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    const password = String(data.get('password') ?? '');
    const problems = resetErrors(password, String(data.get('confirmPassword') ?? ''));
    const first = Object.keys(problems)[0];
    if (first) {
      setErrors(problems);
      (form.elements.namedItem(first) as HTMLInputElement).focus();
      return;
    }
    setMessage('');
    setBusy(true);
    try {
      await saveNewPassword(code, password);
      finish('done');
    } catch (error) {
      if (lostLink(error)) return finish('invalid');
      setMessage(recoveryMessage(error));
      setBusy(false);
    }
  };

  return (
    <form className="au-form" onSubmit={submit} noValidate aria-busy={busy}
      onInput={() => { setErrors({}); setMessage(''); }}>
      <fieldset disabled={busy}>
        <input type="email" hidden readOnly autoComplete="username" value={email} />
        <PasswordField joining label="New password" error={errors.password} />
        <PasswordField joining name="confirmPassword" label="Confirm password" error={errors.confirmPassword} />
      </fieldset>
      {message && <p className="au-error" role="alert">{message}</p>}
      <div className="pg-actions">
        <RecoverySubmit busy={busy} label="Save password" waiting="Saving…" />
      </div>
    </form>
  );
}
