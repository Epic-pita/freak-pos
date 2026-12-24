/* FREAK owner's screen: the page around owner-logic.js (op0.4, 23/12/2026). It asks and draws; every word of the rows is made in the logic file.
 * Ways in, as the management screen: the session of FREAK צוות, or the personal code this browser holds when nobody is signed in (a fresh five-minute pass for every
 * request, in the body of a POST, then forgotten). The server decides who sees the screen; a person with no right gets no number.
 * Nothing of the answer is kept on the phone or the computer: pay never rests in a browser. The open page keeps its last answer in memory, with its hour.
 * ?api=test asks the TEST copies. The "?" buttons open the help that owner.html carries. */
(function () {
  'use strict';
  var L = window.FreakOwner, TEST = /[?&]api=test(&|$)/.test(location.search), G = 'https://script.google.com/macros/s/';
  var API = G + (TEST ? 'AKfycbz1aUaR698bq3Y2y2WhX1ng77i9BYrTBIP1ahDpNezYXqYPGJect3T64HOgB85FXytW' : 'AKfycbxUnoCfolEzKVkRRD2X3iBxc1BKUc29vn-f_rfxCN3M0POOv_tY34iJFrXAHjLwFAWiuQ') + '/exec';
  var APP_API = G + (TEST ? 'AKfycbxs0ebx-l1Z-kjWriJb8itLkUvTz1cbmhiqkxdEKMUe9cOTls_RAe-veNmB0QtWINl-Dw' : 'AKfycbyFl51NOb7BCmngZGamwe4Hn7xkoJjQBn9dvkBPswMOZa3yrPazmSYye3BDLEV5Xa7icA') + '/exec';
  var APP_PAGE = 'https://epic-pita.github.io/freak-app/' + (TEST ? 't1/' : ''), IN = [APP_PAGE, 'ל-FREAK צוות'], MANAGE = ['./manage.html', 'למסך הניהול'];
  var KEY = TEST ? 'l1_key_test' : 'l1_key', SID = 'freak_app_session', MIN = 60000, REFRESH = 5 * MIN;
  var WIDE = window.matchMedia('(min-width: 1000px)');
  var $ = function (id) { return document.getElementById(id); }, host = $('screen'), msg = $('msg'), help = $('help');
  var S = { now: Date.now(), today: '', srv: null, srvErr: '', ui: { open: WIDE.matches ? { closed: true } : {} } };   // a computer opens with the closed month under the cards
  var busy = false, keyRefused = false, closed = false, back = null, whose = '';

  // ---------- this browser's storage: read only ----------
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function appSid() { var s = null; try { s = JSON.parse(get(SID) || 'null'); } catch (e) { s = null; } return typeof s === 'string' && /^[A-Za-z0-9_-]{40,64}$/.test(s) ? s : ''; }
  function ownKey() { return keyRefused || appSid() ? '' : get(KEY); }   // a code is one person's: it never speaks for whoever is signed in
  /** another person (or nobody) is signed in now: the page opens again from the start, and nothing of the person before is shown, kept or sent */
  function moved() { if ((appSid() || get(KEY)) === whose) return false; location.reload(); return true; }
  function never() { return new Promise(function () { /* the page is opening again */ }); }

  // ---------- drawing ----------
  function draw() {
    if (closed) return;
    S.now = Date.now(); S.today = L.wall(S.now).iso;
    var y = window.scrollY, f = document.activeElement, sum = f && host.contains(f) ? f.closest('summary') : null, q = f && host.contains(f) ? f.closest('[data-help]') : null, sel = '';
    if (q) sel = '[data-help="' + q.dataset.help + '"]';
    else if (sum) sel = sum.parentNode.dataset.row === 'month' ? '.month summary' : '[data-row="' + sum.parentNode.dataset.row + '"]>summary';
    try { host.innerHTML = L.render(S); } catch (e) { say('המסך לא הצליח להצטייר. לרענן את הדף.'); return; }
    if (sel) { var again = host.querySelector(sel); if (again) again.focus({ preventScroll: true }); }
    window.scrollTo(0, y);
    $('when').className = S.srvErr ? 'bad' : '';
    $('when').textContent = S.srvErr ? S.srvErr + (S.srv ? '. מוצג המצב מ-' + L.whenAt(S.srv.at, S.now) : '') : 'יום ' + L.LET[L.dow(S.today)] + ' ' + L.dm(S.today) + (S.srv ? ', עודכן ' + L.whenAt(S.srv.at, S.now) : '');
    $('refresh').disabled = busy;
  }
  function say(text, link) {
    msg.textContent = text || '';
    if (text && link) { msg.appendChild(document.createTextNode(' ')); var a = document.createElement('a'); a.href = link[0]; a.textContent = link[1]; msg.appendChild(a); }
    msg.hidden = !text; msg.className = link ? 'flow' : 'ui-toast';
    clearTimeout(say.t); if (text && !link) say.t = setTimeout(function () { msg.hidden = true; }, 7000);
  }
  function shut(text, link) {                       // no right, or not signed in: no number stays on the screen
    closed = true; S.srv = null;
    host.textContent = ''; $('refresh').hidden = true; $('when').textContent = ''; say(text, link);
  }

  // ---------- asking ----------
  function send(url, body, ms) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: c.signal }).then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
  }
  /** Google sometimes hands a POST over as a bare GET (the server never saw the body): the same request again, a few times */
  function ask(url, body, ms, n) { return send(url, body, ms).then(function (j) { return j && (j.error === 'GET_NOT_POST' || j.code === 'GET_NOT_POST') && (n || 0) < 3 ? ask(url, body, ms, (n || 0) + 1) : j; }); }
  /** one request to the owner's answer. An answer that comes after another person signed in is thrown away. */
  function server() {
    if (moved()) return never();
    return way().then(function (j) { return moved() ? never() : j; }, function (e) { if (moved()) return never(); throw e; });
  }
  /** by whichever way in this browser has */
  function way() {
    var k = ownKey(), sid = appSid();
    if (k) return ask(API, { action: 'owner.view', k: k }, 60000).then(function (j) {
      if (j && (j.error === 'BAD_KEY' || j.error === 'NOT_ALLOWED') && sid) { keyRefused = true; return way(); }   // a code of another kind: the app's sign-in decides
      return j;
    });
    if (!sid) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return ask(APP_API, { a: 'pass', sid: sid, aud: 'freak-board' }, 30000).then(function (p) {
      if (p && p.ok === true && typeof p.pass === 'string') return ask(API, { action: 'owner.view', p: p.pass }, 60000).then(function (j) { return j && j.error === 'BAD_KEY' ? { ok: false, error: 'NOT_READY' } : j; });
      var c = p && p.code;
      return { ok: false, error: c === 'signed_out' || c === 'not_active' ? 'SIGNED_OUT' : c === 'not_allowed' ? 'NOT_ALLOWED' : 'NO_APP' };
    });
  }
  /** the door may answer "busy, send again" (the board's hourly build holds its lock for a few seconds): the same request once more, after a moment */
  function again(j) { return j && j.ok === false && j.retry === true ? new Promise(function (r) { setTimeout(r, 1500); }).then(server) : j; }
  function down(what) { return navigator.onLine === false ? 'אין קליטה' : what + ' לא ענה'; }
  function load() {
    if (busy || closed) return;
    busy = true; draw();
    var end = function () { busy = false; draw(); };
    server().then(again).then(function (j) {
      if (j && j.ok && j.view === 'owner') { S.srv = L.merge(S.srv, j); S.srvErr = ''; return; }
      var e = j && j.error;
      if (e === 'SIGNED_OUT') shut('למסך הבעלים נכנסים פעם אחת דרך FREAK צוות עם חשבון הגוגל ואז חוזרים לכאן.', IN);
      else if (e === 'NOT_ALLOWED') shut('מסך הבעלים פתוח רק לבעלים. המספרים של החנות למנהלים נמצאים במסך הניהול.', MANAGE);
      else if (e === 'BAD_KEY') shut('הקוד השמור בדפדפן הזה לא התקבל. אפשר להיכנס דרך FREAK צוות.', IN);
      else S.srvErr = e === 'BAD_ACTION' || e === 'NOT_READY' ? 'השרת עוד לא מכיר את מסך הבעלים' : e === 'BAD_PASS' || e === 'NO_APP' ? 'הכניסה דרך FREAK צוות לא ענתה' : 'השרת לא ענה';
    }, function () { S.srvErr = down('השרת'); }).then(end, end);
  }

  // ---------- the help ----------
  function helpOpen(part) {
    back = document.activeElement;
    if (!help.open) help.showModal();
    var at = part ? $('help-' + part) : null;
    help.scrollTop = 0;
    if (at) { help.scrollTop = at.offsetTop - help.querySelector('.help-head').offsetHeight - 6; at.focus({ preventScroll: true }); }
  }
  help.addEventListener('close', function () { if (back && back.focus && document.contains(back)) back.focus({ preventScroll: true }); back = null; });
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    var b = t.closest('[data-help]');
    if (b) { e.preventDefault(); helpOpen(b.getAttribute('data-help') || ''); return; }
    if (t.closest('[data-help-close]') || t === help) help.close();   // the close button, or a tap on the dark area around the card
  });

  // ---------- taps ----------
  host.addEventListener('toggle', function (e) { var r = e.target.dataset && e.target.dataset.row; if (!r || !host.contains(e.target)) return; S.ui.open[r] = e.target.open;
    // on a computer the lines are cards and one of them is open under the others
    if (WIDE.matches && e.target.open && e.target.classList.contains('row')) Array.prototype.forEach.call(host.querySelectorAll('.row[open]'), function (d) { if (d !== e.target) d.open = false; }); }, true);
  host.addEventListener('click', function (e) { if (e.target.closest('#again')) load(); });
  $('refresh').addEventListener('click', load);

  document.querySelector('.ui-home').href = APP_PAGE;
  whose = appSid() || get(KEY); draw(); load();
  setInterval(function () { if (!document.hidden) load(); }, REFRESH);
  window.addEventListener('online', load);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - ((S.srv && S.srv.at) || 0) > MIN) load(); });
})();
