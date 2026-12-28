# Brain training

Fifteen small games on one shared frame.

- `games.ts` lists the games: id, name, area, instructions, and either `seconds` or `rounds`.
- `BrainTrainingPage.tsx` shows today’s picks and the library. `BrainTrainingProgress.tsx` shows scores and milestones. Both use `Training.tsx` for the shared page and particle artwork.
- `GameFrame.tsx` shows the instructions and the result. Each practice, game and replay mounts a fresh `GameStage.tsx`.
- `useGame.ts` runs the countdown, clock, score, levels and pause. Practice stops after one answer. Only a finished game with at least one answer is sent to `useBrainTraining` for saving.
- `rounds/` holds the games themselves. A game is one component that draws a single round and calls `mark(right)` once.
  A new round is a new copy of the component, so there is nothing to reset. Anything that has to outlive a round goes in `store`.
- `round.tsx` has what the rounds share: the answer buttons, keys, shuffling, and the level rule.
- `records.ts` loads progress, checks milestones and matches today’s picks to games finished on this device.

To add a game, write its round and add a line to `games.ts`. `npm run check` tests the puzzle generators.

Game ids are saved with every result, so never rename one.
