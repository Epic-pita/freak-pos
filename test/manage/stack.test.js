'use strict';
// One task that was given to several workers is one stacked card (28/12/2026): what the logic file writes.  Invented names only.  node --test test/manage/stack.test.js
const test = require('node:test'), assert = require('node:assert/strict'), L = require('../../manage-logic.js'), F = require('./stack.fixture.js');
const { T, task, screen, stacks, count, given } = F;

test('14 workers with one task, one done, one late: one stack of 12, the late one apart, the totals count tasks', () => {
  const all = F.fourteen(), h = screen(all), g = stacks(h);
  assert.equal(g.length, 1);
  assert.match(g[0], /^<details class="t stack"[^>]*data-row="[^"]+"><summary/);        // closed
  assert.equal(count(g[0], 'data-task='), 12);
  assert.match(g[0], /לסדר את המדפים/); assert.match(g[0], /עד 30\/12/); assert.match(g[0], /פתוחה אצל 12 עובדים/);
  assert.equal(count(g[0], '>לסדר את המדפים<'), 1);                                    // the words once, not on every row
  assert.equal(count(g[0], 'data-act="done"'), 12); assert.equal(count(g[0], 'data-act="skip"'), 12);
  assert.doesNotMatch(g[0].slice(0, g[0].indexOf('</summary>')), /סיימ|בוצע/);           // how many did it is not proven by this list, so it is not said
  assert.equal(count(h, 'data-task='), 13);
  assert.match(h, /אחת באיחור<\/span>, <b>13 פתוחות/);
  assert.ok(h.indexOf('data-task="W14"') < h.indexOf('class="t stack"'));               // under "באיחור", above "פתוחות"
});

test('one worker, one task twice for the same worker, and a task of a whole shift are lines as before, each in its place', () => {
  const l = [task(1), task(2, { text: 'אחרת' }), task(3, { to: 'EMP-1', toLabel: 'עובד1 בדוי' }), task(4, { to: 'סגירה:2026-12-28', toLabel: 'סגירה' })], h = screen(l);
  assert.equal(stacks(h).length, 0);
  assert.deepEqual([...h.matchAll(/data-task="([^"]+)"/g)].map((m) => m[1]), ['W1', 'W3', 'W2', 'W4']);   // the order the schedule sends, worker by worker
  assert.ok(h.includes('<div class="t" data-task="W1"><p>לסדר את המדפים</p><p class="dim">עובד1, עד 30/12. ניתנה <bdi dir="ltr">28/12 09:00</bdi> על ידי מנהל</p><div class="acts"><button type="button" data-act="done" data-id="W1">בוצע</button><button type="button" data-act="skip" data-id="W1" class="quiet">לא צריך</button></div></div>'));
});

test('another text, giver, due date, source, pictures or section is another task', () => {
  for (const o of [{ text: 'לסדר את המדפים.' }, { byId: 'EMP-91' }, { due: '2026-12-31' }, { src: 'REP' }, { need: ['תמונה'] }, { overdue: true }, { fromSummary: true, day: '2026-12-27' }]) assert.equal(stacks(screen([task(1), task(2, o)])).length, 0, JSON.stringify(o));
  assert.equal(stacks(screen([task(1), task(2)], { who: { id: 'EMP-2', names: {} } })).length, 0);   // the one that waits for me stands under its own heading
  assert.equal(stacks(screen([task(1), task(2)])).length, 1);
});

test('text from outside is escaped in the stack, in its key and in its rows', () => {
  const x = '"><img src=x onerror=alert(1)>\'', h = screen([task(1, { text: x, dueLabel: x, toLabel: '<i>א ב' }), task(2, { text: x, dueLabel: x })]);
  assert.equal(stacks(h).length, 1); assert.doesNotMatch(h, /<img|<i>/); assert.match(h, /&lt;img/);
});

test('two workers with one first name are told apart inside a stack', () => {
  const g = stacks(screen([task(1, { toLabel: 'נועה אלף' }), task(2, { toLabel: 'נועה בית' }), task(3, { toLabel: 'גיל גימל' })]))[0];
  assert.match(g, /<b>נועה אלף<\/b>/); assert.match(g, /<b>נועה בית<\/b>/); assert.match(g, /<b>גיל<\/b>/);
});

test('while the list is open nothing moves: a closed row stays in the open stack, a new task comes last, a new reading of the list joins them', () => {
  const l = [task(1), task(2), task(3), task(9, { text: 'אחרת' })], s = F.state(l), key = () => /class="t stack" data-row="([^"]+)"/.exec(L.render(s))[1];
  s.rows = L.arrange(null, s.tasks.data, 'EMP-90');
  const k = key(), raw = k.replace(/&quot;/g, '"');
  s.ui.open[raw] = true;
  s.tasks.data = T([l[1], l[2], l[3], task(5)]);                                        // the first one was closed, the same task was given to one more
  s.rows = L.arrange(s.rows, s.tasks.data, 'EMP-90', s.ui.open);
  let h = L.render(s), g = stacks(h);
  assert.equal(key(), k); assert.equal(g.length, 1); assert.match(g[0], /^<details class="t stack"[^>]* open>/);
  assert.deepEqual([...h.matchAll(/data-task="([^"]+)"/g)].map((m) => m[1]), ['W1', 'W2', 'W3', 'W9', 'W5']);
  assert.match(g[0], /נסגרה בינתיים/); assert.match(g[0], /פתוחה אצל 2 עובדים/);
  s.rows = L.arrange(null, s.tasks.data, 'EMP-90'); h = L.render(s); g = stacks(h);
  assert.equal(key(), k); assert.equal(count(g[0], 'data-task='), 3); assert.match(g[0], / open>/);
});

test('a press inside a stack: the undo on its own row, and a refused one is said on the closed card too', () => {
  const s = F.state([task(1), task(2), task(3)]);
  s.pending = { W2: { tapId: 'tap2', word: 'בוצע', undo: true } };
  let g = stacks(L.render(s))[0];
  assert.match(g, /data-task="W2">.*?<b>בוצע<\/b><button type="button" data-act="undo" data-id="tap2"/); assert.equal(count(g, 'data-act="done"'), 2);
  s.pending = { W2: { tapId: 'tap2', word: 'בוצע', refused: 'סיבה' } };
  g = stacks(L.render(s))[0]; assert.match(g.slice(0, g.indexOf('</summary>')), /לא נשמר/);
});

test('"מה שנתתי" is stacked the same way: who closed it stands inside, no buttons, no count of who did it', () => {
  const l = [task(1, { state: 'בוצע', stateAt: '28/12 10:00', stateBy: 'עובד1 בדוי' }), task(2), task(3), task(4, { text: 'אחרת' })], h = given(l), g = stacks(h);
  assert.equal(g.length, 1); assert.equal(count(g[0], '<div class="t"'), 3); assert.match(g[0], /פתוחה אצל 2 עובדים/);
  assert.match(g[0], /<b>עובד1<\/b><\/p><p class="dim">בוצע <bdi dir="ltr">28\/12 10:00/); assert.doesNotMatch(g[0], /data-act/);
  const late = given([task(1, { state: 'בוצע', stateAt: '28/12 10:00' }), task(2, { overdue: true }), task(3, { overdue: true })]);
  assert.equal(stacks(late).length, 1); assert.match(stacks(late)[0], /באיחור.*פתוחה אצל 2 עובדים/);
  assert.equal(stacks(given([task(1), task(2), task(3, { overdue: true }), task(4, { overdue: true })])).length, 2);
});

test('the number on the card is of workers, not of tasks', () => {
  const g = stacks(screen([task(1), task(2), task(3, { to: 'EMP-1', toLabel: 'עובד1 בדוי' })]))[0];
  assert.equal(count(g, 'data-task='), 3); assert.match(g, /פתוחה אצל 2 עובדים/);
});
test('a late copy that arrives while the list is open stands apart from the ones on time', () => {
  const s = F.state([task(1), task(2)]); s.rows = L.arrange(null, s.tasks.data, 'EMP-90');
  s.tasks.data = T([task(1), task(2), task(3, { overdue: true }), task(4, { overdue: true })]); s.rows = L.arrange(s.rows, s.tasks.data, 'EMP-90');
  const g = stacks(L.render(s)); assert.equal(g.length, 2); assert.doesNotMatch(g[0], /באיחור/); assert.match(g[0], /W1.*W2/); assert.match(g[1], /באיחור.*W3.*W4/);
});
test('what is compared: two managers of one first name are two, an empty giver is not a giver, a list of pictures by its items; missing is empty; a due hour is still that day and is said on its line', () => {
  const n = (a, b) => stacks(screen([task(1, a), task(2, b)])).length;
  assert.equal(n({ by: 'נועה אלף' }, { byId: 'EMP-91', by: 'נועה בית' }), 0); assert.equal(n({ byId: '', by: 'נועה אלף' }, { byId: '', by: 'נועה בית' }), 0); assert.equal(n({ byId: '' }, {}), 0);
  assert.equal(n({ need: ['א, ב'] }, { need: ['א', 'ב'] }), 0); assert.equal(n({ need: ['א', 'ב'] }, { need: ['א', 'ב'] }), 1);
  assert.equal(n({ need: undefined, due: undefined, dueLabel: undefined, src: undefined, byId: undefined }, { need: [], due: '', dueLabel: '', src: '', byId: '' }), 1);
  const g = stacks(screen([task(1), task(2, { due: '2026-12-30T18:00', dueLabel: 'עד 30/12 18:00' })]));
  assert.equal(g.length, 1); assert.match(g[0], /data-task="W2">.*?עד 30\/12 18:00\. ניתנה/); assert.doesNotMatch(g[0], /data-task="W1">.{0,60}עד 30/);
  assert.match(stacks(screen([task(1, { toLabel: undefined }), task(2)]))[0], /<b>עובד בלי שם<\/b>/);
});

test('who gave it stands on the closed card; two managers of one first name are told apart', () => {
  const sum = (g) => g.slice(0, g.indexOf('</summary>')), g = stacks(screen([task(1), task(2), task(3, { byId: 'EMP-91', by: 'מנהל אחר' }), task(4, { byId: 'EMP-91', by: 'מנהל אחר' })]));
  assert.equal(g.length, 2); assert.match(sum(g[0]), /ניתנה על ידי מנהל בדוי/); assert.match(sum(g[1]), /ניתנה על ידי מנהל אחר/);
  assert.match(sum(stacks(screen([task(1), task(2)]))[0]), /עד 30\/12, ניתנה על ידי מנהל</);
});
test('how many did it is said only when the answer proves it', () => {
  const done = (n, o) => Array.from({ length: n }, (_, i) => task(50 + i, { state: 'בוצע', stateAt: '28/12 10:00', ...o })), head = (T2, o) => { const s = F.state([task(1, o), task(2, o)]); Object.assign(s.tasks.data, T2); const g = stacks(L.render(s))[0]; return g.slice(0, g.indexOf('</summary>')); };
  assert.match(head({ done: done(12), doneCount: 12 }), /פתוחה אצל 2 עובדים, 12 ביצעו</); assert.match(head({ done: done(1), doneCount: 1 }), /, אחד ביצע</);
  assert.match(head({ done: done(12).concat(done(1)), doneCount: 13 }), /12 ביצעו/);                                        // the same worker twice is one
  for (const [T2, o] of [[{ done: done(12), doneCount: 40 }], [{ done: done(12, { day: '2026-12-01' }), doneCount: 12 }, { day: '2026-12-01' }], [{ done: done(12, { due: undefined }), doneCount: 12 }], [{ done: done(12, { state: 'לא צריך' }), doneCount: 12 }], [{ done: done(12, { byId: 'EMP-91' }), doneCount: 12 }], [{ done: undefined, doneCount: 0 }]]) assert.doesNotMatch(head(T2, o), /ביצע/);
});
test('one worker with two copies in a stack: the second line says so', () => {
  const g = stacks(screen([task(1), task(2), task(3, { to: 'EMP-1', toLabel: 'עובד1 בדוי' })]))[0];
  assert.match(g, /<b>עובד1<\/b>/); assert.match(g, /<b>עובד1, פעם 2<\/b>/); assert.equal(count(g, 'פעם'), 1);
});
test('copies that arrive while the list is open: a closed stack takes them in; an open one and a single line do not, until it is closed and nothing stands after them', () => {
  const s = F.state([task(1), task(2)]), step = (l, open) => { s.ui.open = { tasks: true, ...open }; s.tasks.data = T(l); s.rows = L.arrange(s.rows, s.tasks.data, 'EMP-90', s.ui.open); return stacks(L.render(s)).map((g) => count(g, 'data-task=')); };
  const l = [task(1), task(2)]; assert.deepEqual(step(l), [2]); const k = s.rows[0].g;
  l.push(task(3), task(4)); assert.deepEqual(step(l), [4]);
  l.push(task(5)); assert.deepEqual(step(l, { [k]: true }), [4]); assert.equal(s.rows[4].g, k + '+');
  assert.deepEqual(step(l), [5]);
  l.push(task(6)); step(l, { [k]: true }); l.push(task(7, { text: 'אחרת' })); step(l, { [k]: true });
  assert.deepEqual(step(l), [5]); assert.deepEqual(s.rows.map((r) => r.t.id), ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7']);       // one stands after it: it waits
  const one = F.state([task(1)]); one.rows = L.arrange(null, one.tasks.data, 'EMP-90', {}); one.tasks.data = T([task(1), task(2), task(3)]); one.rows = L.arrange(one.rows, one.tasks.data, 'EMP-90', {});
  const h = L.render(one); assert.equal(count(stacks(h)[0], 'data-task='), 2); assert.ok(h.indexOf('data-task="W1"') < h.indexOf('t stack'));
});
