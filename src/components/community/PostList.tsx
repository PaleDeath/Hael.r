import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loading } from '../page/Page';
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpen, MessageCircle, PenLine, RefreshCw, Search, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  getUserVotesForPosts,
  listPostsByTag,
  listPostsMostCommented,
  listPostsNewest,
  listPostsTop,
} from '../../services/firebase.community.service';
import type { Post } from '../../types/community';
import { pulseArt } from '../field/art';
import { appendPage, cleanTopic, replyCount, starters, type Feed } from './conversation';
import { Byline, CommunityPage, Votes } from './parts';
import { useFeed } from './useCommunity';

const orders = {
  new: { name: 'Latest', list: listPostsNewest, figure: 'voices' },
  talked: { name: 'Most replies', list: listPostsMostCommented, figure: 'dialogue' },
  top: { name: 'Most votes', list: listPostsTop, figure: 'crowd' },
} as const;

function Starter({ feed }: { feed: Feed }) {
  const [index, setIndex] = useState(0);
  return (
    <div className="cm-starter">
      <p className="pg-note">No posts yet. Here’s a question to start with.</p>
      <h2 className="pg-h2" aria-live="polite"><span key={index}>{starters[index]}</span></h2>
      <div>
        <Link className="cm-inline" to={`/community/new?starter=${index + 1}`} state={{ feed }}>
          Use this question <ArrowUpRight size={17} aria-hidden />
        </Link>
        <button className="cm-inline" type="button" onClick={() => {
          setIndex((i) => (i + 1) % starters.length);
          pulseArt();
        }}>
          <RefreshCw size={15} aria-hidden /> Another idea
        </button>
      </div>
    </div>
  );
}

function Guide() {
  const guide = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="cm-guide" aria-haspopup="dialog" onClick={() => guide.current?.showModal()}>
        <BookOpen size={18} aria-hidden /> Community guide
      </button>
      <dialog className="pg-dialog cm-guide-text" ref={guide} aria-labelledby="cm-guide-title">
        <h2 id="cm-guide-title" className="pg-h2">Community guide</h2>
        <p>Anyone can read these conversations. Leave out contact details and anything that could identify you or someone else.</p>
        <p>You can hide your name on the page. Public post and reply data still includes your account ID.</p>
        <p>Speak from your own experience. Ask before giving advice, and leave diagnoses to professionals.</p>
        <p>If something feels unsafe, open the conversation and choose Report.</p>
        <button type="button" className="hp-button" onClick={() => guide.current?.close()}>Close guide</button>
      </dialog>
    </>
  );
}

export default function PostList() {
  const feed = useFeed();
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [searching, setSearching] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const change = (order: Feed['order'], topic = '') => {
    setSearching(false);
    navigate('/community', { replace: true, state: { feed: { order, topic } } });
  };
  const close = () => {
    setSearching(false);
    opener.current?.focus();
  };

  return (
    <CommunityPage figure={searching || feed.topic ? 'lens' : orders[feed.order].figure}>
      <p className="hp-part">Community</p>
      <h1 className="pg-title">Conversations<span>.</span></h1>
      <div className="pg-actions cm-actions">
        <Link to="/community/new" state={{ feed }} className="hp-button">
          Write a post <PenLine size={18} aria-hidden />
        </Link>
        <Guide />
      </div>
      <section aria-label="Community posts">
        <div className="cm-bar">
          <div className="cm-sort" role="group" aria-label="Sort all posts">
            {(Object.keys(orders) as Feed['order'][]).map((key) => (
              <button key={key} type="button" aria-pressed={!feed.topic && key === feed.order} onClick={() => change(key)}>
                {orders[key].name}
              </button>
            ))}
          </div>
          <button type="button" ref={opener} aria-expanded={searching} data-filter={!!feed.topic || undefined}
            onClick={() => searching ? close() : setSearching(true)} aria-label="Find a topic">
            {searching ? <X size={19} aria-hidden /> : <Search size={18} aria-hidden />} <span>Topics</span>
          </button>
        </div>
        <PostResults key={JSON.stringify([feed.order, feed.topic, currentUser?.uid])}
          feed={feed} searching={searching} close={close} select={(tag) => {
            opener.current?.focus();
            change(feed.order, tag);
          }} />
      </section>
    </CommunityPage>
  );
}

interface ResultsProps {
  feed: Feed;
  searching: boolean;
  close: () => void;
  select: (topic: string) => void;
}

function PostResults({ feed, searching, close, select }: ResultsProps) {
  const { order, topic } = feed;
  const { currentUser } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [mine, setMine] = useState<Record<string, 1 | -1 | 0>>({});
  const [last, setLast] = useState<{ id: string } | null>(null);
  const [request, setRequest] = useState<{ after?: { id: string } | null }>({});
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState(topic);

  useEffect(() => {
    let live = true;
    const { after } = request;
    setBusy(true);
    setError('');
    const slow = window.setTimeout(() => setError('This is taking longer than usual.'), 12000);
    const load = async () => {
      const page = topic ? await listPostsByTag(topic, after) : await orders[order].list(after);
      if (!live) return;
      const ids = page.posts.map((p) => p.id);
      const votes = currentUser && ids.length
        ? await getUserVotesForPosts(ids, currentUser.uid).catch(() => ({})) : {};
      if (!live) return;
      setError('');
      setMine((v) => ({ ...votes, ...v }));
      setPosts((all) => appendPage(all, page.posts));
      // Keep the service's cursor intact. Some lists return a document snapshot.
      setLast(page.posts.length && page.last?.id !== after?.id ? page.last : null);
    };
    load().catch(() => {
      if (live) setError(after ? 'We couldn’t load more posts.' : 'We couldn’t reach the community.');
    }).finally(() => {
      clearTimeout(slow);
      if (live) setBusy(false);
    });
    return () => {
      live = false;
      clearTimeout(slow);
    };
  }, [order, topic, currentUser, request]);

  const topics = [...new Set(posts.flatMap((p) => p.tags ?? []))].filter((t) => t !== topic).slice(0, 6);
  const apply = (tag: string) => {
    setDraft(tag);
    select(tag);
  };
  return (
    <>
      {searching ? (
        <form className="cm-find" role="search" onKeyDown={(e) => {
          if (e.key === 'Escape') { e.preventDefault(); close(); }
        }} onSubmit={(e) => { e.preventDefault(); apply(cleanTopic(draft)); }}>
          <div>
            <span aria-hidden>#</span>
            <input className="pg-input" type="search" autoFocus autoComplete="off" maxLength={25} value={draft}
              placeholder="Find a topic" aria-label="Find a topic" onChange={(e) => setDraft(e.target.value)} />
            <button type="submit" aria-label="Search" disabled={!cleanTopic(draft) || cleanTopic(draft).length > 24}>
              <ArrowRight size={22} aria-hidden />
            </button>
          </div>
          {topics.length > 0 && (
            <div className="cm-tags" aria-label="Topics on this page">
              {topics.map((tag) => <button type="button" key={tag} onClick={() => apply(tag)}>#{tag}</button>)}
            </div>
          )}
        </form>
      ) : topic && (
        <div className="cm-filter">
          <span>Latest in <strong>#{topic}</strong></span>
          <button type="button" onClick={() => apply('')}>Clear <X size={16} aria-hidden /></button>
        </div>
      )}
      <ul className="cm-list" aria-busy={busy}>
        {posts.map((post) => {
          const to = `/community/${post.id}`;
          return (
            <li key={post.id}>
              <Byline anonymous={post.isAnonymous} alias={post.authorAlias} when={post.createdAt} own={!!currentUser && post.authorId === currentUser.uid} />
              <h2>
                <Link to={to} state={{ feed }} className="cm-title">
                  {post.title}<ArrowUpRight size={22} aria-hidden />
                </Link>
              </h2>
              <p className="cm-cut">{post.content}</p>
              <div className="cm-under">
                <Votes postId={post.id} count={post.upvoteCount ?? 0} mine={mine[post.id] ?? 0}
                  onChange={(upvoteCount, vote) => {
                    setPosts((all) => all.map((x) => x.id === post.id ? { ...x, upvoteCount } : x));
                    setMine((m) => ({ ...m, [post.id]: vote }));
                  }} />
                <Link to={to + '#replies'} state={{ feed }} className="cm-replies">
                  <MessageCircle size={16} aria-hidden /> {replyCount(post.commentCount ?? 0)}
                </Link>
                {!!post.tags?.length && <div className="cm-tags">
                  {post.tags.map((t) => <button key={t} type="button" onClick={() => apply(t)}>#{t}</button>)}
                </div>}
              </div>
            </li>
          );
        })}
      </ul>
      {error ? (
        <div className="cm-message" role="alert">
          <p>{error}</p><button className="hp-link" onClick={() => setRequest({ after: last })}>Try again</button>
        </div>
      ) : busy ? (
        <Loading>Loading conversations…</Loading>
      ) : last ? (
        <button className="cm-more" onClick={() => setRequest({ after: last })}>More conversations <ArrowDown size={18} aria-hidden /></button>
      ) : !posts.length && (topic ?
        <p className="cm-message pg-note" role="status">No posts on this topic yet.</p> : <Starter feed={feed} />
      )}
    </>
  );
}
