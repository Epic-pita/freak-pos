'use strict';
// GOL-23: a group the schedule could not place is a line in "יש מה לטפל".  node --test test/manage/groups.test.js
const test = require('node:test'), assert = require('node:assert'), L = require('../../manage-logic.js');
const week = (chugWarnings) => ({ at: 1, data: { warnings: [], chugWarnings, days: [] } });
test('the faults of the groups are listed once, escaped; none: no section', () => {
  const html = L.failsHtml({ now: 1, srv: {}, weeks: { '2026-12-20': week(['G90: שעת הסיום לא נקראת <b>']), '2026-12-27': week(['G90: שעת הסיום לא נקראת <b>', 'G91: קבוצה פעילה בלי מדריך']) } });
  assert.match(html, /יש מה לטפל/);
  assert.equal(html.split('G90').length, 2);
  assert.match(html, /&lt;b&gt;/);
  assert.match(html, /G91/);
  const w = week(['קובץ החוגים לא נקרא']); w.data.chugsUnread = true;
  const un = L.failsHtml({ now: 1, srv: {}, weeks: { '2026-12-27': w } });
  assert.match(un, /גיליון החוגים לא נקרא/);
  assert.doesNotMatch(un, /לתקן בגיליון/);
  assert.equal(L.failsHtml({ now: 1, srv: {}, weeks: { '2026-12-20': week([]), '2026-12-27': { data: { days: [] } } } }), '');
});
