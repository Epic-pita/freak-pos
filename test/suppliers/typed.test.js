'use strict';
// suppliers.html: what was typed for one product and not saved never reaches another product and never disappears without a word.
// The real page in one headless browser; the server is answered here and nothing leaves the machine. Invented products.
//   node --test test/suppliers/typed.test.js        (ROOT=<folder> tries another copy of the pages, for example the live one)
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('../browser.js');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..', '..')), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), W = Number(process.env.WIDTH) || 390;
const offers = [{ s: 'ספק א', ils: 10, lead: 7 }, { s: 'ספק ב', ils: 12, lead: 9 }];
const row = (kind, code, name, sup, d) => ({ kind, key: kind + '|' + code + (kind === 'out' || kind === 'noprice' ? '|' + sup : ''), code, name, sup, rank: 1, d: { stock: 1, vel: 1, ...d } });
const ROWS = () => [
  row('order', '101', 'משחק ראשון', 'ספק א', { sug: 5, rec: 'ספק א', offers }), row('order', '102', 'משחק שני', 'ספק ב', { sug: 3, rec: 'ספק ב', offers }),
  row('noprice', '201', 'קוביות ראשונות', 'ספק א', { eff: 'ספק א' }), row('noprice', '202', 'קוביות שניות', 'ספק ב', { eff: 'ספק ב' }),
  row('nosup', '301', 'מגש ראשון', '', { guess: '' }), row('nosup', '302', 'מגש שני', '', { guess: '' }),
  row('out', '401', 'קלפים ראשונים', 'ספק א', { out: 'ספק א', outLabel: 'אזל' }), row('out', '402', 'קלפים שניים', 'ספק ב', { out: 'ספק ב', outLabel: 'אזל' }),
  row('snack', '501', 'חטיף ראשון', 'ספק ג', { opts: [{ name: 'קרטון גדול', text: 'קרטון גדול #1', price: 40 }, { name: 'קרטון קטן', text: 'קרטון קטן #2', price: 20 }] }), row('snack', '502', 'חטיף שני', 'ספק ג', { opts: [{ name: 'קרטון אחר', text: 'קרטון אחר #3', price: 30 }] }) ];
let server, browser, base;
test.before(async () => {
  server = http.createServer((q, r) => { const f = path.join(ROOT, new URL(q.url, 'http://x').pathname); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port;
  browser = await chromium.launch({ channel: 'msedge', headless: true });
});
test.after(async () => { if (browser) await browser.close(); if (server) server.close(); });

/** w.rows: the list as the server holds it; w.reply: what it says to an answer; w.who: whose key it is */
async function open(tab) {
  const w = { rows: ROWS(), who: 'מנהל', reply: { ok: true, result: 'written' }, saved: [], reads: 0, errors: [], n: 1 };
  w.context = await browser.newContext({ viewport: { width: W, height: 844 }, locale: 'he-IL', serviceWorkers: 'block' });
  await w.context.addInitScript((t) => { if (!localStorage.getItem('fs_key')) { localStorage.setItem('fs_key', 'k'.repeat(30)); localStorage.setItem('fs_tab', t); } }, tab);
  await w.context.route('**/*', async (route) => {
    const q = route.request(); if (q.url().startsWith(base)) return route.fallback();
    if (q.method() !== 'POST') return route.abort();
    const b = JSON.parse(q.postData()), say = (x) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(x) });
    if (b.action === 'tasks') { w.reads++; return say({ ok: true, who: w.who, at: new Date().toISOString(), stamp: 's' + w.n++, rows: w.rows, overlay: { p: {}, real: {}, snack: {} }, basket: { sups: [], lines: [] }, transit: [], answers: {}, lost: [], sent: {}, suppliers: ['ספק א', 'ספק ב'], lead: {} }); }
    if (b.action === 'answer') { if (w.reply === 'down') return route.abort(); w.saved.push(b); return say(w.reply); }
    return say({ ok: true });
  });
  w.page = await w.context.newPage(); w.page.on('pageerror', (e) => w.errors.push(String(e)));
  await w.page.goto(base + '/suppliers.html', { waitUntil: 'load' });
  w.until = async (fn, ms = 12000) => { const t = Date.now(); while (!(await fn())) { if (Date.now() - t > ms) throw new Error('waited for ' + fn); await sleep(40); } };
  await w.until(() => w.page.evaluate(() => !!(db && lastOk)));
  w.act = (code, act) => w.page.click(`[data-key*="|${code}"] [data-act="${act}"]`);
  w.val = (id) => w.page.$eval('#' + id, (e) => e.value);
  w.text = (sel) => w.page.$eval(sel, (e) => e.textContent);
  w.refresh = async () => { const n = w.reads; await w.page.evaluate(() => load(false)); assert.ok(w.reads > n); };
  w.shot = async (n) => { if (process.env.SHOTS) await w.page.screenshot({ path: path.join(process.env.SHOTS, n + '-' + W + '.png') }); };
  w.end = async () => { assert.deepEqual(w.errors, []); assert.ok(await w.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll'); await w.context.close(); };
  return w;
}
const put = (w, id, v) => (['edSup', 'edCur', 'edSrc'].includes(id) ? w.page.selectOption('#' + id, v) : w.page.fill('#' + id, v));

// every field, in each editor that has it: typed on the first product, then the second is opened, then the first again
for (const [name, tab, a, b, act, id, v, clean] of [
  ['price', 'noprice', '201', '202', 'npedit', 'edPrice', '12.5', ''], ['currency', 'noprice', '201', '202', 'npedit', 'edCur', '€', '₪'],
  ['source', 'noprice', '201', '202', 'npedit', 'edSrc', 'מחירון', 'חשבונית'], ['note of a price', 'noprice', '201', '202', 'npedit', 'edNote', 'קופסה של 24', ''],
  ['quantity', 'order', '101', '102', 'ordedit', 'edQty', '77', '3'], ['supplier of an order', 'order', '101', '102', 'ordedit', 'edSup', 'ICO', 'ספק ב'],
  ['note of an order', 'order', '101', '102', 'ordedit', 'edNote', 'רק אם יש', ''],
  ['supplier of a product without one', 'nosup', '301', '302', 'nsother', 'edSup', 'ICO', ''], ['note of a supplier', 'nosup', '301', '302', 'nsother', 'edNote', 'נקנה ביריד', ''],
  ['another supplier when it ran out', 'out', '401', '402', 'outother', 'edSup', 'ICO', ''] ]) {
  test(name + ': does not go over to the next product and comes back with its own', async () => {
    const w = await open(tab); await w.act(a, act); await put(w, id, v);
    await w.act(b, act); assert.equal(await w.val(id), clean, 'the second product opens clean');
    const top = await w.text('#banners'); assert.match(top, /עוד לא נשמר/); assert.ok(top.includes(v) && top.includes(w.rows.find((r) => r.code === a).name), top);
    await w.act(a, act); assert.equal(await w.val(id), v, 'the first one has it again');
    assert.match(await w.text('.editor'), /עוד לא נשמר/); assert.equal(w.saved.length, 0); await w.end();
  });
}

test('units in a carton: stay with the option they were typed for, and with their product', async () => {
  const w = await open('snack'), pick = (code, i) => w.page.click(`[data-key="snack|${code}"] [data-i="${i}"]`);
  await pick('501', 0); await put(w, 'edUnits', '24'); await pick('501', 1); assert.equal(await w.val('edUnits'), '');
  await pick('502', 0); assert.equal(await w.val('edUnits'), ''); await pick('501', 0); assert.equal(await w.val('edUnits'), '24'); await w.end();
});

test('the next product is saved with its own values only, also of another supplier; the first still waits', async () => {
  const w = await open('noprice'); await w.act('201', 'npedit'); await put(w, 'edPrice', '12.5'); await put(w, 'edCur', '€'); await put(w, 'edNote', 'של הראשון'); await w.shot('1-typed');
  await w.act('202', 'npedit'); await w.shot('2-next-product'); await put(w, 'edPrice', '7'); await w.act('202', 'npsave'); await w.until(() => w.saved.length, 15000);
  assert.deepEqual([w.saved[0].key, w.saved[0].value, w.saved[0].note], ['noprice|202|ספק ב', { price: 7, cur: '₪', src: 'חשבונית', sup: 'ספק ב', name: 'קוביות שניות' }, '']);
  await w.act('201', 'npedit'); assert.deepEqual([await w.val('edPrice'), await w.val('edCur'), await w.val('edNote')], ['12.5', '€', 'של הראשון']); await w.shot('3-first-again');
  await w.act('201', 'npsave'); await w.until(() => w.saved.length > 1, 15000);
  assert.deepEqual([w.saved[1].key, w.saved[1].value.price, w.saved[1].value.cur, w.saved[1].note], ['noprice|201|ספק א', 12.5, '€', 'של הראשון']);
  assert.doesNotMatch(await w.text('#banners'), /עוד לא נשמר/, 'saved, so nothing waits'); await w.page.reload(); await w.until(() => w.page.evaluate(() => !!lastOk)); assert.doesNotMatch(await w.text('#banners'), /עוד לא נשמר/); await w.end();
});

test('the list comes again while something is typed: it stays, the hand stays in the field, with no new line', async () => {
  const w = await open('order'); await w.act('101', 'ordedit'); await put(w, 'edNote', 'חצי משפט'); await w.refresh(); await w.refresh();
  assert.deepEqual([await w.val('edNote'), await w.val('edQty'), await w.page.evaluate(() => document.activeElement.id)], ['חצי משפט', '5', 'edNote']);
  assert.doesNotMatch(await w.text('#app'), /עוד לא נשמר/); await w.end();
});

test('the list comes with another suggestion while the editor is open: the number on the screen does not change under the hand', async () => {
  const w = await open('order'); await w.act('101', 'ordedit'); w.rows[0].d.sug = 9; await w.refresh(); assert.equal(await w.val('edQty'), '5'); await w.end();
});

test('close and open the same product, another tab, a search: it is said, and it comes back', async () => {
  const w = await open('order'); await w.act('101', 'ordedit'); await put(w, 'edQty', '8'); await w.act('101', 'edclose');
  assert.match(await w.text('#toastMsg'), /משחק ראשון.*עוד לא נשמר/); assert.equal(await w.page.isVisible('#toast'), true); assert.match(await w.text('#banners'), /כמות 8/);
  await w.page.click('[data-tab="noprice"]'); assert.match(await w.text('#banners'), /משחק ראשון \(להזמין\): כמות 8/); await w.page.click('[data-tab="order"]');
  await w.act('101', 'ordedit'); assert.equal(await w.val('edQty'), '8');
  await w.page.fill('#q', 'שני'); await w.until(async () => !(await w.page.$('.editor'))); assert.match(await w.text('#banners'), /כמות 8/);
  await w.page.fill('#q', ''); await w.until(() => w.page.$('.editor')); assert.equal(await w.val('edQty'), '8'); await w.end();
});

test('opened and closed with nothing typed, or typed back to what it was: no word and nothing waits', async () => {
  const w = await open('order'); await w.act('101', 'ordedit'); await w.act('101', 'edclose'); await w.act('101', 'ordedit'); await put(w, 'edQty', '6'); await put(w, 'edQty', '5'); await w.act('102', 'ordedit');
  assert.doesNotMatch(await w.text('#app'), /עוד לא נשמר/); assert.equal(await w.page.isVisible('#toast'), false); await w.end();
});

test('a reload: it is said at the top, and it comes back', async () => {
  const w = await open('noprice'); await w.act('201', 'npedit'); await put(w, 'edPrice', '12.5'); await w.page.reload(); await w.until(() => w.page.evaluate(() => !!lastOk));
  assert.match(await w.text('#banners'), /קוביות ראשונות \(בלי מחיר\): מחיר 12.5/); await w.shot('4-after-reload'); await w.act('201', 'npedit'); assert.equal(await w.val('edPrice'), '12.5'); await w.end();
});

test('another person with a key of their own in the same tab does not see it; the first one gets it back', async () => {
  const w = await open('noprice'); await w.act('201', 'npedit'); await put(w, 'edPrice', '12.5'); w.who = 'עובדת'; await w.page.reload(); await w.until(() => w.page.evaluate(() => !!lastOk));
  assert.doesNotMatch(await w.text('#app'), /עוד לא נשמר/); await w.act('201', 'npedit'); assert.equal(await w.val('edPrice'), ''); await put(w, 'edPrice', '3');
  w.who = 'מנהל'; await w.page.reload(); await w.until(() => w.page.evaluate(() => !!lastOk)); await w.act('201', 'npedit'); assert.equal(await w.val('edPrice'), '12.5'); await w.end();
});

test('the task left the list while it was typed: the text is at the top, and can be deleted and taken back', async () => {
  const w = await open('noprice'); await w.act('201', 'npedit'); await put(w, 'edPrice', '12.5'); await put(w, 'edNote', 'חשוב'); w.rows = w.rows.filter((r) => r.code !== '201'); await w.refresh();
  assert.match(await w.text('#banners'), /קוביות ראשונות \(המשימה כבר לא ברשימה\): מחיר 12.5 · הערה חשוב/); await w.shot('5-task-gone');
  await w.page.click('[data-forget]'); assert.doesNotMatch(await w.text('#banners'), /12.5/); await w.page.click('#toastUndo'); assert.match(await w.text('#banners'), /12.5/); await w.end();
});

test('a value the page refuses stays in the editor; a save the server refuses is in the red list with its number', async () => {
  const w = await open('noprice'); await w.act('201', 'npedit'); await put(w, 'edNote', 'רק הערה'); await w.act('201', 'npsave'); assert.match(await w.text('#toastMsg'), /לא תקין/); await w.refresh(); assert.equal(await w.val('edNote'), 'רק הערה');
  w.reply = { ok: false, error: 'bad price' }; await put(w, 'edPrice', '12.5'); await w.act('201', 'npsave'); await w.until(() => w.page.isVisible('#failedBox'), 15000);
  assert.match(await w.text('#failedBox'), /12.5[^]*רק הערה/); assert.doesNotMatch(await w.text('#banners'), /עוד לא נשמר/); await w.act('202', 'npedit'); assert.equal(await w.val('edPrice'), ''); await w.end();
});

test('no network at the save: the answer waits in the queue and arrives once; the phone cannot keep it: the text is still said as not saved', async () => {
  const w = await open('order'); w.reply = 'down'; await w.act('101', 'ordedit'); await put(w, 'edQty', '8'); await w.act('101', 'ordsave'); await sleep(300); assert.equal(await w.text('#queueBadge'), '1');
  assert.doesNotMatch(await w.text('#banners'), /עוד לא נשמר/); w.reply = { ok: true, result: 'written' }; await w.until(() => w.saved.length, 15000); await sleep(600); assert.deepEqual(w.saved.map((b) => b.value.qty), [8]);
  await w.page.evaluate(() => { window.qPut = () => Promise.reject(new Error('full')); }); await w.act('102', 'ordedit'); await put(w, 'edQty', '9'); await w.act('102', 'ordsave'); await w.refresh();
  assert.match(await w.text('#banners'), /משחק שני \(להזמין\): כמות 9/); w.errors = w.errors.filter((e) => !/full/.test(e)); await w.end();
});
