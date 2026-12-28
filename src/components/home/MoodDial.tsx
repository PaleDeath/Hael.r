import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import MoodScale from '../page/MoodScale';
import { field } from './field';
import { WEATHER } from '../../utils/weather';

export default function MoodDial() {
  const [at, setAt] = useState(2);

  useEffect(() => {
    field.mood = at / (WEATHER.length - 1);
    field.redraw?.();
  }, [at]);

  return (
    <div className="hp-dial">
      <MoodScale id="hp-weather" label="How it feels in there right now" value={at} onChange={setAt} />
      <Link to="/mood-tracker" state={{ mood: WEATHER[at].score }} className="hp-button">
        Take this to my mood log
      </Link>
    </div>
  );
}
