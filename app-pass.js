/* FREAK: the one sign-in at the pages of the stall till and the stock count (22/12/2026).
 *
 * The staff app (FREAK צוות) and these pages live on one origin, so a page can read what the app's sign-in keeps on the phone:
 *   freak_app_session  the session id, kept as JSON
 *   freak_app_me       { name, ... }, name = the first name
 * With them it asks the sign-in service for a PASS (five minutes, signed) at the moment it sends, and the page adds it to its own request.
 *
 * Rules: a pass is kept in memory only. get() never fails: with no sign-in, no signal, a slow or a broken answer it gives '' and the page sends
 * as it did before, so nothing that waits on a phone is ever held back by it. Only the service's own word (signed_out, not_active) counts as "the
 * sign-in is over", and the page then says it in writing (the event 'freak-pass-out').
 * tag() marks what was typed under this sign-in: a sale or a count that waited is signed only by the person who made it, never by the one who
 * signed in after. It is a short fingerprint of the session id, not the id.
 * This file is public: no key, no name, no number.
 */
(function (window) {
  'use strict';
  var G = 'https://script.google.com/macros/s/';
  var LIVE = G + 'AKfycbyFl51NOb7BCmngZGamwe4Hn7xkoJjQBn9dvkBPswMOZa3yrPazmSYye3BDLEV5Xa7icA/exec';
  var TEST = G + 'AKfycbxs0ebx-l1Z-kjWriJb8itLkUvTz1cbmhiqkxdEKMUe9cOTls_RAe-veNmB0QtWINl-Dw/exec';
  var SID = /^[A-Za-z0-9_-]{40,64}$/, FUSE = 8000, REST = 60000;
  var BAD_NAME = /[\u0000-\u001f\u007f\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069<>&"']/;
  var over = '';                                    // the tag of a sign-in the service said is over

  function read(k) { try { return JSON.parse(window.localStorage.getItem(k)); } catch (e) { return null; } }
  function sid() { var s = read('freak_app_session'); return typeof s === 'string' && SID.test(s) ? s : ''; }
  function mark(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return ('0000000' + (h >>> 0).toString(16)).slice(-8);
  }
  /** The mark of the sign-in on this phone, or '' (none, or the service said it is over). */
  function tag() { var s = sid(), t = s ? mark(s) : ''; return t === over ? '' : t; }
  /** The first name of the person signed in, or ''. */
  function name() {
    var me = tag() ? read('freak_app_me') : null, v = me && typeof me === 'object' ? me.name : '';
    if (typeof v !== 'string' || BAD_NAME.test(v)) return '';
    v = v.replace(/\s+/g, ' ').trim();
    return v.length <= 24 ? v : '';
  }
  /** A name a page holds is the signed-in one: the same text, or that text and a surname. */
  function same(held) { var n = name(); return !!n && typeof held === 'string' && (held === n || held.indexOf(n + ' ') === 0); }
  /** The mark for what `held` typed. '' with no list, or when it holds several people of that first name: the page cannot tell which of them is signed in. */
  function tagFor(held, list) {
    var n = name(), who = {};
    if (!same(held) || !Array.isArray(list) || !list.length) return '';
    list.concat(held === n ? [] : [held]).forEach(function (x) { if (same(x)) who[x] = 1; });
    return Object.keys(who).length > 1 ? '' : tag();
  }
  /** The signed-in person as a list of names writes them: the exact name, the only "name surname", '' when several fit, else the first name. */
  function inList(list) {
    var n = name(), fit = (Array.isArray(list) ? list : []).filter(function (x) { return typeof x === 'string' && x.indexOf(n + ' ') === 0; });
    if (!n || (Array.isArray(list) && list.indexOf(n) >= 0)) return n;
    return fit.length === 1 ? fit[0] : fit.length ? '' : n;
  }

  function make(aud, test) {
    var held = null, asking = null, askingTag = '', failed = 0, failedTag = '';
    function once(s) {
      var ctl = new AbortController(), t = setTimeout(function () { ctl.abort(); }, FUSE);
      return fetch(test ? TEST : LIVE, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ a: 'pass', sid: s, aud: aud }), signal: ctl.signal })
        .then(function (r) { return r.json(); }).finally(function () { clearTimeout(t); });
    }
    /** Promise of a pass, or of ''. Never rejects. */
    function get() {
      var s = sid(), m = s ? mark(s) : '';
      if (!s || m === over || window.navigator.onLine === false) return Promise.resolve('');
      if (held && held.tag === m && held.exp - Date.now() > 60000) return Promise.resolve(held.pass);
      if (failedTag === m && Date.now() - failed < REST) return Promise.resolve('');
      if (asking && askingTag === m) return asking;   // the pass on its way is this person's; another one who signed in meanwhile asks for a pass of their own
      askingTag = m;
      var mine = asking = once(s).then(function (a) { return a && a.code === 'GET_NOT_POST' ? once(s) : a; }).then(function (a) {   // Google handed the POST over as a GET: once more
        if (a && a.ok === true && typeof a.pass === 'string' && a.pass) { held = { tag: m, pass: a.pass, exp: Number(a.exp) || 0 }; return a.pass; }
        if (a && (a.code === 'signed_out' || a.code === 'not_active')) {
          over = m;
          try { window.dispatchEvent(new window.CustomEvent('freak-pass-out')); } catch (e) { /* the page goes on */ }
        }
        throw new Error('no pass');
      }).catch(function () { held = null; failed = Date.now(); failedTag = m; return ''; }).then(function (p) { if (asking === mine) asking = null; return sid() === s ? p : ''; });
      return mine;
    }
    return { get: get, drop: function () { held = null; } };
  }
  window.FreakPass = { make: make, name: name, tag: tag, tagFor: tagFor, same: same, inList: inList, isOver: function () { return !!sid() && !tag(); }, APP: '/freak-app/' };
})(window);
