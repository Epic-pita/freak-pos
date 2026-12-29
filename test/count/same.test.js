'use strict';
// APP-87: the new look goes up while the year-end count is open, so the count's own pages stay byte for byte as they are live, and a phone
// that is counting keeps its saved copies when the new version takes the place of the old one.
// LIVE_REF names the live version in this clone (default refs/live/head).
// COUNT_CHANGED names, with commas, the files that a release of the count itself changes on purpose; every other file is still held to the live one.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..', '..'), REF = process.env.LIVE_REF || 'refs/live/head', git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 28 });
const COUNT = /^(count.*|help\.(css|js)|app-pass\.js|barcode\.js|html5-qrcode\.min\.js|icon-(192|512)\.png|guide\/c\d.*)$/;

test('every file of the count, and every file it loads, is the live one', () => {
  const tree = ref => git('ls-tree', '-r', ref).toString().split('\n').filter(Boolean).map(l => l.split('\t')).filter(x => COUNT.test(x[1])).map(x => x[1] + ' ' + x[0].split(' ')[2]);
  const meant = (process.env.COUNT_CHANGED || '').split(',').filter(Boolean), live = tree(REF), names = live.map(x => x.split(' ')[0]), rest = l => l.filter(x => !meant.includes(x.split(' ')[0]));
  for (const f of ['count.html', 'count-report.html', 'count-tasks-print.html', 'count-year.html', 'count-year.js', 'count-year-page.js', 'app-pass.js', 'barcode.js', 'help.css']) assert.ok(names.includes(f), f);
  assert.deepEqual(rest(tree('HEAD')), rest(live));
  assert.equal(git('status', '--porcelain', '--', ...names).toString(), '');
});
test('the count pages load nothing of the new look', () => {
  for (const f of fs.readdirSync(ROOT).filter(f => /^count.*\.html$/.test(f))) assert.ok(!/ui\.(css|js)|ui-help/.test(fs.readFileSync(path.join(ROOT, f), 'utf8')), f);
});
test('a page of the new look does not load the old "?"', () => {
  for (const f of fs.readdirSync(ROOT).filter(f => /\.html$/.test(f))) { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (/href="\.\/ui\.css"/.test(t)) assert.ok(!/href="\.\/help\.css"/.test(t), f); }
});

// the worker itself, with the browser's cache faked
function worker(old, tills) {
  const B = 'https://x.test/freak-pos/', on = {}, all = new Map(Object.entries(old).map(([k, v]) => [k, new Map(Object.entries(v).map(([p, t]) => [B + p, { text: t }]))])), gone = [];
  const key = r => typeof r === 'string' ? new URL(r, B).href : r.url;
  const box = n => { if (!all.has(n)) all.set(n, new Map()); const m = all.get(n); return { add: async r => { m.set(key(r), { text: 'new' }); }, put: async (r, v) => { m.set(key(r), v); }, match: async r => m.get(key(r)), keys: async () => [...m.keys()].map(url => ({ url })) }; };
  const took = { n: 0 }, ctx = { URL, Promise, Set, console, setTimeout, clearTimeout, MessageChannel: class { constructor() { const a = {}; this.port1 = a; this.port2 = { postMessage: d => a.onmessage({ data: d }) }; } }, Request: class { constructor(u) { this.url = new URL(u, B).href; } }, fetch: async () => { throw new Error('no signal'); },
    caches: { open: async n => box(n), keys: async () => [...all.keys()], delete: async n => { gone.push(n); return all.delete(n); }, match: async r => { for (const m of all.values()) if (m.has(key(r))) return m.get(key(r)); } } };
  ctx.self = { location: new URL('sw.js', B), addEventListener: (n, f) => { on[n] = f; }, skipWaiting: async () => { took.n++; }, clients: { claim: async () => {}, matchAll: async () => tills || [] } };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), ctx);
  const fire = async n => { let p; on[n]({ waitUntil: x => { p = x; } }); await p; };
  return { all, gone, fire, took, say: async d => { let p; on.message({ data: d, waitUntil: x => { p = x; } }); await p; }, get: async p => { let a; on.fetch({ request: { method: 'GET', url: B + p, mode: 'navigate' }, respondWith: x => { a = x; } }); return a; } };
}
test('a new version keeps the count\'s saved copies, drops the rest, and leaves the other apps alone', async () => {
  const w = worker({ 'freak-pos-v24': { 'count.html': 'live count', 'count-year.js': 'live year', 'barcode.js': 'live bars', 'guide/c02-scan.jpg': 'pic', 'manage.html': 'old look', 'index.html': 'old till' }, 'freak-schedule-p50': { 'x': 'keep' } });
  await w.fire('install'); await w.fire('activate');
  assert.deepEqual(w.gone, ['freak-pos-v24']);
  assert.ok(w.all.has('freak-schedule-p50'));
  assert.equal((await w.get('count.html')).text, 'live count');       // no signal: the saved copy
  assert.equal((await w.get('count-year.js')).text, 'live year');
  assert.equal((await w.get('barcode.js')).text, 'live bars');
  assert.equal((await w.get('index.html')).text, 'new');
  await assert.rejects(w.get('manage.html'));
});
test('a copy the new version already saved is not replaced by an older one', async () => {
  const w = worker({ 'freak-pos-v24': { 'count.html': 'old' } });
  await w.fire('install');
  const now = [...w.all.keys()].find(k => k !== 'freak-pos-v24'); w.all.get(now).set('https://x.test/freak-pos/count.html', { text: 'newer' });
  await w.fire('activate');
  assert.equal((await w.get('count.html')).text, 'newer');
});
test('an open till is asked first: a busy one, or the older version that does not answer, keeps its page (APP-92)', async () => {
  const page = (p, a) => ({ url: 'https://x.test/freak-pos/' + p, postMessage: (m, ports) => { if (a.now) ports[0].postMessage(a.now); } });
  const took = async (...L) => { const w = worker({}, L); await w.fire('install'); return w.took.n; }, st = { now: 'busy' };
  assert.equal(await took(), 1);
  assert.equal(await took(page('', { now: 'free' }), page('count.html', {}), page('cards.html', {})), 1);
  assert.equal(await took(page('index.html', {})), 0);
  const w = worker({}, [page('', st)]); await w.fire('install'); assert.equal(w.took.n, 0);
  st.now = 'free'; await w.say('freak-pos-take'); assert.equal(w.took.n, 1);
});
