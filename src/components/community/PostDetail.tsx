import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { addComment, getPost, getUserVote, listComments, reportContent } from '../../services/firebase.community.service';
import { softDeletePost } from '../../services/firebase.posts.service';
import type { Comment, Post } from '../../types/community';
import { useArt } from '../field/art';
import Page from '../page/Page';
import ConfirmModal from '../ui/ConfirmModal';
import { Byline, useSignIn, VoicePick, Votes, type Voice } from './parts';

export default function PostDetail() {
  const { postId = '' } = useParams();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const signIn = useSignIn();
  const [post, setPost] = useState<Post | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'failed'>('loading');
  const [comments, setComments] = useState<Comment[]>([]);
  const [mine, setMine] = useState<1 | -1 | 0>(0);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [deleting, setDeleting] = useState<'asking' | 'busy' | null>(null);
  const [reported, setReported] = useState<string[]>([]);
  useArt({ figure: 'pair', x: 0.6, scale: 0.85 });

  const load = useCallback(async () => {
    setState('loading');
    try {
      const found = await getPost(postId);
      if (!found || found.deleted) return setState('gone');
      setPost(found);
      setComments(await listComments(postId));
      setState('ready');
    } catch {
      setState('failed');
    }
  }, [postId]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (currentUser) getUserVote(postId, currentUser.uid).then(setMine, () => undefined);
  }, [postId, currentUser]);

  if (state === 'loading') {
    return (
      <Page name="Community">
        <p className="pg-note" role="status">
          One moment.
        </p>
      </Page>
    );
  }
  if (!post || state !== 'ready') {
    return (
      <Page name="Community">
        <h1 className="pg-title">{state === 'gone' ? 'This one is gone.' : 'We could not open this.'}</h1>
        <p className="hp-body">{state === 'gone' ? 'The person who wrote it may have taken it down.' : 'It may be the connection. Try once more.'}</p>
        <div className="pg-actions">
          {state === 'failed' && (
            <button type="button" className="hp-button" onClick={load}>
              Try again
            </button>
          )}
          <Link to="/community" className="hp-link">
            Back to the community
          </Link>
        </div>
      </Page>
    );
  }

  const report = async (targetType: 'post' | 'comment', targetId: string) => {
    if (!currentUser) return signIn();
    try {
      await reportContent({ targetType, targetId, reason: 'inappropriate', reporterId: currentUser.uid });
      setReported((r) => [...r, targetId]);
    } catch {
      setNote('That report did not go through. Try again in a moment.');
    }
  };

  const remove = async () => {
    if (!currentUser) return;
    setDeleting('busy');
    try {
      await softDeletePost(post.id, currentUser.uid);
      navigate('/community');
    } catch {
      setNote('That could not be taken down. Try again in a moment.');
      setDeleting(null);
    }
  };

  const send = async (content: string, voice: Voice, parentCommentId?: string) => {
    if (!currentUser) return false;
    await addComment(post.id, currentUser.uid, { content, isAnonymous: voice.anonymous, parentCommentId, depth: parentCommentId ? 1 : 0 }, voice.name ?? undefined);
    setComments(await listComments(post.id));
    setReplyTo(null);
    return true;
  };

  const isMine = (authorId: string) => !!currentUser && authorId === currentUser.uid;
  const reportButton = (type: 'post' | 'comment', id: string) =>
    reported.includes(id) ? (
      <span>Reported, thank you</span>
    ) : (
      <button type="button" onClick={() => report(type, id)}>
        Report
      </button>
    );
  // A reply whose first comment is gone still deserves to be read.
  const heads = comments.filter((c) => !c.parentCommentId || !comments.some((p) => p.id === c.parentCommentId));

  const one = (c: Comment) => (
    <>
      <p className="cm-text">{c.content}</p>
      <p className="cm-meta">
        <Byline anonymous={c.isAnonymous} alias={c.authorAlias} when={c.createdAt} own={isMine(c.authorId)} />
        {!c.parentCommentId && !post.isLocked && (
          <button type="button" onClick={() => (currentUser ? setReplyTo(replyTo === c.id ? null : c.id) : signIn())}>
            {replyTo === c.id ? 'Never mind' : 'Reply'}
          </button>
        )}
        {!isMine(c.authorId) && reportButton('comment', c.id)}
      </p>
    </>
  );

  return (
    <Page name={post.title}>
      <Link to="/community" className="hp-link cm-back">
        Community
      </Link>
      <h1 className="pg-title-small">{post.title}</h1>
      <p className="cm-body">{post.content}</p>
      <div className="cm-meta cm-under">
        <Votes
          postId={post.id}
          count={post.upvoteCount}
          mine={mine}
          onChange={(upvoteCount, vote) => {
            setPost({ ...post, upvoteCount });
            setMine(vote);
          }}
          onError={setNote}
        />
        <Byline anonymous={post.isAnonymous} alias={post.authorAlias} when={post.createdAt} own={isMine(post.authorId)} />
        {post.tags.map((t) => (
          <span key={t}>#{t}</span>
        ))}
        {isMine(post.authorId) ? (
          <button type="button" onClick={() => setDeleting('asking')}>
            Take it down
          </button>
        ) : (
          reportButton('post', post.id)
        )}
      </div>
      {note && (
        <p className="pg-error" role="alert">
          {note}
        </p>
      )}

      <section className="pg-section">
        <h2 className="pg-h2">
          {comments.length ? `${comments.length} ${comments.length === 1 ? 'reply' : 'replies'}` : 'No replies yet'}
        </h2>
        {heads.length > 0 && (
          <ul className="pg-rows cm-comments">
            {heads.map((c) => (
              <li key={c.id}>
                {one(c)}
                <ul>
                  {comments
                    .filter((r) => r.parentCommentId === c.id)
                    .map((r) => (
                      <li key={r.id}>{one(r)}</li>
                    ))}
                </ul>
                {replyTo === c.id && <Reply label="Your answer" autoFocus onSend={(text, voice) => send(text, voice, c.id)} />}
              </li>
            ))}
          </ul>
        )}
        {post.isLocked ? (
          <p className="pg-note cm-first">This one is closed to new replies.</p>
        ) : currentUser ? (
          <Reply label={heads.length ? 'Add yours' : 'Say something kind, or something true'} onSend={send} />
        ) : (
          <div className="pg-actions">
            <button type="button" className="hp-button" onClick={signIn}>
              Sign in to reply
            </button>
          </div>
        )}
      </section>

      <ConfirmModal
        isOpen={!!deleting}
        onClose={() => setDeleting(null)}
        onConfirm={remove}
        loading={deleting === 'busy'}
        title="Take this post down?"
        message="Nobody will see it any more, and the replies go with it."
        confirmText="Take it down"
        cancelText="Leave it up"
      />
    </Page>
  );
}

function Reply({ label, onSend, autoFocus }: { label: string; onSend: (text: string, voice: Voice) => Promise<boolean>; autoFocus?: boolean }) {
  const [text, setText] = useState('');
  const [voice, setVoice] = useState<Voice>({ anonymous: true, name: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const id = autoFocus ? 'reply-to' : 'reply';
  return (
    <form
      className="cm-form cm-first"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!voice.anonymous && !voice.name) return setError('Pick a name first, or reply without one.');
        setBusy(true);
        setError('');
        try {
          if (await onSend(text.trim(), voice)) setText('');
        } catch (err) {
          const message = err instanceof Error ? err.message : '';
          setError(/permission|unavailable|network|firestore|firebase/i.test(message) || !message ? 'That did not send. Your words are still here.' : message);
        }
        setBusy(false);
      }}
    >
      <div>
        <label htmlFor={id} className="pg-label">
          {label}
        </label>
        <textarea id={id} className="pg-input" rows={3} maxLength={4000} value={text} autoFocus={autoFocus} onChange={(e) => setText(e.target.value)} />
      </div>
      <VoicePick voice={voice} onChange={setVoice} />
      {error && (
        <p className="pg-error" role="alert">
          {error}
        </p>
      )}
      <div className="pg-actions">
        <button type="submit" className="hp-button" disabled={busy || !text.trim()}>
          {busy ? 'Sending' : 'Send'}
        </button>
      </div>
    </form>
  );
}
