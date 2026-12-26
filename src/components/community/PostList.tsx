import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  getUserVotesForPosts,
  listPostsByTag,
  listPostsMostCommented,
  listPostsNewest,
  listPostsTop,
} from '../../services/firebase.community.service';
import type { Post } from '../../types/community';
import { useArt } from '../field/art';
import Page from '../page/Page';
import { Byline, Votes } from './parts';

const ORDERS = {
  new: { name: 'New', list: listPostsNewest },
  top: { name: 'Most voted', list: listPostsTop },
  talked: { name: 'Most talked about', list: listPostsMostCommented },
};
type Order = keyof typeof ORDERS;
type Mine = Record<string, 1 | -1 | 0>;

export default function PostList() {
  const { currentUser } = useAuth();
  const [order, setOrder] = useState<Order>('new');
  const [tag, setTag] = useState('');
  const [draft, setDraft] = useState('');
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [mine, setMine] = useState<Mine>({});
  const [last, setLast] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const asked = useRef(0);
  useArt({ figure: 'crowd', x: 0.56, scale: 1.05 });

  const load = useCallback(
    async (after?: unknown) => {
      const turn = ++asked.current;
      setBusy(true);
      setError('');
      try {
        const page = tag ? await listPostsByTag(tag, after) : await ORDERS[order].list(after);
        // A slower, older answer must not replace a newer one.
        if (turn !== asked.current) return;
        setPosts((all) => [...(after && all ? all : []), ...page.posts]);
        setLast(page.posts.length ? page.last : null);
        if (currentUser && page.posts.length) {
          const votes = await getUserVotesForPosts(page.posts.map((p) => p.id), currentUser.uid).catch(() => ({}));
          if (turn === asked.current) setMine((m) => ({ ...m, ...votes }));
        }
      } catch {
        if (turn === asked.current) setError('We could not reach the community just now.');
      } finally {
        if (turn === asked.current) setBusy(false);
      }
    },
    [order, tag, currentUser],
  );

  useEffect(() => {
    setPosts(null);
    load();
  }, [load]);

  const search = (value: string) => {
    const clean = value.trim().toLowerCase().replace(/^#/, '');
    setDraft(clean);
    setTag(clean);
  };

  return (
    <Page name="Community">
      <h1 className="pg-title">You’re not the only one.</h1>
      <p className="hp-body">Say what is on your mind, with a name or without. Read, answer, or just nod along.</p>
      <div className="pg-actions">
        <Link to="/community/new" className="hp-button">
          Write something
        </Link>
      </div>

      <section className="pg-section" aria-busy={busy}>
        <div className="cm-bar">
          <div className="pg-tabs" role="group" aria-label="Order">
            {(Object.keys(ORDERS) as Order[]).map((key) => (
              <button
                key={key}
                type="button"
                className="pg-tab"
                aria-pressed={!tag && order === key}
                onClick={() => {
                  search('');
                  setOrder(key);
                }}
              >
                {ORDERS[key].name}
              </button>
            ))}
          </div>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              search(draft);
            }}
          >
            <input
              className="pg-input"
              type="search"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Find a topic"
              aria-label="Find a topic"
            />
          </form>
        </div>
        {tag && (
          <p className="cm-tagged">
            About “{tag}”{' '}
            <button type="button" className="hp-link" onClick={() => search('')}>
              Show everything
            </button>
          </p>
        )}

        {error && (
          <p className="pg-error" role="alert">
            {error}{' '}
            <button type="button" className="hp-link" onClick={() => load()}>
              Try again
            </button>
          </p>
        )}
        {!posts && !error && (
          <ul className="pg-rows" aria-label="Loading">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="cm-ghost" />
            ))}
          </ul>
        )}
        {posts?.length === 0 && !error && (
          <p className="hp-body">{tag ? 'Nobody has written about that yet. You could be the first.' : 'It is quiet in here. Someone has to go first.'}</p>
        )}
        {posts && posts.length > 0 && (
          <ul className="pg-rows">
            {posts.map((p) => (
              <li key={p.id} className="cm-post">
                <Votes
                  postId={p.id}
                  count={p.upvoteCount ?? 0}
                  mine={mine[p.id] ?? 0}
                  onChange={(upvoteCount, vote) => {
                    setPosts((all) => all && all.map((x) => (x.id === p.id ? { ...x, upvoteCount } : x)));
                    setMine((m) => ({ ...m, [p.id]: vote }));
                  }}
                  onError={setError}
                />
                <div>
                  <Link to={`/community/${p.id}`} className="cm-title">
                    {p.title}
                  </Link>
                  <p className="cm-cut">{p.content}</p>
                  <p className="cm-meta">
                    <Byline anonymous={p.isAnonymous} alias={p.authorAlias} when={p.createdAt} own={!!currentUser && p.authorId === currentUser.uid} />
                    <span>
                      {p.commentCount || 'No'} {p.commentCount === 1 ? 'reply' : 'replies'}
                    </span>
                    {p.tags?.map((t) => (
                      <button key={t} type="button" onClick={() => search(t)}>
                        #{t}
                      </button>
                    ))}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {posts && !!last && (
          <div className="pg-actions">
            <button type="button" className="hp-link" onClick={() => load(last)} disabled={busy}>
              {busy ? 'One moment' : 'Show more'}
            </button>
          </div>
        )}
      </section>
    </Page>
  );
}
