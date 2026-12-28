/* FREAK event card: every word and every sum of the screen (ev0.3, 23/12/2026). Pure: no network, no storage, no clock of its own.
 * event-page.js asks, keeps and sends, then hands one state object to render(). Runs in the page (window.FreakEvent) and under node (the tests).
 * Design: v4/features/ERP-FINISH/second/S2-EVENTCARD.md. */
(function (root) {
  'use strict';
  var LET = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
  var BIG_KINDS = ['דוכן', 'יריד שלנו', 'אירוע חיצוני'];

  // ---------- small helpers ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var F = null;
  /** a moment → the wall clock of Israel: { iso: 'yyyy-mm-dd', hm: 'HH:MM' } */
  function wall(ms) {
    if (!F) F = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    var p = {}; F.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    return { iso: p.year + '-' + p.month + '-' + p.day, hm: (p.hour === '24' ? '00' : p.hour) + ':' + p.minute };
  }
  function utc(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function add(iso, days) { var d = new Date(utc(iso) + days * 86400000); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function days(a, b) { return Math.round((utc(b) - utc(a)) / 86400000); }
  function dow(iso) { return new Date(utc(iso)).getUTCDay(); }
  function dm(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : ''; }
  /** a day, with its year only when it is not this year */
  function dmy(iso, today) { return dm(iso) + (today && iso.slice(0, 4) !== today.slice(0, 4) ? '/' + iso.slice(2, 4) : ''); }
  /** 'yyyy-mm-dd HH:MM[:SS]' → '26/10 09:40' */
  function stamp(s) { var m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(String(s || '')); return m ? dm(m[1]) + ' ' + m[2] : dm(String(s || '').slice(0, 10)); }
  /** minutes from a wall-clock stamp of Israel ('yyyy-mm-dd HH:MM') to a moment; summer or winter clock, the same count */
  function since(s, now) { var w = wall(now), m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(String(s || '')); return m ? (Date.parse(w.iso + 'T' + w.hm + ':00Z') - Date.parse(m[1] + 'T' + m[2] + ':00Z')) / 60000 : 0; }
  function whenAt(ms, now) { var a = wall(ms), b = wall(now); return (a.iso === b.iso ? '' : dm(a.iso) + ' ') + a.hm; }
  function nis(n) { return '₪' + Math.round(n).toLocaleString('en-US'); }
  function num(n) { return Number(n).toLocaleString('en-US'); }
  function tag(s) { if (!s) return ''; var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(16); }
  function norm(s) { return String(s || '').toLowerCase().replace(/[\u0591-\u05c7'"׳״]/g, '').replace(/\s+/g, ' ').trim(); }

  // ---------- the list ----------
  function range(e, today) { return dmy(e.date, today) + (e.toDate && e.toDate !== e.date ? ' עד ' + dmy(e.toDate, today) : ''); }
  /** the events to show: by the search when there is one; else what has a card, a stall or a big event (all of them with `all`); coming first, then the past from the newest */
  function pick(list, q, all, today) {
    var n = norm(q), out = (list || []).filter(function (e) {
      if (n) return norm(e.name).indexOf(n) >= 0 || norm(e.id).indexOf(n) >= 0 || norm(e.id).replace('e-', '').replace(/^0+/, '') === n;
      return all || e.card || e.whose === 'יש לנו דוכן' || BIG_KINDS.indexOf(e.kind) >= 0;
    });
    var coming = out.filter(function (e) { return e.toDate >= today; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var past = out.filter(function (e) { return e.toDate < today; }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
    return { coming: coming, past: past };
  }
  function near(e, today) {
    var d = days(today, e.date);
    if (e.toDate < today) { var p = days(e.toDate, today); return p === 1 ? 'הסתיים אתמול' : 'הסתיים לפני ' + p + ' ימים'; }
    return d <= 0 ? 'היום' : d === 1 ? 'מחר' : d === 2 ? 'מחרתיים' : 'בעוד ' + d + ' ימים';
  }
  /** a list with its title: on a computer a column beside the others, on a phone one under the other */
  function col(head, body) { return '<section class="col">' + head + '<div class="col-in">' + body + '</div></section>'; }
  function listHtml(S) {
    var L = S.list || {}, h = '<section class="pick">';
    if (!L.data) return h + (L.err ? '<p class="late">רשימת האירועים לא נקראה: ' + esc(L.err) + '.</p><div class="acts"><button type="button" class="quiet" data-act="reload">לנסות שוב</button></div>' : '<p class="wait">הרשימה נטענת…</p>') + '</section>';
    var p = pick(L.data.list, S.ui.q, S.ui.all, S.today), row = function (e) {
      return '<li><a class="ev" href="#' + esc(e.id) + '"><b>' + esc(e.name) + '</b><span class="dim">' + esc(range(e, S.today)) + (e.place ? ' · ' + esc(e.place) : '') + (e.kind ? ' · ' + esc(e.kind) : '') +
        ' · <span class="nb">' + esc(e.id) + '</span></span>' + (e.closed ? '<span class="chip">נסגר</span>' : e.card ? '<span class="chip on">יש כרטיס</span>' : '') + '</a></li>';
    };
    if (L.err) h += '<p class="late">' + esc(L.err) + '. מוצגת הרשימה מ-' + esc(whenAt(L.at, S.now)) + '.</p>';
    var nq = norm(S.ui.q), wait = nq && Array.isArray(L.data.fresh) ? L.data.fresh.filter(function (e) { return norm(e.name).indexOf(nq) >= 0; }) : [];
    if (wait.length) h += '<p class="wait">כבר נרשם ומחכה שרשימת האירועים תקלוט אותו: ' + wait.map(function (e) { return '<b>' + esc(e.name) + '</b> ' + esc(range(e, S.today)); }).join(', ') + '. לא צריך להוסיף שוב.</p>';
    if (!p.coming.length && !p.past.length && !wait.length) h += '<p class="dim">' + (norm(S.ui.q) ? 'לא נמצא אירוע בשם הזה.' : 'אין ברשימה דוכנים או אירועים גדולים. אפשר להראות את כל האירועים.') + '</p>';
    if (p.coming.length) h += col('<h3>מתקרבים</h3>', '<ul>' + p.coming.map(row).join('') + '</ul>');
    if (p.past.length) h += col('<h3>עברו</h3>', '<ul>' + p.past.map(row).join('') + '</ul>');
    if (!norm(S.ui.q)) h += '<div class="acts"><button type="button" class="quiet" data-act="all">' + (S.ui.all ? 'רק דוכנים ואירועים גדולים' : 'להראות את כל האירועים') + '</button></div>';
    if (L.data.canNew && !norm(S.ui.q)) h += newHtml(S);
    return h + '</section>';
  }
  /** what is wrong in a new event as it is typed, in words, or '' */
  function windowError(w) {
    return 'בחרו יום ראשון בין ' + dmy(w.from, w.to) + ' ל' + dmy(w.to, w.from) + '.';
  }
  function newBad(u, n, today) {
    if (String(u.name || '').replace(/\s+/g, ' ').trim().length < 2) return 'חסר שם לאירוע.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(u.date || '')) return 'חסר היום הראשון.';
    // Older list answers have no window. Use the same limits until the server supplies them.
    today = today || wall(Date.now()).iso;
    var w = n.window || { from: '2026-07-01', to: (Number(today.slice(0, 4)) + 1) + today.slice(4) };
    if (u.date < w.from || u.date > w.to) return windowError(w);
    if (u.toDate && u.toDate < u.date) return 'היום האחרון מוקדם מהיום הראשון.';
    if (u.toDate && days(u.date, u.toDate) > n.days) return 'אירוע נמשך עד ' + n.days + ' ימים. לבדוק את התאריכים.';
    return !u.place ? 'לבחור מקום.' : !u.kind ? 'לבחור סוג.' : '';
  }
  /** true when the new event's first day is before today */
  function newPast(u, today) {
    var d = u && u.date || '';
    return /^\d{4}-\d{2}-\d{2}$/.test(d) && /^\d{4}-\d{2}-\d{2}$/.test(today || '') && d < today;
  }
  /** the "new event" part of the list, for whoever may add one (the server says who): what waits for the events list, and the form */
  function newHtml(S) {
    var d = S.list.data, n = d.canNew, f = d.fresh, u = S.ui.nev || {}, q = '<button type="button" class="help-q" data-help="new" aria-label="עזרה: אירוע חדש">?</button>', head = '<div class="ui-t"><h3>אירוע חדש</h3>' + q + '</div>', h = '';
    if (f && f.error) h += '<p class="late">לשונית האירועים החדשים בגיליון השתנתה ולכן האירועים שמחכים לא מוצגים.</p>';
    else if (f && f.length) h += '<p class="dim">מחכים שרשימת האירועים תקלוט אותם:</p><ul class="lines">' + f.map(function (e) {
      return '<li><span><b>' + esc(e.name) + '</b> · ' + esc(range(e, S.today)) + ' · ' + esc(e.place) + ' · ' + esc(e.kind) + '</span><button type="button" class="quiet small" data-act="dropNew" data-id="' + esc(e.tapId) + '">לבטל</button></li>';
    }).join('') + '</ul>';
    if (!S.ui.newOpen) return col(head, h + '<div class="acts"><button type="button" class="quiet" data-act="newOpen">להוסיף אירוע חדש</button></div>');
    var sel = function (k, list) { return '<select data-new="' + k + '"><option value="">לבחור</option>' + list.map(function (v) { return '<option' + (u[k] === v ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') + '</select>'; };
    return col(head, h + '<label class="in col">שם האירוע<input type="text" data-new="name" maxlength="80" autocomplete="off" value="' + esc(u.name || '') + '"></label>' +
      '<label class="in col">היום הראשון<input type="date" data-new="date" value="' + esc(u.date || '') + '"></label>' +
      '<label class="in col">היום האחרון, רק אם האירוע נמשך יותר מיום<input type="date" data-new="toDate" value="' + esc(u.toDate || '') + '"></label>' +
      '<label class="in col">מקום' + sel('place', n.places) + '</label><label class="in col">סוג' + sel('kind', n.kinds) + '</label>' +
      '<p class="err" id="nErr" role="alert">' + esc(S.ui.newErr || '') + '</p><div class="acts"><button type="button" data-act="newSave"' + (S.busy.nev ? ' disabled' : '') + '>' + (S.busy.nev ? 'נשמר…' : 'לשמור אירוע חדש') + '</button>' +
      '<button type="button" class="quiet" data-act="newOpen">לסגור</button></div><p class="dim">רשימת האירועים קולטת את האירוע בריצה הבאה שלה ונותנת לו מספר. מאז הוא מופיע ברשימה "מתקרבים" ואפשר לפתוח לו כרטיס.</p>');
  }

  // ---------- the event's sales ----------
  // They come from the server already cut to what this person may see: { event, units, days: [{ day, units }], items: [{ key, id, barcode, name, qty }], fixed: { key: units ticked as taken off } },
  // and only for whoever has the money right also sales, revenue, avg, cash, card, other, returns, cats and the sums of each day. Nothing is cut here.
  /** what still has to come off in Caspit, by hand: per product how many were sold (a return to the shelf is already off), how many the till's own list has
   *  ticked as taken off, and what is left. A tick keeps the quantity it was made for: a product that sold again after it is open again for the difference.
   *  `over`: taken off and then returned to the shelf, so Caspit is short of it. What is left comes first. */
  function fix(rep) {
    if (!rep) return null;
    var o = { of: 0, done: 0, left: 0, leftItems: 0, over: 0, rows: [], none: !rep.days.length && !rep.items.length };   // none: the till holds nothing under this name, which is not "nothing was sold"
    rep.items.forEach(function (i) {
      var sold = Math.max(0, i.qty), off = rep.fixed[i.key] || 0, r = { name: i.name, code: i.id || '', barcode: i.barcode || '', sold: sold, off: off, left: Math.max(0, sold - off), over: Math.max(0, off - sold) };
      if (!sold && !off) return;
      if (sold) { o.of++; if (!r.left) o.done++; }
      if (r.left) { o.left += r.left; o.leftItems++; }
      o.over += r.over; o.rows.push(r);
    });
    var rank = function (r) { return r.left ? 0 : r.over ? 1 : 2; };
    o.rows = o.rows.map(function (r, n) { return [r, n]; }).sort(function (a, b) { return rank(a[0]) - rank(b[0]) || a[1] - b[1]; }).map(function (x) { return x[0]; });
    return o;
  }
  function units(n) { return n === 1 ? 'יחידה אחת' : num(n) + ' יחידות'; }
  function goodsLeft(f) { return units(f.left) + ' של ' + (f.leftItems === 1 ? 'מוצר אחד' : f.leftItems + ' מוצרים'); }
  function ended(S) { return S.today > S.card.data.ev.toDate; }
  /** the sales as far as they say something: after the event a till with no sales under its name says nothing (a phone may not have sent), so nothing is summed against it */
  function known(S) { var f = fix(S.rep); return f && f.none && ended(S) ? null : S.rep; }
  function dueLine(f) { return (f.left ? 'נשאר להוריד ' + goodsLeft(f) : '') + (f.left && f.over ? ', ' : '') + (f.over ? 'להחזיר ' + units(f.over) : ''); }
  var PHONES = 'בודקים שכל הטלפונים של הדוכן נשלחו: פותחים בכל אחד את קופת הדוכן כשיש קליטה ומחכים שהמכירות יישלחו.';
  function goodsLine(S) {
    var f = fix(S.rep);
    if (!f) return S.repErr ? '<span class="late">לא נקרא כרגע</span>' : 'נטען…';
    if (f.none) return ended(S) ? '<span class="late">עוד לא נמצאו מכירות</span>' : 'עוד לא נמכר דבר';
    if (!f.rows.length) return 'אין מה להוריד';
    return f.left || f.over ? '<span class="late">' + dueLine(f) + '</span>' : '<span class="ok">הכול סומן כהורד</span>';
  }
  /** product by product: sold, ticked as taken off, left to take off */
  function goodsTable(rows) {
    return '<table class="sum goods"><thead><tr><th>מוצר</th><th>נמכר</th><th>סומן שהורד</th><th>נשאר להוריד</th></tr></thead><tbody>' + rows.map(function (r) {
      return '<tr><td>' + esc(r.name) + '<span class="dim">' + (r.code ? 'קוד ' + esc(r.code) : 'בלי קוד, מחפשים בכספית לפי השם') + '</span></td><td>' + num(r.sold) + '</td><td>' + num(r.off) + '</td><td>' +
        (r.left ? '<b class="late">' + num(r.left) + '</b>' : r.over ? '<span class="late">להחזיר ' + num(r.over) + '</span>' : '<span class="ok">0</span>') + '</td></tr>';
    }).join('') + '</tbody></table>';
  }
  function goodsHtml(c, S) {
    var f = fix(S.rep), h = '';
    if (!f) return '<p class="' + (S.repErr ? 'late' : 'wait') + '">' + (S.repErr ? esc(S.repErr) + '. הרשימה לא מוצגת.' : 'המכירות נטענות…') + '</p>' + (S.repErr ? '<div class="acts"><button type="button" class="quiet" data-act="reload">לנסות שוב</button></div>' : '');
    if (S.repErr) h += '<p class="late">' + esc(S.repErr) + '. מוצגת הרשימה האחרונה שנקראה.</p>';
    if (f.none && ended(S)) return h + '<p class="late">עוד לא נמצאו מכירות של האירוע הזה בקופת הדוכן.</p><p>' + PHONES + ' אחר כך לוחצים כאן "רענון".</p><p class="dim">אם באמת לא נמכר דבר, מנהל מסמן את בדיקת המלאי בשורה "סגירה".</p>';
    if (!f.rows.length) return h + '<p class="dim">' + (f.none ? 'עוד לא נמכר דבר בדוכן, אז' : 'כל מה שנמכר חזר למדף, אז') + ' אין מה להוריד בכספית.</p>';
    var open = f.rows.filter(function (r) { return r.left || r.over; }), done = f.rows.filter(function (r) { return !r.left && !r.over; });
    h += '<p>' + (f.left ? 'נמכרו בדוכן ועוד לא סומנו כהורדו בכספית: <b>' + goodsLeft(f) + '</b>.' : f.over ? 'אין מה להוריד בכספית.' : '<span class="ok">כל מה שנמכר בדוכן כבר סומן כהורד בכספית.</span>') + '</p>';
    if (f.left) h += '<ol class="how"><li>מורידים כל מוצר בכספית ביד. המסך הזה לא משנה שם כלום.</li><li>מסמנים אותו <a class="link" href="' + tillLink(c, 'off') + '">ברשימת ההורדה בקופת הדוכן</a>.</li><li>חוזרים לכאן ולוחצים "רענון".</li></ol>';
    if (open.length) h += goodsTable(open);
    if (f.over) h += '<p class="late">"להחזיר": המוצר כבר הורד בכספית ואז הקונה החזיר אותו. מחזירים את הכמות בכספית ביד. אחר כך מבטלים את הסימון בקופת הדוכן ומסמנים שוב.</p>';
    if (done.length) h += open.length ? '<details class="sub" data-row="gdone"' + (S.ui.open.gdone ? ' open' : '') + '><summary>' + (done.length === 1 ? 'מוצר אחד שכבר סומן' : done.length + ' מוצרים שכבר סומנו') + '</summary>' + goodsTable(done) + '</details>' : goodsTable(done);
    return h + '<p class="dim">נקרא מקופת הדוכן ב-' + esc(whenAt(S.repAt, S.now)) + '.</p>';
  }

  // ---------- boxes ----------
  function itemKey(l) { return l.code ? 'c:' + l.code : l.barcode ? 'b:' + l.barcode : 'n:' + norm(l.name); }
  /** the saved lines and the ones still on the phone → per item: out, back, sold (from the till, when it was read), missing = out − sold − back.
   *  `began`: something was written as back. `loose`: sold in the till and never written as out. */
  function boxSums(lines, pending, rep) {
    var by = {}, order = [], off = {}, began = false;
    (pending || []).forEach(function (p) { if (p.dir === 'cancel') off[p.cancels] = true; });
    (lines || []).concat((pending || []).filter(function (p) { return p.dir !== 'cancel'; })).forEach(function (l) {
      if (l.off || off[l.tapId]) return;
      var k = itemKey(l), o = by[k];
      if (!o) { o = by[k] = { key: k, name: l.name, code: l.code || '', barcode: l.barcode || '', out: 0, back: 0, sold: null }; order.push(o); }
      if (l.dir === 'out') o.out += l.qty; else { o.back += l.qty; began = true; }
    });
    var loose = [];
    if (rep) {
      order.forEach(function (o) { o.sold = 0; });
      rep.items.forEach(function (i) {
        if (!(i.qty > 0)) return;
        var o = (i.id && by['c:' + i.id]) || (i.barcode && by['b:' + i.barcode]) || by['n:' + norm(i.name)];
        if (o) o.sold += i.qty; else loose.push({ name: i.name, qty: i.qty });
      });
    }
    var t = { out: 0, back: 0, missing: 0, over: 0 };
    order.forEach(function (o) { o.missing = o.sold === null ? null : o.out - o.sold - o.back; t.out += o.out; t.back += o.back; if (began && o.missing > 0) t.missing += o.missing; if (began && o.missing < 0) t.over -= o.missing; });
    return { items: order, began: began, loose: loose, total: t, sold: !!rep };
  }
  /** the names of the boxes in use, in the order they were first written; "ארגז 1" when there is none */
  function boxNames(lines, pending, extra) {
    var seen = {}, out = [];
    (lines || []).concat(pending || []).forEach(function (l) { if (l.box && !seen[l.box]) { seen[l.box] = true; out.push(l.box); } });
    (extra || []).forEach(function (b) { if (b && !seen[b]) { seen[b] = true; out.push(b); } });
    return out.length ? out : ['ארגז 1'];
  }
  /** the till's catalog rows ([barcode, code, name, ...]) that fit what was typed: a whole barcode or code first, then names that hold every word */
  function find(rows, q, max) {
    var n = norm(q), out = [];
    if (n.length < 2 || !rows) return out;
    var words = n.split(' ');
    for (var i = 0; i < rows.length && out.length < (max || 8); i++) { var r = rows[i]; if (String(r[0]) === n || String(r[1]).toLowerCase() === n) out.push(r); }
    for (var j = 0; j < rows.length && out.length < (max || 8); j++) {
      var x = rows[j], name = norm(x[2]);
      if (out.indexOf(x) < 0 && words.every(function (w) { return name.indexOf(w) >= 0; })) out.push(x);
    }
    return out;
  }

  // ---------- the event before ----------
  function change(cur, prev) { if (!prev) return cur ? 'לא היה' : ''; var p = Math.round((cur - prev) / prev * 100); return p === 0 ? 'אותו דבר' : Math.abs(p) + '% ' + (p > 0 ? 'יותר' : 'פחות'); }
  /** two summaries → the lines of the comparison: [label, before, now, the change]. Sums only with `money`. */
  function compare(cur, prev, money) {
    var rows = [], line = function (label, a, b, f) { rows.push([label, f(a), f(b), change(b, a)]); };
    if (money) { line('הכנסות', prev.revenue, cur.revenue, nis); line('מכירות', prev.sales, cur.sales, num); }
    line('יחידות', prev.units, cur.units, num);
    if (money) { line('מכירה ממוצעת', prev.avg, cur.avg, nis); line('מזומן', prev.cash, cur.cash, nis); line('אשראי', prev.card, cur.card, nis); }
    line('ימים עם מכירות', prev.days.length, cur.days.length, num);
    var cats = [];
    if (money) {
      var by = {};
      (prev.cats || []).forEach(function (c) { by[c.name] = { name: c.name, a: c.revenue, b: 0 }; });
      (cur.cats || []).forEach(function (c) { (by[c.name] = by[c.name] || { name: c.name, a: 0, b: 0 }).b = c.revenue; });
      cats = Object.keys(by).map(function (k) { return by[k]; }).filter(function (c) { return Math.round(c.a) !== Math.round(c.b); })
        .sort(function (x, y) { return Math.abs(y.b - y.a) - Math.abs(x.b - x.a); }).slice(0, 5).map(function (c) { return [c.name, nis(c.a), nis(c.b), change(c.b, c.a)]; });
    }
    return { rows: rows, cats: cats };
  }

  // ---------- the card ----------
  function toLabel(to, S) {
    var m = /^(פתיחה|סגירה|משמרת):(\d{4}-\d{2}-\d{2})$/.exec(to || '');
    if (m) return (m[1] === 'משמרת' ? 'המשמרת של ' : m[1] === 'פתיחה' ? 'מי שפותח ב-' : 'מי שסוגר ב-') + dm(m[2]);
    var p = (S.people || []).filter(function (x) { return x.id === to; })[0];
    return p ? p.short : to || '';
  }
  /** who a task can go to: the shift, the opener and the closer of its day, then the people of the schedule when this phone has them. A social task (MGT-30) goes to a person only. */
  function toOptions(t, S, chosen) {
    var o = [['', 'לבחור']].concat((t.social ? [] : ['משמרת', 'פתיחה', 'סגירה']).map(function (r) { var v = r + ':' + t.due; return [v, toLabel(v, S)]; }));
    (S.people || []).forEach(function (p) { o.push([p.id, p.short]); });
    if (chosen && !o.some(function (x) { return x[0] === chosen; })) o.push([chosen, toLabel(chosen, S)]);
    return o.map(function (x) { return '<option value="' + esc(x[0]) + '"' + (x[0] === chosen ? ' selected' : '') + '>' + esc(x[1]) + '</option>'; }).join('');
  }
  /** who a task is proposed to: what the person chose here, else the server's proposal (none after a refusal: it is chosen again) */
  function toOf(t, S) { return S.ui.to[t.key] === undefined ? (t.req ? '' : t.kept ? t.kept.to : t.to) : S.ui.to[t.key]; }
  /** the day of a social task: what the person chose here, else the server's proposal */
  function dueOf(t, S) { return (S.ui.due && S.ui.due[t.key]) || t.due; }
  /** a task that can still be confirmed: never asked, or refused by the schedule. One whose day is far is confirmed once and then waits for its day. */
  function askable(t) { return (!t.req || t.req.st === 'refused') && !t.past && t.asked && !(t.kept && t.waits); }
  function taskState(t, S) {
    var q = t.req;
    if (!q || q.st === 'refused') {
      var why = q ? '<span class="late">הסידור לא קיבל: ' + esc(String(q.result).replace(/^נדחתה:\s*/, '')) + '. אפשר לבחור מחדש ולפתוח שוב.</span> ' : '';
      if (t.past) return why + 'האירוע כבר התחיל, לכן המשימה הזאת לא נפתחת.';
      if (t.kept && t.waits) return why + '<span class="ok">אושרה ' + stamp(t.kept.at) + ' עבור ' + esc(toLabel(t.kept.to, S)) + (t.social ? ', עד ' + dmy(t.due, S.today) : '') + '.</span> היא תיפתח לבד בסידור ב-' + dmy(t.from, S.today) + '.';
      if (t.waits && dueOf(t, S) !== t.due) return why;     // another day was chosen here: when it opens is said after the confirming
      if (t.waits) return why + 'הסידור מקבל משימות עד 60 יום קדימה. מאשרים עכשיו והיא תיפתח לבד ב-' + dmy(t.from, S.today) + '.';
      if (t.kept) return why + 'אושרה מראש והתאריך שלה הגיע. היא נפתחת לבד פעם ביום. אפשר גם לפתוח אותה עכשיו.';
      return why;
    }
    if (q.st === 'wait') return 'נשלחה לסידור ' + stamp(q.at) + ' ועוד לא נקלטה.' + (since(q.at, S.now) > 20 ? ' <span class="late">אם זה נמשך, לבדוק שבקשות המשימות בסידור פועלות.</span>' : '');
    if (q.st === 'open') return 'פתוחה אצל ' + esc(toLabel(q.to, S)) + ', עד ' + dm(q.due) + '.';
    if (q.st === 'done') return '<span class="ok">בוצעה ' + stamp(q.closedAt) + '.</span>';
    return (t.social ? 'נסגרה בלי ביצוע: ' : '') + esc(q.state) + ' ' + stamp(q.closedAt) + (q.reason ? ': ' + esc(q.reason) : '') + '.';
  }
  function tasksOf(c) { return Array.isArray(c.tasks) ? c.tasks : []; }
  function tasksLine(c) {
    if (c.tasks && c.tasks.error) return '<span class="late">' + esc(c.tasks.error) + '</span>';
    var l = tasksOf(c), n = { open: 0, done: 0, shut: 0, todo: 0, kept: 0 };
    l.forEach(function (t) { var s = t.req ? t.req.st : ''; if (s === 'wait' || s === 'open') n.open++; else if (s === 'done') n.done++; else if (s === 'closed') n.shut++; else if (t.kept && t.waits) n.kept++; else if (askable(t)) n.todo++; });
    if (!l.length) return c.saved ? 'אין משימות למאפיינים האלה' : 'אחרי שמירת המאפיינים';
    var out = [];
    if (n.open) out.push(n.open === 1 ? 'אחת פתוחה' : n.open + ' פתוחות');
    if (n.done) out.push(n.done === 1 ? 'אחת בוצעה' : n.done + ' בוצעו');
    if (n.shut) out.push(n.shut === 1 ? 'אחת נסגרה בלי ביצוע' : n.shut + ' נסגרו בלי ביצוע');
    if (n.kept) out.push(n.kept === 1 ? 'אחת מחכה לתאריך שלה' : n.kept + ' מחכות לתאריך שלהן');
    if (n.todo) out.push(n.todo === 1 ? 'אחת עוד לא נפתחה' : n.todo + ' עוד לא נפתחו');
    return out.join(', ') || 'אין משימות פתוחות';
  }
  function tasksHtml(c, S) {
    if (c.tasks && c.tasks.error) return '<p class="late">' + esc(c.tasks.error) + '.</p>';
    var l = tasksOf(c), edit = c.can.edit && !c.closed, h = '', n = 0;
    if (!l.length) return '<p class="dim">' + (c.saved ? 'המאפיינים שנבחרו לא פותחים משימות.' : 'המשימות מוצעות לפי המאפיינים. קודם שומרים מאפיינים.') + '</p>';
    if (!c.saved) h += '<p class="dim">אלה המשימות שיוצעו. כדי לפתוח אותן קודם שומרים מאפיינים.</p>';
    ['before', 'after'].forEach(function (w) {
      var part = l.filter(function (t) { return t.when === w; });
      if (!part.length) return;
      h += '<h3>' + (w === 'before' ? 'לפני האירוע' : 'אחרי האירוע') + '</h3>';
      part.forEach(function (t) {
        var can = edit && c.saved && askable(t), on = can && S.ui.pick[t.key] !== false, to = toOf(t, S);
        if (on) n++;
        h += '<div class="t" data-task="' + esc(t.key) + '">' + (can ? '<label class="tick"><input type="checkbox" data-pick="' + esc(t.key) + '"' + (on ? ' checked' : '') + '><span>' + esc(t.text) + '</span></label>' : '<p>' + esc(t.text) + '</p>') +
          '<p class="dim">' + (can && !t.social ? 'עד ' + dm(t.due) + '. ' : '') + taskState(t, S) + '</p>' +
          (can && t.social ? '<div class="in two">' : '') + (can ? '<label class="in' + (on && !to && S.ui.taskErr ? ' miss' : '') + '">למי<select data-to="' + esc(t.key) + '">' + toOptions(t, S, to) + '</select></label>' : '') +
          (can && t.social ? '<label class="in">עד<input type="date" data-due="' + esc(t.key) + '" min="' + esc(c.today) + '" max="' + esc(c.ev.date) + '" value="' + esc(dueOf(t, S)) + '"></label></div>' : '') + '</div>';
      });
    });
    if (edit && c.saved) {
      if (!S.people) h += '<p class="dim">' + (S.schedKey ? 'רשימת העובדים לא נטענה, לכן אפשר לבחור רק משמרת.' : 'כדי לבחור עובד בשם נכנסים פעם אחת לסידור בטלפון הזה. בלי זה בוחרים משמרת.') +
        (l.some(function (t) { return t.social && askable(t); }) ? ' טקסט וגרפיקה אפשר לתת רק לעובד בשם. אם אין את מי לבחור, מורידים מהם את הסימון.' : '') + '</p>';
      if (n) h += '<p class="err" id="tErr" role="alert">' + esc(S.ui.taskErr || '') + '</p><div class="acts"><button type="button" data-act="ask"' + (S.busy.tasks ? ' disabled' : '') + '>' + (S.busy.tasks ? 'נשלח…' : 'לפתוח את המשימות המסומנות') + '</button></div>';
    }
    return h;
  }

  function featHtml(c, S) {
    var edit = c.can.edit && !c.closed, draft = S.ui.feat || c.features, h = '';
    if (!c.saved) h += '<p class="dim">' + (edit ? 'זו הצעה לפי רשימת האירועים. בודקים, מתקנים ולוחצים "לשמור מאפיינים".' : 'המאפיינים עוד לא אושרו על ידי מנהל.') + '</p>';
    h += '<div class="chips">' + c.featureList.map(function (f) {
      var on = draft.indexOf(f.id) >= 0;
      return edit ? '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="feat" data-id="' + esc(f.id) + '" aria-pressed="' + on + '">' + esc(f.name) + '</button>' : on ? '<span class="chip on">' + esc(f.name) + '</span>' : '';
    }).join('') + '</div>';
    if (edit) {
      var dirty = !c.saved || draft.slice().sort().join() !== c.features.slice().sort().join(), wait = S.pending.features;
      h += '<p class="dim">המאפיינים קובעים אילו משימות יוצעו ואילו בדיקות יהיו בסגירה.</p><div class="acts"><button type="button" data-act="saveFeat"' + (dirty && (!wait || wait.refused) ? '' : ' disabled') + '>לשמור מאפיינים</button>' +
        (wait ? '<span class="wait">' + (wait.refused ? 'לא נשמר: ' + esc(wait.refused) : 'עוד לא נשמר, יישלח כשתהיה קליטה') + '</span>' : '') + '</div>';
    } else if (c.closed && c.can.edit) h += '<p class="dim">האירוע נסגר, לכן המאפיינים לא משתנים.</p>';
    return h;
  }

  /** the till's report, open on this event; at = 'off' goes to the list of what to take off */
  function tillLink(c, at) { return './report.html#event=' + encodeURIComponent(c.ev.tillName) + (at ? '&at=' + at : ''); }
  function boxesLine(c, S) {
    if (c.boxes && c.boxes.error) return '<span class="late">' + esc(c.boxes.error) + '</span>';
    var b = boxSums(c.boxes, S.pendingBox, known(S)), t = b.total, wait = (S.pendingBox || []).length;
    if (!b.items.length) return 'הרשימה ריקה';
    return 'יצא ' + num(t.out) + (b.began ? ', חזר ' + num(t.back) + (b.sold ? t.missing ? ', <span class="late">חסר ' + num(t.missing) + '</span>' : ', לא חסר כלום' : '') : '') + (wait ? ', <span class="wait">' + (wait === 1 ? 'שורה אחת עוד לא נשמרה' : wait + ' שורות עוד לא נשמרו') + '</span>' : '');
  }
  function boxTable(b) {
    var h = '';
    h += '<table class="sum"><thead><tr><th>פריט</th><th>יצא</th>' + (b.sold ? '<th>נמכר</th>' : '') + '<th>חזר</th>' + (b.sold ? '<th>חסר</th>' : '') + '</tr></thead><tbody>' + b.items.map(function (o) {
      var m = b.began && o.missing ? o.missing : 0;
      return '<tr><td>' + esc(o.name) + '</td><td>' + num(o.out) + '</td>' + (b.sold ? '<td>' + num(o.sold) + '</td>' : '') + '<td>' + (b.began ? num(o.back) : '') + '</td>' +
        (b.sold ? '<td' + (m ? ' class="late"' : '') + '>' + (!b.began ? '' : m > 0 ? num(m) : m < 0 ? 'עודף ' + num(-m) : '0') + '</td>' : '') + '</tr>';
    }).join('') + '</tbody></table>';
    return h;
  }
  function boxesHtml(c, S) {
    if (c.boxes && c.boxes.error) return '<p class="late">' + esc(c.boxes.error) + '.</p>';
    var pend = S.pendingBox || [], b = boxSums(c.boxes, pend, known(S)), h = '', off = {};
    pend.forEach(function (p) { if (p.dir === 'cancel') off[p.cancels] = p; });
    if (!c.can.box) h += '<p class="dim">את הרשימה ממלא צוות החנות. כאן רק רואים אותה.</p>';
    if (!b.items.length) return h + '<p class="dim">עוד לא נרשם פריט.' + (c.can.box ? ' לוחצים "להוסיף לרשימת הארגזים".' : '') + '</p>';
    if (!b.sold) h += '<p class="dim">' + (c.ev.tillName ? esc(S.repErr || (S.rep ? 'עוד לא נמצאו מכירות בקופת הדוכן' : 'המכירות מקופת הדוכן עוד לא נקראו')) + ', לכן אין עמודה של מה שנמכר.' : 'האירוע עוד לא נפתח בקופת הדוכן, לכן אין עמודה של מה שנמכר.') + '</p>';
    h += boxTable(b);
    if (b.sold && b.began && b.total.missing > 0) {
      var ct = tasksOf(c).filter(function (t) { return t.key === 'count'; })[0];
      h += '<p class="late">' + (b.total.missing === 1 ? 'חסרה יחידה אחת' : 'חסרות ' + num(b.total.missing) + ' יחידות') + '. ' + (ct && ct.req ? 'משימת ספירה כבר נשלחה לסידור.' :
        'משימת ספירה נפתחת לבד בסידור ביום שאחרי שמסמנים בסגירה "הסחורה במקום ורשום מה חזר". היא נפתחת גם בסגירת האירוע.') + '</p>';
    }
    if (b.sold && !b.began) h += '<p class="dim">"חסר" יופיע אחרי שרושמים מה חזר.</p>';
    if (b.loose.length) h += '<p class="late">נמכרו ולא נרשמו ביציאה: ' + b.loose.map(function (x) { return esc(x.name) + ' (' + num(x.qty) + ')'; }).join(', ') + '.</p>';
    boxNames(c.boxes, pend).forEach(function (name) {
      var mine = (c.boxes || []).concat(pend.filter(function (p) { return p.dir !== 'cancel'; })).filter(function (l) { return l.box === name; });
      h += '<h3>' + esc(name) + '</h3>' + (mine.some(function (l) { return l.dir === 'out' && !l.off && !off[l.tapId]; }) ? '<div class="acts"><button type="button" class="quiet small" data-act="printBox" data-id="' + esc(name) + '">להדפיס דף לארגז</button></div>' : '') +
        '<ul class="lines">' + mine.map(function (l) {
        var p = pend.indexOf(l) >= 0, gone = l.off || off[l.tapId];
        return '<li' + (gone ? ' class="off"' : '') + '><span>' + num(l.qty) + ' × ' + esc(l.name) + ' · ' + (l.dir === 'out' ? 'יצא' : 'חזר') + (l.at ? ' · ' + stamp(l.at) : '') +
          (p ? l.refused ? ' · <span class="late">לא נשמר: ' + esc(l.refused) + '</span>' : ' · <span class="wait">עוד לא נשמר</span>' : gone ? ' · בוטלה' + (off[l.tapId] ? ', עוד לא נשמר' : '') : '') + '</span>' +
          (c.can.box && !gone && !(p && l.refused) ? '<button type="button" class="quiet small" data-act="' + (p ? 'dropLine' : 'cancelLine') + '" data-id="' + esc(l.tapId) + '">לבטל שורה</button>' : p && l.refused ? '<button type="button" class="quiet small" data-act="dropLine" data-id="' + esc(l.tapId) + '">להסיר</button>' : '') + '</li>';
      }).join('') + '</ul>';
    });
    return h;
  }

  /** the checks as the page knows them: a tick or a finished task. The stock goes by the till once it was read: open while units are left or have to go back (`due`), whoever
   *  ticked or finished it; closed when every sold unit is ticked there; and with no sales found (`none`) only a person's tick on the card closes it */
  function checksOf(c, S) {
    if (!Array.isArray(c.checks)) return [];
    var f = fix(S.rep), list = c.checks, pay = S.rep && S.rep.pay;
    // the till holds payments typed "other" and nobody ticked their check yet: the check joins the card's own (its name is the server's)
    if (pay && pay.check && !list.some(function (k) { return k.id === 'other'; })) list = list.concat([{ id: 'other', name: pay.check, on: false, byTask: false, taskAt: '', at: '' }]);
    // units left to take off bring the stock's check also to a card whose features do not ask for it
    if (f && (f.left || f.over) && S.rep.stockCheck && !list.some(function (k) { return k.id === 'stock'; })) list = list.concat([{ id: 'stock', name: S.rep.stockCheck, on: false, byTask: false, taskAt: '', at: '' }]);
    return list.map(function (k) {
      var p = S.pending['check:' + k.id], on = p ? p.value.on : k.on, g = k.id === 'stock' ? f : null, due = !!g && (g.left > 0 || g.over > 0), none = !!g && g.none, till = !!g && !due && !none;
      return { id: k.id, name: k.name, on: on, byTask: k.byTask, taskAt: k.taskAt, at: k.at, till: till, due: due ? dueLine(g) : '', none: none, done: due ? false : none ? on : on || k.byTask || till, wait: !!p, refused: p && p.refused };
    });
  }
  function closeLine(c, S) {
    if (c.closed) return 'נסגר ב-' + stamp(c.closed.at);
    if (c.checks && c.checks.error) return '<span class="late">' + esc(c.checks.error) + '</span>';
    var k = checksOf(c, S), d = k.filter(function (x) { return x.done; }).length;
    return k.length ? d + ' מתוך ' + k.length + ' בדיקות' : 'אין בדיקות לאירוע בלי דוכן';
  }
  function salesLine(r, m) {
    return !r.days.length ? 'עוד לא נמצאו מכירות של האירוע הזה בקופת הדוכן.' : m ? num(r.sales) + ' מכירות, ' + num(r.units) + ' יחידות. הכנסות ' + nis(r.revenue) + ': מזומן ' + nis(r.cash) + ', אשראי ' + nis(r.card) + (r.other ? ', אחר ' + nis(r.other) : '') + '.' : 'נמכרו ' + num(r.units) + ' יחידות.';
  }
  function nSales(n) { return n === 1 ? 'מכירה אחת' : num(n) + ' מכירות'; }
  /** a sum that is checked against another: with its agorot when it has any */
  function nis2(n) { return Math.abs(n - Math.round(n)) < 0.005 ? nis(n) : '₪' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  /** all the money of the event by the place it is checked against: cash, card, and what was typed "other" by the seller's own note. The three against the total;
   *  a swap brought goods and no money, and is said so. Only for whoever was sent the sums (r.pay comes with them). */
  function payHtml(r) {
    var p = r.pay, n = 0, swap = 0;
    var h = '<h3>לאן נכנס הכסף</h3><ul class="pay"><li>מזומן ' + nis2(r.cash) + '. נבדק מול המזומן שנכנס לקופה כפריט כנס.</li><li>אשראי ' + nis2(r.card) + '. נבדק מול דוח המסופון.</li>';
    if (!p.lines.length && !p.rest) h += '<li>אחר ' + nis2(r.other) + '. לא היו תשלומים כאלה.</li>';
    else {
      p.lines.forEach(function (l) { n += l.sales; if (l.kind === 'swap') swap += l.sum; });
      h += '<li>אחר ' + nis2(r.other) + ', ' + nSales(n) + '. נבדק מול המקום שאליו כל תשלום נכנס:<ul>' + p.lines.map(function (l) {
        return '<li>' + (l.note ? '"' + esc(l.note) + '"' : 'בלי הערה') + ': ' + nSales(l.sales) + ', ' + nis2(l.sum) + '.' +
          (l.kind === 'swap' ? ' החלפה: נכנסה סחורה ולא כסף.' : l.kind === 'unknown' ? ' <span class="late">' + (l.note ? 'המסך לא יודע איזה תשלום זה.' : 'המוכר לא כתב איך שולם.') + ' בודקים מה נכנס ולאן.</span>' : '') + '</li>';
      }).join('') + (p.rest ? '<li>הוחזרו ' + nis2(Math.abs(p.rest)) + ' ב"אחר" על מכירות שלא שולמו ב"אחר". הסכום כבר ירד מה"אחר" שלמעלה.</li>' : '') + '</ul></li>';
    }
    h += '</ul>';
    if (swap > 0) h += '<p>מתוך ה"אחר", ' + nis2(swap) + ' הם החלפות. זה לא כסף שחסר.</p>';
    return h + (Math.abs(p.gap) < 0.005 ? '<p class="ok">מזומן, אשראי ואחר יחד: ' + nis2(p.paid) + '. זה סך ההכנסות.</p>'
      : '<p class="late">מזומן, אשראי ואחר יחד: ' + nis2(p.paid) + '. סך ההכנסות: ' + nis2(r.revenue) + '. הפרש של ' + nis2(Math.abs(p.gap)) + ' שצריך לברר.</p>');
  }
  function salesRow(c, S) {
    var r = S.rep;
    if (!r) return S.repErr ? '<span class="late">לא נקרא כרגע</span>' : 'נטען…';
    return !r.days.length ? 'עוד אין מכירות' : c.can.money ? nis(r.revenue) + ', ' + units(r.units) : units(r.units);
  }
  function salesHtml(c, S) {
    var r = S.rep, h = '', m = c.can.money;
    if (!c.ev.tillName) h += '<p class="dim">האירוע עוד לא נפתח בקופת הדוכן, לכן אין סיכום.</p>';
    else if (!r) h += '<p class="' + (S.repErr ? 'late' : 'wait') + '">' + (S.repErr ? esc(S.repErr) + '. הסיכום לא מוצג.' : 'הסיכום נטען…') + '</p>' + (S.repErr ? '<div class="acts"><button type="button" class="quiet" data-act="reload">לנסות שוב</button></div>' : '');
    else {
      if (S.repErr) h += '<p class="late">' + esc(S.repErr) + '. מוצג הסיכום האחרון שנקרא.</p>';
      h += '<p>' + salesLine(r, m) + '</p>';
      h += '<p class="dim">נקרא מקופת הדוכן ב-' + esc(whenAt(S.repAt, S.now)) + '. "רענון" קורא שוב.</p>' + (m ? '<p><a class="link" href="' + tillLink(c, '') + '">לסיכום המלא בקופת הדוכן</a></p>' : '');
      if (m && r.pay && known(S)) h += payHtml(r);
      if (m) {
        h += '<h3>אשראי לסגירת החודש</h3>';
        if (!c.money || c.money.error) h += '<p class="late">' + esc((c.money && c.money.error) || 'הגיליון של קופת הדוכן לא נקרא') + '. ההשוואה לא מוצגת.</p>';
        else {
          var same = Math.abs(c.money.card - r.card) < 0.5;
          h += '<p>לפי הסיכום: ' + nis(r.card) + '. בגיליון שסגירת החודש קוראת, בימי האירוע: ' + nis(c.money.card) + '. ' +
            (same ? '<span class="ok">הסכומים זהים.</span>' : '<span class="late">הסכומים שונים. בודקים אם היה דוכן נוסף באותם ימים או מכירה שנרשמה ביום אחר.</span>') + '</p>';
        }
      }
    }
    return h + '<div class="acts"><button type="button" class="quiet" data-act="printSum">להדפיס סיכום</button></div>';
  }
  function closeHtml(c, S) {
    var h = '';
    if (c.checks && c.checks.error) return h + '<p class="late">' + esc(c.checks.error) + '.</p>';
    var k = checksOf(c, S), open = k.filter(function (x) { return !x.done; });
    if (k.length) h += k.map(function (x) {
      var how = x.wait ? '<span class="wait">' + (x.refused ? 'לא נשמר: ' + esc(x.refused) : 'עוד לא נשמר') + '</span>' : x.on ? '<span' + (x.done ? ' class="ok"' : '') + '>סומן ' + stamp(x.at) + '</span>' : x.byTask ? '<span' + (x.done ? ' class="ok"' : '') + '>המשימה בוצעה ' + stamp(x.taskAt) + '</span>' : x.till ? '<span class="ok">לא נשאר מה להוריד לפי קופת הדוכן</span>' : 'פתוח';
      if (x.due) how += '. <span class="late">לפי קופת הדוכן ' + x.due + '</span>'; else if (x.none && !x.done && ended(S)) how += '. <span class="late">עוד לא נמצאו מכירות בקופת הדוכן</span>';
      return '<div class="t" data-check="' + esc(x.id) + '"><p>' + esc(x.name) + '</p><p class="dim">' + how + '</p>' +
        (c.can.edit && (!x.wait || x.refused) ? '<div class="acts">' + (x.due ? '<button type="button" class="quiet" data-act="go" data-id="goods">לרשימה</button>' : '') +   // a tick closes nothing while units are left: the way to the list stands in its place
          (x.due && !x.on ? '' : '<button type="button" class="quiet" data-act="check" data-id="' + esc(x.id) + '" data-on="' + (x.on ? '0' : '1') + '">' + (x.on ? 'לבטל סימון' : 'לסמן') + '</button>') + '</div>' : '') + '</div>';
    }).join('');
    if (c.closed) h += '<p class="ok">האירוע נסגר ב-' + stamp(c.closed.at) + '.' + (open.length === 1 ? ' נשארה בדיקה פתוחה אחת. היא ממשיכה להופיע כאן.' : open.length ? ' נשארו ' + open.length + ' בדיקות פתוחות. הן ממשיכות להופיע כאן.' : '') + '</p>' + (c.can.close ? '<div class="acts"><button type="button" class="quiet" data-act="reopen"' + (S.busy.close ? ' disabled' : '') + '>לפתוח מחדש</button></div>' : '');
    else if (c.can.close) h += '<p class="err" id="cErr" role="alert">' + esc(S.ui.closeErr || '') + '</p><div class="acts"><button type="button" data-act="close"' + (S.busy.close ? ' disabled' : '') + '>' + (S.busy.close ? 'נסגר…' : 'לסגור את האירוע') + '</button></div>';
    else h += '<p class="dim">סגירת אירוע פתוחה רק לבעלים.</p>';
    return h;
  }

  function prevLine(c) { return c.prev ? esc(c.prev.name) + ' ' + dmy(c.prev.date, c.today) : 'לא נבחר אירוע קודם'; }
  function cmpTable(c, rows) {
    return '<table class="sum"><thead><tr><th></th><th>' + dmy(c.prev.date, c.today) + '</th><th>' + dmy(c.ev.date, c.today) + '</th><th>השינוי</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td>' + r[3] + '</td></tr>'; }).join('') + '</tbody></table>';
  }
  function prevHtml(c, S) {
    var h = '', pick = S.ui.prev === undefined ? (c.prev ? c.prev.id : '') : S.ui.prev;
    if (c.can.edit && !c.closed) {
      var opts = (c.before || []).slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
      h += opts.length ? '<label class="in">האירוע הקודם<select data-prev><option value="">בלי השוואה</option>' + opts.map(function (e) { return '<option value="' + esc(e.id) + '"' + (e.id === pick ? ' selected' : '') + '>' + esc(e.name) + ' ' + dmy(e.date, c.today) + '</option>'; }).join('') +
        '</select></label><div class="acts"><button type="button" data-act="savePrev"' + (pick !== (c.prev ? c.prev.id : '') && !S.pending.prev ? '' : ' disabled') + '>לשמור</button>' + (S.pending.prev ? '<span class="wait">עוד לא נשמר</span>' : '') + '</div>'
        : '<p class="dim">אין ברשימה אירוע מוקדם יותר שיש לו סיכום בקופת הדוכן.</p>';
    }
    if (!c.prev) return h + (c.can.edit ? '' : '<p class="dim">מנהל עוד לא בחר אירוע להשוואה.</p>');
    if (!c.ev.tillName) return h + '<p class="dim">האירוע הזה עוד לא נפתח בקופת הדוכן, לכן אין מה להשוות.</p>';
    if (!c.prev.tillName) return h + '<p class="dim">לאירוע הקודם אין סיכום בקופת הדוכן, לכן אין מה להשוות.</p>';
    if (!S.rep || !S.prevRep) return h + '<p class="' + (S.repErr || S.prevErr ? 'late' : 'wait') + '">' + (S.repErr || S.prevErr ? esc(S.repErr || S.prevErr) + '. ההשוואה לא מוצגת.' : 'הסיכומים נטענים…') + '</p>';
    if (!known(S)) return h + '<p class="late">עוד לא נמצאו מכירות של האירוע הזה בקופת הדוכן, לכן אין מה להשוות.</p>';
    var cmp = compare(S.rep, S.prevRep, c.can.money), table = function (rows) { return cmpTable(c, rows); };
    h += table(cmp.rows);
    if (cmp.cats.length) h += '<h3>הקטגוריות שהשתנו הכי הרבה</h3>' + table(cmp.cats);
    if (c.ev.toDate >= c.today) h += '<p class="dim">האירוע עוד לא נגמר, לכן המספרים שלו חלקיים.</p>';
    return h;
  }

  /** what this person can do now, the first thing first: [{ text, act, id, label, check }]. act = the button that goes there; check = the check that one press ticks; wait = not known yet. */
  function steps(c, S) {
    var out = [], e = c.ev, stall = c.features.indexOf('stall') >= 0, over = ended(S), last = S.today >= e.toDate, goods = fix(S.rep);
    if (!c.closed && c.can.edit && !c.saved) out.push({ text: 'לבדוק את מאפייני האירוע ולשמור אותם', act: 'go', id: 'feat', label: 'למאפיינים' });
    if (!c.closed && c.can.edit && c.saved && !over) {
      var n = tasksOf(c).filter(askable).length;
      if (n) out.push({ text: n === 1 ? 'לפתוח לצוות משימה אחת' : 'לפתוח לצוות ' + n + ' משימות', act: 'go', id: 'tasks', label: 'למשימות' });
    }
    if (!c.closed && c.can.box && stall && !over && days(S.today, e.date) <= 7 && Array.isArray(c.boxes) && !boxSums(c.boxes, S.pendingBox, null).items.length) out.push({ text: 'לרשום מה יוצא לדוכן בכל ארגז', act: 'addBox', id: 'out', label: 'לרשום מה יוצא' });
    if (!last || !c.can.box) return out;
    var by = {}, k = checksOf(c, S), WORDS = {
      folded: { text: 'לוודא שהדוכן קופל והכול חזר לחנות' }, terminal: { text: 'לשלוח את דוח המסופון' }, back: { text: 'להחזיר את הסחורה למקום ולרשום מה חזר', act: 'addBox', id: 'back', label: 'לרשום מה חזר' },
      stock: { text: goods && goods.none ? 'לבדוק שכל הטלפונים של הדוכן נשלחו. עוד לא נמצאו מכירות בקופת הדוכן' : goods && goods.left ? 'להוריד בכספית ' + goodsLeft(goods) : goods && goods.over ? 'להחזיר בכספית ' + units(goods.over) : 'להוריד בכספית את מה שנמכר', act: 'go', id: e.tillName ? 'goods' : 'close', label: goods && goods.none ? 'מה בודקים' : 'לרשימה', noTick: true },
      cash: { text: 'להכניס את המזומן מהדוכן לקופה כפריט כנס' }, count: { text: 'לספור את מה שחסר ברשימת הארגזים', act: 'go', id: 'boxes', label: 'לרשימת הארגזים' },
      other: { text: 'לבדוק לאן נכנסו התשלומים ב"אחר"', act: 'go', id: 'sales', label: 'לתשלומים' } };
    k.forEach(function (x) { by[x.id] = x; });
    ['folded', 'terminal', 'back', 'stock', 'cash', 'count', 'other'].forEach(function (id) {
      var x = by[id], w = WORDS[id];
      if (!x || x.done || (!over && id !== 'folded' && id !== 'terminal')) return;
      out.push({ text: w.text, act: w.act, id: w.id, label: w.label, check: c.can.edit && !w.noTick && (!x.wait || x.refused) ? id : '' });
    });
    // the sales are not here yet: nobody is told that all is done or that the event can be closed
    if (over && !c.closed && e.tillName && !S.rep && !out.length) out.push(S.repErr || S.card.err ? { text: 'לקרוא שוב את קופת הדוכן. עוד לא ידוע מה נשאר להוריד בכספית', act: 'reload', label: 'לנסות שוב' } : { text: 'המכירות מקופת הדוכן נטענות…', wait: true });
    if (over && !c.closed && c.can.close && k.length && !out.length) out.push({ text: 'לסגור את האירוע', act: 'close', label: 'לסגור את האירוע' });
    return out;
  }
  function nextHtml(c, S) {
    if (!c.can.box || (c.checks && c.checks.error)) return '';
    var l = steps(c, S), s = l[0];
    if (!s) return c.closed ? '' : '<div class="next"><h3>המצב</h3><p>אין כאן צעד חדש שמחכה. מה שכבר רשום:</p><ul><li>משימות: ' + tasksLine(c) + '</li>' + (Array.isArray(c.boxes) ? '<li>ארגזים: ' + boxesLine(c, S) + '</li>' : '') + '</ul></div>';
    if (s.wait) return '<div class="next"><p class="wait">' + esc(s.text) + '</p></div>';
    var btn = (s.act ? '<button type="button" data-act="' + s.act + '"' + (s.id ? ' data-id="' + s.id + '"' : '') + (s.act === 'close' && S.busy.close ? ' disabled' : '') + '>' + s.label + '</button>' : '') + (s.check ? '<button type="button"' + (s.act ? ' class="quiet"' : '') + ' data-act="check" data-id="' + s.check + '" data-on="1">בוצע</button>' : '');
    return '<div class="next"><h3>' + (c.closed ? 'האירוע נסגר. מה עוד נשאר' : 'עכשיו') + '</h3><p class="now">' + esc(s.text) + '</p>' + (btn ? '<div class="acts">' + btn + '</div>' : '') +
      (l.length > 1 ? '<h3>אחר כך</h3><ul>' + l.slice(1).map(function (x) { return '<li>' + esc(x.text) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
  }

  function row(id, k, v, body, open, help) {
    return '<details class="row" id="r-' + id + '" data-row="' + id + '"' + (open ? ' open' : '') + '><summary><span class="k">' + k + '</span><span class="v">' + v + '</span></summary><div class="more">' + body +
      '<p class="help-at"><button type="button" class="help-q" data-help="' + help + '" aria-label="עזרה: ' + k + '">?</button></p></div></details>';
  }
  function cardHtml(S) {
    var C = S.card || {}, c = C.data;
    if (!c) return '<section class="head"><p><a class="link back" href="#">לרשימת האירועים</a></p>' + (C.err ? '<p class="late">' + esc(C.err) + '.</p><div class="acts"><button type="button" class="quiet" data-act="reload">לנסות שוב</button></div>' : '<p class="wait">הכרטיס נטען…</p>') + '</section>';
    var e = c.ev, o = S.ui.open, stall = c.features.indexOf('stall') >= 0;
    var h = '<section class="head"><p><a class="link back" href="#">לרשימת האירועים</a></p><h2>' + esc(e.name) + '</h2><p class="dim">' + esc(range(e, c.today)) + (e.from ? ', ' + esc(e.from) + (e.to ? ' עד ' + esc(e.to) : '') : '') +
      (e.place ? ' · ' + esc(e.place) : '') + (e.kind ? ' · ' + esc(e.kind) : '') + ' · <span class="nb">' + esc(e.id) + '</span></p><p><span class="chip' + (c.closed ? '' : ' on') + '">' + (c.closed ? 'נסגר ב-' + stamp(c.closed.at) : near(e, S.today)) + '</span></p>';
    if (C.err) h += '<p class="late">' + esc(C.err) + '. מוצג המצב מ-' + esc(whenAt(C.at, S.now)) + '.</p>';
    if (e.nameless && c.can.edit && !c.closed) {
      var pn = S.pending.name, val = S.ui.name === undefined ? (e.named ? e.name : '') : S.ui.name;
      h += '<div class="t" id="nameBox"><div class="ui-t"><h3>שם לאירוע</h3><button type="button" class="help-q" data-help="name" aria-label="עזרה: שם לאירוע">?</button></div><p>' + (e.named ? 'השם הזה נכתב כאן, כי ברשימת האירועים אין לאירוע שם.' : 'האירוע הגיע מהיומן בלי שם. כותבים לו שם כאן.') + '</p>' +
        '<label class="in col">שם האירוע<input type="text" data-name maxlength="80" autocomplete="off" value="' + esc(val) + '"></label><div class="acts"><button type="button" data-act="saveName">לשמור שם</button>' +
        (pn ? '<span class="wait">' + (pn.refused ? 'לא נשמר: ' + esc(pn.refused) : 'עוד לא נשמר, יישלח כשתהיה קליטה') + '</span>' : '') + '</div></div>';
    }
    if (e.dupOf) h += '<p class="late">ברשימת האירועים האירוע הזה אוחד עם ' + esc(e.dupOf) + '.</p><p><a class="link" href="#' + esc(e.dupOf) + '">לפתוח את ' + esc(e.dupOf) + '</a></p>';
    h += nextHtml(c, S) + '</section><div class="rows">';
    // before the event: what has to be prepared. From its first day also what was sold, what to take off and the close. A row that has nothing to say yet is not there.
    var on = S.today >= e.date || !!c.closed || !!(S.rep && S.rep.days.length), lines = Array.isArray(c.boxes) ? c.boxes.length + (S.pendingBox || []).length : 1, wf = S.pending.features;
    var feat = row('feat', 'מאפיינים', (wf ? '<span class="wait">' + (wf.refused ? 'לא נשמר' : 'עוד לא נשמר, יישלח כשתהיה קליטה') + '</span>' : c.saved ? esc(c.featureList.filter(function (f) { return c.features.indexOf(f.id) >= 0; }).map(function (f) { return f.name; }).join(', ') || 'בלי מאפיינים') : '<span class="late">עוד לא אושרו</span>'),
      featHtml(c, S), o.feat === undefined ? !c.saved && c.can.edit : o.feat, 'feat');
    var tasks = row('tasks', 'משימות', tasksLine(c), tasksHtml(c, S), !!o.tasks, 'tasks');
    var boxes = stall || !c.saved || lines || c.features.indexOf('activities') >= 0 ? row('boxes', 'ארגזים', boxesLine(c, S), boxesHtml(c, S), !!o.boxes, 'boxes') : '';
    if (!c.saved) h += feat;
    if (!on) h += tasks + boxes;
    else {
      if (e.tillName) h += row('goods', 'להוריד בכספית', goodsLine(S), goodsHtml(c, S), !!o.goods, 'goods') + row('sales', 'מכירות', salesRow(c, S), salesHtml(c, S), !!o.sales, 'sales');
      h += boxes + tasks + row('close', 'סגירה', closeLine(c, S), closeHtml(c, S), !!o.close, 'close') + (e.tillName ? row('prev', 'מול הקודם', prevLine(c), prevHtml(c, S), !!o.prev, 'prev') : '');
    }
    if (c.saved) h += feat;
    return h + '</div>';
  }
  function render(S) { return S.id ? cardHtml(S) : listHtml(S); }

  /** what goes to the printer and nothing else: 'box' = the list of one box, to stick on it; 'sum' = the summary of the event alone.
   *  The same numbers the card shows, so a person without the money right prints no sum either. */
  function printHtml(kind, S, name) {
    var c = S.card.data, e = c.ev, pend = S.pendingBox || [], at = '<p class="dim">הודפס ' + esc(whenAt(S.now, 0)) + '.</p>';
    var head = '<h1>' + esc(e.name) + '</h1><p>' + esc(range(e, c.today)) + (e.place ? ' · ' + esc(e.place) : '') + ' · ' + esc(e.id) + '</p>';
    if (kind === 'box') {
      var by = {}, order = [], off = {}, n = 0;
      pend.forEach(function (p) { if (p.dir === 'cancel') off[p.cancels] = true; });
      (c.boxes || []).concat(pend.filter(function (p) { return p.dir !== 'cancel'; })).forEach(function (l) {
        if (l.box !== name || l.dir !== 'out' || l.off || off[l.tapId]) return;
        var k = itemKey(l);
        if (!by[k]) { by[k] = { name: l.name, qty: 0 }; order.push(by[k]); }
        by[k].qty += l.qty; n += l.qty;
      });
      return '<div class="p-box">' + head + '<h2>' + esc(name) + '</h2><table class="sum"><thead><tr><th>פריט</th><th>כמות</th></tr></thead><tbody>' +
        order.map(function (o) { return '<tr><td>' + esc(o.name) + '</td><td>' + num(o.qty) + '</td></tr>'; }).join('') + '</tbody></table><p>' + (order.length === 1 ? 'פריט אחד' : order.length + ' פריטים') + ', ' + (n === 1 ? 'יחידה אחת' : num(n) + ' יחידות') + '.</p>' + at + '</div>';
    }
    var r = S.rep, m = c.can.money, b = boxSums(c.boxes, pend, known(S)), k = checksOf(c, S), h = '<div class="p-sum">' + head + '<h2>סיכום האירוע</h2><p>' + (c.closed ? 'האירוע נסגר ב-' + stamp(c.closed.at) + '.' : 'האירוע עוד לא נסגר.') + '</p><h3>מכירות</h3>';
    if (!e.tillName) h += '<p>האירוע לא נפתח בקופת הדוכן, לכן אין מכירות.</p>';
    else if (!r) h += '<p>המכירות מקופת הדוכן לא נקראו, לכן הן לא מופיעות בדף הזה.</p>';
    else {
      var goods = fix(r).rows;
      h += '<p>' + salesLine(r, m) + '</p>' + (m && r.pay && known(S) ? payHtml(r) : '');
      if (r.days.length > 1) h += '<table class="sum"><thead><tr><th>יום</th><th>יחידות</th>' + (m ? '<th>הכנסות</th>' : '') + '</tr></thead><tbody>' + r.days.map(function (d) { return '<tr><td>' + dm(d.day) + '</td><td>' + num(d.units) + '</td>' + (m ? '<td>' + nis(d.revenue) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table>';
      if (goods.length) h += '<h3>מה נמכר ומה נשאר להוריד בכספית ביד</h3>' + goodsTable(goods);
    }
    if (b.items.length) h += '<h3>ארגזים</h3>' + boxTable(b);
    if (k.length) h += '<h3>בדיקות</h3><ul>' + k.map(function (x) { return '<li>' + esc(x.name) + ': ' + (x.done ? 'נסגרה' : 'פתוחה') + '</li>'; }).join('') + '</ul>';
    if (c.prev && known(S) && S.prevRep) h += '<h3>מול ' + esc(c.prev.name) + '</h3>' + cmpTable(c, compare(r, S.prevRep, m).rows);
    return h + at + '</div>';
  }

  var api = { LET: LET, esc: esc, wall: wall, add: add, days: days, dow: dow, dm: dm, dmy: dmy, stamp: stamp, whenAt: whenAt, nis: nis, num: num, tag: tag, norm: norm, pick: pick, near: near, range: range, fix: fix, steps: steps,
    itemKey: itemKey, boxSums: boxSums, boxNames: boxNames, find: find, change: change, compare: compare, toLabel: toLabel, askable: askable, toOf: toOf, dueOf: dueOf, tasksOf: tasksOf, checksOf: checksOf, render: render, printHtml: printHtml, newBad: newBad, windowError: windowError, newPast: newPast };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FreakEvent = api;
})(typeof window !== 'undefined' ? window : globalThis);
