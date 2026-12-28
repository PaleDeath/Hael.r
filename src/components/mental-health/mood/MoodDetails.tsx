import { useState } from 'react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { hasDetails, type Extras } from './records';

const activities = {
  exercise: 'Exercise', meditation: 'Meditation', reading: 'Reading', socializing: 'People',
  work: 'Work', hobbies: 'A hobby', nature: 'Outside', rest: 'Rest',
};
const feelings = {
  calm: 'Calm', happy: 'Happy', motivated: 'Motivated', focused: 'Focused', energetic: 'Energetic',
  tired: 'Tired', distracted: 'Distracted', stressed: 'Stressed', anxious: 'Anxious', sad: 'Sad',
};

const fields = {
  energy: 'Energy',
  sleep: 'Sleep last night',
  activities: 'What was in your day?',
  tags: 'How did it feel?',
};
type Field = keyof typeof fields;
const names = (keys: string[], labels: Record<string, string>) => keys.map((k) => labels[k] ?? k).join(', ');

function describe(field: Field, details: Extras) {
  switch (field) {
    case 'energy': return details.energy ? `${details.energy} of 10` : '';
    case 'sleep': return details.sleep ? `${details.sleep} ${details.sleep === 1 ? 'hour' : 'hours'}` : '';
    case 'activities': return names(details.activities, activities);
    case 'tags': return names(details.tags, feelings);
  }
}

/** The same journal text is used for today and when reading back an earlier day. */
export function DayNotes({ day }: { day: Extras }) {
  if (!hasDetails(day)) return null;
  const lines = [
    day.energy && `Energy ${describe('energy', day)}`,
    day.sleep && `${describe('sleep', day)} of sleep`,
    describe('activities', day),
    describe('tags', day),
  ].filter(Boolean);

  return (
    <div className="mo-notes">
      {day.notes.trim() && <p>{day.notes}</p>}
      {lines.length > 0 && <p className="pg-note">{lines.join(' · ')}</p>}
    </div>
  );
}

interface Props {
  value: Extras;
  onChange: (value: Extras) => void;
}

export default function MoodDetails({ value, onChange }: Props) {
  const [open, setOpen] = useState<Field | null>(null);
  const set = (patch: Partial<Extras>) => onChange({ ...value, ...patch });
  const controls = (field: Field) => {
    if (field === 'energy' || field === 'sleep') {
      const energy = field === 'energy';
      const amount = value[field];
      const max = energy ? 10 : 14;
      const step = energy ? 1 : 0.5;
      const adjust = (n: number) => set({ [field]: n });
      return (
        <div className="mo-measure">
          <button type="button" aria-label={`Reduce ${field}`} disabled={amount <= 1} onClick={() => adjust(amount - step)}>
            <Minus size={17} aria-hidden />
          </button>
          <input type="range" className="pg-range" min={1} max={max} step={step} value={amount || 1}
            aria-label={fields[field]} aria-valuetext={describe(field, value) || 'Not set'}
            onChange={(e) => adjust(e.target.valueAsNumber)}
            onClick={(e) => adjust(e.currentTarget.valueAsNumber)} />
          <button type="button" aria-label={`Increase ${field}`} disabled={amount === max} onClick={() => adjust(amount ? amount + step : 1)}>
            <Plus size={17} aria-hidden />
          </button>
          <button type="button" className="mo-clear" disabled={!amount} onClick={() => adjust(0)}>Clear</button>
        </div>
      );
    }

    const selected = value[field];
    const toggle = (key: string) => set({
      [field]: selected.includes(key) ? selected.filter((v) => v !== key) : [...selected, key],
    });
    return (
      <div className="pg-chips" role="group" aria-label={fields[field]}>
        {Object.entries(field === 'activities' ? activities : feelings).map(([key, label]) => (
          <button key={key} type="button" className="pg-chip" aria-pressed={selected.includes(key)} onClick={() => toggle(key)}>
            {label}
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="mo-details">
      <label htmlFor="notes" className="sr-only">A note to yourself</label>
      <textarea id="notes" className="pg-input" rows={2} maxLength={1000} placeholder="A note to yourself…"
        value={value.notes} onChange={(e) => set({ notes: e.target.value })} />
      {(Object.keys(fields) as Field[]).map((field) => {
        const expanded = open === field;
        return (
          <div key={field} className="mo-field">
            <button type="button" aria-expanded={expanded} aria-controls={`mo-${field}`}
              onClick={() => setOpen(expanded ? null : field)}>
              {fields[field]}
              <span>{describe(field, value)}</span>
              <ChevronDown size={17} strokeWidth={1.5} aria-hidden />
            </button>
            <div id={`mo-${field}`} hidden={!expanded}>
              {expanded && controls(field)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
