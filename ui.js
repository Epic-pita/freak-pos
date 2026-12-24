/* FREAK: what styles alone cannot do on the pages of this folder (24/12/2026, APP-67). Loaded last, with defer. The look itself is ui.css.
 *  1. The coloured pictures of the keyboard (the same set and the same drawings as desk.js of the staff app): one that only decorates a word is left out,
 *     one that says something is drawn as a line icon. The written text stays in the page as it was. An element with data-raw, and everything in it, is
 *     left alone (a text that is sent out, a sheet for the printer).
 *  2. data-close="#id" on the box of a pop-up: an ✕ in its title line, and the Escape key, press the button #id. A page with its own way to close puts the
 *     same attribute with the selector of its button. The last one that is seen is the one that closes.
 * It asks nothing, keeps nothing and calls nobody. If it does not load, the page works as before with the pictures. */
(function () {
  'use strict';
  var DECOR = /^\s*(?![▶⏹⏸⚠⏳⌛🟢🟡🔴⚪🔵✔❌🔁🚫🛑])\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*\s*|^\s*[＋➕]\s*/u;
  var TAIL = /\s*(?![▶⏹⏸⚠⏳⌛🟢🟡🔴⚪🔵✔❌🔁🚫🛑])\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*\s*$/u;
  var HOSTS = 'button, a, summary, h1, h2, h3, h4, label, b, .chip';
  var NOT = 'script, style, textarea, select, svg, .dk-ic, .dk-em, [data-raw]';
  var DOT = '<circle cx="12" cy="12" r="6" fill="currentColor" stroke="none"/>', TRI = '<path d="M12 4 2.8 19.5h18.4L12 4ZM12 10v4.500M12 17v.1"/>', CLK = '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.300 2"/>';
  var ICONS = {   // sign: [class, drawing in a box of 24]
    '⚠': ['warn', TRI], '⏳': ['', CLK], '⌛': ['', CLK], '⏰': ['', CLK], '⏱': ['', CLK],
    '🟢': ['ok', DOT], '🟡': ['warn', DOT], '🔴': ['bad', DOT], '⚪': ['mute', '<circle cx="12" cy="12" r="6"/>'],
    '☀': ['warn', '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>'],
    '🌙': ['', '<path d="M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10Z"/>'],
    '🔁': ['', '<path d="M4 11V9.500A3.500 3.500 0 0 1 7.500 6H20M17 3l3 3-3 3M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H4M7 21l-3-3 3-3"/>'],
    '▶': ['', '<path d="M8 5.500v13l10.500-6.500L8 5.500Z" fill="currentColor"/>'], '⏹': ['', '<rect x="6.500" y="6.500" width="11" height="11" rx="1.500" fill="currentColor"/>'],
    '✅': ['ok', '<circle cx="12" cy="12" r="8.500"/><path d="m8.300 12.300 2.500 2.500 5-5.300"/>'], '❌': ['bad', '<circle cx="12" cy="12" r="8.500"/><path d="m9 9 6 6M15 9l-6 6"/>'],
    '🚫': ['bad', '<circle cx="12" cy="12" r="8.500"/><path d="m6 6 12 12"/>'], '🛑': ['bad', '<circle cx="12" cy="12" r="8.500"/><path d="M8 12h8"/>'],
    '📅': ['', '<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 2.800v4M16 2.800v4"/>'],
    '📁': ['', '<path d="M3.500 7a2 2 0 0 1 2-2h4l2 2.500h7a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7Z"/>'],
    '📄': ['', '<path d="M13.500 3.500H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9l-5.500-5.500ZM13.500 3.500V9H19M8.500 13h7M8.500 16.500h5"/>'],
    '🧾': ['', '<path d="M6 3.500h12v17l-2.400-1.500-1.800 1.500-1.800-1.500-1.800 1.500-1.800-1.500L6 20.500v-17ZM9 8.500h6M9 12.500h6"/>'],
    '🎲': ['', '<path d="M12 2.800 20 7.400v9.200l-8 4.600-8-4.600V7.400l8-4.600ZM12 8.200l4.500 7.300h-9L12 8.200Z"/>'],
    '💰': ['', '<circle cx="12" cy="12" r="8.500"/><path d="M9 15.500v-7h3.500a2.300 2.300 0 0 1 2.300 2.300v4.700"/>'], '💎': ['', '<path d="M7 4.500h10l4 5-9 10.500L3 9.500l4-5ZM3 9.500h18"/>'],
    '📷': ['', '<path d="M4 8.500a2 2 0 0 1 2-2h2l1.500-2.200h5L16 6.500h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.500Z"/><circle cx="12" cy="12.700" r="3.300"/>'],
    '🔗': ['', '<path d="M10 14a4 4 0 0 0 5.700 0l3-3A4 4 0 0 0 13 5.300l-1 1M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>'],
    '✏': ['', '<path d="m4.500 19.500.9-4L16 4.900a1.900 1.900 0 0 1 2.700 0l.4.400a1.900 1.900 0 0 1 0 2.700L8.500 18.600l-4 .9Z"/>'],
    '🎓': ['', '<path d="M12 4.500 2.500 9.200 12 14l9.500-4.800L12 4.500ZM6.500 11.300v4.900c1.400 1.400 3.300 2.100 5.500 2.100s4.100-.7 5.500-2.100v-4.900"/>'],
    '👤': ['', '<circle cx="12" cy="8" r="3.800"/><path d="M4.800 20a7.200 7.200 0 0 1 14.400 0"/>'], '👥': ['', '<circle cx="9.500" cy="8.500" r="3.300"/><path d="M3.500 19.500a6 6 0 0 1 12 0M15.500 5.400a3.300 3.300 0 0 1 0 6.200M17.500 14.300a6 6 0 0 1 3 5.200"/>'],
    '🏖': ['', '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600 7 7M17 17l1.400 1.400M18.400 5.600 17 7M7 17l-1.400 1.400"/>'],
    '🔔': ['', '<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15L6 16.500ZM10 20.500h4"/>'], '📌': ['', '<path d="M9 3.500h6l-.8 6 3.300 3.500h-11l3.300-3.500L9 3.500ZM12 13v7.500"/>'],
    '📍': ['', '<path d="M12 21c-4.500-5-6.800-8.300-6.800-11.200a6.800 6.800 0 0 1 13.600 0C18.800 12.700 16.500 16 12 21Z"/><circle cx="12" cy="9.800" r="2.300"/>'],
    '📋': ['', '<rect x="5" y="4.500" width="14" height="16.500" rx="2.500"/><path d="M9 4.500a3 3 0 0 1 6 0M8.700 13.200l2.300 2.300 4.400-4.800"/>'],
    '🔎': ['', '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/>'], '🔍': ['', '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/>'],
    '🖨': ['', '<path d="M7 9V3.500h10V9M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v6.500H7V14Z"/>'],
    '🚚': ['', '<path d="M2.500 6h11.500v10.500H2.500V6ZM14 9.500h4l3.500 3.500v3.500H14v-7Z"/><circle cx="7" cy="17.800" r="1.900"/><circle cx="17.500" cy="17.800" r="1.900"/>'],
    '💬': ['', '<path d="M4 5.500h16v11H11l-4.500 3.500v-3.500H4v-11Z"/>'],
    '⟳': ['', '<path d="M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.500 3.500v4.300h-4.300"/>'], '⟲': ['', '<path d="M4 11V9.500A3.500 3.500 0 0 1 7.500 6H20M17 3l3 3-3 3M20 13v1.500a3.500 3.500 0 0 1-3.500 3.500H4M7 21l-3-3 3-3"/>'],
    '💡': ['', '<path d="M9 17.500h6M10 20.500h4M8.700 14.500a6 6 0 1 1 6.600 0V17h-6.600v-2.500Z"/>']
  };
  var SIGN = new RegExp('(' + Object.keys(ICONS).join('|') + ')\\uFE0F?', 'gu');

  /* ---- the signs ---- */
  function span(cls, text) { var i = document.createElement('span'); i.className = cls; i.textContent = text; return i; }
  function wrap(e) {
    var l = e.lastChild, z = l && l.nodeType === 3 && (e.tagName === 'BUTTON' || e.tagName === 'B') && !e.closest(NOT) && TAIL.exec(l.data);
    if (z && z[0].length < l.data.length) {   // "to ask for a swap 🔄"
      var q = span('dk-em', z[0]);
      q.setAttribute('aria-hidden', 'true'); l.data = l.data.slice(0, -z[0].length); e.appendChild(q);
    }
    var t = e.firstChild;
    while (t && t.nodeType === 3 && !t.data.trim()) t = t.nextSibling;
    if (t && t.nodeType === 1 && t.tagName === 'SPAN' && t.className === '') t = t.firstChild;
    if (!t || t.nodeType !== 3 || e.closest(NOT)) return;
    var m = DECOR.exec(t.data);
    if (!m || m[0].length === t.data.length && !t.nextSibling) return;   // a button that is only a picture keeps it
    var i = span('dk-em', m[0]);
    i.setAttribute('aria-hidden', 'true');
    t.data = t.data.slice(m[0].length);
    t.parentNode.insertBefore(i, t);
  }
  function draw1(t) {
    if (!t.parentNode || t.parentNode.closest(NOT)) return;
    SIGN.lastIndex = 0;
    if (!SIGN.test(t.data)) return;
    var out = document.createDocumentFragment(), at = 0;
    t.data.replace(SIGN, function (all, k, i) {
      var s = span('dk-ic' + (ICONS[k][0] ? ' ' + ICONS[k][0] : ''), all);
      s.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[k][1] + '</svg>');
      out.appendChild(document.createTextNode(t.data.slice(at, i))); out.appendChild(s); at = i + all.length;
    });
    out.appendChild(document.createTextNode(t.data.slice(at)));
    t.parentNode.replaceChild(out, t);
  }
  function wrapAll(root) {
    if (root.nodeType === 3) { if (root.parentNode && root.parentNode.nodeType === 1 && root.parentNode.matches(HOSTS)) wrap(root.parentNode); return draw1(root); }
    if (root.nodeType !== 1 || root.closest(NOT)) return;
    if (root.matches(HOSTS)) wrap(root);
    [].forEach.call(root.querySelectorAll(HOSTS), wrap);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(draw1);
  }

  /* ---- pop-ups ---- */
  function seen(e) { return !!(e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'); }
  function cross(box) {
    if (box.querySelector(':scope > .ui-x')) return;
    var x = document.createElement('button');
    x.type = 'button'; x.className = 'ui-x'; x.textContent = '✕'; x.setAttribute('aria-label', 'לסגור');
    x.addEventListener('click', function () { var b = document.querySelector(box.getAttribute('data-close')); if (b) b.click(); });
    box.insertBefore(x, box.firstChild);
  }
  [].forEach.call(document.querySelectorAll('.panel[data-close]'), cross);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open]')) return;     // a <dialog> closes by itself
    var list = [].filter.call(document.querySelectorAll('[data-close]:not([data-close=""])'), seen), top = list.pop(), b = top && document.querySelector(top.getAttribute('data-close'));
    if (b) { e.preventDefault(); b.click(); }
  });

  wrapAll(document.body);
  new MutationObserver(function (list) {
    list.forEach(function (m) { [].forEach.call(m.addedNodes, wrapAll); });
  }).observe(document.body, { childList: true, subtree: true });
})();
