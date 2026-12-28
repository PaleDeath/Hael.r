import { useEffect, useRef, useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import { field, rippleAt } from './field';

/** The drawing stays in the shared field. Only this transparent surface receives drags. */
export default function BrainTurn({ calm }: { calm: boolean }) {
  const drag = useRef({ start: 0, y: 0, angle: 0 });
  const [degrees, setDegrees] = useState(0);
  const turn = (angle: number) => {
    field.turn = angle * Math.PI / 180;
    field.redraw?.();
    setDegrees((Math.round(angle) % 360 + 360) % 360);
  };
  useEffect(() => () => { field.turn = 0; }, []);

  return (
    <div
      className="hp-turn"
      role="slider"
      aria-label="Turn the brain"
      aria-keyshortcuts={calm ? undefined : 'Enter Space'}
      aria-description={calm ? undefined : 'Use the arrow keys to turn or press Space for a ripple.'}
      aria-valuenow={degrees}
      aria-valuetext={degrees + ' degrees'}
      aria-valuemin={0}
      aria-valuemax={359}
      tabIndex={0}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { start: e.clientX, y: e.clientY, angle: field.turn * 180 / Math.PI };
      }}
      onPointerMove={e => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        turn(drag.current.angle + (e.clientX - drag.current.start) * 270 / e.currentTarget.clientWidth);
      }}
      onPointerUp={e => {
        if (calm || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
        if (Math.hypot(e.clientX - drag.current.start, e.clientY - drag.current.y) < 5) rippleAt(e.clientX, e.clientY);
      }}
      onKeyDown={e => {
        const angle = field.turn * 180 / Math.PI;
        switch (e.key) {
          case 'ArrowLeft': case 'ArrowDown': turn(angle - 15); break;
          case 'ArrowRight': case 'ArrowUp': turn(angle + 15); break;
          case 'Home': turn(0); break;
          case 'End': turn(359); break;
          case 'Enter': case ' ': {
            if (calm) return;
            if (!e.repeat) {
              const box = e.currentTarget.getBoundingClientRect();
              rippleAt(box.left + box.width / 2, box.top + box.height / 2);
            }
            break;
          }
          default: return;
        }
        e.preventDefault();
      }}
    >
      <span data-rise aria-hidden="true">
        <MoveHorizontal size={20} strokeWidth={1.3} />
        {calm ? 'Drag to turn' : 'Drag to turn · Tap for a ripple'}
      </span>
    </div>
  );
}
