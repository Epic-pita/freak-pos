'use strict';
// The stacks in the real management screen, in a real browser, on a phone and on a computer. The servers are answered here; nothing leaves the machine. Invented names only.
//   node --test test/manage/stack.page.test.js     SHOTS=<folder> keeps the pictures
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('../browser.js'), F = require('./stack.fixture.js');
const ROOT = path.join(__dirname, '..', '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png' };
const NAMES = ['דנה', 'רון', 'מאיה', 'עומר', 'נועה', 'איתי', 'שירה', 'גיל', 'טל', 'יובל', 'ליאור', 'אדם', 'הדס', 'נועם'], KEY = 'a'.repeat(32), TEXT = 'לסדר את המדפים של משחקי הקופסה ולבדוק שכל המחירים במקום';
let server, browser, base;
test.before(async () => {
  server = http.createServer((q, r) => { const f = path.join(ROOT, new URL(q.url, 'http://x').pathname); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(fs.readFileSync(f)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true });
});
test.after(async () => { if (browser) await browser.close(); if (server) server.close(); });

/** o: me = who I am; whoMs = how long that answer takes; first = the list of the first reading only (then the page is opened again); refuse = the schedule says no; closed = leave the box as it is */
async function open(width, more = [], o = {}) {
  const today = F.L.wall(Date.now()).iso, dm = (n) => { const d = F.L.add(today, n); return d.slice(8) + '/' + d.slice(5, 7); };
  const t = (i, o) => F.task(i, { toLabel: NAMES[(i - 1) % 14] + ' בדוי' + i, text: TEXT, day: today, at: dm(0) + ' 09:00', due: F.L.add(today, 2), dueLabel: 'עד ' + dm(2), ...o });
  const w = { sets: [], errors: [], list: [], fails: [], repeat: [], offline: false, tasksMs: 0 };
  for (let i = 2; i <= 14; i++) w.list.push(t(i, i === 14 ? { overdue: true, due: F.L.add(today, -1), dueLabel: 'עד ' + dm(-1) } : {}));
  w.list.push(t(20, { to: 'EMP-3', text: 'להזמין שקיות' }), t(21, { to: 'EMP-4', text: 'לבדוק את המקרר' }), ...more.map((o, i) => t(30 + i, o)));
  w.t = t;
  w.given = () => [t(1, { state: 'בוצע', stateAt: dm(0) + ' 10:00', stateBy: 'דנה בדוי1' }), ...w.list];
  const me = () => ({ success: true, me: { id: o.me || 'EMP-90', name: 'מנהל בדוי' }, people: NAMES.map((n, i) => ({ id: 'EMP-' + (i + 1), name: n + ' בדוי' + (i + 1) })), today, tasks: { given: w.given() } });
  const answer = (b) => {
    if (b.action === 'manage') return { ok: true, view: 'manager', at: Date.now(), year: +today.slice(0, 4), month: { error: 'בדיקה' }, fails: { list: w.fails }, repeat: { list: w.repeat } };
    if (b.action === 'mgrTasks') return { ...F.T(w.list, today), ...w.done };
    if (b.action === 'tasksMe') return me();
    if (b.action === 'taskSet') { w.sets.push(b); if (o.refuse) return { success: false, error: o.refuse === true ? 'סיבה בדויה' : o.refuse }; w.list = w.list.filter((x) => x.id !== b.taskId); return { ...me(), message: '✓ נשמר' }; }
    return { success: true, ok: true, days: [], warnings: [] };
  };
  w.context = await browser.newContext({ viewport: { width, height: 812 }, locale: 'he-IL', serviceWorkers: 'block', deviceScaleFactor: 1, hasTouch: width < 880 });
  await w.context.addInitScript((k) => { localStorage.setItem('l1_key', 'invented-code'); localStorage.setItem('freak_schedule_key', k); }, KEY);
  await w.context.route('**/*', async (route) => { const u = route.request().url(); if (u.startsWith(base)) return route.fallback(); const b = JSON.parse(route.request().postData() || '{}');
    if (w.offline) return route.abort('internetdisconnected');
    if (b.action === 'tasksMe' && o.whoMs) await new Promise((r) => setTimeout(r, o.whoMs));
    if (b.action === 'mgrTasks' && w.tasksMs) await new Promise((r) => setTimeout(r, w.tasksMs));
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(answer(b)) }).catch(() => {}); });
  const p = w.page = await w.context.newPage();
  p.on('pageerror', (e) => w.errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') w.errors.push(m.text()); });
  await p.goto(base + '/manage.html', { waitUntil: 'load' });
  await p.waitForSelector('#r-tasks [data-task]', { state: 'attached' });
  await p.waitForFunction(() => /עודכן/.test(document.getElementById('when').textContent));
  await p.waitForTimeout(400);
  if (!(await p.evaluate(() => document.getElementById('r-tasks').open))) await p.click('#r-tasks>summary .k');
  w.shot = async (n) => { if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, n + '-' + width + '.png'), fullPage: true }); };
  w.fits = () => p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('.stack,.stack *')].filter((e) => e.getClientRects().length && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')).length,
    small: [...document.querySelectorAll('.stack>summary,.stack button')].filter((e) => e.getClientRects().length && (e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44)).length }));
  w.top = (sel) => p.evaluate((s) => Math.round(document.querySelector(s).getBoundingClientRect().top + scrollY), sel);
  w.seen = (...l) => p.evaluate((l) => l.map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top)), l);   // where the finger is: on the glass
  w.refresh = async () => { await p.evaluate(() => document.getElementById('refresh').click()); await p.waitForTimeout(500); };
  w.again = async () => { await p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('online')); }); await p.waitForTimeout(500); };   // the page reads again by itself
  return w;
}
const S = '#r-tasks .stack:has([data-task])', row = (i) => `[data-task="W${i}"]`, OK = { wide: 0, cut: 0, small: 0 };

for (const width of [375, 1280]) {
  test(width + ': closed, open, a press with its undo, a press that is sent, and a redraw in between', async () => {
    const w = await open(width), p = w.page;
    assert.equal(await p.locator(S).count(), 1); assert.equal(await p.locator(row(2)).isVisible(), false);
    assert.match(await p.locator(S + '>summary').innerText(), /פתוחה אצל 12 עובדים/);
    assert.deepEqual(await w.fits(), OK); await w.shot('1-closed');
    await p.click(S + '>summary');
    assert.equal(await p.locator(S + ' [data-act=done]:visible').count(), 12); assert.deepEqual(await w.fits(), OK); await w.shot('2-open');
    const at = await w.top(row(9));
    await p.click(row(5) + ' [data-act=done]');
    await p.waitForTimeout(600); await p.click(row(5) + ' [data-act=undo]');                                       // taken back inside its 5 seconds
    assert.equal(await p.locator(row(5) + ' [data-act=done]').count(), 1);
    await p.click(row(6) + ' [data-act=done]'); await w.shot('3-pressed');
    assert.equal(await p.locator(row(6) + ' [data-act=undo]').isVisible(), true); assert.equal(await w.top(row(9)), at);
    await p.waitForFunction(() => /נשמר/.test(document.querySelector('[data-task="W6"]').textContent), null, { timeout: 9000 }); await p.waitForTimeout(400);
    assert.deepEqual(w.sets.map((b) => [b.taskId, b.state, b.k, Object.keys(b).sort().join()]), [['W6', 'בוצע', KEY, 'action,deviceAt,k,state,tapId,taskId']]);
    assert.equal(await p.locator(S).evaluate((d) => d.open), true); assert.equal(await w.top(row(9)), at);
    assert.match(await p.locator(S + '>summary').innerText(), /פתוחה אצל 11 עובדים/); assert.deepEqual(await w.fits(), OK); await w.shot('4-saved');
    await p.click('#refresh'); await p.waitForTimeout(600);
    assert.equal(await p.locator(S).evaluate((d) => d.open), true); assert.equal(await p.locator(row(6)).count(), 0);
    assert.deepEqual(w.errors, []); await w.context.close();
  });
}
test('by the keyboard: the stack opens and closes, and keeps the focus through a redraw', async () => {
  const w = await open(375), p = w.page;
  await p.focus(S + '>summary'); await p.keyboard.press('Enter'); await p.waitForTimeout(100);
  assert.equal(await p.locator(S).evaluate((d) => d.open), true);
  await p.evaluate(() => document.getElementById('refresh').click()); await p.waitForTimeout(500);
  assert.equal(await p.evaluate(() => document.activeElement.parentNode.className), 't stack');
  await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.dataset.act), 'done');
  await p.keyboard.press('Space'); assert.equal(await p.locator(S + ' [data-act=undo]').count(), 1);
  assert.equal(await p.evaluate(() => document.activeElement.dataset.task), 'W2');                       // the place is not lost after a mark
  await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.dataset.act), 'undo'); await p.keyboard.press('Tab'); assert.equal(await p.evaluate(() => document.activeElement.closest('[data-task]').dataset.task), 'W3');
  await p.focus(S + '>summary'); await p.keyboard.press('Space'); assert.equal(await p.locator(S).evaluate((d) => d.open), false);
  assert.deepEqual(w.errors, []); await w.context.close();
});
test('"לבטל" in a stack names the worker and closes that one only', async () => {
  const w = await open(375, [{ text: 'משותפת', canNotNeeded: false }, { text: 'משותפת', canNotNeeded: false }]), p = w.page, s2 = p.locator(S, { hasText: 'משותפת' });
  await s2.locator('summary').click(); await p.click(row(31) + ' [data-act=cancel]');
  assert.equal(await p.locator('#aText').innerText(), 'משותפת'); assert.match(await p.locator('#aNote').innerText(), /רק אצל מאיה /);
  await p.click('#aYes'); await p.waitForTimeout(500);
  assert.deepEqual(w.sets.map((b) => [b.taskId, b.state]), [['W31', 'בוטל']]); assert.deepEqual(w.errors, []); await w.context.close();
});
test('"מה שנתתי": one stack, with the one who did it inside', async () => {
  const w = await open(1280), p = w.page;
  await p.click('[data-act=mine]'); await p.waitForSelector('h3:has-text("מה שנתתי")');
  const g = p.locator('h3:has-text("מה שנתתי") ~ .stack'); assert.equal(await g.count(), 1);
  await g.locator('summary').click(); assert.match(await g.innerText(), /דנה\s+בוצע/); assert.equal(await g.locator('button').count(), 0);
  assert.equal(await p.locator(S).first().evaluate((d) => d.open), false); assert.deepEqual(await w.fits(), OK); await w.shot('5-given');
  assert.deepEqual(w.errors, []); await w.context.close();
});

// ---- what the reviewer and the outside checker found ----
for (const width of [375, 1280]) {
  test(width + ': a refused press moves no row on the glass, and is said on the card once it is closed', async () => {
    const w = await open(width, [], { refuse: true }), p = w.page, L = [row(4), row(5), row(6), row(8)];
    await p.click(S + '>summary'); await p.evaluate((s) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 150), row(4));
    const at = await w.seen(...L);
    await p.click(row(6) + ' [data-act=done]'); assert.deepEqual(await w.seen(...L), at);
    await p.waitForFunction(() => /לא נשמר: סיבה/.test(document.querySelector('[data-task="W6"]').textContent), null, { timeout: 9000 });
    assert.deepEqual(await w.seen(...L), at); assert.equal(await p.locator(S + ' .bad').isVisible(), false);
    const h = async () => (await p.locator(S + '>summary').boundingBox()).height, was = await h();
    await p.click(S + '>summary'); assert.equal(await p.locator(S + ' .bad').isVisible(), true); assert.equal(await h(), was); assert.deepEqual(await w.fits(), OK);
    assert.deepEqual(w.errors, []); await w.context.close();
  });
  test(width + ': the page opens with yesterday\'s copy of the list, and with "רענון": one task is one stack', async () => {
    const w = await open(width), p = w.page;
    w.list.push(w.t(40), w.t(41)); await p.reload(); await p.waitForTimeout(900);
    assert.equal(await p.locator(S).count(), 1); assert.match(await p.locator(S + '>summary').textContent(), /אצל 14 עובדים/);
    w.list.push(w.t(42)); await w.refresh();
    assert.equal(await p.locator(S).count(), 1); assert.match(await p.locator(S + '>summary').textContent(), /אצל 15 עובדים/);
    await w.context.close();
  });
  test(width + ': the page reads again by itself: a copy that arrived swallows no line, joins no stack and moves nothing', async () => {
    const w = await open(width), p = w.page;
    await p.click(S + '>summary'); await p.evaluate((s) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 200), row(13));
    const at = await w.seen(row(13), row(20), row(21));
    w.list.push(w.t(43), w.t(44, { text: 'להזמין שקיות' })); await w.again();       // one more of the stack, and a second one of a single line
    assert.equal(await p.locator(row(44)).count(), 1); assert.deepEqual(await w.seen(row(13), row(20), row(21)), at);
    assert.equal(await p.locator(row(20) + ' [data-act=done]').isVisible(), true); assert.equal(await p.locator(S).count(), 1);
    await w.refresh(); assert.equal(await p.locator(S).count(), 2); assert.equal(await p.locator(S).first().evaluate((d) => d.open), true);
    await w.context.close();
  });
  test(width + ': only closed stacks in view: they keep their place when something is added above', async () => {
    const more = []; for (let i = 0; i < 24; i++) more.push({ to: 'EMP-' + (i % 2 + 1), text: 'משימה זוגית ' + (i >> 1) });
    const w = await open(width, more), p = w.page, s = (n) => `[data-row*="זוגית ${n}\\""]>summary`;
    await p.evaluate((x) => scrollTo(0, document.querySelector(x).getBoundingClientRect().top + scrollY - 120), s(4));
    const at = await w.seen(s(4), s(5));
    w.fails = [{ id: 'X1', name: 'עבודה בדויה', at: Date.now() - 9e7 }, { id: 'X2', name: 'עבודה בדויה 2', at: Date.now() - 9e7 }];
    await w.refresh(); assert.equal(await p.locator('#r-fails').count(), 1); (await w.seen(s(4), s(5))).forEach((y, i) => assert.ok(Math.abs(y - at[i]) <= 1, y + ' ' + at[i]));      // the browser scrolls by whole pixels
    await w.context.close();
  });
}
test('offline: the press that is not saved is said on the closed card', async () => {
  const w = await open(375), p = w.page; await p.click(S + '>summary'); w.offline = true;
  await p.click(row(6) + ' [data-act=done]'); await p.waitForFunction(() => /עוד לא נשמר/.test(document.querySelector('[data-task="W6"]').textContent), null, { timeout: 9000 });
  await p.click(S + '>summary'); assert.equal(await p.locator(S + ' .bad').isVisible(), true); assert.deepEqual(await w.fits(), OK); await w.context.close();
});
test('who I am is known only after a stack is open: it stays whole and the totals are right; "רענון" puts mine under its own heading', async () => {
  const w = await open(1280, [{ to: 'EMP-1', text: 'זוג' }, { to: 'EMP-2', text: 'זוג' }], { me: 'EMP-1', whoMs: 2500 }), p = w.page, two = p.locator(S, { hasText: 'זוג' });
  await two.locator('summary').click(); const at = await w.seen(row(30), row(31)); await p.waitForTimeout(3000);
  assert.match(await p.locator('#who').textContent(), /דנה/);                                 // it is known now
  assert.equal(await two.evaluate((d) => d.open), true); assert.deepEqual(await w.seen(row(30), row(31)), at); assert.match(await p.locator('#r-tasks>summary').innerText(), /17 פתוחות/);
  await w.refresh(); assert.equal(await two.count(), 0); assert.match(await p.locator('#r-tasks>summary').innerText(), /17 פתוחות[\s\S]*אחת מחכה לך/); await w.context.close();
});
test('words with quotes, a backslash, a line break, or a name of the page\'s own: the stack opens, stays open, and the box stays open', async () => {
  for (const text of ['לסדר "מונופול" ו\'קטאן\' \\ מדף', 'שורה\nשנייה\r\nשלישית', 'tasks', 'done', 'repeat', '__proto__', ']"><b>']) {
    const w = await open(1280, [{ to: 'EMP-1', text }, { to: 'EMP-2', text }]), p = w.page, d = p.locator(S, { has: p.locator(row(30)) });
    await d.locator('summary').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(50); await w.refresh(); await w.again();
    assert.equal(await d.evaluate((x) => x.open && x.firstChild === document.activeElement), true, text); assert.equal(await p.evaluate(() => document.getElementById('r-tasks').open), true, text);
    await p.click(row(30) + ' [data-act=done]'); assert.equal(await p.locator(row(30) + ' [data-act=undo]').isVisible(), true, text);
    assert.deepEqual(w.errors, [], text); await w.context.close();
  }
});
test('a press on the card while a redraw is waiting is not lost', async () => {
  const w = await open(1280), p = w.page, b = await p.locator(S + '>summary').boundingBox();
  await p.mouse.move(b.x + 40, b.y + 20); await p.mouse.down(); await w.again(); await p.mouse.up(); await p.waitForTimeout(200);
  assert.equal(await p.locator(S).evaluate((d) => d.open), true); await w.context.close();
});
test('"מה שנתתי": an open stack of late copies stays open when the last one is closed', async () => {
  const late = { text: 'באיחור לשניים', overdue: true, due: '2026-01-01', dueLabel: 'עד 01/01' }, w = await open(375, [late, late]), p = w.page;
  await p.click('[data-act=mine]'); await p.waitForSelector('h3:has-text("מה שנתתי")'); const g = p.locator('h3:has-text("מה שנתתי") ~ .stack', { hasText: 'באיחור לשניים' });
  await g.locator('summary').click(); const all = w.given(); w.given = () => all.map((x) => w.list.includes(x) ? x : { ...x, overdue: false, state: 'בוצע', stateAt: '28/12 10:00' });
  await p.locator(S, { hasText: 'באיחור לשניים' }).first().locator('summary').click();
  for (const i of [30, 31]) { await p.click(row(i) + ' [data-act=done]'); await p.waitForFunction((n) => /נשמר/.test(document.querySelector('[data-task="W' + n + '"]').textContent), i, { timeout: 9000 }); await p.waitForTimeout(400); }
  assert.match(await g.innerText(), /הכול כאן סגור/); assert.equal(await g.evaluate((d) => d.open), true); await w.context.close();
});

// ---- what the one who used the screen found ----
const LONG = 'המשימה הזאת כבר נסגרה על ידי מנהל אחר לפני כמה דקות ולכן אי אפשר לסמן אותה שוב מהמסך הזה עד לרענון';
for (const width of [320, 375, 1280]) {
  test(width + ': a long refusal, and a press with no signal, move no line', async () => {
    const w = await open(width, [], { refuse: LONG }), p = w.page, L = [row(4), row(5), row(6), row(8)], said = (i, re) => p.waitForFunction(([i, re]) => new RegExp(re).test(document.querySelector('[data-task="W' + i + '"]').textContent), [i, re], { timeout: 9000 });
    await p.click(S + '>summary'); await p.evaluate((s) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 150), row(4));
    const at = await w.seen(...L); await p.click(row(5) + ' [data-act=done]'); await said(5, 'לא נשמר: המשימה'); assert.deepEqual(await w.seen(...L), at);
    const r = await p.locator(row(5) + ' .acts>.late').evaluate((e) => { e.scrollTop = 999; return [e.clientHeight <= 44, e.scrollTop + e.clientHeight >= e.scrollHeight - 1]; }); assert.deepEqual(r, [true, true]);      // all of the reason can be read
    assert.equal(await p.locator(row(5) + ' [data-act=drop]').evaluate((b) => b.getBoundingClientRect().height >= 44), true);
    w.offline = true; await p.click(row(4) + ' [data-act=done]'); await said(4, 'עוד לא נשמר'); assert.deepEqual(await w.seen(...L), at);
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); await w.shot('6-refused'); await w.context.close();
  });
}
test('a double tap marks once and does not take the mark back; "ביטול" works a moment later', async () => {
  const w = await open(375), p = w.page; await p.tap(S + '>summary');
  for (const [i, a] of [[4, 'done'], [6, 'skip']]) {
    await p.locator(row(i)).evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY - 200));
    const b = await p.locator(row(i) + ` [data-act=${a}]`).boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await p.touchscreen.tap(x, y); await p.waitForTimeout(150); await p.touchscreen.tap(x, y); await p.waitForTimeout(100);
    assert.equal(await p.locator(row(i) + ' [data-act=undo]').count(), 1, a);
  }
  await p.waitForTimeout(600); await p.tap(row(6) + ' [data-act=undo]'); assert.equal(await p.locator(row(6) + ' [data-act=skip]').count(), 1);
  await p.waitForTimeout(5500); assert.deepEqual(w.sets.map((b) => b.taskId), ['W4']); await w.context.close();
});
for (const width of [375, 1280]) test(width + ': copies that arrive by themselves go into the closed card, and the card does not change its height', async () => {
  const w = await open(width), p = w.page; await p.mouse.move(5, 5); await p.locator('#r-tasks h3').first().click();              // the screen was touched
  const h = async () => (await p.locator(S).boundingBox()).height, was = await h(), at = await w.seen(row(20), row(21));
  w.list.push(w.t(40), w.t(41)); await w.again();
  assert.equal(await p.locator(S).count(), 1); assert.match(await p.locator(S + '>summary').innerText(), /אצל 14 עובדים/); assert.equal(await h(), was); assert.deepEqual(await w.seen(row(20), row(21)), at);
  await w.shot('7-done'); await w.context.close();
});
test('1280: the whole of the closed card opens it, to its edges and its foot', async () => {
  const w = await open(1280), p = w.page;
  for (const [fx, fy] of [[0.005, 0.5], [0.995, 0.5], [0.5, 0.03], [0.5, 0.97]]) {
    const b = await p.locator(S).boundingBox(); await p.mouse.click(b.x + b.width * fx, b.y + b.height * fy); await p.waitForTimeout(60);
    assert.equal(await p.locator(S).evaluate((d) => d.open), true, fx + ' ' + fy); await p.click(S + '>summary'); await p.waitForTimeout(60);
  }
  await w.context.close();
});
test('"✓ נשמר" does not catch a press that is meant for what is under it', async () => {
  const w = await open(375), p = w.page; await p.evaluate(() => { const m = document.getElementById('msg'); m.textContent = '✓ נשמר'; m.className = 'ui-toast ok'; m.hidden = false; });
  assert.equal(await p.evaluate(() => { const r = document.getElementById('msg').getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2).id; }) === 'msg', false); await w.context.close();
});
test('a key held down marks once: it does not go on to "ביטול" or to the other button', async () => {
  const w = await open(1280), p = w.page; await p.click(S + '>summary'); await p.focus(row(4) + ' [data-act=skip]');
  for (let i = 0; i < 24; i++) { await p.keyboard.down('Enter'); await p.waitForTimeout(50); } await p.keyboard.up('Enter');
  assert.match(await p.locator(row(4) + ' .acts').innerText(), /לא צריך\s*ביטול/); await w.context.close();
});
test('1280: a card that was open and is closed again: the page that reads by itself moves nothing', async () => {
  const w = await open(1280), p = w.page; await p.click(S + '>summary'); w.list.push(w.t(40), w.t(41)); await w.again(); assert.equal(await p.locator(S).count(), 2);
  await p.click(S + '>summary >> nth=0'); await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(100); const at = await w.seen(row(20), row(21)); await w.again();
  assert.deepEqual(await w.seen(row(20), row(21)), at); assert.equal(await p.locator(S).count(), 2); await w.refresh(); assert.equal(await p.locator(S).count(), 1); await w.context.close();
});
for (const width of [375, 1280]) {
  test(width + ': the page is drawn again and again and stays in its place, with every "?" above it back in its title (the page jump, 28/12)', async () => {
    const more = []; for (let i = 0; i < 16; i++) more.push({ to: 'EMP-' + (i % 2 + 1), text: 'משימה זוגית ' + (i >> 1) });
    const w = await open(width, more), p = w.page;
    await p.evaluate(() => { document.documentElement.style.overflowAnchor = 'none'; });       // Chrome mends such a jump by itself, an iPhone does not
    w.fails = [{ id: 'X1', name: 'עבודה בדויה', at: Date.now() - 9e7 }]; await w.refresh(); await p.click(S + '>summary >> nth=0');
    await p.evaluate((s) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 200), row(6));
    const at = await w.seen(row(6), row(7)), y = await p.evaluate(() => scrollY); assert.ok(y > 100);
    for (let i = 0; i < 6; i++) { await w.refresh(); assert.deepEqual(await w.seen(row(6), row(7)), at, 'redraw ' + (i + 1)); }
    assert.equal(await p.evaluate(() => scrollY), y);
    assert.equal(await p.locator('.month>h2 .help-q').count(), 1); assert.equal(await p.locator('.fails h2 .help-q').count(), 1);
    await p.evaluate(() => { window.FreakManageMarks = () => { throw new Error('x'); }; }); await w.refresh();
    assert.equal(await p.locator(S).first().isVisible(), true); assert.equal(await p.locator('.month>h2 .help-q').count(), 1);          // a failure of the "?" does not stop the drawing
    assert.deepEqual(w.errors, []); await w.context.close();
  });
}
for (const width of [375, 1280]) {
  test(width + ': what is read lower in the tasks stays in its place too, when a task arrives above it or the network goes (the check of 28/12)', async () => {
    const more = []; for (let i = 0; i < 8; i++) more.push({ to: 'EMP-' + (i + 1), text: 'משימה אחת ' + i });
    const w = await open(width, more), p = w.page; let n = 60; const same = (x, y, m) => assert.ok(Math.abs(x[0] - y[0]) <= 1, m + ': ' + y + ' > ' + x);     // one pixel is the rounding of the scroll, not a jump
    await p.evaluate(() => { document.documentElement.style.overflowAnchor = 'none'; });
    w.done = { doneCount: 9, done: [1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => w.t(200 + i, { text: 'בוצעה ' + i, state: 'בוצע', stateAt: '27/12 10:00', stateBy: 'דנה בדוי1' })) };
    w.repeat = [1, 2, 3, 4, 5, 6].map((i) => ({ id: 'R"' + i, text: 'קבועה ' + i, to: 'open', every: 'day', state: '', n: 0, ok: 0 }));
    await w.refresh(); await p.evaluate(() => document.querySelector('[data-act=mine]').click()); await p.waitForTimeout(400);
    for (const s of ['done', 'repeat']) await p.evaluate((s) => document.querySelector(`[data-row=${s}]>summary`).click(), s);
    await p.evaluate(() => [...document.querySelectorAll('.stack')].filter((d) => d.querySelector('[data-at]'))[0].firstChild.click()); await p.waitForTimeout(150);
    for (const [name, sel] of [['a line of what I gave', '[data-at="given W34"]'], ['a worker in an open card of it', '.stack [data-at="given W9"]'], ['done', '[data-at="done W205"]'], ['fixed tasks', `[data-at='repeat R"4']`], ['the title of the next box', '#r-wait>summary']]) {
      const put = async () => { await p.evaluate((s) => scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY - 300), sel); await p.waitForTimeout(50); return w.seen(sel); };
      let at = await put(); w.list.push(w.t(n++, { to: 'EMP-9', text: 'הגיעה עכשיו ' + n })); await w.again(); same(await w.seen(sel), at, name + ': a task arrived');
      at = await put(); w.offline = true; await w.again(); same(await w.seen(sel), at, name + ': no network');
      w.offline = false; await w.again(); same(await w.seen(sel), at, name + ': the network is back');
    }
    await w.context.close();
  });
}
