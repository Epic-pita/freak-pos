/* FREAK POS: the stall till knows who sells (EVT-08, P-07-tilldoor).
 *
 * The staff app and the till live on one origin, so the till can read what the staff app's sign-in keeps on the phone:
 *   freak_app_session  the session id, kept as JSON (40 to 64 characters of A-Z a-z 0-9 _ -)
 *   freak_app_me      { name, ... } where name is the first name
 * and it chooses that name at the gate. Nothing else.
 *
 * What this file never does: make a request, wait for one, write to storage, press "התחל מכירה", choose an event, or change a
 * name a person picked. It reads two keys and a select. With no sign-in, a broken one or closed storage the page behaves
 * exactly as it did without this file, and a fault in here cannot stop the till: every entry is inside try, and the file is
 * loaded by its own script tag (a failed load changes nothing).
 * Plain script; the only global is window.FreakTillDoor, for the tests.
 */
(function (window) {
  'use strict';
  var SID = /^[A-Za-z0-9_-]{40,64}$/;
  var BAD_NAME = /[\u0000-\u001f\u007f\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069<>&"']/;
  var T = {
    chosen: 'השם נבחר לפי הכניסה שלך ב-FREAK צוות. אפשר להחליף.',
    many: 'יש כמה שמות דומים ברשימה. צריך לבחור ידנית.',
    bar: function (saved, name) { return 'הקופה פתוחה על השם ' + saved + '. הכניסה באפליקציה היא של ' + name + '.'; },
    sell: function (name) { return 'למכור בשם ' + name; },
    keep: 'להשאיר'
  };

  /** A first name cleaned for use: one line of 1 to 24 characters with no markup characters, else ''. */
  function cleanName(v) {
    if (typeof v !== 'string' || BAD_NAME.test(v)) return '';
    var t = v.replace(/\s+/g, ' ').trim();
    return t.length >= 1 && t.length <= 24 ? t : '';
  }

  /** The first name of the person signed in to the staff app on this phone, or '' (no session, no name, storage closed). */
  function signedIn(storage) {
    try {
      var st = storage === undefined ? window.localStorage : storage;
      var sid = JSON.parse(st.getItem('freak_app_session'));
      if (typeof sid !== 'string' || !SID.test(sid)) return '';
      var me = JSON.parse(st.getItem('freak_app_me'));
      if (!me || typeof me !== 'object' || Array.isArray(me)) return '';
      return cleanName(me.name);
    } catch (e) { return ''; }
  }

  /** The saved till session's name is the signed-in one: the same text, or that text and a surname after a space. */
  function same(saved, name) {
    return typeof saved === 'string' && typeof name === 'string' && !!name && (saved === name || saved.indexOf(name + ' ') === 0);
  }

  /**
   * Choose name in a select. 'exact' | 'one' | 'many' | 'added' | 'kept'.
   * o.force: the person asked for it (the bar's button), a held name may be replaced.
   * o.own: the value this script chose earlier; it may be replaced when it is still what the select holds.
   * o.ignore: an option this script added itself, not to count as a name of the list.
   */
  function pick(select, name, o) {
    try {
      o = o || {};
      if (!select || !select.options || typeof name !== 'string' || !name) return 'kept';
      var held = String(select.value || '');
      var mayReplace = !!o.force || (!!o.own && o.own === held);
      if (held && !mayReplace) return 'kept';
      var exact = 0, begins = [], added = null, i, opts = Array.prototype.slice.call(select.options);
      for (i = 0; i < opts.length; i++) {
        var v = String(opts[i].value);
        if (!v) continue;
        if (o.ignore && v === o.ignore) { added = opts[i]; continue; }
        if (v === name) exact++;
        else if (v.indexOf(name + ' ') === 0) begins.push(v);
      }
      if (exact) { select.value = name; return 'exact'; }
      if (begins.length === 1) { select.value = begins[0]; return 'one'; }
      if (begins.length > 1) { if (held && mayReplace) select.value = ''; return 'many'; }
      if (!added) {
        var op = select.ownerDocument.createElement('option');
        op.value = name; op.textContent = name;
        select.appendChild(op);
      }
      select.value = name;
      return String(select.value) === name ? 'added' : 'kept';
    } catch (e) { return 'kept'; }
  }

  function boot(doc) {
    var $ = function (id) { return doc.getElementById(id); };
    var sel = $('g-staff');
    if (!sel) return;
    var st = { touched: false, mine: false, auto: null, dismissed: false, busy: false, line: null, bar: null, timer: 0 };

    var css = doc.createElement('style');
    css.textContent = '#g-door[hidden]{display:none}' +
      '#g-door-bar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:8px 14px;background:#fef3c7;color:#0c0a09;border-bottom:1px solid #d6d3d1;font-size:14px}' +
      '#g-door-bar[hidden]{display:none}#g-door-bar span{flex:1 1 200px}' +
      '#g-door-bar button{min-height:44px;padding:0 14px;border:1px solid #0c0a09;border-radius:8px;background:#fff;font-weight:700}';
    (doc.head || doc.documentElement).appendChild(css);

    function setLine(text) {
      if (!st.line) {
        if (!text) return;
        st.line = doc.createElement('p');
        st.line.id = 'g-door'; st.line.className = 'hint'; st.line.hidden = true;
        sel.parentNode.insertBefore(st.line, sel.nextSibling);
      }
      st.line.textContent = text; st.line.hidden = !text;
    }
    function fire() {
      st.mine = true;
      try { sel.dispatchEvent(new window.Event('change', { bubbles: true })); } finally { st.mine = false; }
    }
    /** Apply a pick's answer: remember what this script chose, tell the person, let the till know. */
    function applied(res, before) {
      if (res === 'exact' || res === 'one' || res === 'added') {
        st.auto = { value: sel.value, added: res === 'added' };
        setLine(T.chosen);
        if (sel.value !== before) fire();
      } else if (res === 'many') {
        st.auto = null; setLine(T.many);
        if (sel.value !== before) fire();
      } else setLine('');
    }
    function run() {
      try {
        var name = signedIn();
        if (st.touched || !name) { setLine(''); return; }
        var before = sel.value, own = st.auto && st.auto.value === before ? before : '';
        applied(pick(sel, name, { own: own, ignore: st.auto && st.auto.added ? st.auto.value : '' }), before);
      } catch (e) { /* the till goes on */ }
    }
    function later() { try { if (!st.timer) st.timer = setTimeout(function () { st.timer = 0; run(); renderBar(); }, 0); } catch (e) { /* ditto */ } }

    sel.addEventListener('change', function () { if (!st.mine) { st.touched = true; setLine(''); } });
    sel.addEventListener('input', function () { if (!st.mine) { st.touched = true; setLine(''); } });
    if (window.MutationObserver) new window.MutationObserver(later).observe(sel, { childList: true });

    /* ---- the bar on the selling screen ---- */
    function savedStaff() {
      try {
        var s = JSON.parse(window.localStorage.getItem('pos_session_v1'));
        return s && typeof s === 'object' && typeof s.staff === 'string' ? s.staff.slice(0, 60) : '';
      } catch (e) { return ''; }
    }
    function makeBar(main) {
      var bar = doc.createElement('div');
      bar.id = 'g-door-bar'; bar.setAttribute('role', 'status'); bar.hidden = true;
      var msg = doc.createElement('span'), sell = doc.createElement('button'), keep = doc.createElement('button');
      sell.type = keep.type = 'button'; sell.id = 'g-door-sell'; keep.id = 'g-door-keep'; keep.textContent = T.keep;
      sell.onclick = function () { switchTo(); };
      keep.onclick = function () { st.dismissed = true; renderBar(); };
      bar.appendChild(msg); bar.appendChild(sell); bar.appendChild(keep);
      main.insertBefore(bar, main.firstChild);
      st.bar = { el: bar, msg: msg, sell: sell };
    }
    function renderBar() {
      try {
        var main = $('main'), name = signedIn(), saved = savedStaff();
        var on = !!main && !st.dismissed && !!name && !!saved && !same(saved, name) && !main.classList.contains('hide');
        if (!on) { if (st.bar) st.bar.el.hidden = true; return; }
        if (!st.bar) makeBar(main);
        var m = T.bar(saved, name), s = T.sell(name);
        if (st.bar.msg.textContent !== m) st.bar.msg.textContent = m;
        if (st.bar.sell.textContent !== s) st.bar.sell.textContent = s;
        st.bar.el.hidden = false;
      } catch (e) { /* ditto */ }
    }
    function gateShown(ms) {
      return new Promise(function (resolve) {
        var t0 = Date.now();
        (function tick() {
          var g = $('gate');
          if (g && !g.classList.contains('hide')) return resolve(true);
          if (Date.now() - t0 > ms) return resolve(false);
          setTimeout(tick, 50);
        })();
      });
    }
    /** The bar's button: the till's own header button (it refuses by itself while the cart is not empty), then the name at the gate. Never "התחל מכירה". */
    function switchTo() {
      if (st.busy) return;
      st.busy = true;
      try {
        var name = signedIn(), who = $('who-btn');
        if (!name || !who) { st.busy = false; return; }
        who.click();
        gateShown(2000).then(function (open) {
          try {
            if (open) {
              var before = sel.value;
              applied(pick(sel, name, { force: true, ignore: st.auto && st.auto.added ? st.auto.value : '' }), before);
            }
          } catch (e) { /* ditto */ }
          st.busy = false; renderBar();
        }, function () { st.busy = false; });
      } catch (e) { st.busy = false; }
    }

    var main = $('main'), who = $('h-staff');
    if (window.MutationObserver) {
      var ob = new window.MutationObserver(function () { renderBar(); });
      if (main) ob.observe(main, { attributes: true, attributeFilter: ['class'] });
      if (who) ob.observe(who, { childList: true, characterData: true, subtree: true });
    }
    run(); renderBar();
    window.addEventListener('load', later);
  }

  window.FreakTillDoor = { signedIn: signedIn, pick: pick, same: same, cleanName: cleanName };
  try { if (typeof document !== 'undefined' && document.getElementById) boot(document); } catch (e) { /* the till does not depend on this file */ }
})(window);
