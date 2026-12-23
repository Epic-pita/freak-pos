'use strict';
// Who a page asks as: the person signed in to the app, never the code another person left in this browser. The code alone still opens the page.
// The real pages in one headless browser; the servers are answered here, nothing leaves the PC. Every code and session is invented.
//   node --test test/keyorder/order.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'C:/Users/Chris/AppData/Local/Programs/Python/Python313/Lib/site-packages/playwright/driver/package');
const ROOT = path.join(__dirname, '..', '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const A = 'A'.repeat(48), B = 'B'.repeat(48), CODE = 'invented-code-of-another-person', PAGES = ['manage.html', 'numbers.html', 'owner.html', 'event.html', 'board.html', 'home.html'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let server, browser, base;
test.before(async () => {
  server = http.createServer((q, r) => { const f = path.join(ROOT, new URL(q.url, 'http://x').pathname); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(path.basename(f) === 'numbers-logic.js' ? fs.readFileSync(f, 'utf8').replace('var TRN_ON = false', 'var TRN_ON = true') : fs.readFileSync(f)); });   // the numbers page asks the management server only for its tournaments box
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true });
});
test.after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function open(file, ls, hash = '') {
  const w = { got: [], asked: [], loads: 0, hold: null, answer: () => ({ ok: false, error: 'FAILED' }) };
  w.context = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: 'he-IL', serviceWorkers: 'block' });
  await w.context.addInitScript((o) => { if (sessionStorage.getItem('i')) return; sessionStorage.setItem('i', '1'); Object.keys(o).forEach((k) => localStorage.setItem(k, o[k])); }, ls);
  await w.context.route('**/*', async (route) => {
    const q = route.request(); if (q.url().startsWith(base)) return route.fallback();
    const say = (b) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(b) }).catch(() => {});
    if (q.method() !== 'POST') return route.abort();
    const body = JSON.parse(q.postData());
    if (body.a === 'pass') { w.asked.push(body); return say({ ok: true, pass: 'pass-of-' + body.sid[0] }); }
    w.got.push(body); const a = w.answer(body); if (w.hold) await w.hold; return say(a);
  });
  w.page = await w.context.newPage(); w.page.on('load', () => { w.loads++; });
  await w.page.goto(base + '/' + file + hash, { waitUntil: 'load' });
  w.until = async (fn, what) => { const t = Date.now(); while (!(await fn())) { if (Date.now() - t > 8000) throw new Error('waited for ' + (what || fn)); await sleep(50); } };
  w.signIn = (sid) => w.page.evaluate((s) => localStorage.setItem('freak_app_session', JSON.stringify(s)), sid);
  return w;
}
const both = (sid) => ({ l1_key: CODE, freak_app_session: JSON.stringify(sid) });

for (const f of PAGES) {
  test(f + ': a code is stored and a person is signed in: every request is the signed-in person\'s, the code stays where it was', async () => {
    const w = await open(f, both(A)); await w.until(() => w.got.length, 'a request'); await sleep(300);
    assert.equal(JSON.stringify(w.got).includes(CODE), false, 'the code of another person was sent'); assert.ok(w.got.every((b) => b.p === 'pass-of-A'), JSON.stringify(w.got));
    assert.equal(await w.page.evaluate(() => localStorage.getItem('l1_key')), CODE); await w.context.close();
  });
  test(f + ': a code and nobody signed in: the code opens it', async () => {
    const w = await open(f, { l1_key: CODE }); await w.until(() => w.got.length, 'a request'); assert.ok(w.got.every((b) => b.k === CODE && !b.p)); assert.equal(w.asked.length, 0); await w.context.close();
  });
}
for (const f of ['manage.html', 'owner.html', 'board.html', 'home.html']) test(f + ': another person signs in while an answer is on its way: it is thrown away, the page opens again and nothing of it is kept', async () => {
  const w = await open(f, { freak_app_session: JSON.stringify(A) }); await w.until(() => w.got.length, 'a request'); await sleep(200);
  const mark = 'SECRET-OF-A', n = w.got.length; let go; w.hold = new Promise((r) => { go = r; });
  w.answer = (b) => (b.p === 'pass-of-A' ? { ok: true, view: 'owner', at: Date.now(), who: mark, board: { model: { title: mark }, links: {} }, snap: { builtAt: Date.now(), boxes: [], title: mark } } : { ok: false, error: 'FAILED' });
  if (f === 'board.html') await w.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); else await w.page.locator('#refresh').click();
  await w.until(() => w.got.length > n, 'the second request'); const loads = w.loads; await w.signIn(B); w.hold = null; go();
  await w.until(() => w.loads > loads, 'the page to open again'); await w.until(() => w.got.some((b) => b.p === 'pass-of-B'), 'a request of the second person'); await sleep(200);
  assert.equal(await w.page.evaluate((m) => JSON.stringify(localStorage).includes(m) || document.body.innerText.includes(m), mark), false); await w.context.close();
});
test('home.html: what the phone kept for the code is not shown to the person signed in', async () => {
  const w = await open('home.html', { ...both(A), l1_snap_live: JSON.stringify({ ok: true, snap: { builtAt: Date.now(), boxes: [{ id: 'x', title: 'KEPT-FOR-THE-CODE', state: 'ok', items: [] }] } }) });
  await w.until(() => w.got.length, 'a request'); assert.equal((await w.page.innerText('body')).includes('KEPT-FOR-THE-CODE'), false); await w.context.close();
});
for (const f of ['board.html', 'home.html']) test(f + ': a personal link that was opened now is used now', async () => {
  const link = 'invented-code-from-a-link-now', w = await open(f, { freak_app_session: JSON.stringify(A) }, '#k=' + link); await w.until(() => w.got.length, 'a request'); assert.equal(w.got[0].k, link); await w.context.close();
});
test('home.html: a refused code of a link, with a new code saved in another tab: the new one is asked once, no loop', async () => {
  const old = 'invented-code-cancelled-by-now', fresh = 'invented-code-saved-later', w = await open('home.html', {}, '#k=' + old);
  await w.until(() => w.got.length, 'a request'); await sleep(300); const n = w.got.length;
  w.answer = (b) => (b.k === old ? { ok: false, error: 'BAD_KEY' } : { ok: false, error: 'FAILED' });
  await w.page.evaluate((k) => localStorage.setItem('l1_key', k), fresh);
  await w.page.evaluate(() => load()); await sleep(1500);
  const after = w.got.slice(n); assert.ok(after.length <= 4, 'requests: ' + after.length); assert.equal(after[after.length - 1].k, fresh); await w.context.close();
});
