import { lazy, Suspense, useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ErrorBoundary } from 'react-error-boundary';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from '@studio-freight/lenis';
import Navbar from '../Navbar';
import Arrival from './Arrival';
import BrainTurn from './BrainTurn';
import BreathHold from './BreathHold';
import MoodDial from './MoodDial';
import { field, rippleAt, SCENES, type SceneName } from './field';
import Rosette from '../Rosette';
import './home.css';

gsap.registerPlugin(ScrollTrigger, SplitText);

const MindField = lazy(() => import('./MindField'));

/** The opening plays once per page load, not on every return to the home page. */
let arrived = false;

const CHAPTERS = [
  { scene: 'carry', title: 'The mind' },
  { scene: 'breath', title: 'Breathe' },
  { scene: 'weather', title: 'Mood' },
  { scene: 'assessment', title: 'All tools' },
] as const;

function ChapterGuide({ scene, jump }: { scene: SceneName; jump: (scene: SceneName) => void }) {
  const position = SCENES.indexOf(scene);
  const index = CHAPTERS.filter(ch => SCENES.indexOf(ch.scene) <= position).length - 1;
  if (index < 0 || scene === 'rest') return null;
  const previous = CHAPTERS[index - 1];
  const next = CHAPTERS[index + 1];
  return (
    <nav className="hp-guide" aria-label="Chapters">
      <button aria-label={previous?.title ?? 'Back to top'} onClick={() => jump(previous?.scene ?? 'brain')}>
        <ArrowUp size={17} strokeWidth={1.5} />
      </button>
      <span><small>0{index + 1}</small>{CHAPTERS[index].title}</span>
      <button aria-label={next?.title ?? 'Go to the footer'} onClick={() => jump(next?.scene ?? 'rest')}>
        <ArrowDown size={17} strokeWidth={1.5} />
      </button>
    </nav>
  );
}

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
  { scene: 'mood', to: '/mood-tracker', name: 'Mood', text: 'Name how today feels and look back at the past few weeks.' },
  { scene: 'meditation', to: '/meditation', name: 'Meditation', text: 'Breathing, body scans, sleep. Press play and put the phone down.' },
  { scene: 'training', to: '/brain-training', name: 'Brain training', text: 'Fifteen small games for memory, focus and speed.' },
  { scene: 'community', to: '/community', name: 'Community', text: 'Read what others are sharing or write a post of your own.' },
];

/** One scroll timeline per chapter: words arrive, hold, and leave with the morph. */
function choreograph(root: HTMLElement) {
  // On portrait screens the figure sits above the text. Cancel the upward
  // scroll during the fade so the last lines never sweep through the dots.
  const stacked = () => window.innerWidth <= window.innerHeight * 0.95;
  const fadeOut = (copy: Element, section: Element) => {
    gsap.fromTo(
      copy,
      { y: 0, autoAlpha: 1 },
      {
        y: () => stacked() ? window.innerHeight * 0.32 : -65,
        autoAlpha: 0,
        ease: 'none',
        immediateRender: false,
        scrollTrigger: { trigger: section, start: 'bottom bottom', end: 'bottom 68%', scrub: true, invalidateOnRefresh: true },
      },
    );
  };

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
    if (chapter.dataset.stay === undefined) fadeOut(copy, chapter);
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

  const tools = root.querySelector('.hp-tools');
  const list = tools?.querySelector('.hp-tools-copy');
  if (tools && list) fadeOut(list, tools);
  // Let the last stream pass through before the closing links come into view.
  gsap.fromTo(
    '.hp-rest-copy',
    { opacity: 0, pointerEvents: 'none' },
    {
      opacity: 1,
      pointerEvents: 'auto',
      ease: 'none',
      scrollTrigger: { trigger: '.hp-rest', start: 'top 39%', end: 'top 14%', scrub: 0.5 },
    },
  );

  gsap.to('.hp-intro', {
    y: () => stacked() ? window.innerHeight * 0.36 : 0,
    yPercent: () => stacked() ? 0 : -35,
    autoAlpha: 0,
    ease: 'none',
    scrollTrigger: { trigger: '.hp-hero', start: 'top top', end: '+=36%', scrub: true, invalidateOnRefresh: true },
  });
  // Cleared before the brain drifts across it.
  gsap.fromTo(
    '.hp-hero-foot, .hp-turn',
    { autoAlpha: 1, y: 0 },
    {
      autoAlpha: 0,
      y: () => stacked() ? window.innerHeight * 0.22 : -30,
      ease: 'none',
      immediateRender: false,
      scrollTrigger: { trigger: '.hp-hero', start: 'top top', end: '+=22%', scrub: true, invalidateOnRefresh: true },
    },
  );
}

export default function HomePage({ calm, onMotion }: { calm: boolean; onMotion: () => void }) {
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const [scene, setScene] = useState<SceneName>();
  const [arriving, setArriving] = useState(!calm && !arrived);

  useEffect(() => {
    if (!root || calm) return;
    const move = (e: PointerEvent) => {
      if (!e.isPrimary) return;
      field.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      field.pointer.y = 1 - (e.clientY / window.innerHeight) * 2;
      field.pointer.active = true;
    };
    const press = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      move(e);
      if (e.pointerType !== 'mouse') field.pointer.reset = true;
      if (!(e.target as Element).closest('a, button, input, dialog, [role="slider"]')) rippleAt(e.clientX, e.clientY);
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerdown', press, { passive: true });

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
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', press);
      field.pulse = null;
      field.pointer.active = false;
      ctx?.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
      delete window.lenis;
    };
  }, [root, calm]);

  // The page stays put until the opening has played.
  useEffect(() => {
    if (arriving) window.lenis?.stop();
    else {
      arrived = true;
      window.lenis?.start();
    }
  }, [root, arriving]);

  const explore = (scene: SceneName) => {
    const section = root?.querySelector<HTMLElement>('[data-scene="' + scene + '"]');
    if (!section) return;
    const top = section.getBoundingClientRect().top + window.scrollY;
    const offset = scene === 'brain' ? 0 : Math.max(0, section.offsetHeight - window.innerHeight) * 0.45;
    const target = scene === 'assessment' ? root?.querySelector<HTMLElement>('.hp-tools-copy') : section;
    target?.focus({ preventScroll: true });
    if (window.lenis) window.lenis.scrollTo(top + offset, { duration: 1.6 });
    else window.scrollTo(0, top + offset);
  };

  return (
    <div ref={setRoot} className="hp" data-now={scene} data-calm={calm || undefined} data-arriving={arriving || undefined}>
      <Navbar onMotion={onMotion} />
      {scene && <ChapterGuide scene={scene} jump={explore} />}
      {arriving && <Arrival onDone={() => setArriving(false)} />}
      <div className="hp-field" aria-hidden>
        {root && (
          <ErrorBoundary fallback={null}>
            <Suspense fallback={null}>
              <MindField root={root} onScene={setScene} calm={calm} />
            </Suspense>
          </ErrorBoundary>
        )}
      </div>

      <main>
        <section tabIndex={-1} className="hp-hero" data-scene="brain">
          <div className="hp-intro">
            <h1 className="hp-question">
              <span><span data-letter>How are you,</span></span>{' '}
              <span><span data-letter>really?</span></span>
            </h1>
            <p data-rise>A free mental health check-in.<br />About two minutes. No account needed.</p>
            <div className="hp-actions" data-rise>
              <Link to="/assessment" state={{ checkIn: 'brain' }} className="hp-button">
                Start a check-in <ArrowRight size={20} strokeWidth={1.55} aria-hidden />
              </Link>
              <Link to="/mood-tracker" className="hp-link">Log a mood</Link>
            </div>
          </div>
          {!scene && !arriving && (
            <div className="hp-still" aria-hidden><Rosette petals={8} /></div>
          )}
          <BrainTurn calm={calm} />
          <div className="hp-hero-foot">
            <button type="button" data-rise onClick={() => explore('carry')}>
              <ArrowDown size={18} strokeWidth={1.5} aria-hidden /> Scroll to explore
            </button>
            <div data-rise>
              {CHAPTERS.map((ch, i) => (
                <button key={ch.scene} type="button" onClick={() => explore(ch.scene)}>
                  <small>0{i + 1}</small>{ch.title}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section tabIndex={-1} className="hp-chapter hp-carry" data-scene="carry">
          <div className="hp-stage" data-side="left">
            <div className="hp-copy hp-carry-copy">
              <h2 className="hp-carry-line">
                You carry about 1.3 kilos of weather around with you all day. Nobody ever showed you how to read it.
              </h2>
            </div>
          </div>
        </section>

        {PRESSURE.map((p) => (
          <section key={p.scene} tabIndex={-1} className="hp-chapter" data-scene={p.scene}>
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

        <section tabIndex={-1} className="hp-chapter" data-scene="breath">
          <div className="hp-stage" data-side="centre">
            <div className="hp-copy">
              <h2 className="hp-title" data-weight="560,200">
                <span>Three slow breaths.</span>
              </h2>
              <p className="hp-body">Hold to breathe in. Let go to breathe out.</p>
              <BreathHold />
            </div>
          </div>
        </section>

        <section tabIndex={-1} className="hp-chapter" data-scene="weather">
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
            <div className="hp-tools-copy" tabIndex={-1}>
              <h2 className="hp-part">Five ways in</h2>
              <ul>
                {TOOLS.map((t) => (
                  <li key={t.scene} data-tool={t.scene}>
                    <Link to={t.to}>
                      <span className="hp-tool-name">{t.name}<ArrowUpRight strokeWidth={1.2} aria-hidden /></span>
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

        <section tabIndex={-1} className="hp-rest" data-scene="rest">
          <div className="hp-rest-copy">
            <h2 className="hp-lede">What would help right now?</h2>
            <div className="hp-actions">
              <Link to="/assessment" state={{ checkIn: 'start' }} className="hp-button">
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
