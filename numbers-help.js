/* The "?" help of the numbers screen (SCR-26, 22/12/2026), the same code as the other screens. The screen holds its own <dialog id="help"> with one part per function
 * (id="help-<part>"). A button with data-help opens it: data-help="" at the top, data-help="tasks" at the part #help-tasks.
 * No network, no storage, no inline script (manage.html allows scripts from this site only). */
(function () {
  'use strict';
  var box = document.getElementById('help');
  if (!box) return;
  var back = null;
  function open(part) {
    back = document.activeElement;
    if (!box.open) { if (typeof box.showModal === 'function') box.showModal(); else box.setAttribute('open', ''); }
    var at = part ? document.getElementById('help-' + part) : null;
    box.scrollTop = 0;
    if (at) { box.scrollTop = at.offsetTop - box.querySelector('.help-head').offsetHeight - 6; at.focus({ preventScroll: true }); }
  }
  function shut() {
    if (typeof box.close === 'function') box.close(); else box.removeAttribute('open');
  }
  box.addEventListener('close', function () { if (back && back.focus && document.contains(back)) back.focus({ preventScroll: true }); back = null; });
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    var b = t.closest('[data-help]');
    if (b) { e.preventDefault(); open(b.getAttribute('data-help') || ''); return; }
    if (t.closest('[data-help-close]') || t === box) shut();      // the close button, or a tap on the dark area around the card
  });
})();
