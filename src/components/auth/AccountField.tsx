import { useState, type InputHTMLAttributes, type KeyboardEvent } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';
import { MIN_PASSWORD, type FieldName } from './authForm';

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  name: FieldName;
  label: string;
  error?: string;
};

export function AccountField({ name, label, error, children, ...input }: FieldProps) {
  return (
    <div className="au-field">
      <div className="au-line">
        <input
          {...input}
          id={name} name={name} required placeholder=" "
          aria-invalid={!!error}
          aria-describedby={error ? name + '-error' : input['aria-describedby']}
        />
        <label htmlFor={name}>{label}</label>
        {children}
      </div>
      {error && <p id={name + '-error'} className="au-error" role="alert">{error}</p>}
    </div>
  );
}

interface PasswordProps {
  joining: boolean;
  name?: 'password' | 'confirmPassword';
  label?: string;
  error?: string;
}

export function PasswordField({ joining, name = 'password', label = 'Password', error }: PasswordProps) {
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const [enough, setEnough] = useState(false);
  const checkCaps = (e: KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState('CapsLock'));
  const Icon = shown ? EyeOff : Eye;
  const hint = joining && name === 'password';

  return (
    <div className="au-password">
      <AccountField
        name={name} label={label} type={shown ? 'text' : 'password'}
        autoComplete={joining ? 'new-password' : 'current-password'} spellCheck={false}
        autoCapitalize="none" autoCorrect="off" minLength={joining ? MIN_PASSWORD : undefined}
        aria-describedby={hint ? 'password-note' : undefined}
        onKeyDown={checkCaps} onKeyUp={checkCaps} onBlur={() => setCaps(false)}
        onChange={hint ? (e) => setEnough(e.target.value.length >= MIN_PASSWORD) : undefined}
        error={error}
      >
        <button type="button" className="au-reveal" aria-controls={name}
          aria-label={`${shown ? 'Hide' : 'Show'} ${name === 'confirmPassword' ? 'password confirmation' : label.toLowerCase()}`}
          onClick={() => setShown(!shown)}>
          <Icon size={19} strokeWidth={1.5} aria-hidden />{shown ? 'Hide' : 'Show'}
        </button>
      </AccountField>
      {hint && !error && (
        <p id="password-note" className="au-hint" role="status" data-met={enough || undefined}>
          {enough ? <><Check size={16} aria-hidden /> Minimum length met</> : `At least ${MIN_PASSWORD} characters`}
        </p>
      )}
      {caps && !shown && <p className="au-hint" role="status">Caps Lock is on.</p>}
    </div>
  );
}
