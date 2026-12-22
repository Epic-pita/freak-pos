'use strict';
// till-door.js, the pure parts, in node: what the sign-in kept on the phone says, and how a name is chosen in a select.
// A fake select stands in for the page's #g-staff; the real page is tested in page.test.js. Invented names only.
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path'), fs = require('node:fs');
const FILE = path.join(__dirname, '..', '..', 'till-door.js');

function load() {   // the script as the browser runs it, with no page: it must not need one
  delete global.window; global.window = {}; delete global.document;
  const src = fs.readFileSync(FILE, 'utf8');
  new Function('window', src)(global.window);
  return global.window.FreakTillDoor;
}
const SID = 'A'.repeat(40), SID64 = ('b-_9').repeat(16);
const store = (o) => ({ getItem: (k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : null) });
const signed = (me, sid) => store({ freak_app_session: JSON.stringify(sid === undefined ? SID : sid), freak_app_me: typeof me === 'string' ? me : JSON.stringify(me) });

function fakeSelect(values, held) {
  const opts = [{ value: '', textContent: 'בחר עובד…' }].concat(values.map((v) => ({ value: v, textContent: v })));
  const sel = { options: opts, _v: held || '', get value() { return this._v; }, set value(v) { this._v = opts.some((o) => o.value === v) ? v : ''; },
    ownerDocument: { createElement: () => ({ value: '', textContent: '', setAttribute() {} }) }, appendChild(o) { opts.push(o); }, events: [],
    dispatchEvent(e) { this.events.push(e && e.type); return true; } };
  return sel;
}

test('signedIn: the first name of a valid sign-in, and nothing else', () => {
  const D = load();
  assert.equal(D.signedIn(signed({ name: 'דנה', manager: false })), 'דנה');
  assert.equal(D.signedIn(signed({ name: 'דנה' }, SID64)), 'דנה');
  assert.equal(D.signedIn(signed({ name: '  דנה   ג׳  ' })), 'דנה ג׳');
  assert.equal(D.signedIn(store({})), '');
  assert.equal(D.signedIn(signed({ name: 'דנה' }, 'short')), '', 'a session id of the wrong shape');
  assert.equal(D.signedIn(signed({ name: 'דנה' }, 'x'.repeat(65))), '');
  assert.equal(D.signedIn(signed({ name: 'דנה' }, 'a b'.repeat(20))), '');
  assert.equal(D.signedIn(signed({ name: 'דנה' }, 42)), '');
  assert.equal(D.signedIn(store({ freak_app_me: JSON.stringify({ name: 'דנה' }) })), '', 'a name without a session');
  assert.equal(D.signedIn(store({ freak_app_session: JSON.stringify(SID) })), '', 'a session without a name');
  assert.equal(D.signedIn(store({ freak_app_session: SID, freak_app_me: JSON.stringify({ name: 'דנה' }) })), '', 'the session is kept as JSON');
});
test('signedIn: hostile storage is "not signed in" and never throws', () => {
  const D = load();
  for (const me of ['"דנה"', '["דנה"]', '42', 'null', 'true', '{', '{"name":42}', '{"name":["a"]}', '{"name":{"a":1}}', '{"name":""}', '{"name":"   "}',
    JSON.stringify({ name: 'א'.repeat(5000) }), JSON.stringify({ name: 'א'.repeat(25) }), JSON.stringify({ name: '<b>x</b>' }), JSON.stringify({ name: 'a&b' }),
    JSON.stringify({ name: 'say "hi"' }), JSON.stringify({ name: "o'neil" }), JSON.stringify({ name: 'a\nb' }), JSON.stringify({ name: 'a\u0000b' }), JSON.stringify({ name: 'a\u202eb' })])
    assert.equal(D.signedIn(signed(me)), '', me.slice(0, 40));
  assert.equal(D.signedIn(signed({ name: 'א'.repeat(24) })), 'א'.repeat(24), '24 is the longest');
  assert.equal(D.signedIn({ getItem() { throw new Error('storage is closed'); } }), '');
  assert.equal(D.signedIn(null), '');
  assert.equal(D.signedIn(undefined), '', 'no storage given and none on the page');
  assert.equal(D.signedIn({}), '');
});

test('pick: exact, one, many, added, kept', () => {
  const D = load();
  let s = fakeSelect(['דנה', 'דנה כהן', 'רן']);
  assert.equal(D.pick(s, 'דנה'), 'exact'); assert.equal(s.value, 'דנה');
  s = fakeSelect(['דנה כהן', 'רן לוי']);
  assert.equal(D.pick(s, 'דנה'), 'one'); assert.equal(s.value, 'דנה כהן');
  s = fakeSelect(['דנה כהן', 'דנה לוי', 'רן']);
  assert.equal(D.pick(s, 'דנה'), 'many'); assert.equal(s.value, '');
  s = fakeSelect(['רן', 'דנהאל כהן']);   // "דנהאל" starts with the name but is not "name + space"
  assert.equal(D.pick(s, 'דנה'), 'added'); assert.equal(s.value, 'דנה'); assert.ok(s.options.some((o) => o.value === 'דנה'));
  s = fakeSelect(['דנה', 'רן'], 'רן');
  assert.equal(D.pick(s, 'דנה'), 'kept'); assert.equal(s.value, 'רן', 'a name already held is never changed');
  s = fakeSelect(['דנה', 'רן'], 'דנה');
  assert.equal(D.pick(s, 'דנה'), 'kept');
  s = fakeSelect([]); assert.equal(D.pick(s, 'דנה'), 'added'); assert.equal(s.value, 'דנה');
});
test('pick: a name that is a prefix of two but exact in the list is exact', () => {
  const D = load(); const s = fakeSelect(['דנה כהן', 'דנה', 'דנה לוי']);
  assert.equal(D.pick(s, 'דנה'), 'exact'); assert.equal(s.value, 'דנה');
});
test('pick: force (the bar button) replaces a held name, and an own added name is replaced when the list brings a better one', () => {
  const D = load(); let s = fakeSelect(['דנה כהן', 'רן'], 'רן');
  assert.equal(D.pick(s, 'דנה', { force: true }), 'one'); assert.equal(s.value, 'דנה כהן');
  s = fakeSelect(['דנה כהן'], 'דנה'); s.options.push({ value: 'דנה', textContent: 'דנה' });
  assert.equal(D.pick(s, 'דנה', { own: 'דנה', ignore: 'דנה' }), 'one'); assert.equal(s.value, 'דנה כהן');
  s = fakeSelect(['דנה כהן', 'דנה לוי'], 'דנה'); s.options.push({ value: 'דנה', textContent: 'דנה' });
  assert.equal(D.pick(s, 'דנה', { own: 'דנה', ignore: 'דנה' }), 'many'); assert.equal(s.value, '', 'an ambiguous list un-chooses only the name this script added');
  s = fakeSelect(['רן'], 'רן'); assert.equal(D.pick(s, 'דנה', { own: 'דנה' }), 'kept');
});
test('pick: a select that is not there, or breaks, is "kept" and never throws', () => {
  const D = load();
  assert.equal(D.pick(null, 'דנה'), 'kept'); assert.equal(D.pick({}, 'דנה'), 'kept'); assert.equal(D.pick(fakeSelect([]), ''), 'kept'); assert.equal(D.pick(fakeSelect([]), 42), 'kept');
  const bad = { get options() { throw new Error('x'); }, value: '' }; assert.equal(D.pick(bad, 'דנה'), 'kept');
});
test('same: the saved name and the signed-in one', () => {
  const D = load();
  assert.equal(D.same('דנה', 'דנה'), true); assert.equal(D.same('דנה כהן', 'דנה'), true); assert.equal(D.same('רן', 'דנה'), false); assert.equal(D.same('דנהאל', 'דנה'), false); assert.equal(D.same('', 'דנה'), false);
});
test('the script exposes only window.FreakTillDoor, and carries no key, token or address', () => {
  const D = load(); assert.deepEqual(Object.keys(global.window), ['FreakTillDoor']); assert.ok(typeof D.signedIn === 'function');
  const src = fs.readFileSync(FILE, 'utf8');
  assert.ok(!/fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|script\.google|token|password/i.test(src), 'no network and no secret in the file');
  assert.ok(!/setItem|removeItem|localStorage\.clear/.test(src), 'it never writes to storage');
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML|document\.write|eval\(/.test(src), 'textContent only');
});
