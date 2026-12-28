/* The "?" of the management screen (SCR-26, 23/12/2026). manage-page.js draws #screen again and again; this file puts the small "?" back at the end of every
 * title line (APP-68) after each draw, so the screen's own files stay as they are. The help itself is the <dialog id="help"> of manage.html and help.js opens it.
 * The buttons carry no data-act: the page's own taps leave them alone, and a "?" inside a line does not open the line. No network, no storage. */
(function () {
  'use strict';
  var host = document.getElementById('screen');
  if (!host || !window.MutationObserver) return;
  var PARTS = { coming: 'מתקרב', yesterday: 'אתמול', tasks: 'משימות', team: 'צוות', today: 'היום', wait: 'תקשורת', owner: 'לבעלים' };
  function q(part, name, cls) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.textContent = '?';
    b.setAttribute('data-help', part); b.setAttribute('aria-label', 'עזרה: ' + name);
    return b;
  }
  function add(box, part, name) {
    if (!box || box.querySelector('[data-help="' + part + '"]')) return;
    box.appendChild(q(part, name, 'help-q'));
  }
  function mark() {
    add(host.querySelector('.month>h2'), 'month', 'החודש');
    Object.keys(PARTS).forEach(function (id) { add(host.querySelector('.row[data-row="' + id + '"]>summary'), id, PARTS[id]); });
    add(host.querySelector('.fails h2'), 'fails', 'יש מה לטפל');
    add(host.querySelector('.doors-h'), 'doors', 'למסכים האחרים');
  }
  new MutationObserver(mark).observe(host, { childList: true });
  window.FreakManageMarks = mark;                       // manage-page.js calls it before it puts the page back in its place: the "?" makes a title taller
  mark();
})();
