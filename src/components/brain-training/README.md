# Brain training

Fifteen small games on one shared frame.

- `games.ts` lists the games: id, name, area, instructions, and either `seconds` or `rounds`.
- `GameFrame.tsx` runs any of them: start, countdown, clock, score, levels, pause, result, saving.
- `rounds/` holds the games themselves. A game is one component that draws a single round and calls `mark(right)` once.
  A new round is a new copy of the component, so there is nothing to reset. Anything that has to outlive a round goes in `store`.
- `round.tsx` has what the rounds share: the answer buttons, keys, shuffling, and the level rule.
- `records.ts` loads progress and works out what has been earned.

To add a game, write its round and add a line to `games.ts`. `npm run check` tests the puzzle generators.

Game ids are saved with every result, so never rename one.
