import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { field } from './field';

/** What an adult brain weighs, in grams. The loading count climbs to it. */
const GRAMS = 1300;
/** The count never runs faster than this, however quick the connection. */
const COUNT_SECONDS = 1.8;
/** After this long the page opens without waiting for the scene. */
const GIVE_UP_SECONDS = 12;

/**
 * The opening. A full stop gains the weight of a brain while the scene loads, bursts into one, and the
 * night it sits in gives way to paper. Any scroll, key or press hurries it along.
 */
export default function Arrival({ onDone }: { onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useLayoutEffect(() => {
    const loader = ref.current!;
    const $ = gsap.utils.selector(loader.closest('.hp'));
    const number = loader.querySelector('.hp-load-count b')!;
    const stop = loader.querySelector<HTMLElement>('[data-stop]')!;
    Object.assign(field, { arrive: 0, dawn: 0, spin: 1 });

    let opening!: gsap.core.Timeline;
    const ctx = gsap.context(() => {
      gsap.set($('.hp-hero [data-letter]'), { yPercent: 115 });
      gsap.set($('.hp-hero [data-stop]'), { scale: 0 });
      gsap.set($('.hp-hero [data-rise]'), { autoAlpha: 0, y: 24 });
      gsap.set($('.hp-load-line:last-child'), { autoAlpha: 0, y: 16 });
      gsap.from($('.hp-load-line:first-child, .hp-load-count'), { autoAlpha: 0, y: 16, duration: 0.8, stagger: 0.1, ease: 'power2.out' });
      opening = gsap
        .timeline({ paused: true, onComplete: () => done.current() })
        .set(loader, { backgroundColor: 'transparent' }, 0)
        .set(stop, { opacity: 0 }, 0) // the scene draws it from here on
        .to($('.hp-load-line:first-child'), { autoAlpha: 0, y: -16, duration: 0.4, ease: 'power2.in' }, 0)
        .to($('.hp-load-line:last-child'), { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power2.out' }, 0.35)
        .to($('.hp-load-line:last-child, .hp-load-count'), { autoAlpha: 0, y: -16, duration: 0.5, ease: 'power2.in' }, 1.7)
        .to(stop, { scale: 0.55, duration: 0.5, ease: 'power2.inOut' }, 1.6)
        .to(field, { arrive: 1, duration: 2.6, ease: 'power2.inOut' }, 1.8)
        .to(field, { spin: 0, duration: 4, ease: 'power3.out' }, 1.8)
        .to(field, { dawn: 1, duration: 1.4, ease: 'power2.inOut' }, 3.7)
        .to($('.hp-hero [data-letter]'), { yPercent: 0, duration: 1.1, stagger: 0.07, ease: 'power4.out' }, 4.2)
        .to($('.hp-hero [data-stop]'), { scale: 1, duration: 0.7, ease: 'back.out(2.5)' }, 4.8)
        .to($('.hp-hero [data-rise]'), { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1, ease: 'power3.out' }, 4.7);
    });

    const began = performance.now();
    let shown = 0;
    let hurry = false;
    const count = (_: number, delta: number) => {
      const waited = (performance.now() - began) / 1000;
      const given = field.failed || waited > GIVE_UP_SECONDS;
      const goal = given ? 1 : Math.min(field.load, hurry ? 1 : waited / COUNT_SECONDS);
      shown += (goal - shown) * (1 - Math.exp(-delta / 130));
      if (goal === 1 && shown > 0.996) shown = 1;
      number.textContent = Math.round(shown * GRAMS).toLocaleString('en');
      stop.style.setProperty('--load', String(shown));
      if (shown < 1 || !(field.ready || given)) return;
      gsap.ticker.remove(count);
      if (given || window.scrollY > window.innerHeight * 0.5) opening.progress(1);
      else opening.timeScale(hurry ? 2.5 : 1).play();
    };
    gsap.ticker.add(count);

    const skip = () => {
      hurry = true;
      opening.timeScale(2.5);
    };
    const inputs = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;
    inputs.forEach((e) => window.addEventListener(e, skip, { passive: true }));
    // The page was painted night before any script ran (see index.html); the loader covers it now.
    document.documentElement.style.background = '';

    return () => {
      inputs.forEach((e) => window.removeEventListener(e, skip));
      gsap.ticker.remove(count);
      ctx.revert();
      Object.assign(field, { arrive: 1, dawn: 1, spin: 0 });
    };
  }, []);

  return (
    <div ref={ref} className="hp-load">
      <p className="sr-only" role="status">
        Loading Hael.r
      </p>
      <i data-stop="load" aria-hidden />
      <div className="hp-load-foot" aria-hidden>
        <div className="hp-load-lines">
          <p className="hp-load-line">An adult brain weighs about 1,300 grams.</p>
          <p className="hp-load-line">Yours has been carrying more than that.</p>
        </div>
        <p className="hp-load-count">
          <b>0</b> g
        </p>
      </div>
    </div>
  );
}
