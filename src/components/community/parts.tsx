import { useEffect, useId, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Check, UserRound, UserRoundMinus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { removeVote, votePost } from '../../services/firebase.community.service';
import usernameService from '../../services/firebase.username.service';
import { useArt } from '../field/art';
import type { communityShapes } from '../field/communityScene';
import Page from '../page/Page';
import { ago } from './conversation';
import { useFeed, useSignIn } from './useCommunity';
import './community.css';

type Figure = keyof typeof communityShapes | 'crowd';

export function CommunityPage({ figure, children }: { figure: Figure; children: ReactNode }) {
  const scale = figure === 'voices' ? 0.94 : figure === 'crowd' ? 0.83 : 1;
  useArt({ figure, x: 0.47, y: 0.03, scale });
  return <Page name="Community"><div className="cm">{children}</div></Page>;
}

export function BackToFeed() {
  const feed = useFeed();
  return (
    <Link to="/community" state={{ feed }} className="cm-back">
      <ArrowLeft size={18} aria-hidden /> Community
    </Link>
  );
}

export function Byline({ anonymous, alias, when, own }: { anonymous: boolean; alias?: string | null; when?: unknown; own?: boolean }) {
  return (
    <span className="cm-by" data-anon={anonymous || undefined}>
      <i aria-hidden />
      <span>{anonymous ? 'Name hidden' : alias || 'Member'}{own && ' (you)'}</span>
      {when != null && <span className="cm-time">{ago(when)}</span>}
    </span>
  );
}

interface VotesProps {
  postId: string;
  count: number;
  mine: 1 | -1 | 0;
  onChange: (count: number, mine: 1 | -1 | 0) => void;
}

export function Votes({ postId, count, mine, onChange }: VotesProps) {
  const { currentUser } = useAuth();
  const signIn = useSignIn();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const vote = async (value: 1 | -1) => {
    if (!currentUser) return signIn();
    if (busy) return;
    const next = mine === value ? 0 : value;
    setBusy(true);
    setError('');
    onChange(Math.max(0, count + next - mine), next);
    try {
      if (next) await votePost(postId, currentUser.uid, next);
      else await removeVote(postId, currentUser.uid);
    } catch {
      onChange(count, mine);
      setError('Your vote didn’t go through. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <span className="cm-votes" role="group" aria-label="Votes" aria-busy={busy}>
        <button type="button" aria-pressed={mine === 1} aria-label="Vote up" onClick={() => vote(1)}>
          <ArrowUp size={18} strokeWidth={1.65} aria-hidden />
        </button>
        <span>{count}</span>
        <button type="button" aria-pressed={mine === -1} aria-label="Vote down" onClick={() => vote(-1)}>
          <ArrowDown size={18} strokeWidth={1.65} aria-hidden />
        </button>
      </span>
      {error && <span className="pg-error" role="alert">{error}</span>}
    </>
  );
}

export interface Voice {
  anonymous: boolean;
  name: string | null;
  editing?: boolean;
}

export function VoicePick({ voice, onChange }: { voice: Voice; onChange: (voice: Voice) => void }) {
  const { currentUser } = useAuth();
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const id = useId();

  useEffect(() => {
    if (!currentUser || voice.anonymous || voice.name || voice.editing) return;
    let live = true;
    usernameService.getUsername(currentUser.uid).then((name) => {
      if (live) onChange({ anonymous: false, name, editing: !name });
    }, () => {
      if (live) onChange({ anonymous: false, name: null, editing: true });
    });
    return () => { live = false; };
  }, [currentUser, voice, onChange]);

  const save = async () => {
    if (!currentUser || saving) return;
    setSaving(true);
    try {
      await usernameService.setUsername(currentUser.uid, draft);
      onChange({ anonymous: false, name: draft.trim() });
      setError('');
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(message.startsWith('Username') ? message : 'That name could not be saved. Try again in a moment.');
    } finally {
      setSaving(false);
    }
  };

  const choose = (anonymous: boolean) => {
    if (anonymous !== voice.anonymous) {
      setError('');
      onChange({ anonymous, name: voice.name });
    }
  };

  return (
    <fieldset className="cm-voice" disabled={saving}>
      <legend className="pg-label">How you’ll appear</legend>
      <div className="cm-options">
        <button type="button" aria-pressed={voice.anonymous} onClick={() => choose(true)}>
          <UserRoundMinus size={17} aria-hidden /> Hide my name
        </button>
        <button type="button" aria-pressed={!voice.anonymous} onClick={() => choose(false)}>
          <UserRound size={17} aria-hidden /> {voice.name && !voice.anonymous ? voice.name : 'Use a name'}
        </button>
      </div>
      {!voice.anonymous && (voice.editing ? (
        <div className="cm-name">
          <label htmlFor={id} className="pg-label">Community name</label>
          <input
            id={id} className="pg-input" value={draft} maxLength={30} autoComplete="off"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              save();
            }}
            aria-describedby={id + '-note'}
          />
          <p id={id + '-note'} className={error ? 'pg-error' : 'pg-note'} role={error ? 'alert' : undefined}>
            {error || 'Use 2 to 30 letters, numbers, underscores or hyphens.'}
          </p>
          <button type="button" className="hp-link" onClick={save}>
            {saving ? 'Saving…' : 'Save name'} <Check size={16} aria-hidden />
          </button>
        </div>
      ) : voice.name ? (
        <button type="button" className="hp-link" onClick={() => {
          setDraft(voice.name ?? '');
          onChange({ ...voice, editing: true });
        }}>Change name</button>
      ) : <p className="pg-note" role="status">Looking up your name…</p>)}
      <p className="pg-note">{voice.anonymous ? 'Your name stays off the page.' : 'Your community name will appear here.'} Public data still includes your account ID.</p>
    </fieldset>
  );
}
