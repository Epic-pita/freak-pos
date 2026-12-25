'use strict';
// A sale at the stall on a computer with a barcode gun: scanning on, the price field, change from cash, moving the sum between the lines. What is checked is what the server
// receives, not only the screen. The real page, invented names, nothing leaves the PC.   node --test test/till/sale.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require(process.env.PLAYWRIGHT_CORE || 'C:/Users/Chris/AppData/Local/Programs/Python/Python313/Lib/site-packages/playwright/driver/package');
const ROOT = path.join(__dirname, '..', '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const A = '7290000000017', B = '7290000000024', FREE = '7290000000031';
const CAT = { version: 1, rows: [[A, '1001', 'משחק דוגמה', 'משחקים', 50], [B, '1002', 'קוביות', 'אביזרים', 23.9], [FREE, '1003', 'בלי מחיר', 'אביזרים', 0]], staff: ['דנה', 'רן'], events: [{ name: 'ערב ניסוי', start: '2020-01-01', end: '2099-12-31' }] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let server, browser, base;
test.before(async () => {
  server = http.createServer((q, r) => { const p = new URL(q.url, 'http://x').pathname, f = path.join(ROOT, p === '/' ? 'index.html' : p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ channel: process.env.BROWSER || 'chrome', headless: true });
});
test.after(async () => { if (browser) await browser.close(); if (server) server.close(); });

async function start(o = {}) {
  const context = await browser.newContext(Object.assign({ viewport: { width: 1568, height: 760 }, locale: 'he-IL', serviceWorkers: 'block' }, o)), sales = [], errors = [];
  await context.addInitScript((c) => localStorage.setItem('pos_catalog_v1', c), JSON.stringify(CAT));
  await context.route('**/*', async (route) => {
    const q = route.request(); if (q.url().startsWith(base)) return route.fallback();
    const b = JSON.parse(q.postData() || '{}'); (b.sales || []).forEach((s) => sales.push(s));
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(q.method() === 'GET' ? Object.assign({ ok: true }, CAT) : { ok: true, committed: (b.sales || []).map((s) => s.sale_id) }) });
  });
  const p = await context.newPage(); p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(base + '/'); await p.selectOption('#g-staff', 'דנה');
  if (await p.isVisible('#g-event')) await p.selectOption('#g-event', 'ערב ניסוי'); else await p.click('#g-evs button');
  await p.click('#g-go');
  return { p, sales, errors, gun: async (code) => { await p.keyboard.type(code); await p.keyboard.press('Enter'); await sleep(320); }, cart: () => p.$$eval('#cart .line', (l) => l.map((e) => e.innerText.replace(/\s+/g, ' ').trim())), focus: () => p.evaluate(() => document.activeElement.id),
    done: async () => { await p.click('#p-done'); for (let i = 0; i < 40 && !sales.length; i++) await sleep(50); return sales[0]; }, close: () => context.close() };
}

test('the gun works from the first moment, one item after the other, with no mouse', async () => {
  const t = await start(); assert.equal(await t.focus(), 'q');
  await t.gun(A); assert.equal(await t.p.isVisible('#sh-item'), true); assert.equal((await t.cart()).filter((x) => /משחק/.test(x)).length, 0);
  await t.gun(B); assert.equal((await t.cart()).length, 1); assert.match((await t.cart())[0], /משחק דוגמה/);       // the first went in, the second is open
  await t.p.keyboard.press('Enter'); await sleep(50); assert.equal((await t.cart()).length, 2); assert.equal(await t.p.isVisible('#sh-item'), false); assert.equal(await t.focus(), 'q');
  assert.equal(await t.p.textContent('#t-total'), '₪73.90'); assert.equal((await t.p.textContent('#cart-n')).trim(), '· 2');
  await t.p.click('#cart [data-rm="0"]'); assert.equal(await t.focus(), 'q'); assert.deepEqual(t.errors, []); await t.close();
});

test('Enter twice from the gun does not add by itself', async () => {
  const t = await start(); await t.p.keyboard.type(A); await t.p.keyboard.press('Enter'); await t.p.keyboard.press('Enter'); await sleep(60);
  assert.equal(await t.p.isVisible('#sh-item'), true); assert.equal((await t.cart()).filter((x) => /משחק/.test(x)).length, 0); await t.close();
});

test('a barcode is never a price, nor a quantity; text that was left does not join the scan', async () => {
  const t = await start(); await t.gun('7299999999999'); await sleep(200); assert.equal(await t.focus(), 'i-price');
  await t.gun(A); assert.equal(await t.p.isVisible('#sh-item'), true); assert.equal(await t.p.inputValue('#i-price'), ''); assert.equal(await t.p.textContent('#t-total'), '₪0');
  await t.p.fill('#i-price', '30'); await t.p.keyboard.press('Enter'); assert.equal(await t.p.textContent('#t-total'), '₪30');
  await t.p.fill('#q', 'משחקי'); await t.gun(B); assert.match(await t.p.textContent('#i-name'), /קוביות/);
  await t.p.focus('#i-qty'); await t.p.fill('#i-qty', A); await t.p.keyboard.press('Enter'); assert.equal(await t.p.textContent('#t-total'), '₪30'); assert.equal(await t.p.inputValue('#i-qty'), '1');
  await t.close();
});

test('the gun types into a field that already holds something: never a price, a quantity or a payment, and the next item is not lost in silence', async () => {
  for (const [typed, code] of [['25.5', A], ['8.9', A], ['9.5', '96385074'], ['25', A]]) { const t = await start(); await t.gun('7299999999999'); await sleep(200); await t.p.fill('#i-price', typed); await t.gun(code);
    assert.equal(await t.p.textContent('#t-total'), '₪0', typed); assert.equal(await t.p.isVisible('#sh-item'), true); assert.equal(await t.p.inputValue('#i-price'), ''); assert.match(await t.p.textContent('.toast'), /ברקוד/); await t.close(); }
  const t = await start(); await t.gun(A); await t.p.fill('#i-price', '45.5'); await t.p.focus('#i-price'); await t.p.press('#i-price', 'End'); await t.gun(B); assert.equal(await t.p.textContent('#t-total'), '₪0');
  await t.p.fill('#i-price', '45.5'); await t.p.fill('#i-qty', '12'); await t.p.press('#i-qty', 'End'); await t.gun(B); assert.equal(await t.p.textContent('#t-total'), '₪0'); await t.p.click('#i-add'); assert.equal(await t.p.textContent('#t-total'), '₪45.50');
  await t.p.click('#pay-btn'); await t.p.fill('#p-cash', '100'); await t.p.press('#p-cash', 'End'); await t.gun(A); assert.equal(await t.p.isEnabled('#p-done'), false); assert.match(await t.p.textContent('#remain'), /ברקוד/); await t.close();
});

test('an item that was opened from the search: the gun goes on from there', async () => {
  const t = await start(); await t.p.fill('#q', 'משחק'); await t.p.click('#results [data-hit]'); assert.equal(await t.focus(), 'q'); await sleep(300); await t.gun(B); assert.match((await t.cart())[0], /משחק דוגמה/); assert.match(await t.p.textContent('#i-name'), /קוביות/); await t.close();
});

test('an item with no price waits for one, also when the gun goes on', async () => {
  const t = await start(); await t.gun(FREE); await t.p.focus('#q'); await t.gun(A);
  assert.match(await t.p.textContent('#i-name'), /בלי מחיר/); assert.equal((await t.cart()).filter((x) => /משחק|בלי/.test(x)).length, 0); await t.close();
});

test('a customer who gives more cash: what goes back is said, and the sale holds the cash that stays', async () => {
  const t = await start(); await t.gun(A); await t.gun(B); await t.p.keyboard.press('Enter'); await t.p.click('#pay-btn');
  await t.p.fill('#p-cash', '100'); assert.equal(await t.p.textContent('#remain'), 'להחזיר ללקוח ₪26.10'); assert.equal(await t.p.isEnabled('#p-done'), true);
  const s = await t.done(); assert.deepEqual([s.pay_cash, s.pay_card, s.pay_other], [73.9, 0, 0]); await t.close();
});

test('part on the card and more cash than is left: the change comes from the cash alone', async () => {
  const t = await start(); await t.gun(A); await t.gun(B); await t.p.keyboard.press('Enter'); await t.p.click('#pay-btn');
  await t.p.fill('#p-card', '50'); await t.p.fill('#p-cash', '50'); assert.equal(await t.p.textContent('#remain'), 'להחזיר ללקוח ₪26.10');
  const s = await t.done(); assert.deepEqual([s.pay_cash, s.pay_card, s.pay_other], [23.9, 50, 0]); await t.close();
});

test('too much on the card, or cash on top of a card that covers it all, is not a payment', async () => {
  const t = await start(); await t.gun(A); await t.p.keyboard.press('Enter'); await t.p.click('#pay-btn');
  for (const [cash, card, other] of [['0', '60', '0'], ['20', '50', '0'], ['5', '0', '60'], ['70', '-20', '0'], ['200', '-10', '0']]) {
    await t.p.fill('#p-cash', cash); await t.p.fill('#p-card', card); await t.p.fill('#p-other', other); if (other !== '0') await t.p.fill('#p-note', 'ביט');
    assert.equal(await t.p.isEnabled('#p-done'), false, [cash, card, other].join()); }
  await t.close();
});

test('"היתרה" moves the whole sum from the one line that holds it, and leaves a split alone', async () => {
  const t = await start(); await t.gun(A); await t.p.keyboard.press('Enter'); await t.p.click('#pay-btn'); const v = async () => [await t.p.inputValue('#p-cash'), await t.p.inputValue('#p-card'), await t.p.inputValue('#p-other')];
  await t.p.click('[data-fill="p-cash"]'); assert.deepEqual(await v(), ['50', '0', '0']);
  await t.p.click('[data-fill="p-card"]'); assert.deepEqual(await v(), ['0', '50', '0']);
  await t.p.fill('#p-card', '20'); await t.p.click('[data-fill="p-cash"]'); assert.deepEqual(await v(), ['30', '20', '0']);
  await t.p.click('[data-fill="p-other"]'); assert.deepEqual(await v(), ['30', '20', '0'], 'a split is not wiped');
  await t.p.fill('#p-cash', '0'); await t.p.fill('#p-card', '0'); await t.p.click('[data-fill="p-other"]'); assert.equal(await t.p.isEnabled('#p-done'), false); await t.p.click('[data-pnote="ביט"]'); assert.equal(await t.p.isEnabled('#p-done'), true);
  await t.p.click('[data-fill="p-card"]'); const s = await t.done(); assert.deepEqual([s.pay_cash, s.pay_card, s.pay_other, s.pay_other_note], [0, 50, 0, '']); await t.close();
});

test('a phone: the field does not take the focus by itself (its keyboard would open)', async () => {
  const t = await start({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); assert.notEqual(await t.focus(), 'q'); await t.close();
});

test('a computer with the camera open: the results stand above the picture', async () => {
  const t = await start(); await t.p.evaluate(() => { document.getElementById('cam-wrap').classList.remove('hide'); document.getElementById('reader').style.height = '400px'; });
  await t.p.fill('#q', 'משחק'); const y = (q) => t.p.$eval(q, (e) => e.getBoundingClientRect().top); assert.ok(await y('#results .line') < await y('#reader')); await t.close();
});
