/* FREAK numbers: what the numbers screen says (nm0.1, 22/12/2026).
 * Pure: the answers in, HTML text out. No network, no storage, no console; no person's name and no figure of the shop lives in this public file.
 * Every text that came from outside goes through esc(). A tap is a data-act attribute, never an inline script.
 * Two sources, each asked on its own: the hours by week, purpose and person (schedule, mgrHoursWeeks: the decided hours, MNY-48; nothing is counted here), and the
 * tournaments (the door, action NUM_TRN_ACTION). A source that does not answer is said as not answering, never drawn as zero.
 * Works in a browser (window.FreakNumbers) and in node (the tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FreakNumbers = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // The tournaments box: its source (trn.numbers, the door) is not live, so the box is not drawn and nothing is asked. To bring it back: true here, and its help and guide
  // parts (this folder's history, 22/12/2026: numbers.html #help-trn, numbers-guide.html, numbers-quickstart.html).
  var TRN_ON = false;
  var VERSION = 'nm0.3', NUM_TRN_ACTION = 'trn.numbers', SCHEDULE = 'https://epic-pita.github.io/freak-schedule/';
  var RANGES = [['week', 'השבוע'], ['month', 'החודש'], ['prev', 'החודש הקודם']], HOUR_RANGES = RANGES.concat([['year', 'השנה']]);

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
  function hrs(n) { return num(n) ? ltr(String(Math.round(n * 100) / 100).replace(/^(-?\d+)/, function (x) { return x.replace(/\B(?=(\d{3})+(?!\d))/g, ','); })) : '—'; }
  function ils(n) {
    if (!num(n)) return '—';
    return ltr((n < 0 ? '-' : '') + '₪' + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ','));
  }
  function late(s) { return '<span class="late">' + s + '</span>'; }
  function dim(s) { return s ? '<span class="dim">' + s + '</span>' : ''; }
  function para(s, cls) { return '<p' + (cls ? ' class="' + cls + '"' : '') + '>' + s + '</p>'; }
  function btn(act, text, o) {
    o = o || {};
    return '<button type="button" data-act="' + act + '"' + (o.box ? ' data-box="' + o.box + '"' : '') + (o.v ? ' data-v="' + o.v + '"' : '') + ' class="ui-btn' + (o.quiet ? ' quiet' : '') + '"' +
      (o.pressed !== undefined ? ' aria-pressed="' + (o.pressed ? 'true' : 'false') + '"' : '') + (o.off ? ' disabled' : '') + '>' + text + '</button>';
  }
  function schedLink() { return '<a href="' + SCHEDULE + '">להיכנס לסידור פעם אחת במכשיר הזה</a>'; }

  // ---------- the answers, cut to what the screen needs ----------
  /** mgrHoursWeeks' answer → what the screen needs, or null when it is not a good answer */
  function slimWeeks(j) {
    function wait(x) { x = x || {}; return { rows: num(x.rows) ? x.rows : 0, hours: num(x.hours) ? x.hours : 0 }; }
    function month(m) {
      if (!m || typeof m !== 'object' || !Array.isArray(m.weeks) || !Array.isArray(m.groups)) return null;
      return { ym: str(m.ym), groups: m.groups.map(str), total: num(m.total) ? m.total : 0, source: str(m.source), notes: (Array.isArray(m.notes) ? m.notes : []).map(str).filter(Boolean), till: asText(m.till), waiting: wait(m.waiting),
        persons: Array.isArray(m.persons) ? m.persons.map(function (p) { return { name: str(p.name), total: num(p.total) ? p.total : 0, byGroup: p.byGroup || {}, waiting: wait(p.waiting) }; }) : null,
        weeks: m.weeks.map(function (w) { return { from: str(w.from), to: str(w.to), byGroup: w.byGroup || {}, total: num(w.total) ? w.total : 0, waiting: wait(w.waiting) }; }) };
    }
    function year(y) {
      if (!y || !Array.isArray(y.months) || !Array.isArray(y.persons)) return null;
      return { total: num(y.total) ? y.total : 0, months: y.months.map(function (m) { return { ym: str(m.ym), total: num(m.total) ? m.total : null, source: str(m.source), waiting: wait(m.waiting) }; }),
        persons: y.persons.map(function (p) { return { name: str(p.name), total: num(p.total) ? p.total : 0, byMonth: p.byMonth || {}, waiting: num(p.waiting) ? p.waiting : 0 }; }) };
    }
    var cur = month(j && j.month);
    return cur ? { asOf: asText(j.asOf), month: cur, prev: month(j.prev), year: year(j.year), lastYear: year(j.lastYear), notes: (Array.isArray(j.notes) ? j.notes : []).map(str).filter(Boolean) } : null;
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
  /** one range of the hours box → { state: 'ok' | 'empty' | 'fail', why, m (the month), from, to, byGroup, total, waiting, curWeek } */
  function hoursFor(s, r) {
    var h = s.hw && s.hw.data, today = s.today, m = h && (r === 'prev' ? h.prev : h.month), cur = null;
    if (!m) return { state: 'fail', why: 'השעות לא נקראו.' };
    m.weeks.forEach(function (w) { if (w.from <= today && today <= w.to) cur = w; });
    if (r === 'week' && !cur) return { state: 'fail', why: 'השבוע לא נמצא בתשובה של הסידור.' };
    var x = r === 'week' ? cur : m;
    return { state: x.total > 0 ? 'ok' : 'empty', m: m, from: x.from, to: x.to, byGroup: r === 'week' ? cur.byGroup : addGroups(m.weeks, m.groups), total: x.total, waiting: x.waiting, curWeek: r === 'prev' ? null : cur };
  }
  var EMPTY = { week: 'עוד אין שעות שנספרו השבוע.', month: 'עוד אין שעות שנספרו החודש.', prev: 'אין שעות בחודש הקודם.' };
  /** the hours that wait for an answer: beside the total, never in it */
  function waits(w) { return w.rows ? 'עוד ' + hrs(w.hours) + ' שעות מחכות לאישור' : ''; }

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
    return '<div class="seg ui-tabs" role="group" aria-label="תקופה">' + (box === 'hours' ? HOUR_RANGES : RANGES).map(function (r) { return btn('range', r[1], { box: box, v: r[0], pressed: cur === r[0], quiet: cur !== r[0] }); }).join('') + '</div>';
  }
  function head(box, title, help) {
    return '<div class="bh"><h2 id="h-' + box + '">' + title + '</h2><button type="button" class="help-q" data-help="' + help + '" aria-label="עזרה: ' + esc(title) + '">?</button></div>';
  }
  /** first names; where two people share a first name, the whole name */
  function nameFn(people) {
    var by = Object.create(null);
    people.forEach(function (p) { var f = first(p.name); by[f] = (by[f] || 0) + 1; });
    return function (p) { var f = first(p.name); return by[f] > 1 || p.name.indexOf('(לא ברשימת') !== -1 ? p.name : f; };
  }

  /** the year: every month, and every person's hours in every month. The server adds, nothing is counted here */
  function yearHtml(hw, now, last) {   // last: the year before, when the server has it
    var both = hw.data.year && hw.data.lastYear, y = last && both ? hw.data.lastYear : hw.data.year;
    if (!y) return failBox('hours', 'השעות של השנה לא נקראו.', hw.err) + sourceLine(hw, now, 'הסידור');
    var name = function (ym) { return monthName(ym).split(' ')[0]; }, wait = 0, shown = y.persons.filter(function (p) { return p.total > 0 || p.waiting > 0; }), nm = nameFn(shown);
    var till = y.months.filter(function (m) { return m.source === 'till'; }), all = y.months.filter(function (m) { return m.source === 'all'; });
    y.months.forEach(function (m) { wait += m.waiting.rows; });
    var span2 = function (a) { return a.length > 1 ? name(a[0].ym) + ' עד ' + name(a[a.length - 1].ym) : name(a[0].ym); };
    var num4 = function (x) { return esc(str(x.months[0] && x.months[0].ym).slice(0, 4)); };
    var out = both ? '<div class="seg ui-tabs" role="group" aria-label="שנה">' + [hw.data.year, hw.data.lastYear].map(function (x) { var on = x === y; return btn('year', num4(x), { box: 'hours', v: x === hw.data.lastYear ? 'last' : 'this', pressed: on, quiet: !on }); }).join('') + '</div>' : '';
    out += '<div class="cols"><div>' + para('<b>' + (y === hw.data.year ? 'השנה, ' : '') + num4(y) + ': ' + hrs(y.total) + ' שעות</b>');
    out += '<table><thead><tr><th scope="col">חודש</th><th scope="col">שעות</th></tr></thead><tbody>' + y.months.map(function (m) {
      return '<tr><th scope="row">' + name(m.ym) + '</th><td>' + (m.total === null ? 'לא נקרא' : hrs(m.total)) + '</td></tr>' + (m.waiting.rows ? '<tr><td colspan="2" class="dim">' + waits(m.waiting) + '</td></tr>' : '');
    }).join('') + '</tbody></table>' + (wait ? para(dim('השעות שמחכות לא בסכום')) : '') + (y === hw.data.year ? hw.data.month.notes : (hw.data.prev && str(hw.data.prev.ym).slice(0, 4) === num4(y) ? hw.data.prev.notes : [])).map(function (n) { return para(late(name((y === hw.data.year ? hw.data.month : hw.data.prev).ym) + ': ' + esc(n))); }).join('') + '</div><div>';
    if (!shown.length) out += para('אין פירוט לפי עובד לשנה הזאת.', 'dim') + '</div></div>';
    else out += '<details class="sub" data-row="people" open><summary class="link">לפי עובד</summary><ul class="who">' + shown.map(function (p) {
      var parts = y.months.filter(function (m) { return num(p.byMonth[m.ym]) && p.byMonth[m.ym] > 0; }).map(function (m) { return name(m.ym) + ' ' + hrs(p.byMonth[m.ym]); }).join(', ');
      return '<li><b>' + esc(nm(p)) + '</b> ' + hrs(p.total) + ' שעות' + (parts ? '<br><span class="dim">' + parts + '</span>' : '') + (p.waiting > 0 ? '<br><span class="dim">' + waits({ rows: 1, hours: p.waiting }) + '</span>' : '') + '</li>';
    }).join('') + '</ul></details></div></div>';
    out += (till.length ? para(span2(till) + ': מקור הקופה', 'asof') : '') + (all.length ? para(span2(all) + ': מקור קופה, שעון, דיווחי מנחים ותיקונים שאושרו', 'asof') : '');
    return out + (hw.err ? sourceLine(hw, now, 'הסידור') : para('נכון ל-' + ltr(hw.asText || dmhm(hw.at)), 'asof'));
  }
  function hoursHtml(s) {
    var r = s.ui.hr, hw = s.hw, open = '<section class="box" id="hours" aria-labelledby="h-hours">', out = open + head('hours', 'שעות לפי מטרה', 'hours') + seg('hours', r);
    if (!s.schedKey) return out + (s.refusedWhy ? para(late('הסידור לא נתן את השעות: ' + esc(s.refusedWhy))) : '') + para('כדי לראות שעות צריך ' + schedLink() + '.') + '</section>';
    if (!hw) return out + para('<span class="wait">נטען…</span>') + '</section>';
    if (r === 'year' && hw.data) return out + yearHtml(hw, s.now, s.ui.yr === 'last') + '</section>';
    var f = hoursFor(s, r), src = f.m ? f.m.source : '', what = src === 'all' ? 'קופה, שעון, דיווחי מנחים ותיקונים שאושרו' : src === 'till' ? 'הקופה' : 'השעון של הסידור';
    if (f.state === 'fail') return out + failBox('hours', f.why, hw.err) + sourceLine(hw.data ? hw : null, s.now, 'הסידור') + '</section>';
    var m = f.m, label = r === 'week' ? 'השבוע, ' + span(f.from, f.to) : r === 'prev' ? 'החודש הקודם, ' + monthName(m.ym) : 'החודש, ' + monthName(m.ym);
    out += '<div class="cols"><div>';
    (hw.data.notes || []).concat(m.notes).forEach(function (n) { out += para(late(esc(n)), 'note'); });   // the server's own warnings, on the answer and on this month
    if (f.state === 'empty') out += para(label, 'dim') + para(EMPTY[r]);
    else {
      out += para('<b>' + label + ': ' + hrs(f.total) + ' שעות</b>');
      out += '<ul class="parts">' + shares(f.byGroup, m.groups, f.total).map(function (x) {
        return '<li><span class="nm">' + esc(x.name) + '</span><span class="bar" role="img" aria-label="' + x.pct + ' אחוז"><i style="width:' + x.pct + '%"></i></span><span class="val">' + hrs(x.hours) + ' <small>' + ltr(x.pct + '%') + '</small></span></li>';
      }).join('') + '</ul>';
    }
    if (f.waiting.rows) out += para('<b>' + waits(f.waiting) + '</b> ' + dim('הן לא בסכום'));
    out += '</div><div>';
    var weeks = m.weeks.filter(function (w) { return w.from <= s.today; });      // a week that has not begun is not a week of 0 hours
    if (weeks.length && r !== 'week') {
      out += '<table><thead><tr><th scope="col">שבוע</th><th scope="col">שעות</th></tr></thead><tbody>' + weeks.map(function (w) {
        return '<tr' + (f.curWeek === w ? ' class="now"' : '') + '><th scope="row">' + span(w.from, w.to) + (f.curWeek === w ? ' ' + dim('השבוע') : '') + '</th><td>' + hrs(w.total) + '</td></tr>';
      }).join('') + '</tbody></table>';
    }
    var people;
    if (r === 'week') people = para('לפי עובד יש רק לחודש.', 'dim');
    else if (!m.persons) people = para(late('לפי עובד לא נקרא.'), 'dim');
    else {
      var shown = m.persons.filter(function (p) { return p.total > 0 || p.waiting.rows; }), nm = nameFn(shown);
      people = shown.length ? '<ul class="who">' + shown.map(function (p) {
        var parts = m.groups.filter(function (g) { return num(p.byGroup[g]) && p.byGroup[g] > 0; }).map(function (g) { return esc(g) + ' ' + hrs(p.byGroup[g]); }).join(', ');
        return '<li><b>' + esc(nm(p)) + '</b> ' + hrs(p.total) + ' שעות' + (parts ? '<span class="dim">: ' + parts + '</span>' : '') + (p.waiting.rows ? '<br><span class="dim">' + waits(p.waiting) + '</span>' : '') + '</li>';
      }).join('') + '</ul>' : para('אין שעות לאף עובד בחודש הזה.', 'dim');
    }
    if (r === 'week') out += people + '</div></div>';     // one sentence needs no line to open
    else out += '<details class="sub" data-row="people"' + (s.ui.open.people ? ' open' : '') + '><summary class="link">לפי עובד</summary>' + people + '</details></div></div>';
    out += sourceLine(hw, s.now, what) + (m.till ? para('הקופה נקראה ב-' + ltr(m.till), 'asof') : '');
    out += '<a class="go" href="' + SCHEDULE + '">אישור שעות ותיקונים נעשים בסידור</a>';
    return out + '</section>';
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

  /** the whole screen. s: { now, today, schedKey, refusedWhy, trnOn, ui: { hr, tr, open }, hw, trn } */
  function render(s) { return hoursHtml(s) + (s.trnOn === true ? trnHtml(s) : ''); }

  /** a short hash that says whose stored view this is (never the key itself) */
  function tag(k) { var x = str(k), h = 2166136261; for (var i = 0; i < x.length; i++) { h ^= x.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return x ? 'o' + h.toString(16) : ''; }

  return { VERSION: VERSION, TRN_ON: TRN_ON, NUM_TRN_ACTION: NUM_TRN_ACTION, render: render, hoursFor: hoursFor, shares: shares, slimWeeks: slimWeeks, slimTrn: slimTrn, trnPeriod: trnPeriod,
    asText: asText, dmhm: dmhm, wall: wall, esc: esc, tag: tag, nameFn: nameFn };
});
