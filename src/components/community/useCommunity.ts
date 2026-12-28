import { useLocation, useNavigate } from 'react-router-dom';
import type { Feed } from './conversation';

// Carry the choice on the history entry, keeping search terms out of shared links.
export function useFeed(): Feed {
  const feed = useLocation().state?.feed;
  return {
    order: feed?.order === 'talked' || feed?.order === 'top' ? feed.order : 'new',
    topic: typeof feed?.topic === 'string' ? feed.topic : '',
  };
}

export function useSignIn() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return () => navigate('/login', { state: { from: pathname } });
}
