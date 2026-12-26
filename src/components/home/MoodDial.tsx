import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { field } from './field';
import { WEATHER } from '../../utils/weather';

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
