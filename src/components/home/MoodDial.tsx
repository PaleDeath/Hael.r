import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { field } from './field';

/** Word on the dial, and the 1-10 score the mood log opens with. */
const WEATHER = [
  { word: 'Stormy', score: 2 },
  { word: 'Heavy', score: 3 },
  { word: 'Grey', score: 5 },
  { word: 'Clearing', score: 7 },
  { word: 'Clear', score: 9 },
];

export default function MoodDial() {
  const [at, setAt] = useState(2);

  useEffect(() => {
    field.mood = at / (WEATHER.length - 1);
  }, [at]);

  return (
    <div className="hp-dial">
      <output htmlFor="hp-weather" className="hp-weather-word">
        {WEATHER[at].word}
      </output>
      <input
        id="hp-weather"
        type="range"
        min={0}
        max={WEATHER.length - 1}
        step={1}
        value={at}
        onChange={(e) => setAt(Number(e.target.value))}
        aria-label="How it feels in there right now"
        aria-valuetext={WEATHER[at].word}
      />
      <Link to="/mood-tracker" state={{ mood: WEATHER[at].score }} className="hp-button">
        Take this to my mood log
      </Link>
    </div>
  );
}
