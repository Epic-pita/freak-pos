'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const page = require('../../manage-logic');
const today = '2026-10-20', MORNING = 'משמרת בוקר - 09:30-16:00', EVENT = 'אירועים / תגבור 01';
const board = entries => ({ days: [{ header: '(20/10)', entries }] });
const row = (value, label = EVENT, away) => page.boardDay(board([{ label, value, ...(away ? { awayDay: today, away } : {}) }]), today).rows[0];
function team(entries, hm = '21:00') {
  return page.render({ now: Date.parse(today + 'T' + hm + ':00+03:00'), today,
    board: { data: board(entries) }, ui: { open: { team: true } }, weeks: {}, outbox: [], kept: {}, pending: {}
  }).split('id="r-team"')[1].split('</details>')[0];
}
const line = (html) => html.split('</summary>')[1].replace(/<[^>]+>/g, '');

test('a cell with nobody off is read as before the mark was added, whatever was typed by hand', () => {
  const seen = (value, label) => { const r = row(value, label); return [r.title, ...r.people.map(p => [p.name, p.from, p.to].join('|'))]; };
  assert.deepEqual(seen('דנה (מ-12:00)', MORNING), ['', 'דנה|12:00|']);
  assert.deepEqual(seen('דנה (מגיעה ב12:00)', MORNING), ['', 'דנה|12:00|']);
  assert.deepEqual(seen('דנה, מאחרת', MORNING), ['', 'דנה, מאחרת|09:30|16:00']);
  assert.deepEqual(seen('דנה: מגיעה ב12:00', MORNING), ['', 'דנה: מגיעה ב12:00|12:00|']);
  assert.deepEqual(seen('בקניון: דנה', 'דוכן'), ['', 'בקניון: דנה||']);
  assert.deepEqual(seen('Game (19:00-22:00): Dana | Yael'), ['Game', 'Dana|19:00|', 'Yael|19:00|']);
  assert.match(line(team([{ label: 'דוכן', value: 'בקניון: דנה' }])), /דוכן: בקניון: דנה/);
  assert.match(line(team([{ label: 'דוכן', value: 'בקניון [דרוש עובד]' }])), /דוכן: חסר עובד$/);
  assert.doesNotMatch(team([{ label: 'משמרת סגירה - 20:00-01:00', value: 'Dana' }]).split('</summary>')[0], /Dana/);
});

test('in a cell with somebody off the mark finds its person and the words of the others stay in sight', () => {
  const r = row('Game: round (19:00-22:00): Dana (setup: A, B), Omer [A, B] | Yael', EVENT, ['Dana (setup: A, B)', 'Omer [A, B]']);
  assert.equal(r.title, 'Game: round');
  assert.deepEqual(r.people.map(p => [p.first, !!p.away]), [['Dana', true], ['Omer [A, B]', true], ['Yael', false]]);
  const show = (value, away, label = MORNING) => line(team([{ label, value, awayDay: today, away }]));
  assert.match(show('דנה, מאחרת | יעל', ['יעל']), /דנה, מאחרת 09:30-16:00, יעל הודיעו שלא יגיעו/);
  assert.match(show('דנה (מ-12:00) | יעל', ['דנה (מ-12:00)']), /דנה הודיעו שלא יגיעו 12:00, יעל/);
  assert.match(show('בקניון: דנה', ['דנה'], 'דוכן'), /דוכן: בקניון: דנה הודיעו שלא יגיעו/);
  assert.equal(row('Dana (, Yael', MORNING, ['Yael']).people.length, 2);
});

test('a shift that was called off is to be filled until its own end', () => {
  const open = (label, value, hm, away = value) => /לאייש משמרת אחת/.test(team([{ label, value, awayDay: today, away: [away] }], hm));
  for (const [label, value, before, after] of [
    [MORNING, 'Dana', '15:59', '16:00'], ['הכשרה - 09:30-16:00', 'Dana', '15:59', '17:00'], ['דוכן - 10:00-14:00', 'Dana', '13:59', '15:00'],
    [MORNING, 'Dana 10:00', '15:59', '16:00'], [MORNING, 'Dana (10:00-12:00) (setup)', '11:59', '12:00'], [MORNING, 'Dana (setup: 19:00)', '15:59', '16:00'], ['חוגים מועדון 01', 'Dana (17:00-19:00)', '18:59', '19:00']
  ]) { assert.equal(open(label, value, before), true, label + ' ' + value); assert.equal(open(label, value, after), false, label + ' ' + value); }
  assert.equal(open('משמרת סגירה - 20:00-01:00', 'Dana', '23:59'), true);
  assert.equal(open(EVENT, 'כנס (10:00-14:00): Dana', '23:00', 'Dana'), true);     // the schedule's tab gives an event row no hours
});
