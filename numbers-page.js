/* FREAK numbers: the page around numbers-logic.js (np0.3, 23/12/2026). It asks, keeps and draws; every word of the screen is made in the logic file.
 * Ways in, as the management screen: the session of FREAK צוות, or the personal code this browser holds when nobody is signed in (a fresh five-minute pass for every
 * request, in the body of a POST, then forgotten). Hours come from the schedule's web app with the schedule key this browser already keeps (same site;
 * read here, never written, logged or put in an address). The tournaments come through the door of the management server, only while L.TRN_ON is on.
 * Kept on the phone: the last answers, under a short hash of whose they are, so a screen with no signal says "as of" and not "nothing".
 * ?api=test asks the TEST copies. */
(function () {
  'use strict';
  var L = window.FreakNumbers, TEST = /[?&]api=test(&|$)/.test(location.search), G = 'https://script.google.com/macros/s/';
  var API = G + (TEST ? 'AKfycbz1aUaR698bq3Y2y2WhX1ng77i9BYrTBIP1ahDpNezYXqYPGJect3T64HOgB85FXytW' : 'AKfycbxUnoCfolEzKVkRRD2X3iBxc1BKUc29vn-f_rfxCN3M0POOv_tY34iJFrXAHjLwFAWiuQ') + '/exec';
  var APP_API = G + (TEST ? 'AKfycbxs0ebx-l1Z-kjWriJb8itLkUvTz1cbmhiqkxdEKMUe9cOTls_RAe-veNmB0QtWINl-Dw' : 'AKfycbyFl51NOb7BCmngZGamwe4Hn7xkoJjQBn9dvkBPswMOZa3yrPazmSYye3BDLEV5Xa7icA') + '/exec';
  var SCHED_API = G + 'AKfycbyBpSBlk-Z8R3cU4g9ADhW1JxRz0RG1c6CqEiOBTVD0_Ud27UWEE3s9tEoDpmeFMJznuw/exec';
  var APP_PAGE = 'https://epic-pita.github.io/freak-app/' + (TEST ? 't1/' : ''), IN = [APP_PAGE, 'ל-FREAK צוות'];
  var KEY = TEST ? 'l1_key_test' : 'l1_key', SID = 'freak_app_session', SCHED_KEY = 'freak_schedule_key', VIEW = TEST ? 'freak_numbers_view_t' : 'freak_numbers_view';
  var SIGN_IN = 'למסך הניהול נכנסים פעם אחת דרך FREAK צוות עם חשבון הגוגל ואז חוזרים לכאן.';
  var MIN = 60000, REFRESH = 5 * MIN;
  var $ = function (id) { return document.getElementById(id); }, host = $('screen'), msg = $('msg');
  var S = { who: '', trnOn: L.TRN_ON === true, refused: false, refusedWhy: '', now: Date.now(), today: '', schedKey: false, ui: { hr: 'month', tr: 'month', open: {} }, hw: null, clock: null, trn: null };
  var busy = {}, keyRefused = false, closed = false, DAY = 24 * 60 * MIN;
  var gen = { s: 0, t: 0 }, ctrls = { s: [], t: [] };      // gen: a request that began before a refusal, a shut screen or another person's sign-in is dropped when it answers

  // ---------- this browser's storage ----------
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function json(k) { try { return JSON.parse(get(k) || 'null'); } catch (e) { return null; } }
  function appSid() { var s = json(SID); return typeof s === 'string' && /^[A-Za-z0-9_-]{40,64}$/.test(s) ? s : ''; }
  function ownKey() { return keyRefused || appSid() ? '' : get(KEY); }   // a code is one person's: it never speaks for whoever is signed in
  function schedKey() { var k = get(SCHED_KEY); return /^[0-9a-fA-F]{32}$/.test(k) ? k : ''; }
  /** whose screen this is: one value made of EVERY credential that can fetch data here (the personal code, the app's sign-in, the schedule key), as short hashes and never
   *  the keys themselves. Used for what a request began under, for drawing, and for the saved view. Any change of any of the three is another person or none. */
  function who() { return L.tag(get(KEY)) + '|' + L.tag(get(SID)) + '|' + L.tag(get(SCHED_KEY)); }
  function token(kind) { return { w: who(), g: gen[kind], k: kind }; }
  function live(t) { return !closed && t.w === who() && t.g === gen[t.k]; }
  function young(slot) { return !!slot && !!slot.data && slot.at > 0 && Date.now() - slot.at < DAY; }
  function keep(slot) { return slot && slot.data ? { data: slot.data, at: slot.at, asText: slot.asText || '' } : null; }
  function saveView() {
    if (closed) return;
    if (get(KEY) || appSid()) put(VIEW, JSON.stringify({ v: 1, who: who(), hw: keep(S.hw), clock: keep(S.clock), trn: S.trn && S.trn.data ? { state: 'ok', data: S.trn.data, at: S.trn.at, asText: S.trn.asText || '' } : null }));
  }
  function loadView() {
    var o = json(VIEW);
    if (!o || o.v !== 1 || !o.who || o.who !== who()) return;
    { S.hw = o.hw ? { data: o.hw.data, at: o.hw.at, asText: o.hw.asText, err: '' } : null; S.clock = o.clock ? { data: o.clock.data, at: o.clock.at, asText: '', err: '' } : null; }
    if (!young(S.hw)) S.hw = null;
    if (!young(S.clock)) S.clock = null;
    if (o.trn && Date.now() - (o.trn.at || 0) < DAY) S.trn = { state: 'ok', data: o.trn.data, at: o.trn.at, asText: o.trn.asText, err: '' };
  }

  // ---------- drawing ----------
  function draw() {
    if (closed) return;
    if (who() !== S.who) { relogin(); return; }
    S.now = Date.now(); S.today = L.wall(S.now).iso; S.schedKey = !!schedKey() && !S.refused;
    var old = false;                                // numbers older than 24 hours are never shown, with an error or without one
    ['hw', 'clock', 'trn'].forEach(function (k) { if (S[k] && S[k].data && !young(S[k])) { S[k] = null; old = true; } });
    if (old) saveView();
    var y = window.scrollY, f = document.activeElement, sel = '';
    if (f && host.contains(f) && f.dataset && f.dataset.act) sel = '[data-act="' + f.dataset.act + '"]' + (f.dataset.box ? '[data-box="' + f.dataset.box + '"]' : '') + (f.dataset.v ? '[data-v="' + f.dataset.v + '"]' : '');
    try { host.innerHTML = L.render(S); } catch (e) { say('המסך לא הצליח להצטייר. לרענן את הדף.'); return; }
    if (sel) { var again = host.querySelector(sel); if (again) again.focus({ preventScroll: true }); }
    window.scrollTo(0, y);
    $('refresh').disabled = !!(busy.hw || busy.clock || busy.trn);
  }
  function say(text, link) {
    msg.textContent = text || '';
    if (text && link) { msg.appendChild(document.createTextNode(' ')); var a = document.createElement('a'); a.href = link[0]; a.textContent = link[1]; msg.appendChild(a); }
    msg.hidden = !text; msg.className = link ? 'flow' : '';
    clearTimeout(say.t); if (text && !link) say.t = setTimeout(function () { msg.hidden = true; }, 7000);
  }
  function shut(text) {                             // no right, or not signed in: nothing of the shop stays on the screen or on the phone
    closed = true; gen.s++; gen.t++; abortAll(); put(VIEW, null); S.hw = S.clock = S.trn = null;
    host.textContent = ''; $('refresh').hidden = true; say(text, IN);
  }

  // ---------- asking ----------
  /** Only a request that did not complete (no network, a time-out), a 429 and a 5xx are a lost connection: they reject, and the saved view may be shown. A 401, a 403, any other
   *  non-success status, and an answer that is not JSON (a Google sign-in page comes back as HTML with 200) resolve as a REFUSAL: { refused: true, error }. */
  function send(url, body, ms, kind) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms); (ctrls[kind] = ctrls[kind] || []).push(c);
    // the timer stays armed until the body is fully read: an answer whose body never ends is cut off like one that never began
    var done = function () { clearTimeout(t); var i = (ctrls[kind] || []).indexOf(c); if (i >= 0) ctrls[kind].splice(i, 1); };
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: c.signal }).then(function (r) {
      if (r.status === 429 || r.status >= 500) throw new Error('temporary ' + r.status);
      if (!r.ok) return { ok: false, success: false, refused: true, error: 'HTTP_' + r.status };
      return r.text().then(function (x) {
        var j = null; try { j = JSON.parse(x); } catch (e) { j = null; }
        return j && typeof j === 'object' && !Array.isArray(j) ? j : { ok: false, success: false, refused: true, error: 'UNREADABLE' };
      });
    }).then(function (v) { done(); return v; }, function (e) { done(); throw e; });
  }
  /** Google sometimes hands a POST over as a bare GET (the server never saw the body): the same request again, a few times */
  function ask(url, body, ms, kind, n) { return send(url, body, ms, kind).then(function (j) { return j && (j.error === 'GET_NOT_POST' || j.code === 'GET_NOT_POST') && (n || 0) < 3 ? ask(url, body, ms, kind, (n || 0) + 1) : j; }); }
  function abortAll() { ['s', 't'].forEach(function (k) { ctrls[k].forEach(function (c) { try { c.abort(); } catch (e) { /* already done */ } }); ctrls[k] = []; }); }
  function plus(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b || {}) o[k] = b[k]; return o; }
  /** one request to the management server by whichever way in this browser has */
  function server(body) {
    var k = ownKey(), sid = appSid();
    if (k) return ask(API, plus(body, { k: k }), 60000, 't').then(function (j) {
      if (j && (j.error === 'BAD_KEY' || j.error === 'NOT_ALLOWED') && sid) { keyRefused = true; return server(body); }
      return j;
    });
    if (!sid) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return ask(APP_API, { a: 'pass', sid: sid, aud: 'freak-board' }, 30000, 't').then(function (p) {
      if (p && p.ok === true && typeof p.pass === 'string') return ask(API, plus(body, { p: p.pass }), 60000, 't');
      var c = p && p.code;
      return { ok: false, error: c === 'signed_out' || c === 'not_active' ? 'SIGNED_OUT' : c === 'not_allowed' ? 'NOT_ALLOWED' : 'NO_APP' };
    });
  }
  function sched(action, body) { return ask(SCHED_API, plus(body, { action: action, k: schedKey() }), 90000, 's'); }
  function once(name, f) {
    if (busy[name] || closed) return Promise.resolve();
    busy[name] = true;
    var end = function () { busy[name] = false; draw(); };
    return f().then(end, end);
  }
  function down(what) { return navigator.onLine === false ? 'אין קליטה' : what + ' לא ענה'; }

  /** a refusal of the schedule (no right, a key it does not know, anything that is neither a lost connection nor a known temporary fault): the hours of this phone are gone,
   *  from memory and from the saved view, until the person signs in again. Only a lost connection may show the saved view. */
  var NO_RIGHT = /הרשאה|הרשאת|קישור|מפתח|לא תקף|לא נמצא בטאב/;
  function refuse(why) {
    S.refused = true; S.refusedWhy = /[א-ת]/.test(String(why || '')) ? String(why).slice(0, 160) : ''; S.hw = S.clock = null; gen.s++;
    (ctrls.s || []).forEach(function (c) { try { c.abort(); } catch (e) { /* already done */ } }); ctrls.s = [];
    saveView();
  }
  /** a read of the schedule into S[slot]: a lost connection keeps the last data and says why. An answer that is not a good one is a failure, never a zero. */
  function fromSchedule(slot, action, body, slim, after) {
    var miss = function (why) { var o = S[slot] || {}; S[slot] = { data: o.data || null, at: o.at || 0, asText: o.asText || '', err: String(why || down('הסידור')).slice(0, 160) }; };
    var tok = token('s');
    return once(slot, function () {
      return sched(action, body).then(function (j) {
        if (!live(tok)) return;
        var d = j && j.success ? slim(j) : null;
        if (d) { S.refused = false; S.refusedWhy = ''; S[slot] = { data: d, at: Date.now(), asText: after ? after(d) : '', err: '' }; }
        else if (j && j.success) miss('התשובה לא הייתה שלמה');
        else if (j && (j.refused === true || (j.retry !== true && NO_RIGHT.test(String(j.error || ''))))) refuse(j.error);   // the schedule's own refusals (no right, a key it does not know)
        else miss(j && j.error);                                               // a failed read (a busy lock, a Google read that failed): the saved view stays, the page says the hours were not read
        saveView();
      }, function () { if (live(tok)) { miss(''); saveView(); } });
    });
  }
  function loadTrn() {
    if (!S.trnOn) return Promise.resolve();
    var tok = token('t');
    return once('trn', function () {
      return server({ action: L.NUM_TRN_ACTION }).then(function (j) {
        if (!live(tok)) return;
        var e = j && j.error, o = S.trn || {}, TEMP = { SOURCE_DOWN: 1 };
        if (j && j.ok === true && j.off === true) S.trn = { state: 'off', data: null, at: 0, asText: '', err: '' };
        else if (j && j.ok === true) {
          var d = L.slimTrn(j);
          if (d) S.trn = { state: 'ok', data: d, at: Date.now(), asText: d.at, err: '' };
          else S.trn = { state: 'fail', data: null, at: 0, asText: '', err: 'התשובה לא הייתה שלמה' };
        } else if (e === 'BAD_ACTION' || e === 'UNKNOWN_ACTION') S.trn = { state: 'off', data: null, at: 0, asText: '', err: '' };
        else if (e === 'NOT_ALLOWED' || e === 'BOARD_ONLY') { shut('מסך הניהול פתוח רק למנהלים.'); return; }
        else if (e === 'BAD_KEY') { shut('הקוד השמור בדפדפן הזה לא התקבל. אפשר להיכנס דרך FREAK צוות.'); return; }
        else if (e === 'SIGNED_OUT' || e === 'BAD_PASS' || e === 'HTTP_401' || e === 'HTTP_403') { shut(SIGN_IN); return; }
        else if (j && (j.retry === true || TEMP[e])) S.trn = { state: 'fail', data: o.data || null, at: o.at || 0, asText: o.asText || '', err: 'השרת לא ענה' };
        else S.trn = { state: 'fail', data: null, at: 0, asText: '', err: 'התשובה לא התקבלה' };   // any other answer that came back: the old numbers are not used
        saveView();
      }, function () { if (!live(tok)) return; var o = S.trn || {}; S.trn = { state: 'fail', data: o.data || null, at: o.at || 0, asText: o.asText || '', err: down('השרת') }; saveView(); });
    });
  }
  function loadHours() {
    if (!schedKey()) return;
    fromSchedule('hw', 'mgrHoursWeeks', {}, L.slimWeeks, function (d) { return d.asOf; });
    fromSchedule('clock', 'mgrClock', {}, L.slimClock);
  }
  function loadAll() {
    if (closed) return;
    // no sign-in of the management screens in this browser: the same words as with the tournaments' answer SIGNED_OUT (who may see hours is decided by the schedule's server)
    if (!ownKey() && !appSid()) { shut(SIGN_IN); return; }
    loadTrn(); loadHours();
  }
  /** another person (or no one) is signed in now: nothing of the earlier person stays, in memory or on the phone, and everything is asked again */
  function relogin() {
    gen.s++; gen.t++; abortAll(); busy = {}; keyRefused = false; closed = false; S.refused = false; S.refusedWhy = ''; S.hw = S.clock = S.trn = null; S.who = who();
    put(VIEW, null); say(''); $('refresh').hidden = false; draw(); loadAll();
  }

  // ---------- taps ----------
  host.addEventListener('toggle', function (e) { var r = e.target.dataset && e.target.dataset.row; if (r && host.contains(e.target)) S.ui.open[r] = e.target.open; }, true);
  host.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act, box = b.dataset.box;
    if (a === 'range') { S.ui[box === 'hours' ? 'hr' : 'tr'] = b.dataset.v; draw(); }
    else if (a === 'retry') { if (box === 'trn') loadTrn(); else { S.refused = false; loadHours(); } draw(); }
  });
  $('refresh').addEventListener('click', function () { S.refused = false; loadAll(); draw(); });
  window.addEventListener('storage', function (e) { if (e.key === null || e.key === KEY || e.key === SID || e.key === SCHED_KEY) relogin(); });

  S.who = who(); loadView(); draw();
  loadAll();
  setInterval(function () { if (!document.hidden) loadAll(); }, REFRESH);
  window.addEventListener('online', loadAll);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { var t = S.trn && S.trn.at, h = S.hw && S.hw.at; if (Date.now() - Math.max(t || 0, h || 0) > MIN) loadAll(); } });
})();
