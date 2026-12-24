'use strict';
// The one sign-in at the real pages (index.html, count.html, report.html) in one headless Edge. The servers are answered here; nothing leaves the PC. Invented names.
//   node --test test/pass/pages.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'C:/Users/Chris/AppData/Local/Programs/Python/Python313/Lib/site-packages/playwright/driver/package');
const ROOT = path.join(__dirname, '..', '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), A = 'A'.repeat(48), B = 'B'.repeat(48);
const EV = 'ערב ניסוי', SESSION = { pos_session_v1: JSON.stringify({ staff: 'רן', event: EV }) };
const CATALOG = { ok: true, version: 1, rows: [['5706569150617', '1001', 'משחק דוגמה', 'משחקים', 50]], staff: ['דנה כהן', 'רן'], events: [{ name: EV, start: '2020-01-01', end: '2099-12-31' }] };
const COUNTCAT = { ok: true, rows: [['1001', '5706569150617', 'משחק דוגמה', 'משחקים', 50, 1, '', 1, '', '', '', '', '']], latest: {}, lookups: { 'צוות': ['דנה כהן', 'רן'] }, tasks: {} };
const me = (name, sid = A) => ({ freak_app_session: JSON.stringify(sid), freak_app_me: JSON.stringify({ name }) });
let server, browser, base;
test.before(async () => {
  server = http.createServer((q, r) => { const f = path.join(ROOT, new URL(q.url, 'http://x').pathname); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ channel: 'msedge', headless: true });
});
test.after(async () => { if (browser) await browser.close(); if (server) server.close(); });

/** app: what the sign-in service does ('ok', 'down', or a code). closed: the backend takes no token any more. */
async function open(file, o = {}) {
  const w = { app: o.app || 'ok', closed: !!o.closed, down: false, asked: [], posts: [], errors: [] };
  w.context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'he-IL', serviceWorkers: 'block' });
  await w.context.addInitScript((ls) => { if (sessionStorage.getItem('i')) return; sessionStorage.setItem('i', '1'); Object.keys(ls).forEach((k) => localStorage.setItem(k, ls[k])); }, o.ls || {});
  await w.context.route('**/*', async (route) => {
    const q = route.request(); if (q.url().startsWith(base)) return route.fallback();
    const say = (b) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) });
    const body = q.method() === 'POST' ? JSON.parse(q.postData()) : null;
    if (body && body.a === 'pass') { w.asked.push(body); return w.app === 'down' ? route.abort() : say(w.app === 'ok' ? { ok: true, pass: 'pass-of-' + body.sid[0], exp: Date.now() + 300000 } : { ok: false, code: w.app }); }
    if (w.down) return route.abort();
    const a = body ? body.action : new URL(q.url()).searchParams.get('action');
    if (w.closed && !(body && body.p)) return say({ ok: false, error: 'BAD_TOKEN' });
    if (a === 'catalog') return say(file === 'count.html' ? COUNTCAT : CATALOG);
    if (a === 'tasks') return say({ ok: true, rows: [], stamp: 's', total: 0 });
    if (a === 'report') return say({ ok: false, error: 'none' });
    if (body) { w.posts.push(body); return say({ ok: true, committed: (body.sales || []).map((s) => s.sale_id) }); }
    return say({ ok: true });
  });
  w.page = await w.context.newPage(); w.page.on('pageerror', (e) => w.errors.push(String(e)));
  await w.page.goto(base + '/' + file, { waitUntil: 'load' });
  w.until = async (fn, ms = 12000) => { const t = Date.now(); while (!(await fn())) { if (Date.now() - t > ms) throw new Error('waited for ' + fn); await sleep(60); } };
  if (file === 'count.html') await w.until(() => w.page.evaluate(() => !!db));   // the page's own store on the phone is open
  w.end = async () => { assert.deepEqual(w.errors, []); await w.context.close(); };
  return w;
}
async function sell(p) {
  await p.fill('#q', '5706569150617'); await p.press('#q', 'Enter'); await p.click('#i-add'); await p.click('#pay-btn'); await p.click('[data-fill="p-cash"]'); await p.click('#p-done');
}
const queue = (w) => w.page.evaluate(() => JSON.parse(localStorage.getItem('pos_queue_v1') || '[]'));
const signIn = (w, name, sid) => w.page.evaluate(([n, s]) => { localStorage.setItem('freak_app_session', JSON.stringify(s)); localStorage.setItem('freak_app_me', JSON.stringify({ name: n })); }, [name, sid]);

test('till: a signed-in person sells with no list of names; the sale carries the pass and is signed', async () => {
  const w = await open('index.html', { ls: me('דנה') });
  await w.until(() => w.page.isVisible('#g-door-other')); assert.equal(await w.page.isVisible('#g-staff'), false);
  await w.until(() => w.page.$eval('#g-door', (e) => e.textContent === 'מוכרים בשם דנה כהן.'));
  if (process.env.SHOTS) await w.page.screenshot({ path: path.join(process.env.SHOTS, 'till-gate.png') });
  await w.page.selectOption('#g-event', EV); await w.page.click('#g-go'); await sell(w.page); await w.until(() => w.posts.length);
  const b = w.posts[0]; assert.equal(b.p, 'pass-of-A'); assert.ok(b.token); assert.deepEqual([b.sales[0].staff, b.sales[0].signed, 'app' in b.sales[0]], ['דנה כהן', true, false]);
  await w.until(async () => !(await queue(w)).length); assert.equal(w.asked[0].aud, 'freak-till');
  assert.equal(await w.page.evaluate(() => JSON.stringify(localStorage).includes('pass-of')), false, 'the pass is kept nowhere'); await w.end();
});
test('till: the sign-in service is down: the sale leaves at once as before', async () => {
  const w = await open('index.html', { ls: { ...me('רן'), ...SESSION }, app: 'down' }); await sell(w.page); await w.until(() => w.posts.length, 5000);
  assert.equal('p' in w.posts[0], false); assert.equal('signed' in w.posts[0].sales[0], false); await w.until(async () => !(await queue(w)).length); await w.end();
});
test('till: sales that waited with no signal are sent after another person signed in: none is lost, none is written on the newcomer', async () => {
  const w = await open('index.html', { ls: { ...me('רן'), ...SESSION } }); await w.until(() => w.page.evaluate(() => flat.length > 0)); w.down = true; await sell(w.page); await sell(w.page); await sleep(600);
  assert.equal((await queue(w)).length, 2); await w.page.reload({ waitUntil: 'load' }); assert.equal((await queue(w)).length, 2, 'they survive closing the page');
  await signIn(w, 'דנה', B); w.down = false; await w.page.evaluate(() => flush()); await w.until(() => w.posts.length);
  assert.deepEqual([w.posts[0].p, w.posts[0].sales.map((s) => [s.staff, 'signed' in s])], ['pass-of-B', [['רן', false], ['רן', false]]]);
  await w.until(async () => !(await queue(w)).length); await w.end();
});
test('till: the sign-in is over: said in writing, the list of names is back, selling goes on', async () => {
  const w = await open('index.html', { ls: me('רן'), app: 'signed_out' });
  await w.until(() => w.page.isVisible('#g-staff')); assert.match(await w.page.textContent('#g-door'), /הסתיימה/);
  await w.page.selectOption('#g-staff', 'רן'); await w.page.selectOption('#g-event', EV); await w.page.click('#g-go'); await sell(w.page); await w.until(() => w.posts.length);
  assert.equal('p' in w.posts[0], false); await w.end();
});
test('till: the day the token is closed, the sign-in alone opens the till and sells; a phone that is not signed in keeps its sale', async () => {
  const w = await open('index.html', { ls: { ...me('רן'), ...SESSION }, closed: true }); await w.until(() => w.page.evaluate(() => flat.length > 0)); await sell(w.page); await w.until(async () => w.posts.length && !(await queue(w)).length); await w.end();
  const v = await open('index.html', { ls: { ...SESSION, pos_catalog_v1: JSON.stringify(CATALOG) }, closed: true }); await sell(v.page); await sleep(800); assert.equal((await queue(v)).length, 1); await v.end();
});
const job = (w, uuid) => w.page.evaluate((u) => enqueue({ action: 'saveItem', itemCode: '1001', fields: { counted: 3 } }, u), uuid);
const waiting = (w) => w.page.evaluate(() => qAll().then((q) => q.length));
test('count: a signed-in person counts with no list of names, as the list writes the name; the count carries the pass and is signed', async () => {
  const w = await open('count.html', { ls: me('דנה') }); assert.equal(await w.page.isVisible('#nameGate'), false);
  await w.until(async () => (await w.page.textContent('#userTag')) === 'דנה כהן'); await job(w, 'u1'); await w.until(() => w.posts.length);
  const b = w.posts[0]; assert.deepEqual([b.user, b.p, b.signed, 'app' in b, w.asked[0].aud], ['דנה כהן', 'pass-of-A', true, false, 'freak-count']); assert.ok(b.token); await w.until(async () => !(await waiting(w)));
  await w.page.evaluate(() => setName('רן')); await w.page.reload({ waitUntil: 'load' }); await sleep(500); assert.equal(await w.page.textContent('#userTag'), 'רן', 'a name changed by hand stays'); await w.end();
});
test('count: what waited on the phone is sent after another person signed in, unsigned, in the first name; the newcomer counts in their own', async () => {
  const w = await open('count.html', { ls: me('רן') }); w.down = true; await job(w, 'u1'); await sleep(400); assert.equal(await waiting(w), 1);
  await signIn(w, 'דנה', B); await w.page.reload({ waitUntil: 'load' }); await w.until(async () => /^דנה/.test(await w.page.textContent('#userTag'))); assert.equal(await waiting(w), 1);
  w.down = false; await w.until(() => w.posts.length); assert.deepEqual([w.posts[0].user, w.posts[0].p, 'signed' in w.posts[0]], ['רן', 'pass-of-B', false]); await w.until(async () => !(await waiting(w))); await w.end();
});
test('count: not signed in, the page of today with a link to the app; service down, the count goes; token closed, the count is kept or goes by the sign-in', async () => {
  const w = await open('count.html'); assert.equal(await w.page.isVisible('#nameGate'), true); assert.equal(await w.page.getAttribute('#nameGate a', 'href'), '/freak-app/');
  if (process.env.SHOTS) await w.page.screenshot({ path: path.join(process.env.SHOTS, 'count-gate.png') });
  await w.page.evaluate(() => setName('רן')); await job(w, 'u1'); await w.until(() => w.posts.some((b) => b.uuid === 'u1')); assert.equal(w.asked.length, 0); await w.end();
  const d = await open('count.html', { ls: me('רן'), app: 'down' }); await job(d, 'u2'); await d.until(() => d.posts.length); assert.equal('p' in d.posts[0], false); await d.end();
  const c = await open('count.html', { ls: me('רן'), closed: true }); await job(c, 'u3'); await c.until(() => c.posts.length); await c.until(() => c.page.evaluate(() => items.size > 0)); await c.end();
  const k = await open('count.html', { ls: { fc2_user: 'רן' }, closed: true }); await job(k, 'u4'); await sleep(1200); assert.equal(await waiting(k), 1); await k.end();
});
// Two people of one first name on one phone (the check of 22/12/2026).
const TWO = ['דנה כהן', 'דנה לוי', 'רן'], listOf = (names) => ({ fc2_lookups: JSON.stringify({ 'צוות': names }) });
const withList = async (names, run) => { const c = COUNTCAT.lookups['צוות'], s = CATALOG.staff; COUNTCAT.lookups['צוות'] = names; CATALOG.staff = names; try { await run(); } finally { COUNTCAT.lookups['צוות'] = c; CATALOG.staff = s; } };
test('count: the first name fits two people, or cannot be read, and another name is picked: a refresh of the list never empties it', () => withList(TWO, async () => {
  for (const ls of [me('דנה'), { freak_app_session: JSON.stringify(A) }]) {
    const w = await open('count.html', { ls: { ...ls, fc2_user: 'רן', ...listOf(TWO) } }); await w.until(() => w.page.isVisible('#nameGate'));
    await w.page.evaluate(() => setName('רן')); await w.page.evaluate(() => fetchCatalog(false)); assert.equal(await w.page.isVisible('#nameGate'), false);
    await job(w, 'u1'); await w.until(() => w.posts.length); assert.deepEqual([w.posts[0].user, await w.page.textContent('#userTag')], ['רן', 'רן']); await w.end();
  }
}));
test('till, count and report: two people of the signed-in first name in the list: nothing is signed, and all of it is sent', () => withList(TWO, async () => {
  const w = await open('index.html', { ls: { ...me('דנה'), pos_session_v1: JSON.stringify({ staff: 'דנה לוי', event: EV }) } }); await w.until(() => w.page.evaluate(() => flat.length > 0)); await sell(w.page); await w.until(() => w.posts.length);
  assert.deepEqual([w.posts[0].p, w.posts[0].sales[0].staff, 'signed' in w.posts[0].sales[0]], ['pass-of-A', 'דנה לוי', false]); await w.end();
  const c = await open('count.html', { ls: { ...me('דנה'), fc2_user: 'דנה לוי', ...listOf(TWO) } }); await job(c, 'u1'); await c.until(() => c.posts.length);
  assert.deepEqual([c.posts[0].p, c.posts[0].user, 'signed' in c.posts[0]], ['pass-of-A', 'דנה לוי', false]); await c.end();
  const r = await open('report.html', { ls: me('דנה') }); await r.page.evaluate((l) => { staffNames = l; return apiPostRetry({ action: 'fix_tick', event: 'E', item_key: '1', by: 'דנה לוי' }); }, TWO);
  assert.deepEqual([r.posts[0].p, 'signed' in r.posts[0]], ['pass-of-A', false]); await r.end();
}));
test('count: a first opening with no list kept, two people of that first name: asked once, when the list arrives', () => withList(TWO, async () => {
  const w = await open('count.html', { ls: me('דנה') }); await w.until(() => w.page.isVisible('#nameGate')); await w.until(() => w.page.isVisible('#nameChips .chip'));
  await w.page.click('#nameChips .chip:has-text("דנה לוי")'); await w.page.evaluate(() => fetchCatalog(false)); assert.equal(await w.page.isVisible('#nameGate'), false);
  await w.page.reload({ waitUntil: 'load' }); await w.until(() => w.page.evaluate(() => items.size > 0)); await sleep(300);
  assert.deepEqual([await w.page.isVisible('#nameGate'), await w.page.textContent('#userTag')], [false, 'דנה לוי']); await w.end();
}));
test('no list on the phone: the pass signs nothing', async () => {
  const w = await open('count.html', { ls: me('רן') }); assert.deepEqual(await w.page.evaluate(() => [FreakPass.tagFor('רן'), FreakPass.tagFor('רן', []), !!FreakPass.tagFor('רן', ['רן'])]), ['', '', true]); await w.end();
});
test('count: a refresh of the list while a name is typed at the gate leaves the text and the gate', () => withList(TWO, async () => {
  const w = await open('count.html', { ls: me('דנה') }); await w.until(() => w.page.isVisible('#nameChips .chip')); await w.page.fill('#nameInput', 'נוע');
  await w.page.evaluate(() => fetchCatalog(false)); assert.deepEqual([await w.page.inputValue('#nameInput'), await w.page.isVisible('#nameGate')], ['נוע', true]); await w.end();
}));
test('signed in: both pages lead back to the staff app, and not from the middle of a count; not signed in: no such link in the bars', async () => {
  const w = await open('index.html', { ls: { ...me('רן'), ...SESSION } }); assert.deepEqual([await w.page.isVisible('#app-link'), await w.page.getAttribute('#app-link', 'href')], [true, '/freak-app/']);
  if (process.env.SHOTS) await w.page.screenshot({ path: path.join(process.env.SHOTS, 'till-bar.png') }); await w.end();
  const c = await open('count.html', { ls: me('רן') }); await c.until(() => c.page.isVisible('#appLink')); assert.equal(await c.page.getAttribute('#appLink', 'href'), '/freak-app/');
  await c.until(() => c.page.evaluate(() => items.size > 0)); await c.page.evaluate(() => openItem([...items.values()][0])); await c.page.click('#appLink'); assert.match(c.page.url(), /count\.html$/); await c.end();
  const n = await open('count.html', { ls: { fc2_user: 'רן' } }); assert.equal(await n.page.isVisible('#appLink'), false); await n.end();
  const t = await open('index.html', { ls: SESSION }); assert.equal(await t.page.isVisible('#app-link'), false); await t.end();
});
test('count: opened with no connection and nothing saved: says so, and loads by itself when the connection is back', async () => {
  const w = await open('count.html', { ls: me('רן') }); await w.until(() => w.page.evaluate(() => items.size > 0));
  await w.page.evaluate(() => { items.clear(); Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => window.__on }); window.__on = false; }); w.down = true; await w.page.evaluate(() => fetchCatalog(true));
  assert.match(await w.page.textContent('#catInfo'), /עוד לא נטען בטלפון הזה/); assert.doesNotMatch(await w.page.textContent('#toast'), /העותק שבטלפון/);
  w.down = false; await w.page.evaluate(() => { window.__on = true; window.dispatchEvent(new Event('online')); }); await w.until(() => w.page.evaluate(() => items.size > 0)); assert.match(await w.page.textContent('#catInfo'), /^קטלוג: 1/); await w.end();
});
test('count at 390 px: a name of two words is on one line, whole, and the bar fits', async () => {
  const w = await open('count.html', { ls: me('דנה') }); await w.until(async () => (await w.page.textContent('#userTag')) === 'דנה כהן');
  const m = await w.page.evaluate(() => { const u = document.getElementById('userTag'), b = document.getElementById('topline'); document.getElementById('tasksBadge').textContent = '12'; document.getElementById('progress').textContent = '120 / 340'; return { h: u.getBoundingClientRect().height, cut: u.scrollWidth - u.clientWidth, over: b.scrollWidth - b.clientWidth, bar: b.getBoundingClientRect().height }; });
  if (process.env.SHOTS) await w.page.screenshot({ path: path.join(process.env.SHOTS, 'count-bar.png') });
  assert.ok(m.h < 24 && m.cut <= 0 && m.over <= 0 && m.bar <= 72, JSON.stringify(m)); await w.end();
});
test('report: a correction opens on the signed-in name and is signed; another name is not', async () => {
  const w = await open('report.html', { ls: me('רן') }); assert.equal(await w.page.inputValue('#who'), 'רן'); await w.page.evaluate(() => { staffNames = ['דנה כהן', 'רן']; });
  for (const by of ['רן', 'דנה כהן']) await w.page.evaluate((b) => apiPostRetry({ action: 'fix_tick', event: 'E', item_key: '1', by: b }), by);
  assert.deepEqual(w.posts.map((b) => [b.p, b.signed === true]), [['pass-of-A', true], ['pass-of-A', false]]); await w.end();
});
