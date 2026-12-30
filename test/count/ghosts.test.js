'use strict';
// The ghost cards in the year-end count (v3.8.6): in neither list and in no number until one is counted, still scanned and counted like any product. The server is
// answered here, nothing leaves the machine, the products are invented.
//   node --test test/count/ghosts.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('../browser.js');
const ROOT = path.join(__dirname, '..', '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
// [code, barcode, name, dept, price, caspitQty, caspitAt, computed, status, ...]
const P = (c, name, till, level, status) => [c, '72900000000' + c, name, 'משחקים', 10, till, '30/12/2026 06:20', level, status, '', '', '', ''];
const ROWS = [P('11', 'רגיל אחד', 3, 3, 'תואם'), P('12', 'רגיל שני', 2, 2, 'תואם'), P('13', 'רק בקופה רגיל', 4, null, ''), P('21', 'רפאים במעקב', 6, 0, 'פער'), P('22', 'רפאים בקופה', 9, null, ''), P('23', 'רפאים בקופה שני', 1, null, '')];
const YEAR = { id: '2026', open: true, at: '2026-12-25T08:00:00.000Z', closed: '' };
let server, browser, base, S;
const answer = q => {
  S.asked[q.action] = (S.asked[q.action] || 0) + 1;
  if (q.action === 'catalog') return { ok: true, rows: ROWS, latest: {}, lookups: { 'צוות': ['נועה'], 'מיקומים': ['תצוגה', 'מחסן'] }, tasks: {}, year: YEAR };
  if (q.action === 'year') return { ok: true, year: YEAR, cat: '', from: 0, next: S.rows.length, rows: S.rows };
  if (q.action === 'report') return S.report === 'down' ? { ok: false, error: 'x' } : { ok: true, ghosts: { present: true, rows: S.report.map(code => ({ code })) } };
  if (q.action === 'yearSave') { const done = {}; q.saves.forEach(s => { done[s.uuid] = ''; s.pieces.forEach((p, i) => { const id = s.uuid + '.' + i; if (!S.rows.some(r => r[0] === id)) S.rows.push([id, s.scanTime, s.year, s.user || '', p.code, p.barcode, p.name, p.loc, p.qty, '', '', p.rep.join(' '), p.seen.join(' ')]); }); }); return { ok: true, done }; }
  return { ok: true, rows: [], stamp: '1' };
};
test.before(async () => {
  server = http.createServer((q, r) => { const f = path.join(ROOT, new URL(q.url, 'http://x').pathname); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); base = 'http://127.0.0.1:' + server.address().port; browser = await chromium.launch();
});
test.after(async () => { await browser.close(); server.close(); });
test.beforeEach(() => { S = { rows: [], asked: {}, report: ['21', '22', '23'] }; });
async function phone(kept) {
  const c = await browser.newContext({ serviceWorkers: 'block' }), p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(String(e)));
  await c.route(u => u.hostname !== '127.0.0.1', async t => { const q = t.request(), body = q.method() === 'POST' ? JSON.parse(q.postData()) : Object.fromEntries(new URL(q.url()).searchParams); await t.fulfill({ status: 200, headers: { 'Access-Control-Allow-Origin': '*' }, contentType: 'application/json', body: JSON.stringify(answer(body)) }); });
  await c.addInitScript(k => { if (!localStorage.getItem('fc2_user')) { localStorage.setItem('fc2_user', 'נועה'); localStorage.setItem('fc2_yearOn', '2026'); for (const x in k) localStorage.setItem(x, k[x]); } }, kept || {});
  return p;
}
const open = async (p, note) => { await p.goto(base + '/count.html'); await p.waitForFunction(() => typeof items !== 'undefined' && items.size && yearOn()); if (!note) await p.waitForFunction(() => yearGhosts); };
const see = p => p.evaluate(() => { const o = {}; for (const t of ['left', 'till', 'done']) { openYearList(t); o[t] = [...document.querySelectorAll('#yearList .nm')].map(x => x.textContent); } openYearList('left'); return { ...o, tabs: [...document.querySelectorAll('#yearTabs button')].map(x => x.textContent), bar: document.getElementById('progress').textContent, note: !document.getElementById('yearGhostNote').classList.contains('hide') }; });

test('a ghost is in neither list and in no number', async () => {
  const p = await phone(); await open(p); const s = await see(p);
  assert.deepEqual([s.left, s.till, s.tabs[0], s.tabs[3], s.bar, s.note], [['רגיל אחד', 'רגיל שני'], ['רק בקופה רגיל'], 'לא נספרו 2', 'רק בקופה 1', '0 / 2', false]);
  assert.deepEqual(p.errors, []);
});
test('a ghost that is found is searched, scanned, counted and corrected like any product', async () => {
  const p = await phone(); await open(p);
  assert.equal(await p.evaluate(() => byBarcode.get('7290000000022').code), '22');
  assert.deepEqual(await p.evaluate(() => { openSearch(); document.getElementById('searchInput').value = 'רפאים'; runSearch(); const n = document.querySelectorAll('#searchList .nm').length; closeSearch(); return n; }), 3);
  await p.evaluate(async () => { const it = items.get('21'); await yearSend([yearPiece(it, 'תצוגה', 5)]); await yearSend([yearPiece(items.get('22'), 'מחסן', 2)]); });
  let s = await see(p); assert.deepEqual([s.done, s.tabs[0], s.bar], [['רפאים במעקב', 'רפאים בקופה'], 'לא נספרו 2', '1 / 3']);
  await p.waitForFunction(() => yearMine.length === 0 || (sync(), yearPull(), false), null, { polling: 300 });
  assert.equal(S.rows.length, 2);
  await p.evaluate(async () => { const f = yearSum['21'].pieces[0]; await yearSend([yearPiece(items.get('21'), 'תצוגה', null, [f.id])]); });   // the count of it is taken back: a ghost again
  s = await see(p); assert.deepEqual([s.done, s.left, s.bar], [['רפאים בקופה'], ['רגיל אחד', 'רגיל שני'], '0 / 2']);
  assert.deepEqual(p.errors, []);
});
test('the ghosts could not be read: the lists stay whole and say so; a kept copy is used', async () => {
  S.report = 'down'; let p = await phone(); await open(p, true); await p.waitForTimeout(500); let s = await see(p);
  assert.deepEqual([s.left.length, s.till.length, s.note], [3, 3, true]);
  p = await phone({ fc2_yearGhosts: '["21","22","23"]' }); await open(p); s = await see(p); assert.deepEqual([s.left.length, s.till.length, s.note], [2, 1, false]);
  S.report = []; await p.evaluate(async () => { yearGhostsAt = 0; await yearGhostsPull(); }); assert.equal(await p.evaluate(() => yearGhosts.size), 3);   // an empty tab, as in the middle of a rewrite, wipes nothing
  S.report = ['21', '22']; await p.evaluate(async () => { yearGhostsAt = 0; await yearGhostsPull(); }); s = await see(p); assert.deepEqual(s.till, ['רפאים בקופה שני', 'רק בקופה רגיל']);   // the morning's new list
  assert.deepEqual(p.errors, []);
});
test('a phone in the ordinary count does not ask for the ghosts', async () => {
  const p = await phone({ fc2_yearOn: '-2026' }); await p.goto(base + '/count.html'); await p.waitForFunction(() => typeof items !== 'undefined' && items.size && yearInfo); await p.waitForTimeout(500);
  assert.equal(S.asked.report, undefined);
});
test("the count's own page: the same numbers, and a found ghost is on the paper", async () => {
  S.rows = [['aaaaaaaa-1.0', '2026-12-30T10:00:00.000Z', '2026', 'נועה', '22', '', 'רפאים בקופה', 'מחסן', 2, '', '', '', '']];
  const p = await phone(), nums = () => p.evaluate(() => [...document.querySelectorAll('#nums b')].map(x => x.textContent));
  await p.goto(base + '/count-year.html'); await p.waitForFunction(() => document.querySelectorAll('#nums b').length && !/הרפאים/.test(document.getElementById('notes').textContent));
  assert.deepEqual(await nums(), ['0 / 2', '2', '0', '2', '1']); assert.match(await p.textContent('#doc'), /רפאים בקופה/); assert.match(await p.textContent('#doc h1'), /טיוטה/);
  S.report = 'down'; await p.reload(); await p.waitForFunction(() => /רשימת הרפאים עוד לא נטענה/.test(document.getElementById('notes').textContent)); assert.deepEqual((await nums()).slice(0, 2), ['0 / 3', '3']);
  assert.deepEqual(p.errors, []);
});
