import { useEffect, useState, type FormEvent } from 'react';
import { RefreshCw } from 'lucide-react';
import { requestPasswordLink } from '../../services/firebase.recovery.service';
import { pulseArt } from '../field/art';
import { AccountField } from './AccountField';
import { emailError } from './authForm';
import { recoveryMessage } from './recovery';
import { RecoveryPage, RecoverySubmit } from './RecoveryPage';

interface RequestProps {
  email: string;
  setEmail?: (email: string) => void;
  from: string;
}

const RESEND_DELAY = 30;

export default function ForgotPassword({ email, setEmail, from }: RequestProps) {
  const [sent, setSent] = useState(false);
  const [last, setLast] = useState({ address: '', retryAt: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [resent, setResent] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!last.retryAt) return;
    // Timers can pause while someone checks their inbox in another app.
    let timer: number;
    const update = () => {
      window.clearTimeout(timer);
      const remaining = Math.max(0, last.retryAt - Date.now());
      setSeconds(Math.ceil(remaining / 1000));
      if (remaining && !document.hidden) timer = window.setTimeout(update, Math.min(1000, remaining));
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [last.retryAt]);

  const request = async (address: string) => {
    if (busy) return;
    setError('');
    if (address === last.address && Date.now() < last.retryAt) {
      setSent(true);
      return;
    }
    setBusy(true);
    try {
      await requestPasswordLink(address);
      setLast({ address, retryAt: Date.now() + RESEND_DELAY * 1000 });
      setSeconds(RESEND_DELAY);
      if (sent) pulseArt();
      setResent(sent);
      setSent(true);
    } catch (err) {
      setError(recoveryMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem('email') as HTMLInputElement;
    const address = input.value.trim();
    const problem = emailError(address, input.validity.typeMismatch);
    if (problem) {
      setFieldError(problem);
      input.focus();
      return;
    }
    setEmail?.(address);
    request(address);
  };

  return (
    <RecoveryPage title={sent ? 'Check your inbox' : 'Reset password'}
      figure={sent ? 'openMail' : 'sealedMail'} step={sent ? 2 : 1} from={from}>
      {sent ? (
        <>
          <p className="au-intro">If there’s an account for <strong>{last.address}</strong>, you’ll receive a link to choose a new password.</p>
          <p className="pg-note">If it doesn’t arrive, check your spam folder or try again.</p>
          <div className="pg-actions">
            <button type="button" className="hp-button recover-resend" onClick={() => request(last.address)} disabled={busy || seconds > 0}>
              {busy ? 'Sending…' : seconds ? `Resend in ${seconds}s` : 'Resend link'} <RefreshCw size={16} aria-hidden />
            </button>
            {setEmail && <button type="button" className="hp-link" disabled={busy} onClick={() => {
              setSent(false);
              setResent(false);
              setError('');
            }}>Change email</button>}
          </div>
          {error ? <p className="au-error" role="alert">{error}</p> :
            <p className="au-hint" role="status">{resent && !busy && 'Another link has been requested.'}</p>}
        </>
      ) : (
        <>
          <p className="au-intro">{setEmail && 'Enter the email you use for Hael.r. '}We’ll send you a link to choose a new password.</p>
          <form className="au-form" onSubmit={submit} noValidate aria-busy={busy}>
            <AccountField name="email" type="email" label="Email address" autoComplete="email" inputMode="email"
              autoCorrect="off" autoCapitalize="none" spellCheck={false} value={email} disabled={busy} error={fieldError}
              readOnly={!setEmail} onChange={(e) => { setEmail?.(e.target.value); setError(''); setFieldError(''); }} />
            {error && <p className="au-error" role="alert">{error}</p>}
            <div className="pg-actions">
              <RecoverySubmit label="Send reset link" waiting="Sending…" busy={busy} />
            </div>
          </form>
        </>
      )}
    </RecoveryPage>
  );
}
