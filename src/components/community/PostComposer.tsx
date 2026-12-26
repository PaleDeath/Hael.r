import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { createPost } from '../../services/firebase.community.service';
import { useArt } from '../field/art';
import Page from '../page/Page';
import { VoicePick, type Voice } from './parts';

export default function PostComposer() {
  const { currentUser, loading } = useAuth();
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [voice, setVoice] = useState<Voice>({ anonymous: true, name: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useArt({ figure: 'letters', x: 0.6, scale: 0.8 });

  if (loading) return <Page name="Write something">{null}</Page>;
  if (!currentUser) {
    return (
      <Page name="Write something">
        <h1 className="pg-title">Sign in to write.</h1>
        <p className="hp-body">Reading is open to everyone. Writing needs an account, even when nobody sees your name.</p>
        <div className="pg-actions">
          <Link to="/login" state={{ from: '/community/new' }} className="hp-button">
            Sign in
          </Link>
          <Link to="/community" className="hp-link">
            Back to the community
          </Link>
        </div>
      </Page>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voice.anonymous && !voice.name) return setError('Pick a name first, or post without one.');
    setBusy(true);
    setError('');
    try {
      const id = await createPost(
        currentUser.uid,
        {
          title: title.trim(),
          content: content.trim(),
          tags: [...new Set(tags.split(',').map((t) => t.trim().replace(/^#/, '')).filter(Boolean))].slice(0, 5),
          isAnonymous: voice.anonymous,
        },
        voice.name ?? undefined,
      );
      navigate(`/community/${id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setError(/permission|unavailable|network|firestore/i.test(message) || !message ? 'That did not post. Your words are still here, so try again in a moment.' : message);
      setBusy(false);
    }
  };

  return (
    <Page name="Write something">
      <h1 className="pg-title">Go on.</h1>
      <p className="hp-body">It doesn’t have to be tidy.</p>
      <form className="pg-section cm-form" onSubmit={submit}>
        <div>
          <label htmlFor="title" className="pg-label">
            In one line
          </label>
          <input id="title" className="pg-input" value={title} maxLength={200} required onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <label htmlFor="content" className="pg-label">
            The rest of it
          </label>
          <textarea id="content" className="pg-input" rows={7} value={content} maxLength={10000} required onChange={(e) => setContent(e.target.value)} />
        </div>
        <div>
          <label htmlFor="tags" className="pg-label">
            Topics, if you like
          </label>
          <input id="tags" className="pg-input" value={tags} placeholder="sleep, exams, family" onChange={(e) => setTags(e.target.value)} />
        </div>
        <VoicePick voice={voice} onChange={setVoice} />
        {error && (
          <p className="pg-error" role="alert">
            {error}
          </p>
        )}
        <div className="pg-actions">
          <button type="submit" className="hp-button" disabled={busy || !title.trim() || !content.trim()}>
            {busy ? 'Posting' : 'Post it'}
          </button>
          <Link to="/community" className="hp-link">
            Not now
          </Link>
        </div>
      </form>
    </Page>
  );
}
