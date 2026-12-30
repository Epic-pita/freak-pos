'use strict';
// The ghost cards in the year-end count (v3.8.6): in neither list and in no number until one is counted, still scanned and counted like any product. The server is
// answered here, nothing leaves the machine, the products are invented.
//   node --test test/count/ghosts.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const { chromium } = require('../browser.js');
const ROOT = path.join(__dirname, '..', '..'), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
// [code, barcode, name, dept, price, caspitQty, caspitAt, computed, status, ...]
const P = (c, name, till, level, status) => [c, '72900000000' + c, name, 'משחקים', 10, till, '30/12/2026 06:20', level, status, '', '', '', ''];
const ROWS = [P('11', 'רגיל אחד', 3, 3, 'תואם'), P('12', 'רגיל שני', 2, 2, 'תואם'), P('13', 'רק בקופה רגיל', 4, null, ''), P('21', 'רפאים במעקב', 6, 0, 'פער'), P('22', 'רפאים בקופה', 9, null, ''), P('23', 'רפאים בקופה שני', 1, null, ''),
  P('31', "קלף בודד מג'יק - 25₪", 488, null, ''), P('32', 'קלף בודד יוגיהו', -5, null, ''), P('33', 'מגן לקלף בודד', 2, 2, 'תואם')];
const SINGLES = ROWS.splice(6);   // only the test of the singles has them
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
  S.report = 'down'; let p = await phone(); await open(p, true); await p.waitForFunction(() => yearGhostsAt && !yearGhostsBusy); let s = await see(p);
  assert.deepEqual([s.left.length, s.till.length, s.note], [3, 3, true]);
  p = await phone({ fc2_yearGhosts: '{"at":"2026-12-30T04:30:00.000Z","codes":["21","22","23"]}' }); await open(p); s = await see(p); assert.deepEqual([s.left.length, s.till.length, s.note], [2, 1, true]);
  assert.match(await p.textContent('#yearGhostNote'), /מ-30.12 בשעה 06:30 ועוד לא התעדכנה/);   // from when the kept list is
  S.report = []; await p.evaluate(async () => { yearGhostsAt = 0; await yearGhostsPull(); }); assert.equal(await p.evaluate(() => yearGhosts.size), 3);   // an empty tab, as in the middle of a rewrite, wipes nothing
  S.report = ['21', '22']; await p.evaluate(async () => { yearGhostsAt = 0; await yearGhostsPull(); }); s = await see(p); assert.deepEqual([s.till, s.note], [['רפאים בקופה שני', 'רק בקופה רגיל'], false]);   // the morning's new list
  assert.deepEqual(p.errors, []);
});
test('a phone in the ordinary count does not ask for the ghosts', async () => {
  const p = await phone({ fc2_yearOn: '-2026' }); await p.goto(base + '/count.html'); await p.waitForFunction(() => typeof items !== 'undefined' && items.size && yearInfo && yearPoll && !yearBusy);   // its read of the count has ended, and the ghosts would be asked for right after it
 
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
test('the search inside the list leads whoever holds a ghost to it, and puts no ghost back', async () => {
  const p = await phone(); await open(p);
  const find = (q, tab) => p.evaluate(([q, tab]) => { openYearList(tab); const s = document.getElementById('yearSearch'); s.value = q; renderYearList(); const on = id => { const n = document.getElementById(id); return n.classList.contains('hide') ? '' : n.textContent; }; return [on('yearGhostHit'), on('yearList')]; }, [q, tab]);
  for (const q of ['21', '7290000000021', 'במעקב']) { const [hit, list] = await find(q, 'left'); assert.match(hit, /^מוצר אחד .* רפאים/); assert.equal(list, ''); }
  let [hit, list] = await find('רגיל', 'left'); assert.equal(hit, ''); assert.match(list, /רגיל אחד/);
  [hit, list] = await find('בקופה', 'till'); assert.match(hit, /^2 מוצרים/); assert.match(list, /רק בקופה רגיל/); assert.doesNotMatch(list, /רפאים/);
  [hit, list] = await find('אין כזה', 'left'); assert.deepEqual([hit, list], ['', 'אין כאן מוצרים.']);
  [hit] = await find('', 'left'); assert.equal(hit, '');
  await p.evaluate(() => yearSend([yearPiece(items.get('21'), 'תצוגה', 5)])); [hit] = await find('21', 'left'); assert.equal(hit, '');   // counted: not a ghost
  assert.deepEqual(p.errors, []);
});
test("the managers' page that stays open renews the ghosts by itself, one read at a time", async () => {
  const p = await phone(); await p.clock.install({ time: new Date('2026-12-31T04:20:00Z') });
  const left = () => p.evaluate(() => document.querySelectorAll('#nums b')[1].textContent), reads = () => S.asked.report;
  /** half a minute of the page's clock at a time, until what is expected is there, however slow the machine is; gives the minutes that passed */
  const until = async (is, what) => { for (let i = 1; i <= 120; i++) { await p.clock.runFor(30000); for (let k = 0; k < 10; k++) { if (await is()) return i / 2; await new Promise(r => setTimeout(r, 20)); } } assert.fail('never came: ' + what); };
  await p.goto(base + '/count-year.html'); await p.waitForFunction(() => document.querySelectorAll('#nums b').length && !/הרפאים/.test(document.getElementById('notes').textContent));
  assert.equal(await left(), '2'); const n = reads(); S.report = ['22', '23'];
  const min = await until(async () => await left() === '3', 'the new list'); assert.ok(min >= 10, 'renewed after ' + min + ' minutes'); assert.equal(reads(), n + 1);
  S.report = 'down'; await until(() => reads() > n + 1, 'a read that is refused'); assert.equal(await left(), '3');   // the last list stays
  S.report = ['21', '22', '23']; await until(async () => await left() === '2', 'the list after the refusal');
  assert.deepEqual(p.errors, []);
});
test('the general cards for singles are off both lists and numbers, on the phone and on the managers\' page; one that is counted is counted', async () => {
  ROWS.push(...SINGLES); try {
    S.report = 'down';   // the rule does not wait for the ghosts
    const p = await phone(); await open(p, true); let s = await see(p);
    assert.equal(s.left.includes('מגן לקלף בודד'), true); assert.equal([...s.left, ...s.till].some(n => /^קלף בודד/.test(n)), false); assert.deepEqual([s.tabs[0], s.tabs[3], s.bar], ['לא נספרו 4', 'רק בקופה 3', '0 / 4']);
    const hit = await p.evaluate(() => { openYearList('till'); document.getElementById('yearSearch').value = 'קלף'; renderYearList(); return document.getElementById('yearGhostHit').textContent; }); assert.equal(hit.trim(), 'קלפים בודדים לא נספרים בספירה הזאת ולכן הם לא ברשימה.');
    assert.equal(await p.evaluate(() => byBarcode.get('7290000000031').code), '31');
    const d = await p.context().newPage(); await d.goto(base + '/count-year.html'); await d.waitForFunction(() => document.querySelectorAll('#nums b').length); assert.deepEqual(await d.evaluate(() => [1, 4].map(i => document.querySelectorAll('#nums b')[i].textContent)), ['4', '3']);
    await p.evaluate(() => { document.getElementById('yearSearch').value = ''; return yearSend([yearPiece(items.get('31'), 'תצוגה', 7)]); }); s = await see(p); assert.deepEqual(s.done, ["קלף בודד מג'יק - 25₪"]);
    assert.deepEqual(p.errors, []);
  } finally { ROWS.splice(6); }
  const rule = f => /= (\/קלף בודד\/);/.exec(fs.readFileSync(path.join(ROOT, f), 'utf8'))[1]; assert.equal(rule('count.html'), rule('count-year-page.js'));
});
