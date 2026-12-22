'use strict';
// The real till (index.html) with the one script line added IN MEMORY, in a real browser (headless Edge, one browser, closed at the end).
// The till's server is answered here (no network leaves the PC). Invented names only. Run through the gate:
//   python -X utf8 "<project>\v4\features\ERP-FINISH\second\gate.py" --dir "<clone>" -- node test/tilldoor/run.js page
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { withDoor } = require('./fit.js');
const PW = process.env.PLAYWRIGHT_CORE || 'C:/Users/Chris/AppData/Local/Programs/Python/Python313/Lib/site-packages/playwright/driver/package';
const { chromium } = require(PW);
const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SID = 'S'.repeat(48);
const EVENTS = [{ name: 'ערב ניסוי', start: '2020-01-01', end: '2099-12-31' }];
const ROWS = [['5706569150617', '1001', 'משחק דוגמה', 'משחקים', 50]];
const STAFF = ['דנה כהן', 'רן', 'שי לוי', 'שי רז'];

let server, browser, base, mode = { door: true, doorSrc: null };
test.before(async () => {
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), f = path.join(ROOT, p === '/' ? 'index.html' : p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('none'); return; }
    let body = fs.readFileSync(f);
    if (p === '/index.html' || p === '/') body = mode.door ? withDoor(body.toString('utf8')) : body;
    if (p === '/till-door.js' && mode.doorSrc !== null) body = mode.doorSrc;
    if (p === '/till-door.js' && mode.doorSrc === 404) { res.writeHead(404); res.end('none'); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ channel: 'msedge', headless: true });
});
test.after(async () => { if (browser) await browser.close(); if (server) await new Promise((r) => server.close(r)); });

/** o: ls = localStorage keys set before the page opens; staff = the list the catalog brings (null = no catalog at all); delay = ms the catalog takes; down = nothing answers;
 *  door = false for the page as it is today; width. Returns the page, the requests seen and the sales the server received. */
async function open(o = {}) {
  mode = { door: o.door !== false, doorSrc: o.doorSrc === undefined ? null : o.doorSrc };
  const context = await browser.newContext({ viewport: { width: o.width || 390, height: 844 }, locale: 'he-IL', serviceWorkers: 'block' });
  const seen = [], sales = [];
  await context.addInitScript(([ls, throws]) => {
    if (sessionStorage.getItem('__init')) return; sessionStorage.setItem('__init', '1');
    for (const k of Object.keys(ls)) localStorage.setItem(k, ls[k]);
    if (throws) { const g = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { if (/^freak_app_/.test(k)) throw new Error('closed'); return g.call(this, k); }; }
  }, [o.ls || {}, !!o.throws]);
  await context.route('**/*', async (route) => {
    const req = route.request(), url = req.url();
    if (url.startsWith(base)) return route.fallback();
    seen.push(req.method() + ' ' + url.split('?')[0] + (url.includes('action=') ? '?' + /action=(\w+)/.exec(url)[1] : ''));
    if (o.down || o.staff === null) return route.abort('internetdisconnected');
    if (req.method() === 'GET') {
      if (o.delay) await sleep(o.delay);
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, version: 1, rows: ROWS, staff: o.staff || STAFF, events: EVENTS }) });
    }
    const body = JSON.parse(req.postData() || '{}'); (body.sales || []).forEach((s) => sales.push(s));
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ ok: true, committed: (body.sales || []).map((s) => s.sale_id) }) });
  });
  context.setDefaultTimeout(45000); context.setDefaultNavigationTimeout(90000);
  const page = await context.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#g-staff', { state: 'attached' });
  return { page, context, seen, sales, errors, close: () => context.close() };
}
const me = (name) => ({ freak_app_session: JSON.stringify(SID), freak_app_me: JSON.stringify({ name, manager: false }) });
const catalogCached = (staff) => ({ pos_catalog_v1: JSON.stringify({ version: 1, rows: ROWS, staff, events: EVENTS }) });
const val = (page) => page.$eval('#g-staff', (s) => s.value);
const line = (page) => page.$eval('body', () => { const l = document.getElementById('g-door'); return l && !l.hidden ? l.textContent : ''; });
const wait = (page, fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 15000 });

/** A whole sale at the gate and the selling screen, as a worker does it; returns the sale the till queued. */
async function sellOne(t, pickStaff) {
  const p = t.page;
  if (await p.$eval('#gate', (g) => !g.classList.contains('hide'))) {
    if (pickStaff) await p.selectOption('#g-staff', pickStaff);
    await p.selectOption('#g-event', 'ערב ניסוי');
    await p.click('#g-go');
  }
  await p.fill('#q', '5706569150617'); await p.press('#q', 'Enter');
  await p.click('#i-add'); await p.click('#pay-btn'); await p.click('[data-fill="p-cash"]'); await p.click('#p-done');
  await wait(p, () => JSON.parse(localStorage.getItem('pos_queue_v1') || '[]').length > 0 || document.querySelector('#h-pill')?.textContent.includes('מסונכרן'));
}
async function sold(t) { await sleep(300); return t.sales.length ? t.sales[0] : JSON.parse(await t.page.evaluate(() => localStorage.getItem('pos_queue_v1') || '[]'))[0]; }

test('signed in, the name is in the list: chosen, one line, the gate stays, the sale carries the name', async () => {
  const t = await open({ ls: Object.assign(me('רן'), catalogCached(STAFF)) });
  await wait(t.page, () => document.getElementById('g-staff').value === 'רן');
  assert.equal(await line(t.page), 'השם נבחר לפי הכניסה שלך ב-FREAK צוות. אפשר להחליף.');
  assert.equal(await t.page.$eval('#gate', (g) => g.classList.contains('hide')), false, 'the gate is still the gate: nothing pressed for the worker');
  assert.equal(await t.page.$eval('#g-event', (s) => s.value), '', 'no event chosen for the worker');
  await sellOne(t); assert.equal((await sold(t)).staff, 'רן'); assert.deepEqual(t.errors, []); await t.close();
});
test('the name is in the list once as "name surname": that one is chosen', async () => {
  const t = await open({ ls: Object.assign(me('דנה'), catalogCached(STAFF)) });
  await wait(t.page, () => document.getElementById('g-staff').value === 'דנה כהן'); await sellOne(t); assert.equal((await sold(t)).staff, 'דנה כהן'); await t.close();
});
test('the name is in the list twice: nothing is chosen, the line says so, and a manual pick sells', async () => {
  const t = await open({ ls: Object.assign(me('שי'), catalogCached(STAFF)) });
  await wait(t.page, () => document.getElementById('g-door') && !document.getElementById('g-door').hidden);
  assert.equal(await val(t.page), ''); assert.equal(await line(t.page), 'יש כמה שמות דומים ברשימה. צריך לבחור ידנית.');
  await sellOne(t, 'שי רז'); assert.equal((await sold(t)).staff, 'שי רז'); await t.close();
});
test('the name is not in the list: it is added and chosen', async () => {
  const t = await open({ ls: Object.assign(me('נועם'), catalogCached(STAFF)) });
  await wait(t.page, () => document.getElementById('g-staff').value === 'נועם'); assert.match(await line(t.page), /^השם נבחר/); await sellOne(t); assert.equal((await sold(t)).staff, 'נועם'); await t.close();
});
test('not signed in: the page is exactly as it is today (gate HTML with and without the script, and the same requests)', async () => {
  const withD = await open({ ls: catalogCached(STAFF) }); await wait(withD.page, () => /פריטים/.test(document.getElementById('g-status').textContent));
  const a = await withD.page.$eval('#app', (e) => e.innerHTML), seenA = withD.seen.slice(); await withD.close();
  const without = await open({ door: false, ls: catalogCached(STAFF) }); await wait(without.page, () => /פריטים/.test(document.getElementById('g-status').textContent));
  const b = await without.page.$eval('#app', (e) => e.innerHTML); assert.equal(a, b, 'the same gate'); assert.deepEqual(seenA.filter((x) => !/till-door/.test(x)), without.seen); await without.close();
});
test('signed in: the same requests as today, none of them made by the script (it asks nothing and waits for nothing)', async () => {
  const w = await open({ ls: Object.assign(me('רן'), catalogCached(STAFF)) }); await wait(w.page, () => /פריטים/.test(document.getElementById('g-status').textContent));
  const wo = await open({ door: false, ls: Object.assign(me('רן'), catalogCached(STAFF)) }); await wait(wo.page, () => /פריטים/.test(document.getElementById('g-status').textContent));
  assert.deepEqual(w.seen, wo.seen); assert.ok(w.seen.every((x) => /script\.google\.com/.test(x)), 'only the till\'s own server'); await w.close(); await wo.close();
});
test('the list arrives 3 seconds late: the name is there at once, and becomes the full name when the list brings it', async () => {
  const t = await open({ ls: me('דנה'), delay: 3000 });
  await wait(t.page, () => document.getElementById('g-staff').value === 'דנה', null, 1500);   // before the list: added
  await wait(t.page, () => document.getElementById('g-staff').value === 'דנה כהן', null, 8000);
  await t.close();
});
test('the person picks another name before the list refreshes: it is kept, and no line', async () => {
  const t = await open({ ls: Object.assign(me('דנה'), catalogCached(STAFF)), delay: 2500 });
  await wait(t.page, () => document.getElementById('g-staff').value === 'דנה כהן');
  await t.page.selectOption('#g-staff', 'רן'); assert.equal(await line(t.page), '');
  await sleep(3800);   // the refreshed list has come and the gate was drawn again
  assert.equal(await val(t.page), 'רן'); assert.equal(await line(t.page), ''); await sellOne(t); assert.equal((await sold(t)).staff, 'רן'); await t.close();
});
test('a saved till session with the same name: no bar', async () => {
  const ls = Object.assign(me('רן'), catalogCached(STAFF), { pos_session_v1: JSON.stringify({ staff: 'רן', event: 'ערב ניסוי' }) });
  const t = await open({ ls }); await wait(t.page, () => !document.getElementById('main').classList.contains('hide')); await sleep(300);
  assert.equal(await t.page.$('#g-door-bar:not([hidden])'), null); await t.close();
});
test('a saved till session with another name: the bar, "להשאיר" hides it, the button changes the name at the gate and never starts a sale', async () => {
  const ls = Object.assign(me('רן'), catalogCached(STAFF), { pos_session_v1: JSON.stringify({ staff: 'שי רז', event: 'ערב ניסוי' }) });
  const t = await open({ ls, width: 390 }); await wait(t.page, () => { const b = document.getElementById('g-door-bar'); return b && !b.hidden; });
  assert.equal(await t.page.$eval('#g-door-bar span', (e) => e.textContent), 'הקופה פתוחה על השם שי רז. הכניסה באפליקציה היא של רן.');
  const box = await t.page.$eval('#g-door-sell', (e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }); assert.ok(box[1] >= 44 && box[0] >= 44, 'touch target');
  assert.equal(await t.page.$eval('#g-door-sell', (e) => e.textContent), 'למכור בשם רן');
  assert.equal(await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, 'no sideways scroll at 390');
  await t.page.click('#g-door-sell');
  await wait(t.page, () => !document.getElementById('gate').classList.contains('hide') && document.getElementById('g-staff').value === 'רן');
  assert.deepEqual(JSON.parse(await t.page.evaluate(() => localStorage.getItem('pos_session_v1'))), { staff: 'שי רז', event: 'ערב ניסוי' }, 'the saved session is untouched until the worker presses start');
  assert.equal(await t.page.$eval('#main', (m) => m.classList.contains('hide')), true, 'on the gate, not selling');
  await t.page.click('#g-go'); await wait(t.page, () => document.getElementById('h-staff').textContent === 'רן');
  await sleep(200); assert.equal(await t.page.$('#g-door-bar:not([hidden])'), null, 'same name now: no bar'); await sellOne(t); assert.equal((await sold(t)).staff, 'רן'); await t.close();
  const k = await open({ ls }); await wait(k.page, () => { const b = document.getElementById('g-door-bar'); return b && !b.hidden; });
  await k.page.click('#g-door-keep'); assert.equal(await k.page.$('#g-door-bar:not([hidden])'), null); assert.equal(await k.page.$eval('#h-staff', (e) => e.textContent), 'שי רז'); await k.close();
});
test('the bar with a full cart: the till refuses by itself, nothing changes; a double tap is one press', async () => {
  const ls = Object.assign(me('רן'), catalogCached(STAFF), { pos_session_v1: JSON.stringify({ staff: 'שי רז', event: 'ערב ניסוי' }) });
  const t = await open({ ls }); await wait(t.page, () => { const b = document.getElementById('g-door-bar'); return b && !b.hidden; });
  await t.page.fill('#q', '5706569150617'); await t.page.press('#q', 'Enter'); await t.page.click('#i-add');
  await t.page.evaluate(() => { window.__who = 0; document.getElementById('who-btn').addEventListener('click', () => window.__who++); });
  await t.page.click('#g-door-sell'); await sleep(2400);
  assert.equal(await t.page.$eval('#gate', (g) => g.classList.contains('hide')), true, 'still selling'); assert.equal(await t.page.$eval('#h-staff', (e) => e.textContent), 'שי רז');
  assert.ok(await t.page.$('#g-door-bar:not([hidden])'), 'the bar stays'); assert.equal(await t.page.evaluate(() => window.__who), 1);
  await t.page.click('#cart-clear').catch(() => {}); await t.close();
  const d = await open({ ls }); await wait(d.page, () => { const b = document.getElementById('g-door-bar'); return b && !b.hidden; });
  await d.page.evaluate(() => { window.__who = 0; document.getElementById('who-btn').addEventListener('click', () => window.__who++); });
  await d.page.dblclick('#g-door-sell'); await wait(d.page, () => document.getElementById('g-staff').value === 'רן'); await sleep(300);
  assert.equal(await d.page.evaluate(() => window.__who), 1, 'one press of the till\'s button'); await d.close();
});
test('attack: a bad sign-in value chooses nothing, shows nothing, and the till sells', async () => {
  const bad = [JSON.stringify('רן'), JSON.stringify(['רן']), JSON.stringify({ name: 'א'.repeat(5000) }), JSON.stringify({ name: '<img src=x onerror=alert(1)>' }), '{', JSON.stringify({ name: { a: 1 } })];
  for (const m of bad) {
    const t = await open({ ls: Object.assign({ freak_app_session: JSON.stringify(SID), freak_app_me: m }, catalogCached(STAFF)) });
    await sleep(500); assert.equal(await val(t.page), '', m.slice(0, 30)); assert.equal(await line(t.page), ''); assert.equal(await t.page.$('#g-door-bar:not([hidden])'), null);
    await sellOne(t, 'רן'); assert.equal((await sold(t)).staff, 'רן'); assert.deepEqual(t.errors, []); await t.close();
  }
  const s = await open({ ls: Object.assign(me('רן'), catalogCached(STAFF)), throws: true });
  await sleep(500); assert.equal(await val(s.page), ''); assert.equal(await line(s.page), ''); await sellOne(s, 'רן'); assert.equal((await sold(s)).staff, 'רן'); await s.close();
});
test('BAD SIGNAL FIRST: no signal, a sign-in that expired, a script that fails to load or throws: a sale is never blocked, delayed or lost', async () => {
  const cases = [
    ['no signal at all, signed in', { ls: me('רן'), staff: null, down: true }],
    ['no signal, never signed in', { ls: {}, staff: null, down: true }],
    ['the till server answers after 20 s, signed in (the staff app\'s server is not asked)', { ls: Object.assign(me('רן'), catalogCached(STAFF)), delay: 20000 }],
    ['a session id the staff app no longer honours (expired), the name still on the phone', { ls: Object.assign(me('רן'), catalogCached(STAFF)) }],
    ['the script file is not found', { ls: Object.assign(me('רן'), catalogCached(STAFF)), doorSrc: 404 }],
    ['the script throws as it loads', { ls: Object.assign(me('רן'), catalogCached(STAFF)), doorSrc: 'throw new Error("broken");' }],
    ['storage closed', { ls: catalogCached(STAFF), throws: true }]];
  for (const [what, o] of cases) {
    const t = await open(Object.assign({ ls: {} }, o)); const t0 = Date.now();
    await t.page.selectOption('#g-staff', await t.page.$$eval('#g-staff option', (os) => os.length > 1 ? os[1].value : '')).catch(() => {});
    if (!(await val(t.page))) await t.page.evaluate(() => { const s = document.getElementById('g-staff'); const o = document.createElement('option'); o.value = 'עובד ידני'; o.textContent = 'עובד ידני'; s.appendChild(o); s.value = 'עובד ידני'; });
    await t.page.evaluate(() => { const e = document.getElementById('g-event'); if (!e.value) { const o = document.createElement('option'); o.value = 'ערב ניסוי'; o.textContent = 'ערב ניסוי'; e.appendChild(o); e.value = 'ערב ניסוי'; } });
    await t.page.click('#g-go');
    await t.page.evaluate(() => {});   // the till has its catalog from the phone, or none: type the barcode only when it is there
    const cat = await t.page.evaluate(() => !!localStorage.getItem('pos_catalog_v1'));
    if (cat) { await t.page.fill('#q', '5706569150617'); await t.page.press('#q', 'Enter'); await t.page.click('#i-add'); }
    else { await t.page.fill('#q', 'ידני'); await t.page.press('#q', 'Enter'); await t.page.waitForSelector('#sh-item:not(.hide)').catch(() => {}); await t.page.fill('#i-price', '50').catch(() => {}); await t.page.click('#i-add').catch(() => {}); }
    await t.page.click('#pay-btn'); await t.page.click('[data-fill="p-cash"]'); await t.page.click('#p-done');
    const ms = Date.now() - t0;
    const q = JSON.parse(await t.page.evaluate(() => localStorage.getItem('pos_queue_v1') || '[]')).length + t.sales.length;
    assert.ok(q >= 1, what + ': the sale was not kept'); assert.ok(ms < 8000, what + ': the sale took ' + ms + ' ms');
    assert.equal(t.errors.filter((e) => !/broken/.test(e)).length, 0, what + ': ' + t.errors.join('|')); await t.close();
  }
});
test('1280 px: the gate line and the bar fit, no sideways scroll', async () => {
  const ls = Object.assign(me('רן'), catalogCached(STAFF), { pos_session_v1: JSON.stringify({ staff: 'שי רז', event: 'ערב ניסוי' }) });
  const t = await open({ ls, width: 1280 }); await wait(t.page, () => { const b = document.getElementById('g-door-bar'); return b && !b.hidden; });
  assert.equal(await t.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true);
  const dir = process.env.EVIDENCE_DIR || 'D:/Deasktop/FREAK TLV ERP/v4/features/ERP-FINISH/second/evidence/P-07-tilldoor'; fs.mkdirSync(dir, { recursive: true });
  await t.page.screenshot({ path: path.join(dir, 'bar-1280.png') }); await t.close();
  const m = await open({ ls: Object.assign(me('דנה'), catalogCached(STAFF)) }); await wait(m.page, () => document.getElementById('g-staff').value === 'דנה כהן');
  await m.page.screenshot({ path: path.join(dir, 'gate-390.png') }); await m.close();
});
