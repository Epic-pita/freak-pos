/* The "?" of the management screen (SCR-26, 23/12/2026). manage-page.js draws #screen again and again; this file puts the small "?" of every part back
 * after each draw, so the screen's own files stay as they are. The help itself is the <dialog id="help"> of manage.html and help.js opens it.
 * The buttons carry no data-act: the page's own taps leave them alone. manage.html keeps the place of each "?" while it is not there yet, so a
 * redraw does not move what the eye is on. No network, no storage. */
(function () {
  'use strict';
  var host = document.getElementById('screen');
  if (!host || !window.MutationObserver) return;
  var PARTS = { month: 'החודש', coming: 'מתקרב', yesterday: 'אתמול', tasks: 'משימות', team: 'צוות', today: 'היום', wait: 'תקשורת', owner: 'לבעלים' };
  function q(part, name, cls) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.textContent = '?';
    b.setAttribute('data-help', part); b.setAttribute('aria-label', 'עזרה: ' + name);
    return b;
  }
  function add(box, part, name) {
    if (!box || box.querySelector('[data-help="' + part + '"]')) return;
    var p = document.createElement('p');
    p.className = 'help-at'; p.appendChild(q(part, name, 'help-q')); box.appendChild(p);
  }
  function mark() {
    var m = host.querySelector('.month');
    if (m && !m.querySelector('.month-q')) m.insertBefore(q('', 'איך עובד המסך', 'help-open month-q'), m.firstChild);
    Object.keys(PARTS).forEach(function (id) { add(host.querySelector('details[data-row="' + id + '"]>.more'), id, PARTS[id]); });
    add(host.querySelector('.fails>.more'), 'fails', 'יש מה לטפל');
    add(host.querySelector('.doors'), 'doors', 'למסכים האחרים');
  }
  new MutationObserver(mark).observe(host, { childList: true });
  mark();
})();
