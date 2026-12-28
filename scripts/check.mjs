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
  const { dayOf, daysBetween, pattern, ymd, loadMoods, saveMood, NO_EXTRAS } = await load('/src/components/mental-health/mood/records.ts');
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

  // Editing today must change the score while keeping the same entry and its optional details.
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const memory = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v) },
  });
  try {
    const initial = await saveMood(5, { ...NO_EXTRAS, sleep: 7.5, notes: 'Walk', tags: ['calm'] }, undefined, false);
    assert(initial);
    await saveMood(9, initial, initial, false);
    assert.deepEqual(await loadMoods(false), [{ ...initial, mood: 9 }]);

    // The quiet timer and guided sessions share the original meditation history.
    const { quietTimer, SITTINGS } = await load('/src/components/mental-health/meditation/sittings.ts');
    const { loadSat, saveSat, perDay, COUNTS_FROM } = await load('/src/components/mental-health/meditation/records.ts');
    const quiet = quietTimer(1, false);
    const guided = quietTimer(3, true);
    const sessions = [...SITTINGS, quiet, guided];
    assert.equal(new Set(sessions.map((s) => s.id)).size, sessions.length);
    assert.equal(quiet.minutes * 60, COUNTS_FROM);
    assert.equal(quiet.figure, 'hourglass');
    assert.equal(guided.timer, 'breath');
    const saved = await saveSat(quiet, COUNTS_FROM, true, false);
    assert.equal(saved.minutes, 1);
    assert.deepEqual(await loadSat(false), [saved]);
    await saveSat(guided, 90, false, false);
    assert.deepEqual(JSON.parse(memory.get('meditationSessions')).map((s) => [s.type, s.duration, s.completed]),
      [['custom', 1, true], ['breathing', 1.5, false]]);
    assert.deepEqual(perDay([
      { date: late, minutes: 1 },
      { date: late, minutes: 1.5 },
      { date: new Date(2026, 11, 25, 23, 59), minutes: 3 },
      { date: new Date(2026, 11, 23), minutes: 10 },
    ], 3, late), [0, 3, 2.5]);

    // Only the local day's three picks count. A replay raises the best without ticking off another game.
    const { dailySet, loadProgress } = await load('/src/components/brain-training/records.ts');
    const { appendLocalBrainSession, readLocalBrainSessions } = await load('/src/services/brain-training-local.storage.ts');
    const [first, second, third] = dailySet([], late).games;
    const play = (game, score, date) => appendLocalBrainSession({
      userId: 'local_user', gameType: game.id, timestamp: date, score, accuracy: 100, duration: 12, level: 1,
    });
    play(first, 5, late);
    play(first, 20, late);
    play(second, 10, new Date(2026, 11, 25, 23, 59));
    const today = dailySet(readLocalBrainSessions(), late);
    assert.equal(today.done, 1);
    assert.deepEqual(today.remaining, [second, third]);
    play(third, 0, late);
    play(second, 15, late);
    assert.equal(dailySet(readLocalBrainSessions(), late).done, 3);
    const progress = await loadProgress(false);
    assert.equal(progress.totalGamesPlayed, 5);
    assert.equal(progress.bestScoresByType[first.id], 20);
    assert(progress.achievements.includes('first_score'));

    // The dashboard sums local calendar dates, never raw UTC date prefixes.
    const { activity, readActivity, active } = await load('/src/components/dashboard/activity.ts');
    const sessionsBefore = new Map(memory);
    const device = await readActivity();
    assert.equal(device.missing, '');
    assert.deepEqual(memory, sessionsBefore, 'viewing activity must leave local history untouched');
    const month = activity({
      moods: [{ date: ymd(late), mood: 7 }],
      checks: [{ date: late.toISOString() }, { date: '2026-12-26' }, { date: '2026-12-27' }],
      games: readLocalBrainSessions(),
      sessions: [{ date: late, minutes: 1.5 }, { date: late, minutes: 10 }],
    }, late);
    assert.equal(month.length, 28);
    assert.equal(ymd(month[0].date), '2026-11-29');
    assert(!active(month[0]));
    assert.equal(month.at(-2).games, 1);
    assert.deepEqual(month.at(-1), { date: new Date(2026, 11, 26), mood: 7, minutes: 11.5, checks: 2, games: 4 });

    const { readHistory, removeCheckIn } = await load('/src/components/mental-health/records.ts');
    const result = analyzeResponses(run(() => 0).answers);
    memory.set('savedAssessments', JSON.stringify([
      { date: late.toISOString(), result }, { id: 'newer', date: new Date(+late + 60000), result }, { date: 'invalid', result },
    ]));
    const { entries } = await readHistory(false);
    assert.deepEqual(entries.map(e => e.id), ['newer', late.toISOString()]);
    assert(await removeCheckIn(entries[0]));
    assert.equal((await readHistory(false)).entries.length, 1);
  } finally {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
    else delete globalThis.localStorage;
  }

  // ── Community, without connecting to Firestore
  const { topicsFrom, appendPage, conversations } = await load('/src/components/community/conversation.ts');
  assert.deepEqual(topicsFrom(' #Reading ,  ,reading, #Morning walks, # '), ['reading', 'morning walks']);
  const firstPost = { id: 'first', upvoteCount: 3 };
  assert.deepEqual(appendPage([firstPost], [
    { id: 'first', upvoteCount: 1 }, { id: 'hidden', deleted: true },
    { id: 'removed', moderationStatus: 'removed' }, { id: 'legacy' }, { id: 'legacy' },
  ]), [firstPost, { id: 'legacy' }]);
  const head = { id: 'head' }, reply = { id: 'answer', parentCommentId: 'head' };
  const orphan = { id: 'orphan', parentCommentId: 'gone' };
  assert.deepEqual(conversations([reply, head, orphan]), [
    { head, replies: [reply] }, { head: orphan, replies: [] },
  ]);
  // ── Account forms. No credentials leave this in-memory form.
  const { validate, authMessage, MIN_PASSWORD, resetErrors } = await load('/src/components/auth/authForm.ts');
  const form = new FormData();
  form.set('firstName', '  ');
  form.set('lastName', '  Lee  ');
  form.set('email', '  reader@example.test ');
  form.set('password', 'x'.repeat(MIN_PASSWORD - 1));
  const login = validate(form, false, false);
  assert.deepEqual(login.errors, {}); // An existing password may be shorter.
  assert.equal(login.fields.email, 'reader@example.test');
  assert.deepEqual(Object.keys(validate(form, true, false).errors), ['firstName', 'password']);
  form.set('firstName', 'Robin');
  form.set('password', ' ' + 'x'.repeat(MIN_PASSWORD - 2) + ' ');
  const signup = validate(form, true, false);
  assert.deepEqual(signup.errors, {});
  assert.equal(signup.fields.lastName, 'Lee');
  assert.equal(signup.fields.password, form.get('password'));
  assert(validate(form, true, true).errors.email);
  assert.equal(authMessage({ code: 'auth/popup-closed-by-user' }), '');
  assert.equal(authMessage({ code: 'auth/wrong-password' }), authMessage({ code: 'auth/user-not-found' }));

  const { readEmailAction, lostLink, recoveryMessage } = await load('/src/components/auth/recovery.ts');
  const chosen = signup.fields.password;
  assert(resetErrors('', '').password);
  assert(resetErrors(chosen.trim(), chosen.trim()).password);
  assert(resetErrors(chosen, '').confirmPassword);
  assert(resetErrors(chosen, chosen.trim()).confirmPassword);
  assert.deepEqual(resetErrors(chosen, chosen), {});
  assert.equal(readEmailAction(''), null);
  assert.equal(readEmailAction('?mode=resetPassword&oobCode='), null);
  assert.equal(readEmailAction('?mode=resetPassword&oobCode=a&oobCode=b'), null);
  assert.equal(readEmailAction('?mode=unknown&oobCode=test'), null);
  assert.equal(readEmailAction('?mode=verifyEmail&oobCode=test').kind, 'other');
  assert.deepEqual(readEmailAction('?mode=resetPassword&oobCode=test&continueUrl=ignored'), { kind: 'reset', code: 'test' });
  assert(lostLink({ code: 'auth/expired-action-code' }));
  assert(lostLink({ code: 'auth/invalid-action-code' }));
  assert(!lostLink({ code: 'auth/network-request-failed' }));
  assert.equal(recoveryMessage({ message: 'private' }), recoveryMessage(null));

  // ── Particle drawings
  const { figurePoints, COUNT } = await load('/src/components/field/figures.ts');
  for (const figure of ['voices', 'dialogue', 'plane', 'lens', 'key', 'doorway', 'sealedMail', 'openMail', 'openLock', 'closedLock',
    'portrait', 'canopy', 'orrery', 'compass']) {
    const points = await figurePoints(figure);
    assert.equal(points.length, COUNT * 4);
    assert(points.every(Number.isFinite), `invalid point in ${figure}`);
  }
  const { treeAt } = await load('/src/components/field/canopy.ts');
  const { orbitAt } = await load('/src/components/field/orrery.ts');
  const tree = await figurePoints('canopy'), orbits = await figurePoints('orrery');
  assert.notDeepEqual(treeAt(tree, 1), treeAt(tree, 12));
  for (let i = 1; i <= 7; i++) assert(orbitAt(orbits, i).every(Number.isFinite));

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
