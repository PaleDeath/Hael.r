import { ArrowRight } from 'lucide-react';
import { Loading } from '../page/Page';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { createPost } from '../../services/firebase.community.service';
import Editor from './Editor';
import { starters } from './conversation';
import { BackToFeed, CommunityPage } from './parts';
import { useFeed } from './useCommunity';

export default function PostComposer() {
  const { currentUser, loading } = useAuth();
  const feed = useFeed();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const number = Number(params.get('starter'));
  const starter = starters[number - 1];

  if (loading) return <CommunityPage figure="plane"><Loading>Opening the editor…</Loading></CommunityPage>;
  if (!currentUser) {
    return (
      <CommunityPage figure="plane">
        <BackToFeed />
        <h1 className="pg-title">Sign in to write<span>.</span></h1>
        <p className="hp-body">{starter ? 'Your question will be ready to edit when you sign in.' : 'Everyone can read these conversations. Sign in to start one or leave a reply.'}</p>
        {starter && <p className="cm-question">{starter}</p>}
        <div className="pg-actions">
          <Link to="/login" state={{ from: starter ? `/community/new?starter=${number}` : '/community/new' }} className="hp-button">
            Sign in <ArrowRight size={19} aria-hidden />
          </Link>
        </div>
      </CommunityPage>
    );
  }

  return (
    <CommunityPage figure="plane">
      <BackToFeed />
      <h1 className="pg-title">Write a post<span>.</span></h1>
      <Editor key={currentUser.uid} initialTitle={starter} onSend={async (input, alias) => {
        const id = await createPost(currentUser.uid, input, alias);
        navigate(`/community/${id}`, { replace: true, state: { feed } });
      }} />
    </CommunityPage>
  );
}
