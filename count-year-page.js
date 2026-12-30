/* FREAK: the year-end count's own page (STK-13): where it stands, opening and closing by a manager, and the list for the accountant.
 * It reads the same rows as the phones and sums them with the same file (count-year.js). Everything that comes from the sheet is written as text. This file is public: no name, no number. */
(function () {
  'use strict';
  var G = 'https://script.google.com/macros/s/', test = new URLSearchParams(location.search).get('api') === 'test';
  var API = G + (test ? 'AKfycbwem7TUlt0TW2QJHqJ8c4G7ZMkDm9zaYe97mqsI3bzTeyOq0eonV3J2W6bD9_udZft2' : 'AKfycbzZcnV-OvyDUbwJXpraSAaQrqLbF5FYgtoONr6XCfLIWxg8ifenqzvDAVjALKwzBCr1') + '/exec', TOKEN = 'freak-count-T9tfjr2xKzlZ6ylhQM96Fg';
  var pass = window.FreakPass ? FreakPass.make('freak-count', test) : null, $ = function (id) { return document.getElementById(id); }, year = null, items = new Map(), sum = {}, lines = [], busy = false, open = { left: 0, clash: 0 }, seen = null, renewWait = 0, looking = false, more = false, saving = 0, ghosts = null, haunting = false, haunted = 0;   // more: a load was asked for while another one was running; saving: 1 = an opening or a closing is on its way, 2 = it is done and the page reads again
  function el(tag, text, cls) { var n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; }
  function ask(q, body) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 75000);
    var o = body ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: c.signal } : { signal: c.signal };
    return fetch(body ? API : API + '?' + new URLSearchParams(Object.assign({ token: TOKEN }, q)), o).then(function (r) { return r.json(); }).finally(function () { clearTimeout(t); });
  }
  function when(iso, time) { var d = new Date(iso), o = { timeZone: 'Asia/Jerusalem', day: '2-digit', month: '2-digit', year: 'numeric' }; if (time) { o.hour = '2-digit'; o.minute = '2-digit'; } return isNaN(d) ? '' : d.toLocaleString('he-IL', o); }
  function name() { return !year ? 'ספירת סוף שנה' : /^\d/.test(year.id) ? 'ספירת סוף שנה ' + year.id : 'ספירת ניסיון'; }

  /** quiet = only what was counted since; the products are read once, and again by the button */
  function load(quiet) {
    if (busy) { if (quiet !== true) more = true; return; } busy = true; if (quiet !== true) { $('state').textContent = 'טוען…'; haunt(); } else if (!ghosts || Date.now() - haunted > 900000) haunt();
    Promise.all([quiet === true && items.size ? null : ask({ action: 'catalog' }), ask({ action: 'year' })]).then(function (a) {
      if ((a[0] && !a[0].ok) || !a[1].ok) throw new Error('no');
      if (a[0]) items = new Map();
      if (a[0]) a[0].rows.forEach(function (r) { var c = String(r[0]), it = items.get(c); if (!it) items.set(c, it = { code: c, name: r[2] || '', dept: r[3] || '', caspitQty: r[5], till: r[6] || '', computed: r[7], status: r[8], barcodes: [] }); if (r[1]) it.barcodes.push(String(r[1])); });
      year = a[1].year; sum = year ? FreakYear.fold(a[1].rows, year.id) : {}; draw();
    }).catch(function () { if (quiet !== true) $('state').textContent = 'הנתונים לא נטענו. לבדוק חיבור וללחוץ "לרענן".'; }).finally(function () { busy = false; if (more) { more = false; load(); } else if (saving === 2) { saving = 0; boss(); } });
  }
  /** the ghost cards (tab רפאים, through the report read): nobody is asked to look for one, so until it is counted it is in no number here. No answer or an empty tab: what is held stays, and the page says when nothing is held */
  function ghost(it) { return !!ghosts && ghosts.has(it.code) && !sum[it.code]; }
  /** the general cards for singles ("קלף בודד" of any game, which the stock system does not follow): no stock, counted another way (Chris, 30/12/2026). The same rule stands in count.html */
  var SINGLE = /קלף בודד/;
  function single(it) { return SINGLE.test(it.name || '') && (!it.status || it.status === 'גנרי') && !sum[it.code]; }
  function haunt() {   // again every 15 minutes while the page stays open, as the phones do; after a failure in a minute
    if (haunting) return; haunting = true; haunted = Date.now() - 840000;
    ask({ action: 'report' }).then(function (r) {
      var codes = r.ok && r.ghosts && r.ghosts.present ? r.ghosts.rows.map(function (x) { return String(x.code); }) : [];
      if (codes.length) { haunted = Date.now(); ghosts = new Set(codes); if (items.size) draw(); }
    }).catch(function () {}).finally(function () { haunting = false; });
  }
  function box(n, text, bad) { var d = el('div', null, bad ? 'bad' : ''); d.appendChild(el('b', String(n))); d.appendChild(document.createTextNode(text)); return d; }
  function draw() {
    var exp = 0, till = 0, left = [], clash = [], units = 0, who = {}, first = '', last = '', codes = Object.keys(sum);
    items.forEach(function (it) { if (ghost(it) || single(it)) return; if (FreakYear.expected(it)) { exp++; if (!sum[it.code]) left.push(it); } else if (FreakYear.tillOnly(it) && !sum[it.code]) till++; });
    codes.forEach(function (c) { var f = sum[c]; units += f.total; if (f.clash.length) clash.push(f); f.pieces.forEach(function (p) { who[p.by || '?'] = (who[p.by || '?'] || 0) + 1; if (!first || p.at < first) first = p.at; if (p.at > last) last = p.at; }); });
    lines = FreakYear.document(sum, items);
    $('title').textContent = name(); document.title = 'FREAK: ' + name();
    $('state').textContent = !year ? 'עוד לא נפתחה ספירה. מנהל פותח אותה כאן למטה.' : year.open ? 'הספירה פתוחה מ-' + when(year.at, true) + '.' : 'הספירה נסגרה ב-' + when(year.closed, true) + '.';
    var n = $('nums'); n.textContent = ''; $('notes').textContent = '';
    if (year) {
      n.appendChild(box(exp - left.length + ' / ' + exp, 'מוצרים שאמורים להיות בחנות ונספרו')); n.appendChild(box(left.length, 'עוד לא נספרו', left.length)); n.appendChild(box(clash.length, 'לבדוק: נספרו פעמיים?', clash.length)); n.appendChild(box(units, 'יחידות')); n.appendChild(box(till, 'רשומים רק בקופה, אין חובה לחפש'));
      if (codes.length) $('notes').appendChild(el('p', 'מי ספר: ' + Object.keys(who).map(function (w) { return w + ' ' + who[w]; }).join(', '), 'dim'));
      if (!ghosts) $('notes').appendChild(el('p', 'רשימת הרפאים עוד לא נטענה, אז ייתכן שנספרים כאן גם מוצרי רפאים.', 'dim'));
      if (left.length || clash.length) $('notes').appendChild(el('div', 'הרשימה עוד לא סופית' + (left.length ? '. ' + left.length + ' מוצרים לא נספרו' : '') + (clash.length ? '. ' + clash.length + ' מוצרים מחכים להחלטה' : '') + '. פותחים "לספור" ואז "מה עוד לא נספר".', 'warn'));
    }
    ['goCount', 'print', 'csv'].forEach(function (id) { $(id).classList.toggle('hide', id === 'goCount' ? !(year && year.open) : !lines.length); });
    open = { left: left.length, clash: clash.length }; boss(); list(); doc(left.length, clash.length, Object.keys(who), first, last);
  }
  function doc(left, clash, who, first, last) {
    var d = $('doc'); d.textContent = ''; d.classList.toggle('hide', !lines.length); if (!lines.length) return;
    var draft = !!(clash || left || year.open || !items.size), from = when(first), to = when(last);
    d.appendChild(el('h1', (/^\d/.test(year.id) ? 'רשימת מצאי לסוף שנת ' + year.id : 'רשימת ניסיון, לא למסירה') + (draft && /^\d/.test(year.id) ? ' (טיוטה)' : '')));
    d.appendChild(el('p', 'FREAK TLV, תל אביב. הספירה נעשתה בחנות ' + (from === to ? 'ב-' + from : 'מ-' + from + ' עד ' + to) + ', בין ' + when(first, true).split(' ').pop() + ' ל-' + when(last, true).split(' ').pop() + '.'));
    d.appendChild(el('p', 'ספרו: ' + who.join(', ') + '.'));
    d.appendChild(el('p', lines.length + ' שורות, ' + lines.reduce(function (a, x) { return a + x.qty; }, 0) + ' יחידות. הכמויות ביחידות בודדות, כפי שנספרו בפועל.' + (left ? ' ' + left + ' מוצרים שרשומים במלאי לא נספרו.' : '')));
    var t = el('table'), h = el('thead'), r = el('tr'), b = el('tbody'), dept = null;
    [['מס\''], ['מוצר'], ['ברקוד'], ['קוד', 1], ['כמות'], ['מצב'], ['מקום', 1]].forEach(function (x) { r.appendChild(el('th', x[0], x[1] ? 'opt' : '')); }); h.appendChild(r); t.appendChild(h);
    lines.forEach(function (x, i) {
      if (x.dept !== dept) { dept = x.dept; var g = el('tr', null, 'dept'), c = el('td', dept || 'בלי מחלקה'); c.colSpan = 7; g.appendChild(c); b.appendChild(g); }
      var q = el('tr'); q.appendChild(el('td', String(i + 1))); q.appendChild(el('td', x.name)); q.appendChild(el('td', x.bc, 'c')); q.appendChild(el('td', x.code, 'c opt')); q.appendChild(el('td', String(x.qty), 'n')); q.appendChild(el('td', x.cond)); q.appendChild(el('td', x.locs.join(', '), 'opt')); b.appendChild(q);
    });
    t.appendChild(b); d.appendChild(t);
    var s = el('div', null, 'signs'); ['סופר ראשון: שם וחתימה', 'סופר שני: שם וחתימה', 'אחראי הספירה: שם, חתימה ותאריך'].forEach(function (x) { s.appendChild(el('div', x)); }); d.appendChild(s);
  }
  function csv() {
    var q = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }, y = lines.map(function (x, i) { return [i + 1, x.dept, x.name, x.bc ? '="' + x.bc.replace(/[^0-9A-Za-z-]/g, '') + '"' : '', x.code, x.qty, x.cond, x.locs.join(' '), x.who.join(' ')]; });
    var text = '\ufeff' + [['מס', 'מחלקה', 'מוצר', 'ברקוד', 'קוד', 'כמות', 'מצב', 'מקום', 'מי ספר']].concat(y).map(function (l) { return l.map(function (v, i) { return i === 3 && /^="/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : q(v); }).join(','); }).join('\r\n');
    var a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' })); a.download = name() + '.csv'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  /* opening and closing: shown on a phone or a computer that is signed in to the staff app; the server lets only a manager do it */
  function boss() {
    if (saving) return;   // the buttons stay locked until the answer is here and the page has read again
    if (!window.FreakPass || !FreakPass.tag()) { $('boss').classList.toggle('hide', !!year); $('bossText').textContent = 'כדי לפתוח ספירה נכנסים קודם ל-FREAK צוות בדפדפן הזה.'; return; }
    $('boss').classList.remove('hide'); var a = $('bossActs'), now = new Date(Date.now()), y = String(now.getMonth() < 6 ? now.getFullYear() - 1 : now.getFullYear()); a.textContent = '';
    var pad = function (v) { return ('0' + v).slice(-2); }, trial = 'ניסיון-' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' + pad(now.getHours()) + pad(now.getMinutes());
    var put = function (text, id, open, sure, main) { var b = el('button', text, main ? 'main' : ''); b.onclick = function () { if (sure && !confirm(sure())) return; set(id, open); }; a.appendChild(b); };
    if (year && year.open) { $('bossText').textContent = 'בזמן הספירה המלאי והאתר לא משתנים.'; put('לסגור את ' + name(), year.id, false, function () { return (open.left ? 'עוד לא נספרו ' + open.left + ' מוצרים. ' : 'כל המוצרים נספרו. ') + (open.clash ? open.clash + ' מחכים לבדיקה. ' : '') + 'לסגור? אחרי הסגירה אי אפשר להוסיף ספירות. אפשר לפתוח שוב.'; }, false); }
    else { $('bossText').textContent = 'כשפותחים, כל טלפון בדף הספירה נשאל אם להצטרף. בזמן הספירה המלאי והאתר לא משתנים.'; put((year && year.id === y ? 'לפתוח שוב את ספירת ' : 'לפתוח את ספירת סוף שנה ') + y, y, true, null, true); put('ספירת ניסיון, נפרדת', trial, true); }
  }
  /* the list of products, renewed by a press (STK-16): the request waits in the count's workbook, the shop's computer reads the till and answers there */
  function clock(iso) { return when(iso, true).split(' ').pop(); }
  function list() {
    var signed = window.FreakPass && FreakPass.tag(), top = '', key = '';
    items.forEach(function (it) { var m = /^(\d\d)\/(\d\d)\/(\d{4}) (.+)$/.exec(it.till), k = m ? m[3] + m[2] + m[1] + m[4] : ''; if (k > key) { key = k; top = it.till; } });
    $('list').classList.toggle('hide', !signed);
    $('listText').textContent = items.size + ' מוצרים. הנתונים מכספית נכונים ל-' + (top || 'שעה לא ידועה') + '.';
    if (signed && !renewWait) look();
  }
  /** where the request stands; every 10 seconds until it ends, and after that at every look of the page (another manager may ask too) */
  function look() {
    if (looking) return; looking = true; clearTimeout(renewWait); renewWait = 0;
    ask({ action: 'catalogAsk' }).then(function (r) { looking = false; if (r.ok) told(r); else throw new Error('no'); }).catch(function () { looking = false; if ($('listGo').disabled) renewWait = setTimeout(look, 10000); });
  }
  function told(r) {
    var a = r.ask, age = a ? Date.parse(r.now) - Date.parse(a.at) : 0, on = !!a && (a.state === 'asked' || a.state === 'running') && age < 900000, done = a && a.state === 'done' ? a.id : '', fresh = done && seen !== null && seen !== done; if (done || seen === null) seen = done;
    $('listGo').disabled = on;
    $('listMsg').textContent = !a ? '' : on && a.state === 'running' ? 'קורא עכשיו את המוצרים מכספית. לוקח כמה דקות ואפשר להמשיך לספור.'
      : on ? (age > 150000 ? 'המחשב לא ענה. הוא צריך להיות דלוק ומחובר לאינטרנט, בין 08:00 לחצות. הבקשה מחכה לו עד ' + clock(Date.parse(a.at) + 900000) + '.' : 'הבקשה נשלחה. המחשב מתחיל בתוך דקה.')
      : a.state === 'done' ? 'עודכן ב-' + when(a.at, true) + '. ' + (a.added === 1 ? 'נוסף מוצר אחד.' : a.added ? 'נוספו ' + a.added + ' מוצרים.' : 'אין מוצרים חדשים.') + ' מה שכבר נספר נשאר.'
      : a.state === 'failed' ? 'לא הצליח ב-' + when(a.at, true) + ', הרשימה נשארה כמו שהייתה. ' + (a.why === 'signin' ? 'הכניסה לכספית פגה והיא מתחדשת לבד פעם בשעה. לנסות שוב אחרי רבע לשעה העגולה.' : 'לנסות שוב.')
      : 'הבקשה הקודמת לא הסתיימה. אפשר ללחוץ שוב.';
    clearTimeout(renewWait); renewWait = on ? setTimeout(look, 10000) : 0;
    if (fresh) load();
  }
  $('listGo').onclick = function () {
    $('listGo').disabled = true; $('listMsg').textContent = 'שולח…';
    send({ action: 'catalogAskNew' }).then(function (r) { if (r.ok) { clearTimeout(renewWait); told(r); return; } $('listGo').disabled = false; $('listMsg').textContent = why(r, 'רק מנהל יכול לעדכן את הרשימה.'); })
      .catch(function () { $('listGo').disabled = false; $('listMsg').textContent = 'אין תשובה. לבדוק חיבור וללחוץ שוב.'; });
  };
  function why(r, no) { return r.error === 'NOT_ALLOWED' ? no : r.error === 'NO_PASS' || r.error === 'BAD_TOKEN' ? 'הכניסה ל-FREAK צוות לא אושרה. לחכות דקה ולנסות שוב. אם זה חוזר: להיכנס מחדש ל-FREAK צוות ולרענן את הדף.' : 'לא הצליח. לנסות שוב בעוד רגע.'; }
  /** what only a manager may do, with the pass. The pass lives five minutes and this computer's clock may be behind: once more with a new one */
  function send(body, again) {
    return pass.get().then(function (p) { return p ? ask(null, Object.assign({ p: p }, body)) : { ok: false, error: 'NO_PASS' }; })
      .then(function (r) { if (r.error === 'BAD_TOKEN' && !again) { pass.drop(); return send(body, true); } return r; });
  }
  function set(id, open) {
    if (saving) return; saving = 1; Array.from($('bossActs').children).forEach(function (b) { b.disabled = true; }); $('bossMsg').textContent = 'שומר…';
    send({ action: 'yearSet', id: id, open: open }).then(function (r) {
      $('bossMsg').textContent = r.ok ? '' : why(r, 'רק מנהל יכול לפתוח ולסגור ספירה.');
      if (!r.ok) { saving = 0; boss(); return; }
      if (r.year) { if (!year || year.id !== r.year.id) sum = {}; year = r.year; draw(); }
      saving = 2; load();
    }).catch(function () { $('bossMsg').textContent = 'אין תשובה. לרענן ולבדוק אם זה נשמר.'; saving = 0; boss(); });
  }
  $('print').onclick = function () { window.print(); }; $('csv').onclick = csv; $('again').onclick = function () { load(); };
  load(); setInterval(function () { if (document.hidden) return; if (year && year.open) load(true); else if (items.size) list(); }, 30000);
})();
