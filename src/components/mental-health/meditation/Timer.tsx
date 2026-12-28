import { Minus, Play, Plus } from 'lucide-react';

interface Props {
  minutes: number;
  setMinutes: (minutes: number) => void;
  cues: boolean;
  setCues: (on: boolean) => void;
  start: () => void;
}

export default function Timer({ minutes, setMinutes, cues, setCues, start }: Props) {
  return (
    <section className="md-timer">
      <h1 className="hp-part">Quiet timer</h1>
      <div className="md-amount">
        <button type="button" className="md-circle" aria-label="One minute less"
          onClick={() => setMinutes(minutes - 1)} disabled={minutes === 1}><Minus strokeWidth={1.5} /></button>
        <output aria-label="Duration">{minutes}<span>{minutes === 1 ? 'minute' : 'minutes'}</span></output>
        <button type="button" className="md-circle" aria-label="One minute more"
          onClick={() => setMinutes(minutes + 1)} disabled={minutes === 60}><Plus strokeWidth={1.5} /></button>
      </div>
      <div className="md-presets" role="group" aria-label="Minutes">
        {[1, 3, 5, 10, 15, 20].map((time) => (
          <button type="button" key={time} aria-pressed={time === minutes} onClick={() => setMinutes(time)}>{time}</button>
        ))}
      </div>
      <button type="button" className="md-cues" role="switch" aria-checked={cues} onClick={() => setCues(!cues)}>
        Breathing cues <i aria-hidden />
      </button>
      <p className="pg-note">{cues ? 'Four seconds in, six out. Follow at your own pace.' : 'No voice or bell. The timer ends quietly.'}</p>
      <div className="pg-actions">
        <button type="button" className="hp-button" onClick={start}><Play size={16} fill="currentColor" /> Start timer</button>
      </div>
    </section>
  );
}
