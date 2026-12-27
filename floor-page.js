/* FREAK "מה רץ ברקע": the page around floor-logic.js (flp0.1, 22/12/2026). It asks, keeps and sends; every word of a job is made in the logic file.
 * Ways in, as the management screen: the session of FREAK צוות, or the personal code only when nobody is signed in (a fresh five-minute pass for every
 * request, in the body of a POST, then forgotten). Who may see and who may press is decided by the server alone (L1x_Floor.gs); `can` only draws.
 * Kept on the phone: the last answer, for opening with no signal; and a press whose answer was not read yet, with its id, so that a lost answer or a
 * reload sends the SAME press. ?api=test asks the TEST copies. */
(function () {
  'use strict';
  var L = window.FreakFloor, TEST = /[?&]api=test(&|$)/.test(location.search), G = 'https://script.google.com/macros/s/';
  var API = G + (TEST ? 'AKfycbz1aUaR698bq3Y2y2WhX1ng77i9BYrTBIP1ahDpNezYXqYPGJect3T64HOgB85FXytW' : 'AKfycbxUnoCfolEzKVkRRD2X3iBxc1BKUc29vn-f_rfxCN3M0POOv_tY34iJFrXAHjLwFAWiuQ') + '/exec';
  var APP_API = G + (TEST ? 'AKfycbxs0ebx-l1Z-kjWriJb8itLkUvTz1cbmhiqkxdEKMUe9cOTls_RAe-veNmB0QtWINl-Dw' : 'AKfycbyFl51NOb7BCmngZGamwe4Hn7xkoJjQBn9dvkBPswMOZa3yrPazmSYye3BDLEV5Xa7icA') + '/exec';
  var APP_PAGE = 'https://epic-pita.github.io/freak-app/' + (TEST ? 't1/' : '');
  var REFUSED = TEST ? 'freak_floor_refused_t' : 'freak_floor_refused';
  var KEY = TEST ? 'l1_key_test' : 'l1_key', SID = 'freak_app_session', VIEW = TEST ? 'freak_floor_view_t' : 'freak_floor_view', OUT = TEST ? 'freak_floor_press_t' : 'freak_floor_press';
  var MIN = 60000, SAME = 10 * MIN, SETTLE = 600;     // SAME: how long another tap is still the same press
  var $ = function (id) { return document.getElementById(id); }, host = $('screen'), msg = $('msg'), help = $('help');
  var S = { srv: null, live: false, err: '', today: '', order: null, open: {}, sending: {}, said: {} };
  var loading = false, again = false, closed = false, whose = '', moved = -1e9, shown = '', back = null;

  // ---------- this browser's storage ----------
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* no storage: the press still goes, once */ } }
  function json(k) { try { return JSON.parse(get(k) || 'null'); } catch (e) { return null; } }
  function appSid() { var s = json(SID); return typeof s === 'string' && /^[A-Za-z0-9_-]{40,64}$/.test(s) ? s : ''; }
  function ownKey() { var k = appSid() ? '' : get(KEY); return k && get(REFUSED) === L.tag(k) ? '' : k; }
  /** a short hash of the sign-in the next request goes out with: the same order as server1 */
  function meTag() { return L.tag(ownKey() || appSid()); }
  function whoSync() {
    var tag = meTag();
    if (tag === whose) return false;
    whose = tag;
    put(VIEW, null);
    mem = {};
    S = { srv: null, live: false, err: '', today: '', order: null, open: {}, sending: {}, said: {} };
    closed = loading = again = false;
    shown = '';
    host.textContent = $('when').textContent = msg.textContent = '';
    msg.hidden = true;
    $('refresh').hidden = false;
    if (help.open) help.close();
    load();
    draw();
    return true;
  }
  /** this person's presses with no answer yet: { job: { tap, at } } */
  var mem = {};
  function waiting() { var o = json(OUT); return o && o.who === meTag() && o.jobs && typeof o.jobs === 'object' ? o.jobs : mem; }
  function wait(job, w) { var j = waiting(); if (w) j[job] = w; else delete j[job]; mem = j; put(OUT, Object.keys(j).length ? JSON.stringify({ who: meTag(), jobs: j }) : null); }

  // ---------- drawing ----------
  function draw() {
    if (whoSync() || closed) return;
    if (S.srv) {
      S.order = L.arrange(S.order, S.srv.rows || []); S.today = S.live ? S.srv.at.slice(0, 10) : isoNow();
      var ids = S.order.eye.join() + '|' + S.order.rest.join();
      if (shown && shown !== ids) moved = performance.now();               // rows changed their place: a tap that was already on its way is not taken
      shown = ids;
    }
    var y = window.scrollY, was = anchor(), f = document.activeElement, sel = '';
    if (f && host.contains(f)) sel = f.dataset.act ? '[data-id="' + f.dataset.id + '"]' : f.dataset.help ? '[data-help="' + f.dataset.help + '"]' : f.tagName === 'SUMMARY' ? '[data-row="' + f.parentNode.dataset.row + '"]>summary' : '';
    host.innerHTML = L.render(S);
    if (sel) { var a = host.querySelector(sel) || (f.dataset.id && host.querySelector('[data-row="' + f.dataset.id + '"]>summary')); if (a) a.focus({ preventScroll: true }); }
    var now = was && host.querySelector(was.sel);
    window.scrollTo(0, now ? window.scrollY + now.getBoundingClientRect().top - was.top : y);
    $('when').className = S.err ? 'ui-dim bad' : 'ui-dim';
    $('when').textContent = S.err ? S.err + (S.srv ? ' מוצג המצב מ' + (stale() ? L.at(S.srv.at, isoNow()).replace(/^ב-/, '-') : '-' + L.hm(S.srv.at)) + '.' : '') : S.live ? 'נבדק ב-' + L.hm(S.srv.at) : '';
    $('refresh').disabled = loading;
  }
  function isoNow() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  function stale() { return S.srv.at.slice(0, 10) !== isoNow(); }
  /** the first row in view keeps its place on the screen through a redraw */
  function anchor() {
    var l = host.querySelectorAll('.job');
    if (window.scrollY > 0) for (var i = 0; i < l.length; i++) { var r = l[i].getBoundingClientRect(); if (r.bottom > 60 && r.top < innerHeight) return { top: r.top, sel: '[data-row="' + l[i].dataset.row + '"]' }; }
    return null;
  }
  function shut(text) {                               // no right, or not signed in: nothing stays on the screen or on the phone
    closed = true; put(VIEW, null); S.srv = null; host.textContent = ''; $('refresh').hidden = true; $('when').textContent = '';
    msg.textContent = text; msg.hidden = false; var a = document.createElement('a'); a.href = APP_PAGE; a.className = 'go ui-btn main'; a.textContent = 'לפתוח את FREAK צוות'; msg.appendChild(a);
  }

  // ---------- asking (as event-page.js) ----------
  function send(url, body, ms) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: c.signal }).then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
  }
  /** Google sometimes hands a POST over as a bare GET (the server never saw the body): the same request again, a few times */
  function ask(url, body, ms, n) { return send(url, body, ms).then(function (j) { return j && (j.error === 'GET_NOT_POST' || j.code === 'GET_NOT_POST') && (n || 0) < 3 ? ask(url, body, ms, (n || 0) + 1) : j; }); }
  function plus(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
  /** The board's hourly build holds the same lock as a write, and the door then answers BUSY: the same request goes out again by itself, three times at most.
   *  A press carries its id, so a second arrival writes nothing twice. */
  var AGAIN = [1500, 3000, 6000];
  var MOVED = { ok: false, error: 'WHO_CHANGED' };
  /** A request belongs to one sign-in from the press to the answer: when another one took its place meanwhile, a write does not go out and an answer is not shown. */
  function server(body, n, tag) {
    tag = tag || meTag();
    if (meTag() !== tag) return Promise.resolve(MOVED);
    return server1(body).then(function (j) {
      if (meTag() !== tag) return MOVED;
      if (!j || j.error !== 'BUSY' || (n || 0) >= AGAIN.length) return j;
      return new Promise(function (go) { setTimeout(go, AGAIN[n || 0]); }).then(function () { return server(body, (n || 0) + 1, tag); });
    });
  }
  /** one request to the board's server by whichever way in this browser has */
  function server1(body) {
    var k = ownKey(), sid = appSid();
    if (k) return ask(API, plus(body, { k: k }), 60000).then(function (j) {
      if (j && (j.error === 'BAD_KEY' || j.error === 'NOT_ALLOWED') && ownKey() === k) {
        shut(j.error === 'BAD_KEY' ? 'הקוד השמור בדפדפן הזה לא התקבל. אפשר להיכנס דרך FREAK צוות.' : 'המסך הזה פתוח למנהלים ולבעלים.');
        put(REFUSED, L.tag(k));
        whose = meTag();
      }
      return j;
    });
    if (!sid) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return ask(APP_API, { a: 'pass', sid: sid, aud: 'freak-board' }, 30000).then(function (p) {
      if (p && p.ok === true && typeof p.pass === 'string') return appSid() === sid ? ask(API, plus(body, { p: p.pass }), 60000) : { ok: false, error: 'WHO_CHANGED' };
      var c = p && p.code;
      return { ok: false, error: c === 'signed_out' || c === 'not_active' ? 'SIGNED_OUT' : c === 'not_allowed' ? 'NOT_ALLOWED' : 'NO_APP' };
    });
  }
  function load() {
    if (whoSync()) return;
    if (closed) return;
    if (loading) { again = true; return; }
    loading = true; again = false; $('refresh').disabled = true;
    var asked = Date.now(), view = S;
    server({ action: 'floor.rows' }).then(function (j) {
      if (closed || view !== S || whoSync()) return;
      var e = j && j.error;
      if (j && j.ok && Array.isArray(j.rows)) { S.srv = j; S.live = true; S.err = ''; settle(asked); put(VIEW, JSON.stringify({ v: 1, who: meTag(), srv: j })); }
      else if (e === 'SIGNED_OUT') shut('למסך הזה נכנסים פעם אחת דרך FREAK צוות עם חשבון הגוגל ואז חוזרים לכאן.');
      else if (e === 'NOT_ALLOWED') shut('המסך הזה פתוח למנהלים ולבעלים.');
      else if (e === 'BAD_KEY') shut('הקוד השמור בדפדפן הזה לא התקבל. אפשר להיכנס דרך FREAK צוות.');
      else lost(e === 'BAD_PASS' || e === 'NO_APP' ? 'הכניסה דרך FREAK צוות לא ענתה.' : 'השרת לא ענה.');
    }, function () { if (view === S && !whoSync()) lost(navigator.onLine === false ? 'אין קליטה.' : 'השרת לא ענה.'); }).then(function () { if (view !== S) return; loading = false; draw(); if (again) load(); });
  }
  function lost(why) { S.err = why; S.live = false; }
  /** after a read that began at `asked`: a press with no answer is either written (its line is here) or it never arrived */
  function settle(asked) {
    var w = waiting();
    Object.keys(w).forEach(function (id) {
      var r = S.srv.rows.filter(function (x) { return x.id === id; })[0];
      if (S.sending[id] || w[id].at > asked) return;
      if ((r && r.ask && r.ask.tap === w[id].tap) || !r || Date.now() - w[id].at > SAME) { wait(id, null); delete S.said[id]; }
      else if (L.open(r.ask)) { wait(id, null); delete S.said[id]; }       // somebody else's request stands: it is the same run
      else S.said[id] = { text: 'הלחיצה האחרונה לא נרשמה. אפשר ללחוץ שוב.' };
    });
  }

  // ---------- a press ----------
  function newTap() {
    try { return 'f-' + crypto.randomUUID(); } catch (e) { return 'f-' + Date.now().toString(36) + '-' + String(Math.random()).slice(2, 14); }
  }
  function press(id) {
    if (S.sending[id] || closed) return;
    var w = waiting()[id], view = S;
    if (!w || Date.now() - w.at > SAME) { w = { tap: newTap(), at: Date.now() }; wait(id, w); }
    S.sending[id] = true; delete S.said[id]; S.open[id] = true; draw();
    var say = function (text) { S.said[id] = { text: text }; };
    server({ action: 'floor.rerun', job: id, tap: w.tap }).then(function (j) {
      if (closed || view !== S || whoSync()) return;
      var e = j && j.error, r = S.srv && S.srv.rows.filter(function (x) { return x.id === id; })[0];
      if (j && j.ok) { wait(id, null); if (r && j.ask) r.ask = j.ask; return; }
      if (e === 'SIGNED_OUT') { shut('למסך הזה נכנסים פעם אחת דרך FREAK צוות עם חשבון הגוגל ואז חוזרים לכאן.'); return; }
      if (e === 'PC_OFF' || e === 'NOT_ALLOWED' || e === 'NO_SUCH_JOB' || e === 'TAB_CHANGED' || e === 'BAD_TAP') wait(id, null);   // refused: nothing was written
      if (e === 'PC_OFF') { S.srv.pcOff = true; say('הבקשה לא נשלחה, כי המחשב בחנות כבוי או בלי אינטרנט.'); }
      else if (e === 'NOT_ALLOWED') { S.srv.can = false; say('רק מי שקיבל הרשאה מריץ שוב. הבקשה לא נשלחה.'); }
      else if (e === 'NO_SUCH_JOB') say('העבודה הזאת כבר לא ברשימה. לחצו "רענון".');
      else say('לא נשמר. נסו שוב בעוד רגע.');
    }, function () {
      if (view !== S || whoSync()) return;
      say('לא הגיעה תשובה. בודקים אם הבקשה נרשמה.');
    }).then(function () { if (view !== S) return; delete S.sending[id]; draw(); load(); });
  }
  function runTap(id) {
    if (whoSync() || !S.srv) return;
    var r = S.srv.rows.filter(function (x) { return x.id === id; })[0];
    if (r && L.may(S, r) && !S.sending[id]) press(id);
  }

  // ---------- taps ----------
  host.addEventListener('toggle', function (e) { var id = e.target.dataset && e.target.dataset.row; if (id && host.contains(e.target)) S.open[id] = e.target.open; }, true);
  host.addEventListener('click', function (e) { var b = e.target.closest('[data-act=run]'); if (b && performance.now() - moved > SETTLE) runTap(b.dataset.id); });
  $('refresh').addEventListener('click', function () { S.open = {}; S.order = null; load(); });

  // ---------- the help ----------
  function helpOpen(part) {
    back = document.activeElement; if (!help.open) help.showModal();
    var at = part ? $('help-' + part) : null; help.scrollTop = 0;
    if (at) { help.scrollTop = at.offsetTop - help.querySelector('.help-head').offsetHeight - 6; at.focus({ preventScroll: true }); }
  }
  help.addEventListener('close', function () { if (back && back.focus && document.contains(back)) back.focus({ preventScroll: true }); back = null; });
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target : null, b = t && t.closest('[data-help]');
    if (b) { e.preventDefault(); helpOpen(b.getAttribute('data-help')); } else if (t && (t.closest('[data-help-close]') || t === help)) help.close();
  });

  document.querySelector('.ui-home').href = APP_PAGE;
  whose = meTag();
  var kept = json(VIEW);
  if (kept && (!whose || kept.who !== whose)) put(VIEW, null);
  if (kept && kept.v === 1 && kept.who && kept.who === meTag() && kept.srv && kept.srv.rows) { S.srv = kept.srv; if (navigator.onLine === false) S.err = 'אין קליטה.'; }
  draw(); load();
  setInterval(function () { if (!document.hidden) load(); }, MIN);
  window.addEventListener('storage', function (e) {
    if (e.key === SID || e.key === KEY || e.key === null) whoSync();
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) load(); });
  window.addEventListener('online', load);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
})();
