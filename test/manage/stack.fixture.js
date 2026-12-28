'use strict';
// Invented workers and tasks for the stack tests, in the shape the schedule answers.
const L = require('../../manage-logic.js'), TODAY = '2026-12-28';
const task = (i, o) => ({ id: 'W' + i, to: 'EMP-' + i, toLabel: 'עובד' + i + ' בדוי', text: 'לסדר את המדפים', byId: 'EMP-90', by: 'מנהל בדוי', src: 'MGR', due: '2026-12-30', dueLabel: 'עד 30/12', at: '28/12 09:00', day: TODAY, overdue: false, need: [], canDone: true, canNotNeeded: true, canCancel: true, ...o });
/** 14 workers got one task: the first one did it, the last one is late */
const fourteen = () => Array.from({ length: 13 }, (_, i) => task(i + 2, i === 12 ? { overdue: true, due: '2026-12-27', dueLabel: 'עד 27/12' } : {}));
function T(l, today) {
  const by = {}; l.forEach((t) => { (by[t.to] = by[t.to] || { items: [] }).items.push(t); });
  return { success: true, today: today || TODAY, openByPerson: Object.values(by), overdue: l.filter((t) => t.overdue), openCount: l.length, done: [], doneCount: 0, days: [], notes: [] };
}
const state = (l, o) => ({ now: Date.UTC(2026, 11, 28, 10), today: TODAY, srv: null, srvErr: 'x', tasks: { data: T(l), at: 1, asked: 1, err: '' }, board: null, weeks: {}, weekErr: '', me: null, who: null, clock: null, schedKey: true, outbox: [], pending: {}, kept: {}, pics: {}, rows: null, ui: { open: { tasks: true } }, ...o });
const screen = (l, o) => L.render(state(l, o));
const given = (l) => screen([], { me: { tasks: { given: l } } });
/** every stack as text, up to its own end */
const stacks = (h) => h.split('<details class="t stack"').slice(1).map((x) => '<details class="t stack"' + x.slice(0, x.indexOf('</details>') + 10));
const count = (h, w) => h.split(w).length - 1;
module.exports = { L, TODAY, task, fourteen, T, state, screen, given, stacks, count };
