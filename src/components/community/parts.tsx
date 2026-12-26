import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { removeVote, votePost } from '../../services/firebase.community.service';
import usernameService from '../../services/firebase.username.service';
import './community.css';

/** Firestore hands back its own kind of date, and nothing at all until the server has set one. */
export function ago(saved: unknown): string {
  const stamp = saved as { toDate?: () => Date; seconds?: number } | Date | null | undefined;
  const date =
    stamp instanceof Date ? stamp : stamp?.toDate ? stamp.toDate() : stamp?.seconds ? new Date(stamp.seconds * 1000) : new Date();
  const minutes = Math.max(0, (Date.now() - date.getTime()) / 6e4);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${Math.floor(minutes)} min ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} h ago`;
  const days = Math.floor(minutes / (60 * 24));
  if (days < 30) return days === 1 ? 'yesterday' : `${days} days ago`;
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** A filled dot is someone who gave a name. A ring is someone who did not. */
export function Byline({ anonymous, alias, when, own }: { anonymous: boolean; alias?: string | null; when: unknown; own?: boolean }) {
  return (
    <span className="cm-by" data-anon={anonymous || undefined}>
      <i aria-hidden />
      {anonymous ? 'Anonymous' : alias || 'Member'}
      {own && ' (you)'}, {ago(when)}
    </span>
  );
}

/** Sends people to sign in and brings them back to where they were. */
export function useSignIn() {
  const navigate = useNavigate();
  return () => navigate('/login', { state: { from: window.location.pathname } });
}

interface VotesProps {
  postId: string;
  count: number;
  mine: 1 | -1 | 0;
  onChange: (count: number, mine: 1 | -1 | 0) => void;
  onError: (message: string) => void;
}

export function Votes({ postId, count, mine, onChange, onError }: VotesProps) {
  const { currentUser } = useAuth();
  const signIn = useSignIn();
  const [busy, setBusy] = useState(false);

  const vote = async (value: 1 | -1) => {
    if (!currentUser) return signIn();
    if (busy) return;
    const next = mine === value ? 0 : value;
    setBusy(true);
    onChange(Math.max(0, count + next - mine), next);
    try {
      if (next) await votePost(postId, currentUser.uid, next);
      else await removeVote(postId, currentUser.uid);
    } catch {
      onChange(count, mine);
      onError('Your vote did not go through. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="cm-votes">
      <button type="button" aria-pressed={mine === 1} aria-label="Vote up" onClick={() => vote(1)}>
        <ArrowUp size={18} strokeWidth={1.5} aria-hidden />
      </button>
      <span aria-label={`${count} votes`}>{count}</span>
      <button type="button" aria-pressed={mine === -1} aria-label="Vote down" onClick={() => vote(-1)}>
        <ArrowDown size={18} strokeWidth={1.5} aria-hidden />
      </button>
    </span>
  );
}

export interface Voice {
  anonymous: boolean;
  /** null until one has been chosen */
  name: string | null;
}

/** With your name or without it. Asks for a name the first time one is needed. */
export function VoicePick({ voice, onChange }: { voice: Voice; onChange: (voice: Voice) => void }) {
  const { currentUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!currentUser || voice.anonymous || voice.name) return;
    let live = true;
    usernameService.getUsername(currentUser.uid).then((name) => {
      if (!live) return;
      if (name) onChange({ anonymous: false, name });
      else setEditing(true);
    });
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, voice.anonymous, voice.name]);

  const save = async () => {
    if (!currentUser) return;
    try {
      await usernameService.setUsername(currentUser.uid, draft);
      onChange({ anonymous: false, name: draft.trim() });
      setEditing(false);
      setError('');
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(message.startsWith('Username') ? message : 'That name could not be saved. Try again in a moment.');
    }
  };

  return (
    <div className="cm-voice">
      <div className="pg-chips" role="group" aria-label="Who is saying this?">
        <button type="button" className="pg-chip" aria-pressed={voice.anonymous} onClick={() => onChange({ ...voice, anonymous: true })}>
          Without my name
        </button>
        <button type="button" className="pg-chip" aria-pressed={!voice.anonymous} onClick={() => onChange({ ...voice, anonymous: false })}>
          {voice.name ? `As ${voice.name}` : 'With a name'}
        </button>
        {!voice.anonymous && voice.name && !editing && (
          <button
            type="button"
            className="hp-link"
            onClick={() => {
              setDraft(voice.name ?? '');
              setEditing(true);
            }}
          >
            Change it
          </button>
        )}
      </div>
      {!voice.anonymous && editing && (
        <div className="cm-name">
          <label htmlFor="cm-name" className="pg-label">
            What should people call you here?
          </label>
          <input
            id="cm-name"
            className="pg-input"
            value={draft}
            maxLength={30}
            autoComplete="off"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              save();
            }}
            aria-describedby="cm-name-note"
          />
          <p id="cm-name-note" className={error ? 'pg-error' : 'pg-note'} role={error ? 'alert' : undefined}>
            {error || 'Letters, numbers, _ and -. It does not have to be your real one.'}
          </p>
          <button type="button" className="hp-link" onClick={save}>
            Use this name
          </button>
        </div>
      )}
    </div>
  );
}
