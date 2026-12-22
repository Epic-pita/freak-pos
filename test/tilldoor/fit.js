'use strict';
// The exact lines the till lane (W-till) must add, applied IN MEMORY, each of which must fit exactly once. The files themselves are never written.
const TAG = '<script src="./till-door.js" defer></script>';
function once(text, re, what) { const m = text.match(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')); if (!m || m.length !== 1) throw new Error(what + ': fits ' + (m ? m.length : 0) + ' times, not once'); }
/** index.html: the script line goes right after the closing </script> of the page's own script, before </body>. */
function withDoor(html) {
  if (html.includes('till-door.js')) throw new Error('index.html anchor: fits 0 times, the line is already there');
  once(html, /<\/script>(\r?\n)<\/body>/, 'index.html anchor');
  return html.replace(/<\/script>(\r?\n)<\/body>/, (m, eol) => '</script>' + eol + TAG + eol + '</body>');
}
/** sw.js: the file joins SHELL and the cache name goes one up. */
function withDoorSw(sw) {
  once(sw, /const CACHE = 'freak-pos-v(\d+)';/, 'sw.js cache name'); once(sw, /  '\.\/quickstart\.html',(\r?\n)/, 'sw.js SHELL anchor');
  return sw.replace(/const CACHE = 'freak-pos-v(\d+)';/, (m, n) => "const CACHE = 'freak-pos-v" + (+n + 1) + "';").replace(/  '\.\/quickstart\.html',(\r?\n)/, (m, eol) => m + "  './till-door.js'," + eol);
}
module.exports = { withDoor, withDoorSw, TAG };
