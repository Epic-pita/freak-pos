/* FREAK event card: the page around event-logic.js (ep0.4, 23/12/2026). It asks, keeps and sends; every word of the card is made in the logic file.
 * Ways in, as the management screen: the session of FREAK צוות, or the personal code this browser holds when nobody is signed in (a fresh five-minute pass for every
 * request, in the body of a POST, then forgotten). The card comes from the board's server (L1x_Events.gs), which decides who sees what.
 * This page holds no key of the till and never asks the till's web app: the event's sales come from the same server (event.sales), which reads the
 * till's sheet itself and answers only what the asker's role may see. Whoever has no money right is sent no sum, so there is none here to hide.
 * Kept on the phone: the last list and the last cards, for opening with no signal, under a short hash of whose they are, and never a sum (the sales
 * of whoever sees money stay in memory only); and what was typed and not yet saved (box lines, features, ticks), each with its own tap id, so a lost
 * answer or a double tap is one line. The till's catalog is read from what the till's page keeps on this phone, else from the server.
 * Several people share one phone in the shop. Whose the screen is = the sign-in a request really goes out with (meTag). When that changes, everything kept or
 * shown for the one before goes (whoSync), except what was typed and not saved: it waits on the phone and is sent only under the person who typed it.
 * ?api=test asks the TEST copies. */
(function () {
  'use strict';
  var L = window.FreakEvent, TEST = /[?&]api=test(&|$)/.test(location.search), G = 'https://script.google.com/macros/s/';
  var API = G + (TEST ? 'AKfycbz1aUaR698bq3Y2y2WhX1ng77i9BYrTBIP1ahDpNezYXqYPGJect3T64HOgB85FXytW' : 'AKfycbxUnoCfolEzKVkRRD2X3iBxc1BKUc29vn-f_rfxCN3M0POOv_tY34iJFrXAHjLwFAWiuQ') + '/exec';
  var APP_API = G + (TEST ? 'AKfycbxs0ebx-l1Z-kjWriJb8itLkUvTz1cbmhiqkxdEKMUe9cOTls_RAe-veNmB0QtWINl-Dw' : 'AKfycbyFl51NOb7BCmngZGamwe4Hn7xkoJjQBn9dvkBPswMOZa3yrPazmSYye3BDLEV5Xa7icA') + '/exec';
  var SCHED_API = G + 'AKfycbyBpSBlk-Z8R3cU4g9ADhW1JxRz0RG1c6CqEiOBTVD0_Ud27UWEE3s9tEoDpmeFMJznuw/exec';
  var APP_PAGE = 'https://epic-pita.github.io/freak-app/' + (TEST ? 't1/' : ''), IN = [APP_PAGE, 'ל-FREAK צוות'];
  var KEY = TEST ? 'l1_key_test' : 'l1_key', SID = 'freak_app_session', SCHED_KEY = 'freak_schedule_key', TILL_CAT = 'pos_catalog_v1';
  var VIEW = TEST ? 'freak_event_view_t' : 'freak_event_view', OUT = TEST ? 'freak_event_out_t' : 'freak_event_out', ME = TEST ? 'freak_event_me_t' : 'freak_event_me', REFUSED = TEST ? 'freak_event_refused_t' : 'freak_event_refused';
  var MIN = 60000, REFRESH = 2 * MIN, TILL_MS = 15 * MIN, CARDS_KEPT = 6;   // the sales are a heavy read of the till's whole sheet: asked again only after TILL_MS or on "רענון"
  var $ = function (id) { return document.getElementById(id); }, host = $('screen'), msg = $('msg');
  function freshUi() { return { q: '', all: false, open: {}, pick: {}, to: {}, due: {}, feat: null, prev: undefined, taskErr: '', closeErr: '' }; }
  var S = { now: Date.now(), today: '', id: '', list: { data: null, at: 0, err: '' }, card: { data: null, at: 0, err: '' }, rep: null, repAt: 0, repErr: '', prevRep: null, prevErr: '',
    people: null, schedKey: false, pending: {}, pendingBox: [], busy: {}, ui: freshUi() };
  var cards = {}, reps = {}, outbox = [], busy = {}, again = {}, sending = false, closed = false, later = false, closeTap = '', whose = '';
  var cat = { rows: null, state: '' }, box = { dir: 'out', item: null, extra: [], last: '', code: '' }, scanner = null, scanOn = false;

  // ---------- this browser's storage ----------
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function json(k) { try { return JSON.parse(get(k) || 'null'); } catch (e) { return null; } }
  function appSid() { var s = json(SID); return typeof s === 'string' && /^[A-Za-z0-9_-]{40,64}$/.test(s) ? s : ''; }
  /** his own code, only when nobody is signed in to the app (a code never speaks for whoever is signed in), and unless the server refused this very code before (kept as its short hash, so a reload does not try it first again) */
  function ownKey() { var k = appSid() ? '' : get(KEY); return k && get(REFUSED) === L.tag(k) ? '' : k; }
  function schedKey() { var k = get(SCHED_KEY); return /^[0-9a-fA-F]{32}$/.test(k) ? k : ''; }
  /** a short hash of the sign-in the next request goes out with: the same order as server1 */
  function meTag() { return L.tag(ownKey() || appSid()); }
  /** the staff code the server said this sign-in is. What was typed and not saved is kept under it, so it is found again after a new sign-in. */
  function me() { var o = json(ME); return o && o.tag && o.tag === meTag() && typeof o.me === 'string' ? o.me : ''; }
  function noteMe(code) { if (typeof code !== 'string' || !code || code === me()) return; put(ME, JSON.stringify({ tag: meTag(), me: code }));
    outPull(); outbox.forEach(function (o) { if (!o.who && o.tag === meTag()) o.who = code; });     // typed under this very sign-in before the server said whose it is
    outSave(); setTimeout(flush, 0);
  }
  /** the sign-in is not the one this screen was filled under: nothing of the person before stays on the screen, in memory or on the phone. What was typed and not saved stays. */
  function whoSync() {
    var t = meTag();
    if (t === whose) return false;
    var first = !whose; whose = t;
    if (first) return false;
    put(VIEW, null); cards = {}; reps = {}; S.list = { data: null, at: 0, err: '' }; S.card = { data: null, at: 0, err: '' }; S.rep = S.prevRep = S.people = null; S.repAt = 0; S.repErr = S.prevErr = '';
    S.ui = freshUi(); closeTap = newTap = ''; box.item = null;
    ['boxDlg', 'closeDlg', 'askDlg'].forEach(function (d) { if ($(d).open) $(d).close(); });
    host.textContent = ''; $('print').textContent = ''; outPull();
    setTimeout(function () { loadAll(); draw(true); }, 0);
    return true;
  }
  function saveView() {
    if (!meTag() || closed) return;
    var ids = Object.keys(cards).sort(function (a, b) { return cards[b].at - cards[a].at; });
    ids.slice(CARDS_KEPT).forEach(function (id) { delete cards[id]; });
    var out = {};
    ids.slice(0, CARDS_KEPT).forEach(function (id) { out[id] = noSums(cards[id]); });
    put(VIEW, JSON.stringify({ v: 1, who: meTag(), list: S.list.data ? { data: S.list.data, at: S.list.at } : null, cards: out }));
  }
  /** a kept card as it is written to the phone: never the card money, and of the sales only units, items and ticks, whoever is signed in. For whoever sees
   *  money the sales are left out whole (their screen needs the sums, which come from the server each time). */
  function noSums(k) {
    var d = plus(k.data || {}, {}); delete d.money;
    var o = { data: d, at: k.at };
    if (d.can && !d.can.money) { o.rep = lean(k.rep); o.prevRep = lean(k.prevRep); o.repAt = k.repAt; }
    return o;
  }
  function lean(r) { return r ? { event: r.event, units: r.units, days: r.days.map(function (x) { return { day: x.day, units: x.units }; }), items: r.items.map(function (i) { return { key: i.key, id: i.id, barcode: i.barcode, name: i.name, qty: i.qty }; }), fixed: r.fixed, stockCheck: r.stockCheck } : null; }
  function loadView() {
    var o = json(VIEW);
    if (!o || o.v !== 1 || !o.who || o.who !== meTag()) { if (o) put(VIEW, null); return; }
    if (o.list && o.list.data) S.list = { data: o.list.data, at: o.list.at || 0, err: '' };
    cards = o.cards && typeof o.cards === 'object' ? o.cards : {};
  }
  /** the card on the screen goes into the kept cards, with the summaries read for it */
  function keep() { if (S.id && S.card.data) { cards[S.id] = { data: S.card.data, at: S.card.at, rep: S.rep, repAt: S.repAt, prevRep: S.prevRep }; saveView(); } }

  // ---------- drawing ----------
  /** a value inside [data-x="..."] of a selector: a supplier's name may hold a quote mark (בע"מ), and an unescaped one throws */
  function q(v) { return String(v === undefined ? '' : v).replace(/["\\]/g, '\\$&').replace(/\n/g, '\\a '); }
  function draw(force) {
    if (closed || whoSync()) return;
    var f = document.activeElement;
    if (!force && f && (f.tagName === 'SELECT' || (f.tagName === 'INPUT' && f.type !== 'checkbox')) && host.contains(f)) { later = true; return; }   // an open list of choices or a field being typed in is not pulled from under a finger
    later = false;
    S.now = Date.now(); S.today = L.wall(S.now).iso; S.schedKey = !!schedKey(); S.pending = {}; S.pendingBox = []; S.busy = { tasks: !!busy.tasks, close: !!busy.close, nev: !!busy.nev };
    outbox.forEach(function (o) {
      if (o.e !== S.id || !mine(o)) return;
      if (o.kind === 'box') { var l = plus(o.line, {}); if (o.refused) l.refused = o.refused; S.pendingBox.push(l); }
      else S.pending[o.what === 'check' ? 'check:' + o.value.id : o.what] = { value: o.value, refused: o.refused };
    });
    var y = window.scrollY, act = f && host.contains(f) ? f.closest('[data-act],summary,[data-to],[data-pick],[data-prev],[data-new],[data-name],[data-part]') : null, sel = '';
    if (act) sel = act.dataset.part ? '[data-part="' + act.dataset.part + '"]' : act.dataset.act ? '[data-act="' + act.dataset.act + '"]' + (act.dataset.id ? '[data-id="' + q(act.dataset.id) + '"]' : '') : act.dataset.to ? '[data-to="' + q(act.dataset.to) + '"]' :
      act.dataset.pick ? '[data-pick="' + q(act.dataset.pick) + '"]' : act.hasAttribute('data-prev') ? '[data-prev]' : act.dataset.new ? '[data-new="' + act.dataset.new + '"]' : act.hasAttribute('data-name') ? '[data-name]' : '[data-row="' + act.parentNode.dataset.row + '"]>summary';
    host.className = S.id ? 'card' : '';
    try { host.innerHTML = L.render(S); } catch (e) { say('המסך לא הצליח להצטייר. לרענן את הדף.'); return; }
    parts();
    if (sel) { var back = host.querySelector(sel); if (back) back.focus({ preventScroll: true }); }
    window.scrollTo(0, y);
    var cur = S.id ? S.card : S.list, c = S.card.data;
    $('find').hidden = !!S.id || !S.list.data;
    $('help-new').hidden = !(S.list.data && S.list.data.canNew);     // the help names only what this person has on the screen
    var hs = $('help-social'); if (hs) hs.hidden = !(S.id && c && L.tasksOf(c).some(function (t) { return t.social; }));
    $('addBox').hidden = !(S.id && c && c.can.box && Array.isArray(c.boxes));
    $('when').className = cur.err ? 'bad' : '';
    if (cur.err || !cur.at) $('when').textContent = cur.err ? (cur.data ? cur.err : '') : 'יום ' + L.LET[L.dow(S.today)] + ' ' + L.dm(S.today);     // with nothing to show yet the reason stands in the page itself, once
    else { $('when').textContent = 'עודכן ' + L.whenAt(cur.at, S.now); var wd = document.createElement('span'); wd.className = 'wd'; wd.textContent = 'יום ' + L.LET[L.dow(S.today)] + ' ' + L.dm(S.today) + ', '; $('when').prepend(wd); }
    $('refresh').disabled = !!(busy.list || busy.card);
  }
  /** On a computer the closed rows of a card are one row of parts with one of them open under it, as in "ניהול" (25/12, APP-81). A phone keeps the rows. */
  var WIDE = window.matchMedia('(min-width: 880px)');
  WIDE.addEventListener('change', function () { draw(true); });
  function parts() {
    var box = host.querySelector('.rows'), rows = box ? [].filter.call(box.children, function (r) { return r.dataset.row; }) : [];
    if (!WIDE.matches || !rows.length) return;
    var by = function (id) { return rows.filter(function (r) { return r.dataset.row === id; })[0]; }, next = host.querySelector('.next [data-act="go"]'), bar = document.createElement('div');
    var now = by(S.ui.part) || rows.filter(function (r) { return r.open; })[0] || by(next && next.dataset.id) || rows[0];
    bar.className = 'parts'; box.classList.add('dk');
    var ORDER = ['feat', 'tasks', 'boxes', 'sales', 'goods', 'close', 'prev'];     // always the same places; what is open or late is said under the name
    rows.sort(function (a, b) { return ORDER.indexOf(a.dataset.row) - ORDER.indexOf(b.dataset.row); });
    rows.forEach(function (r) {
      var b = document.createElement('button'), v = document.createElement('small');
      b.type = 'button'; b.className = 'part'; b.dataset.part = r.dataset.row; b.setAttribute('aria-pressed', r === now); b.textContent = r.querySelector('.k').textContent;
      v.innerHTML = r.querySelector('.v').innerHTML; b.appendChild(v); bar.appendChild(b); r.open = r === now; S.ui.open[r.dataset.row] = r === now;
    });
    box.prepend(bar);
  }
  function say(text, link) {
    msg.textContent = text || '';
    if (text && link) { msg.appendChild(document.createTextNode(' ')); var a = document.createElement('a'); a.href = link[0]; a.textContent = link[1]; msg.appendChild(a); }
    msg.hidden = !text; msg.className = link ? 'flow' : /^✓/.test(text || '') ? 'ok' : '';
    clearTimeout(say.t); if (text && !link) say.t = setTimeout(function () { msg.hidden = true; }, 7000);
  }
  function shut(text) {                             // no right, or not signed in: nothing of the shop stays on the screen; what was typed and not saved stays on the phone
    closed = true; put(VIEW, null); cards = {}; reps = {}; S.list = { data: null, at: 0, err: '' }; S.card = { data: null, at: 0, err: '' }; S.rep = S.prevRep = S.people = null;
    ['boxDlg', 'closeDlg', 'askDlg'].forEach(function (d) { if ($(d).open) $(d).close(); });
    host.textContent = ''; $('find').hidden = $('addBox').hidden = $('refresh').hidden = true; $('when').textContent = ''; say(text, IN);
  }

  // ---------- asking ----------
  function send(url, body, ms) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: c.signal }).then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
  }
  /** Google sometimes hands a POST over as a bare GET (the server never saw the body): the same request again, a few times */
  function ask(url, body, ms, n) { return send(url, body, ms).then(function (j) { return j && (j.error === 'GET_NOT_POST' || j.code === 'GET_NOT_POST') && (n || 0) < 3 ? ask(url, body, ms, (n || 0) + 1) : j; }); }
  function plus(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b || {}) o[k] = b[k]; return o; }
  /** The board's hourly build holds the same lock as a write, and the door then answers BUSY: the same request goes out again by itself, three times at most.
   *  A press carries its id, so a second arrival writes nothing twice. */
  var AGAIN = [1500, 3000, 6000];
  var READS = ['event.list', 'event.card', 'event.sales', 'event.items'], MOVED = { ok: false, error: 'WHO_CHANGED' };
  /** A request belongs to one sign-in from the press to the answer: when another one took its place meanwhile, a write does not go out and an answer is not shown. */
  function server(body, n, tag) {
    whoSync(); tag = tag || meTag();
    if (meTag() !== tag) return Promise.resolve(MOVED);
    return server1(body).then(function (j) {
      if (j && j.error === 'KEY_REFUSED') return READS.indexOf(body.action) >= 0 ? server(body, n) : MOVED;   // his code is not taken here: a read goes by the app's sign-in, a write waits for a new press
      if (meTag() !== tag) return MOVED;
      if (j && j.ok) noteMe(j.me);
      if (!j || j.error !== 'BUSY' || (n || 0) >= AGAIN.length) return j;
      return new Promise(function (go) { setTimeout(go, AGAIN[n || 0]); }).then(function () { return server(body, (n || 0) + 1, tag); });
    });
  }
  /** one request to the board's server by whichever way in this browser has */
  function server1(body) {
    var k = ownKey(), sid = appSid();
    if (k) return ask(API, plus(body, { k: k }), 60000).then(function (j) {
      if (j && (j.error === 'BAD_KEY' || j.error === 'NOT_ALLOWED') && sid && get(KEY) === k) { put(REFUSED, L.tag(k)); return { ok: false, error: 'KEY_REFUSED' }; }   // a code of another kind: the app's sign-in decides
      return j;
    });
    if (!sid) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return ask(APP_API, { a: 'pass', sid: sid, aud: 'freak-board' }, 30000).then(function (p) {
      if (p && p.ok === true && typeof p.pass === 'string') return appSid() === sid ? ask(API, plus(body, { p: p.pass }), 60000) : { ok: false, error: 'WHO_CHANGED' };
      var c = p && p.code;
      return { ok: false, error: c === 'signed_out' || c === 'not_active' ? 'SIGNED_OUT' : c === 'not_allowed' ? 'NOT_ALLOWED' : 'NO_APP' };
    });
  }
  function once(name, f) {                          // one request of a kind at a time
    if (busy[name] || closed) return Promise.resolve();
    busy[name] = true; again[name] = null;
    var end = function () { busy[name] = false; draw(); if (again[name]) again[name](); };
    return f().then(end, end);
  }
  function down(what) { return navigator.onLine === false ? 'אין קליטה' : what + ' לא ענה'; }
  /** an answer that is not a card: the screen closes for whoever has no way in or no right; anything else is said in its place */
  function fail(j, set) {
    var e = j && j.error;
    if (e === 'WHO_CHANGED') { whoSync(); return; }                  // the screen is loaded again for whoever is signed in now
    if (e === 'SIGNED_OUT') shut('לכרטיס האירוע נכנסים פעם אחת דרך FREAK צוות עם חשבון הגוגל ואז חוזרים לכאן.');
    else if (e === 'NOT_ALLOWED') shut('כרטיס האירוע פתוח לצוות החנות, למנחים ולמנהלים.');
    else if (e === 'BAD_KEY') shut('הקוד השמור בדפדפן הזה לא התקבל. אפשר להיכנס דרך FREAK צוות.');
    else set(e === 'LIST_DOWN' ? String(j.why || 'רשימת האירועים לא נקראה כרגע') : e === 'TILL_DOWN' ? String(j.why || 'קופת הדוכן לא נקראה כרגע') : e === 'NO_EVENT' ? 'האירוע לא נמצא ברשימת האירועים' : e === 'BAD_PASS' || e === 'NO_APP' ? 'הכניסה דרך FREAK צוות לא ענתה' : 'השרת לא ענה');
  }

  function noWay(e) { return e === 'SIGNED_OUT' || e === 'BAD_KEY' || e === 'WHO_CHANGED'; }

  function loadList() {
    if (busy.list) { again.list = loadList; return Promise.resolve(); }
    return once('list', function () {
      return server({ action: 'event.list' }).then(function (j) {
        if (j && j.ok && Array.isArray(j.list)) { S.list = { data: j, at: Date.now(), err: '' }; saveView(); return; }
        fail(j, function (m) { S.list.err = m; });
      }, function () { S.list.err = down('השרת'); });
    });
  }
  /** a whole card from the server (a read, or the answer of a write). An answer older than what is shown is dropped. */
  function setCard(j) {
    if (!j || !j.ev || j.ev.id !== S.id) return false;
    if (S.card.data && j.at < S.card.data.at) return true;
    var was = S.card.data;
    S.card = { data: j, at: Date.now(), err: '' };
    if (was && was.can.money !== j.can.money) {       // the right to see money came or went: sales read under the other right are not kept anywhere
      reps = {}; S.rep = S.prevRep = null; S.repAt = 0; Object.keys(cards).forEach(function (k) { delete cards[k].rep; delete cards[k].prevRep; });
    }
    if (was && !was.saved && j.saved) { S.ui.open.feat = false; S.ui.part = ''; }      // confirmed: the row folds and what is next takes its place
    if (was && was.features.join() !== j.features.join()) S.ui.feat = null;
    if (!was || was.ev.name !== j.ev.name) S.ui.name = undefined;
    if (!was || (was.prev && was.prev.id) !== (j.prev && j.prev.id)) { S.ui.prev = undefined; S.prevRep = null; S.prevErr = ''; }
    keep(); return true;
  }
  function loadCard() {
    var id = S.id;
    if (!id) return Promise.resolve();
    if (busy.card) { again.card = loadCard; return Promise.resolve(); }
    return once('card', function () {
      return server({ action: 'event.card', e: id }).then(function (j) {
        if (S.id !== id) return;
        if (j && j.ok && setCard(j)) { loadTill(); loadPeople(); return; }
        if (j && j.error === 'NO_EVENT') {
          delete cards[id]; delete reps[id];
          S.card = { data: null, at: 0, err: '' };
          S.rep = S.prevRep = null; S.repAt = 0;
          saveView();
        }
        fail(j, function (m) { S.card.err = m; });
      }, function () { if (S.id === id) S.card.err = down('השרת'); });
    });
  }
  /** the sales of this event and of the event before, from the server (it reads the till's sheet and answers what this person may see); a failure keeps the last answer and says so */
  function loadTill() {
    var c = S.card.data, id = S.id;
    if (!c || closed || !c.ev.tillName) return;
    var k = reps[id], prevId = c.prev ? c.prev.id : '';
    var put2 = function (k, err) {
      if (S.id !== id) return;
      if (k) { S.rep = k.rep; S.repAt = k.at; if (k.prevId === prevId) S.prevRep = k.prev; keep(); }
      S.repErr = err; S.prevErr = err;
    };
    if (k && k.prevId === prevId && Date.now() - k.at < TILL_MS) { put2(k, ''); return; }
    if (busy.sales) { again.sales = loadTill; return; }
    once('sales', function () {
      return server({ action: 'event.sales', e: id }).then(function (j) {
        if (j && j.ok && j.e === id && j.rep) {
          if (S.id === id && S.card.data && S.card.data.can.money !== (j.rep.revenue !== undefined)) return;   // answered under another right than the card on the screen
          reps[id] = { rep: j.rep, prev: j.prev || null, prevId: prevId, at: Date.now() }; put2(reps[id], ''); return;
        }
        if (j && j.ok) return;                         // the event has no name in the till: nothing to show
        if (S.id === id) fail(j, function (m) { S.repErr = S.prevErr = m; });
      }, function () { if (S.id === id) S.repErr = S.prevErr = down('השרת'); });
    });
  }
  /** the people of the schedule, for "to whom": only for whoever may open tasks, and only when this phone is signed in to the schedule */
  function loadPeople() {
    var c = S.card.data;
    if (S.people || !c || !c.can.edit || !schedKey()) return;
    once('people', function () {
      return ask(SCHED_API, { action: 'tasksMe', k: schedKey() }, 90000).then(function (j) {
        if (!j || !j.success || !Array.isArray(j.people)) return;
        var by = {};
        j.people.forEach(function (p) { var f = String(p.name).split(' ')[0]; by[f] = (by[f] || 0) + 1; });
        S.people = j.people.filter(function (p) { return /^EMP-\d{3}$/.test(p.id); }).map(function (p) { var f = String(p.name).split(' ')[0]; return { id: p.id, short: by[f] > 1 ? String(p.name) : f }; });
      }, function () {});
    });
  }
  function loadAll() { if (closed) return; if (S.id) loadCard(); else loadList(); }

  /** the address decides which card is open: #E-0292 */
  function route() {
    var m = /^#(E-\d{4,6})$/.exec(location.hash), id = m ? m[1] : '';
    if (id === S.id && (S.card.data || !id)) return;
    S.id = id; S.ui = plus(freshUi(), { q: S.ui.q, all: S.ui.all }); closeTap = '';
    var k = id ? cards[id] : null;
    S.card = k ? { data: k.data, at: k.at, err: '' } : { data: null, at: 0, err: '' };
    S.rep = k ? k.rep || null : null; S.repAt = k ? k.repAt || 0 : 0; S.prevRep = k ? k.prevRep || null : null; S.repErr = S.prevErr = '';
    ['boxDlg', 'closeDlg', 'askDlg'].forEach(function (d) { if ($(d).open) $(d).close(); });
    draw(true); window.scrollTo(0, 0); loadAll();
    if (!id && !S.list.data) loadList();
  }

  // ---------- what was typed and is not saved yet (the outbox) ----------
  // The phone's storage is the one list of all the open tabs; what a tab holds in memory follows it. A line leaves the list only when it was sent or taken off by the person,
  // in whichever tab: a tab that still holds it finds it gone and lets go of it. `kept` = this line stood in the storage already.
  function outRead() { var o = json(OUT); return o && Array.isArray(o.items) ? o.items : []; }
  function mine(o) { return o.who ? o.who === me() : o.tag === meTag(); }
  /** the storage into memory: this person's lines another tab wrote come in, those another tab sent or took off go. Another person's stay on the phone until that person is back. */
  function outPull() {
    var at = {}, had = outbox.length;
    outRead().forEach(function (i) { if (i && i.tapId) at[i.tapId] = i; });
    outbox = outbox.filter(function (o) { return !o.kept || at[o.tapId]; });
    var gone = had - outbox.length;
    outbox.forEach(function (o) { var i = at[o.tapId]; if (!i) return; o.kept = true; o.who = o.who || i.who; if (i.sent) o.sent = true; if (i.refused) o.refused = i.refused; delete at[o.tapId]; });
    Object.keys(at).forEach(function (k) { if (mine(at[k])) { at[k].kept = true; outbox.push(at[k]); } });
    return gone;
  }
  /** memory into the storage. off = the ids that were sent or taken off by the person: they and only they leave it */
  function outSave(off) {
    outPull(); off = off || [];
    var have = {}, stays = function (o) { return off.indexOf(o.tapId) < 0; };
    outbox = outbox.filter(stays); outbox.forEach(function (o) { have[o.tapId] = true; });
    var all = outRead().filter(function (i) { return i && !have[i.tapId] && stays(i); }).concat(outbox);
    if (!put(OUT, all.length ? JSON.stringify({ items: all }) : null)) return false;
    outbox.forEach(function (o) { o.kept = true; }); return true;
  }
  function tapId() { try { return crypto.randomUUID(); } catch (e) { return Date.now() + '-' + String(Math.random()).slice(2, 14); } }
  function stampNow() { var w = L.wall(Date.now()); return w.iso + ' ' + w.hm; }
  function kept(off) { if (!outSave(off)) say('הטלפון לא שומר נתונים של האתר. לא לסגור את המסך עד שהכול נשמר.'); draw(true); flush(); }
  function pressBox(line) { outbox.push({ who: me(), tag: meTag(), e: S.id, kind: 'box', tapId: line.tapId, line: line }); kept(); }
  /** a line of the card: the newest choice of a kind replaces one that has not left the phone */
  function pressSet(what, value) {
    var key = function (o) { return o.kind === 'set' && o.e === S.id && o.what === what && (what !== 'check' || o.value.id === value.id); };
    outPull();
    var off = outbox.filter(function (o) { return mine(o) && key(o) && (!o.sent || o.refused); }).map(function (o) { return o.tapId; });
    outbox.push({ who: me(), tag: meTag(), e: S.id, kind: 'set', tapId: tapId(), what: what, value: value }); kept(off);
  }
  function drop(ids) { outSave(ids); }
  var BAD = { BAD_QTY: 'הכמות לא התקבלה', NO_NAME: 'חסר שם פריט', NO_BOX: 'חסר ארגז', NO_LINE: 'השורה לביטול לא נמצאה', BAD_DIR: 'השורה לא התקבלה', BAD_TAP: 'השורה לא התקבלה', BAD_CANCEL: 'השורה לא התקבלה',
    CLOSED: 'האירוע כבר נסגר', HAS_NAME: 'לאירוע כבר יש שם ברשימת האירועים', NOT_ALLOWED: 'אין לך הרשאה לזה', NO_EVENT: 'האירוע לא נמצא ברשימת האירועים', BAD_VALUE: 'הבחירה לא התקבלה', BAD_WHAT: 'הבחירה לא התקבלה' };
  /** a waiting line goes out only under the person who typed it, known before the request leaves; while the server has not said who is signed in nothing is sent */
  function flush() {
    if (sending || closed || whoSync()) return;
    outPull();
    var who = me(), live = who ? outbox.filter(function (o) { return !o.refused && o.who === who; }) : [], first = live[0];
    if (!first) return;
    var e = first.e, batch = first.kind === 'box' ? live.filter(function (o) { return o.kind === 'box' && o.e === e; }).slice(0, 200) : [first];
    sending = true; batch.forEach(function (o) { o.sent = true; }); outSave();
    var p = first.kind === 'box' ? server({ action: 'event.box', e: e, lines: batch.map(function (o) { return o.line; }) }) : server({ action: 'event.set', e: e, what: first.what, value: first.value, tapId: first.tapId });
    p.then(function (j) {
      sending = false;
      var ids = batch.map(function (o) { return o.tapId; }), err = j && j.error;
      if (j && j.ok && first.kind === 'box') {
        drop(j.kept || []);
        (j.bad || []).forEach(function (b) { batch.forEach(function (o) { if (o.tapId === b.tapId) o.refused = BAD[b.why] || 'השורה לא התקבלה'; }); });
        if (S.id === e && S.card.data && Array.isArray(j.boxes)) { S.card.data.boxes = j.boxes; S.card.data.at = Math.max(S.card.data.at, j.at || 0); S.card.at = Date.now(); keep(); }
        outSave(); say((j.bad || []).length ? 'חלק מהשורות לא נשמרו. הן מסומנות ברשימה.' : '✓ נשמר'); draw(true); flush(); return;
      }
      if (j && j.ok) { drop(ids); if (S.id === e && setCard(j)) loadTill(); say('✓ נשמר'); draw(true); flush(); return; }
      if (noWay(err)) { fail(j, function () {}); return; }          // the lines stay on the phone for the next sign-in
      if (BAD[err]) { batch.forEach(function (o) { o.refused = BAD[err]; }); outSave(); draw(true); flush(); return; }
      if (err === 'TAB_CHANGED') say('לשונית של הכרטיס בגיליון השתנתה ולכן לא נשמר. מה שנכתב נשאר בטלפון.');
      draw(true);
    }, function () { sending = false; draw(true); });
  }

  // ---------- tasks, the close, the event before ----------
  function askTasks() {
    var c = S.card.data, list = [];
    L.tasksOf(c).forEach(function (t) { if (L.askable(t) && S.ui.pick[t.key] !== false) { var x = { key: t.key, to: L.toOf(t, S) }; if (t.social && S.ui.due[t.key]) x.due = S.ui.due[t.key]; list.push(x); } });
    if (!list.length) return;
    if (list.some(function (x) { return !x.to; })) { S.ui.taskErr = 'לבחור "למי" לכל משימה מסומנת.'; draw(true); var miss = host.querySelector('.miss select'); if (miss) { miss.closest('.t').scrollIntoView({ block: 'center' }); miss.focus({ preventScroll: true }); } return; }
    S.ui.taskErr = ''; var id = S.id;
    once('tasks', function () {
      return server({ action: 'event.tasks', e: id, tasks: list }).then(function (j) {
        if (j && j.ok) {
          if (S.id === id) { S.ui.pick = {}; S.ui.to = {}; S.ui.due = {}; setCard(j); }
          var far = (j.skipped || []).filter(function (x) { return x.why === 'LATER'; }).length, wait = far === 1 ? 'משימה אחת אושרה ותיפתח לבד כשהתאריך שלה יתקרב' : far + ' משימות אושרו וייפתחו לבד כשהתאריך שלהן יתקרב';
          say(j.asked ? '✓ ' + (j.asked === 1 ? 'משימה אחת נשלחה לסידור' : j.asked + ' משימות נשלחו לסידור') + (far ? '. ' + wait : '') : far ? '✓ ' + wait : 'המשימות האלה כבר נשלחו לסידור.');
          return;
        }
        var e = j && j.error;
        if (noWay(e)) { fail(j, function () {}); return; }
        S.ui.taskErr = e === 'DEAD_EVENT' ? 'אי אפשר לפתוח משימות כי האירוע כבר לא פעיל.' : e === 'NO_TO' ? 'לבחור "למי" לכל משימה מסומנת.' : e === 'BAD_DUE' ? 'התאריך של טקסט וגרפיקה צריך להיות מהיום ועד יום האירוע.' : e === 'NO_FEATURES' ? 'קודם שומרים מאפיינים.' : e === 'NOT_ALLOWED' ? 'משימות פותחים מנהלים ובעלים.' : e === 'LIST_DOWN' ? String(j.why) + '. לנסות שוב.' :
          e === 'BUSY' || e === 'NOT_SAVED' ? 'לא נשמר כרגע. לנסות שוב.' : 'המשימות לא נשלחו. לרענן ולנסות שוב.';
      }, function () { S.ui.taskErr = down('השרת') + '. אפשר ללחוץ שוב, שום משימה לא תיפתח פעמיים.'; });
    });
    draw(true);
  }
  function opt(sel, v, t) { var o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); }
  function closeAsk(confirm) {
    var c = S.card.data, id = S.id, body = { action: 'event.set', e: id, what: 'close', value: 'close', tapId: closeTap || (closeTap = tapId()) };   // the server reads the till's stock ticks itself
    if (confirm) { body.confirmOpen = true; body.to = $('cTo').value; }
    S.ui.closeErr = ''; $('cErr2').textContent = ''; $('cGo').disabled = true;
    var bad = function (text) { if ($('closeDlg').open) $('cErr2').textContent = text; else S.ui.closeErr = text; };
    once('close', function () {
      return server(body).then(function (j) {
        $('cGo').disabled = false;
        var e = j && j.error;
        if (j && j.ok) { closeTap = ''; if ($('closeDlg').open) $('closeDlg').close(); if (S.id === id) setCard(j); say('✓ האירוע נסגר'); return; }
        if (noWay(e)) { fail(j, function () {}); return; }
        if (e === 'OPEN_CHECKS' && S.id === id) {
          var list = $('cList'), sel = $('cTo'), day = L.add(c.today, 1);
          if (L.dow(day) === 6) day = L.add(day, 1);
          list.textContent = '';
          $('cOther').hidden = (j.open || []).indexOf('other') < 0;
          (j.open || []).forEach(function (k) { var li = document.createElement('li'), x = (c.checks || []).filter(function (q) { return q.id === k; })[0]; li.textContent = (j.names && j.names[k]) || (x ? x.name : k); list.appendChild(li); });
          sel.textContent = ''; opt(sel, '', 'לבחור');
          ['משמרת', 'פתיחה', 'סגירה'].forEach(function (r) { opt(sel, r + ':' + day, L.toLabel(r + ':' + day, S)); });
          (S.people || []).forEach(function (p) { opt(sel, p.id, p.short); });
          $('closeDlg').showModal(); return;
        }
        bad(e === 'NO_TO' ? 'לבחור למי המשימות.' : e === 'NOT_ALLOWED' ? 'סגירת אירוע פתוחה רק לבעלים.' : e === 'TOO_FAR' ? 'התאריך של המשימות רחוק מדי. לסמן את הבדיקות ולסגור שוב.' : e === 'LIST_DOWN' ? String(j.why) + '. לנסות שוב.' : 'האירוע לא נסגר. לנסות שוב.');
      }, function () { $('cGo').disabled = false; bad(down('השרת') + '. אפשר ללחוץ שוב, האירוע לא ייסגר פעמיים.'); });
    });
    draw(true);
  }
  function reopen() {
    var id = S.id;
    once('close', function () {
      return server({ action: 'event.set', e: id, what: 'close', value: 'open', tapId: tapId() }).then(function (j) {
        if (j && j.ok) { if (S.id === id) setCard(j); say('✓ האירוע פתוח שוב'); return; }
        if (j && noWay(j.error)) { fail(j, function () {}); return; }
        say('האירוע לא נפתח. לנסות שוב.');
      }, function () { say(down('השרת') + '. לנסות שוב.'); });
    });
    draw(true);
  }

  // ---------- a new event (the list), a name for an event that came without one, the printer ----------
  var newTap = '', newFields = '';
  function askOpen(head, text, note, go, no, kind, id) {
    $('aH').textContent = head; $('aText').textContent = text; $('aNote').textContent = note; $('aGo').textContent = go;
    var cancel = $('askDlg').querySelector('.acts [data-close]'); if (cancel) cancel.textContent = no;
    $('askDlg').dataset.kind = kind; $('askDlg').dataset.id = id || ''; $('askDlg').showModal();
  }
  function newSave(force) {
    var d = S.list.data, u = S.ui.nev || {}, bad = d && d.canNew ? L.newBad(u, d.canNew, L.wall(Date.now()).iso) : 'אין כרגע רשימה. לרענן ולנסות שוב.';
    if (bad) { S.ui.newErr = bad; draw(true); return; }
    S.ui.newErr = '';
    var today = L.wall(Date.now()).iso;
    if (!force && L.newPast(u, today)) {
      if ($('nErr')) $('nErr').textContent = '';
      askOpen('התאריך כבר עבר. לשמור בכל זאת?', String(u.name || '').replace(/\s+/g, ' ').trim() + ' · ' + L.range({ date: u.date, toDate: u.toDate }, today), 'אפשר לשמור גם אירוע שכבר היה.', 'לשמור בכל זאת', 'לא לשמור', 'pastNew', '');
      return;
    }
    once('nev', function () {
      var body = { action: 'event.new', name: u.name, date: u.date, toDate: u.toDate || '', place: u.place, kind: u.kind };
      var fields = JSON.stringify(body);
      if (!newTap || newFields !== fields) { newFields = fields; newTap = tapId(); }
      body.tapId = newTap;
      return server(body).then(function (j) {
        var e = j && j.error;
        if (j && j.ok && Array.isArray(j.list)) {
          newTap = ''; newFields = '';
          if (S.ui.nev === u && u.name === body.name && u.date === body.date && (u.toDate || '') === body.toDate && u.place === body.place && u.kind === body.kind) {
            S.ui.nev = {}; S.ui.newOpen = false;
          }
          S.list = { data: j, at: Date.now(), err: '' }; saveView();
          say(j.dup ? '✓ האירוע כבר נשמר' : '✓ נשמר. האירוע מחכה לרשימת האירועים'); return;
        }
        if (noWay(e)) { fail(j, function () {}); return; }
        if (e !== 'BUSY' && e !== 'NOT_SAVED' && e !== 'LIST_DOWN') newTap = '';
        if (e === 'OUT_OF_WINDOW' && j.window) { d.canNew.window = j.window; S.ui.newErr = L.windowError(j.window); return; }
        if (e === 'EXISTS' && j.found) {
          S.ui.newErr = 'כבר קיים אירוע בשם ' + j.found.name + ' בתאריך ' + L.range(j.found, today) + (j.found.id ? ' (' + j.found.id + ')' : '') + '.';
          return;
        }
        S.ui.newErr = e === 'EXISTS' ? 'אירוע בשם הזה ובתאריך הזה כבר קיים.' : e === 'BAD_VALUE' || e === 'BAD_TAP' ? 'הפרטים לא התקבלו. לבדוק את השם ואת התאריכים.' : e === 'NOT_ALLOWED' ? 'אירוע חדש מוסיפים מנהלים ובעלים.' :
          e === 'LIST_DOWN' ? String(j.why) + '. לנסות שוב.' : e === 'TAB_CHANGED' ? 'לשונית האירועים החדשים בגיליון השתנתה ולכן לא נשמר.' : 'לא נשמר כרגע. לנסות שוב.';
      }, function () { S.ui.newErr = down('השרת') + '. אפשר ללחוץ שוב, האירוע לא יירשם פעמיים.'; });
    });
    draw(true);
  }
  function newDrop(id) {
    once('nev', function () {
      return server({ action: 'event.new', cancel: id, tapId: tapId() }).then(function (j) {
        if (j && j.ok && Array.isArray(j.list)) { S.list = { data: j, at: Date.now(), err: '' }; saveView(); say(j.same ? 'האירוע כבר יצא מרשימת ההמתנה. בדקו אותו ברשימת האירועים.' : '✓ האירוע בוטל'); return; }
        if (j && noWay(j.error)) { fail(j, function () {}); return; }
        say('האירוע לא בוטל. לנסות שוב.');
      }, function () { say(down('השרת') + '. לנסות שוב.'); });
    });
    draw(true);
  }
  /** one sheet to the printer: only #print is on the paper (event.css), and it is emptied when the printing ends */
  function print(kind, name) {
    if (!S.card.data) return;
    $('print').innerHTML = L.printHtml(kind, S, name); document.body.setAttribute('data-print', kind);
    window.print();
  }
  window.addEventListener('afterprint', function () { document.body.removeAttribute('data-print'); $('print').textContent = ''; });

  // ---------- the boxes form ----------
  function catalog() {
    if (cat.rows || cat.state === 'loading') return;
    var own = json(TILL_CAT);                        // the till keeps its catalog on the same phone: read here, never written
    if (own && Array.isArray(own.rows) && own.rows.length) { cat.rows = own.rows; cat.state = ''; return; }
    cat.state = 'loading';
    server({ action: 'event.items' }).then(function (j) { if (j && j.ok && Array.isArray(j.rows) && j.rows.length) { cat.rows = j.rows; cat.state = ''; } else cat.state = 'down'; }, function () { cat.state = 'down'; }).then(function () { if ($('boxDlg').open) found(); if (box.wait) { var c = box.wait; box.wait = ''; if ($('boxDlg').open) codeHit(c); } });
  }
  function boxesNow() { return (S.card.data && Array.isArray(S.card.data.boxes) ? S.card.data.boxes : []); }
  function boxOptions() {
    var sel = $('bBox'), names = L.boxNames(boxesNow(), S.pendingBox, box.extra);
    sel.textContent = ''; names.forEach(function (n) { opt(sel, n, n); });
    sel.value = names.indexOf(box.last) >= 0 ? box.last : names[names.length - 1];
  }
  function setDir(d) { box.dir = d; $('bOut').setAttribute('aria-pressed', String(d === 'out')); $('bBack').setAttribute('aria-pressed', String(d === 'back')); found(); }
  function choose(item, qty) {
    box.item = item; $('bItem').hidden = !item; $('bItem').textContent = item ? item.name : ''; $('bErr').textContent = '';
    if (item) { $('bQ').value = ''; $('bQty').value = String(qty || 1); found(); $('bQty').focus(); $('bQty').select(); }
  }
  function foundBtn(text, dim, pick) {
    var li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    if (dim) { var s = document.createElement('span'); s.className = 'dim'; s.textContent = dim; b.appendChild(s); }
    b.addEventListener('click', pick); li.appendChild(b); $('bFound').appendChild(li);
  }
  /** what fits the typed text: the catalog first, then the text itself as a name; with nothing typed on "back", what went out and is not back */
  function found() {
    var q = $('bQ').value.replace(/\s+/g, ' ').trim(), list = $('bFound'); list.textContent = '';
    if (box.item) return;
    if (q.length < 2) {
      if (box.dir !== 'back') return;
      L.boxSums(boxesNow(), S.pendingBox, S.rep).items.forEach(function (o) {
        var left = o.out - o.back - (o.sold || 0);
        if (o.out > o.back) foundBtn(o.name, 'יצאו ' + L.num(o.out) + (o.sold ? ', נמכרו ' + L.num(o.sold) : '') + ', חזרו ' + L.num(o.back), function () { choose({ name: o.name, code: o.code, barcode: o.barcode }, Math.max(1, left)); });
      });
      return;
    }
    L.find(cat.rows, q, 8).forEach(function (r) { foundBtn(String(r[2]), [r[1], r[0]].filter(Boolean).join(' · '), function () { choose({ name: String(r[2]), code: String(r[1] || ''), barcode: String(r[0] || '') }); }); });
    if (cat.state) { var li = document.createElement('li'); li.className = 'dim'; li.textContent = cat.state === 'loading' ? 'הקטלוג נטען…' : 'הקטלוג לא נטען, לכן אין הצעות. אפשר להוסיף לפי השם שנכתב.'; list.appendChild(li); }
    foundBtn('להוסיף בשם שנכתב: ' + q, '', function () { choose({ name: q, code: '', barcode: /^\d{8,14}$/.test(q) ? q : box.code }); });
  }
  function boxOpen() {
    box.item = null; box.code = ''; $('bErr').textContent = $('bDone').textContent = ''; $('bQ').value = ''; $('bQty').value = '1'; $('bItem').hidden = true;
    boxOptions(); setDir(box.dir); catalog(); $('boxDlg').showModal(); $('bQ').focus();
  }
  function boxSend(e) {
    e.preventDefault(); if (whoSync()) return;
    var shot = box.item && /^\d{8,14}$/.test($('bQty').value.trim()) ? $('bQty').value.trim() : '';        // the gun shot the next item over the quantity: the open one goes in with 1
    if (shot) $('bQty').value = '1';
    var qty = +$('bQty').value.trim(), name = $('bBox').value;
    if (!box.item) {
      var typed = $('bQ').value.replace(/\s+/g, ' ').trim(), hits = L.find(cat.rows, typed, 8), exact = hits.filter(function (r) { return String(r[0]) === typed || String(r[1]) === typed; });
      if (exact.length === 1) { choose({ name: String(exact[0][2]), code: String(exact[0][1] || ''), barcode: String(exact[0][0] || '') }); return; }
      if (typed.length > 1 && !hits.length && cat.rows && !/^\d+$/.test(typed)) { choose({ name: typed, code: '', barcode: box.code || '' }); return; } $('bErr').textContent = $('bQ').value.trim().length > 1 ? 'עוד לא נבחר פריט. לוחצים על הפריט ברשימה או על השורה "להוסיף בשם שנכתב".' : 'לבחור פריט מהרשימה או לכתוב שם.'; return; }
    if (!/^\d{1,4}$/.test($('bQty').value.trim()) || qty < 1) { $('bErr').textContent = 'כמות במספר שלם, 1 לפחות.'; return; }
    box.last = name;
    pressBox({ tapId: tapId(), box: name, dir: box.dir, code: box.item.code || '', barcode: box.item.barcode || '', name: box.item.name, qty: qty, deviceAt: stampNow() });
    $('bDone').textContent = 'נוסף: ' + L.num(qty) + ' × ' + box.item.name + (box.dir === 'out' ? ', יוצא ב' : ', חוזר ב') + name;
    box.item = null; box.code = ''; $('bItem').hidden = true; $('bErr').textContent = ''; $('bQty').value = '1'; boxOptions(); found(); $('bQ').focus();
    if (shot) { $('bQ').value = shot; boxSend({ preventDefault: function () {} }); }
  }
  // the camera: the same library and settings as the till (loaded only when "לסרוק" is pressed)
  function scanLib() {
    if (window.Html5Qrcode) return Promise.resolve();
    return new Promise(function (ok, no) { var s = document.createElement('script'); s.src = './html5-qrcode.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }
  function scanStop() {
    $('reader').hidden = true; $('bScan').textContent = 'לסרוק';
    if (scanner && scanOn) { scanOn = false; try { scanner.stop().then(null, function () {}); } catch (e) {} }
  }
  function scanStart() {
    $('bErr').textContent = ''; $('reader').hidden = false; $('bScan').textContent = 'לעצור סריקה';
    scanLib().then(function () {
      var F = window.Html5QrcodeSupportedFormats;
      scanner = scanner || new window.Html5Qrcode('reader', { formatsToSupport: [F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.CODE_128, F.CODE_39], experimentalFeatures: { useBarCodeDetectorIfSupported: true }, verbose: false });
      scanOn = true;
      return scanner.start({ facingMode: 'environment' }, { fps: 15, aspectRatio: 1.777, disableFlip: true,
        qrbox: function (w, h) { return { width: Math.max(50, Math.min(320, Math.floor(w * 0.9))), height: Math.max(50, Math.min(170, Math.floor(h * 0.8))) }; } }, scanHit, function () {});
    }).then(null, function () { scanOn = false; scanStop(); $('bErr').textContent = 'המצלמה לא נפתחה. אפשר לכתוב שם, קוד או ברקוד.'; });
  }
  function scanHit(code) {
    if (!scanOn) return;
    scanStop(); code = String(code).trim();
    try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) {}
    codeHit(code);
  }
  /** a barcode the camera read: the catalog's item; while the catalog is still on its way the code waits for it, and is never called unknown before it came */
  function codeHit(code) {
    var hit = (cat.rows || []).filter(function (r) { return String(r[0]) === code; })[0];
    if (hit) { $('bErr').textContent = ''; choose({ name: String(hit[2]), code: String(hit[1] || ''), barcode: code }); return; }
    if (cat.state === 'loading') { box.wait = code; $('bErr').textContent = 'הברקוד ' + code + ' נקרא. הקטלוג עוד נטען והפריט יופיע מיד.'; return; }
    box.item = null; box.code = code; $('bItem').hidden = true; $('bQ').value = code; found();
    $('bErr').textContent = 'הברקוד ' + code + ' לא נמצא בקטלוג. אפשר לכתוב את שם הפריט במקומו.';
  }

  // ---------- the "?" help (the same behaviour as help.js of the guides lane) ----------
  var helpBox = $('help'), helpBack = null;
  function helpOpen(part) {
    helpBack = document.activeElement;
    if (!helpBox.open) helpBox.showModal();
    var at = part ? $('help-' + part) : null;
    helpBox.scrollTop = 0;
    if (at) { helpBox.scrollTop = at.offsetTop - helpBox.querySelector('.help-head').offsetHeight - 6; at.focus({ preventScroll: true }); }
  }
  helpBox.addEventListener('close', function () { if (helpBack && helpBack.focus && document.contains(helpBack)) helpBack.focus({ preventScroll: true }); helpBack = null; });
  document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target : null;
    if (!t) return;
    var b = t.closest('[data-help]');
    if (b) { e.preventDefault(); helpOpen(b.getAttribute('data-help') || ''); return; }
    if (t.closest('[data-help-close]') || t === helpBox) helpBox.close();      // the close button, or a tap on the dark area around the card
  });

  // ---------- taps ----------
  host.addEventListener('click', function (e) { var s = e.target.closest('summary'), r = s && s.parentNode.dataset.row; if (r) S.ui.open[r] = !s.parentNode.open; });   // known at the press: a drawing that lands before the toggle event does not fold the row back
  host.addEventListener('toggle', function (e) { var r = e.target.dataset && e.target.dataset.row; if (r && host.contains(e.target)) S.ui.open[r] = e.target.open; }, true);
  host.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.new) { (S.ui.nev = S.ui.nev || {})[t.dataset.new] = t.value; if (t.tagName !== 'SELECT') return; }
    else if (t.dataset.pick) S.ui.pick[t.dataset.pick] = t.checked;
    else if (t.dataset.to) S.ui.to[t.dataset.to] = t.value;
    else if (t.dataset.due) { S.ui.due[t.dataset.due] = t.value; later = true; return; }        // drawn when the field is left: a day is typed part by part, and each part is a change
    else if (t.hasAttribute('data-prev')) S.ui.prev = t.value;
    else return;
    draw(true);
  });
  host.addEventListener('input', function (e) {        // what is typed is kept as it is typed, so a redraw never loses it
    var t = e.target;
    if (t.dataset.new && t.tagName === 'INPUT') (S.ui.nev = S.ui.nev || {})[t.dataset.new] = t.value;
    if (t.dataset.new && S.ui.newErr) { S.ui.newErr = ''; if ($('nErr')) $('nErr').textContent = ''; }        // what was missing is being typed: the complaint goes
    else if (t.hasAttribute('data-name')) S.ui.name = t.value;
  });
  host.addEventListener('click', function (e) { var b = e.target.closest('[data-part]'); if (b) { S.ui.part = b.dataset.part; draw(true); } });
  /** A press that leaves a field: what waited for the field is drawn after the press has ended and its click was handled, or the button under the finger is replaced and the press is lost.
   *  downT = a press is on. A release that never comes (the mouse let go outside the window) ends it after 3 seconds. */
  var downT = 0;
  function lift() { downT = 0; if (later) draw(); }
  document.addEventListener('pointerdown', function () { clearTimeout(downT); downT = setTimeout(lift, 3000); }, true);
  ['pointerup', 'pointercancel'].forEach(function (x) { window.addEventListener(x, function () { if (downT) { clearTimeout(downT); downT = setTimeout(lift, 60); } }, true); });
  host.addEventListener('focusout', function () { if (later) setTimeout(function () { if (later && !downT) draw(); }, 0); });
  host.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    var a = b.dataset.act, id = b.dataset.id, c = S.card.data;
    if (whoSync()) return;                          // another person signed in meanwhile: a press on the screen of the one before does nothing
    if (a === 'reload') { loadAll(); flush(); draw(true); }
    else if (a === 'all') { S.ui.all = !S.ui.all; draw(true); }
    else if (a === 'newOpen') { S.ui.newOpen = !S.ui.newOpen; S.ui.newErr = ''; draw(true); if (S.ui.newOpen) { var first = host.querySelector('[data-new="name"]'); if (first) first.focus(); } }
    else if (a === 'newSave') newSave();
    else if (a === 'dropNew') askOpen('לבטל את האירוע החדש?', b.parentNode.querySelector('span').textContent, 'האירוע יירד מהרשימה של מה שמחכה. השורה שלו נשארת בגיליון, מסומנת כמבוטלת.', 'לבטל את האירוע', 'להשאיר', 'new', id);
    else if (!c) return;
    else if (a === 'go') { S.ui.open[id] = true; S.ui.part = id; draw(true); var to = $('r-' + id); if (to && WIDE.matches) { to.classList.add('lit'); setTimeout(function () { to.classList.remove('lit'); }, 1200); to.scrollIntoView({ block: 'nearest' }); var first = to.querySelector('.more :is(select, input, button:not(:disabled, .help-q))'); if (first) first.focus({ preventScroll: true }); } else if (to) { window.scrollTo(0, to.getBoundingClientRect().top + window.scrollY - $('top').offsetHeight - 6); to.querySelector('summary').focus({ preventScroll: true }); } }
    else if (a === 'addBox') { box.dir = id; boxOpen(); }
    else if (a === 'feat') { var f = (S.ui.feat || c.features).slice(), i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.push(id); S.ui.feat = f; draw(true); }
    else if (a === 'saveFeat') { pressSet('features', (S.ui.feat || c.features).slice()); }
    else if (a === 'saveName') { var nm = String(S.ui.name === undefined ? (c.ev.named ? c.ev.name : '') : S.ui.name).replace(/\s+/g, ' ').trim(); if (nm.length < 2) say('כותבים שם של שתי אותיות לפחות.'); else if (!(c.ev.named && nm === c.ev.name)) pressSet('name', nm); }
    else if (a === 'printBox') print('box', id);
    else if (a === 'printSum') print('sum');
    else if (a === 'ask') askTasks();
    else if (a === 'check') pressSet('check', { id: id, on: b.dataset.on === '1' });
    else if (a === 'savePrev') pressSet('prev', S.ui.prev === undefined ? '' : S.ui.prev);
    else if (a === 'close') closeAsk(false);
    else if (a === 'reopen') reopen();
    else if (a === 'dropLine') {                    // a line that has not been saved: off the phone; one already on its way is cancelled by a line
      outPull(); var o = outbox.filter(function (x) { return x.tapId === id; })[0];
      if (!o) { loadCard(); draw(true); }           // another tab sent it or took it off meanwhile: the card shows which
      else if (o.sent && !o.refused) pressBox({ tapId: tapId(), dir: 'cancel', cancels: id }); else { drop([id]); draw(true); }
    }
    else if (a === 'cancelLine') askOpen('לבטל את השורה?', b.parentNode.querySelector('span').textContent, 'השורה תישאר ברשימה עם קו עליה ולא תיספר.', 'לבטל את השורה', 'להשאיר', 'line', id);
  });
  $('askForm').addEventListener('submit', function (e) { e.preventDefault(); if (!$('askDlg').open) return; $('askDlg').close(); var k = $('askDlg').dataset.kind; if (k === 'new') newDrop($('askDlg').dataset.id); else if (k === 'pastNew') newSave(true); else pressBox({ tapId: tapId(), dir: 'cancel', cancels: $('askDlg').dataset.id }); });
  $('closeForm').addEventListener('submit', function (e) { e.preventDefault(); if ($('closeDlg').open && !busy.close) closeAsk(true); });
  $('addBox').addEventListener('click', boxOpen);
  $('boxForm').addEventListener('submit', boxSend);
  $('bOut').addEventListener('click', function () { setDir('out'); });
  $('bBack').addEventListener('click', function () { setDir('back'); });
  $('bNew').addEventListener('click', function () {
    var names = L.boxNames(boxesNow(), S.pendingBox, box.extra), n = names.length + 1;
    while (names.indexOf('ארגז ' + n) >= 0) n++;
    box.extra.push('ארגז ' + n); box.last = 'ארגז ' + n; boxOptions();
  });
  $('bBox').addEventListener('change', function () { box.last = this.value; });
  $('bQ').addEventListener('input', function () { box.item = null; box.wait = ''; $('bItem').hidden = true; $('bErr').textContent = ''; found(); });
  $('bScan').addEventListener('click', function () { if ($('reader').hidden) scanStart(); else scanStop(); });
  $('bLess').addEventListener('click', function () { $('bQty').value = String(Math.max(1, (+$('bQty').value || 1) - 1)); });
  $('bMore').addEventListener('click', function () { $('bQty').value = String(Math.min(9999, (+$('bQty').value || 0) + 1)); });
  $('boxDlg').addEventListener('close', function () { scanStop(); S.ui.open.boxes = true; S.ui.part = 'boxes'; draw(true); });
  $('q').addEventListener('input', function () { S.ui.q = this.value; draw(true); });
  $('refresh').addEventListener('click', function () { reps = {}; loadAll(); flush(); draw(true); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) { b.addEventListener('click', function () { b.closest('dialog').close(); }); });
  window.addEventListener('hashchange', route);

  whose = meTag(); loadView(); outPull(); route(); draw(true);
  if (!S.id) loadList();
  flush();
  setInterval(function () { if (!document.hidden) loadAll(); }, REFRESH);
  setInterval(flush, MIN / 2);
  window.addEventListener('storage', function (e) {
    if (e.key === SID || e.key === KEY || e.key === null) draw(true);                 // someone signed in or out in another tab
    else if (e.key === OUT && !closed && !whoSync()) { if (outPull()) loadAll(); draw(); }   // another tab wrote, sent or took off a line
  });
  window.addEventListener('pageshow', function (e) { if (e.persisted) draw(true); });
  window.addEventListener('online', function () { loadAll(); flush(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !whoSync() && Date.now() - ((S.id ? S.card.at : S.list.at) || 0) > MIN) { loadAll(); flush(); } });
})();
