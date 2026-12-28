import { Cloud, CloudLightning, CloudRain, CloudSun, Sun } from 'lucide-react';
import { WEATHER } from '../../utils/weather';
import './mood-scale.css';

const skies = [CloudLightning, CloudRain, Cloud, CloudSun, Sun];

interface Props {
  id: string;
  value: number;
  onChange: (index: number) => void;
  label?: string;
}

/** A single native slider covers all five stops, including their drawings and labels. */
export default function MoodScale({ id, value, onChange, label }: Props) {
  return (
    <div className="mood-scale" style={{ '--stop': value } as React.CSSProperties}>
      {WEATHER.map(({ word }, i) => {
        const Sky = skies[i];
        return (
          <span key={word} aria-hidden data-selected={i === value || undefined}>
            <Sky strokeWidth={1.35} />
            <i />
            {word}
          </span>
        );
      })}
      <input
        id={id}
        type="range"
        min={0}
        max={WEATHER.length - 1}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
        aria-label={label}
        aria-valuetext={WEATHER[value].word}
      />
    </div>
  );
}
