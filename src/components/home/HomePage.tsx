import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorBoundary } from 'react-error-boundary';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from '@studio-freight/lenis';
import Navbar from '../Navbar';
import Arrival from './Arrival';
import BreathHold from './BreathHold';
import MoodDial from './MoodDial';
import { field } from './field';
import { chooseMotion, prefersReducedMotion } from '../../utils/motion';
import './home.css';

gsap.registerPlugin(ScrollTrigger, SplitText);

const MindField = lazy(() => import('./MindField'));

/** The opening plays once per page load, not on every return to the home page. */
let arrived = false;

const PRESSURE = [
  {
    scene: 'hippocampus',
    side: 'left',
    part: 'Hippocampus',
    title: ['Memory', 'slips.'],
    text: 'This is where new memories take hold. Under long stress it works less well, which is why you can read the same line four times and still not have it.',
  },
  {
    scene: 'amygdala',
    side: 'right',
    part: 'Amygdala',
    title: ['The alarm', 'sticks.'],
    text: 'It watches for danger. Keep it on duty for long enough and it starts to find danger in an unread message.',
  },
  {
    scene: 'synapse',
    side: 'left',
    part: 'Synapse',
    title: ['Signals', 'drift.'],
    text: 'Serotonin and dopamine cross gaps far thinner than a hair. Chronic stress changes how much is sent, and how well it lands.',
  },
];

const TOOLS = [
  { scene: 'assessment', to: '/assessment', name: 'Assessment', text: 'Ten short questions on worry, mood, stress, sleep and the people around you. A starting point, not a diagnosis.' },
  { scene: 'mood', to: '/mood-tracker', name: 'Mood', text: 'A minute a day. Give it two weeks and you’ll see the shape of it.' },
  { scene: 'meditation', to: '/meditation', name: 'Meditation', text: 'Breathing, body scans, sleep. Press play and put the phone down.' },
  { scene: 'training', to: '/brain-training', name: 'Brain training', text: 'Fifteen small games for memory, focus and speed.' },
  { scene: 'community', to: '/community', name: 'Community', text: 'Say it out loud, with your name or without it.' },
];

/** One scroll timeline per chapter: words arrive, hold, and leave with the morph. */
function choreograph(root: HTMLElement) {
  gsap.utils.toArray<HTMLElement>('.hp-chapter', root).forEach((chapter) => {
    const copy = chapter.querySelector('.hp-copy');
    if (!copy) return;
    gsap.from(copy.children, {
      y: 70,
      autoAlpha: 0,
      stagger: 0.12,
      ease: 'power2.out',
      // Centred words would cross the field on their way up, so they wait until they are in place.
      scrollTrigger: {
        trigger: chapter,
        start: chapter.querySelector('[data-side="centre"], [data-side="top"]') ? 'top 14%' : 'top 58%',
        end: chapter.querySelector('[data-side="centre"], [data-side="top"]') ? 'top -8%' : 'top 4%',
        scrub: 0.5,
      },
    });
    if (chapter.dataset.stay === undefined) {
      gsap.fromTo(
        copy,
        { y: 0, autoAlpha: 1 },
        {
          y: -90,
          autoAlpha: 0,
          ease: 'power2.in',
          immediateRender: false,
          scrollTrigger: { trigger: chapter, start: 'bottom bottom', end: 'bottom 50%', scrub: 0.6 },
        },
      );
    }
    // Type gains weight as the pressure builds, and loses it as it lifts.
    const title = chapter.querySelector<HTMLElement>('[data-weight]');
    if (title) {
      const [from, to] = title.dataset.weight!.split(',').map(Number);
      gsap.fromTo(
        title,
        { '--w': from },
        { '--w': to, ease: 'none', scrollTrigger: { trigger: chapter, start: 'top top', end: 'bottom bottom', scrub: 0.6 } },
      );
    }
  });

  const carry = root.querySelector('.hp-carry-line');
  if (carry) {
    const split = new SplitText(carry, { type: 'words', wordsClass: 'hp-word' });
    gsap.fromTo(
      split.words,
      { opacity: 0.12 },
      {
        opacity: 1,
        stagger: 0.1,
        ease: 'none',
        scrollTrigger: { trigger: '.hp-carry', start: 'top 45%', end: 'bottom 125%', scrub: 0.4 },
      },
    );
  }

  gsap.to('.hp-hero .hp-wordmark', {
    yPercent: -40,
    ease: 'none',
    scrollTrigger: { trigger: '.hp-hero', start: 'top top', end: 'bottom top', scrub: true },
  });
  // Cleared before the brain drifts across it.
  gsap.fromTo(
    '.hp-hero-foot',
    { autoAlpha: 1, y: 0 },
    { autoAlpha: 0, y: -30, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.hp-hero', start: 'top top', end: '22% top', scrub: 0.3 } },
  );
}

function Home({ calm, onMotion }: { calm: boolean; onMotion: () => void }) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [arriving, setArriving] = useState(!calm && !arrived);

  useEffect(() => {
    if (!root) return;
    const move = (e: PointerEvent) => {
      field.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      field.pointer.y = 1 - (e.clientY / window.innerHeight) * 2;
      field.pointer.active = true;
    };
    const press = (e: PointerEvent) => {
      move(e);
      field.pressed = !(e.target as Element).closest('a, button, input');
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', press, { passive: true });
    const drop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', press);
    };
    if (calm) return drop;

    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    const tick = (time: number) => lenis.raf(time * 1000);
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    window.lenis = lenis;

    // Splitting before the web font lands would measure the wrong words.
    let live = true;
    let ctx: gsap.Context | undefined;
    document.fonts.ready.then(() => {
      if (live) ctx = gsap.context(() => choreograph(root), root);
    });
    return () => {
      live = false;
      drop();
      ctx?.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
      delete window.lenis;
    };
  }, [root, calm]);

  // The page stays put until the opening has played.
  useEffect(() => {
    if (arriving) window.lenis?.stop();
    else window.lenis?.start();
  }, [root, arriving]);

  const toCarry = () => {
    const top = root!.querySelector<HTMLElement>('.hp-carry')!.offsetTop + window.innerHeight * 0.4;
    if (window.lenis) window.lenis.scrollTo(top, { duration: 2.4 });
    else window.scrollTo(0, top);
  };

  return (
    <div ref={setRoot} className="hp" data-calm={calm || undefined} data-arriving={arriving || undefined}>
      <Navbar />
      {arriving && (
        <Arrival
          onDone={() => {
            arrived = true;
            setArriving(false);
          }}
        />
      )}
      <div className="hp-field" aria-hidden>
        {root && (
          <ErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <MindField root={root} />
            </Suspense>
          </ErrorBoundary>
        )}
      </div>

      <main>
        <section className="hp-hero" data-scene="brain">
          <h1 className="hp-wordmark" aria-label="Hael.r">
            <span aria-hidden>
              {['H', 'a', 'e', 'l'].map((c) => (
                <span key={c} data-letter>
                  {c}
                </span>
              ))}
              <i data-stop="first" />
              <span data-letter>r</span>
            </span>
          </h1>
          <div className="hp-hero-foot">
            <p className="hp-lede" data-rise>
              A mind can change its mind.
            </p>
            <button type="button" className="hp-cue" data-rise onClick={toCarry}>
              Scroll
              <span aria-hidden />
            </button>
            <p className="hp-small hp-hint" data-rise>
              {calm ? (
                <>
                  Your system asks for less motion, so this page is keeping still.{' '}
                  <button type="button" className="hp-link" onClick={onMotion}>
                    Turn motion on
                  </button>
                </>
              ) : (
                'Go on, disturb it. It puts itself back together.'
              )}
            </p>
          </div>
        </section>

        <section className="hp-chapter hp-carry" data-scene="carry">
          <div className="hp-stage" data-side="left">
            <div className="hp-copy hp-carry-copy">
              <h2 className="hp-carry-line">
                You carry about 1.3 kilos of weather around with you all day. Nobody ever showed you how to read it.
              </h2>
            </div>
          </div>
        </section>

        {PRESSURE.map((p) => (
          <section key={p.scene} className="hp-chapter" data-scene={p.scene}>
            <div className="hp-stage" data-side={p.side}>
              <div className="hp-copy">
                <p className="hp-part">{p.part}</p>
                <h2 className="hp-title" data-weight="200,560">
                  {p.title.map((line) => (
                    <span key={line}>{line} </span>
                  ))}
                </h2>
                <p className="hp-body">{p.text}</p>
              </div>
            </div>
          </section>
        ))}

        <section className="hp-chapter" data-scene="breath">
          <div className="hp-stage" data-side="centre">
            <div className="hp-copy">
              <h2 className="hp-title" data-weight="560,200">
                <span>It goes both ways.</span>
              </h2>
              <p className="hp-body">The wiring that learned to brace can learn to settle. Start with three long breaths.</p>
              <BreathHold />
            </div>
          </div>
        </section>

        <section className="hp-chapter" data-scene="weather">
          <div className="hp-stage" data-side="top">
            <div className="hp-copy">
              <h2 className="hp-title hp-title-mid">
                <span>What’s it like in there?</span>
              </h2>
              <MoodDial />
            </div>
          </div>
        </section>

        <section className="hp-tools">
          {TOOLS.map((t) => (
            <div key={t.scene} className="hp-tool-stop" data-scene={t.scene} />
          ))}
          <div className="hp-tools-pin">
            <div className="hp-tools-copy">
              <h2 className="hp-part">Five ways in</h2>
              <ul>
                {TOOLS.map((t) => (
                  <li key={t.scene} data-tool={t.scene}>
                    <Link to={t.to}>
                      <span className="hp-tool-name">{t.name}</span>
                      <span className="hp-tool-text">
                        <span>{t.text}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="hp-rest" data-scene="rest">
          <div className="hp-rest-copy">
            <h2 className="hp-lede">That’s enough for today. Come back tomorrow.</h2>
            <div className="hp-actions">
              <Link to="/assessment" className="hp-button">
                Take the ten questions
              </Link>
              <Link to="/mood-tracker" className="hp-link">
                Just log a mood
              </Link>
            </div>
          </div>
          <p className="hp-wordmark" aria-hidden>
            <span>
              Hael<i data-stop="last" />r
            </span>
          </p>
          <footer className="hp-foot">
            <p>
              If you’re in danger, or thinking about ending your life, please talk to a person now. In India, call
              Tele-MANAS on <a href="tel:14416">14416</a>, free at any hour. Anywhere else,{' '}
              <a href="https://findahelpline.com" target="_blank" rel="noreferrer">
                findahelpline.com
              </a>{' '}
              lists a line near you.
            </p>
            <p>
              Hael.r helps you notice and practise. It isn’t a medical service.{' '}
              <button type="button" onClick={onMotion}>
                Turn motion {calm ? 'on' : 'off'}
              </button>
            </p>
          </footer>
        </section>
      </main>
    </div>
  );
}

export default function HomePage() {
  const [calm, setCalm] = useState(prefersReducedMotion);
  const toggle = () => {
    chooseMotion(calm);
    setCalm(!calm);
  };
  // A new key restarts the scene and the scroll choreography under the new choice.
  return <Home key={String(calm)} calm={calm} onMotion={toggle} />;
}
