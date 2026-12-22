'use strict';
// The lane's tests, one part after the other.  node test/tilldoor/run.js [door fit page]
// Through the gate: python -X utf8 "<project>\v4\features\ERP-FINISH\second\gate.py" --dir "<clone>" -- node test/tilldoor/run.js
const { spawnSync } = require('node:child_process'), path = require('node:path');
const want = process.argv.slice(2);
const PARTS = [['door', 'the script\'s pure parts', 'door.test.js'], ['fit', 'the lines for index.html and sw.js fit, and the till as before', 'fit.test.js'], ['page', 'the real till in a browser', 'page.test.js']];
let bad = 0;
for (const [id, what, f] of PARTS) {
  if (want.length && !want.includes(id)) continue;
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=spec', path.join(__dirname, f)], { encoding: 'utf8', env: process.env });
  const tail = (r.stdout || '').split('\n').filter((l) => /^ℹ (tests|pass|fail)/.test(l)).join(' · ');
  console.log(`${r.status === 0 ? 'PASS' : 'FAIL'}  ${what} (${f}): ${tail}`);
  if (r.status !== 0) { bad++; console.log((r.stdout + '\n' + (r.stderr || '')).split('\n').filter((l) => /✖|Error|expected|actual|at .*\.js|^\s+[-+] /.test(l)).slice(0, 60).join('\n')); }
}
console.log(bad ? `FAILED: ${bad} part(s)` : 'ALL GREEN');
process.exit(bad ? 1 : 0);
