/* FREAK: "דיווח תקלה" on the pages of this folder (26/12/2026, STF-26). One link: in the top bar on a computer, under the page on a phone.
 *  It opens the one form of a report, in the staff's schedule page (freak-schedule/?fault=<screen>), in a tab of its own, so what is typed on this page stays.
 *  It asks nothing, keeps nothing and calls nobody. data-screen of the script's own tag says which screen this is. */
(function () {
  'use strict';
  var me = document.currentScript, at = me && me.getAttribute('data-screen');
  if (!/^[a-z]{2,12}$/.test(at || '')) return;
  function link(cls) {
    var a = document.createElement('a');
    a.className = 'frk-fault ' + cls; a.href = '/freak-schedule/?fault=' + at; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'דיווח תקלה';
    return a;
  }
  function put() {
    if (document.querySelector('.frk-fault')) return;
    var st = document.createElement('style');
    st.textContent = '.frk-fault{display:inline-flex;align-items:center;min-height:44px;color:var(--ui-link,#38bdf8);font:400 14px/1.4 inherit;font-family:inherit;text-decoration:none;white-space:nowrap}' +
      '.frk-fault:hover{text-decoration:underline}.frk-fault.low{display:none}@media print{.frk-fault{display:none!important}}' +
      '@media (max-width:699px){.frk-fault.top{display:none}.frk-fault.low{display:flex;justify-content:center;padding:8px 16px calc(16px + env(safe-area-inset-bottom))}}';
    document.head.appendChild(st);
    var bar = document.querySelector('header'), home = bar && bar.querySelector('.ui-home'), help = bar && bar.querySelector('.help-open');
    if (home) home.insertAdjacentElement('afterend', link('top')); else if (help) help.insertAdjacentElement('beforebegin', link('top'));
    else st.textContent += '.frk-fault.low{display:flex!important;justify-content:center}';   // a page with no top bar of ours: under the page at every width
    document.body.appendChild(link('low'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put); else put();
})();
