'use strict';
// The browser of the tests, on any machine. On the PC nothing changes: PLAYWRIGHT_CORE when it is set, else the copy that came with Python, and the browser the test asks for.
// Elsewhere (the cloud): the Playwright that is installed there, and its own Chromium when Edge or Chrome is not on the machine.
const PC = 'C:/Users/Chris/AppData/Local/Programs/Python/Python313/Lib/site-packages/playwright/driver/package';
function find() {
  if (process.env.PLAYWRIGHT_CORE) return require(process.env.PLAYWRIGHT_CORE);
  for (const p of [PC, 'playwright', 'playwright-core']) { try { return require(p); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; } }
  throw new Error('Playwright was not found. Set PLAYWRIGHT_CORE to its folder.');
}
exports.chromium = {
  launch: (o) => { const c = find().chromium; return c.launch(o).catch((e) => { if (!o || !o.channel || !/is not found at/.test(String(e))) throw e; const { channel, ...rest } = o; return c.launch(rest); }); },
};
