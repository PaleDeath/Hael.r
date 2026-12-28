import { useId } from 'react';

// The mark and the larger drawings share the same arrangement of dots.
export default function Rosette({ petals, compact = false }: { petals: number; compact?: boolean }) {
  const petal = useId();
  const layers = compact ? 2 : 13;
  return (
    <svg viewBox="-100 -100 200 200" fill="currentColor" aria-hidden="true">
      <defs>
        <g id={petal}>
          {Array.from({ length: layers }, (_, i) => (
            <ellipse
              key={i}
              cx={51 - i * 1.6}
              cy="0"
              rx={42 - i * 0.95}
              ry={compact ? 19 - i * 9 : 18 + i * 1.4}
              transform={`rotate(${i * 1.8})`}
              fill="none"
              stroke="currentColor"
              strokeWidth={compact ? 6.5 : 0.85}
              strokeDasharray={compact ? '1.6 11' : '0.35 1.7'}
              strokeLinecap="round"
              opacity={1 - 0.45 * i / layers}
            />
          ))}
        </g>
      </defs>
      {Array.from({ length: petals }, (_, i) => (
        <use key={i} href={'#' + petal} transform={`rotate(${360 * i / petals})`} />
      ))}
      <circle r={compact ? 11 : 4} fill="var(--copper)" />
    </svg>
  );
}
