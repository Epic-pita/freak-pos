/* FREAK management: what the one management screen says (mg0.3, 23/12/2026).
 * Pure: the answers in, HTML text out. No network, no storage, no console; no person's name and no figure of the shop lives in this public file.
 * Every text that came from outside goes through esc(). A tap is a data-act attribute, never an inline script.
 * Works in a browser (window.FreakManage) and in node (the tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FreakManage = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var VERSION = 'mg0.3', LET = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
  var BOXES = ['month', 'coming', 'team', 'wait', 'doors', 'owner', 'fails', 'arrive', 'repeat'], AHEAD = 35;
  var SCHEDULE = 'https://epic-pita.github.io/freak-schedule/';

  // ---------- words and days ----------
  function str(v) { return v === null || v === undefined ? '' : String(v); }
  function esc(s) { return str(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function ltr(s) { return '<bdi dir="ltr">' + esc(s) + '</bdi>'; }
  function ils(n) {
    if (typeof n !== 'number' || !isFinite(n)) return '—';
    return ltr((n < 0 ? '-' : '') + '₪' + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
  }
  function count(n, one, many) { return n === 1 ? one : n + ' ' + many; }
  function utc(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function add(iso, n) { return new Date(utc(iso) + n * 86400000).toISOString().slice(0, 10); }
  function dow(iso) { return new Date(utc(iso)).getUTCDay(); }
  function gap(a, b) { return Math.round((utc(b) - utc(a)) / 86400000); }
  function dm(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7); }
  function sunday(iso) { return add(iso, -dow(iso)); }
  function first(n) { return str(n).trim().split(/\s+/)[0]; }
  function minOf(hm) { var m = /^(\d{1,2}):(\d{2})$/.exec(str(hm)); return m ? +m[1] * 60 + +m[2] : null; }
  /** a moment in Israel → { iso, hm, min } */
  function wall(ms) {
    var p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    var h = p.hour === '24' ? '00' : p.hour;
    return { iso: p.year + '-' + p.month + '-' + p.day, hm: h + ':' + p.minute, min: +h * 60 + +p.minute };
  }
  function whenAt(ms, now) { if (!ms) return ''; var a = wall(ms), n = wall(now); return a.iso === n.iso ? a.hm : dm(a.iso) + ' ' + a.hm; }
  function far(from, iso) { var g = gap(from, iso); return g === 0 ? 'היום' : g === 1 ? 'מחר' : g === 2 ? 'מחרתיים' : 'עוד ' + g + ' ימים'; }

  // ---------- the answers ----------
  /** a new server answer over the last one: a box that failed keeps its last good content, with the reason (stale). Another view (role) keeps nothing. */
  function merge(old, ans) {
    var out = {}, k;
    for (k in ans) if (Object.prototype.hasOwnProperty.call(ans, k)) out[k] = ans[k];
    if (!old || old.view !== ans.view) return out;
    BOXES.forEach(function (b) {
      var n = ans[b], o = old[b];
      if (n === undefined || !o || o.error) return;
      if (n && n.error) out[b] = keep(o, n.error);
      else if (b === 'month' && n && n.n > 0 && n.cur === null && typeof o.cur === 'number' && o.ym === n.ym) out[b] = keep(o, n.missing.join(', '));
    });
    return out;
  }
  function keep(o, why) { var c = JSON.parse(JSON.stringify(o)); c.stale = why; return c; }

  // ---------- the schedule's week, as the staff see it (weekBoard) ----------
  /** the row's own label → where its people are. Only the shop's shifts are "in the shop"; a row this file does not know keeps its own name. */
  function placeOf(label) {
    var s = str(label).trim();
    if (/^משמרת אירוע/.test(s) || /^אירועים\s*\//.test(s)) return 'event';
    if (/^משמרת (בוקר|אמצע|סגירה)/.test(s)) return 'shop';
    if (/^משמרת משרד/.test(s)) return 'office';
    if (/^הכשרה|התלמדות/.test(s)) return 'train';
    if (/^חוגים/.test(s)) return 'club';
    if (/^חופשות/.test(s)) return 'away';
    if (/^זמנים בהם/.test(s)) return 'manager';
    if (/^אירועים היום|^השקות/.test(s)) return 'info';
    return 'other';
  }
  var HOURS = /(\d{1,2}:\d{2})\s*(?:-\s*(\d{1,2}:\d{2}))?/, NAME = /^[א-תA-Za-z'׳״"\-]+( [א-תA-Za-z'׳״"\-]+){0,3}$/;
  function matchedBrackets(s) {
    var m = [], st = [], i, k, ch, want;
    for (i = 0; i < s.length; i++) {
      ch = s[i];
      if (ch === '(' || ch === '[') { st.push(i); continue; }
      if (ch !== ')' && ch !== ']') continue;
      want = ch === ')' ? '(' : '[';
      for (k = st.length - 1; k >= 0; k--) if (s[st[k]] === want) { m[st[k]] = m[i] = true; st.length = k; break; }
    }
    return m;
  }
  /** s cut at the separators that stand outside brackets, as the schedule cuts a cell (splitCellSegments_) */
  function cut(s, seps) {
    var m = matchedBrackets(s), d = 0, out = [], cur = '', i, ch;
    for (i = 0; i < s.length; i++) {
      ch = s[i];
      if (m[i]) d += ch === '(' || ch === '[' ? 1 : -1;
      if (d === 0 && seps.indexOf(ch) >= 0) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur);
    return out;
  }
  /** a cell somebody of it called off → { head, parts }: read as the schedule's splitCellPeople_ does, so that its mark finds its person. A part with nobody off stays as typed. */
  function offParts(s, off) {
    var m = matchedBrackets(s), d = 0, at = -1, i, parts = [];
    for (i = 0; i < s.length; i++) { if (m[i]) d += s[i] === '(' || s[i] === '[' ? 1 : -1; else if (d === 0 && s[i] === ':' && s[i + 1] === ' ') at = i; }
    var isOff = function (x) { return off.indexOf(x.trim()) >= 0; };
    cut(at >= 0 ? s.slice(at + 2) : s, '|').forEach(function (x) { var c = cut(x, ','); parts = parts.concat(c.some(isOff) ? c : [x]); });
    return { head: at >= 0 ? s.slice(0, at) : '', parts: parts };
  }
  /** when a shift that was called off ends: the minute, over 1440 = after midnight, or null = no hours, so open until the day ends. ONE rule with the numbers of the server and the old board:
   *  the schedule's mgrSpanOf_ and L1_bparseShift_. An event row has no hours there, so none here, as a "דרוש עובד" event is open all day. */
  function offEnd(place, label, raw) {
    var R = /^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/, t = raw.replace(/\[[^\]]*\]/g, ' ').trim(), own = null, one = '', b = /(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/.exec(str(label)), x;
    var end = function (from, to) {
      var a = minOf(from), z = minOf(to);
      if (a === null || z === null || a > 1439 || z > 1440) return null;
      if (z < a) z += 1440;
      return z === a || z - a > 960 ? null : z;
    };
    if (/^אירועים\s*\//.test(str(label).trim())) return null;
    while ((x = /^(.*?)\s*\(([^()]*)\)$/.exec(t) || /^(.*?)\s+(\d{1,2}:\d{2}(?:\s*-\s*\d{1,2}:\d{2})?)$/.exec(t))) {   // hours stand at the end, in brackets or not
      var h = x[2].trim(), r = R.exec(h);
      if (r) own = r; else if (/^\d{1,2}:\d{2}$/.test(h)) one = h;
      t = x[1].trim();
    }
    if (own) return end(own[1], own[2]);
    if (!b || place === 'club') return null;
    if (one && /^משמרת|^הכשרה|התלמדות/.test(str(label).trim())) return minOf(one) < minOf(b[2]) ? end(one, b[2]) : null;
    return end(b[1], b[2]);
  }
  /** one cell → { title, missing, people: [{ name, ok, from, to }] }. An event cell "title (10:00): name" gives the title apart. What does not look like
   *  a name stays as it was typed (ok = false): this is a view, not a second reader of the schedule's grammar. */
  function peopleOf(place, value, label, off) {
    var title = '', text = str(value).trim(), t0 = '', base = place === 'shop' || place === 'office' ? HOURS.exec(str(label)) : null;
    if (/\[דרוש עובד\]/.test(text)) return { title: text.replace(/\s*\[דרוש עובד\]/, '').trim(), missing: true, people: [] };
    var read = off ? offParts(text, off) : null, ev = function (head) {
      var h0 = /\((\d{1,2}:\d{2})[^)]*\)\s*$/.exec(head);
      t0 = h0 ? h0[1] : ''; title = head.replace(/\([^)]*\)\s*$/, '').replace(/^[^א-תA-Za-z0-9]+/, '').trim();
    };
    if (read) { if (place === 'event' && read.head) ev(read.head); else title = read.head.trim(); }
    else if (place === 'event') {
      var at = text.lastIndexOf(': ');
      if (at > 0) { ev(text.slice(0, at)); text = text.slice(at + 2); }
    }
    return { title: title, missing: false, people: (read ? read.parts : text.split('|')).map(function (x) {
      var raw = x.trim(), h = HOURS.exec(raw);
      var name = raw.replace(/\([^)]*\)/g, ' ').replace(HOURS, ' ').replace(/^[^א-תA-Za-z]+|[\s,\-]+$/g, '').replace(/\s+/g, ' '), ok = NAME.test(name);
      var p = { name: ok ? name : raw, ok: ok, from: h ? h[1] : t0 || (base ? base[1] : ''), to: h ? h[2] || '' : base ? base[2] || '' : '' };
      if (off && off.indexOf(raw) >= 0) { p.away = true; p.until = offEnd(place, label, raw); }
      return p;
    }).filter(function (p) { return p.name; }) };
  }
  /** weekBoard's answer + the day → { closed, rows: [{ place, label, value, title, missing, people }] }, or null when the day is not on the board */
  function boardDay(board, iso) {
    if (!board || !Array.isArray(board.days)) return null;
    var d = board.days.filter(function (x) { return str(x.header).indexOf('(' + dm(iso) + ')') >= 0; })[0];
    if (!d) return null;
    var rows = (d.entries || []).map(function (e) {
      var place = placeOf(e.label), p = place === 'info' || place === 'away' ? { title: '', missing: false, people: [] } :
        peopleOf(place, e.value, e.label, e.awayDay === iso && Array.isArray(e.away) && e.away.length ? e.away : null);
      return { place: place, label: str(e.label).split(' - ')[0].trim(), value: str(e.value), title: p.title, missing: p.missing || !!e.unstaffed, people: p.people };
    });
    // first names; the whole name only where two people of the day share a first one
    var by = Object.create(null);
    rows.forEach(function (r) { r.people.forEach(function (p) { if (p.ok) { var f = first(p.name); (by[f] = by[f] || Object.create(null))[p.name] = true; } }); });
    rows.forEach(function (r) { r.people.forEach(function (p) { p.first = p.ok && Object.keys(by[first(p.name)]).length === 1 ? first(p.name) : p.name; }); });
    return { closed: !!d.closed, rows: rows };
  }

  // ---------- small pieces ----------
  function late(s) { return '<span class="late">' + s + '</span>'; }
  function dim(s) { return s ? '<span class="dim">' + s + '</span>' : ''; }
  function para(s, cls) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + s + '</p>'; }
  function btn(act, text, o) {
    o = o || {};
    return '<button type="button" data-act="' + act + '"' + (o.id !== undefined && o.id !== null && o.id !== '' ? ' data-id="' + esc(o.id) + '"' : '') + (o.quiet ? ' class="quiet"' : '') + (o.off ? ' disabled' : '') + '>' + text + '</button>';
  }
  function list(items) { return items.length ? '<ul>' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : ''; }
  function asOf(at, stale, now) {
    if (stale) return para(late('לא התעדכן: ' + esc(stale)) + (at ? '. מוצג המצב של ' + ltr(whenAt(at, now)) : ''), 'asof');
    return at ? para('נכון ל-' + ltr(whenAt(at, now)), 'asof') : '';
  }
  function row(id, k, head, body, s) {
    return '<details class="row" id="r-' + id + '" data-row="' + id + '"' + (s.ui.open[id] ? ' open' : '') + '><summary><span class="k">' + k + '</span><span class="v">' + head +
      '</span></summary><div class="more"><h2 class="ph">' + k + '</h2>' + body + '</div></details>';
  }
  function staleMark(b, s) { return b && b.stale ? '<br>' + late('לא התעדכן מאז ' + ltr(whenAt(b.at, s.now))) : ''; }
  var WAIT = '<span class="wait">נטען…</span>', NOT = '<span class="dim">לא נקרא</span>';
  function schedLink() { return '<a href="' + SCHEDULE + '">להיכנס לסידור פעם אחת במכשיר הזה</a>'; }

  // ---------- 0. what failed: nothing at all when all is well ----------
  /** one automatic job that is down → what, since when, and what to do. Restarting is the systems person's; in the shop only the PC can be checked. */
  function failLine(f, now) {
    var since = f.at ? ' מאז ' + ltr(whenAt(f.at, now)) : '', tell = ' צריך להגיד למי שאחראי על המערכות.';
    if (f.id === 'PC') return '<b>המחשב בחנות</b> לא מדווח' + since + '. לבדוק שהוא דלוק ומחובר לאינטרנט.';
    if (f.id === 'BOARD') return '<b>הלוח</b> לא התעדכן' + since + ' ולכן גם הרשימה הזאת לא מעודכנת.' + tell;
    if (f.id === 'CHECK') return '<b>הבדיקה של העבודות האוטומטיות</b> לא עבדה בשעה האחרונה. היא תנסה שוב לבד, לא צריך לעשות כלום.';
    if (f.nofit) return '<b>' + esc(f.name) + '</b>: משהו לא נכנס' + since + '. מה בדיוק כתוב שם בלשונית "לוג סנכרון".' + tell;
    if (f.unread) return '<b>' + esc(f.name) + '</b>: לא ידוע אם זה עובד' + (f.at ? ', הפעם האחרונה שידועה היא ' + ltr(whenAt(f.at, now)) : '') + '. הבדיקה תנסה שוב לבד, לא צריך לעשות כלום.';
    return '<b>' + esc(f.name) + '</b>: אין ריצה תקינה' + since + (f.ran ? ' והניסיון האחרון נכשל.' : '.') +
      (!f.daily && f.at && now - f.at < 86400000 ? ' זה ינסה שוב לבד בשעה הקרובה, לא צריך לעשות כלום.' : tell);
  }
  /** goods marked as arrived with nothing typed in Caspit; an item is asked about twice (the button, then yes) and never again */
  function arriveLine(d, s) {
    return '<div class="t">' + para('<b>' + esc(d.supplier) + '</b>: המשלוח סומן שהגיע' + (d.day ? ' ב-' + ltr(dm(d.day)) : '') + ' ולא הוקלד בכספית. להקליד אותו והשורה תיעלם לבד.') + d.items.map(function (i) {
      var id = d.order + '|' + i.code, on = s.ui.king === id;
      return '<div class="item">' + para(esc(i.name) + ' ' + dim(ltr(i.code) + ', ' + count(i.n, 'יחידה אחת', 'יחידות'))) + '<div class="acts">' + (on && s.kingBusy ? dim('נשמר…') :
        on ? btn('kingYes', 'כן, הגיע לממלכה', { id: id }) + btn('kingNo', 'לא', { id: id, quiet: true }) + dim('לא נשאל על הפריט הזה שוב.') : btn('king', 'הגיע לממלכה', { id: id, quiet: true, off: s.kingBusy })) + '</div></div>';
    }).join('') + (d.more ? para('ועוד ' + count(d.more, 'פריט אחד', 'פריטים') + ' בלוח הבקרה של המלאי.', 'dim') : '') + '</div>';
  }
  /** what the schedule could not put on the board as it should: a group with no instructor, a bad hour, an unknown day or place (GOL-23). Each is said once, whatever week it came with. */
  function groupFaults(s) {
    var w = s.weeks || {}, fix = Object.create(null), unread = Object.create(null);
    Object.keys(w).sort().forEach(function (k) {
      var d = w[k].data || {};
      (d.chugWarnings || []).forEach(function (t) { if (str(t).trim()) (d.chugsUnread ? unread : fix)[str(t).trim()] = true; });
    });
    return { fix: Object.keys(fix), unread: Object.keys(unread) };
  }
  function failsHtml(s) {
    var f = s.srv && s.srv.fails, a = s.srv && s.srv.arrive, L = (f && f.list) || [], D = (a && a.list) || [], G = groupFaults(s), out = '';
    out += list(L.map(function (x) { return failLine(x, s.now); })) + D.map(function (d) { return arriveLine(d, s); }).join('') +
      (G.unread.length ? '<div class="t">' + para('<b>קבוצות בסידור</b>: גיליון החוגים לא נקרא. לא צריך לתקן בו כלום, הקריאה תנסה שוב לבד.') + list(G.unread.map(esc)) + '</div>' : '') +
      (G.fix.length ? '<div class="t">' + para('<b>קבוצות בסידור</b>: לתקן בגיליון. הסידור יתעדכן לבד בבוקר.') + list(G.fix.map(esc)) + '</div>' : '');
    if (a && (a.error || a.stale)) out += para(late(esc(a.error || a.stale)));
    if (f && f.error) out += para('רשימת הכישלונות: ' + esc(f.error), 'dim');
    return out ? '<section class="row fails" id="r-fails"><div class="more"><h2>' + (L.length || D.length || G.fix.length || G.unread.length ? late('יש מה לטפל') : 'כישלונות') + '</h2>' + out + (L.length ? asOf(f.at, f.stale, s.now) : '') + '<a class="floor-link" href="./floor.html">מה רץ ברקע</a></div></section>' : '';
  }

  // ---------- 1. the month ----------
  function monthHtml(s) {
    var m = s.srv && s.srv.month;
    if (!m) return '<section class="month"><h2>החודש</h2>' + (s.srvErr ? para(late(esc(s.srvErr) + '.')) + '<div class="acts">' + btn('again', 'לנסות שוב') + '</div>' : para(WAIT)) + '</section>';
    if (m.error) return '<section class="month"><h2>החודש</h2>' + para(late(esc(m.error))) + '</section>';
    var t = m.target && !m.target.error ? m.target : null, out = '', today = wall(m.at).iso, next = add(today, 0).slice(0, 7) !== m.ym;
    var until = !m.through ? '' : !next && gap(m.through, today) === 1 && today === s.today ? 'עד אתמול' : 'עד ' + ltr(dm(m.through));
    out += '<h2>' + esc(m.name) + ' ' + until + ', כל ההכנסות</h2>';
    if (m.cur === null) out += para(m.n === 0 && !m.late ? esc(m.name) + ' מתחיל היום. המספר הראשון יופיע מחר.' : late(esc(m.late || 'לא נקרא כרגע: ' + m.missing.join(', '))));
    else {
      var pass = Math.round(m.n / m.days * 100);
      out += para(ils(m.cur), 'big');
      if (m.partial) out += para(late('חלקי, בלי ' + esc(m.missing.join(' ובלי '))) + '. לכן אין השוואה ליעד.');
      else if (t) {
        var pc = Math.round(m.cur / t.amount * 100);
        out += '<div class="bar" role="img" aria-label="' + pc + ' אחוז מהיעד, עברו ' + pass + ' אחוז מהחודש"><i style="width:' + Math.min(100, pc) + '%"></i><u style="right:' + pass + '%"></u></div>' +
          para((m.cur >= t.amount ? 'הגענו ליעד: ' : '') + pc + '% מהיעד. עברו ' + pass + '% מהחודש');
      } else out += para(m.target && m.target.error ? late(esc(m.target.error)) : 'לא נקבע יעד ל-' + ltr(m.ym.slice(0, 4)));
      if (typeof m.prev === 'number') {
        var df = m.prev > 0 ? Math.round((m.cur / m.prev - 1) * 100) : null;
        out += para((m.prevAll ? 'כל ' + esc(m.prevName) + ' (' + m.prevN + ' ימים)' : esc(m.prevName) + (m.n === 1 ? ' ביום הראשון' : ' באותם ' + m.n + ' ימים')) + ': ' + ils(m.prev) +
          (df === null ? '' : df === 0 ? ', כמעט אותו דבר' : ', עכשיו ' + Math.abs(df) + '% ' + (df > 0 ? 'יותר' : 'פחות')), 'dim');
      }
      if (m.tillTo) out += para(late('הקופה הגיעה לגיליון רק עד ' + ltr(whenAt(m.tillTo, s.now)) + '. נספרו רק ימים שלמים.'));
      if (m.stale) out += para(late('לא התעדכן מאז ' + ltr(whenAt(m.at, s.now))));
    }
    var td = m.today || {}, day = [], d = '';
    if (typeof td.till === 'number') day.push('קופה ' + ils(td.till) + ' (' + count(td.tillN, 'מכירה אחת', 'מכירות') + (td.at ? ', עד ' + ltr(whenAt(td.at, m.at)) : '') + ')');
    if (td.site) day.push('אתר ' + ils(td.site));
    if (td.stall) day.push('אשראי בדוכן ' + ils(td.stall));
    if (today === s.today) d += para(day.length ? 'היום: ' + day.join(', ') : 'עוד אין מכירות של היום בגיליון');
    if (m.n > 0) d += '<table><thead><tr><th scope="col">מאיפה</th><th scope="col">' + esc(m.name) + '</th><th scope="col">' + esc(m.prevName) + '</th></tr></thead><tbody>' + m.channels.map(function (c) {
      return '<tr><th scope="row">' + esc(c.name) + '</th>' + (c.error ? '<td colspan="2">' + late(esc(c.error)) + '</td>' : '<td>' + ils(c.cur) + '</td><td>' + ils(c.prev) + '</td>') + '</tr>'; }).join('') + '</tbody></table>';
    d += para('הסכומים כוללים מע״מ. ימי הכיף והחוגים משולמים בקופה או באתר ולכן הם כבר בפנים. הסכום של האתר הוא לפני החזרים חלקיים.', 'dim');
    if (t) d += para('היעד לכל חודש ב-' + ltr(t.year) + ': ' + ils(t.amount));
    if (s.srv.canTarget === true) d += btn('target', t ? 'לשנות את היעד' : 'לקבוע יעד');
    d += asOf(m.at, m.stale, s.now);
    return '<section class="month">' + out + '</section><details class="month-d" data-row="month"' + (s.ui.open.month ? ' open' : '') + '><summary class="link">פירוט</summary><div class="more"><h2 class="ph">פירוט החודש</h2>' + d + '</div></details>';
  }

  // ---------- 2. what is coming, and what is on today ----------
  /** the shop's calendars (the schedule's week answers) and the two activity dashboards → one list by day. A one-shot or a camp that is in both is one line. */
  function dates(s, from, to) {
    var out = [], w = s.weeks || {}, c = (s.srv && s.srv.coming) || {};
    Object.keys(w).forEach(function (k) {
      ((w[k].data && w[k].data.days) || []).forEach(function (d) {
        if (d.iso < from || d.iso > to) return;
        if (d.closed) out.push({ day: d.iso, title: 'סגור' + (d.closedWhy ? ': ' + str(d.closedWhy) : ''), src: 'cal', closed: true });
        (d.events || []).forEach(function (e) { out.push({ day: d.iso, title: str(e.title), time: /^\d{1,2}:\d{2}/.test(str(e.time)) ? str(e.time).slice(0, 5) : '', src: 'cal' }); });
      });
    });
    // one line of the calendar stands for one event only. First every event finds the line that carries its own name, and only then the
    // events that are left take the lines that name nobody: a warning never stands beside another event's name
    var SHOT = /וואן[ -]?שוט(ים)?|one[ -]?shot/gi, own = function (i) { return str(i.title).replace(SHOT, '').trim().length > 1; };
    var L = (c.items || []).concat(c.next ? [c.next] : []).filter(function (i) { return (i.to || i.day) >= from && i.day <= to; }).map(function (i) {
      return { i: i, flag: i.noGuide ? 'אין מנחה' : i.over ? count(i.over, 'יום אחד מעל התפוסה', 'ימים מעל התפוסה') : '' };
    });
    var take = function (x, named) {
      var i = x.i, re = i.kind === 'camp' ? /כיף|קייטנ/ : /שוט|shot/i;
      var t = out.filter(function (o) { return o.src === 'cal' && !o.mine && !o.closed && o.day >= i.day && o.day <= (i.to || i.day) && re.test(o.title) && (!named || o.title.indexOf(i.title) >= 0); })[0];
      if (t) { t.mine = x.done = true; t.flag = x.flag; t.n = i.n; }
    };
    L.filter(function (x) { return own(x.i); }).sort(function (a, b) { return b.i.title.length - a.i.title.length; }).forEach(function (x) { take(x, true); });
    L.forEach(function (x) { if (!x.done) take(x, false); });
    L.forEach(function (x) { var i = x.i; if (!x.done) out.push({ day: i.day < from ? from : i.day, to: i.to, title: i.title, flag: x.flag, n: i.n, src: i.kind }); });
    return out.sort(function (a, b) { return a.day < b.day ? -1 : a.day > b.day ? 1 : (a.time || '~') < (b.time || '~') ? -1 : (a.time || '~') > (b.time || '~') ? 1 : 0; });
  }
  function eventLine(e, full) {
    return (full ? '<b>' + LET[dow(e.day)] + ' ' + ltr(dm(e.day)) + '</b> ' : '') + esc(e.title) + (e.time ? ' ' + ltr(e.time) : '') + (e.to && e.to !== e.day ? ' עד ' + ltr(dm(e.to)) : '') +
      (typeof e.n === 'number' ? ', ' + count(e.n, 'כרטיס אחד', 'כרטיסים') : '') + (e.flag ? ', ' + late(esc(e.flag)) : '');
  }
  function comingHtml(s) {
    var today = s.today, c = s.srv && s.srv.coming, all = dates(s, add(today, 1), add(today, AHEAD)), weeks = Object.keys(s.weeks || {}).filter(function (k) { return s.weeks[k].data; }).sort();
    var any = c || weeks.length, notes = '', a = all[0], b = all[1], head;
    if (!any) head = s.srvErr ? NOT : WAIT;
    else if (!a) head = 'אין תאריכים ברשימות שנקראו';
    else head = '<b>' + esc(a.title) + '</b> ' + (gap(today, a.day) < 3 ? far(today, a.day) : 'ביום ' + LET[dow(a.day)] + ' ' + ltr(dm(a.day)) + ', ' + far(today, a.day)) + (a.flag ? ', ' + late(esc(a.flag)) : '') +
      (b ? '<br>' + dim(esc(b.title) + ' ' + ltr(dm(b.day)) + (b.flag ? ', ' + late(esc(b.flag)) : '') + (all.length > 2 ? ' ועוד ' + (all.length - 2) : '')) : '');
    if (c && !c.stale && (c.error || c.missing.length)) { notes += para(late('לא נקרא: ' + esc(c.error || c.missing.join(', ')))); head += '<br>' + late('חלק מהרשימות לא נקראו'); }
    if (!s.schedKey) notes += para('כדי לראות גם את יומני החנות צריך ' + schedLink() + '.');
    else if (s.weekErr) notes += para(late('היומנים של החנות לא נקראו: ' + esc(s.weekErr)));
    else if (!weeks.length) notes += para('היומנים של החנות נטענים…', 'dim');
    weeks.forEach(function (k) { (s.weeks[k].data.warnings || []).forEach(function (w) { notes += para(late(esc(w))); }); });
    if (weeks.length) notes += para('היומנים נקראו עד ' + ltr(dm(add(weeks[weeks.length - 1], 5))) + '. אירועים של שבת לא מופיעים בהם.', 'dim');
    var body = list(all.map(function (e) { return eventLine(e, true); }));
    if (s.schedKey && weeks.length && weeks.length < 6) body += btn('weeks', s.weeksLoading ? 'נטען…' : 'להביא את כל החודש', { off: s.weeksLoading });
    return row('coming', 'מתקרב', head, body + notes + (c ? asOf(c.at, c.stale, s.now) : ''), s);
  }
  function todayHtml(s) {
    var ev = dates(s, s.today, s.today), t = s.srv && s.srv.team, body = '', d = s.board && s.board.data ? boardDay(s.board.data, s.today) : null;
    var clubs = t && !t.error && !t.stale ? t.rows.filter(function (r) { return r.place === 'club' && !r.missing; }) : [];
    var from = clubs.map(function (c) { return c.from; }).filter(Boolean).sort()[0], bits = ev.map(function (e) { return eventLine(e, false); });
    // with no calendar line, the day's own note in the week board says what is on
    if (!ev.length && d) d.rows.forEach(function (r) { if (r.place === 'info') r.value.split('\n').forEach(function (l) { var x = l.split('←')[0].trim(); if (x) bits.push(esc(x)); }); });
    if (clubs.length) bits.push(count(clubs.length, 'חוג אחד', 'חוגים') + (from ? ' מ-' + ltr(from) : ''));
    // a list that was not read is said: "no event today" is written only when every list was read
    var c = s.srv && s.srv.coming, no = [];
    if (c && (c.error || c.stale)) no.push('הוואן-שוטים וימי הכיף'); else if (c) no = no.concat(c.missing || []);
    if (t && (t.error || t.stale)) no.push('החוגים');
    var W = s.weeks || {}, w = Object.keys(W).filter(function (k) { return W[k].data && W[k].data.days.some(function (x) { return x.iso === s.today; }); })[0];
    var rest = dow(s.today) === 6, wait = s.schedKey && !w && !s.weekErr && !rest;          // the calendars of a Saturday are not in the answer
    // a copy of this week from before a failed read says nothing of now
    if (!s.schedKey || (s.weekErr && (!w || !(s.now - W[w].at <= 30 * 60000)))) no.push('היומנים'); else if (w && (W[w].data.warnings || []).some(function (x) { return /^היומן .* לא נמצא|^קריאת (היומן|רשימת היומנים) /.test(x); })) no.push('חלק מהיומנים');
    var known = (c || d) && !wait, head = bits.length ? bits.slice(0, 3).join(', ') + (bits.length > 3 ? ' ועוד ' + (bits.length - 3) : '') : no.length ? late('לא נקרא: ' + esc(no.join(', '))) : known ? 'אין היום אירוע ברשימות' : s.srvErr ? NOT : WAIT;
    if (bits.length > 1) body += list(bits);
    if (bits.length && no.length) body += para(late('לא נקרא: ' + esc(no.join(', '))));
    if (clubs.length) body += para('שעות החוגים: ' + clubs.map(function (c) { return c.from ? ltr(c.from + (c.to ? '-' + c.to : '')) : 'בלי שעה'; }).join(', '), 'dim');
    var camp = s.srv && s.srv.coming && (s.srv.coming.items || []).filter(function (i) { return i.kind === 'camp' && typeof i.todayReg === 'number'; })[0];
    if (camp) body += para(esc(camp.title) + ': ' + count(camp.todayReg, 'ילד אחד רשום היום', 'ילדים רשומים היום'));
    return row('today', 'היום', head, body + para('לפי היומנים, הסידור, הוואן-שוטים וימי הכיף. מבצעים לא רשומים במקום שהמסך יכול לקרוא.', 'dim'), s);
  }

  // ---------- 3. tasks: yesterday, and now ----------
  function yesterdayHtml(s) {
    var m = s.srv && s.srv.month, y = add(s.today, -1), T = s.tasks && s.tasks.data, d = T ? (T.days || []).filter(function (x) { return x.day === y; })[0] : null, money, tk = '', body = '';
    var a = m && !m.error && m.yesterday && m.yesterday.day === y ? m.yesterday : null;
    if (a && typeof a.sum === 'number') money = '<b>' + ils(a.sum) + '</b>' + (typeof a.weekAgo === 'number' ? ', שבוע לפני כן ' + ils(a.weekAgo) : '');
    else money = !s.srv && !s.srvErr ? WAIT : late(a ? 'ההכנסה של אתמול עוד לא שלמה' : 'ההכנסה של אתמול לא נקראה');
    if (!T) tk = !s.schedKey ? '' : s.tasks && s.tasks.err ? late('המשימות לא נקראו') : 'המשימות נטענות…';
    else if (d && d.empty) tk = d.saturday ? 'שבת, החנות סגורה' : late('במשמרת לא סומן כלום באפליקציה');
    else if (d) {
      tk = 'פתיחה ' + d.opening.done + ' מתוך ' + d.opening.total + ', סגירה ' + d.closing.done + ' מתוך ' + d.closing.total + (d.summary ? '' : ', ' + late('בלי סיכום משמרת'));
      var marks = (d.opening.marks || []).concat(d.closing.marks || []).map(function (k) { return esc(k.text) + ': ' + late(esc(k.state)) + (k.reason ? ', ' + esc(k.reason) : '') + (k.note ? ' (' + esc(k.note) + ')' : ''); });
      if (marks.length) body += '<h3>מה לא נעשה</h3>' + list(marks);
      if (d.summary) body += '<h3>סיכום המשמרת</h3>' + para([esc(first(d.summary.by)) + ' ' + ltr(d.summary.at)].concat((d.summary.incidents || []).map(esc), d.summary.note ? [esc(d.summary.note)] : []).join('. '));
    }
    if (T) {
      var week = (T.days || []).filter(function (x) { return x.day < s.today && !x.saturday; });
      if (week.length) body += para('בימי העבודה האחרונים סומנו באפליקציה ' + week.filter(function (x) { return !x.empty; }).length + ' מתוך ' + week.length + '.', 'dim');
      body += asOf(s.tasks.at, s.tasks.err, s.now);
    } else if (s.tasks && s.tasks.err) body += para(late(esc(s.tasks.err)));
    return row('yesterday', 'אתמול', money + (tk ? '<br>' + dim(tk) : ''), body || para(s.schedKey ? 'אין עוד פירוט.' : 'כדי לראות מה סומן במשמרת צריך ' + schedLink() + '.', 'dim'), s);
  }
  /** under which heading an open task stands: 'mine' (given to me), 'left' (the last shift before today did not finish it: written open in its summary, or given to
   *  whoever worked that day; on Sunday that shift is Friday's; or a repeating task of a day that passed, until someone closes it, MGR-39), 'late', 'open' */
  function secOf(t, me, today) {
    var role = /^(?:פתיחה|סגירה|משמרת):(\d{4}-\d{2}-\d{2})$/.exec(str(t.to));
    var was = t.fromSummary ? str(t.day) : role ? role[1] : '', from = today ? add(today, dow(today) === 0 ? -2 : -1) : '';
    return me && t.to === me ? 'mine' : (was && was < today && was >= from) || (t.src === 'REP' && t.overdue && str(t.due).slice(0, 10) < today) ? 'left' : t.overdue ? 'late' : 'open';
  }
  /** what makes one task of the copies several workers got ('' = not a task of one named worker: a whole shift's is one task already) */
  function stackKey(t, sec, over) { return /^EMP-/.test(str(t.to)) ? JSON.stringify([sec, !!over, str(t.text), str(t.byId), str(t.by), str(t.due).slice(0, 10) || str(t.dueLabel), str(t.src), t.need || []]) : ''; }
  /** the open tasks as rows with a fixed place under their heading. prev = the rows on the screen while the box is open: they keep their order, a row that is no
   *  longer in the list stays where it was (gone), and new tasks come last, so nothing moves under a finger. g = its stack: a closed stack takes a new copy in (its
   *  card keeps its height); beside an open one, or a single line, the copy stands apart ('+') until the list is set anew.
   *  opened = the open lines of the screen. prev = null: the list as it is now. */
  function arrange(prev, T, me, opened) {
    var open = [], by = Object.create(null), out = [], seen = Object.create(null), had = Object.create(null), today = (T && T.today) || '';
    var takes = function (g) { return had[g] && !(opened && opened[g]) && Object.keys(had[g].to).length > 1; };
    ((T && T.openByPerson) || []).forEach(function (g) { g.items.forEach(function (t) { by[t.id] = t; if (!t.overdue) open.push(t); }); });
    ((T && T.overdue) || []).forEach(function (t) { by[t.id] = t; });
    (prev || []).forEach(function (r) { seen[r.t.id] = true; (had[r.g] = had[r.g] || { sec: r.sec, to: {} }).to[r.t.to] = true; out.push({ sec: r.sec, t: r.t, g: r.g, gone: !by[r.t.id] }); });
    ((T && T.overdue) || []).concat(open).forEach(function (t) {
      var sec = secOf(t, me, today), g = stackKey(t, sec, t.overdue);
      while (g && had[g] && !takes(g)) g += '+';
      if (!seen[t.id]) out.push({ sec: g && had[g] ? had[g].sec : prev ? 'open' : sec, t: t, g: g, gone: false });
    });
    return out;
  }
  function days(n) { return n === 1 ? 'יום' : n === 2 ? 'יומיים' : n + ' ימים'; }
  /** 'dd/MM HH:mm' of the last days → 'yyyy-mm-dd' */
  function isoOf(s, today) { var m = /^(\d{2})\/(\d{2})/.exec(str(s)), y = +today.slice(0, 4), d; if (!m) return ''; d = y + '-' + m[2] + '-' + m[1]; return d > today ? (y - 1) + d.slice(4) : d; }
  /** the pace: of the tasks done in the last week, how long each one took from the day it was given */
  function paceLine(T) {
    var n = [0, 0, 0], all = 0;
    (T.done || []).forEach(function (t) { var d = isoOf(t.stateAt, T.today), g; if (!d || !t.day) return; g = gap(t.day, d); n[g <= 0 ? 0 : g === 1 ? 1 : 2]++; all++; });
    if (!all) return '';
    var w = [[n[0], n[0] === 1 ? 'ביום שניתנה' : 'ביום שניתנו'], [n[1], 'למחרת'], [n[2], 'אחרי יומיים או יותר']].filter(function (x) { return x[0]; }).map(function (x, i) { return (x[0] === 1 ? 'אחת' : x[0]) + (i ? ' ' : x[0] === 1 ? ' בוצעה ' : ' בוצעו ') + x[1]; });
    return para((T.doneCount > all ? 'מתוך ' + all + ' האחרונות ' : '') + w.join(', ') + '.', 'dim');
  }
  /** what the lists of the last working day before today still miss. Nobody marked anything, or all is marked → nothing. What was not done yesterday stands under
   *  'אתמול'; after a Saturday it is written here. */
  function shiftLeft(T, today) {
    var d = (T.days || []).filter(function (x) { return x.day < T.today && !x.saturday; })[0], bits = [], marks;
    if (!d || d.empty) return '';
    [['פתיחה', d.opening], ['סגירה', d.closing]].forEach(function (x) { if (x[1].left) bits.push('ב' + x[0] + (x[1].left === 1 ? ' לא סומן ' : ' לא סומנו ') + x[1].left + ' מתוך ' + x[1].total); });
    marks = d.day === add(today, -1) ? [] : (d.opening.marks || []).concat(d.closing.marks || []).map(function (k) { return esc(k.text) + ': ' + late(esc(k.state)) + (k.reason ? ', ' + esc(k.reason) : ''); });
    return (bits.length ? para('יום ' + LET[dow(d.day)] + ' ' + ltr(dm(d.day)) + ': ' + bits.join(', ') + '.', 'dim') : '') + list(marks);
  }
  /** a task the schedule wrote as closed, over a list that was asked for before that */
  function closedHere(s, id) { var k = s.kept[id]; return k && !(s.tasks && s.tasks.asked > k.at) ? k : null; }
  /** a task that asks for pictures: what it waits for; once handed in, the answer and the pictures (s.pics: reference → { state, data }, filled by the page) */
  function picsHtml(t, s) {
    var need = t.need || [], n = need.length, out, P = s.pics || {};
    if (!n) return '';
    if (!t.stateAt) return para('מחכה ל' + (n > 1 ? '-' : '') + count(n, 'תמונה אחת', 'תמונות') + (n > 1 || need[0] !== 'תמונה' ? ': ' + esc(need.join(', ')) : '') + '. נסגרת כשמגישים אותן בסידור.', 'dim');
    if (!t.pics || !t.pics.length) return '';
    out = t.answer ? para('תשובה: ' + esc(t.answer)) : '';
    if (!t.pics.every(function (r) { return P[r] && P[r].state !== 'wait'; })) out += '<div class="acts">' + btn('pics', 'לראות ' + count(n, 'תמונה אחת', 'תמונות'), { id: t.id, quiet: true }) + '</div>';
    return out + '<div class="pics">' + t.pics.map(function (r, i) {
      var p = P[r]; if (!p) return '';
      return '<figure>' + (p.state === 'ok' ? '<img alt="' + esc(need[i]) + '" src="' + esc(p.data) + '">' : '') + '<figcaption>' + esc(need[i]) + ({ loading: ', נטענת…', no: ', אין גישה לתמונה הזו', wait: ', לא נטענה. ללחוץ שוב.' }[p.state] || '') + '</figcaption></figure>';
    }).join('') + '</div>';
  }
  /** r: its row in the open list; none = a line of "מה שנתתי", null = one of "בוצעו". data-at: what the page holds on to in a redraw where there is no data-task.
   *  name, due: the line stands inside a stack, which has said the words and this due day: here is the worker (and a due hour of its own) */
  function taskLine(t, s, r, name, due) {
    var p = s.pending[t.id], k = s.kept[t.id], acts = '', who = /^EMP-/.test(str(t.to)) ? first(t.toLabel) : str(t.toLabel), given = !r, over = r && r.gone && !k, age = !t.stateAt && !k && !over && t.day ? gap(t.day, s.today) : 0;
    if (given) acts = '';
    else if (p && p.refused) acts = late('לא נשמר: ' + esc(p.refused)) + btn('drop', 'הבנתי', { id: p.tapId, quiet: true });
    else if (p) acts = '<b>' + esc(p.word) + '</b>' + (p.undo ? btn('undo', 'ביטול', { id: p.tapId, quiet: true }) : p.wait ? late('עוד לא נשמר, יישלח שוב כשתהיה קליטה') : dim('נשלח…'));
    else if (k && (r.gone || closedHere(s, t.id))) acts = '<b>' + esc(k.word) + '</b>' + dim('נשמר');
    else if (over) acts = dim('נסגרה בינתיים');
    else acts = (t.canDone && !(t.need && t.need.length) ? btn('done', 'בוצע', { id: t.id }) : '') + (t.canNotNeeded ? btn('skip', 'לא צריך', { id: t.id, quiet: true }) : '') + (t.canCancel && !t.canNotNeeded ? btn('cancel', 'לבטל', { id: t.id, quiet: true }) : '');
    var when = t.stateAt ? esc(t.state) + ' ' + ltr(t.stateAt) + (t.stateBy ? ' על ידי ' + esc(first(t.stateBy)) : '') : dueText(t);
    return '<div class="t"' + (given ? ' data-at="' + (r === null ? 'done ' : 'given ') : ' data-task="') + esc(t.id) + '">' + para(name ? '<b>' + esc(name) + '</b>' : esc(t.text)) + para((name ? when === due ? '' : when + '. ' : esc(who) + ', ' + when + '. ') + (t.src === 'REP' ? 'משימה קבועה, נפתחה ' + ltr(t.at) : 'ניתנה ' + ltr(t.at) + ' על ידי ' + esc(/^SYS-/.test(str(t.byId)) ? t.by : first(t.by))) + (age > 0 ? ', פתוחה כבר ' + days(age) : ''), 'dim') + picsHtml(t, s) + (acts ? '<div class="acts">' + acts + '</div>' : '') + '</div>';
  }
  function dueText(t) { return t.overdue ? late('באיחור, ' + esc(t.dueLabel)) : t.dueLabel ? esc(t.dueLabel) : 'בלי תאריך'; }
  /** the lines of one heading. The copies of one task that 2 workers or more got are one closed card in the place of the first; a press opens a line for each.
   *  How many did it is not said: the list of what was done holds one week, may be cut short, and cannot tell this giving from an earlier one of the same words.
   *  A press that is not saved is said on the card while it is closed (its own line is hidden then), in place of the number: so the card keeps its height and moves
   *  nothing. rows: { t, g, r (none = "מה שנתתי") } */
  function linesHtml(rows, s) {
    var by = Object.create(null), uniq = function (l) { return l.filter(function (v, i, a) { return a.indexOf(v) === i; }); };
    rows.forEach(function (x) { if (x.g) (by[x.g] = by[x.g] || []).push(x); });
    return rows.map(function (x) {
      var l = by[x.g] || [], all = uniq(l.map(function (y) { return y.t.to; })), names = {}, nth = {};
      if (all.length < 2) return taskLine(x.t, s, x.r);
      if (l[0] !== x) return '';
      all.forEach(function (to) { var f = first(l.filter(function (y) { return y.t.to === to; })[0].t.toLabel); names['n' + f] = (names['n' + f] || 0) + 1; });
      var open = l.filter(function (y) { return y.r ? !y.r.gone && !closedHere(s, y.t.id) : !y.t.stateAt; }), bad = l.some(function (y) { var p = y.r && s.pending[y.t.id]; return p && (p.refused || p.wait); });
      var n = uniq(open.map(function (y) { return y.t.to; })).length, due = dueText((open[0] || x).t);
      // two managers of one first name gave the same words: the whole name
      var twin = rows.some(function (y) { return y.t.text === x.t.text && str(y.t.by) !== str(x.t.by) && first(y.t.by) === first(x.t.by); }), giver = twin || /^SYS-/.test(str(x.t.byId)) ? str(x.t.by) : first(x.t.by);
      return '<details class="t stack" data-row="' + esc(x.g) + '"' + (s.ui.open[x.g] ? ' open' : '') + '><summary class="link"><span><span>' + esc(x.t.text) + '</span>' + dim((n ? due : esc(x.t.dueLabel) || 'בלי תאריך') + (giver ? ', ניתנה על ידי ' + esc(giver) : '')) +
        dim((bad ? '<span class="late bad">יש כאן לחיצה שלא נשמרה</span>' : '') + '<span>' + (n ? 'פתוחה אצל ' + count(n, 'עובד אחד', 'עובדים') : 'הכול כאן סגור') + '</span>') + '</span></summary>' +
        l.map(function (y) {
          var f = first(y.t.toLabel), c = nth[y.t.to] = (nth[y.t.to] || 0) + 1;
          return taskLine(y.t, s, y.r, ((names['n' + f] > 1 ? str(y.t.toLabel) : f) || 'עובד בלי שם') + (c > 1 ? ', פעם ' + c : ''), due);
        }).join('') + '</details>';
    }).join('');
  }
  /** "מה שנתתי" in the same stacks: one that was closed stands with the open copies of its task, late or not; when none is open, by its due day, so the stack stays the same one */
  function givenHtml(g, s) {
    var over = Object.create(null), key = function (t) { return stackKey(t, 'given', false); };
    g.forEach(function (t) { if (!t.stateAt && !(key(t) in over)) over[key(t)] = t.overdue; });
    return linesHtml(g.map(function (t) { return { t: t, g: stackKey(t, 'given', !t.stateAt ? t.overdue : key(t) in over ? over[key(t)] : t.due && str(t.due).slice(0, 10) < s.today) }; }), s);
  }
  /** the tasks that open by themselves: what is set, when the next one opens and how the last ones went; then his own examples, one tap from being set */
  var REP_TO = { open: 'מי שפותח באותו יום', close: 'מי שסוגר באותו יום', shift: 'מי שעובד בחנות באותו יום' };
  var IDEAS = [['סידור קלפים', 'day', null], ['מענה ללקוחות', 'day', null], ['ניקיון יסודי של המקרר', 'week', 0], ['סידור המחסן', 'week', 0], ['מעבר על ההזמנות', 'week', 0], ['ניקיון יסודי של הדיספליי', 'month', 1], ['סגירת חודש', 'month', 1], ['שיחות משוב', 'month', 1]];
  function everyText(d) { return d.every === 'day' ? 'כל יום' : d.every === 'week' ? 'כל יום ' + LET[d.day] : d.day === 31 ? 'ביום האחרון של כל חודש' : 'ב-' + d.day + ' לכל חודש'; }
  function repeatHtml(s) {
    var R = s.srv && s.srv.repeat, names = (s.who && s.who.names) || {}, L, ideas, out;
    if (!R) return '';
    if (!R.list) return '<h3>משימות קבועות</h3>' + para(late(esc(R.error || '')));
    L = R.list;
    out = L.map(function (d) {
      var was = d.state === 'open' && d.since < s.today ? late('פתוחה מ-' + ltr(dm(d.since)) + ' ועוד לא בוצעה') : '', st = d.why ? late('לא נפתחה בפעם האחרונה: ' + esc(d.why)) : d.stuck ? late('עוד לא נפתחה. צריך להגיד למי שאחראי על המערכות') : was || (d.state === 'open' ? 'פתוחה עכשיו' : d.state === 'waits' ? 'תיפתח בדקות הקרובות' : '');
      if (was && st !== was) st = was + '. ' + st;
      return '<div class="t" data-at="repeat ' + esc(d.id) + '">' + para(esc(d.text)) + para(esc(REP_TO[d.to] || names[d.to] || d.to) + ', ' + everyText(d) + '. ' + (st ? st + '. ' : '') + (d.next ? 'הבאה ' + (gap(s.today, d.next) === 1 ? 'מחר' : 'ביום ' + LET[dow(d.next)] + ' ' + ltr(dm(d.next))) + '. ' : '') +
        (d.done ? 'בוצעה לאחרונה ב-' + ltr(dm(d.done)) + '. ' : '') + (d.n > 1 ? 'בזמן: ' + d.ok + ' מתוך ' + d.n + ' האחרונות.' : ''), 'dim') + '<div class="acts">' + btn('repStop', 'להפסיק', { id: d.id, quiet: true }) + '</div></div>';
    }).join('') || para('משימה קבועה נפתחת לבד ביום שלה, גם אם הקודמת עוד לא בוצעה.', 'dim');
    ideas = IDEAS.map(function (x, i) { return L.some(function (d) { return d.text === x[0]; }) ? '' : btn('repNew', x[0], { id: i, quiet: true }); }).join('');
    return '<details class="sub" data-row="repeat"' + (s.ui.open.repeat ? ' open' : '') + '><summary class="link">משימות קבועות: ' + (L.length || 'אין עדיין') + '</summary>' + (R.stale ? para(late(esc(R.stale))) : '') + out +
      '<div class="acts">' + btn('repNew', 'להוסיף משימה קבועה') + '</div>' + (ideas ? '<h3>הצעות</h3><div class="acts">' + ideas + '</div>' : '') + '</details>';
  }
  function tasksHtml(s) {
    var T = s.tasks && s.tasks.data, head, body = '', out = s.outbox.filter(function (o) { return o.action === 'taskAdd'; });
    // what was given and not saved yet stands under the list, so it moves no row when it is saved
    var waiting = out.map(function (o) {
      return '<div class="t">' + para(esc(o.params.text)) + para(o.refused ? late('לא נשמרה: ' + esc(o.refused)) : o.wait ? late('עוד לא נשמרה, תישלח שוב כשתהיה קליטה') : 'נשלחת…', o.refused || o.wait ? '' : 'dim') +
        (o.refused ? '<div class="acts">' + btn('fix', 'לתקן ולשלוח', { id: o.tapId }) + btn('drop', 'למחוק', { id: o.tapId, quiet: true }) + '</div>' : '') + '</div>';
    }).join('');
    if (!T) { head = !s.schedKey ? 'צריך ' + schedLink() : s.tasks && s.tasks.err ? late(esc(s.tasks.err)) : WAIT; body = waiting; }
    else {
      var rows = s.rows || arrange(null, T, s.who && s.who.id), here = function (r) { return !r.gone && !closedHere(s, r.t.id); }, td = (T.days || []).filter(function (x) { return x.day === T.today; })[0];
      if (!s.ui.open.tasks) rows = s.rows = rows.filter(here);      // kept for the next opening: a closed task does not come back as a row
      var sec = function (k) { return rows.filter(function (r) { return r.sec === k; }); }, live = function (k) { return sec(k).filter(here).length; };
      var done = (T.openByPerson || []).reduce(function (a, g) { return a + g.items.filter(function (t) { return closedHere(s, t.id); }).length; }, 0), n = (T.openCount || 0) - done;
      var over = (T.overdue || []).filter(function (t) { return !closedHere(s, t.id); }).length;
      head = n <= 0 ? 'אין משימות פתוחות' : (over ? late(count(over, 'אחת באיחור', 'באיחור')) + ', ' : '') + '<b>' + count(n, 'משימה אחת פתוחה', 'פתוחות') + '</b>';
      if (td && !td.saturday) head += '<br>' + dim(td.empty ? 'היום עוד לא סומן כלום' : 'היום פתיחה ' + td.opening.done + ' מתוך ' + td.opening.total + ', סגירה ' + td.closing.done + ' מתוך ' + td.closing.total);
      var mine = live('mine'), left = live('left'), bits = (mine ? [count(mine, 'אחת מחכה לך', 'מחכות לך')] : []).concat(left ? [count(left, 'אחת נשארה', 'נשארו') + ' מהמשמרת הקודמת'] : []);
      if (bits.length) head += '<br>' + bits.join(', ');
      if (s.tasks.err) head += '<br>' + late('לא התעדכן מאז ' + ltr(whenAt(s.tasks.at, s.now)));
      [['mine', 'מחכות לך'], ['left', 'נשאר מהמשמרת הקודמת'], ['late', 'באיחור'], ['open', 'פתוחות']].forEach(function (x) {
        var add = x[0] === 'left' ? shiftLeft(T, s.today) : '', l = sec(x[0]);
        if (l.length || add) body += '<h3>' + x[1] + '</h3>' + linesHtml(l.map(function (r) { return { t: r.t, g: r.g, r: r }; }), s) + add;
      });
      body += waiting;
      if (s.me) { var g = (s.me.tasks && s.me.tasks.given) || []; body += '<h3>מה שנתתי</h3>' + (g.length ? givenHtml(g, s) : para('עוד אין משימות שנתת.', 'dim')); }
      else body += btn('mine', s.meLoading ? 'נטען…' : 'מה שנתתי ומה מצבו', { quiet: true, off: s.meLoading });
      if (T.doneCount) body += '<details class="sub" data-row="done"' + (s.ui.open.done ? ' open' : '') + '><summary class="link">בוצעו בשבוע האחרון: ' + T.doneCount + '</summary>' + T.done.map(function (t) { return taskLine(t, s, null); }).join('') + '</details>';
      body += paceLine(T) + repeatHtml(s);
      (T.notes || []).forEach(function (x) { body += para(esc(x), 'dim'); });
      body += asOf(s.tasks.at, s.tasks.err, s.now);
    }
    if (out.length) head += '<br>' + late(count(out.length, 'משימה אחת עוד לא נשמרה', 'משימות עוד לא נשמרו'));
    return row('tasks', 'משימות', head, body, s);
  }

  // ---------- 4. the team ----------
  var PLACE = { shop: 'בחנות', event: 'באירוע', office: 'במשרד', train: 'בהכשרה', other: 'בשורה אחרת' }, OUTSIDE = ['event', 'office', 'train', 'other'];
  /** { place: number of different people } → "2 בחנות, 1 באירוע", the shop first and always */
  function placesLine(n, missing, away) {
    var parts = ['<b>' + (n.shop ? n.shop + ' בחנות' : 'אף אחד בחנות') + '</b>'];
    OUTSIDE.forEach(function (p) { if (n[p]) parts.push(n[p] + ' ' + PLACE[p]); });
    if (away) parts.push(late('נשאר לך לאייש ' + count(missing + away, 'משמרת אחת', 'משמרות')));
    else if (missing) parts.push(late(count(missing, 'חסר עובד אחד', 'חסרים עובדים')));
    return parts.join(', ');
  }
  function teamHtml(s) {
    var t = s.srv && s.srv.team, d = s.board && s.board.data ? boardDay(s.board.data, s.today) : null, sat = dow(s.today) === 6, head, body = '', n = {}, sub = [], mins = wall(s.now).min;
    var tally = function (rows, keyOf) { var by = {}; rows.forEach(function (r) { keyOf(r).forEach(function (k) { (by[r.place] = by[r.place] || Object.create(null))[k] = true; }); }); Object.keys(by).forEach(function (p) { n[p] = Object.keys(by[p]).length; }); };
    var away = 0, openNow = function (x) { var a = minOf(x.from), b = minOf(x.to); return b === null || (a !== null && b < a ? b + 1440 : b) > mins; };
    if (d && d.closed) head = 'החנות סגורה היום';
    else if (d && d.rows.length) {
      tally(d.rows, function (r) {
        return r.people.filter(function (x) {
          if (x.away && r.place !== 'manager' && (x.until === null || x.until > mins)) away++;
          return !x.away;
        }).map(function (x) { return x.name; });
      });
      d.rows.forEach(function (r) { if (r.place === 'shop') r.people.forEach(function (x) {
        if (x.away) return;
        var a = minOf(x.from), b = minOf(x.to);
        if (a !== null && (b === null || b > mins)) sub.push(esc(x.first) + (a > mins ? ' מ-' + ltr(x.from) : b !== null ? ' עד ' + ltr(x.to) : ''));
      }); });
      head = placesLine(n, d.rows.filter(function (r) { return r.missing; }).length, away) + (sub.length ? '<br>' + dim(sub.join(', ')) : '') + (s.board.err ? '<br>' + late('לא התעדכן מאז ' + ltr(whenAt(s.board.at, s.now))) : '');
      ['shop', 'event', 'office', 'train', 'club', 'manager', 'other', 'away'].forEach(function (p) {
        var rs = d.rows.filter(function (r) { return r.place === p; });
        if (!rs.length) return;
        body += '<h3>' + (p === 'club' ? 'חוגים' : p === 'away' ? 'לא עובדים היום' : p === 'manager' ? 'שעות של מנהלים בחנות' : p === 'other' ? 'שורות אחרות בסידור' : PLACE[p]) + '</h3>' + list(rs.map(function (r) {
          if (p === 'away') return esc(r.value);
          var who = r.people.map(function (x) { return esc(x.first) + (x.away ? ' ' + late('הודיעו שלא יגיעו') : '') + (x.from ? ' ' + ltr(x.from + (x.to ? '-' + x.to : '')) : ''); }).join(', ');
          return (p === 'other' || p === 'manager' ? esc(r.label) + ': ' + (r.title && !r.missing ? esc(r.title) + ': ' : '') : r.title ? esc(r.title) + ': ' : '') + (r.missing ? late('חסר עובד') : who || esc(r.value));
        }));
      });
    } else if (sat) head = 'שבת, החנות סגורה';
    else if (t && t.error) head = late(esc(t.error));
    else if (t) {
      away = t.rows.filter(function (r) { return r.away && r.place !== 'manager' && openNow(r); }).length;
      tally(t.rows.filter(function (r) { return !r.missing && !r.away; }), function (r) { return [r.p]; });
      head = placesLine(n, t.rows.filter(function (r) { return r.missing; }).length, away) + staleMark(t, s);
      body += para(!s.schedKey ? 'כדי לראות שמות צריך ' + schedLink() + '.' : s.board && s.board.err ? late('השמות לא נקראו: ' + esc(s.board.err)) : 'השמות נטענים…') + asOf(t.at, t.stale, s.now);
    } else head = s.srvErr ? NOT : WAIT;
    if (s.schedKey && d && d.rows.length) {
      if (!s.clock) body += btn('clock', s.clockLoading ? 'נטען…' : 'מי נכנס בשעון', { quiet: true, off: s.clockLoading });
      else if (s.clock.err) body += para(late(esc(s.clock.err)));
      else body += '<h3>נמצאים עכשיו בשעון</h3>' + (s.clock.names.length ? list(s.clock.names.map(function (x) { return esc(first(x.name)) + (x.at ? ' מ-' + ltr(x.at) : ''); })) : '') + para('מי שלא לחץ על כניסה לא מופיע כאן, גם אם הגיע.', 'dim');
      body += asOf(s.board.at, s.board.err, s.now);
    }
    return row('team', 'צוות', head, body, s);
  }

  // ---------- 5. what waits for an answer, the owner's part, the doors ----------
  function waitHtml(s) {
    var w = s.srv && s.srv.wait, head, body = '';
    if (!w) head = s.srvErr ? NOT : WAIT;
    else if (w.error) head = dim(esc(w.error));
    else {
      var num = function (v) { return typeof v === 'number' && isFinite(v) ? v : null; };
      var joinHe = function (a) { return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' ו' + (/^\d/.test(a[a.length - 1]) ? '-' : '') + a[a.length - 1]; };
      var links = w.links && typeof w.links === 'object' ? w.links : {};
      var go = function (url, label) {
        return typeof url === 'string' && url ? '<a href="' + esc(url) + '">' + label + '</a>' : '<a href="./board.html">ללוח הבקרה המלא</a>';
      };
      var items = [
        { n: num(w.callCamp), miss: 'חזרות ימי כיף', text: function (n) { return 'ימי כיף: לחזור' + (n === 1 ? ' למשפחה אחת' : ' ל-' + n + ' משפחות'); }, url: links.camp, to: 'לגיליון ימי הכיף' },
        { n: num(w.callOs), miss: 'חזרות וואן-שוטים', text: function (n) { return 'וואן-שוטים: לחזור' + (n === 1 ? ' למשפחה אחת' : ' ל-' + n + ' משפחות'); }, url: links.os, to: 'לגיליון הוואן-שוטים' },
        { n: num(w.alerts), miss: 'הודעות החוגים', text: function (n) { return 'חוגים: ' + count(n, 'הודעה אחת לא נשלחה', 'הודעות לא נשלחו'); }, url: links.ch, to: 'לגיליון החוגים' },
        { n: num(w.unplaced), miss: 'הרשמות לימי כיף', text: function (n) { return 'הרשמות לימי כיף: ' + count(n, 'הרשמה אחת לא שובצה', 'הרשמות לא שובצו'); }, url: links.camp, to: 'לגיליון ימי הכיף' },
      ];
      var b = [], lines = [], miss = [];
      var call = (num(w.callCamp) || 0) + (num(w.callOs) || 0);
      if (call) b.push('<b>לחזור היום ל' + (call === 1 ? 'משפחה אחת' : '-' + call + ' משפחות') + '</b>');
      if (num(w.alerts) > 0) b.push(count(w.alerts, 'הודעה אחת של החוגים לא נשלחה', 'הודעות של החוגים לא נשלחו'));
      if (num(w.unplaced) > 0) b.push(count(w.unplaced, 'הרשמה אחת לימי כיף לא שובצה', 'הרשמות לימי כיף לא שובצו'));
      items.forEach(function (it) {
        if (it.n === null) miss.push(it.miss);
        else if (it.n > 0) lines.push(it.text(it.n) + ' · ' + go(it.url, it.to));
      });
      head = b.length ? joinHe(b) : miss.length === items.length ? 'לא הגיעו נתונים מהרשימות' :
        miss.length ? 'אין מה שמחכה ברשימות שהגיעו' : 'אין מה שמחכה ברשימות';
      body += list(lines);
      if (miss.length && miss.length < items.length) body += para('לא הגיעו נתונים על ' + joinHe(miss) + '.', 'dim');
      if (w.at && s.now - w.at > 3 * 3600000) head += '<br>' + late('נכון ל-' + ltr(whenAt(w.at, s.now)) + ' בלבד');
      body += para('מהרשימות של ימי הכיף, הוואן-שוטים והחוגים. מיילים לא מחוברים למסך הזה.', 'dim') + asOf(w.at, w.stale, s.now);
    }
    return row('wait', 'תקשורת', head, body, s);
  }
  function ownerHtml(s) {
    var o = s.srv && s.srv.view === 'owner' ? s.srv.owner : null, body = '', head = [];
    if (!o || (!o.error && !o.deliv && !o.groups)) return '';
    if (o.error) return row('owner', 'לבעלים', dim(esc(o.error)), '', s);
    if (o.deliv) {
      head.push('<b>' + count(o.deliv.open, 'משלוח אחד בדרך', 'משלוחים בדרך') + '</b>' + (o.deliv.late ? ', ' + late(count(o.deliv.late, 'אחד באיחור', 'באיחור')) : ''));
      body += '<h3>הזמנות בדרך</h3>' + (o.deliv.items.length ? list(o.deliv.items.map(function (i) { return esc(i.title) + (i.meta ? ', ' + (i.late ? late(esc(i.meta)) : esc(i.meta)) : ''); })) : para('אין משלוח שמאחר או שצפוי השבוע.', 'dim'));
    }
    if (o.groups) {
      var a = o.groups.active, l = o.groups.last;
      if (a) head.push(dim(a.groups + ' קבוצות פעילות, ' + a.players + ' שחקנים'));
      body += '<h3>קבוצות</h3>' + para((a ? a.groups + ' קבוצות פעילות ובהן ' + a.players + ' שחקנים. ' : '') + 'בשבוע ' + ltr(dm(l.from) + '-' + dm(l.to)) + ' סומנה נוכחות ב-' + l.groups + ' קבוצות, ' + l.present + ' שחקנים.');
    }
    body += para('שכר, עלות מול הכנסה וקניית קלפים עוד לא מחוברים: אין להם מקור שהמסך יכול לקרוא.', 'dim') + asOf(o.at, o.stale, s.now);
    return row('owner', 'לבעלים', head.join('<br>'), body, s);
  }
  function doorsHtml(s) {
    var d = (s.srv && s.srv.doors) || {}, st = d.stock, D = [
      [SCHEDULE, 'הסידור והאישורים', ''],
      ['./numbers.html', 'מספרים', 'שעות לפי מטרה'],
      ['./order.html', 'הזמנה מספק', st && st.urgent ? count(st.urgent, 'פריט אחד אזל או עומד להיגמר', 'פריטים אזלו או עומדים להיגמר') : ''],
      ['./tasks.html', 'משימות ספקים', d.late ? count(d.late, 'משלוח אחד באיחור', 'משלוחים באיחור') : ''],
      ['./board.html', 'לוח הבקרה המלא', d.owe ? count(d.owe, 'משפחה אחת חייבת', 'משפחות חייבות') : ''],
      ['./count-report.html', 'דוח הספירה', ''],
    ];
    return '<nav class="doors" aria-label="למסכים האחרים"><div class="doors-h"><h2>למסכים האחרים</h2>' + (d.at ? dim('המספרים כאן נכונים ל-' + ltr(whenAt(d.at, s.now))) : '') + '</div>' + D.map(function (x) { return '<a href="' + x[0] + '"><span>' + x[1] + '</span>' + (x[2] ? dim(x[2]) : '') + '</a>'; }).join('') + '</nav>';
  }

  /** the whole screen. s: { now, today, srv, srvErr, tasks, board, weeks, weekErr, me, clock, schedKey, outbox, pending, kept, rows, who, ui: { open } } */
  function render(s) {
    return monthHtml(s) + '<div class="rows">' + failsHtml(s) + comingHtml(s) + yesterdayHtml(s) + tasksHtml(s) + teamHtml(s) + todayHtml(s) + waitHtml(s) + ownerHtml(s) + '</div>' + doorsHtml(s);
  }

  /** a typed amount → a whole number of shekels, or null */
  function amount(v) { var t = str(v).replace(/[₪,\s]/g, ''); return /^\d{4,7}$/.test(t) && +t >= 1000 ? +t : null; }
  /** a short hash that says whose stored view and presses these are (never the key itself; the schedule app does the same) */
  function tag(k) { var s = str(k), h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return s ? 'o' + h.toString(16) : ''; }

  return { VERSION: VERSION, render: render, failsHtml: failsHtml, waitHtml: waitHtml, merge: merge, arrange: arrange, IDEAS: IDEAS, REP_TO: REP_TO, everyText: everyText, boardDay: boardDay, placeOf: placeOf, dates: dates, wall: wall, add: add, sunday: sunday, amount: amount, tag: tag, dow: dow, esc: esc, dm: dm, whenAt: whenAt, LET: LET };
});
