/* FREAK card offers: the page around cards-logic.js (cg2.0, 25/12/2026). It asks, keeps and sends; every word and every state is made
 * in the logic file. Ways in: the session of FREAK צוות (a fresh five-minute pass for every request, in the body of a POST, then forgotten), and only
 * when there is none the personal code this browser holds. One function (cred) chooses. The offers come from the board's server (L1x_Card.gs), which decides who sees what,
 * makes every sum and says when a manager has to approve. This page holds no key and no percent.
 * Kept on the phone: the last list, for opening with no signal, under a short hash of whose it is and with no sum in it; an offer that was typed and is not
 * saved yet, with the press id of its save, so a lost answer or a double tap is one version; and a window that was typed in and not finished, until it is
 * saved or cancelled. Never kept: the saved settings and the ranges. No price site is asked: the cards of a game and their NM market prices come once a day from the shop's server (card.pack) into this device's own store and are searched in memory (cards-find.js); everything else a person types. The pictures of the cards come from TCGplayer's picture server, by the card's id. A seller's file is read here as letters only and leaves the phone only as the lines of a saved offer.
 * The seller's form on the site: while an offer that was agreed has no form yet, the door of the site-orders script (FORM_DOOR) is asked with the same pass to look at Wix.
 * It says only that it looked; then the board's server is asked, which reads by itself what the door found and decides. No form ever goes from here to a server, only which one a person chose.
 * ?api=test asks the TEST copies. */
(function () {
  'use strict';
  var L = window.FreakCards, Fd = window.FreakFind, TEST = /[?&]api=test(&|$)/.test(location.search), G = 'https://script.google.com/macros/s/';
  var API = G + (TEST ? 'AKfycbz1aUaR698bq3Y2y2WhX1ng77i9BYrTBIP1ahDpNezYXqYPGJect3T64HOgB85FXytW' : 'AKfycbxUnoCfolEzKVkRRD2X3iBxc1BKUc29vn-f_rfxCN3M0POOv_tY34iJFrXAHjLwFAWiuQ') + '/exec';
  var APP_API = G + (TEST ? 'AKfycbxs0ebx-l1Z-kjWriJb8itLkUvTz1cbmhiqkxdEKMUe9cOTls_RAe-veNmB0QtWINl-Dw' : 'AKfycbyFl51NOb7BCmngZGamwe4Hn7xkoJjQBn9dvkBPswMOZa3yrPazmSYye3BDLEV5Xa7icA') + '/exec';
  // the form door of the site-orders script: its address is written here on the day it is put up. Empty = not connected, and the screen does not speak of the form
  var FORM_DOOR = window.FREAK_CARDS_FORMS || (TEST ? '' : 'https://script.google.com/macros/s/AKfycbwaPesMvNhcVo7B4NXsboUhtA5P-8ZMZVkKVmWnm16o_s_S28Vz9MQ06ollCUasQ0Y/exec'), FORM_EVERY = window.FREAK_CARDS_FORM_EVERY || 20000, FORM_FOR = 45 * 60000;
  // where the seller's form opens: the main form of the two on the site (APP-93). It takes the deal out of the address only when it stands on a page of the site (wix/sell-form-prefill.js); this one does not
  var FORM_PAGE = window.FREAK_CARDS_FORM_PAGE || 'https://chri5silv3r0.wixforms.com/f/7159965126781567485';
  var SCHED_API = G + 'AKfycbyBpSBlk-Z8R3cU4g9ADhW1JxRz0RG1c6CqEiOBTVD0_Ud27UWEE3s9tEoDpmeFMJznuw/exec';
  var IN = ['https://epic-pita.github.io/freak-app/' + (TEST ? 't1/' : ''), 'ל-FREAK צוות'];
  var T = TEST ? '_t' : '', KEY = TEST ? 'l1_key_test' : 'l1_key', SID = 'freak_app_session', VIEW = 'freak_cards_view' + T, DRAFT = 'freak_cards_draft' + T, ME = 'freak_cards_me' + T, SCHED_KEY = 'freak_schedule_key', FORMS = 'freak_cards_forms' + T, FG = 'freak_cards_game' + T, BULK = 'freak_cards_bulk' + T, PACKS = 'freak_cards_packs' + T;
  var MIN = 60000, REFRESH = 2 * MIN, WAIT = window.FREAK_CARDS_WAIT || [5000, 15000, 60000], ANSWER = 30000, PACK_ANSWER = 4 * MIN, DAY = 26 * 60 * MIN;
  var $ = function (id) { return document.getElementById(id); }, host = $('screen'), msg = $('msg'), fast = $('fast'), fq = $('q'), tiles = $('tiles');
  var GAMES = L.GAMES.map(function (g) { return g.id; }).filter(function (g) { return g !== 'other'; }), FINE = !!(window.matchMedia && matchMedia('(pointer: fine)').matches), fg = '';
  function freshUi() { return { hist: false, todo: false, more: false, fileErr: '', fileNote: '', note: '', last: '', undo: null, forms: false, back: false }; }
  function freshForm() { return { on: !!FORM_DOOR && !!cred().sid, busy: false, err: '', watch: false, forms: [], fit: 0, of: '', till: 0 }; }
  var S = { formPage: FORM_PAGE, now: Date.now(), today: '', id: '', list: { data: null, at: 0, err: '' }, offer: { data: null, at: 0, err: '' }, lines: [], draft: null, drafts: [], edit: false, fast: true, fins: function (l) { var c = l.pid ? Fd.byId(allPacks(), l.pid) : null; return c ? c.prices : []; }, cardOf: function (pid) { return Fd.byId(allPacks(), pid); }, alts: function (l) { return altsOf(l); }, payOf: function (l) { return payOf(l); }, packsOk: false, noKeep: false, all: false, nums: { open: false, month: '', data: null, err: '' }, actErr: '', busy: {}, ui: freshUi(), form: {} };
  var all = [], busy = {}, again = {}, whose = '', closed = false, later = false, taps = {}, tries = {}, saving = false, saveTimer = 0, putTimer = 0, down = false, tried = false, n = 0;

  // ---------- this browser's storage ----------
  function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function put(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function json(k) { try { return JSON.parse(get(k) || 'null'); } catch (e) { return null; } }
  function appSid() { var s = json(SID); return typeof s === 'string' && /^[A-Za-z0-9_-]{40,64}$/.test(s) ? s : ''; }
  /** the one way in of this browser now: the app's sign-in, and the personal code only when there is none. What is sent and whose the kept things are both come from here */
  function cred() { var sid = appSid(), k = sid ? '' : get(KEY); return { sid: sid, k: k, tag: L.tag(sid || k) }; }
  /** true = another sign-in than the one this page was opened with (whose): nothing is sent, written or drawn any more, the page is loaded again for whoever is here now */
  function moved() { if (cred().tag === whose) return false; clearTimeout(saveTimer); location.reload(); return true; }
  /** the staff code the server said this sign-in is. An offer that was not saved is kept under it, so it is found again after a new sign-in, and by nobody else. */
  function me() { var o = json(ME); return o && o.tag && o.tag === whose && typeof o.me === 'string' ? o.me : ''; }
  function noteMe(code) { if (typeof code !== 'string' || !code || code === me()) return; put(ME, JSON.stringify({ tag: whose, me: code })); draftsLoad(); setTimeout(flush, 0); }
  function plus(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b || {}) o[k] = b[k]; return o; }
  function saveView() {
    if (!whose || closed || !S.list.data) return;
    var d = plus(S.list.data, {}); ['settings', 'range', 'limit', 'rate', 'missing'].forEach(function (k) { delete d[k]; });
    d.offers = d.offers.map(function (o) { var x = plus(o, {}); ['market', 'cash', 'credit', 'paid', 'deal', 'paidCash', 'paidCredit', 'form', 'seller', 'noForm'].forEach(function (k) { delete x[k]; }); return x; });
    put(VIEW, JSON.stringify({ v: 1, who: whose, at: S.list.at, data: d }));
  }
  function loadView() { var o = json(VIEW); if (o && o.v === 1 && o.who && o.who === whose && o.data && Array.isArray(o.data.offers)) S.list = { data: o.data, at: o.at || 0, err: '' }; }
  function id(p) { try { return p + crypto.randomUUID(); } catch (e) { return p + Date.now() + '-' + String(Math.random()).slice(2, 14); } }

  // ---------- offers typed and not saved ----------
  function draftsRead() { var o = json(DRAFT); return o && Array.isArray(o.items) ? o.items : []; }
  function draftsLoad() { var who = me(), have = {}; all.forEach(function (d) { have[d.id] = 1; }); if (who) draftsRead().forEach(function (d) { if (d && d.who === who && Array.isArray(d.lines) && !have[d.id]) all.push(d); }); fit(); }
  function draftsPut() {
    clearTimeout(putTimer); putTimer = 0;
    var who = me(), items = draftsRead().filter(function (d) { return d && d.who !== who; }).concat(all);
    S.noKeep = !put(DRAFT, items.length ? JSON.stringify({ items: items }) : null);
  }
  function draftsSoon() { if (!putTimer) putTimer = setTimeout(draftsPut, 400); }
  function dropDraft(d) { all = all.filter(function (x) { return x !== d; }); delete tries[d.id]; formsDrop(d.k || d.id); draftsPut(); fit(); }
  /** the draft of the offer on the screen, and whether this person may change it */
  function fit() {
    S.draft = all.filter(function (d) { return S.id && (d.id === S.id || (d.k && d.k === S.id)); })[0] || null;
    S.drafts = all;
    S.edit = !!(S.list.data && S.list.data.can && S.list.data.can.act && S.id && (S.draft || S.offer.data) && !L.done(S.offer.data));
  }
  function toLines(list) { return (list || []).map(function (l, i) { return { id: 's' + (i + 1), qty: l.qty, name: String(l.name || ''), set: String(l.set || ''), num: String(l.num || ''), cond: String(l.cond || ''), finish: String(l.finish || ''), usd: +l.usd > 0 ? String(l.usd) : '', src: String(l.src || ''), note: String(l.note || ''), pid: l.id || '', nm: L.shown(l.nm) ? l.nm : '', was: L.shown(l.was) ? l.was : '', nmd: l.nmd || '', odd: l.note === L.ODD }; }); }
  function newLine(l) { return { id: 'n' + (++n) + '-' + String(Date.now()).slice(-7), qty: l.qty || 1, name: l.name || '', set: l.set || '', num: l.num || '', cond: L.cond(l.cond) || l.cond || '', finish: l.finish || '', usd: +l.usd > 0 ? String(l.usd) : '', src: l.src || '', note: l.note || '', pid: l.pid || '', nm: L.shown(l.nm) ? l.nm : '', was: L.shown(l.was) ? l.was : '', nmd: l.nmd || '', pk: '' }; }
  /** cash that was typed in a split and is more than all the cards are worth in cash now leaves. Not while a price is still being typed, digit by digit */
  function fewer(d) { if (!d.part || !(L.shekels(d.part) > L.dealOf(S).all.cash)) return false; d.part = ''; return true; }
  function worth(d) { var n = {}; d.lines.forEach(function (l) { var u = L.usdOf(l.usd) || ''; n[u] = (n[u] || 0) + (+l.qty || 0); }); return JSON.stringify(Object.keys(n).sort().map(function (u) { return [u, n[u]]; })); }     // how many cards at each price: a stack that was taken apart is worth the same
  /** one change of the offer on the screen: the first change of a saved offer begins a draft of it */
  function edit(f, soon) {
    if (!S.edit) return;
    var o = S.offer.data, t0 = S.draft ? null : L.terms(S), was;
    if (!S.draft) { all.push({ id: id('d-'), who: me(), k: o.k, v: o.v, game: o.game, lines: S.lines.map(function (l) { return plus(l, {}); }), how: t0.how, cash: t0.cash, credit: t0.credit, part: t0.part, fin: t0.fin, unread: [], read: 0, src: '', dirty: true, out: null, err: '' }); fit(); }
    was = worth(S.draft); f(S.draft); if ((S.draft.fin || S.draft.part) && worth(S.draft) !== was) { var few = !soon && fewer(S.draft); if (few || S.draft.fin) { S.draft.fin = ''; S.ui.back = true; } }   // an agreed sum belongs to the cards it was agreed on
    S.draft.dirty = true; S.draft.err = ''; S.actErr = '';
    if (soon) draftsSoon(); else draftsPut();
  }

  // ---------- a window that was typed in and not finished: it comes back after a reload ----------
  var keys = {};                                     // the open windows: dialog id → what it is about
  function forms() { var o = json(FORMS); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; }
  function formsPut(o) { if (!put(FORMS, Object.keys(o).length ? JSON.stringify(o) : null)) S.noKeep = true; }
  function formKey(k) { return me() + '|' + S.id + '|' + k; }
  function fields(dlg) { return $(dlg).querySelectorAll('input,select,textarea'); }
  function formKeep(dlg) { var o = forms(), v = {}; Array.prototype.forEach.call(fields(dlg), function (i) { v[i.id || i.dataset.set] = i.type === 'checkbox' ? i.checked : i.value; }); o[formKey(keys[dlg])] = { at: Date.now(), dlg: dlg, v: v }; formsPut(o); }
  function formDrop(k) { var o = forms(); if (formKey(k) in o) { delete o[formKey(k)]; formsPut(o); } }
  function formsDrop(offer) { var o = forms(), was = Object.keys(o).length; Object.keys(o).forEach(function (k) { if (k.indexOf(me() + '|' + offer + '|') === 0) delete o[k]; }); if (Object.keys(o).length !== was) formsPut(o); }
  /** a window opens: what was typed in it before and not finished stands in it again */
  function formOpen(dlg, k) {
    keys[dlg] = k; tried = true;
    var e = forms()[formKey(k)]; if (e && e.dlg === dlg) Array.prototype.forEach.call(fields(dlg), function (i) { var v = e.v[i.id || i.dataset.set]; if (v === undefined) return; if (i.type === 'checkbox') i.checked = v; else i.value = v; });
    if (!$(dlg).open) $(dlg).showModal();
  }
  function formDone(dlg) { formDrop(keys[dlg]); $(dlg).close(); }
  /** after a reload: the last unfinished window of this offer opens by itself, once */
  function formBack() {
    var d = S.list.data; if (tried || closed || !d || !d.can || (S.id ? !S.edit : d.can.own && !d.settings)) return;
    tried = true;
    var o = forms(), k = Object.keys(o).filter(function (x) { return x.indexOf(formKey('')) === 0 && o[x].dlg !== 'note'; }).sort(function (a, b) { return o[b].at - o[a].at; })[0], w;
    if (!k || document.querySelector('dialog[open]')) return;
    w = k.slice(formKey('').length);
    if (w === 'set') { if (d.can.own) setOpen(); }
    else if (!S.id) return;
    else if (w === 'paste') pasteOpen();
    else if (/^un\d+$/.test(w)) unOpen(+w.slice(2));
    else if (w === 'line') lineOpen(null);
    else if (lineOf(w.slice(5))) lineOpen(lineOf(w.slice(5)));
  }

  // ---------- drawing ----------
  function draw(force) {
    if (closed) return;
    var f = document.activeElement;
    if (!force && down) { later = true; return; }                                  // nor is a button replaced between the press and the click
    if (!force && f && (f.tagName === 'SELECT' || (f.tagName === 'INPUT' && f.type !== 'checkbox')) && host.contains(f)) { later = true; return; }   // a field being typed in is not pulled from under a finger
    later = false; fit();
    S.now = Date.now(); S.me = me(); S.today = L.wall(S.now).iso; S.busy = { act: !!busy.act, save: saving, fill: filling };
    var y = window.scrollY, act = f && host.contains(f) ? f.closest('[data-act],[data-f],[data-pct],[data-price],[data-cond],#okNote,summary') : null, sel = '', at = act && act.tagName === 'INPUT' ? act.selectionStart : null;
    if (act) sel = act.dataset.act ? '[data-act="' + act.dataset.act + '"]' + (act.dataset.id ? '[data-id="' + act.dataset.id + '"]' : '') : act.dataset.f ? '[data-f="' + act.dataset.f + '"]' : act.dataset.pct ? '[data-pct="' + act.dataset.pct + '"]' : act.dataset.price ? '[data-price="' + act.dataset.price + '"]' : act.dataset.cond ? '[data-cond="' + act.dataset.cond + '"]' : act.id ? '#' + act.id : '';
    var on = !!(S.id && S.edit && (S.offer.data || S.draft)), was = !fast.hidden;
    host.className = S.id ? on ? 'fastOffer' : 'offer' : ''; fast.hidden = !on; document.body.classList.toggle('fastOn', on); document.body.classList.toggle('saved', on && !!S.offer.data && !S.draft);
    try { host.innerHTML = L.render(S); } catch (e) { say('המסך לא הצליח להצטייר. לרענן את הדף.'); return; }
    if (sel) { var back = host.querySelector(sel); if (back) { back.focus({ preventScroll: true }); if (at !== null) back.setSelectionRange(at, at); } }
    window.scrollTo(0, y);
    drawBar(); if (on) { loadPacks(); drawFind(); if (!was && (FINE || !(S.draft ? S.draft.lines : S.lines).length) && !document.querySelector('dialog[open]')) fq.focus({ preventScroll: true }); }
    formBack(); $('help-set').hidden = !(S.list.data && S.list.data.can && S.list.data.can.own);
    var cur = S.id && S.offer.data ? S.offer : S.list;
    $('when').className = cur.err ? 'bad' : '';
    $('when').textContent = cur.err ? cur.err : 'יום ' + L.LET[L.dow(S.today)] + ' ' + L.dm(S.today) + (cur.at ? ', עודכן ' + L.ago(cur.at, S.now) : '');
    $('net').hidden = navigator.onLine !== false;
    $('refresh').disabled = !!(busy.list || busy.offer);
  }
  /** the closing row: every part is drawn only when it changed, and never the field that is being typed in */
  function drawBar() {
    var on = !fast.hidden, o, f = document.activeElement; $('bar').hidden = !on; if (!on) return;
    o = L.dealBar(S); $('bar').className = o.mode;
    Array.prototype.forEach.call(document.querySelectorAll('#bar [data-part]'), function (e) {
      var k = e.dataset.part, held = e.contains(f) && /^(INPUT|SELECT)$/.test(f.tagName), back = e.contains(f) ? f.dataset.how || '' : '';
      if (e.was === o[k]) return;
      if (!held) { e.innerHTML = o[k]; e.was = o[k]; if (back) { var b = e.querySelector('[data-how="' + back + '"]'); if (b) b.focus(); } return; }
      var t = document.createElement('div'); t.innerHTML = o[k];
      Array.prototype.forEach.call(e.querySelectorAll('input'), function (i) { var x = t.querySelector('[data-term="' + i.dataset.term + '"]'); if (x && i !== f) i.value = x.value; });
      e.was = '';
    });
  }
  function say(text, link) {
    msg.textContent = text || '';
    if (text && link) { msg.appendChild(document.createTextNode(' ')); var a = document.createElement('a'); a.href = link[0]; a.textContent = link[1]; msg.appendChild(a); }
    msg.hidden = !text; msg.className = link ? 'flow' : /^✓/.test(text || '') ? 'ok' : '';
    clearTimeout(say.t); if (text && !link) say.t = setTimeout(function () { msg.hidden = true; }, 7000);
  }
  function shutDialogs() { Array.prototype.forEach.call(document.querySelectorAll('dialog[open]'), function (d) { d.close(); }); }
  function shut(text, link) {                        // no right, or not signed in: nothing of the shop stays on the screen; what was typed and not saved stays on the phone
    closed = true; put(VIEW, null); if (putTimer) draftsPut();
    S.list = { data: null, at: 0, err: '' }; S.offer = { data: null, at: 0, err: '' }; S.nums = { open: false, month: '', data: null, err: '' }; S.lines = []; all = []; S.draft = null; S.drafts = [];
    packs = {}; packSt = {}; fnd = freshFind(); fast.hidden = true; document.body.classList.remove('fastOn'); try { indexedDB.deleteDatabase(PACKS); } catch (e) {}
    shutDialogs(); clearSettings(); host.textContent = ''; $('bar').hidden = $('refresh').hidden = true; $('when').textContent = ''; say(text, link);
  }

  // ---------- asking the server ----------
  function send(url, body, ms) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms);
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: c.signal }).then(function (r) { return r.json(); })
      .then(function (j) { clearTimeout(t); return j; }, function (e) { clearTimeout(t); throw e; });
  }
  /** Google sometimes hands a POST over as a bare GET (the server never saw the body): the same request again, a few times */
  function ask(url, body, ms, k) { return send(url, body, ms).then(function (j) { return j && (j.error === 'GET_NOT_POST' || j.code === 'GET_NOT_POST') && (k || 0) < 3 ? ask(url, body, ms, (k || 0) + 1) : j; }); }
  /** one request to the board's server (to = another door that takes the same pass, ms = how long to wait), as the person this page was opened by. An answer that comes after somebody else signed in is thrown away (never settles): the page is loading again */
  function server(body, to, ms) {
    var c = cred(), never = new Promise(function () {}), still = function (f) { return function (x) { return moved() ? never : f(x); }; }, no = function (e) { return Promise.resolve({ ok: false, error: e }); };
    if (moved()) return never;
    if (!c.sid && !c.k) return no('SIGNED_OUT');
    var by = c.k ? ask(API, plus(body, { k: c.k }), ms || ANSWER) : ask(APP_API, { a: 'pass', sid: c.sid, aud: 'freak-board' }, ANSWER).then(still(function (p) {
      if (p && p.ok === true && typeof p.pass === 'string') return ask(to || API, plus(body, { p: p.pass }), ms || ANSWER);
      var e = p && p.code;
      return no(e === 'signed_out' || e === 'not_active' ? 'SIGNED_OUT' : e === 'not_allowed' ? 'NOT_ALLOWED' : 'NO_APP');
    }));
    return by.then(still(function (j) { if (j && j.ok) noteMe(j.me); return j; }), still(function (e) { throw e; }));
  }
  /** the first names of the staff by their code, from the schedule, for whoever is signed in to it here: in memory only. namesOn = they are on their way */
  var namesOn = false;
  function loadNames() {
    var k = get(SCHED_KEY); if (S.names || !/^[0-9a-fA-F]{32}$/.test(k)) return;
    S.names = {}; namesOn = true;
    ask(SCHED_API, { action: 'tasksMe', k: k }, 90000).then(function (j) {
      namesOn = false; if (closed) return;
      if (!j || !j.success || !Array.isArray(j.people)) { S.names = null; payWho(); return; }      // asked again at the next closing
      var n = {}; j.people.forEach(function (p) { var f = String(p.name || '').split(' ')[0]; n[f] = (n[f] || 0) + 1; });
      j.people.forEach(function (p) { var f = String(p.name || '').split(' ')[0]; if (f) S.names[p.id] = n[f] > 1 ? p.name : f; });
      payWho(); if (S.id) draw();
    }, function () { namesOn = false; S.names = null; payWho(); });
  }
  /** the choices of a name, nobody chosen ahead but the one that is given (a shared computer is signed in as one person and used by all) */
  function whoList(box, sel, chosen) {
    var n = S.names || {}, ids = Object.keys(n).sort(function (a, b) { return n[a].localeCompare(n[b], 'he'); });
    box.hidden = !ids.length;
    sel.innerHTML = '<option value="">לבחור שם</option>' + ids.map(function (x) { return '<option value="' + L.esc(x) + '">' + L.esc(n[x]) + '</option>'; }).join('');
    sel.value = chosen && n[chosen] ? chosen : '';
  }
  function down_() { return navigator.onLine === false ? 'אין קליטה' : 'השרת לא ענה'; }
  function signedOut(j) {
    var e = j && j.error;
    if (e === 'SIGNED_OUT' || e === 'BAD_KEY') { shut('צריך להיכנס דרך FREAK צוות.', IN); return true; }
    return false;
  }
  /** a read that was refused: the screen closes for whoever has no way in or no right; anything else is said in its place */
  function fail(j, set) {
    if (signedOut(j)) return;
    if (j && j.error === 'NOT_ALLOWED') shut('אין לך הרשאה למסך הזה.', IN);
    else set((j && (j.error === 'BAD_PASS' || j.error === 'NO_APP') ? 'הכניסה דרך FREAK צוות לא ענתה' : L.errHe(j) || 'השרת לא ענה').replace(/\.$/, ''));
  }
  function once(name, f) {                           // one request of a kind at a time
    if (busy[name] || closed) return Promise.resolve();
    busy[name] = true; again[name] = null;
    var end = function () { busy[name] = false; draw(); if (again[name]) again[name](); };
    return f().then(end, end);
  }
  function setList(j) { if (!j || j.ok !== true || !Array.isArray(j.offers)) return false; S.list = { data: j, at: Date.now(), err: '' }; saveView(); return true; }
  function loadList() {
    if (busy.list) { again.list = loadList; return Promise.resolve(); }
    return once('list', function () { return server(S.all ? { action: 'card.list', from: '2026-01-01' } : { action: 'card.list' }).then(function (j) { if (!closed && !setList(j)) fail(j, function (m) { S.list.err = m; }); }, function () { S.list.err = down_(); }); });
  }
  /** a whole offer from the server: a read, or the answer of a write */
  function setOffer(j) {
    if (!j || !j.offer || j.offer.k !== S.id) return false;
    if (S.offer.data && S.offer.data.k === j.offer.k && j.offer.v < S.offer.data.v) return true;      // an answer older than what is shown
    S.offer = { data: plus(j.offer, { history: j.history || [] }), at: Date.now(), err: '' }; S.lines = toLines(j.lines);
    var d = S.list.data; if (d) ['ready', 'missing', 'range'].forEach(function (k) { if (k in j) d[k] = j[k]; });
    formWatch(); return true;
  }
  function loadOffer() {
    var k = S.id;
    if (!/^K-/.test(k)) return Promise.resolve();
    if (busy.offer) { again.offer = loadOffer; return Promise.resolve(); }
    return once('offer', function () { return server({ action: 'card.get', id: k }).then(function (j) { if (S.id !== k || closed) return; if (!(j && j.ok && setOffer(j))) fail(j, function (m) { S.offer.err = m; }); }, function () { if (S.id === k) S.offer.err = down_(); }); });
  }
  // ---------- the seller's form: looked for by itself from the moment the offer was agreed, for three quarters of an hour, and whenever the chip is pressed ----------
  var formT = 0;
  function formWatch() {
    var o = S.offer.data, of = o && o.state === 'closed' && !o.form ? o.k + ' ' + o.closedAt : '', f = S.form;
    if (!f.on || f.of === of) return;
    clearTimeout(formT); S.form = f = freshForm(); f.of = of;
    if (of) { f.watch = true; f.till = Date.now() + FORM_FOR; formT = setTimeout(formAsk, 0); }
  }
  function formAsk(pick) {
    var f = S.form, o = S.offer.data; clearTimeout(formT);
    if (closed || !f.of || f.busy || !o) return;
    var next = function () { f.busy = false; if (S.form !== f || !f.of) return; f.watch = f.watch && Date.now() < f.till; if (f.watch) formT = setTimeout(formAsk, FORM_EVERY); draw(); };
    if (document.hidden && !pick) { next(); return; }
    f.busy = true; draw();
    (pick ? Promise.resolve({ ok: true }) : server({ id: o.k }, FORM_DOOR, 2 * ANSWER)).then(function (j) { return j && j.ok ? server({ action: 'card.form', id: o.k, v: o.v, pick: pick || '' }) : j; }).then(function (j) {
      if (closed || S.form !== f || signedOut(j)) return;
      if (j && j.ok && j.offer) { f.err = ''; f.forms = j.forms || []; f.fit = j.fit || 0; f.busy = false; setOffer(j); if (j.offer.form) { say('✓ הטופס של המוכר מחובר לעסקה'); draw(true); } }
      else { f.err = L.errHe(j) || 'הטפסים באתר לא נקראו.'; if (!L.passing(j)) f.watch = false; if (j && /^(NOT_PAID|CHANGED)$/.test(j.error)) loadOffer(); }
      next();
    }, function () { f.err = down_() + '.'; next(); });
  }
  function loadNums(m) {
    S.nums.month = m; S.nums.err = '';
    if (busy.nums) { again.nums = function () { loadNums(S.nums.month); }; return; }
    once('nums', function () { return server({ action: 'card.numbers', month: m }).then(function (j) { if (S.nums.month !== m || closed) return; if (j && j.ok) S.nums.data = j; else fail(j, function (t) { S.nums.err = t; }); }, function () { if (S.nums.month === m) S.nums.err = down_(); }); });
    draw();
  }
  /** true = another person signed in while the screen was open and the page is loading again: the caller stops too */
  function loadAll() { if (closed) return false; if (moved()) return true; loadList(); if (S.id) loadOffer(); else if (S.nums.open) loadNums(S.nums.month); draw(); return false; }

  /** the address decides what is open: #K-260012, or #d-… for a new one that is not saved */
  function route() {
    var m = /^#(K-\d{6,8}|d-[\w-]+)$/.exec(location.hash), to = m ? m[1] : '';
    if (to === S.id) return;
    shutDialogs(); tried = false; fnd = freshFind(); fq.value = '';
    clearTimeout(formT); S.form = freshForm(); S.id = to; S.ui = freshUi(); S.ui.note = (forms()[formKey('note')] || { v: {} }).v.note || ''; S.offer = { data: null, at: 0, err: '' }; S.lines = []; S.actErr = ''; fit();
    if (/^d-/.test(to) && !S.draft) { location.replace('#'); return; }
    draw(true); window.scrollTo(0, 0);
    if (to) { loadOffer(); loadNames(); } else loadList();
  }

  // ---------- saving an offer ----------
  function body(d) {
    var ready = S.list.data && S.list.data.ready, b = { action: 'card.save', game: d.game, lines: d.lines.map(function (l) { return { qty: +l.qty, name: l.name, set: l.set, num: l.num, cond: l.cond, finish: l.finish, usd: l.usd === '' ? null : +L.usdOf(l.usd), src: l.usd === '' ? '' : l.src, note: l.note, id: l.pid || null, nm: L.shown(l.nm) ? +l.nm : null, was: L.shown(l.was) ? +l.was : null, nmd: l.nmd || '' }; }) };
    if (ready) { var t = L.terms(S), x = L.dealOf(S); if (L.pct(t.cash)) b.cashPct = L.pct(t.cash); if (L.pct(t.credit)) b.creditPct = L.pct(t.credit); if (x.ok) b.deal = x.pay; }   // the percents, and what is really paid
    if (d.k) { b.id = d.k; b.v = d.v; }                                             // in a request the offer is `id`: `k` is the personal code
    return b;
  }
  var after = '', afterAt = 0;                                    // the draft whose deal is closed as soon as it is saved
  function save() {
    var d = S.draft, b = L.bar(S);
    if (!d || d.out || !b || b.off) return;
    d.out = { tap: id('s'), body: body(d) }; d.dirty = false; d.err = ''; tries[d.id] = 0;
    draftsPut(); draw(true); flush();
  }
  /** what waits to be sent, one after the other. The same press id until there is an answer, so a save whose answer was lost is never two versions. */
  function flush() {
    if (saving || closed || moved()) return;
    var who = me(), d = all.filter(function (x) { return x.out && x.who === who; })[0];
    if (!d) return;
    clearTimeout(saveTimer); saving = true; draw();
    var end = function () { saving = false; draw(true); if (!closed && all.some(function (x) { return x.out && !tries[x.id]; })) flush(); };
    var retry = function (text) {
      var t = tries[d.id] || 0; tries[d.id] = t + 1; saving = false;
      all.push(all.splice(all.indexOf(d), 1)[0]);                                  // another one that waits gets its turn
      say(text); draw(true);
      if (t < WAIT.length) saveTimer = setTimeout(flush, WAIT[t]);
    };
    server(plus(d.out.body, { tap: d.out.tap })).then(function (j) {
      if (closed) return;
      if (j && j.ok && j.offer) {
        var was = S.draft === d, k = j.offer.k; d.out = null; tries[d.id] = 0;
        if (d.dirty) { d.k = k; d.v = j.offer.v; draftsPut(); } else dropDraft(d);
        if (was) { if (S.id !== k) { S.id = k; history.replaceState(null, '', '#' + k); } S.offer.data = null; setOffer(j); }
        var meant = after === d.id, go = meant && was && !d.dirty && Date.now() - afterAt < MIN; if (after === d.id) after = '';
        say(j.offer.state === 'waiting' ? '✓ ' + k + ' נשלחה לאישור מנהל' : meant && !go ? k + ' נשמרה, אבל העסקה עוד לא נסגרה. לוחצים שוב "סגירת עסקה".' : '✓ ' + k + ' נשמרה'); end(); if (go) closeNow(); else loadList(); return;
      }
      if (signedOut(j)) { saving = false; return; }                                // the offer stays on the phone for the next sign-in
      if (L.passing(j)) { retry(j && j.error === 'RATE_DOWN' ? L.errHe(j) : 'השרת לא ענה. ננסה שוב לבד.'); return; }
      d.out = null; d.dirty = true; if (after === d.id) after = ''; d.err = L.errHe(j) || 'ההצעה לא נשמרה. לבדוק את השורות ולנסות שוב.';
      draftsPut(); end();
      if (j.error === 'CHANGED' || j.error === 'CLOSED' || j.error === 'NO_OFFER') { if (S.draft === d) loadOffer(); }
    }, function () { retry(navigator.onLine === false ? 'אין קליטה. ההצעה תישלח כשתחזור הקליטה.' : 'השרת לא ענה. ננסה שוב לבד.'); });
  }

  /** the one button: what was typed is saved, and what was saved is closed. Above the limit it only goes to a manager */
  function closeNow() {
    var o = S.offer.data; if (!o || !o.deal || o.state === 'waiting') { loadList(); return; }
    act('card.state', plus({ to: 'נסגרה', pay: L.payWord(o.deal) }, closer ? { did: closer } : {}), '✓ העסקה נסגרה');
  }
  function dealGo() {
    afterAt = Date.now();
    if (navigator.onLine === false) { say('אין קליטה, אז העסקה לא נסגרה. כשהקליטה חוזרת לוחצים שוב "סגירת עסקה".'); return; }
    if (S.draft) { after = S.draft.id; save(); } else if (S.offer.data && !S.offer.data.deal) { edit(function () {}); after = S.draft.id; save(); } else closeNow();
  }
  // the last look: the name of whoever closes, chosen every time (APP-93). While the names are on their way the button waits for them, eight seconds at most; a device that gets none closes without one
  var openAt = 0, step = 0, closer = '', NAMES_ON = 'רשימת השמות נטענת, עוד רגע.';      // step: 0 = just opened, 1 = after 0.6 of a second, 2 = after eight seconds
  function payWho() {
    if (!$('payDlg').open) return;
    whoList($('yWhoBox'), $('yWho'), $('yWho').value); payReady();
  }
  function payReady() { var wait = namesOn && step < 2; $('yGo').disabled = !step || wait; if (!wait && $('yErr').textContent === NAMES_ON) $('yErr').textContent = ''; }
  function payGo() {
    if (!$('payDlg').open) return;
    if (looked !== lookNow()) { payShow(); $('yErr').textContent = 'ההצעה השתנתה בינתיים. לבדוק שוב את הסכום.'; return; }       // another phone saved while this one stood open
    closer = $('yWho').value; if (!$('yWhoBox').hidden && !closer) { $('yErr').textContent = 'לבחור מי סוגר את העסקה.'; $('yWho').focus(); return; }
    $('payDlg').close(); dealGo();
  }
  function dealOpen(what) {
    if (what === 'send') { if (!S.draft) edit(function () {}); save(); return; }
    if (what === 'approve') { act('card.approve', { yes: true, note: L.clean(S.ui.note) }, '✓ ההצעה אושרה'); return; }
    if (what !== 'close') return;
    loadNames(); whoList($('yWhoBox'), $('yWho'), ''); $('payDlg').showModal(); payShow(); $('yErr').textContent = namesOn ? NAMES_ON : ''; $('yH').focus();   // not on the button: an Enter that is held or pressed twice must not close a deal
  }
  var looked = '';
  function lookNow() { var x = L.lastLook(S); return x.sum + x.body; }
  function payShow() {
    var x = L.lastLook(S); looked = x.sum + x.body; $('yBody').innerHTML = x.body; $('yGo').innerHTML = 'סגרנו: ' + x.sum; $('yGo').disabled = true; step = 0; clearTimeout(openAt); openAt = setTimeout(function () { step = 1; payReady(); openAt = setTimeout(function () { step = 2; payReady(); }, 7400); }, 600);
  }
  // ---------- cancelling: a new offer, an offer that was saved, a deal that was closed ----------
  var WHY = { open: ['המחיר נמוך למוכר', 'המוכר רוצה למכור רק חלק', 'טעות בהקלדה'], closed: ['המוכר התחרט', 'טעות בקלפים או בסכום', 'בעיה בקלף: מצב או זיוף'] };
  function cancelOpen() {
    var o = S.offer.data, d = S.draft, paid = o && o.state === 'closed';
    if (!o) { if (d && !d.lines.length) { dropDraft(d); location.hash = '#'; return; } sure('לבטל את ההצעה?', 'היא עוד לא נשמרה. היא תימחק מהמכשיר הזה.', 'לבטל את ההצעה', function () { dropDraft(d); location.hash = '#'; }); return; }
    $('whyForm').reset(); $('wErr').textContent = ''; $('wH').textContent = paid ? 'ביטול עסקה שנסגרה' : 'ביטול ההצעה'; $('wGo').textContent = paid ? 'לבטל את העסקה' : 'לבטל את ההצעה';
    $('wText').innerHTML = paid ? 'לפני שמבטלים לוקחים בחזרה ' + L.payHe({ cash: o.paidCash, credit: o.paidCredit }) + ' ומחזירים למוכר את הקלפים.' : 'ההצעה נשארת ברשימה בתור הצעה שבוטלה.';
    $('whyList').innerHTML = WHY[paid ? 'closed' : 'open'].concat('אחר').map(function (t) { return '<label class="tick"><input type="radio" name="why" value="' + L.esc(t) + '"><span>' + L.esc(t) + '</span></label>'; }).join('');
    $('whyDlg').showModal();
  }
  function cancelGo(e) {
    e.preventDefault(); if (!$('whyDlg').open) return;
    var w = document.querySelector('[name=why]:checked'), t = L.clean($('wMore').value), o = S.offer.data, why = w ? w.value === 'אחר' ? t : w.value + (t ? ': ' + t : '') : t;
    if (!why) { $('wErr').textContent = w ? 'לכתוב בכמה מילים למה.' : 'לבחור למה מבטלים.'; return; }
    $('whyDlg').close(); if (S.draft) dropDraft(S.draft);
    if (o.state === 'closed') act('card.state', { to: 'בוטלה', why: why }, '✓ העסקה בוטלה'); else act('card.state', { to: 'לא נסגרה', why: why }, '✓ ההצעה בוטלה');
  }
  // ---------- approving, closing, opening again: one press, one press id, sent again by itself ----------
  function tapOf(k) { return taps[k] || (taps[k] = id('a')); }
  /** the seller left with no form: a reason, and who did the deal (whoever closed it is chosen ahead; when that is not known, nobody) */
  function noFormOpen() {
    $('nofForm').reset(); $('nErr').textContent = ''; whoList($('nWhoBox'), $('nWho'), (S.offer.data || {}).did);
    $('nofDlg').showModal(); $('nH').focus();
  }
  function noFormGo(e) {
    e.preventDefault(); if (!$('nofDlg').open) return;
    var why = L.clean($('nWhy').value), who = $('nWho').value;
    if (!$('nWhoBox').hidden && !who) { $('nErr').textContent = 'לבחור מי עשה את העסקה.'; return; }
    if (!why) { $('nErr').textContent = 'לכתוב סיבה קצרה.'; return; }
    $('nofDlg').close(); act('card.noform', { why: why, did: who }, '✓ סומן בלי טופס. המנהלים מקבלים התראה');
  }
  function act(what, extra, done) {
    var o = S.offer.data; if (!o || busy.act) return;
    var req = plus({ action: what, id: o.k, v: o.v }, extra), key = JSON.stringify(req), k = o.k, t = 0;
    busy.act = true; S.actErr = ''; draw(true);
    var end = function (err) { busy.act = false; if (S.id === k) S.actErr = err || ''; draw(true); };
    var go = function () {
      server(plus(req, { tap: tapOf(key) })).then(function (j) {
        if (closed) return;
        if (j && j.ok) { delete taps[key]; if (S.id === k) setOffer(j); end(); formDrop('note'); S.ui.note = ''; say(done); loadList(); return; }
        if (signedOut(j)) return;
        if (L.passing(j)) { wait(); return; }
        delete taps[key]; end(L.errHe(j) || 'זה לא נשמר. לרענן ולנסות שוב.');
        if (S.id === k) loadOffer(); loadList();
      }, wait);
    };
    var began = Date.now(), wait = function () {
      if (t >= WAIT.length || (what === 'card.state' && Date.now() - began + WAIT[t] > MIN)) { end(down_() + '. אפשר ללחוץ שוב, זה לא יירשם פעמיים.'); return; }
      if (S.id === k) S.actErr = down_() + '. ננסה שוב לבד.'; draw(); setTimeout(go, WAIT[t++]);
    };
    go();
  }

  // ---------- one line by hand ----------
  function lineOf(x) { var ls = S.draft ? S.draft.lines : S.lines; return ls.filter(function (l) { return l.id === x; })[0]; }
  function setLine(x, l) { edit(function (d) { d.lines = d.lines.map(function (o) { return o.id === x ? plus(l, { id: x }) : o; }); }); }
  var ed = { id: '', was: null, un: -1 };
  function opt(sel, v, t) { var o = document.createElement('option'); o.value = v; o.textContent = t; sel.appendChild(o); }
  function lineOpen(l, un) {
    var g = S.draft ? S.draft.game : S.offer.data.game, fin = (L.FINISHES[g] || L.FINISHES.other).slice(), src;
    ed = { id: l ? l.id || '' : '', was: l && l.id ? l : null, un: un === undefined ? -1 : un }; l = l || newLine({});
    $('lH').textContent = ed.was ? 'עריכת שורה' : 'שורה ביד'; $('lDrop').hidden = !ed.was; $('lErr').textContent = '';
    $('lQty').value = l.qty; $('lName').value = l.name; $('lSet').value = l.set; $('lNum').value = l.num; $('lUsd').value = l.usd; $('lGraded').checked = L.graded(l);
    var c = $('lCond'), f = $('lFin'), s = $('lSrc'); c.textContent = f.textContent = s.textContent = '';
    opt(c, '', 'לא ידוע'); L.CONDS.concat(l.cond && L.CONDS.indexOf(l.cond) < 0 ? [l.cond] : []).forEach(function (x) { opt(c, x, x); }); c.value = l.cond;
    opt(f, '', 'לא ידוע'); if (g === 'ygo') fin = []; if (l.finish && fin.indexOf(l.finish) < 0) fin.push(l.finish); fin.forEach(function (x) { opt(f, x, L.kindHe(x)); }); f.value = l.finish;
    opt(s, '', 'לבחור'); L.SOURCES.forEach(function (x) { opt(s, x, x); }); src = L.SOURCES.filter(function (x) { return l.src && l.src.indexOf(x) === 0; })[0]; s.value = src || '';
    $('lNow').textContent = L.hasPrice(l) && !src ? 'המחיר עכשיו מ-' + (l.src || 'מקור לא ידוע') + (l.note ? ', ' + l.note : '') + '. בוחרים מקור רק אם מקלידים מחיר אחר.' : '';
    formOpen('lineDlg', ed.was ? 'line:' + ed.id : ed.un >= 0 ? 'un' + ed.un : 'line'); find(); if (!ed.was) $(l.name ? 'lUsd' : 'lName').focus();
  }
  function find() { $('lFind').href = L.shopSearch({ name: L.clean($('lName').value), set: L.clean($('lSet').value), num: L.clean($('lNum').value) }); }
  function lineSave(e) {
    e.preventDefault(); if (!$('lineDlg').open) return;
    var err = function (t) { $('lErr').textContent = t; }, q = $('lQty').value.trim(), usd = L.usdOf($('lUsd').value), was = ed.was, src = $('lSrc').value, g = $('lGraded').checked;
    var l = { qty: +q, name: L.clean($('lName').value), set: L.clean($('lSet').value), num: L.clean($('lNum').value), cond: $('lCond').value, finish: $('lFin').value, usd: usd, src: was ? was.src : '', note: was && !L.graded(was) ? was.note : '', pid: '', nm: '', was: '', nmd: '', pk: '' };
    if (was && l.name === was.name && l.set === was.set && l.num === was.num && l.finish === was.finish) ['pid', 'nm', 'was', 'nmd', 'pk'].forEach(function (k) { l[k] = was[k]; });   // another card: what we knew of the old one does not stay
    if (!/^\d{1,5}$/.test(q) || +q < 1) { err('כמות היא מספר שלם, 1 או יותר.'); return; }
    if (!l.name) { err('צריך שם קלף.'); return; }
    if (usd === null) { err('מחיר בדולרים, למשל 4.50.'); return; }
    if (g) l.note = L.NOTE.graded;
    var typed = usd !== (was ? L.usdOf(was.usd) : '') || (src && (!was || String(was.src).indexOf(src) !== 0));
    if (usd === '') { l.usd = ''; l.src = ''; if (!g) l.note = ''; }
    else if (typed) { if (!src) { err('לבחור מאיפה המחיר.'); return; } l.usd = usd; l.src = src + ' ' + L.dmy(S.today, S.today); if (!g) l.note = ''; }
    else if (g && L.auto(l)) { err('לקלף מדורג מקלידים מחיר משלו ובוחרים מאיפה הוא.'); return; }
    else if (L.auto(l) && !l.pid) { l.usd = ''; l.src = ''; }
    else if (!g && !L.auto(l) && (l.name !== was.name || l.set !== was.set || l.num !== was.num || l.finish !== was.finish)) l.note = L.markText(L.OTHER);   // a typed price stays on another card only with a mark
    if (was && l.cond !== was.cond && (usd === '' || !typed) && !(g && l.cond === 'NM')) l = L.withCond(sharp(plus(l, { cond: was.cond })), l.cond, S.today);   // the same as in the row
    if (was) setLine(was.id, l);
    else edit(function (d) { d.lines = d.lines.concat([newLine(l)]); if (ed.un >= 0) d.unread.splice(ed.un, 1); });
    formDone('lineDlg'); draw(true); toQ();
  }

  // ---------- many cards at once: a file, a pasted list ----------
  function addLines(r) {
    if (r.bad) return r.bad;
    if (!r.lines.length && !(r.unread || []).length) return 'לא נמצאו קלפים ברשימה.';
    snap('הוספת רשימה');
    edit(function (d) { d.lines = d.lines.concat(r.lines.map(newLine)); d.unread = (d.unread || []).concat(r.unread || []); d.read = r.lines.length; });
    S.ui.fileErr = ''; S.ui.fileNote = r.unread && r.unread.length ? '' : r.lines.length === 1 ? 'נקראה שורה אחת.' : 'נקראו ' + r.lines.length.toLocaleString('en-US') + ' שורות.';
    fill(); return '';
  }
  function readFile(f) {
    if (!f) return;
    var bad = function (t) { S.ui.fileErr = t; S.ui.fileNote = ''; draw(true); }, at = S.id;
    var r = new FileReader();
    r.onerror = function () { bad(L.STRANGE); };
    r.onload = function () { if (S.id !== at) return; var d = L.decode(new Uint8Array(r.result)), e = d.bad || addLines(L.readList(d.text)); if (e) bad(e); else draw(true); };
    r.readAsArrayBuffer(f);
  }
  function pasteOpen() { $('pText').value = ''; $('pErr').textContent = ''; formOpen('pasteDlg', 'paste'); $('pText').focus(); }
  function unOpen(i) { var u = S.draft && S.draft.unread[i]; if (u) lineOpen(plus(newLine({ name: L.clean(u.text) }), { id: '' }), i); }

  // ---------- the cards and their NM prices in this device's memory (cards-find.js): the server hands a game out once a day, a key stroke never waits ----------
  var packs = {}, packSt = {}, packAsk = {}, packOn = false, filling = false, PART = 20, ROUND = 80, DRAW = 1500, fnd = freshFind();
  function idb(mode, f) {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open(PACKS, 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('p'); };
        r.onerror = function () { res(null); };
        r.onsuccess = function () { try { var tx = r.result.transaction('p', mode), q = f(tx.objectStore('p')); tx.oncomplete = function () { res(q ? q.result : null); r.result.close(); }; tx.onerror = tx.onabort = function () { res(null); }; } catch (e) { res(null); } };
      } catch (e) { res(null); }
    });
  }
  function freshFind() { return { r: null, at: 0, pick: '', f: {}, sort: 'rel', max: 0, link: '', open: '' }; }
  /** the bulk switch and its sum stay on this device: { on, usd } */
  var bulk = (function () { var b = json(BULK); return { on: !b || b.on !== false, usd: b && b.usd > 0 ? b.usd : 1 }; })();
  function payOf(l, usd) { var t = L.terms(S), rt = rateNow(), s; if (!rt || !L.pct(t.cash) || !L.pct(t.credit)) return null; s = L.offerSums([usd ? { qty: 1, usd: String(usd) } : l], rt); return { cash: s.pay(L.pct(t.cash)), credit: s.pay(L.pct(t.credit)) }; }
  function rateNow() { var d = S.list.data, o = S.offer.data; return !S.draft && o && o.rate ? o.rate : d && d.rate && d.rate.usd || 0; }
  function packSet(g, text) { var P = Fd.read(text); if (!P || !P.n) return false; packs[g] = P; packSt[g] = 'ok'; altMemo = {}; return true; }
  /** the other printings of a line's card that have a market price (for a card that has none) */
  var altMemo = {};
  function altsOf(l) { if (!l.pid) return []; if (!altMemo[l.pid]) { var c = Fd.byId(allPacks(), l.pid); altMemo[l.pid] = c ? Fd.same(allPacks(), c, 4) : []; } return altMemo[l.pid]; }
  function hitOf(c, p) { p = p || { finish: '', usd: null, was: null }; return { id: c.id, name: c.name, set: c.set, abbr: c.abbr, num: c.num, finish: p.finish, usd: p.usd, was: p.was, odd: p.odd, low: p.low }; }
  /** before an action on the cards of the offer: what they were, so one press brings them back */
  function snap(what) { var d = S.draft; S.ui.undo = { what: what, lines: (d ? d.lines : S.lines).map(function (l) { return plus(l, {}); }), unread: d ? (d.unread || []).slice() : [] }; }
  function undo() { var u = S.ui.undo; S.ui.undo = null; if (!u || !S.edit) return; edit(function (d) { d.lines = u.lines; d.unread = u.unread; major(d); }); S.ui.last = ''; draw(true); say('✓ בוטל: ' + u.what); }
  function packIn(g) { look(); if (S.edit && S.draft) fill(); }
  /** one game: what this device keeps is searched at once; the server is asked only when that is more than a day old */
  function loadPack(g) {
    packSt[g] = 'load';
    return idb('readonly', function (s) { return s.get(g); }).then(function (text) {
      if (closed) return;
      if (text && packSet(g, text)) packIn(g);
      var have = packs[g] ? packs[g].asOf : '';
      if (have && Date.now() - Date.parse(have) < DAY) return;
      packAsk[g] = true;
      return server({ action: 'card.pack', game: g, have: have }, '', PACK_ANSWER).then(function (j) {
        if (closed || signedOut(j)) return;
        if (j && j.ok && Array.isArray(j.parts)) { var t = j.parts.join('\n'); if (packSet(g, t)) { idb('readwrite', function (s) { s.put(t, g); }); packIn(g); } }
        if (!packs[g]) packSt[g] = j && j.error === 'NO_PRICES' ? 'none' : 'bad';
      }, function () { if (!packs[g]) packSt[g] = 'bad'; });
    }).then(function () { delete packAsk[g]; settled(); }, function () { delete packAsk[g]; settled(); });
  }
  /** the oldest time of the prices that are searched, when it is more than a day ago and nothing newer is on its way; else '' */
  function staleOf() { var old = inPacks().filter(function (P) { return !packAsk[P.game] && Date.now() - Date.parse(P.asOf) > DAY; }).sort(function (a, b) { return Date.parse(a.asOf) - Date.parse(b.asOf); })[0]; return old ? whenOf(old.game) : ''; }
  function settled() { S.packsOk = GAMES.every(function (g) { return packSt[g] && packSt[g] !== 'load'; }); if (S.packsOk) { draw(); setTimeout(function () { allPacks().forEach(function (P) { Fd.near(P, 'warmup'); }); }, 300); } drawFind(); }
  function loadPacks() {
    if (packOn) return; packOn = true;
    (function next() { var left = GAMES.filter(function (g) { return !packSt[g]; }); if (!closed && left.length) loadPack(left.indexOf(fg) >= 0 ? fg : left[0]).then(next); })();   // the game that is chosen comes before the others, also when it is chosen in the middle
  }
  /** are cards that the search looks in still on their way? Until they are here, "not found" is not said and Enter opens no line by hand */
  function onWay() { return (fg ? [fg] : GAMES).some(function (g) { return !packs[g] && (!packSt[g] || packSt[g] === 'load'); }); }
  /** a page that stays open: a list older than a day is asked for again, at most twice an hour */
  var askedAt = Date.now();
  function packsAgain() {
    if (!packOn || !S.packsOk || closed || navigator.onLine === false || Date.now() - askedAt < 30 * MIN) return;
    var old = GAMES.filter(function (g) { return packs[g] && Date.now() - Date.parse(packs[g].asOf) > DAY; }); if (!old.length) return;
    askedAt = Date.now(); old.reduce(function (p, g) { return p.then(function () { return closed ? null : loadPack(g); }); }, Promise.resolve());
  }
  function allPacks() { return GAMES.map(function (g) { return packs[g]; }).filter(Boolean); }
  function inPacks() { return fg && packs[fg] ? [packs[fg]] : fg && onWay() ? [] : allPacks(); }
  function dayOf(g) { var P = packs[g]; return P && P.asOf ? L.wall(Date.parse(P.asOf)).iso : ''; }
  /** the game of an offer is the game most of its cards are of */
  function major(d) {
    var n = {}, ps = allPacks();
    d.lines.forEach(function (l) { var g = l.g || (l.pid && (Fd.byId(ps, l.pid) || {}).g); if (g) n[g] = (n[g] || 0) + (+l.qty || 1); });
    var k = Object.keys(n).sort(function (a, b) { return n[b] - n[a]; })[0]; if (k) d.game = k;
  }
  /** every line with no price is looked up in memory, for 80 thousandths of a second at a time, so that a long list does not hold the screen. One card that it can only be is filled; more than one waits for a person */
  function fill() {
    if (filling || !S.edit) return;
    var want = function (l) { return L.wants(l, S.today); };
    if (!(S.draft ? S.draft.lines : S.lines).some(want)) return;
    if (!S.draft) edit(function () {});                // a saved offer: the prices come into an edit of it
    var d = S.draft, todo = d.lines.filter(want).map(function (l) { return l.id; }), n = todo.length, ps = inPacks(), wait = GAMES.some(function (g) { return !packSt[g] || packSt[g] === 'load'; });
    if (!ps.length) { S.ui.fill = wait ? 'טוען את הקלפים והמחירים…' : 'המחירים לא נטענו. אפשר להקליד מחיר ביד.'; return; }
    filling = true; var drawn = performance.now();
    (function next() {
      var t = performance.now();
      if (S.draft !== d || !todo.length) { filling = false; if (S.draft === d) S.ui.fill = ''; draw(); return; }
      edit(function (x) {
        var i = {}; x.lines.forEach(function (l, k) { i[l.id] = k; }); x.lines = x.lines.slice();
        var found = function (l) {
          if (!want(l)) return l;
          var f = Fd.line(ps, l), one = L.only(l, f);
          if (!one && !l.finish && f.all && f.all <= f.cards.length && !f.loose && f.cards.every(function (c) { return c.id === f.cards[0].id; })) one = f.cards.filter(function (c) { return /^normal$/i.test(c.finish); })[0] || null;   // one card in two finishes and the list names none: the plain one, changed on the line by one press
          if (one && L.auto(l) && l.cond !== 'NM' && one.usd > 0) return plus(L.byNm(L.withCard(l, one, dayOf(one.g), S.today), S.today), { g: one.g });   // "לפי NM" of last week stays by NM
          return one ? plus(L.withCard(l, one, dayOf(one.g), S.today), { g: one.g }) : wait && !f.all ? l : plus(l, { pk: f.all ? 'many' : 'none' });
        };
        do { var at = i[todo.shift()]; if (at !== undefined) x.lines[at] = found(x.lines[at]); } while (todo.length && performance.now() - t < ROUND);
        if (!todo.length) major(x);
      }, true);
      if (todo.length && performance.now() - drawn > DRAW) { S.ui.fill = 'מחפש מחירים: ' + (n - todo.length) + ' מתוך ' + n; draw(); drawn = performance.now(); }
      setTimeout(next, 0);
    })();
  }

  // ---------- the search field: the one place that is typed in ----------
  /** is q still the search that was narrowed (base = its first word)? Yes while it is being typed, made longer or a letter of it is put right */
  function sameSearch(q, base) {
    return Fd.words(Fd.english(q)).some(function (w) { for (var n = Math.max(1, w.length - 1); n <= Math.min(base.length, w.length + 1); n++) if (Fd.apart(w, base.slice(0, n), 1) <= 1) return true; return w.indexOf(base) === 0; });
  }
  /** what stays from one card to the next: the set and the language of the pile, and the price range */
  function keepOf(f) { var o = {}; ['set', 'lang', 'lo', 'hi'].forEach(function (k) { if (f[k]) o[k] = f[k]; }); return o; }
  function look() {
    var q = L.clean(fq.value), ln = Fd.links(q);
    fnd.link = '';
    if (fnd.base && q && !sameSearch(q, fnd.base)) { fnd.f = keepOf(fnd.f); fnd.sort = 'rel'; fnd.max = 0; fnd.base = ''; }   // another card typed over the search that was narrowed: as a new card
    if (!q) { fnd.f = keepOf(fnd.f); fnd.sort = 'rel'; fnd.max = 0; }       // a new card: the narrowing starts again; the language that was chosen stays for the pile
    if (ln.length) {                                                                              // a link of TCGplayer in the field: the card of its number
      var got = ln.map(function (x) { return Fd.byId(allPacks(), x.id); }).filter(Boolean);
      fnd.r = { ask: Fd.ask(''), cards: got, all: got.length, total: got.length, facets: null, links: ln };
      fnd.link = got.length === ln.length ? 'קישור של TCGplayer. Enter מוסיף ' + (ln.length === 1 ? 'את הקלף.' : 'את ' + ln.length + ' הקלפים.') : !S.packsOk ? 'הקלפים עוד נטענים…' : 'הקלף שבקישור לא ברשימת המחירים שלנו. Enter מוסיף שורה עם הקישור ומקלידים מחיר.';
    }
    else if (/(^|\s)(https?:\/\/|www\.|[\w-]+(\.[\w-]+)*\.(com|net|org|io|co\.il)\/)/i.test(q)) { fnd.r = null; fnd.link = 'זה לא קישור לדף של קלף ב-TCGplayer. פותחים שם את הקלף עצמו ומעתיקים את הקישור שלו.'; }
    else if (q) { var M = Fd.find(inPacks(), q); if (M.n && (M.near || M.fz.every(Boolean)) && onWay()) M = Fd.find([], q);   // only cards that are alike, while others are on their way: the search waits, so that Enter takes no wrong card
      var hide = bulk.on && fnd.shown !== q ? bulk.usd : 0, most = (FINE ? 24 : 12) + fnd.max; fnd.r = Fd.view(M, plus(fnd.f, { bulk: hide }), fnd.sort, most); if (!fnd.r.cards.length && fnd.r.bulk) fnd.r = Fd.view(M, fnd.f, fnd.sort, most);   // only cheap cards answer: they are shown
      fnd.r.pay = function (u) { return payOf(null, u); }; fnd.r.near = M.near; fnd.r.fin = fnd.f.fin || ''; }
    else fnd.r = null;
    if (!fnd.r || fnd.at >= fnd.r.cards.length) fnd.at = 0;
    drawFind();
  }
  function html(e, h) { if (e.was !== h) { e.innerHTML = h; e.was = h; } }
  function drawFind() {
    $('qX').hidden = !fq.value; if (fast.hidden) return;
    var pl = fnd.pick && lineOf(fnd.pick), r = fnd.r, set = fnd.f.set ? Fd.setOf(allPacks(), fnd.f.set) : null, hits = r && !r.links && !r.ask.only, act = document.activeElement, back = act && $('morePanel').contains(act) && act.dataset.fk ? [act.dataset.fk, act.dataset.fv] : null, tool = act && $('tools').contains(act) ? act.id || act.dataset.panel : '';
    html($('tools'), L.toolsHtml({ game: fg, st: packSt, f: fnd.f, sort: fnd.sort, open: fnd.open, set: set }));
    if (tool) { var tb = $(tool) || $('tools').querySelector('[data-panel="' + tool + '"]'); if (tb && tb !== document.activeElement) tb.focus({ preventScroll: true }); }
    html($('active'), L.activeHtml(fnd.f, set));
    var st = L.staleNote(staleOf(), S.today); html($('stale'), st); $('stale').hidden = !st;
    $('setPanel').hidden = fnd.open !== 'set'; $('morePanel').hidden = fnd.open !== 'more'; fast.classList.toggle('paneled', !!fnd.open);
    if (fnd.open === 'set') html($('setList'), hits && r.facets ? L.setsHtml(r.facets.set, fnd.f.set, $('setQ').value) : L.setsHtml(setsAll(), fnd.f.set, $('setQ').value));
    if (fnd.open === 'more') { html($('moreList'), L.moreHtml(hits ? r.facets : null, fnd.f)); if (back) Array.prototype.some.call($('moreList').querySelectorAll('[data-fk]'), function (b) { if (b.dataset.fk === back[0] && b.dataset.fv === back[1]) { b.focus(); return true; } return false; }); }
    if (document.activeElement !== $('bulkOn')) $('bulkOn').checked = bulk.on; if (document.activeElement !== $('bulkUsd')) $('bulkUsd').value = bulk.usd;
    html(tiles, r && (r.links ? r.cards.length : r.ask.words.length && !r.ask.only) ? L.tilesHtml(r, fnd.at, Fd.first, onWay()) + (r.all > r.cards.length ? '<li class="tile none"><button type="button" class="tb" data-morecards="1"><span class="tn">עוד קלפים</span><small>' + (r.all - r.cards.length).toLocaleString('en-US') + ' נוספים</small></button></li>' : '') : '');
    inOffer();
    html($('qNote'), L.findNote({ r: r, link: fnd.link, q: L.clean(fq.value), st: packSt, day: whenOf(fg && packs[fg] ? fg : GAMES.filter(function (g) { return packs[g]; })[0]), today: S.today, rate: S.list.data && S.list.data.rate, pick: pl ? pl.name : '' }));
  }
  function clearQ() { fq.value = ''; fnd.pick = ''; kept = ''; fnd.at = 0; look(); fq.focus({ preventScroll: true }); }
  function whenOf(g) { var P = packs[g]; if (!P || !P.asOf) return ''; var w = L.wall(Date.parse(P.asOf)); return w.iso + ' ' + w.hm; }
  /** every set of the games that are searched, for the panel while nothing is typed */
  function setsAll() { var a = []; inPacks().forEach(function (P) { P.sets.forEach(function (x, i) { a.push(Fd.setOf([P], P.game + ':' + i)); }); }); return a.sort(function (x, y) { return x.day < y.day ? 1 : x.day > y.day ? -1 : 0; }).slice(0, $('setQ').value ? a.length : 120).map(function (x) { x.n = ''; return x; }); }
  function panel(k) { fnd.open = fnd.open === k ? '' : k; if (k === 'set') $('setQ').value = ''; drawFind(); if (fnd.open === 'set' && FINE) $('setQ').focus(); }
  function narrow(f) { f(fnd.f); fnd.base = Fd.words(Fd.english(L.clean(fq.value)))[0] || ''; fnd.at = 0; fnd.max = 0; look(); }
  function toQ() { if (FINE || document.activeElement === fq) fq.focus({ preventScroll: true }); }
  function toPrice(x) { var i = host.querySelector('[data-price="' + x + '"]'); if (i) { i.focus(); i.select(); } }
  /** a card of the search goes into the offer, or becomes the card of the line that asked which one it is. The very same card again raises the quantity of its line */
  var tookAt = -1e3, took = '', kept = '', keptId = '';      // kept: what stood in the search when a card of it went in, until it is changed (APP-110); keptId: that card
  function take(i, k) {
    var r = fnd.r, c = r && r.cards[i]; if (!c || !S.edit) return;
    if (!r.links && took === c.id + ':' + k && performance.now() - tookAt < 500) return;     // the results stay under the finger now: a double press is one card
    var stay = !(fnd.pick && lineOf(fnd.pick));                                             // a line that asked which card it is wrote the search by itself: that one goes when it is answered
    if (r.links) { addLinks(r.links); return; }
    var h = hitOf(c, c.prices[k]), day = dayOf(c.g), a = r.ask, x = '';
    if (fnd.pick && lineOf(fnd.pick)) { x = fnd.pick; snap('בחירת קלף לשורה'); edit(function (d) { d.lines = d.lines.map(function (l) { return l.id === x ? plus(L.withCard(plus(l, { finish: '' }), h, day, S.today), { g: c.g, id: x }) : l; }); major(d); }); }
    else {
      snap('הוספת ' + c.name);
      edit(function (d) {
        var l = plus(L.withCard(newLine({ qty: a.qty || 1, name: h.name, cond: a.cond || 'NM' }), h, day, S.today), { g: c.g });
        var olds = d.lines.filter(function (o) { return String(o.pid) === String(l.pid) && o.finish === l.finish && o.cond === l.cond && o.usd === l.usd && o.src === l.src && !o.note; }), old = olds.length === 1 ? olds[0] : null;      // the same line twice = a stack that was taken apart (APP-111): one more is a line of its own too
        if (old) { x = old.id; d.lines = d.lines.map(function (o) { return o.id === x ? plus(o, { qty: (+o.qty || 1) + (+l.qty || 1) }) : o; }); }
        else { x = l.id; d.lines = d.lines.concat([l]); }
        major(d);
      });
    }
    tookAt = performance.now(); took = c.id + ':' + k; fnd.pick = ''; S.ui.last = x;
    if (stay) { fnd.at = i; kept = fq.value; keptId = c.id; $('qAdded').textContent = ''; setTimeout(function () { $('qAdded').textContent = 'נוסף להצעה: ' + c.name; }, 50); } else { fq.value = ''; fnd.open = ''; }         // the words, the results and the narrowing stay, for another version of the same card (APP-110)
    look(); draw(true);
    var l2 = lineOf(x); if (l2 && !L.hasPrice(l2) && l2.cond !== 'NM') toPrice(x); else { toQ(); if (stay && document.activeElement === fq) fq.select(); }   // marked: typing the next card replaces it at once
  }
  /** is the marked card the one that has just gone in, with nothing changed since? Not when a line asks which card it is, when the card was taken off, or when another card is marked */
  function justIn() { var c = fnd.r && fnd.r.cards[fnd.at]; return !!(kept && kept === fq.value && !fnd.pick && c && c.id === keptId && (S.draft ? S.draft.lines : S.lines || []).some(function (l) { return String(l.pid) === String(c.id); })); }
  function toWords() { fq.focus(); if (kept && kept === fq.value) fq.select(); }          // back to the search after an add: typing the next card replaces the words
  /** on each card of the results: how many of it are in the offer now */
  function inOffer() {
    var r = fnd.r, have = {}; (S.draft ? S.draft.lines : S.lines || []).forEach(function (l) { if (l.pid) have[l.pid] = (have[l.pid] || 0) + (+l.qty || 1); });
    Array.prototype.forEach.call(tiles.querySelectorAll('.tb[data-hit]'), function (b) { var c = r && r.cards[+b.dataset.hit], q = c && have[c.id]; if (q) b.setAttribute('data-in', 'בהצעה: ' + q); else b.removeAttribute('data-in'); });
  }
  /** links of TCGplayer that were pasted: each card by its number, from what this device already holds. A number that is not there becomes a line that keeps
   *  the link (its number), and a person types the price. → false when nothing was added */
  function addLinks(ln) {
    if (!S.edit || !ln.length) return false;
    var ps = allPacks(), miss = 0, last = '';
    if (!S.packsOk && ln.some(function (x) { return !Fd.byId(ps, x.id); })) { say('הקלפים עוד נטענים. עוד רגע ומנסים שוב.'); return false; }
    snap(ln.length === 1 ? 'הוספה מקישור' : 'הוספת ' + ln.length + ' קישורים');
    edit(function (d) {
      ln.forEach(function (x) {
        var c = Fd.byId(ps, x.id), cd = L.cond(x.cond) || 'NM', l;
        if (c) l = plus(L.withCard(newLine({ qty: 1, name: c.name, cond: cd }), hitOf(c, c.prices[Fd.first(c, x.finish.toLowerCase())]), dayOf(c.g), S.today), { g: c.g });
        else { miss++; l = plus(newLine({ qty: 1, name: x.words || 'TCGplayer ' + x.id, cond: cd, pid: x.id }), { pk: 'none' }); }
        d.lines = d.lines.concat([l]); last = l.id;
      });
      major(d);
    });
    tookAt = performance.now(); fq.value = ''; S.ui.last = last; look(); draw(true);
    say(miss ? (ln.length === 1 ? 'הקלף שבקישור לא ברשימת המחירים שלנו. הקישור נשמר בשורה ומקלידים מחיר.' : miss + ' מתוך ' + ln.length + ' לא ברשימת המחירים שלנו. הקישור נשמר בשורה ומקלידים מחיר.') : ln.length === 1 ? '✓ הקלף נוסף מהקישור' : '✓ נוספו ' + ln.length + ' קלפים מהקישורים');
    if (miss && ln.length === 1) toPrice(last); else toQ();
    return true;
  }
  /** a line with what the list of today says of its price: is it odd, and the cheapest offer */
  function sharp(l) { var c = l && l.pid ? Fd.byId(allPacks(), l.pid) : null, p = c && c.prices.filter(function (x) { return L.finish(x.finish) === l.finish; })[0]; return p ? plus(l, { odd: p.odd, low: p.low || 0 }) : l; }
  function lastLine() { var ls = S.draft ? S.draft.lines : S.lines; return lineOf(S.ui.last) || ls[ls.length - 1]; }
  function pickOpen(l) { if (!l) return; fnd.pick = l.id; fq.value = [l.name, l.set, l.num].filter(Boolean).join(' '); fnd.at = 0; look(); fq.focus(); window.scrollTo(0, 0); }

  // ---------- the owner's settings: from the server to the fields and back; on the phone only while they are typed ----------
  var setF = document.querySelectorAll('[data-set]');
  function clearSettings() { Array.prototype.forEach.call(setF, function (i) { i.value = ''; }); }
  function setOpen() {
    var s = S.list.data && S.list.data.settings; if (!s) { say('ההגדרות לא נקראו. לרענן ולנסות שוב.'); return; }
    Array.prototype.forEach.call(setF, function (i) { var v = s[i.dataset.set]; i.value = L.shown(v) ? String(v) : ''; });
    $('sErr').textContent = ''; formOpen('setDlg', 'set');
  }
  function setSave(e) {
    e.preventDefault(); if (busy.set || !$('setDlg').open || !S.list.data) return;
    var s = S.list.data.settings || {}, todo = [], v = {}, bad = '';
    Array.prototype.forEach.call(setF, function (i) {
      var k = i.dataset.set, x = i.value.trim();
      if (k !== 'limit') { x = L.pct(x); if (x === null) bad = 'אחוז הוא מספר מ-1 עד 100.'; }
      else { x = x.replace(/[,₪\s]/g, ''); if (x !== '') { if (/^\d{1,7}(\.\d{1,2})?$/.test(x) && +x <= 1000000) x = +x; else bad = 'הסכום לאישור מנהל הוא מספר, למשל 500.'; } }
      v[k] = x; if (x !== (L.shown(s[k]) ? s[k] : '')) todo.push(k);
    });
    if (!bad && ((v.cashFrom !== '' && v.cashTo !== '' && v.cashFrom > v.cashTo) || (v.creditFrom !== '' && v.creditTo !== '' && v.creditFrom > v.creditTo))) bad = 'בשדה הראשון כותבים את האחוז הקטן.';
    if (bad) { $('sErr').textContent = bad; return; }
    if (!todo.length) { formDone('setDlg'); return; }
    busy.set = true; $('sGo').disabled = true; $('sErr').textContent = '';
    var t = 0, end = function (err) { busy.set = false; $('sGo').disabled = false; if (err) $('sErr').textContent = err; draw(true); };
    var next = function () {
      var k = todo[0]; if (!k) { end(''); formDone('setDlg'); say('✓ ההגדרות נשמרו'); if (S.id) loadOffer(); return; }
      var key = 'set|' + k + '|' + v[k];
      server({ action: 'card.set', tap: tapOf(key), what: k, value: v[k] }).then(function (j) {
        if (closed) return;
        if (j && j.ok) { delete taps[key]; setList(j); todo.shift(); t = 0; next(); return; }
        if (signedOut(j)) { busy.set = false; return; }
        if (L.passing(j)) { wait(); return; }
        delete taps[key]; end((L.errHe(j) || 'ההגדרה לא נשמרה.') + ' מה שנשמר לפניה נשאר.');
      }, wait);
    };
    var wait = function () { if (t >= WAIT.length) { end(down_() + '. ללחוץ שוב על שמירה, שום דבר לא יירשם פעמיים.'); return; } $('sErr').textContent = down_() + '. ננסה שוב לבד.'; setTimeout(next, WAIT[t++]); };
    next();
  }
  $('setDlg').addEventListener('close', clearSettings);

  // ---------- a question before something typed goes away ----------
  var yes = null;
  function sure(h, text, go, f) { $('aH').textContent = h; $('aText').textContent = text; $('aGo').textContent = go; yes = f; $('askDlg').showModal(); }
  $('askForm').addEventListener('submit', function (e) { e.preventDefault(); if (!$('askDlg').open) return; $('askDlg').close(); var f = yes; yes = null; if (f) f(); });

  // ---------- taps ----------
  document.addEventListener('pointerdown', function () { down = true; }, true);
  document.addEventListener('click', function () { down = false; }, true);          // the click comes before the timer of the finger that went up
  ['pointerup', 'pointercancel'].forEach(function (x) { document.addEventListener(x, function () { setTimeout(function () { down = false; if (later) draw(); }, 60); }, true); });
  host.addEventListener('toggle', function (e) {
    var r = e.target.dataset && e.target.dataset.row;
    if (r === 'hist') S.ui.hist = e.target.open;
    if (r === 'more') S.ui.more = e.target.open;
    if (r === 'forms') S.ui.forms = e.target.open;
    if (r === 'nums' && S.nums.open !== e.target.open) { S.nums.open = e.target.open; if (S.nums.open) loadNums(S.nums.month || S.today.slice(0, 7)); }
  }, true);
  host.addEventListener('keydown', function (e) {                                     // Enter in a price goes to the next one
    if (e.key !== 'Enter' || !e.target.dataset.price) return;
    e.preventDefault(); if (!fast.hidden) { toWords(); return; }                    // on the fast screen: back to the search, for the next card
    var all = Array.prototype.slice.call(host.querySelectorAll('[data-price]')), next = all[all.indexOf(e.target) + 1];
    if (next) { next.focus(); next.select(); } else e.target.blur();
  });
  // a finger on a price or a percent takes the whole number, so what is typed comes instead of it and not after it. A second tap puts the cursor inside
  var cold = false;
  host.addEventListener('pointerdown', function (e) { cold = e.target !== document.activeElement; }, true);
  host.addEventListener('click', function (e) { var s = e.target.closest('summary'), r = s && s.parentNode.dataset.row; if (r === 'more' || r === 'hist' || r === 'forms') S.ui[r] = !s.parentNode.open; });   // known before the screen is drawn again, or the part closes under the finger
  host.addEventListener('click', function (e) { var d = e.target.dataset || {}; if (cold && (d.price || d.pct)) e.target.select(); });
  host.addEventListener('input', function (e) {
    var t = e.target;
    if (t.id === 'okNote') { S.ui.note = t.value; var o = forms(); o[formKey('note')] = { at: Date.now(), dlg: 'note', v: { note: t.value } }; formsPut(o); return; }
    else if (t.dataset.pct) edit(function (d) { d[t.dataset.pct] = t.value; }, true);
    else if (t.dataset.price) edit(function (d) { var l = lineOf(t.dataset.price); if (!l) return; var u = L.usdOf(t.value), raw = t.value.trim(); l.usd = u === null || /^[\d.]*$/.test(raw) ? raw : u; l.src = l.usd === '' ? '' : (d.src || L.SOURCES[0]) + ' ' + L.dmy(S.today, S.today); if (l.note !== L.unmark(l).note) { l.note = ''; later = true; } }, true);   // typed again, also the same number: checked
    else return;
    drawBar(); if (S.draft && $('live')) $('live').innerHTML = L.liveHtml(S);
  });
  host.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.f === 'src') { edit(function (d) { d.src = t.value; }); draw(true); }
    else if (t.dataset.cond) { var cl = sharp(lineOf(t.dataset.cond)), cv = t.value; if (cl) setLine(cl.id, L.withCond(cl, cv, S.today)); draw(true); }
    else if (t.dataset.f === 'game') { edit(function (d) { d.game = t.value; }); draw(true); }
    else if (t.dataset.pct || t.dataset.f || t.dataset.price) { if (t.dataset.price && S.draft && fewer(S.draft)) { S.ui.back = true; draftsPut(); } setTimeout(draw, 0); }
  });
  host.addEventListener('focusout', function () { if (later) setTimeout(function () { if (later) draw(); }, 0); });
  host.addEventListener('click', function (e) {
    var b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    if (performance.now() - tookAt < 400) return;                                             // the second press of a double press on a card must not land on a line that moved under the finger
    var a = b.dataset.act, x = b.dataset.id, i = +b.dataset.i, o = S.offer.data;
    if (a === 'reload') { if (!loadAll()) flush(); }
    else if (a === 'new') {
      var d = { id: id('d-'), who: me(), k: '', v: 0, game: (S.list.data.offers[0] || {}).game || 'mtg', lines: [], how: 'cash', cash: '', credit: '', part: '', fin: '', unread: [], read: 0, src: '', dirty: true, out: null, err: '' };
      all.push(d); draftsPut(); location.hash = '#' + d.id;
    }
    else if (a === 'all') { S.all = true; b.disabled = true; loadList(); }
    else if (a === 'month') loadNums(x);
    else if (a === 'settings') setOpen();
    else if (a === 'file') { $('file').value = ''; $('file').click(); }
    else if (a === 'paste') pasteOpen();
    else if (a === 'pick') { pickOpen(lineOf(x)); return; }
    else if (a === 'more' || a === 'less') { var ql = lineOf(x); if (ql) snap('שינוי כמות'); if (ql) setLine(x, plus(ql, { qty: Math.max(1, (+ql.qty || 1) + (a === 'more' ? 1 : -1)) })); draw(true); }
    else if (a === 'split') {                                                                // a stack is taken apart: a line for each copy, so each has its own condition and price. A very big one gives one copy at a time
      var pl = lineOf(x), many = pl ? +pl.qty || 1 : 1; if (many < 2) return;
      snap('פירוק ' + pl.name); tookAt = performance.now();
      edit(function (d) {
        var at = d.lines.map(function (l) { return l.id; }).indexOf(x), out = [], one = function () { return plus(pl, { id: newLine({}).id, qty: 1 }); }; if (at < 0) return;
        if (many > L.APART) out = [plus(pl, { qty: many - 1 }), one()]; else { out = [plus(pl, { qty: 1 })]; while (out.length < many) out.push(one()); }
        d.lines = d.lines.slice(0, at).concat(out, d.lines.slice(at + 1));
      });
      draw(true); var sb = host.querySelector('[data-line="' + x + '"] .cd'); if (sb && !(document.activeElement && document.activeElement !== document.body)) sb.focus({ preventScroll: true });
    }
    else if (a === 'cond') { var cl = sharp(lineOf(x)); if (cl) snap('שינוי מצב'); if (cl) setLine(x, L.withCond(cl, b.dataset.i, S.today)); draw(true); cl = lineOf(x); if (cl && !L.hasPrice(cl)) { toPrice(x); return; } }
    else if (a === 'fin') {
      var fl = lineOf(x), fc = fl && fl.pid ? Fd.byId(allPacks(), fl.pid) : null, fp = fc && fc.prices.filter(function (p) { return p.finish === b.dataset.i; })[0];
      if (fp) snap('שינוי הדפסה');
      if (fp) setLine(x, plus(L.withCard(plus(fl, { finish: '' }), { id: fc.id, name: fc.name, set: fc.set, abbr: fc.abbr, num: fc.num, finish: fp.finish, usd: fp.usd, was: fp.was, odd: fp.odd, low: fp.low }, dayOf(fc.g), S.today), { g: fc.g }));
      draw(true);
    }
    else if (a === 'swap') {
      var sl = lineOf(x), sc = sl && Fd.byId(allPacks(), b.dataset.i), sp = sc && sc.prices.filter(function (p) { return p.usd > 0; })[0];
      if (sp) { snap('החלפה ל-' + (sc.abbr || sc.set) + ' ' + sc.num); setLine(x, plus(L.withCard(plus(sl, { finish: '' }), hitOf(sc, sp), dayOf(sc.g), S.today), { g: sc.g })); S.ui.last = x; }
      draw(true);
    }
    else if (a === 'drop') { var dl = lineOf(x); if (dl) snap('הסרת ' + dl.name); edit(function (d) { var at = d.lines.map(function (l) { return l.id; }).indexOf(x); if (at < 0) return; d.lines = d.lines.filter(function (l) { return l.id !== x; }); major(d); }); draw(true); }
    else if (a === 'undo') undo();
    else if (a === 'fill') fill();
    else if (a === 'allNm') { snap('NM לכל השורות'); edit(function (d) { d.lines = d.lines.map(function (l) { return l.cond || L.graded(l) ? l : L.withCond(l, 'NM', S.today); }); }); draw(true); }
    else if (a === 'useNm') { var ul = lineOf(x); if (ul) snap('מחיר לפי NM'); if (ul) setLine(x, L.byNm(ul, S.today)); draw(true); }
    else if (a === 'okPrice') { var kl = lineOf(x); if (kl) setLine(x, L.unmark(kl)); draw(true); }
    else if (a === 'pct') { edit(function (d) { d[x] = String(b.dataset.i); }); draw(true); }
    else if (a === 'hand') lineOpen(null);
    else if (a === 'line') lineOpen(lineOf(x));
    else if (a === 'todo') { S.ui.todo = !S.ui.todo; draw(true); }
    else if (a === 'unAdd') unOpen(i);
    else if (a === 'unSkip') { edit(function (d) { d.unread.splice(i, 1); }); draw(true); }
    else if (a === 'unAll') { edit(function (d) { d.unread = []; }); draw(true); }
    else if (a === 'keepMine') { edit(function (d) { d.v = o.v; }); draw(true); }
    else if (a === 'dropDraft') { var dd = S.draft; if (dd) sure(dd.k ? 'לוותר על השינויים?' : 'לוותר על ההצעה?', dd.k ? 'מה שהוקלד ולא נשמר יימחק מהטלפון. ההצעה השמורה נשארת כמו שהיא.' : 'ההצעה הזו עוד לא נשמרה. היא תימחק מהטלפון.', 'לוותר', function () { S.ui.fileErr = S.ui.fileNote = ''; dropDraft(dd); if (dd.k) { loadOffer(); draw(true); } else location.hash = '#'; }); }
    else if (a === 'no') act('card.approve', { yes: false, note: L.clean(S.ui.note) }, '✓ נרשם שההצעה לא אושרה');
    else if (a === 'keep') save();
    else if (a === 'cancel') cancelOpen();
    else if (a === 'copy') {
      var cd = { id: id('d-'), who: me(), k: '', v: 0, game: o.game, lines: S.lines.map(function (l) { return plus(l, {}); }), how: 'cash', cash: '', credit: '', part: '', fin: '', unread: [], read: 0, src: '', dirty: true, out: null, err: '' };
      all.push(cd); draftsPut(); location.hash = '#' + cd.id;
    }
    else if (a === 'form') { S.form.watch = true; S.form.till = Date.now() + FORM_FOR; formAsk(); }
    else if (a === 'formPick') formAsk(x);
    else if (a === 'formOff') sure('זה לא הטופס הנכון?', 'הטופס משתחרר והעסקה חוזרת לחכות לטופס של המוכר.', 'לשחרר את הטופס', function () { act('card.form_off', {}, '✓ הטופס שוחרר'); });
    else if (a === 'noForm') noFormOpen();
    else if (a === 'noFormOk') act('card.noform_ok', {}, '✓ אושר');
    else if (a === 'noFormOff') sure('להסיר את הסימון?', 'העסקה תחזור לחכות לטופס של המוכר. מה שסומן נשאר כתוב ב"מה קרה בהצעה".', 'להסיר', function () { act('card.noform_off', {}, '✓ הסימון הוסר'); });
    else if (a === 'reopen') act('card.state', { to: 'נפתחה מחדש' }, '✓ ההצעה פתוחה שוב');
    if (!fast.hidden && !document.querySelector('dialog[open]') && !/^(INPUT|SELECT|TEXTAREA)$/.test((document.activeElement || {}).tagName || '')) toQ();
  });
  $('yGo').addEventListener('click', payGo); $('yWho').addEventListener('change', function () { $('yErr').textContent = ''; });
  $('nofForm').addEventListener('submit', noFormGo); $('nofForm').addEventListener('input', function () { $('nErr').textContent = ''; });
  $('whyForm').addEventListener('submit', cancelGo); $('whyForm').addEventListener('input', function () { $('wErr').textContent = ''; });
  $('lineForm').addEventListener('submit', lineSave);
  $('lDrop').addEventListener('click', function () { var x = ed.id; formDone('lineDlg'); edit(function (d) { d.lines = d.lines.filter(function (l) { return l.id !== x; }); }); draw(true); });
  ['lName', 'lSet', 'lNum'].forEach(function (f) { $(f).addEventListener('input', find); });
  $('pasteForm').addEventListener('submit', function (e) { e.preventDefault(); if (!$('pasteDlg').open) return; var bad = addLines(L.readList($('pText').value)); if (bad) { $('pErr').textContent = bad; return; } formDone('pasteDlg'); draw(true); });
  ['lineDlg', 'pasteDlg', 'setDlg'].forEach(function (x) { ['input', 'change'].forEach(function (e) { $(x).addEventListener(e, function () { formKeep(x); }); }); });
  // the search field and the cards under it
  function mark() { Array.prototype.forEach.call(tiles.children, function (li, i) { li.classList.toggle('on', i === fnd.at); if (i === fnd.at && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' }); }); }
  function handOpen(q) { if (!S.edit) return; fq.value = ''; look(); lineOpen(plus(newLine({ name: q }), { id: '' })); }
  fq.addEventListener('input', function () { kept = ''; fnd.at = 0; look(); });
  $('qX').addEventListener('mousedown', function (e) { e.preventDefault(); });
  $('qX').addEventListener('click', clearQ);
  fq.addEventListener('keydown', function (e) {
    var r = fnd.r, n = r ? r.cards.length : 0;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) { e.preventDefault(); fnd.at = (fnd.at + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; kept = ''; mark(); }
    else if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z' || e.key === 'ז') && (!fq.value || fq.value === kept) && S.ui.undo) { e.preventDefault(); undo(); }
    else if (e.key === 'Escape' && fnd.open) { e.preventDefault(); panel(fnd.open); }
    else if (e.key === 'Escape' && (fq.value || fnd.pick)) { e.preventDefault(); clearQ(); }
    else if (e.key === 'Enter') {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) { var gd = $('goDeal'); if (gd && !gd.disabled) dealOpen(gd.dataset.go); return; }
      var q = L.clean(fq.value); if (!q || !S.edit || !r) return;
      if (r.links) { addLinks(r.links); return; }
      if (r.ask.only === 'qty') { var ll = lastLine(); if (ll) { snap('שינוי כמות'); setLine(ll.id, plus(ll, { qty: r.ask.qty })); S.ui.last = ll.id; } fq.value = ''; look(); draw(true); }   // x4 alone: the quantity of the last card
      else if (n && justIn()) say('הקלף כבר בהצעה. לעוד אחד לוחצים עליו. לגרסה אחרת חיצים ו-Enter.');      // Enter again, with nothing changed since: never a second card by mistake
      else if (n) take(fnd.at, Fd.first(r.cards[fnd.at], r.ask.fin));
      else if (allPacks().length && !onWay()) handOpen(q);
    }
  });
  fq.addEventListener('paste', function (e) {                                         // a whole list is pasted into the same field
    var t = ((e.clipboardData || window.clipboardData).getData('text') || '').trim();
    var ln = Fd.links(t);
    if (ln.length && S.edit) { e.preventDefault(); if (!addLinks(ln)) { fq.value = t.replace(/\s+/g, ' '); look(); } return; }      // one link or many: the cards by their numbers
    if (!/\n/.test(t) || !S.edit) return;
    e.preventDefault(); fq.value = ''; look(); var bad = addLines(L.readList(t)); if (bad) say(bad); draw(true);
  });
  tiles.addEventListener('mousedown', function (e) { e.preventDefault(); });           // the field keeps the focus, and a phone keeps its keyboard up
  tiles.addEventListener('click', function (e) {
    var b = e.target.closest('[data-hit],[data-hand],[data-clear],[data-morecards]'); if (!b) return;
    if (b.dataset.hand) handOpen(L.clean(fq.value));
    else if (b.dataset.clear) { fnd.f = {}; $('lo').value = $('hi').value = ''; fnd.shown = L.clean(fq.value); fnd.at = 0; look(); toQ(); }
    else if (b.dataset.morecards) { fnd.max += 24; look(); toQ(); }
    else take(+b.dataset.hit, +b.dataset.fin);
  });
  // the narrowing: the row of tools, the two panels, the chips of what is chosen, the bulk switch
  function bulkPut() { put(BULK, JSON.stringify(bulk)); }
  $('tools').addEventListener('click', function (e) { var b = e.target.closest('[data-panel]'); if (b) panel(b.dataset.panel); });
  $('tools').addEventListener('change', function (e) {
    if (e.target.id === 'gameSel') { fg = e.target.value; put(FG, fg || null); narrow(function (f) { if (fg && f.set && f.set.split(':')[0] !== fg) delete f.set; }); }
    if (e.target.id === 'sortSel') { fnd.sort = e.target.value; narrow(function () {}); }
    toQ();
  });
  $('setQ').addEventListener('input', drawFind);
  $('setQ').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = $('setList').querySelectorAll('[data-set]')[1]; if (b) b.click(); } });
  $('setList').addEventListener('click', function (e) { var b = e.target.closest('[data-set]'); if (!b) return; fnd.open = ''; narrow(function (f) { f.set = b.dataset.set; }); toQ(); });
  $('morePanel').addEventListener('click', function (e) {
    var b = e.target.closest('[data-fk]'); if (!b) return; var k = b.dataset.fk, v = b.dataset.fv;
    narrow(function (f) { if (k === 'price') f.price = !f.price; else f[k] = f[k] === v ? '' : v; });
  });
  ['lo', 'hi'].forEach(function (k) { $(k).addEventListener('input', function () { var v = +L.usdOf(this.value) || 0; narrow(function (f) { f[k] = v; }); }); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-shut]'), function (b) { b.addEventListener('click', function () { fnd.open = ''; drawFind(); toQ(); }); });
  $('active').addEventListener('click', function (e) { var b = e.target.closest('[data-off]'); if (!b) return; var k = b.dataset.off; narrow(function (f) { (k === 'all' ? Object.keys(f) : k === 'range' ? ['lo', 'hi'] : [k]).forEach(function (x) { delete f[x]; }); if (!f.lo) $('lo').value = ''; if (!f.hi) $('hi').value = ''; }); toQ(); });
  $('qNote').addEventListener('click', function (e) { if (e.target.closest('[data-showbulk]')) { fnd.shown = L.clean(fq.value); look(); toQ(); } });
  $('bulkOn').addEventListener('change', function () { bulk.on = this.checked; bulkPut(); fnd.at = 0; look(); });
  $('bulkUsd').addEventListener('input', function () { var v = +L.usdOf(this.value); if (v > 0) { bulk.usd = v; bulk.on = true; $('bulkOn').checked = true; bulkPut(); fnd.at = 0; look(); } });
  fast.addEventListener('keydown', function (e) { if (e.key === 'Escape' && fnd.open && e.target !== fq) { e.preventDefault(); fnd.open = ''; drawFind(); toQ(); } });
  // the closing row
  $('bar').addEventListener('click', function (e) {
    var b = e.target.closest('[data-how],#goDeal'); if (!b || b.disabled || !S.edit) return;
    if (b.id === 'goDeal') { dealOpen(b.dataset.go); return; }
    S.ui.back = false; edit(function (d) { if (b.dataset.how !== 'back') d.how = b.dataset.how; d.fin = ''; fewer(d); }); drawBar();
  });
  $('bar').addEventListener('focusin', function (e) { if (e.target.tagName === 'INPUT') e.target.select(); });
  $('bar').addEventListener('focusout', function () { setTimeout(drawBar, 0); });
  $('bar').addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } });
  $('bar').addEventListener('input', function (e) {
    var k = e.target.dataset.term, v = e.target.value; if (!k || !S.edit) return;
    S.ui.back = false; edit(function (d) { d[k] = v; if (k !== 'fin') d.fin = ''; }, e.target.tagName === 'INPUT'); drawBar(); if (e.target.tagName === 'SELECT') draw();
  });
  // on a phone, while the search is typed in, the closing row is one line, so the keyboard leaves room for the cards
  fq.addEventListener('focus', function () { if (!FINE) document.body.classList.add('typing'); });
  /** the row grows back only when the press that took the finger off the field is over: it must not grow under that finger */
  function typed() { if (document.activeElement === fq) return; if (down) { setTimeout(typed, 80); return; } document.body.classList.remove('typing'); }
  fq.addEventListener('blur', function () { setTimeout(typed, 0); });
  // a picture that did not come leaves its frame, which draws the name and the number of the card (a second address was tried on 35 missing pictures: none came)
  document.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('cp')) t.classList.add('gone'); }, true);
  $('file').addEventListener('change', function () { readFile(this.files[0]); });
  $('setForm').addEventListener('submit', setSave);
  $('refresh').addEventListener('click', function () { all.forEach(function (d) { tries[d.id] = 0; }); if (!loadAll()) flush(); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) { b.addEventListener('click', function () { var x = b.closest('dialog').id; if (keys[x]) formDone(x); else $(x).close(); }); });
  window.addEventListener('hashchange', route);
  window.addEventListener('pagehide', function () { if (putTimer) draftsPut(); });

  fg = get(FG); if (GAMES.indexOf(fg) < 0) fg = '';
  var asked = /[?&]k=(K-\d{6,8})(&|$)/.exec(location.search);                         // the link of an alert: an address with no # in it
  if (asked && !location.hash) history.replaceState(null, '', location.pathname + '#' + asked[1]);
  whose = cred().tag; loadView(); draftsLoad(); route(); draw(true); loadList(); flush();
  setInterval(function () { if (!document.hidden) { packsAgain(); if (loadAll()) return; flush(); } }, REFRESH);
  window.addEventListener('online', function () { all.forEach(function (d) { tries[d.id] = 0; }); if (!loadAll()) flush(); });
  window.addEventListener('storage', function (e) { if ((e.key === SID || e.key === KEY) && !closed) moved(); });
  window.addEventListener('offline', function () { draw(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - ((S.id ? S.offer.at : S.list.at) || 0) > MIN) { if (!loadAll()) flush(); } });
})();
