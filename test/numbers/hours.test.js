/* The hours box of the numbers screen (MNY-48). Run: node --test test/numbers/hours.test.js. Every name and number here is invented. */
'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), N = require('../../numbers-logic.js');
const TODAY = '2026-12-22', NOW = Date.parse('2026-12-22T13:10:00Z'), GROUPS = ['משמרת חנות', 'חוגים', 'אירועים', 'אחר'], none = { rows: 0, hours: 0 };
const week = (from, to, g, w) => ({ from, to, byGroup: g, total: Object.values(g).reduce((a, b) => a + b, 0), waiting: w || none });
const WEEKS = [week('2026-12-01', '2026-12-05', { 'משמרת חנות': 20.5, 'חוגים': 4 }), week('2026-12-06', '2026-12-12', { 'משמרת חנות': 31 }), week('2026-12-13', '2026-12-19', { 'חוגים': 8 }),
  week('2026-12-20', '2026-12-26', { 'משמרת חנות': 9, 'אחר': 1 }, { rows: 2, hours: 7.5 }), week('2026-12-27', '2026-12-31', {})];
const person = (name, total, g, w) => ({ name, total, byGroup: g, waiting: w || none });
const month = o => Object.assign({ ym: '2026-12', groups: GROUPS, weeks: WEEKS, total: 73.5, source: 'all', notes: [], till: '2026-12-22 06:40', waiting: { rows: 3, hours: 12.25 },
  persons: [person('דנה לוי', 60, { 'משמרת חנות': 50, 'חוגים': 10 }), person('דנה כהן', 13.5, { 'חוגים': 13.5 }), person('רון גל', 0, {}, { rows: 3, hours: 12.25 }), person('גיל בר', 0, {})] }, o);
const ans = o => Object.assign({ success: true, asOf: '2026-12-22 15:09', month: month(), prev: { ym: '2026-11', groups: GROUPS, weeks: [week('2026-11-01', '2026-11-07', { 'משמרת חנות': 5 })], total: 5, source: 'till', till: '2026-12-22 06:40', notes: ['החלוקה משוערת'], waiting: none, persons: [] }, notes: [] }, o);
const S = o => Object.assign({ now: NOW, today: TODAY, schedKey: true, trnOn: false, ui: { hr: 'month', tr: 'month', open: { people: true } }, hw: null, trn: null }, o);
const slot = (j, o) => { const d = N.slimWeeks(j); return Object.assign({ data: d, at: NOW, asText: d.asOf, err: '' }, o); };
const at = (r, j, o) => N.render(S({ hw: slot(j || ans(), o), ui: { hr: r, tr: 'month', open: { people: true } } })), words = h => h.replace(/<[^>]*>/g, '');

test('the month: the total, what waits beside it, the source and the time of the till', () => {
  const t = words(at('month'));
  assert(t.includes('החודש, דצמבר 2026: 73.5 שעות')); assert(t.includes('עוד 12.25 שעות מחכות לאישור הן לא בסכום'));
  assert(t.includes('מקור: קופה, שעון, דיווחי מנחים ותיקונים שאושרו, נכון ל-22/12 15:09')); assert(t.includes('הקופה נקראה ב-22/12 06:40'));
});
test('this week holds its own total and its own waiting hours', () => { const t = words(at('week')); assert(t.includes(': 10 שעות')); assert(t.includes('עוד 7.5 שעות מחכות לאישור')); assert(!t.includes('73.5')); });
test('the month before: decided by the till and says so, with its own note; only the clock when the till holds nothing; not read is a failure and the month stays', () => {
  const t = words(at('prev')); assert(t.includes('נובמבר 2026: 5 שעות')); assert(t.includes('מקור: הקופה, נכון')); assert(t.includes('החלוקה משוערת')); assert(!t.includes('מחכות')); assert(!words(at('month')).includes('החלוקה משוערת'));
  const j = ans(); j.prev.source = 'clock'; assert(words(at('prev', j)).includes('מקור: השעון של הסידור'));
  const gone = ans({ prev: null, prevNote: 'x' }); assert(words(at('prev', gone)).includes('השעות לא נקראו.')); assert(words(at('month', gone)).includes('73.5'));
});
test('by person: first names, the whole name when shared, who only waits is there, who has nothing is not', () => {
  const t = words(at('month')); assert(t.includes('דנה לוי 60 שעות: משמרת חנות 50, חוגים 10')); assert(t.includes('דנה כהן')); assert(/רון 0 שעותעוד 12.25 שעות מחכות לאישור/.test(t)); assert(!t.includes('גיל'));
});
test('the year: every month, every person by month, what waits beside, an unread month is not a zero, a name outside the list is whole', () => {
  const year = { total: 1100.5, months: [{ ym: '2026-10', total: null, source: '' }, { ym: '2026-11', total: 1027, source: 'till', waiting: none }, { ym: '2026-12', total: 73.5, source: 'all', waiting: { rows: 3, hours: 12.25 } }],
    persons: [{ name: 'דנה לוי', total: 160, byMonth: { '2026-11': 100, '2026-12': 60 }, waiting: 0 }, { name: 'רון גל', total: 0, byMonth: {}, waiting: 12.25 }, { name: 'גיל בר', total: 0, byMonth: {}, waiting: 0 }, { name: 'שם זר (לא ברשימת העובדים)', total: 3, byMonth: { '2026-11': 3 }, waiting: 0 }] };
  const t = words(at('year', ans({ year }))); assert(/השנה, 2026: 1,?100.5 שעות/.test(t), t.slice(0, 300)); assert(t.includes('אוקטוברלא נקרא')); assert(t.includes('דנה 160 שעותנובמבר 100, דצמבר 60')); assert(t.includes('עוד 12.25 שעות מחכות לאישור'));
  assert(t.includes('שם זר (לא ברשימת העובדים) 3')); assert(!t.includes('גיל')); assert(t.includes('נובמבר: מקור הקופה')); assert(t.includes('דצמבר: מקור קופה, שעון'));
  { const x = ans({ year }); x.month.notes = ['לא נספרו כאן']; assert(words(at('year', x)).includes('דצמבר: לא נספרו כאן')); }
  assert(words(at('year', ans())).includes('השעות של השנה לא נקראו.')); assert(!/[—–]|, ו|שכר/.test(t));
});
test('the year before: a choice only when the server has it, and its own numbers', () => {
  const y = (n, t) => ({ total: t, months: [{ ym: n + '-01', total: t, source: 'till', waiting: none }], persons: [] }), a = ans({ year: y('2027', 5), lastYear: y('2026', 77) }), s = r => N.render(S({ hw: slot(a), ui: { hr: 'year', yr: r, tr: 'month', open: { people: true } } }));
  assert(!at('year', ans({ year: y('2027', 5) })).includes('data-act="year"')); assert(words(s()).includes('השנה, 2027: 5')); assert(words(s('last')).includes('2026: 77')); assert(!words(s('last')).includes('השנה, 2026'));
  a.month = month({ ym: '2027-02', notes: ['AAA'] }); a.prev = Object.assign({}, a.prev, { ym: '2027-01', notes: ['BBB'] }); assert(words(s()).includes('AAA') && !/AAA|BBB/.test(words(s('last'))));
  a.month = month({ ym: '2027-01', notes: ['AAA'] }); a.prev = Object.assign({}, a.prev, { ym: '2026-12' }); assert(words(s('last')).includes('BBB'));
});
test('nothing counted yet but hours wait: said as empty, with the waiting hours', () => { const t = words(at('month', ans({ month: month({ total: 0, weeks: WEEKS.map(w => week(w.from, w.to, {})), persons: [] }) }))); assert(t.includes('עוד אין שעות שנספרו החודש.')); assert(t.includes('12.25')); });
test('a read that failed is a failure and never a zero; old numbers say that they are old', () => {
  const t = words(N.render(S({ hw: { data: null, at: 0, asText: '', err: 'שעות הקופה לא נקראו' } }))); assert(t.includes('השעות לא נקראו.')); assert(t.includes('לנסות שוב')); assert(!/ 0 שעות/.test(t));
  assert(words(at('month', ans(), { err: 'אין קליטה' })).includes('לא התעדכן: אין קליטה'));
  assert.strictEqual(N.slimWeeks({ success: true }), null); assert.strictEqual(N.slimWeeks(null), null);
});
test('outside text is escaped, a note is shown', () => {
  const j = ans({ notes: ['שם <b>'] }); j.month = month({ groups: ['<b>x</b>'], persons: [person('<img src=x>', 3, { '<b>x</b>': 3 })], weeks: [week('2026-12-20', '2026-12-26', { '<b>x</b>': 3 })], total: 3 });
  const h = at('month', j); assert(!h.includes('<b>x</b>')); assert(!h.includes('<img')); assert(h.includes('שם &lt;b&gt;'));
});
test('the page asks the schedule once and uses no function that is gone; no pay, dash or comma before "ו"', () => {
  const p = fs.readFileSync(path.join(__dirname, '../../numbers-page.js'), 'utf8'); assert(!/mgrClock|slimClock|S\.clock/.test(p)); assert.strictEqual((p.match(/fromSchedule\('/g) || []).length, 1);
  (p.match(/\bL\.(\w+)/g) || []).forEach(x => assert(N[x.slice(2)] !== undefined, x));
  const t = words(at('month')); assert(!/[—–]|, ו|שכר/.test(t));
});
