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

async function open(width, more = []) {
  const today = F.L.wall(Date.now()).iso, dm = (n) => { const d = F.L.add(today, n); return d.slice(8) + '/' + d.slice(5, 7); };
  const t = (i, o) => F.task(i, { toLabel: NAMES[(i - 1) % 14] + ' בדוי' + i, text: TEXT, day: today, at: dm(0) + ' 09:00', due: F.L.add(today, 2), dueLabel: 'עד ' + dm(2), ...o });
  const w = { sets: [], errors: [], list: [] };
  for (let i = 2; i <= 14; i++) w.list.push(t(i, i === 14 ? { overdue: true, due: F.L.add(today, -1), dueLabel: 'עד ' + dm(-1) } : {}));
  w.list.push(t(20, { to: 'EMP-3', text: 'להזמין שקיות' }), t(21, { to: 'EMP-4', text: 'לבדוק את המקרר' }), ...more.map((o, i) => t(30 + i, o)));
  w.t = t;
  w.given = () => [t(1, { state: 'בוצע', stateAt: dm(0) + ' 10:00', stateBy: 'דנה בדוי1' }), ...w.list];
  const me = () => ({ success: true, me: { id: 'EMP-90', name: 'מנהל בדוי' }, people: NAMES.map((n, i) => ({ id: 'EMP-' + (i + 1), name: n + ' בדוי' + (i + 1) })), today, tasks: { given: w.given() } });
  const answer = (b) => {
    if (b.action === 'manage') return { ok: true, view: 'manager', at: Date.now(), year: +today.slice(0, 4), month: { error: 'בדיקה' }, fails: { list: [] }, repeat: { list: [] } };
    if (b.action === 'mgrTasks') return F.T(w.list, today);
    if (b.action === 'tasksMe') return me();
    if (b.action === 'taskSet') { w.sets.push(b); w.list = w.list.filter((x) => x.id !== b.taskId); return { ...me(), message: '✓ נשמר' }; }
    return { success: true, ok: true, days: [], warnings: [] };
  };
  w.context = await browser.newContext({ viewport: { width, height: 812 }, locale: 'he-IL', serviceWorkers: 'block', deviceScaleFactor: 1, hasTouch: width < 880 });
  await w.context.addInitScript((k) => { localStorage.setItem('l1_key', 'invented-code'); localStorage.setItem('freak_schedule_key', k); }, KEY);
  await w.context.route('**/*', (route) => { const u = route.request().url(); if (u.startsWith(base)) return route.fallback(); return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(answer(JSON.parse(route.request().postData() || '{}'))) }); });
  const p = w.page = await w.context.newPage();
  p.on('pageerror', (e) => w.errors.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') w.errors.push(m.text()); });
  await p.goto(base + '/manage.html', { waitUntil: 'load' });
  await p.waitForSelector('#r-tasks .stack', { state: 'attached' });
  await p.waitForFunction(() => /עודכן/.test(document.getElementById('when').textContent));
  await p.waitForTimeout(400);
  if (!(await p.evaluate(() => document.getElementById('r-tasks').open))) await p.click('#r-tasks>summary .k');
  w.shot = async (n) => { if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, n + '-' + width + '.png'), fullPage: true }); };
  w.fits = () => p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('.stack,.stack *')].filter((e) => e.getClientRects().length && (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')).length,
    small: [...document.querySelectorAll('.stack>summary,.stack button')].filter((e) => e.getClientRects().length && (e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44)).length }));
  w.top = (sel) => p.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + scrollY, sel);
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
    await p.click(row(5) + ' [data-act=undo]');                                       // taken back inside its 5 seconds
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
