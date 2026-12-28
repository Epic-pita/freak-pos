/* FREAK owner's screen: what the screen says (ow0.3, 28/12/2026).
 * Pure: the server's answer in, HTML text out. No network, no storage, no console; no person's name and no figure of the shop lives in this public file.
 * Every text that came from outside goes through esc(). The screen only shows: it has no button that changes anything.
 * Works in a browser (window.FreakOwner) and in node (the tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FreakOwner = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var VERSION = 'ow0.3', LET = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'], PARTS = ['month', 'closed', 'history', 'pay', 'econ', 'way'];

  // ---------- words and days ----------
  function str(v) { return v === null || v === undefined ? '' : String(v); }
  function esc(s) { return str(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function ltr(s) { return '<bdi dir="ltr">' + esc(s) + '</bdi>'; }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function ils(n) {
    if (!num(n)) return '—';
    return ltr((n < 0 ? '-' : '') + '₪' + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
  }
  function whole(n) { return num(n) ? ltr(String(Math.round(n))) : '—'; }
  function count(n, one, many) { return n === 1 ? one : n + ' ' + many; }
  function utc(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function dow(iso) { return new Date(utc(iso)).getUTCDay(); }
  function gap(a, b) { return Math.round((utc(b) - utc(a)) / 86400000); }
  function dm(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7); }
  /** a moment in Israel → { iso, hm } */
  function wall(ms) {
    var p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    return { iso: p.year + '-' + p.month + '-' + p.day, hm: (p.hour === '24' ? '00' : p.hour) + ':' + p.minute };
  }
  function whenAt(ms, now) { if (!ms) return ''; var a = wall(ms), n = wall(now); return a.iso === n.iso ? a.hm : dm(a.iso) + ' ' + a.hm; }
  /** "14% יותר מאוגוסט": this month's sum against the previous month's, in words. Nothing when one of the two is missing. */
  function against(cur, prev, prevName) {
    if (!num(cur) || !num(prev) || prev <= 0) return '';
    var d = Math.round((cur / prev - 1) * 100);
    return d === 0 ? 'כמעט כמו ב' + esc(prevName) : Math.abs(d) + '% ' + (d > 0 ? 'יותר' : 'פחות') + ' מ' + esc(prevName);
  }
  function pct(share) { return num(share) ? Math.round(share * 100) + '%' : ''; }

  // ---------- the answers ----------
  /** a new answer over the one on the screen: a part that failed keeps its last good content, with the reason. Kept in the open page only, never on the phone. */
  function merge(old, ans) {
    var out = {}, k;
    for (k in ans) if (Object.prototype.hasOwnProperty.call(ans, k)) out[k] = ans[k];
    if (!old) return out;
    PARTS.forEach(function (p) {
      var n = ans[p], o = old[p];
      if (!n || !o || o.error || o.off) return;
      if (n.error) { out[p] = JSON.parse(JSON.stringify(o)); out[p].stale = n.error; if (!out[p].at) out[p].at = old.at; }
      else if (p === 'month' && n.n > 0 && n.cur === null && num(o.cur) && o.ym === n.ym) { out[p] = JSON.parse(JSON.stringify(o)); out[p].stale = n.missing.join(', '); }
    });
    return out;
  }

  // ---------- small pieces ----------
  function late(s) { return '<span class="late">' + s + '</span>'; }
  function dim(s) { return s ? '<span class="dim">' + s + '</span>' : ''; }
  function para(s, cls) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + s + '</p>'; }
  function list(items) { return items.length ? '<ul>' + items.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : ''; }
  function asOf(at, stale, now) {
    if (stale) return para(late('לא התעדכן: ' + esc(stale)) + (at ? '. מוצג המצב של ' + ltr(whenAt(at, now)) : ''), 'asof');
    return at ? para('נכון ל-' + ltr(whenAt(at, now)), 'asof') : '';
  }
  /** the small "?" of one part: it opens the screen's help at #help-<id> */
  function helpQ(id, k) { return '<button type="button" class="help-q" data-help="' + id + '" aria-label="עזרה: ' + k + '">?</button>'; }
  function row(id, k, head, body, s, name) {
    return '<details class="row" id="r-' + id + '" data-row="' + id + '"' + (s.ui.open[id] ? ' open' : '') + '><summary><span class="k">' + k + '</span><span class="v">' + head +
      '</span>' + helpQ(id, name || k) + '</summary><div class="more"><h2 class="ph">' + (name || k) + '</h2>' + body + '</div></details>';
  }
  function table(head, rows) {
    return '<table><thead><tr>' + head.map(function (h) { return '<th scope="col">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) {
      return '<tr><th scope="row">' + r[0] + '</th>' + r.slice(1).map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }
  var WAIT = '<span class="wait">נטען…</span>';
  /** a part that is not there to show: still loading, not connected, or not read. null = the part has content. */
  function gone(p, s, off) {
    if (!p) return s.srvErr ? dim('לא נקרא') : WAIT;      // why is said once, at the month
    if (p.off) return dim(off);
    if (p.error) return late(esc(p.error));
    return null;
  }
  function staleMark(p, s) { return p.stale ? '<br>' + late('לא התעדכן מאז ' + ltr(whenAt(p.at || s.srv.at, s.now))) : ''; }

  // ---------- 1. the month so far ----------
  function monthHtml(s) {
    var m = s.srv && s.srv.month, open = '<section class="month">', HEAD = '<h2>החודש' + helpQ('month', 'החודש עד עכשיו') + '</h2>';
    if (!m) return open + HEAD + (s.srvErr ? para(late(esc(s.srvErr) + '.')) + '<div class="acts"><button type="button" id="again">לנסות שוב</button></div>' : para(WAIT)) + '</section>';
    if (m.error) return open + HEAD + para(late(esc(m.error))) + '</section>';
    var t = m.target && !m.target.error ? m.target : null, out = '', today = wall(m.at).iso, next = today.slice(0, 7) !== m.ym;
    var until = !m.through ? '' : !next && gap(m.through, today) === 1 && today === s.today ? 'עד אתמול' : 'עד ' + ltr(dm(m.through));
    out += '<h2>' + esc(m.name) + ' ' + until + ', כל ההכנסות' + helpQ('month', 'החודש עד עכשיו') + '</h2>';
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
      if (num(m.prev)) {
        var df = m.prev > 0 ? Math.round((m.cur / m.prev - 1) * 100) : null;
        out += para((m.prevAll ? 'כל ' + esc(m.prevName) + ' (' + m.prevN + ' ימים)' : esc(m.prevName) + (m.n === 1 ? ' ביום הראשון' : ' באותם ' + m.n + ' ימים')) + ': ' + ils(m.prev) +
          (df === null ? '' : df === 0 ? ', כמעט אותו דבר' : ', עכשיו ' + Math.abs(df) + '% ' + (df > 0 ? 'יותר' : 'פחות')), 'dim');
      }
      if (m.tillTo) out += para(late('הקופה הגיעה לגיליון רק עד ' + ltr(whenAt(m.tillTo, s.now)) + '. נספרו רק ימים שלמים.'));
      if (m.stale) out += para(late('לא התעדכן מאז ' + ltr(whenAt(m.at, s.now))));
    }
    var td = m.today || {}, day = [], d = '';
    if (num(td.till)) day.push('קופה ' + ils(td.till) + ' (' + count(td.tillN, 'מכירה אחת', 'מכירות') + (td.at ? ', עד ' + ltr(whenAt(td.at, m.at)) : '') + ')');
    if (td.site) day.push('אתר ' + ils(td.site));
    if (td.stall) day.push('אשראי בדוכן ' + ils(td.stall));
    if (today === s.today) d += para(day.length ? 'היום: ' + day.join(', ') : 'עוד אין מכירות של היום בגיליון');
    if (m.n > 0) d += table(['מאיפה', esc(m.name), esc(m.prevName)], m.channels.map(function (c) {
      return c.error ? [esc(c.name), late(esc(c.error)), ''] : [esc(c.name), ils(c.cur), ils(c.prev)]; }));
    d += para('הסכומים כוללים מע״מ. ימי הכיף והחוגים משולמים בקופה או באתר ולכן הם כבר בפנים. הסכום של האתר הוא לפני החזרים חלקיים.', 'dim');
    if (t) d += para('היעד לכל חודש ב-' + ltr(t.year) + ': ' + ils(t.amount) + '. משנים אותו במסך הניהול.');
    d += asOf(m.at, m.stale, s.now);
    return open + out + '</section><details class="month-d" data-row="month"' + (s.ui.open.month ? ' open' : '') + '><summary class="link">פירוט</summary><div class="more"><h2 class="ph">פירוט החודש</h2>' + d + '</div></details>';
  }

  // ---------- 2. the last closed month (copied from what the month close wrote) ----------
  var NUM_OFF = 'המספרים של החודש שנסגר עוד לא מחוברים';
  function closedOf(s) { var c = s.srv && s.srv.closed; return c && !c.off && !c.error ? c : null; }
  function behind(c) { return c.behind ? (c.late ? late : dim)(esc(c.expected) + ' עוד לא נסגר. מוצג ' + esc(c.name)) : ''; }
  /** the way to the month's report: only the server gives its address, and only a plain address of a Google sheet becomes a link */
  function reportHtml(c) {
    var r = c.report;
    if (!r) return '';
    if (r.error) return para(late(esc(r.error)));
    if (!/^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]{25,80}\/edit$/.test(str(r.href))) return para('הקישור לדוח של ' + esc(c.name) + ' עוד לא נרשם ברשימת הדוחות.', 'dim');
    return '<p><a class="report" href="' + esc(r.href) + '" target="_blank" rel="noopener noreferrer">לדוח החודשי של ' + esc(c.name) + ' ↗</a></p>' +
      para('הדוח נפתח רק למי ששותף בו בגוגל. אם גוגל מציע לבקש גישה, הדוח עוד לא שותף איתכם.', 'dim');
  }
  function closedHtml(s) {
    var c = s.srv && s.srv.closed, g = gone(c, s, NUM_OFF);
    if (g !== null) return row('closed', 'נסגר', g, c && c.off ? para('הם יופיעו כאן אחרי שסגירת החודש תכתוב אותם לגיליון שהמסך קורא.', 'dim') : '', s, 'החודש שנסגר');
    var i = c.income, a = against(i.cur, i.prev, c.prevName), b = behind(c);
    var head = (num(i.cur) ? '<b>' + esc(c.name) + ': ' + ils(i.cur) + '</b>' + (a ? ', ' + a : '') : esc(c.name) + ': ' + late('הסכום לא נקרא')) + (b ? '<br>' + b : '') + staleMark(c, s);
    var body = table(['מאיפה', esc(c.name), esc(c.prevName)], i.channels.map(function (x) { return [esc(x.name), ils(x.cur), ils(x.prev)]; }).concat([['<b>הכול</b>', '<b>' + ils(i.cur) + '</b>', ils(i.prev)]]));
    if (num(c.open) && c.open > 0) body += para(count(c.open, 'בסגירה נשאר דבר אחד פתוח', 'דברים נשארו פתוחים בסגירה') + '. הפירוט בדוח החודשי.');
    body += reportHtml(c);
    body += para('המספרים הועתקו מסגירת החודש של ' + esc(c.name) + (c.builtAt ? ', שנכתבה ב-' + ltr(whenAt(c.builtAt, s.now)) : '') + '. המסך לא מחשב אותם שוב.', 'dim') + (c.stale ? asOf(c.at, c.stale, s.now) : '');
    return row('closed', 'נסגר', head, body, s, 'החודש שנסגר');
  }

  // ---------- 2b. every closed month, this year against the year before (decision MGR-37) ----------
  var MON = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  function sum(l, f) { return l.reduce(function (a, x) { return a + f(x); }, 0); }
  function terminal(x) { return x.stall + x.old; }
  function change(cur, prev) { if (!(prev > 0)) return '—'; var d = Math.round((cur / prev - 1) * 100); return d < 0 ? late(ltr(d + '%')) : ltr((d > 0 ? '+' : '') + d + '%'); }
  /** the newest year and the one before it, on the months that are closed in both */
  function years(months) {
    var y = +months[months.length - 1].ym.slice(0, 4), of = function (n) { return months.filter(function (x) { return +x.ym.slice(0, 4) === n; }); };
    var cur = of(y), prev = of(y - 1), at = function (l, m) { return l.filter(function (x) { return +x.ym.slice(5) === m; })[0] || null; }, pairs = [];
    for (var m = 1; m <= 12; m++) pairs.push({ m: m, cur: at(cur, m), prev: at(prev, m) });
    return { y: y, cur: cur, prev: prev, pairs: pairs, both: pairs.filter(function (p) { return p.cur && p.prev; }) };
  }
  /** a sum with no sign of the shekel, so four columns fit a phone (the title says it is in shekels) */
  function bare(n) { return num(n) ? ltr(String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')) : '—'; }
  function yearTable(y, l, s) {
    var cols = [function (x) { return x.till; }, function (x) { return x.site; }, terminal, function (x) { return x.total; }];
    return '<details class="sub" data-row="y' + y + '"' + (s.ui.open['y' + y] ? ' open' : '') + '><summary>' + y + ' לפי מקור, בשקלים</summary><div class="wide">' +
      table(['חודש', 'קופה', 'אתר', 'מסופון', 'הכול'], l.map(function (x) { return [MON[+x.ym.slice(5) - 1]].concat(cols.map(function (f) { return bare(f(x)); })); })
        .concat([['<b>השנה</b>'].concat(cols.map(function (f) { return '<b>' + bare(sum(l, f)) + '</b>'; }))])) + '</div></details>';
  }
  function historyHtml(s) {
    var h = s.srv && (s.srv.history || { off: true }), g = gone(h, s, 'השנים הקודמות עוד לא מחוברות');
    if (g !== null) return row('history', 'שנים', g, '', s, 'השוואה לשנה שעברה');
    var v = years(h.months), b = v.both, tot = function (x) { return x.total; }, cur = function (f) { return sum(b, function (p) { return f(p.cur); }); }, prev = function (f) { return sum(b, function (p) { return f(p.prev); }); };
    if (!b.length) return row('history', 'שנים', dim('אין עדיין חודש שנסגר בשתי השנים'), v.prev.length ? yearTable(v.y - 1, v.prev, s) : '', s, 'השוואה לשנה שעברה');
    var a = cur(tot), p = prev(tot), span = b.length === 1 ? MON[b[0].m - 1] : MON[b[0].m - 1] + ' עד ' + MON[b[b.length - 1].m - 1] + (b.length < b[b.length - 1].m - b[0].m + 1 ? ', בלי חודשים שחסרים' : '');
    var head = '<b>' + v.y + ', ' + span + ': ' + ils(a) + '</b><br>באותם חודשים ב-' + ltr(String(v.y - 1)) + ': ' + ils(p) + ', שינוי ' + change(a, p) + staleMark(h, s);
    var line = function (name, f) { return [name, ils(prev(f)), ils(cur(f)), change(cur(f), prev(f))]; };
    var body = table([span, ltr(String(v.y - 1)), ltr(String(v.y)), 'שינוי'], [line('הקופה', function (x) { return x.till; }), line('האתר', function (x) { return x.site; }), line('המסופון', terminal), line('<b>הכול</b>', tot)]);
    body += '<div class="gap"></div>' + table(['חודש', ltr(String(v.y - 1)), ltr(String(v.y)), 'שינוי'], v.pairs.filter(function (q) { return q.cur || q.prev; }).map(function (q) {
      return [MON[q.m - 1], q.prev ? ils(q.prev.total) : dim('אין'), q.cur ? ils(q.cur.total) : dim(v.cur.some(function (x) { return +x.ym.slice(5) > q.m; }) ? 'חסר' : 'עוד לא נסגר'), q.cur && q.prev ? change(q.cur.total, q.prev.total) : '—']; }));
    body += yearTable(v.y - 1, v.prev, s) + yearTable(v.y, v.cur, s);
    var old = h.months.filter(function (x) { return x.old > 0; });
    if (old.length) body += para((old.length === 1 ? 'ב' : 'בחודשים ') + old.map(function (x) { return MON[+x.ym.slice(5) - 1] + ' ' + ltr(x.ym.slice(0, 4)); }).join(', ') + ' נוספו ' + ils(sum(old, function (x) { return x.old; })) +
      ' ממסופון ישן. הדוח שלו הגיע במייל והוא לא נספר בדוחות החודשיים שנסגרו, לכן הסכום כאן גבוה מהם.');
    var last = v.cur[v.cur.length - 1], end = MON[+last.ym.slice(5) - 1] + ' ' + ltr(last.ym.slice(0, 4));
    body += para('הסכומים נכונים עד סוף ' + end + '. החודש שעוד לא נסגר מופיע למעלה, בנפרד.', 'dim') +
      para('האתר הוא כל מה ששולם דרך וויקס אחרי החזרים: הזמנות מהחנות, כרטיסים לאירועים ותשלומי משפחות בקישור. באפליקציה של וויקס הסכום יכול להיות גבוה יותר, כי היא מראה גם את החודש הזה ולא מורידה החזרים.', 'dim');
    body += para('המסופון מוצג לפני החזרים. עד ספטמבר ' + ltr('2026') + ' הוא לפי מה שהמכשיר שידר לחברת האשראי באותו חודש, ויכולות להיות בו גם מכירות של מוכר אחר. מאוקטובר ' + ltr('2026') +
      ' הוא כולל רק את המכירות שלנו באפליקציית האירועים. לכן השינוי במסופון הוא בערך.', 'dim');
    return row('history', 'שנים', head, body + (h.stale ? asOf(h.at, h.stale, s.now) : ''), s, 'השוואה לשנה שעברה');
  }

  // ---------- 3. pay: one total ----------
  function payLine(name, cost, share) { return esc(name) + ': ' + ils(cost) + (pct(share) ? ', ' + pct(share) + ' מההכנסות' : ''); }
  function payHtml(s) {
    var p = s.srv && s.srv.pay, g = gone(p, s, 'עלות השכר עוד לא מחוברת');
    if (g !== null) return row('pay', 'שכר', g, p && p.off ? para('היא תופיע כאן אחרי שסגירת החודש תכתוב את הסכום לגיליון שרק המסך הזה קורא.', 'dim') : '', s, 'עלות השכר');
    var head = (p.slips ? '<b>' + payLine(p.name, p.cost, p.share) + '</b>' : 'התלושים של ' + esc(p.name) + ' עוד לא נכנסו') + staleMark(p, s), body = '';
    if (!p.slips) body += para('התלושים מגיעים בערך ב-10 בחודש. הסכום יופיע אחרי שסגירת החודש תקרא אותם.');
    if (num(p.prev)) body += para(payLine(p.prevName, p.prev, p.sharePrev));
    body += para('זה הסכום שהחנות משלמת על השכר לפי התלושים, עם החלק של המעסיק. מי שמקבל תשלום בחשבונית לא בפנים.', 'dim') +
      para('מוצג רק סכום אחד לכל הצוות. שכר לפי שם של עובד לא מופיע במסך הזה.', 'dim') + (p.stale ? asOf(p.at, p.stale, s.now) : '');
    return row('pay', 'שכר', head, body, s, 'עלות השכר');
  }

  // ---------- 4. cards bought and sold ----------
  function cardsHtml(s) {
    var c = closedOf(s);
    if (!c) return '';
    var k = c.cards, head = (num(k.bought) ? 'נקנו ב-' + ils(k.bought) + (num(k.forms) ? ' (' + count(k.forms, 'טופס אחד', 'טפסים') + ')' : '') : late('הקנייה לא נקראה')) +
      '<br>' + (num(k.sold) ? 'בודדים נמכרו ב-' + ils(k.sold) : late('המכירה של הבודדים לא נקראה'));
    var body = table(['מה', esc(c.name), esc(c.prevName)], [['קנייה מלקוחות', ils(k.bought), ils(k.boughtPrev)], ['טפסי קנייה', whole(k.forms), whole(k.formsPrev)], ['בודדים שנמכרו', ils(k.sold), ils(k.soldPrev)]]) +
      para('קלף שנקנה נמכר בדרך כלל בחודשים שאחרי. לכן הקנייה והמכירה של אותו חודש הן לא אותם קלפים.', 'dim');
    return row('cards', 'קלפים', head, body, s);
  }

  // ---------- 5. what went up and what went down ----------
  function catsHtml(s) {
    var c = closedOf(s);
    if (!c) return '';
    if (c.catsError || !c.cats.length) return row('cats', 'מוצרים', late(esc(c.catsError || 'קבוצות המוצרים לא נקראו')), '', s, 'מה עלה ומה ירד');
    var by = c.cats.filter(function (x) { return num(x.prev); }).sort(function (a, b) { return (b.cur - b.prev) - (a.cur - a.prev); });
    var up = by.filter(function (x) { return x.cur > x.prev; }).slice(0, 2), down = by.filter(function (x) { return x.cur < x.prev; }).reverse().slice(0, 2);
    var names = function (l) { return l.map(function (x) { return esc(x.name); }).join(', '); };
    var head = !by.length ? dim('אין השוואה ל' + esc(c.prevName)) : (up.length ? 'עלו: ' + names(up) : 'אף קבוצה לא עלתה') + '<br>' + (down.length ? 'ירדו: ' + names(down) : 'אף קבוצה לא ירדה');
    var change = function (x) { if (!(x.prev > 0)) return '—'; var d = Math.round((x.cur / x.prev - 1) * 100); return d < 0 ? late(ltr(d + '%')) : ltr((d > 0 ? '+' : '') + d + '%'); };
    var body = table(['קבוצה', esc(c.name), esc(c.prevName), 'שינוי'], c.cats.slice().sort(function (a, b) { return b.cur - a.cur; }).map(function (x) { return [esc(x.name), ils(x.cur), ils(x.prev), change(x)]; })) +
      para('אלה קבוצות המוצרים של הדוח החודשי, לפי המכירות בקופה של ' + esc(c.name) + ' מול ' + esc(c.prevName) + '.', 'dim');
    return row('cats', 'מוצרים', head, body, s, 'מה עלה ומה ירד');
  }

  // ---------- 6. the groups ----------
  function groupsLine(g, p) { return count(g, 'קבוצה אחת', 'קבוצות') + ', ' + count(p, 'שחקן אחד', 'שחקנים'); }
  /** is the sum of the pay not whole? Money that belongs to no group may be of a group that closed or changed its guide, and its pay is then in no row. */
  function econPart(e) { return !!(e.noCost + e.noRate || e.other); }
  function econLate(e) { return e.expected ? late(esc(e.expected) + ' עוד לא נסגר בקבוצות') + ', לכן מוצג ' + esc(e.name) + '.' : ''; }
  /** income and the guides' pay per group in the last month that ended, as the groups' sheet has them. What the sheet does not know is said, never a zero. */
  function econHtml(e, s) {
    if (!e || e.off) return para('הכנסה ושכר לכל קבוצה עוד לא מחוברים למסך.', 'dim');
    if (e.error) return para(late(esc(e.error)));
    var holes = e.noCost + e.noRate, rows = e.groups.map(function (g) { return [esc(g.name), ils(g.income), ils(g.cost), num(g.cost) ? ils(g.income - g.cost) : '—']; });
    if (e.other) rows.push(['לא שויך לקבוצה', ils(e.other), '—', '—']);
    rows.push(['<b>הכול</b>', '<b>' + ils(e.income) + '</b>', '<b>' + ils(e.cost) + '</b>', '<b>' + (econPart(e) || !num(e.cost) ? '—' : ils(e.income - e.cost)) + '</b>']);
    return '<h3>' + esc(e.name) + ' לפי קבוצה</h3>' + (e.expected ? para(econLate(e)) : '') + table(['קבוצה', 'הכנסה', 'שכר מנחים', 'נשאר'], rows) +
      (e.noCost ? para(late(count(e.noCost, 'קבוצה אחת', 'קבוצות') + ' בלי שכר בגיליון') + '. המנחה במשכורת חודשית או שהשעות לא נרשמו.') : '') +
      (e.noRate ? para(late(count(e.noRate, 'קבוצה אחת', 'קבוצות') + ' בלי תעריף של מנחה') + '. השכר לא חושב.') : '') +
      (e.other ? para('בסכום שלא שויך יכולה להיות קבוצה שנסגרה או עברה למנחה אחר. השכר שלה לא נספר כאן.') : '') +
      (econPart(e) ? para('לכן הסכום של השכר ' + (holes ? '' : 'יכול להיות ') + 'חלקי ולא כתוב כמה נשאר בסך הכול.') : '') +
      para('הכנסה היא מה שחויב על ' + esc(e.name) + '. שכר מנחים הוא השעות שלהם לפי התעריף, בלי בונוס ובלי החלק של המעסיק. מקום וחומרים לא נספרו. בקבוצה שעברה למנחה אחר באמצע החודש השכר יכול להיות חלקי.', 'dim') +
      para('הועתק מגיליון הקבוצות' + (e.seen ? ', שהתעדכן ב-' + ltr(e.seen) : '') + '.', 'dim') + (e.stale ? asOf(e.at, e.stale, s.now) : '');
  }
  function groupsHtml(s) {
    var c = closedOf(s), w = s.srv && s.srv.way, e = s.srv && s.srv.econ, now = w && !w.error && w.groups ? w.groups : null, head = [], body = '';
    if (!c && !now && !e) return '';
    if (now && now.active) { head.push('<b>עכשיו: ' + groupsLine(now.active.groups, now.active.players) + '</b>'); body += para('פעילים עכשיו: ' + groupsLine(now.active.groups, now.active.players) + '.'); }
    if (now && now.last) body += para('בשבוע ' + ltr(dm(now.last.from) + '-' + dm(now.last.to)) + ' סומנה נוכחות ב-' + count(now.last.groups, 'קבוצה אחת', 'קבוצות') + ', ' + count(now.last.present, 'שחקן אחד', 'שחקנים') + '.');
    if (c && num(c.groups.groups) && num(c.groups.players)) {
      var g = c.groups, was = num(g.groupsPrev) && num(g.playersPrev) ? 'ב' + esc(c.prevName) + ': ' + groupsLine(g.groupsPrev, g.playersPrev) : '';
      head.push((now && now.active ? dim : String)('בסגירת ' + esc(c.name) + ': ' + groupsLine(g.groups, g.players)));
      body += para('בסגירת ' + esc(c.name) + ': ' + groupsLine(g.groups, g.players) + '.' + (was ? ' ' + was + '.' : ''));
    } else if (c) body += para(late('מספר הקבוצות בסגירת ' + esc(c.name) + ' לא נקרא'));
    if (!head.length) head.push(late('מספר הקבוצות לא נקרא'));
    if (e && num(e.income)) head.push(dim('ב' + esc(e.name) + ': הכנסה ' + ils(e.income) + (num(e.cost) ? ', שכר מנחים ' + ils(e.cost) + (econPart(e) ? ' (חלקי)' : '') : '')) + (e.expected ? '<br>' + econLate(e) : '') + staleMark(e, s));
    if (e && e.error) head.push(late(esc(e.error)));
    body += econHtml(e, s) + (w && w.at ? asOf(w.at, w.stale, s.now) : '');
    return row('groups', 'קבוצות', head.join('<br>'), body, s);
  }

  // ---------- 7. orders on the way ----------
  function wayHtml(s) {
    var w = s.srv && s.srv.way, g = gone(w, s, '');
    if (g !== null) return row('way', 'בדרך', w && w.error ? dim(esc(w.error)) : g, '', s, 'הזמנות בדרך');
    var d = w.deliv;
    if (!d) return row('way', 'בדרך', dim('ההזמנות לא נקראו בבנייה האחרונה של הלוח'), asOf(w.at, w.stale, s.now), s, 'הזמנות בדרך');
    var head = '<b>' + (d.open ? count(d.open, 'משלוח אחד בדרך', 'משלוחים בדרך') : 'אין משלוח בדרך') + '</b>' + (d.late ? ', ' + late(count(d.late, 'אחד באיחור', 'באיחור')) : '') + staleMark(w, s);
    var body = (d.items && d.items.length ? list(d.items.map(function (i) { return esc(i.title) + (i.meta ? ', ' + (i.late ? late(esc(i.meta)) : esc(i.meta)) : ''); })) : para('אין משלוח שמאחר או שצפוי השבוע.', 'dim')) +
      (d.open > 3 ? para('מוצגים שלושת הקרובים. הרשימה המלאה במשימות הספקים.', 'dim') : '') + asOf(w.at, w.stale, s.now);
    return row('way', 'בדרך', head, body, s, 'הזמנות בדרך');
  }

  // ---------- 8. what is not connected yet ----------
  var MISSING = [
    'עלות המוצרים מול ההכנסה והרווח של החנות. מחיר קנייה ידוע רק לחלק מהמוצרים.',
    'הוצאות חוץ משכר. הן לא רשומות באף מערכת של החנות.',
    'התראות מהמייל. צריך אישור של גוגל מבעל התיבה.',
    'אישור סגירת החודש מהמסך הזה. הוא עוד לא נבנה.',
    'שנה מול שנה לפי קבוצות מוצרים. לפי מקור ההכנסה ההשוואה כבר מוצגת בשורה "שנים".',
  ], NO_ECON = 'הכנסה ושכר לכל קבוצה. הם יופיעו אחרי עדכון של השרת.';
  function missingHtml(s) {
    var l = s.srv && !s.srv.econ ? MISSING.concat([NO_ECON]) : MISSING;
    return row('missing', 'חסר', dim(l.length + ' דברים עוד לא מחוברים למסך'), list(l), s, 'מה עוד לא מחובר');
  }

  function doorsHtml() {
    var D = [['./manage.html', 'מסך הניהול', 'היעד והמשימות שם'], ['./board.html', 'לוח הבקרה המלא', '']];
    return '<nav class="doors" aria-label="למסכים האחרים"><div class="doors-h"><h2>למסכים האחרים</h2>' + helpQ('doors', 'למסכים האחרים') + '</div>' + D.map(function (x) { return '<a href="' + x[0] + '"><span>' + x[1] + '</span>' + (x[2] ? dim(x[2]) : '') + '</a>'; }).join('') + '</nav>';
  }

  /** the whole screen. s: { now, today, srv, srvErr, ui: { open } } */
  function render(s) {
    return monthHtml(s) + '<div class="rows">' + closedHtml(s) + historyHtml(s) + payHtml(s) + cardsHtml(s) + catsHtml(s) + groupsHtml(s) + wayHtml(s) + missingHtml(s) + '</div>' + doorsHtml();
  }

  return { VERSION: VERSION, render: render, merge: merge, wall: wall, dow: dow, dm: dm, whenAt: whenAt, esc: esc, LET: LET, MISSING: MISSING };
});
