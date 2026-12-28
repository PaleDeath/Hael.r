import { useEffect, useState, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';

export interface MarkOptions {
  /** Milliseconds it took, for games about speed */
  ms?: number;
  /** Shown while the answer is on screen */
  say?: string;
  /** Overrides the usual ten points a level */
  points?: number;
}

/** What each game gets. A new round means a new copy of the component. */
export interface RoundProps {
  level: number;
  /** Answer given: score it, show it, move on. */
  mark: (right: boolean, options?: MarkOptions) => void;
  /** Move on without scoring. */
  skip: () => void;
  /** Kept between the rounds of one play. */
  store: Record<string, unknown>;
}

const HIGHEST = 10;
/** Three right in a row goes up a level, two wrong in a row goes down. */
export function step(level: number, run: number, right: boolean): { level: number; run: number } {
  const next = right ? Math.max(run, 0) + 1 : Math.min(run, 0) - 1;
  if (next === 3) return { level: Math.min(level + 1, HIGHEST), run: 0 };
  if (next === -2) return { level: Math.max(level - 1, 1), run: 0 };
  return { level, run: next };
}

export const int = (from: number, to: number) => from + Math.floor(Math.random() * (to - from + 1));
export const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];
export function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(0, i);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Takes from a pool without repeats, starting over once it is empty. */
export function draw<T>(store: Record<string, unknown>, key: string, pool: readonly T[]): T {
  const left = store[key] as T[] | undefined;
  const bag = left?.length ? left : shuffle(pool);
  const next = bag[0];
  store[key] = bag.slice(1);
  return next;
}

/** Keys that answer, for as long as the component is on screen. */
export function useKeys(onKey: (key: string, event: KeyboardEvent) => void) {
  useEffect(() => {
    const listen = (e: KeyboardEvent) => {
      if (!e.defaultPrevented && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) onKey(e.key, e);
    };
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  });
}

interface ChoicesProps<T> {
  options: readonly T[];
  answer: T;
  onPick: (right: boolean) => void;
  show?: (option: T) => ReactNode;
  label?: (option: T) => string;
  /** Keys besides 1, 2, 3, 4 */
  keys?: string[];
  /** Hide which key does what, where the buttons are the picture */
  bare?: boolean;
}

/** Big buttons, one right answer, number keys. Shows both the choice and the truth afterwards. */
export function Choices<T extends string | number>({ options, answer, onPick, show, label, keys, bare }: ChoicesProps<T>) {
  const [picked, setPicked] = useState<T | null>(null);
  const choose = (option: T) => {
    if (picked !== null) return;
    setPicked(option);
    onPick(option === answer);
  };
  useKeys((key) => {
    const at = keys?.includes(key) ? keys.indexOf(key) : Number(key) - 1;
    if (options[at] !== undefined) choose(options[at]);
  });
  return (
    <div className="bt-choices" data-count={options.length}>
      {options.map((o, i) => (
        <button
          key={o}
          type="button"
          onClick={() => choose(o)}
          aria-disabled={picked !== null}
          aria-label={(label?.(o) ?? String(o)) + (picked === null ? '' : o === answer ? ', correct answer' : o === picked ? ', incorrect' : '')}
          data-state={picked === null ? undefined : o === answer ? 'right' : o === picked ? 'wrong' : 'rest'}
        >
          {!bare && <kbd aria-hidden>{keys?.[i] === 'ArrowLeft' ? '←' : keys?.[i] === 'ArrowRight' ? '→' : i + 1}</kbd>}
          <span>{show ? show(o) : o}</span>
          {picked !== null && o === answer && <Check className="bt-answer" size={20} aria-hidden />}
          {picked === o && o !== answer && <X className="bt-answer" size={19} aria-hidden />}
        </button>
      ))}
    </div>
  );
}
