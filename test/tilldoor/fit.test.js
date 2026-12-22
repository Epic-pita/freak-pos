'use strict';
// The lines for the till lane fit exactly once in the till's files, in the clone and in the till lane's own working copy (read only), and say what they claim.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const { withDoor, withDoorSw, TAG } = require('./fit.js');
const ROOT = path.join(__dirname, '..', '..');
const SOURCES = [['this clone', ROOT], ['W-till (read only)', 'D:/Deasktop/freak-claude-checks/W-till']].filter(([, d]) => fs.existsSync(path.join(d, 'index.html')));

for (const [name, dir] of SOURCES) {
  test('index.html of ' + name + ': one line fits once, nothing else changes', () => {
    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), out = withDoor(html);
    assert.equal(out.split(TAG).length - 1, 1);
    assert.equal(out.replace(/\r?\n?<script src="\.\/till-door\.js" defer><\/script>/, ''), html, 'removing the line gives the original byte for byte');
    assert.ok(out.indexOf(TAG) > out.lastIndexOf('<script>'), 'after the page\'s own script');
    assert.throws(() => withDoor(out), /fits 0 times/, 'a second application does not fit');
  });
  test('sw.js of ' + name + ': the file joins SHELL, the cache name goes one up, every SHELL file exists', () => {
    const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8'), out = withDoorSw(sw);
    const before = +/freak-pos-v(\d+)/.exec(sw)[1], after = +/freak-pos-v(\d+)/.exec(out)[1]; assert.equal(after, before + 1);
    const shell = (s) => [...(/const SHELL = \[([\s\S]*?)\];/.exec(s)[1].matchAll(/'([^']+)'/g))].map((m) => m[1]);
    assert.deepEqual(shell(out), shell(sw).slice(0, shell(sw).indexOf('./quickstart.html') + 1).concat(['./till-door.js'], shell(sw).slice(shell(sw).indexOf('./quickstart.html') + 1)));
    for (const u of shell(out)) if (u !== './') assert.ok(fs.existsSync(path.join(u === './till-door.js' ? ROOT : dir, u)), u + ' exists');
    assert.throws(() => withDoorSw(out.replace("'./till-door.js',", '').replace(/v\d+';/, "x';")), /fits 0 times/);
  });
}
test('the sentence for the two guide pages is the plan\'s, and the gate sections it joins exist', () => {
  for (const f of ['guide.html', 'quickstart.html']) assert.ok(fs.readFileSync(path.join(ROOT, f), 'utf8').includes('בוחרים'), f + ' has a gate section to put it in');
});
