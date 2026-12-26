// Runs the logic people rely on, without a browser: npm run check
import assert from 'node:assert/strict';
import process from 'node:process';
import { createServer } from 'vite';

// Some modules load the Firebase config, which stops without settings. Nothing here goes online, so any value will do.
for (const key of ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'STORAGE_BUCKET', 'MESSAGING_SENDER_ID', 'APP_ID']) {
  process.env[`VITE_FIREBASE_${key}`] = 'check';
}

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error' });
const load = (path) => vite.ssrLoadModule(path);
try {
  // ── Assessment
  const { nextQuestion, LENGTH } = await load('/src/components/mental-health/questionLogic.ts');
  const { questionById, SENSITIVE } = await load('/src/components/mental-health/questions.ts');
  const { analyzeResponses } = await load('/src/components/mental-health/analyzer.ts');
  const run = (answer, recent = []) => {
    const answers = {};
    const path = [];
    while (path.length < LENGTH) {
      const { question } = nextQuestion(answers, path, recent);
      assert(!path.includes(question.id), 'a question came up twice');
      path.push(question.id);
      answers[question.id] = answer(question);
    }
    return { answers, path };
  };
  const count = (path, c) => path.filter((id) => questionById(id).category === c).length;
  const worst = (q) => q.options.length - 1;
  for (let i = 0; i < 400; i++) {
    const low = run((q) => (q.category === 'depression' ? worst(q) : 0));
    assert(low.path.includes(SENSITIVE), 'a low mood must always reach the safety question');
    assert(!run(() => 0).path.includes(SENSITIVE), 'someone doing well must not be asked it');
    const sleep = run((q) => (q.category === 'sleep' ? worst(q) : 0));
    assert(count(sleep.path, 'sleep') >= 3, 'follow-ups must follow the answers');
    assert.equal(new Set(sleep.path.map((id) => questionById(id).category)).size, 5);
    const first = run((q) => Math.floor(Math.random() * q.options.length));
    const again = run(() => 0, first.path);
    assert(again.path.filter((id) => first.path.includes(id)).length <= 1, 'a second visit must ask other questions');
  }
  assert.equal(analyzeResponses(run(worst).answers).categories.sleep.score, 100);
  assert.equal(analyzeResponses(run(() => 0).answers).categories.anxiety.severity, 'low');

  // ── Mood dates, old and new
  const { dayOf, daysBetween, pattern, ymd } = await load('/src/components/mental-health/mood/records.ts');
  assert.equal(ymd(dayOf('26/12/2026', ['day', 'month', 'year'])), '2026-12-26');
  assert.equal(ymd(dayOf('12/26/2026', ['month', 'day', 'year'])), '2026-12-26');
  assert.equal(ymd(dayOf('2026-12-26')), '2026-12-26');
  const late = new Date(2026, 11, 26, 0, 30);
  assert.equal(ymd(dayOf(late.toISOString())), '2026-12-26');
  assert.equal(dayOf('yesterday'), null);
  assert.equal(daysBetween(new Date(2026, 11, 25, 23, 59), new Date(2026, 11, 26, 0, 1)), 1);
  const entry = (mood, sleep) => ({ mood, sleep, activities: [], tags: [] });
  assert.match(pattern([entry(8, 8), entry(8, 8), entry(7, 8), entry(3, 5), entry(3, 5), entry(4, 5)]), /clearer/);
  assert.equal(pattern([entry(8, 8), entry(3, 5)]), null);

  // ── Games
  const { sum, near, sequence, fractions } = await load('/src/components/brain-training/rounds/numbers.tsx');
  const { streamOf } = await load('/src/components/brain-training/rounds/focus.tsx');
  const { SCRAMBLES, SYNONYMS, PASSAGES } = await load('/src/components/brain-training/rounds/words.ts');
  const { step } = await load('/src/components/brain-training/round.tsx');
  const { GAMES, todaysThree } = await load('/src/components/brain-training/games.ts');
  for (let level = 1; level <= 10; level++) {
    for (let i = 0; i < 300; i++) {
      const { text, answer } = sum(level);
      const real = Function(`return ${text.replace('×', '*').replace('÷', '/').replace('−', '-')}`)();
      assert.equal(real, answer, text);
      const options = near(answer);
      assert(options.length === 4 && new Set(options).size === 4 && options.includes(answer));
      const s = sequence(level);
      assert(s.shown.length === 5 && Number.isInteger(s.answer) && s.rule);
      const values = fractions(level).map(([a, b]) => a / b);
      assert.equal(new Set(values).size, values.length, 'fractions must differ');
      const stream = streamOf(level);
      assert.equal(stream.letters.filter((c) => /\d/.test(c)).length, 1);
      assert(stream.options.includes(stream.digit) && new Set(stream.options).size === 4);
    }
  }
  const sorted = (w) => [...w].sort().join('');
  for (const [length, list] of Object.entries(SCRAMBLES))
    for (const words of list.map((l) => l.split(' ')))
      for (const w of words) assert(w.length === Number(length) && sorted(w) === sorted(words[0]), w);
  for (const tier of SYNONYMS) assert.equal(new Set(tier.flat()).size, tier.length * 2, 'a word is used twice in one list');
  for (const p of PASSAGES.flat()) for (const [, right, wrong] of p.asks) assert(wrong.length === 3 && !wrong.includes(right));
  assert.deepEqual(step(1, 2, true), { level: 2, run: 0 });
  assert.deepEqual(step(3, -1, false), { level: 2, run: 0 });
  assert.deepEqual(step(2, 2, false), { level: 2, run: -1 });
  for (let d = 1; d < 400; d++) {
    const three = todaysThree(new Date(2026, 0, d));
    assert.equal(new Set(three.map((g) => g.area)).size, 3);
  }
  assert.equal(new Set(GAMES.map((g) => g.id)).size, 15);
  console.log('All checks passed.');
} finally {
  await vite.close();
}
