'use strict';
// GOL-24: a long list on the till, the count and the till's report can be reached to its last line. The pages' own functions in a small fake page; invented items.
//   node --test test/grow/lists.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', '..', f), 'utf8').replace(/\r/g, '');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); assert.ok(i >= 0 && j > i, a); return s.slice(i, j); };

test('every inline script of the changed pages is valid code', () => {
  for (const f of ['index.html', 'report.html', 'count.html']) for (const m of read(f).matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(m[1], { filename: f });
});

test('the till\'s search: 40 matches, then the next ones by the button, to the last', () => {
  const src = cut(read('index.html'), 'let hitsShown = 40;', 'function handleCode(code) {'), box = { innerHTML: '', querySelectorAll: () => [] }, more = {}, on = {};
  const q = { value: 'קוביה', addEventListener: (k, f) => { on[k] = f; } };
  const ctx = vm.createContext({ $: (id) => (id === 'q' ? q : id === 'results' ? box : /id="hitsMore"/.test(box.innerHTML) ? more : null), esc: String, money: String,
    flat: Array.from({ length: 150 }, (_, i) => ({ name: 'קוביה ' + i, barcode: i, item_id: '', category: 'x', price: 1 })) });
  vm.runInContext(src, ctx); const n = () => (box.innerHTML.match(/data-hit=/g) || []).length;
  on.input(); assert.equal(n(), 40); assert.match(box.innerHTML, /להציג עוד \(110\)/);
  more.onclick(); assert.equal(n(), 140); more.onclick(); assert.equal(n(), 150); assert.doesNotMatch(box.innerHTML, /hitsMore/);
  on.input(); assert.equal(n(), 40, 'typing starts again');
});

test('the count: the search and this phone\'s list go on to the last line; a full phone never stops a count', () => {
  const src = read('count.html'), rows = [], box = { set innerHTML(v) { rows.length = 0; }, appendChild: (d) => rows.push(d) }, store = {}; let room = Infinity;
  const input = { value: 'פריט' };
  const ctx = vm.createContext({ $: (id) => (id === 'searchInput' ? input : box), esc: String, LS: { hist: 'h' }, latest: {}, todayStr: () => '', dayOf: () => '', items: new Map(Array.from({ length: 200 }, (_, i) => [String(i), { code: String(i), name: 'פריט ' + i, barcodes: [] }])),
    document: { createElement: () => ({}) }, localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { if (v.length > room) throw new Error('quota'); store[k] = v; } } });
  vm.runInContext(cut(src, 'function histPush(', '\n}\n') + '\n}\n' + cut(src, 'function renderHist(){', 'function runSearch(){') + cut(src, 'function runSearch(){', '\n}\n') + '\n}\n', ctx);
  ctx.runSearch(); assert.equal(rows.length, 51); assert.equal(rows[50].textContent, 'להציג עוד (150)');
  rows[50].onclick(); rows[150].onclick(); assert.equal(rows.length, 200);
  for (let i = 0; i < 180; i++) ctx.histPush({ code: String(i), name: 'x' }, 1);
  assert.equal(JSON.parse(store.h).length, 180);
  room = store.h.length; ctx.histPush({ code: 'z', name: 'x' }, 1); assert.equal(JSON.parse(store.h)[0].code, 'z');
});
