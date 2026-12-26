import { Navigate, useParams } from 'react-router-dom';
import GameFrame from './GameFrame';
import { GAMES } from './games';

export default function BrainTrainingGameRouter() {
  const { gameId } = useParams();
  const game = GAMES.find((g) => g.id === gameId);
  return game ? <GameFrame key={game.id} game={game} /> : <Navigate to="/brain-training" replace />;
}
