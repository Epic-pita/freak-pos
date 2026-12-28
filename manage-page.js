/* FREAK management: the page around manage-logic.js (mp0.4, 23/12/2026). It asks, keeps and sends; every word of the screen is made in the logic file.
 * Ways in, as the control board's page: the session of FREAK צוות, or the personal code this browser holds when nobody is signed in (a fresh five-minute pass for every
 * request, in the body of a POST, then forgotten). Tasks, names and calendars come from the schedule's web app with the schedule key this browser
 * already keeps (same site; read here, never written, logged or put in an address).
 * Kept on the phone: the last view, for opening with no signal, under a short hash of whose it is; and presses the schedule has not answered yet, each
 * with its own tap id, so a lost answer or a double tap is one task. ?api=test asks the TEST copies. */
(function () {
  'use strict';
  var L = window.FreakManage, TEST = /[?&]api=test(&|$)/.test(location.search), G = 'https://script.google.com/macros/s/';
  var API = G + (TEST ? 'AKfycbz1aUaR698bq3Y2y2WhX1ng77i9BYrTBIP1ahDpNezYXqYPGJect3T64HOgB85FXytW' : 'AKfycbxUnoCfolEzKVkRRD2X3iBxc1BKUc29vn-f_rfxCN3M0POOv_tY34iJFrXAHjLwFAWiuQ') + '/exec';
  var APP_API = G + (TEST ? 'AKfycbxs0ebx-l1Z-kjWriJb8itLkUvTz1cbmhiqkxdEKMUe9cOTls_RAe-veNmB0QtWINl-Dw' : 'AKfycbyFl51NOb7BCmngZGamwe4Hn7xkoJjQBn9dvkBPswMOZa3yrPazmSYye3BDLEV5Xa7icA') + '/exec';
  var SCHED_API = G + 'AKfycbyBpSBlk-Z8R3cU4g9ADhW1JxRz0RG1c6CqEiOBTVD0_Ud27UWEE3s9tEoDpmeFMJznuw/exec';
  var COUNT_API = G + (TEST ? 'AKfycbwem7TUlt0TW2QJHqJ8c4G7ZMkDm9zaYe97mqsI3bzTeyOq0eonV3J2W6bD9_udZft2' : 'AKfycbzZcnV-OvyDUbwJXpraSAaQrqLbF5FYgtoONr6XCfLIWxg8ifenqzvDAVjALKwzBCr1') + '/exec';   // keeps the pictures of the tasks
  var countPass = window.FreakPass ? window.FreakPass.make('freak-count', TEST) : null;
  var APP_PAGE = 'https://epic-pita.github.io/freak-app/' + (TEST ? 't1/' : ''), IN = [APP_PAGE, 'ל-FREAK צוות'];
  var KEY = TEST ? 'l1_key_test' : 'l1_key', SID = 'freak_app_session', SCHED_KEY = 'freak_schedule_key', VIEW = TEST ? 'freak_manage_view_t' : 'freak_manage_view', OUT = 'freak_manage_out', UNDONE = 'freak_manage_undone';
  var MIN = 60000, REFRESH = 5 * MIN, BOARD_MS = 15 * MIN, WEEK_MS = 30 * MIN, HOLD = 5000;
  var $ = function (id) { return document.getElementById(id); }, host = $('screen'), msg = $('msg'), WIDE = window.matchMedia('(min-width: 880px)');
  var S = { now: Date.now(), today: '', srv: null, srvErr: '', tasks: null, board: null, weeks: {}, weekErr: '', me: null, who: null, clock: null, schedKey: false, outbox: [], pending: {}, kept: {}, pics: {}, rows: null, ui: { open: WIDE.matches ? { tasks: true } : {} } };   // a computer opens with the tasks under the cards
  var busy = {}, again = {}, fixing = '', repTap = '', opened = false, keyRefused = false, sending = false, closed = false, armT = 0, flying = {}, held = {}, downT = 0, drawLater = false, whose = '', touched = false, fresh = true;   // fresh: the next answer of the tasks sets the list anew (the page has just opened, or "רענון"), until something on the screen is pressed

  // ---------- this browser's storage ----------
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function json(k) { try { return JSON.parse(get(k) || 'null'); } catch (e) { return null; } }
  function appSid() { var s = json(SID); return typeof s === 'string' && /^[A-Za-z0-9_-]{40,64}$/.test(s) ? s : ''; }
  function ownKey() { return keyRefused || appSid() ? '' : get(KEY); }   // a code is one person's: it never speaks for whoever is signed in
  function schedKey() { var k = get(SCHED_KEY); return /^[0-9a-fA-F]{32}$/.test(k) ? k : ''; }
  function meTag() { return L.tag(appSid() || get(KEY)); }
  /** another person (or nobody) is signed in now: the page opens again from the start, and nothing of the person before is shown, kept or sent */
  function moved() { if (meTag() === whose) return false; location.reload(); return true; }
  function never() { return new Promise(function () { /* the page is opening again */ }); }
  function saveView() {
    if (S.srv && meTag() && meTag() === whose) put(VIEW, JSON.stringify({ v: 1, who: meTag(), sched: L.tag(schedKey()), srv: S.srv, tasks: S.tasks, board: S.board, weeks: S.weeks, me: S.who }));
  }
  function loadView() {
    var o = json(VIEW);
    if (!o || o.v !== 1 || !o.who || o.who !== meTag()) return;
    S.srv = o.srv || null;
    if (o.sched && o.sched === L.tag(schedKey())) { S.tasks = o.tasks || null; S.board = o.board || null; S.weeks = o.weeks || {}; S.who = o.me || null; }
  }

  // ---------- drawing ----------
  /** a value inside [data-x="..."] of a selector: a supplier's name may hold a quote mark (בע"מ), and an unescaped one throws */
  function q(v) { return String(v === undefined ? '' : v).replace(/["\\]/g, '\\$&').replace(/\n/g, '\\a '); }
  function draw() {
    if (closed) return;
    if (downT) { drawLater = true; return; }          // a button is being pressed: a redraw now would replace it and the browser would drop the click
    drawLater = false;
    S.now = Date.now(); S.today = L.wall(S.now).iso; S.schedKey = !!schedKey(); S.pending = {};
    S.outbox.forEach(function (o) { if (o.action === 'taskSet') S.pending[o.params.taskId] = { tapId: o.tapId, word: o.params.state, wait: o.wait, refused: o.refused, undo: !!o.hold && !o.sent && o.hold > S.now }; });
    // an open stack stays whole until it is closed or the list is read again
    if (S.rowsFor !== (S.who && S.who.id) && !(S.rows || []).some(function (r) { return r.g && S.ui.open[r.g]; })) { S.rows = null; S.rowsFor = S.who && S.who.id; }   // it is known now which tasks are mine: the list is set once more
    S.rows = S.tasks && S.tasks.data ? L.arrange(S.ui.open.tasks ? S.rows : null, S.tasks.data, S.who && S.who.id, S.ui.open) : null;
    var y = window.scrollY, was = anchor(), f = document.activeElement, act = f && host.contains(f) ? f.closest('[data-act],summary') : null, mine = f && host.contains(f) ? f.closest('[data-task]') : null, sel = '';
    if (act) sel = act.dataset.act ? '[data-act="' + act.dataset.act + '"]' + (act.dataset.id ? '[data-id="' + q(act.dataset.id) + '"]' : '') : '[data-row="' + q(act.parentNode.dataset.row) + '"]>summary';
    try { host.innerHTML = L.render(S); } catch (e) { say('המסך לא הצליח להצטייר. לרענן את הדף.'); return; }
    try { if (window.FreakManageMarks) window.FreakManageMarks(); } catch (e) { }          // the small "?" may be missing, the screen may not
    var floor = host.querySelector('.floor-link');
    if (floor && TEST) floor.search = '?api=test';
    var again = sel && host.querySelector(sel);
    if (!again && mine) {                             // the button is gone (it was pressed): the keyboard stays on the line of its task
      mine = host.querySelector('[data-task="' + q(mine.dataset.task) + '"]'); again = mine;
      if (again) again.tabIndex = -1;
    }
    if (again) again.focus({ preventScroll: true });
    var at = was && host.querySelector(was.sel);
    window.scrollTo(0, at ? window.scrollY + at.getBoundingClientRect().top - was.top : y);
    $('when').className = S.srvErr ? 'bad' : '';
    $('when').textContent = S.srvErr ? S.srvErr + (S.srv ? '. מוצג המצב מ-' + L.whenAt(S.srv.at, S.now) : '') : 'יום ' + L.LET[L.dow(S.today)] + ' ' + L.dm(S.today) + (S.srv ? ', עודכן ' + L.whenAt(S.srv.at, S.now) : '');
    $('give').hidden = !S.schedKey || !allowed();
    $('who').textContent = (S.who && S.who.names[S.who.id]) || '';
    $('refresh').disabled = !!busy.srv;
  }
  /** what the eye (and the finger) is on: the first line or stack in view of the tasks, whichever list it stands in; else the first title in view of a box or of a list; else the box that is
   *  in view. Never one inside a closed line: the browser gives it a place all the same. It keeps its place on the screen through a redraw. */
  function anchor() {
    var l = host.querySelectorAll('[data-task],[data-at],.stack>summary,.sub>summary,.row>summary,.row'), pick = null;
    if (!(window.scrollY > 0) && !touched) return null;      // nobody has touched the page yet: it stays at its top while it loads
    for (var i = 0; i < l.length; i++) {
      var e = l[i], box = e.tagName === 'SUMMARY' ? e.parentNode : null, d = e.dataset, line = !!(d.task || d.at || (box && box.matches('.stack'))), rank = line ? 3 : box ? 2 : 1;
      if ((box ? box.parentNode : e.matches('.row') ? e.parentNode : e).closest('details:not([open])')) continue;
      var r = e.getBoundingClientRect();
      if (r.bottom > 60 && r.top < innerHeight && (!pick || rank > pick.rank)) pick = { rank: rank, line: line, top: r.top, sel: box ? '[data-row="' + q(box.dataset.row) + '"]>summary' : d.task ? '[data-task="' + q(d.task) + '"]' : d.at ? '[data-at="' + q(d.at) + '"]' : '#' + e.id };
    }
    return window.scrollY > 0 || (pick && pick.line) ? pick : null;
  }
  function say(text, link) {
    msg.textContent = text || '';
    if (text && link) { msg.appendChild(document.createTextNode(' ')); var a = document.createElement('a'); a.href = link[0]; a.textContent = link[1]; msg.appendChild(a); }
    msg.hidden = !text; msg.className = link ? 'flow' : /^✓/.test(text || '') ? 'ui-toast ok' : 'ui-toast';
    clearTimeout(say.t); if (text && !link) say.t = setTimeout(function () { msg.hidden = true; }, 7000);
  }
  function shut(text) {                             // no right, or not signed in: nothing of the shop stays on the screen or on the phone
    closed = true; put(VIEW, null); S.srv = S.tasks = S.board = S.me = S.who = null; S.weeks = {};
    host.textContent = ''; $('give').hidden = $('refresh').hidden = true; $('when').textContent = $('who').textContent = ''; say(text, IN);
  }

  // ---------- asking ----------
  function send(url, body, ms, keep) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: c.signal, keepalive: !!keep }).then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
  }
  /** Google sometimes hands a POST over as a bare GET (the server never saw the body): the same request again, a few times */
  function ask(url, body, ms, n, keep) { return send(url, body, ms, keep).then(function (j) { return j && (j.error === 'GET_NOT_POST' || j.code === 'GET_NOT_POST') && (n || 0) < 3 ? ask(url, body, ms, (n || 0) + 1, keep) : j; }); }
  function plus(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b || {}) o[k] = b[k]; return o; }
  /** one request to the management server. An answer that comes after another person signed in is thrown away. */
  function server(body) {
    if (moved()) return never();
    return way(body).then(function (j) { return moved() ? never() : j; }, function (e) { if (moved()) return never(); throw e; });
  }
  /** by whichever way in this browser has */
  function way(body) {
    var k = ownKey(), sid = appSid();
    if (k) return ask(API, plus(body, { k: k }), 60000).then(function (j) {
      if (j && (j.error === 'BAD_KEY' || j.error === 'NOT_ALLOWED') && sid) { keyRefused = true; return way(body); }   // a code of another kind: the app's sign-in decides
      return j;
    });
    if (!sid) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return ask(APP_API, { a: 'pass', sid: sid, aud: 'freak-board' }, 30000).then(function (p) {
      if (p && p.ok === true && typeof p.pass === 'string') return ask(API, plus(body, { p: p.pass }), 60000);
      var c = p && p.code;
      return { ok: false, error: c === 'signed_out' || c === 'not_active' ? 'SIGNED_OUT' : c === 'not_allowed' ? 'NOT_ALLOWED' : 'NO_APP' };
    });
  }
  function sched(action, body, keep) { return ask(SCHED_API, plus(body, { action: action, k: schedKey() }), 90000, 0, keep); }
  function once(name, f) {                          // one request of a kind at a time
    if (busy[name] || closed) return Promise.resolve();
    busy[name] = true; again[name] = null;
    var end = function () { busy[name] = false; draw(); if (again[name]) again[name](); };
    return f().then(end, end);
  }
  function down(what) { return navigator.onLine === false ? 'אין קליטה' : what + ' לא ענה'; }

  function loadServer() {
    return once('srv', function () {
      return server({ action: 'manage', open: !opened }).then(function (j) {
        if (j && j.ok) { opened = true; S.srv = L.merge(S.srv, j); S.srvErr = ''; saveView(); return; }
        var e = j && j.error;
        if (e === 'SIGNED_OUT') shut('למסך הניהול נכנסים פעם אחת דרך FREAK צוות עם חשבון הגוגל ואז חוזרים לכאן.');
        else if (e === 'NOT_ALLOWED') shut('מסך הניהול פתוח רק למנהלים.');
        else if (e === 'BAD_KEY') shut('הקוד השמור בדפדפן הזה לא התקבל. אפשר להיכנס דרך FREAK צוות.');
        else lost(e === 'BAD_PASS' || e === 'NO_APP' ? 'הכניסה דרך FREAK צוות לא ענתה' : 'השרת לא ענה');
      }, function () { lost(down('השרת')); });
    });
  }
  function lost(why) { S.srvErr = why; }

  /** a read of the schedule into S[slot] = { data, at, err }: a failure keeps the last data and says why */
  function fromSchedule(slot, action, body) {
    var miss = function (why) { var o = S[slot] || {}; S[slot] = { data: o.data || null, at: o.at || 0, asked: o.asked || 0, err: String(why || down('הסידור')).slice(0, 160) }; };
    var asked = Date.now();
    return once(slot, function () {
      return sched(action, body).then(function (j) { if (j && j.success) { S[slot] = { data: j, at: Date.now(), asked: asked, err: '' }; if (slot === 'tasks' && fresh) { fresh = false; S.rows = null; } } else miss(j && j.error); }, function () { miss(''); }).then(saveView);
    });
  }
  /** the list as it is after a write: one more read, also when one that began before the write is still on its way */
  function reloadTasks() { if (busy.tasks) again.tasks = reloadTasks; else fromSchedule('tasks', 'mgrTasks'); }
  function loadWeeks(n) {                           // one week after the other: each answer reads every calendar of the shop
    var base = L.sunday(L.wall(Date.now()).iso), p = Promise.resolve(true);
    Object.keys(S.weeks).forEach(function (k) { if (k < base) delete S.weeks[k]; });
    return once('weeks', function () {
      for (var i = 0; i < n; i++) p = p.then(one.bind(null, L.add(base, 7 * i)));
      return p.then(null, function () { S.weekErr = down('הסידור'); }).then(saveView);
    });
    function one(w, go) {
      if (!go || (S.weeks[w] && Date.now() - S.weeks[w].at < WEEK_MS)) return go;
      return sched('mgrWeekEvents', { week: w }).then(function (j) {
        if (!j || !j.success) { S.weekErr = String((j && j.error) || down('הסידור')).slice(0, 160); return false; }
        S.weekErr = '';
        S.weeks[w] = { at: Date.now(), data: { warnings: j.warnings || [], chugWarnings: j.chugWarnings || [], chugsUnread: j.chugsUnread === true, days: j.days.map(function (d) {
          return { iso: d.iso, closed: d.closed, closedWhy: d.closedWhy, events: (d.events || []).map(function (e) { return { title: e.title, time: e.time }; }) }; }) } };
        draw(); return true;
      });
    }
  }
  function slim(j) { return { people: j.people || [], nextShift: j.nextShift || '', openerNext: j.openerNext || '', today: j.today, name: (j.me && j.me.name) || '', tasks: { given: (j.tasks && j.tasks.given) || [] } }; }
  /** who I am in the schedule and the first names by staff code: for "מחכות לך" and for whom a repeating task is. Kept with the view, read again once a day. */
  function known(m, id) {
    var by = {}, names = {};
    m.people.forEach(function (p) { var f = p.name.split(' ')[0]; by[f] = (by[f] || 0) + 1; });
    m.people.forEach(function (p) { var f = p.name.split(' ')[0]; names[p.id] = by[f] > 1 ? p.name : f; });
    S.who = { id: id, names: names, at: Date.now(), tag: L.tag(schedKey()) };
  }
  function loadWho() {
    if (S.who && S.who.tag !== L.tag(schedKey())) S.who = null;                       // another person signed in to the schedule here
    if (closed || (S.who && Date.now() - S.who.at < 86400000)) return;
    once('who', function () { return sched('tasksMe').then(function (j) { if (j && j.success && j.me) { known(slim(j), j.me.id); saveView(); } }); });
  }
  function loadMe() {
    S.meLoading = true; draw();
    return once('meRead', function () {
      return sched('tasksMe').then(function (j) { if (j && j.success) { S.me = slim(j); if (j.me) known(S.me, j.me.id); } else say('המשימות שנתת לא נקראו. לנסות שוב.'); }, function () { say(down('הסידור') + '. לנסות שוב.'); }).then(function () { S.meLoading = false; });
    });
  }
  function loadClock() {
    S.clockLoading = true; draw();
    var bad = function () { S.clock = { err: 'השעון לא נקרא. אפשר לנסות שוב אחרי ריענון.' }; };
    return once('clockRead', function () {
      return sched('mgrClock').then(function (j) {
        var l = j && j.success ? j.inNow || (j.clock && j.clock.inNow) : null;
        if (!l) return bad();
        S.clock = { names: l.map(function (x) { var t = /(\d{1,2}:\d{2})(?::\d{2})?$/.exec(String(x.start || '')); return { name: x.name, at: t ? t[1] : '' }; }) };
      }, bad).then(function () { S.clockLoading = false; });
    });
  }
  /** the management server said yes to this person, now or in the view this phone kept: only then is the schedule asked and "לתת משימה" shown */
  function allowed() { return opened || !!S.srv; }
  function loadAll(force) {
    if (closed) return;
    var first = loadServer();
    if (allowed()) return loadSched(force);
    first.then(function () {
      if (closed) return;
      if (allowed()) { loadSched(force); return flush(); }
      if (!schedKey() || !S.srvErr) return;                         // no answer from the management server: said, not "loading" for ever
      ['tasks', 'board'].forEach(function (k) { S[k] = { data: null, at: 0, asked: 0, err: 'השרת לא ענה' }; }); draw();
    });
  }
  function loadSched(force) {
    if (!schedKey()) return;
    fromSchedule('tasks', 'mgrTasks').then(loadWho);
    if (force || !S.board || S.board.err || Date.now() - S.board.at > BOARD_MS || L.wall(S.board.at).iso !== L.wall(Date.now()).iso) fromSchedule('board', 'weekBoard', { view: 'staff' });
    loadWeeks(2);
  }

  // ---------- presses (the outbox) ----------
  function outTag() { return L.tag(schedKey()); }
  function outRead() { var o = json(OUT); return o && Array.isArray(o.items) ? o.items : []; }
  /** this person's presses from the phone; another person's stay there until that person is back */
  function outLoad() { S.outbox = outRead().filter(function (i) { return i && i.who === outTag(); }); S.outbox.forEach(function (i) { held[i.tapId] = true; if (!i.refused) i.wait = true; }); }
  /** held: the presses this copy of the page loaded or made. It writes over these only: a press of another open copy, or of another person, stays */
  function outSave() {
    S.outbox.forEach(function (o) { held[o.tapId] = true; });
    var all = outRead().filter(function (i) { return i && !held[i.tapId]; }).concat(S.outbox);
    return put(OUT, all.length ? JSON.stringify({ items: all }) : null);
  }
  /** the tap ids of the last 30 presses that were taken back: only this mark stops another open copy from sending one (a press missing from the storage says nothing) */
  function undone() { var l = json(UNDONE); return Array.isArray(l) ? l : []; }
  function tapId() { try { return crypto.randomUUID(); } catch (e) { return Date.now() + '-' + String(Math.random()).slice(2, 14); } }
  /** hold: the press waits HOLD on the phone and can be taken back; a closed task does not open again.
   * Sent once: at the end of its HOLD (a timer armed for the nearest end, also after the page was opened again), when a press that is not held comes after it
   * (the order of the presses stays), and the moment the page is hidden or left (leave: the answer may never be read; the tap id makes a repeat one task). */
  function press(action, params, hold) {
    var w = L.wall(Date.now());
    if (!hold) S.outbox.forEach(function (o) { if (!o.sent) o.hold = 0; });
    S.outbox.push({ who: outTag(), tapId: tapId(), action: action, params: params, deviceAt: w.iso + ' ' + w.hm, hold: hold ? Date.now() + HOLD : 0 });
    arm();
    if (!outSave()) say('הטלפון לא שומר נתונים של האתר. לא לסגור את המסך עד שהמשימה נשמרת.');
    draw(); flush();
  }
  function drop(id) { S.outbox = S.outbox.filter(function (o) { return o.tapId !== id; }); outSave(); arm(); }
  /** one timer, set for the nearest end of a HOLD */
  function arm() {
    clearTimeout(armT); armT = 0;
    var next = 0; S.outbox.forEach(function (o) { if (!o.sent && o.hold > Date.now() && (!next || o.hold < next)) next = o.hold; });
    if (next) armT = setTimeout(function () { armT = 0; flush(); draw(); arm(); }, Math.max(next - Date.now(), 0) + 20);
  }
  /** the answer to one sent press (keep: the page may be gone before it comes) */
  function post(o, keep) {
    if (undone().indexOf(o.tapId) >= 0) { drop(o.tapId); draw(); return Promise.resolve(true); }   // taken back in another open copy of the page
    flying[o.tapId] = true; o.sent = true; o.wait = false; outSave(); draw();
    return sched(o.action, plus(o.params, { tapId: o.tapId, deviceAt: o.deviceAt }), keep).then(function (j) {
      delete flying[o.tapId];
      if (j && j.success) {
        if (o.action === 'taskSet') S.kept[o.params.taskId] = { word: o.params.state, at: Date.now() };
        drop(o.tapId); S.me = slim(j); say(j.dup || !j.message ? '✓ נשמר' : String(j.message)); draw(); reloadTasks(); return true;
      }
      if (j && !j.retry && typeof j.error === 'string') o.refused = j.error.slice(0, 200); else o.wait = true;   // the schedule's own refusal is said on the line
      outSave(); draw(); return !!o.refused;
    }, function () { delete flying[o.tapId]; o.wait = true; outSave(); draw(); return false; });
  }
  function flush() {
    var o = S.outbox.filter(function (x) { return !x.refused && !flying[x.tapId] && !(x.hold > Date.now()); })[0];
    if (sending || closed || !o || !schedKey() || !allowed()) return;
    sending = true;
    post(o).then(function (more) { sending = false; if (more) flush(); }, function () { sending = false; });
  }
  /** the page is hidden or going: every press waiting out its HOLD counts as confirmed and goes now, all together, by a request that outlives the page */
  function leave() {
    if (closed || !schedKey() || !allowed()) return;
    S.outbox.forEach(function (o) { if (!o.sent) o.hold = 0; });
    S.outbox.filter(function (o) { return !o.refused && !flying[o.tapId] && !o.sent; }).forEach(function (o) { post(o, true); });
    arm();
  }

  /** an item of ours that arrived at the Kingdom. The server writes it once, so a press sent again is the same answer. */
  function kingdom(id) {
    var at = id.lastIndexOf('|'), end = function (text) { S.kingBusy = false; say(text); draw(); };
    S.kingBusy = true; draw();
    server({ action: 'fails.kingdom', order: id.slice(0, at), code: id.slice(at + 1) }).then(function (j) {
      if (!j || !j.ok) return end('לא נשמר. ללחוץ שוב.');
      S.ui.king = ''; if (S.srv) S.srv = L.merge(S.srv, plus(S.srv, { arrive: j.arrive })); saveView(); end('✓ נשמר');
    }).catch(function () { end(down('השרת') + '. אפשר ללחוץ שוב, זה לא יירשם פעמיים.'); });
  }

  /** the pictures of a task that was handed in, by a pass, into memory only. The server decides who may look. */
  function picsLoad(id) {
    var T = S.tasks && S.tasks.data, all = ((T && T.done) || []).concat((S.me && S.me.tasks && S.me.tasks.given) || []), t = all.filter(function (x) { return x.id === id && x.pics; })[0];
    if (!t || !countPass) return;
    countPass.get().then(function (p) {
      if (!p) return say('כדי לראות תמונות נכנסים פעם אחת', IN);
      t.pics.forEach(function (ref) {
        var v = S.pics[ref]; if (v && v.state !== 'wait') return;
        S.pics[ref] = { state: 'loading' };
        ask(COUNT_API, { action: 'taskPhotoGet', ref: ref, p: p }, 60000).then(function (j) {
          S.pics[ref] = j && j.ok && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(j.imageBase64) ? { state: 'ok', data: j.imageBase64 } : { state: j && j.error === 'NOT_ALLOWED' ? 'no' : 'wait' };
        }, function () { S.pics[ref] = { state: 'wait' }; }).then(draw);
      });
      draw();
    });
  }

  // ---------- the two forms ----------
  function opt(sel, v, t) { var o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); }
  function people(to) {
    var sel = $('gTo'), k; sel.textContent = ''; sel.disabled = !S.me;
    if (!S.me) { opt(sel, '', 'הרשימה נטענת…'); return; }
    opt(sel, '', 'לבחור');
    if ($('gRep').value !== 'once') for (k in L.REP_TO) opt(sel, k, L.REP_TO[k]);
    else { opt(sel, 'next', 'המשמרת הבאה' + (S.me.nextShift ? ' (' + S.me.nextShift + ')' : '')); opt(sel, 'opener', 'מי שפותח' + (S.me.openerNext ? ' (' + S.me.openerNext + ')' : '')); }
    S.me.people.forEach(function (p) { opt(sel, p.id, (S.who && S.who.names[p.id]) || p.name); });
    if (to) sel.value = to;
    if (sel.selectedIndex < 0) sel.value = '';
  }
  /** the form by how often: once has a due day, a repeating one has its day of the week or of the month */
  function repShow() {
    $('gErr').textContent = '';                       // what was wrong belongs to the form as it was
    var r = $('gRep').value; $('gDueBox').hidden = r !== 'once'; $('gWeek').hidden = r !== 'week'; $('gMonth').hidden = r !== 'month'; $('gBy').hidden = r !== 'once'; $('gPicBox').hidden = r !== 'once';
    $('gH').textContent = r === 'once' ? 'לתת משימה' : 'משימה קבועה'; $('gSend').textContent = r === 'once' ? 'לשלוח' : 'לשמור';
  }
  /** the pictures a task asks for: names = what is in each one; one picture has no name of its own */
  function picShow(names) {
    var many = $('gPic').value === 'many', box = $('gNames');
    if (names) { box.textContent = ''; names.forEach(picLine); }
    box.hidden = $('gMore').hidden = !many;
  }
  function picLine(v) {
    var i = $('gNames').children.length, n = document.createElement('input');
    n.type = 'text'; n.maxLength = 40; n.value = v || ''; n.placeholder = ['למשל: צד קדמי', 'למשל: צד אחורי'][i] || 'עוד תמונה'; n.setAttribute('aria-label', 'מה יש בתמונה ' + (i + 1));
    $('gNames').appendChild(n); return n;
  }
  function picNeed() {
    var k = $('gPic').value;
    return k === 'none' ? [] : k === 'one' ? ['תמונה'] : Array.prototype.map.call($('gNames').children, function (n) { return n.value.replace(/\|/g, ' ').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
  }
  /** idea = a line of L.IDEAS, or true for an empty repeating task */
  function giveOpen(from, idea) {
    var to = from && from.params.to, can = !from && S.srv && S.srv.repeat && S.srv.repeat.list;
    repTap = tapId().slice(0, 18); $('gSend').disabled = false; $('gRepBox').hidden = !can; $('gRep').value = can && idea ? idea[1] || 'week' : 'once'; $('gWeek').value = '0'; $('gMonth').value = '1'; repShow();
    fixing = from ? from.tapId : ''; $('gErr').textContent = ''; $('gText').value = from ? from.params.text : (idea && idea[0]) || ''; $('gDue').value = 'today'; $('gDate').hidden = true;
    var need = (from && from.params.need) || []; $('gPic').value = !need.length ? 'none' : need.length === 1 ? 'one' : 'many'; picShow(need.length > 1 ? need : ['', '']);
    var by = function () { $('gBy').textContent = S.me && S.me.name ? 'תירשם על שם ' + S.me.name.split(' ')[0] + ', לפי הכניסה לסידור במכשיר הזה.' : ''; };
    people(to); by(); $('giveBox').showModal(); $('gText').focus();
    if (!S.me) loadMe().then(function () { people(to); by(); if (!S.me) $('gErr').textContent = 'רשימת העובדים לא נטענה. לסגור ולנסות שוב.'; });
  }
  function giveSend(e) {
    e.preventDefault();
    if (!$('giveBox').open) return;                  // the second tap of a double tap
    var text = $('gText').value.replace(/\s+/g, ' ').trim(), to = $('gTo').value, rep = $('gRep').value, due = $('gDue').value, today = (S.me && S.me.today) || S.today;
    var bad = text.length < 2 ? 'לכתוב מה המשימה.' : !to ? 'לבחור למי.' : rep === 'once' && due === 'date' && !$('gDate').value ? 'לבחור תאריך.' : '', need = rep === 'once' ? picNeed() : [];
    if (!bad && rep === 'once' && $('gPic').value === 'many') bad = need.length < 2 ? 'לכתוב מה יש בכל תמונה, לפחות שתיים.' : need.some(function (n, i) { return need.indexOf(n) !== i; }) ? 'שתי תמונות עם אותו שם. לכתוב שם אחר לכל אחת.' : '';
    if (bad) { $('gErr').textContent = bad; return; }
    if (rep !== 'once') return repSend(text, to, rep);
    if (fixing) drop(fixing);                         // the refused one leaves only when its corrected copy goes
    $('giveBox').close(); S.ui.open.tasks = true;
    press('taskAdd', plus({ text: text, to: to, due: due === 'today' ? today : due === 'tomorrow' ? L.add(today, 1) : due === 'date' ? $('gDate').value : '' }, need.length ? { need: need } : {}));
  }
  var REP_ERR = { BAD_TEXT: 'המשימה צריכה להיות בין 2 ל-120 תווים.', PRIVATE_TEXT: 'במשימה אין מקום לטלפון או למייל.', NOT_ALLOWED: 'רק מנהל קובע משימה קבועה.' };
  /** a repeating task is written by the management server. The press id holds the words too: the same form sent again is one task, a changed form is another. */
  function repSend(text, to, every) {
    var day = every === 'week' ? +$('gWeek').value : every === 'month' ? +$('gMonth').value : null, err = $('gErr');
    $('gSend').disabled = true; err.textContent = 'נשמר…';
    server({ action: 'repeat.add', text: text, to: to, every: every, day: day, tap: repTap + '-' + L.tag([text, to, every, day].join('|')) }).then(function (j) {
      $('gSend').disabled = false;
      if (!j || !j.ok) { err.textContent = (j && REP_ERR[j.error]) || 'המשימה לא נשמרה. לנסות שוב.'; return; }
      $('giveBox').close(); S.ui.open.tasks = S.ui.open.repeat = true; repHave(j); say('✓ המשימה הקבועה נשמרה');
    }, function () { $('gSend').disabled = false; err.textContent = down('השרת') + '. אפשר ללחוץ שוב, זה לא יירשם פעמיים.'; });
  }
  function repHave(j) { if (S.srv) S.srv = L.merge(S.srv, plus(S.srv, { repeat: j.repeat })); saveView(); draw(); }
  function repStop(id) {
    server({ action: 'repeat.stop', id: id }).then(function (j) { if (!j || !j.ok) return say('לא נשמר. לנסות שוב.'); repHave(j); say('✓ המשימה הקבועה הופסקה'); }, function () { say(down('השרת') + '. לנסות שוב.'); });
  }
  function targetOpen() {
    var t = S.srv.month.target, y = S.srv.year, sel = $('tYear'); sel.textContent = ''; opt(sel, y, y); opt(sel, y + 1, y + 1);
    $('tErr').textContent = ''; $('tAmount').value = t && t.amount ? t.amount : ''; $('targetBox').showModal(); $('tAmount').focus();
  }
  function targetSend(e) {
    e.preventDefault();
    var a = L.amount($('tAmount').value), y = +$('tYear').value, err = $('tErr');
    if (a === null) { err.textContent = 'סכום שלם בשקלים, לפחות 1,000.'; return; }
    $('tSave').disabled = true; err.textContent = 'נשמר…';
    server({ action: 'manage_target', year: y, amount: a }).then(function (j) {
      $('tSave').disabled = false;
      if (!j || !j.ok) { err.textContent = 'היעד לא נשמר. לנסות שוב.'; return; }
      if (S.srv && y === S.srv.year) S.srv.month.target = j.target;
      saveView(); $('targetBox').close(); say('✓ היעד ל-' + y + ' נשמר'); draw();
    }, function () { $('tSave').disabled = false; err.textContent = 'אין תשובה מהשרת. אפשר ללחוץ שוב, זה לא יישמר פעמיים.'; });
  }

  // ---------- taps ----------
  /** from the press to the release the screen is not redrawn; what waited is drawn right after the click (3 s at most, if a release never arrives) */
  function lift() { clearTimeout(downT); downT = 0; setTimeout(function () { if (drawLater && !downT) draw(); }, 0); }
  host.addEventListener('pointerdown', function (e) { touched = true; fresh = false; if (e.button) return; clearTimeout(downT); downT = setTimeout(lift, 3000); });
  ['pointerup', 'pointercancel'].forEach(function (k) { window.addEventListener(k, function () { if (downT) lift(); }); });
  host.addEventListener('toggle', function (e) { var r = e.target.dataset && e.target.dataset.row; if (!r || !host.contains(e.target)) return; var had = S.ui.open[r]; S.ui.open[r] = e.target.open;
    // on a computer the lines are cards and one of them is open under the others
    if (WIDE.matches && e.target.open && e.target.classList.contains('row')) Array.prototype.forEach.call(host.querySelectorAll('.row[open]'), function (d) { if (d !== e.target) d.open = false; });
    if (r === 'tasks' && had && !e.target.open) draw(); }, true);
  host.addEventListener('click', function (e) {
    var c = e.target.closest('.stack>summary'); fresh = false;
    if (c) S.ui.open[c.parentNode.dataset.row] = !c.parentNode.open;       // known before its toggle event, so a redraw that waited for this press does not lose it
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act, id = b.dataset.id, word = { done: 'בוצע', skip: 'לא צריך', cancel: 'בוטל' }[a];
    if (word && S.pending[id]) return;
    if (a === 'cancel') { var in1 = b.closest('.stack'), p1 = b.closest('.t').querySelector('p').textContent; askCancel(id, in1 ? in1.querySelector('summary>span>span').textContent : p1, false, in1 && p1); }
    else if (a === 'repStop') askCancel(id, b.closest('.t').querySelector('p').textContent, true);
    else if (a === 'repNew') giveOpen(null, L.IDEAS[id] || true);
    else if (word) press('taskSet', { taskId: id, state: word }, true);
    // "ביטול" comes up where the finger has just pressed: the second tap of a double tap is not an undo
    else if (a === 'undo') { var u = S.outbox.filter(function (x) { return x.tapId === id; })[0]; if (u && !u.sent && u.hold > Date.now() && u.hold - HOLD < Date.now() - 500) { drop(id); put(UNDONE, JSON.stringify(undone().concat(id).slice(-30))); draw(); } }
    else if (a === 'king' || a === 'kingNo') { S.ui.king = a === 'king' ? id : ''; draw(); }
    else if (a === 'kingYes') { if (!S.kingBusy) kingdom(id); }
    else if (a === 'target') targetOpen();
    else if (a === 'again') { loadAll(true); draw(); }
    else if (a === 'mine') loadMe();
    else if (a === 'pics') picsLoad(id);
    else if (a === 'clock') loadClock();
    else if (a === 'weeks') { S.weeksLoading = true; draw(); loadWeeks(6).then(function () { S.weeksLoading = false; draw(); }); }
    else if (a === 'drop') { drop(id); draw(); }
    else if (a === 'fix') { var o = S.outbox.filter(function (x) { return x.tapId === id; })[0]; if (o) giveOpen(o); }
  });
  /** who: the worker, when the task stands in a stack: it closes for this one only */
  function askCancel(id, text, rep, who) {
    $('aH').textContent = rep ? 'להפסיק את המשימה הקבועה?' : 'לבטל את המשימה?'; $('aYes').textContent = rep ? 'להפסיק' : 'לבטל את המשימה';
    $('aNote').textContent = rep ? 'היא לא תיפתח יותר לבד. אם היא פתוחה עכשיו היא נשארת ברשימה.' : who ? 'היא תיסגר רק אצל ' + who + ' ויירשם שביטלת אותה. אצל האחרים לא משתנה כלום.' : 'היא תיסגר לכולם ויירשם שביטלת אותה.';
    $('aText').textContent = text; $('askBox').dataset.id = id; $('askBox').dataset.rep = rep ? '1' : ''; $('askBox').showModal();
  }
  $('askForm').addEventListener('submit', function (e) { e.preventDefault(); if (!$('askBox').open) return; $('askBox').close(); if ($('askBox').dataset.rep) return repStop($('askBox').dataset.id); press('taskSet', { taskId: $('askBox').dataset.id, state: 'בוטל' }); });
  $('give').addEventListener('click', function () { giveOpen(null); });
  $('giveForm').addEventListener('submit', giveSend);
  $('targetForm').addEventListener('submit', targetSend);
  L.LET.slice(0, 6).forEach(function (x, i) { opt($('gWeek'), i, 'ביום ' + x); });
  for (var md = 1; md <= 31; md++) opt($('gMonth'), md, md === 31 ? 'ביום האחרון של החודש' : 'ב-' + md + ' לחודש');
  $('gRep').addEventListener('change', function () { var to = $('gTo').value; repShow(); people(to); });
  $('gPic').addEventListener('change', function () { $('gErr').textContent = ''; picShow(); });
  $('gMore').addEventListener('click', function () { picLine('').focus(); });
  $('gDue').addEventListener('change', function () { $('gDate').hidden = this.value !== 'date'; $('gDate').min = S.today; });
  $('refresh').addEventListener('click', function () { S.clock = S.rows = null; fresh = true; Object.keys(S.weeks).forEach(function (k) { S.weeks[k].at = 0; }); loadAll(true); flush(); draw(); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });

  document.querySelector('.ui-home').href = APP_PAGE;
  whose = meTag(); loadView(); outLoad(); arm(); draw();
  loadAll(false); flush();
  setInterval(function () { if (!document.hidden) loadAll(false); }, REFRESH);
  setInterval(flush, MIN);
  window.addEventListener('online', function () { loadAll(false); flush(); });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return leave();
    flush(); arm(); if (Date.now() - ((S.srv && S.srv.at) || 0) > MIN) loadAll(false);
  });
  window.addEventListener('pagehide', leave);
  document.addEventListener('freeze', leave);
})();
