import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, CornerDownRight, Flag, Reply } from 'lucide-react';
import { Loading } from '../page/Page';
import { useAuth } from '../../contexts/AuthContext';
import { addComment, getPost, getUserVote, listComments, reportContent } from '../../services/firebase.community.service';
import { softDeletePost } from '../../services/firebase.posts.service';
import type { Comment, NewPostInput, Post } from '../../types/community';
import ConfirmModal from '../ui/ConfirmModal';
import { conversations, replyCount, visiblePost } from './conversation';
import Editor from './Editor';
import { BackToFeed, Byline, CommunityPage, Votes } from './parts';
import { useFeed, useSignIn } from './useCommunity';

export default function PostDetail() {
  const { postId = '' } = useParams();
  const { currentUser } = useAuth();
  return (
    <CommunityPage figure="dialogue">
      <BackToFeed />
      <Thread key={JSON.stringify([postId, currentUser?.uid])} postId={postId} />
    </CommunityPage>
  );
}

type Target = { kind: 'post' | 'comment' | 'remove'; id: string };

function Thread({ postId }: { postId: string }) {
  const { currentUser } = useAuth();
  const feed = useFeed();
  const navigate = useNavigate();
  const signIn = useSignIn();
  const [post, setPost] = useState<Post | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'gone' | 'failed'>('loading');
  const [mine, setMine] = useState<1 | -1 | 0>(0);
  const [confirm, setConfirm] = useState<Target | null>(null);
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState<string[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (state !== 'loading') return;
    let live = true;
    const vote = currentUser ? getUserVote(postId, currentUser.uid).catch(() => 0 as const) : (0 as const);
    Promise.all([getPost(postId), vote]).then(([found, value]) => {
      if (!live) return;
      if (!found || !visiblePost(found)) return setState('gone');
      setMine(value);
      setPost(found);
      setState('ready');
    }, () => { if (live) setState('failed'); });
    return () => { live = false; };
  }, [postId, state, currentUser]);

  if (state === 'loading') return <Loading>Opening conversation…</Loading>;
  if (!post || state !== 'ready') {
    return (
      <>
        <h1 className="pg-title-small">{state === 'gone' ? 'This post is no longer here.' : 'We couldn’t open this post.'}</h1>
        {state === 'failed' && (
          <div className="pg-actions">
            <button className="hp-button" onClick={() => setState('loading')}>Try again</button>
          </div>
        )}
      </>
    );
  }

  const act = async () => {
    if (!currentUser || !confirm || busy) return;
    setBusy(true);
    setError('');
    try {
      if (confirm.kind === 'remove') {
        await softDeletePost(confirm.id, currentUser.uid);
        navigate('/community', { replace: true, state: { feed } });
      } else {
        await reportContent({ targetType: confirm.kind, targetId: confirm.id, reason: 'inappropriate', reporterId: currentUser.uid });
        setReported((prev) => [...prev, confirm.id]);
      }
    } catch {
      setError(confirm.id);
    } finally {
      setBusy(false);
      setConfirm(null);
    }
  };

  const actionButton = (kind: Target['kind'], id: string) => reported.includes(id) ? (
    <span role="status">Report sent</span>
  ) : (
    <>
      <button type="button" className="cm-inline" onClick={() => currentUser ? setConfirm({ kind, id }) : signIn()}>
        {kind === 'remove' ? 'Take down' : <><Flag size={14} aria-hidden /> Report</>}
      </button>
      {error === id && <span role="alert" className="pg-error">
        {kind === 'remove' ? 'We couldn’t take this post down.' : 'The report didn’t go through.'}
      </span>}
    </>
  );

  const own = !!currentUser && post.authorId === currentUser.uid;
  const removing = confirm?.kind === 'remove';
  return (
    <div className="cm-thread">
      <article>
        <Byline anonymous={post.isAnonymous} alias={post.authorAlias} when={post.createdAt} own={own} />
        <h1 className="cm-subject">{post.title}</h1>
        <p className="cm-text">{post.content}</p>
        <div className="cm-under">
          <Votes postId={post.id} count={post.upvoteCount ?? 0} mine={mine}
            onChange={(upvoteCount, vote) => {
              setPost({ ...post, upvoteCount });
              setMine(vote);
            }} />
          {!!post.tags?.length && (
            <div className="cm-tags">
              {post.tags.map((topic) => (
                <Link key={topic} to="/community" state={{ feed: { ...feed, topic } }}>#{topic}</Link>
              ))}
            </div>
          )}
          {actionButton(own ? 'remove' : 'post', post.id)}
        </div>
      </article>
      <Replies post={post} report={(id) => actionButton('comment', id)} />
      <ConfirmModal
        isOpen={!!confirm}
        onClose={() => { if (!busy) setConfirm(null); }}
        onConfirm={act}
        loading={busy}
        title={removing ? 'Take down your post?' : confirm?.kind === 'post' ? 'Report this post?' : 'Report this reply?'}
        message={removing ? 'This conversation will disappear from the community feed.' : 'A report will be sent for review. It includes your account ID.'}
        confirmText={removing ? 'Take it down' : 'Send report'}
        cancelText="Cancel"
      />
    </div>
  );
}

function Replies({ post, report }: { post: Post; report: (id: string) => React.ReactNode }) {
  const { currentUser } = useAuth();
  const signIn = useSignIn();
  const [comments, setComments] = useState<Comment[]>([]);
  const [refresh, setRefresh] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [sent, setSent] = useState('');
  const { hash } = useLocation();
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (hash !== '#replies' || status === 'loading' || refresh) return;
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash, status, refresh]);

  useEffect(() => {
    let live = true;
    setStatus('loading');
    listComments(post.id).then((rows) => {
      if (!live) return;
      setComments(rows);
      setStatus('ready');
    }, () => { if (live) setStatus('failed'); });
    return () => { live = false; };
  }, [post.id, refresh]);

  const write = (parentCommentId?: string) => async ({ content, isAnonymous }: NewPostInput, alias?: string) => {
    if (!currentUser || post.isLocked) throw new Error();
    await addComment(post.id, currentUser.uid, {
      content, isAnonymous,
      ...(parentCommentId ? { parentCommentId, depth: 1 } : { depth: 0 }),
    }, alias);
    // A failed refresh does not mean the reply failed. Never invite a second send.
    setSent(parentCommentId || 'post');
    if (parentCommentId) setReplyTo(null);
    setRefresh((n) => n + 1);
  };

  const comment = (c: Comment) => {
    const own = !!currentUser && c.authorId === currentUser.uid;
    return (
      <>
        <Byline anonymous={c.isAnonymous} alias={c.authorAlias} when={c.createdAt} own={own} />
        <p className="cm-text">{c.content}</p>
        <div className="cm-comment-actions">
          {!c.parentCommentId && !post.isLocked && (
            <button type="button" className="cm-inline" aria-expanded={replyTo === c.id}
              onClick={() => {
                if (!currentUser) return signIn();
                setSent('');
                setReplyTo(replyTo === c.id ? null : c.id);
              }}>
              <Reply size={16} aria-hidden /> {replyTo === c.id ? 'Cancel reply' : 'Reply'}
            </button>
          )}
          {!own && report(c.id)}
          {sent === c.id && <span role="status">Reply sent</span>}
        </div>
      </>
    );
  };

  return (
    <section className="cm-discussion" aria-labelledby="replies">
      <h2 id="replies" ref={heading} tabIndex={-1} className="pg-h2">
        {comments.length ? replyCount(comments.length) : status === 'ready' ? 'No replies yet' : 'Replies'}
      </h2>
      {status === 'loading' && <Loading>Loading replies…</Loading>}
      {status === 'failed' && <div className="cm-message" role="alert">
        <p>We couldn’t load the replies.</p>
        <button type="button" className="hp-link" onClick={() => setRefresh((n) => n + 1)}>Try again</button>
      </div>}
      <ul className="cm-comments">
        {conversations(comments).map(({ head, replies }) => (
          <li key={head.id}>
            {comment(head)}
            {replies.length > 0 && (
              <ul>
                {replies.map((reply) => (
                  <li key={reply.id}>
                    <CornerDownRight size={18} aria-hidden />
                    {comment(reply)}
                  </li>
                ))}
              </ul>
            )}
            {replyTo === head.id && <Editor reply="Your reply" autoFocus onSend={write(head.id)} />}
          </li>
        ))}
      </ul>
      {sent === 'post' && <p className="pg-note" role="status">Reply sent</p>}
      {post.isLocked ? (
        <p className="pg-note cm-message">This conversation is closed to new replies.</p>
      ) : currentUser ? (
        <Editor reply="Join the conversation" onSend={write()} />
      ) : (
        <div className="pg-actions">
          <button type="button" className="hp-button" onClick={signIn}>
            Sign in to reply <ArrowRight size={18} aria-hidden />
          </button>
        </div>
      )}
    </section>
  );
}
