import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Dots } from '../page/Page';
import { field } from './field';
import { prefersReducedMotion } from '../../utils/motion';

const IN_SECONDS = 4;
const OUT_SECONDS = 6;
const PAUSE_SECONDS = 0.7;
/** Below this, letting go was a tap, not a breath. */
const COUNTS_AS_BREATH = 0.6;

const WORDS = {
  idle: 'Hold to breathe in',
  in: 'Breathe in',
  full: 'Let it go',
  out: 'And all the way out',
} as const;

const AFTER = ['', 'That was one.', 'Two. Shoulders down.', 'Three. That’s your body, listening to you.'];

/**
 * Hold and it breathes with you: in, out, and in again, for three breaths. Let go early and the breath
 * out starts there. The third one brings the light back.
 */
export default function BreathHold() {
  const [phase, setPhase] = useState<keyof typeof WORDS>('idle');
  const [count, setCount] = useState(0);
  const tween = useRef<gsap.core.Tween>();
  const rest = useRef<gsap.core.Tween>();
  /** Whether the button is down, and whether a breath is under way: the breath can outlast the press. */
  const held = useRef(false);
  const stage = useRef<keyof typeof WORDS>('idle');

  const enter = (next: keyof typeof WORDS) => {
    stage.current = next;
    setPhase(next);
  };

  useEffect(() => {
    field.breath = 0;
    field.breaths = 0;
    if (!prefersReducedMotion()) {
      tween.current = gsap.to(field, { breath: 0.45, duration: 4, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    }
    return () => {
      tween.current?.kill();
      rest.current?.kill();
    };
  }, []);

  const inhale = () => {
    enter('in');
    tween.current?.kill();
    tween.current = gsap.to(field, {
      breath: 1,
      duration: IN_SECONDS,
      ease: 'sine.inOut',
      onComplete: () => {
        enter('full');
        rest.current = gsap.delayedCall(PAUSE_SECONDS, exhale);
      },
    });
  };

  const exhale = () => {
    const depth = field.breath;
    enter('out');
    rest.current?.kill();
    tween.current?.kill();
    tween.current = gsap.to(field, {
      breath: 0,
      duration: Math.max(0.6, OUT_SECONDS * depth),
      ease: 'sine.inOut',
      onComplete: () => {
        if (depth >= COUNTS_AS_BREATH) {
          field.breaths += 1;
          if (field.breaths === 3) field.redraw?.();
          setCount(field.breaths);
        }
        // Still holding: the next breath starts by itself, until all three are done.
        if (held.current && field.breaths < 3) inhale();
        else enter('idle');
      },
    });
  };

  const press = () => {
    if (held.current) return;
    held.current = true;
    if (stage.current === 'idle') inhale();
  };
  const release = () => {
    if (!held.current) return;
    held.current = false;
    if (stage.current === 'in' || stage.current === 'full') exhale();
  };

  const isHoldKey = (key: string) => key === ' ' || key === 'Enter';

  return (
    <div className="hp-breath">
      <button
        type="button"
        className="hp-hold"
        data-phase={phase}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          press();
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onBlur={release}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (!isHoldKey(e.key)) return;
          e.preventDefault();
          press();
        }}
        onKeyUp={(e) => {
          if (!isHoldKey(e.key)) return;
          e.preventDefault();
          release();
        }}
        onClick={(e) => {
          // Screen readers send a bare click with no press: breathe one full cycle for them.
          if (e.detail === 0 && stage.current === 'idle') inhale();
        }}
      >
        <span className="hp-hold-fill" aria-hidden />
        <span aria-live="polite">{WORDS[phase]}</span>
        <Dots value={count} of={3} label={`${Math.min(count, 3)} of 3 breaths`} />
      </button>
      <p className="hp-note" aria-live="polite">
        {AFTER[Math.min(count, 3)] || 'Keep holding to follow all three.'}
      </p>
    </div>
  );
}
