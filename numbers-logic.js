/* FREAK numbers: what the numbers screen says (nm0.1, 22/12/2026).
 * Pure: the answers in, HTML text out. No network, no storage, no console; no person's name and no figure of the shop lives in this public file.
 * Every text that came from outside goes through esc(). A tap is a data-act attribute, never an inline script.
 * Three sources, each asked on its own: the weeks of hours (schedule, mgrHoursWeeks), the month by person (schedule, mgrClock), the tournaments
 * (the door, action NUM_TRN_ACTION). A source that does not answer is said as not answering, never drawn as zero.
 * Works in a browser (window.FreakNumbers) and in node (the tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FreakNumbers = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // The tournaments box: its source (trn.numbers, the door) is not live, so the box is not drawn and nothing is asked. To bring it back: true here, and its help and guide
  // parts (this folder's history, 22/12/2026: numbers.html #help-trn, numbers-guide.html, numbers-quickstart.html).
  var TRN_ON = false;
  var VERSION = 'nm0.2', NUM_TRN_ACTION = 'trn.numbers', SCHEDULE = 'https://epic-pita.github.io/freak-schedule/';
  var RANGES = [['week', 'השבוע'], ['month', 'החודש'], ['prev', 'החודש הקודם']];

  // ---------- words and days ----------
  function str(v) { return v === null || v === undefined ? '' : String(v); }
  function esc(s) { return str(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function ltr(s) { return '<bdi dir="ltr">' + esc(s) + '</bdi>'; }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  function utc(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function add(iso, n) { return new Date(utc(iso) + n * 86400000).toISOString().slice(0, 10); }
  function dm(iso) { return iso.slice(8, 10) + '/' + iso.slice(5, 7); }
  /** two days as one range, read right to left: each day is its own left-to-right island and the Hebrew word stays between them */
  function span(a, b) { return ltr(dm(a)) + ' עד ' + ltr(dm(b)); }
  var MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  function monthName(ym) { var m = /^(\d{4})-(\d{2})$/.exec(str(ym)); return m && MONTHS[+m[2] - 1] ? MONTHS[+m[2] - 1] + ' ' + m[1] : esc(ym); }
  function first(n) { return str(n).trim().split(/\s+/)[0]; }
  function wall(ms) {
    var p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    var h = p.hour === '24' ? '00' : p.hour;
    return { iso: p.year + '-' + p.month + '-' + p.day, hm: h + ':' + p.minute };
  }
  /** a moment as "22/12 15:10": the day is always said */
  function dmhm(ms) { if (!ms) return ''; var w = wall(ms); return dm(w.iso) + ' ' + w.hm; }
  /** what a server wrote as its own time ("2026-12-22 15:10" or ms) → "22/12 15:10"; anything else → '' */
  function asText(v) {
    if (num(v) && v > 1e11) return dmhm(v);
    var m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}:\d{2})/.exec(str(v));
    return m ? m[3] + '/' + m[2] + ' ' + m[4] : '';
  }
  /** hours: at most two decimals, no trailing zeros */
  function hrs(n) { return num(n) ? ltr(String(Math.round(n * 100) / 100)) : '—'; }
  function ils(n) {
    if (!num(n)) return '—';
    return ltr((n < 0 ? '-' : '') + '₪' + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
  }
  function late(s) { return '<span class="late">' + s + '</span>'; }
  function dim(s) { return s ? '<span class="dim">' + s + '</span>' : ''; }
  function para(s, cls) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + s + '</p>'; }
  function btn(act, text, o) {
    o = o || {};
    return '<button type="button" data-act="' + act + '"' + (o.box ? ' data-box="' + o.box + '"' : '') + (o.v ? ' data-v="' + o.v + '"' : '') + (o.quiet ? ' class="quiet"' : '') +
      (o.pressed !== undefined ? ' aria-pressed="' + (o.pressed ? 'true' : 'false') + '"' : '') + (o.off ? ' disabled' : '') + '>' + text + '</button>';
  }
  function schedLink() { return '<a href="' + SCHEDULE + '">להיכנס לסידור פעם אחת בטלפון הזה</a>'; }

  // ---------- the answers, cut to what the screen needs ----------
  /** mgrClock's answer → only what is shown. No EMP code, no Caspit per person, no test employee, no pay: nothing else is kept on the phone. */
  function slimClock(j) {
    function month(m) {
      if (!m || typeof m !== 'object' || !Array.isArray(m.people) || !m.totals) return null;
      return { ym: str(m.ym), groups: (m.groups || []).map(str),
        people: m.people.filter(function (p) { return p && !p.test; }).map(function (p) { return { name: str(p.name), total: num(p.total) ? p.total : 0, byGroup: p.byGroup || {} }; }),
        totals: { byGroup: m.totals.byGroup || {}, total: num(m.totals.total) ? m.totals.total : 0, caspit: num(m.totals.caspit) ? m.totals.caspit : null } };
    }
    var f = j && j.caspitFeed, cur = month(j && j.month);
    return cur ? { month: cur, prevMonth: month(j.prevMonth), feed: f ? { ok: !!f.ok, asOf: asText(f.asOf) || asText(f.at) } : null } : null;
  }
  /** mgrHoursWeeks' answer → what the screen needs, or null when it is not a good answer */
  function slimWeeks(j) {
    function month(m) {
      if (!m || typeof m !== 'object' || !Array.isArray(m.weeks) || !Array.isArray(m.groups)) return null;
      return { ym: str(m.ym), groups: m.groups.map(str), total: num(m.total) ? m.total : 0,
        weeks: m.weeks.map(function (w) { return { from: str(w.from), to: str(w.to), byGroup: w.byGroup || {}, total: num(w.total) ? w.total : 0, people: num(w.people) ? w.people : 0 }; }) };
    }
    var cur = month(j && j.month);
    return cur ? { asOf: asText(j.asOf), month: cur, prev: month(j.prev), notes: (Array.isArray(j.notes) ? j.notes : []).map(str).filter(Boolean).slice(0, 5) } : null;
  }
  /** the tournaments' answer → { ok, at, weeks, months } or null */
  function slimTrn(j) {
    function periods(a) {
      return Array.isArray(a) ? a.map(function (p) {
        return { from: str(p.from), to: str(p.to), rows: (Array.isArray(p.rows) ? p.rows : []).map(function (r) { return { kind: str(r.kind), players: num(r.players) ? r.players : null, income: num(r.income) ? r.income : null }; }) };
      }) : null;
    }
    if (!j || j.ok !== true) return null;
    var w = periods(j.weeks), m = periods(j.months);
    var sp = Array.isArray(j.special) ? j.special.map(function (x) {
      return { name: str(x.name), day: str(x.day), registered: num(x.registered) ? x.registered : null, income: num(x.income) ? x.income : null, came: num(x.came) ? x.came : null };
    }) : [];
    return w || m ? { at: asText(j.at), weeks: w || [], months: m || [], stale: j.stale === true, note: str(j.note), special: sp } : null;
  }

  // ---------- hours ----------
  /** whole-number shares that add to exactly 100 (largest remainder); a purpose with nothing in it is not in the list */
  function shares(byGroup, groups, total) {
    var rows = [], sum = 0;
    (groups || []).forEach(function (g) { var v = byGroup && byGroup[g]; if (num(v) && v > 0) { rows.push({ name: g, hours: v }); sum += v; } });
    if (!rows.length || !(sum > 0)) return [];
    var left = 100;
    rows.forEach(function (r) { var x = r.hours / sum * 100; r.pct = Math.floor(x); r.rem = x - r.pct; left -= r.pct; });
    rows.slice().sort(function (a, b) { return b.rem - a.rem; }).slice(0, left).forEach(function (r) { r.pct += 1; });
    return rows;
  }
  function addGroups(weeks, groups) {
    var by = {};
    groups.forEach(function (g) { by[g] = 0; });
    weeks.forEach(function (w) { groups.forEach(function (g) { if (num(w.byGroup[g])) by[g] = Math.round((by[g] + w.byGroup[g]) * 100) / 100; }); });
    return by;
  }
  /** one range of the hours box → { state: 'ok' | 'empty' | 'fail', why, ym, from, to, groups, byGroup, total, weeks, curWeek } */
  function hoursFor(s, r) {
    var h = s.hw && s.hw.data, c = s.clock && s.clock.data, today = s.today, m, ym = '';
    if (h) m = r === 'prev' ? h.prev : h.month;
    if (!m) {
      if (r !== 'week' && c) {                       // the weeks did not answer: the month still stands on the clock's own month table
        var cm = r === 'prev' ? c.prevMonth : c.month;
        if (cm) return cm.totals.total > 0 ? { state: 'ok', ym: cm.ym, groups: cm.groups, byGroup: cm.totals.byGroup, total: cm.totals.total, weeks: null, noWeeks: true } : { state: 'empty', ym: cm.ym, weeks: null };
      }
      var why = r === 'prev' && h ? 'החודש הקודם כבר לא פתוח בסידור.' : r === 'week' ? 'השעות לפי שבוע לא נקראו.' : 'השעות לא נקראו.';
      return { state: 'fail', why: why };
    }
    var cur = null, byGroup = addGroups(m.weeks, m.groups);
    m.weeks.forEach(function (w) { if (w.from <= today && today <= w.to) cur = w; });
    if (r === 'week') {
      if (!cur) return { state: 'fail', why: 'השבוע לא נמצא בתשובה של הסידור.' };
      return cur.total > 0 ? { state: 'ok', ym: m.ym, from: cur.from, to: cur.to, groups: m.groups, byGroup: cur.byGroup, total: cur.total, weeks: m.weeks, curWeek: cur }
        : { state: 'empty', ym: m.ym, from: cur.from, to: cur.to, weeks: m.weeks, curWeek: cur };
    }
    return m.total > 0 ? { state: 'ok', ym: m.ym, groups: m.groups, byGroup: byGroup, total: m.total, weeks: m.weeks, curWeek: r === 'month' ? cur : null }
      : { state: 'empty', ym: m.ym, weeks: m.weeks, curWeek: r === 'month' ? cur : null };
  }
  var EMPTY = { week: 'עוד אין שעות בשעון השבוע.', month: 'עוד אין שעות בשעון החודש.', prev: 'אין שעות בשעון בחודש הקודם.' };

  function sourceLine(slot, now, what) {
    if (!slot) return '';
    var when = slot.asText || dmhm(slot.at);
    var out = para('מקור: ' + esc(what) + (when ? ', נכון ל-' + ltr(when) : ''), 'asof');
    if (slot.err && slot.data) out += para(late('לא התעדכן: ' + esc(slot.err)) + (slot.at ? '. מוצג המצב של ' + ltr(dmhm(slot.at)) : ''), 'asof');
    return out;
  }
  function failBox(box, text, why) {
    return para(late(esc(text))) + (why ? para(esc(why), 'dim') : '') + '<div class="acts">' + btn('retry', 'לנסות שוב', { box: box }) + '</div>';
  }
  function seg(box, cur) {
    return '<div class="seg" role="group" aria-label="תקופה">' + RANGES.map(function (r) { return btn('range', r[1], { box: box, v: r[0], pressed: cur === r[0], quiet: cur !== r[0] }); }).join('') + '</div>';
  }
  function head(box, title, help) {
    return '<div class="bh"><h2 id="h-' + box + '">' + title + '</h2><button type="button" class="help-q" data-help="' + help + '" aria-label="עזרה: ' + esc(title) + '">?</button></div>';
  }
  /** first names; where two people share a first name, the whole name */
  function nameFn(people) {
    var by = Object.create(null);
    people.forEach(function (p) { var f = first(p.name); by[f] = (by[f] || 0) + 1; });
    return function (p) { var f = first(p.name); return by[f] > 1 ? p.name : f; };
  }

  function hoursHtml(s) {
    var r = s.ui.hr, out = head('hours', 'שעות לפי מטרה', 'hours') + seg('hours', r);
    if (!s.schedKey) return '<section class="box" id="hours" aria-labelledby="h-hours">' + out + (s.refusedWhy ? para(late('הסידור לא נתן את השעות: ' + esc(s.refusedWhy))) : '') + para('כדי לראות שעות צריך ' + schedLink() + '.') + '</section>';
    var hw = s.hw, clk = s.clock;
    if (!hw && !clk) return '<section class="box" id="hours" aria-labelledby="h-hours">' + out + para('<span class="wait">נטען…</span>') + '</section>';
    var f = hoursFor(s, r);
    if (f.state === 'fail') {
      var why = (hw && hw.err) || (clk && clk.err) || '';
      return '<section class="box" id="hours" aria-labelledby="h-hours">' + out + failBox('hours', f.why, why) + sourceLine(hw && hw.data ? hw : clk && clk.data ? clk : null, s.now, 'השעון של הסידור') + '</section>';
    }
    var slot = hw && hw.data ? hw : clk, label = r === 'week' ? 'השבוע, ' + span(f.from, f.to) : r === 'prev' ? 'החודש הקודם, ' + monthName(f.ym) : 'החודש, ' + monthName(f.ym);
    out += '<div class="cols"><div>';
    if (hw && hw.data && !f.noWeeks) (hw.data.notes || []).forEach(function (n) { out += para(late(esc(n)), 'note'); });   // the server's own warning (a clock tab that is out of order)
    if (f.state === 'empty') out += para(label, 'dim') + para(EMPTY[r]);
    else {
      out += para('<b>' + label + ': ' + hrs(f.total) + ' שעות</b>');
      out += '<ul class="parts">' + shares(f.byGroup, f.groups, f.total).map(function (x) {
        return '<li><span class="nm">' + esc(x.name) + '</span><span class="bar" role="img" aria-label="' + x.pct + ' אחוז"><i style="width:' + x.pct + '%"></i></span><span class="val">' + hrs(x.hours) + ' <small>' + ltr(x.pct + '%') + '</small></span></li>';
      }).join('') + '</ul>';
    }
    if (f.noWeeks) out += para(late('השעות לפי שבוע לא נקראו') + (hw && hw.err ? '. ' + esc(hw.err) : ''), 'dim');
    out += '</div><div>';
    var weeks = (f.weeks || []).filter(function (w) { return w.from <= s.today; });      // a week that has not begun is not a week of 0 hours
    if (weeks.length && r !== 'week') {
      out += '<table><thead><tr><th scope="col">שבוע</th><th scope="col">שעות</th></tr></thead><tbody>' + weeks.map(function (w) {
        return '<tr' + (f.curWeek === w ? ' class="now"' : '') + '><th scope="row">' + span(w.from, w.to) + (f.curWeek === w ? ' ' + dim('השבוע') : '') + '</th><td>' + hrs(w.total) + '</td></tr>';
      }).join('') + '</tbody></table>';
    }
    // the till's hours beside the clock: only the month, only when the till's own feed was read
    if (r !== 'week' && clk && clk.data) {
      var cm = r === 'prev' ? clk.data.prevMonth : clk.data.month;
      if (cm) {
        if (cm.totals.caspit !== null) out += para('בקופה נרשמו ' + hrs(cm.totals.caspit) + ' שעות, בשעון ' + hrs(cm.totals.total) + '.' + (clk.data.feed && clk.data.feed.asOf ? ' ' + dim('הקופה נכון ל-' + ltr(clk.data.feed.asOf)) : ''));
        else out += para(late('שעות הקופה לא נקראו.'), 'dim');
        if (f.state === 'ok' && !f.noWeeks && Math.abs(cm.totals.total - f.total) > 0.05) out += para(late('השעון והשבועות לא מסכימים: ' + hrs(cm.totals.total) + ' מול ' + hrs(f.total) + ' שעות.'), 'dim');
      }
    }
    // by person: the month's table of the clock
    var pm = clk && clk.data ? (r === 'prev' ? clk.data.prevMonth : clk.data.month) : null, people = '';
    if (r === 'week') people = para('לפי עובד יש רק לחודש.', 'dim');
    else if (!clk) people = para('<span class="wait">נטען…</span>');
    else if (!pm && r === 'prev' && clk.data) people = para('את החודש הקודם רואים לפי עובד רק בתחילת החודש.', 'dim');   // the schedule closes it on a set day: not a failure
    else if (!pm) people = para(late('לפי עובד לא נקרא.') + (clk.err ? ' ' + esc(clk.err) : ''), 'dim');
    else {
      var shown = pm.people.filter(function (p) { return p.total > 0; }), nm = nameFn(shown);
      people = shown.length ? '<ul class="who">' + shown.map(function (p) {
        return '<li><b>' + esc(nm(p)) + '</b> ' + hrs(p.total) + '<span class="dim"> שעות:' + pm.groups.filter(function (g) { return num(p.byGroup[g]) && p.byGroup[g] > 0; }).map(function (g) { return ' ' + esc(g) + ' ' + hrs(p.byGroup[g]); }).join(',') + '</span></li>';
      }).join('') + '</ul>' : para('אין שעות לאף עובד בחודש הזה.', 'dim');
    }
    out += '<details class="sub" data-row="people"' + (s.ui.open.people ? ' open' : '') + '><summary class="link">לפי עובד</summary>' + people + '</details></div></div>';
    out += sourceLine(slot, s.now, 'השעון של הסידור');
    if (clk && clk.err && !clk.data) out += para(late('לפי עובד לא נקרא: ' + esc(clk.err)), 'dim');
    out += para('<a href="' + SCHEDULE + '">אישור שעות ותיקונים נעשים בסידור</a>', 'dim');
    return '<section class="box" id="hours" aria-labelledby="h-hours">' + out + '</section>';
  }

  // ---------- tournaments ----------
  /** the period of the answer that holds a day: the week or the month; 'prev' = the month before the one that holds today */
  function trnPeriod(t, r, today) {
    var arr = r === 'week' ? t.weeks : t.months, day = r === 'prev' ? add(today.slice(0, 7) + '-01', -1) : today, hit = null;
    arr.forEach(function (p) { if (p.from <= day && day <= p.to) hit = p; });
    return hit;
  }
  function trnHtml(s) {
    var r = s.ui.tr, out = head('trn', 'טורנירים', 'trn') + seg('trn', r), t = s.trn;
    if (!t) return '<section class="box" id="trn" aria-labelledby="h-trn">' + out + para('<span class="wait">נטען…</span>') + '</section>';
    if (t.state === 'off' || (t.data && t.data.note === 'not_connected')) return '<section class="box" id="trn" aria-labelledby="h-trn">' + out + para('מספרי הטורנירים עוד לא מחוברים.', 'dim') + '</section>';
    if (t.state === 'fail' && !t.data) return '<section class="box" id="trn" aria-labelledby="h-trn">' + out + failBox('trn', 'הטורנירים לא נקראו.', t.err) + '</section>';
    var p = trnPeriod(t.data, r, s.today), label = r === 'week' ? 'השבוע' : r === 'prev' ? 'החודש הקודם' : 'החודש';
    if (!p) out += para('בתשובה אין נתונים ל' + label + '. זה לא אומר שלא היו טורנירים.', 'dim');
    else {
      out += para(label + ' ' + span(p.from, p.to), 'dim');
      if (!p.rows.length) out += para('לא היו טורנירים בתקופה הזו.');
      else {
        var pl = 0, inc = 0, plOk = true, incOk = true;
        p.rows.forEach(function (x) { if (x.players === null) plOk = false; else pl += x.players; if (x.income === null) incOk = false; else inc += x.income; });
        out += '<table><thead><tr><th scope="col">סוג</th><th scope="col">שחקנים</th><th scope="col">הכנסה</th></tr></thead><tbody>' + p.rows.map(function (x) {
          return '<tr><th scope="row">' + esc(x.kind) + '</th><td>' + (x.players === null ? '—' : ltr(x.players)) + '</td><td>' + ils(x.income) + '</td></tr>'; }).join('') +
          '</tbody><tfoot><tr><th scope="row">הכול</th><td>' + (plOk ? ltr(pl) : '—') + '</td><td>' + (incOk ? ils(inc) : '—') + '</td></tr></tfoot></table>';
      }
    }
    var sp = (t.data.special || []);
    if (sp.length) out += '<details class="sub" data-row="special"' + (s.ui.open.special ? ' open' : '') + '><summary class="link">ערבי טורניר עם הרשמה באתר</summary><ul class="who">' + sp.map(function (x) {
      return '<li><b>' + esc(x.name) + '</b> ' + ltr(x.day ? dm(x.day) : '') + ' ' + (x.registered === null ? '' : 'נרשמו ' + ltr(x.registered)) + (x.came === null ? ' ' + dim('עוד לא נסגר') : ', באו ' + ltr(x.came)) + (x.income === null ? '' : ', הכנסה ' + ils(x.income)) + '</li>'; }).join('') + '</ul></details>';
    if (t.data.note && t.data.note !== 'not_connected') out += para('הערה מהמקור: ' + esc(t.data.note), 'dim');
    if (t.data.stale) out += para(late('הנתונים ישנים, מעל 26 שעות. הקופה לא התעדכנה.'), 'dim');
    out += sourceLine(t, s.now, 'הקופה');
    if (t.state === 'fail') out += para(late('לא התעדכן: ' + esc(t.err)), 'asof');
    return '<section class="box" id="trn" aria-labelledby="h-trn">' + out + '</section>';
  }

  /** the whole screen. s: { now, today, schedKey, refusedWhy, trnOn, ui: { hr, tr, open }, hw, clock, trn } */
  function render(s) { return hoursHtml(s) + (s.trnOn === true ? trnHtml(s) : ''); }

  /** a short hash that says whose stored view this is (never the key itself) */
  function tag(k) { var x = str(k), h = 2166136261; for (var i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return x ? 'o' + h.toString(16) : ''; }

  return { VERSION: VERSION, TRN_ON: TRN_ON, NUM_TRN_ACTION: NUM_TRN_ACTION, render: render, hoursFor: hoursFor, shares: shares, slimClock: slimClock, slimWeeks: slimWeeks, slimTrn: slimTrn, trnPeriod: trnPeriod,
    asText: asText, dmhm: dmhm, wall: wall, esc: esc, tag: tag, nameFn: nameFn };
});
