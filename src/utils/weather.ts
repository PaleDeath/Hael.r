/** The five words for a mood, the 1-10 score each one saves, and its picture in dots. */
export const WEATHER = [
  { word: 'Stormy', score: 2, figure: 'stormy' },
  { word: 'Heavy', score: 3, figure: 'heavy' },
  { word: 'Grey', score: 5, figure: 'grey' },
  { word: 'Clearing', score: 7, figure: 'clearing' },
  { word: 'Clear', score: 9, figure: 'clearSky' },
] as const;

/** Index of the word closest to a saved 1-10 score. */
export const weatherAt = (score: number) =>
  WEATHER.reduce((best, w, i) => (Math.abs(w.score - score) < Math.abs(WEATHER[best].score - score) ? i : best), 0);
