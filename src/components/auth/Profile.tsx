import { useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, PencilLine } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { prefersReducedMotion } from '../../utils/motion';
import { pulseArt, useArt } from '../field/art';
import Page, { Loading } from '../page/Page';
import { AccountField } from './AccountField';
import type { FieldErrors } from './authForm';
import './auth.css';
import './profile.css';

interface ProfileProps { onMotion: () => void }

export default function Profile({ onMotion }: ProfileProps) {
  const { currentUser, loading } = useAuth();
  return (
    <Page name="Your profile" art="short">
      {!currentUser && loading ? <Loading>Opening your profile…</Loading> :
        <Settings onMotion={onMotion} key={currentUser?.uid} />}
    </Page>
  );
}

function Settings({ onMotion }: ProfileProps) {
  const { currentUser, userProfile, logout, loading, updateProfile } = useAuth();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<'saving' | 'leaving'>();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const edit = useRef<HTMLButtonElement>(null);
  const calm = prefersReducedMotion();
  const profile = currentUser && userProfile?.uid === currentUser.uid ? userProfile : null;
  const name = profile ? [profile.firstName, profile.lastName].join(' ').trim() : currentUser?.displayName;
  const password = currentUser?.providerData.some(p => p.providerId === 'password');

  useArt({ figure: 'portrait', x: 0.47, y: 0.045, short: true, progress: editing ? 1 : 0 });

  function closeEditor() {
    setEditing(false);
    setErrors({});
    setError('');
    requestAnimationFrame(() => edit.current?.focus({ preventScroll: true }));
  }

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || !profile) return;
    const form = new FormData(e.currentTarget);
    const firstName = String(form.get('firstName') ?? '').trim();
    const lastName = String(form.get('lastName') ?? '').trim();
    const invalid: FieldErrors = {};
    if (!firstName) invalid.firstName = 'Enter your first name.';
    if (!lastName) invalid.lastName = 'Enter your last name.';
    setErrors(invalid);
    setError('');
    if (!firstName || !lastName) {
      e.currentTarget.querySelector<HTMLInputElement>(!firstName ? '#firstName' : '#lastName')?.focus();
      return;
    }
    setBusy('saving');
    const result = await updateProfile({ firstName, lastName }).catch(() => null);
    setBusy(undefined);
    if (!result?.success) return setError('We couldn’t save your name. Please try again.');
    setSaved(true);
    closeEditor();
    pulseArt();
  }

  async function leave() {
    setBusy('leaving');
    setError('');
    setSaved(false);
    const result = await logout().catch(() => null);
    setBusy(undefined);
    if (!result?.success) setError('We couldn’t sign you out. Please try again.');
  }

  return <section className="au profile">
    <p className="hp-part">Account settings</p>
    <h1 className="pg-title">Your profile<span>.</span></h1>
    {!currentUser ? <>
      <p className="au-intro">You’re using Hael.r as a guest. Sign in to see your account details.</p>
      <div className="pg-actions">
        <Link className="hp-button" to="/login" state={{ from: '/profile' }}>Sign in <ArrowUpRight size={18} /></Link>
        <Link className="hp-link" to="/register" state={{ from: '/profile' }}>Create an account</Link>
      </div>
    </> : editing && profile ? (
      <form className="au-form" onSubmit={save} noValidate aria-busy={!!busy}>
        <fieldset disabled={!!busy}>
          <div className="au-names">
            <AccountField name="firstName" label="First name" autoComplete="given-name" defaultValue={profile.firstName}
              error={errors.firstName} autoFocus />
            <AccountField name="lastName" label="Last name" autoComplete="family-name" defaultValue={profile.lastName}
              error={errors.lastName} />
          </div>
          <p className="pg-note">Your community name stays the same.</p>
          {error && <p role="alert" className="au-error">{error}</p>}
          <div className="pg-actions">
            <button type="submit" className="hp-button">{busy ? 'Saving…' : 'Save changes'} <Check size={18} /></button>
            <button type="button" className="hp-link" onClick={closeEditor}>Cancel</button>
          </div>
        </fieldset>
      </form>
    ) : (
      <div className="profile-identity">
        <div>
          <h2>{name || 'Your account'}</h2>
          <p className="pg-note">{currentUser.email}</p>
          {saved && <p className="profile-saved" role="status"><Check size={16} /> Name saved</p>}
        </div>
        {profile && <button className="profile-edit" ref={edit} disabled={!!busy} onClick={() => {
          setEditing(true); setSaved(false); setError('');
        }}><PencilLine size={16} /> Edit name</button>}
        {!profile && !loading && <p className="pg-note" role="alert">Your profile details didn’t load.{' '}
          <button className="hp-link" onClick={() => window.location.reload()}>Try again</button></p>}
      </div>
    )}
    <div className="profile-list">
      <div>
        <div><h2>Motion</h2><p className="pg-note">Animate the dots and transitions on this device.</p></div>
        <button className="profile-switch" role="switch" aria-label="Motion" aria-checked={!calm} onClick={onMotion}>
          {calm ? 'Off' : 'On'} <i aria-hidden />
        </button>
      </div>
      {currentUser && <div>
        <div><h2>Sign-in method</h2><p className="pg-note">{password ? 'Email and password' : 'Google'}</p></div>
        {password && <Link className="hp-link" to="/forgot-password">Reset password</Link>}
      </div>}
      <Link to="/dashboard"><span>Dashboard</span><ArrowUpRight size={20} /></Link>
    </div>
    {currentUser && !editing && <>
      <button type="button" className="hp-link profile-out" onClick={leave} disabled={!!busy}>
        {busy ? 'Signing out…' : 'Sign out'}
      </button>
      {error && <p role="alert" className="au-error">{error}</p>}
    </>}
  </section>;
}
