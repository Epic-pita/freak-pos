/* FREAK "מה רץ ברקע": what the screen says (flp0.1, 22/12/2026; plan 09, P-09-floor).
 * Pure: the server's answer in, HTML text out. No network, no storage. Every text that came from outside goes through esc(); a tap is a data-act attribute.
 * Times of the server are 'yyyy-mm-dd HH:MM', Israel time. Works in a browser (window.FreakFloor) and in node (the tests). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FreakFloor = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var STATE = { ok: 'תקין', warn: 'איחור אחד', bad: 'לא רץ', grey: 'לא נקרא' }, RANK = { bad: 0, warn: 1, grey: 2, ok: 3 };
  var CALL = 'אם זה נשאר אדום יותר משעתיים, מודיעים למי שאחראי על המערכות.';
  var TRY = 'קודם בודקים שהמחשב בחנות דלוק ומחובר לרשת.';
  /** what a job feeds and what the team sees when it is late; then what to try. By the alarm's id; a job that is not here gets CALL. */
  var HELP = {
    INV: ['מעדכנת את גיליון המלאי לפי הקופה. כשהיא מאחרת, הכמויות והמכירות בגיליון ובמסך הבית הן מהריצה האחרונה.',
      TRY + ' אם כתוב "נעצרה בבדיקת בטיחות", הריצה הבאה כנראה תיעצר באותה נקודה. במקרה כזה מודיעים למי שאחראי על המערכות.'],
    SUP: ['בונה את הרשימה במסך משימות הספקים. כשהיא מאחרת, הרשימה היא מהריצה האחרונה.', TRY + ' היא מתחילה לבד בשעה הבאה.'],
    CAT: ['קוראת מהספקים מחירים ומה יש אצלם. כשהיא מאחרת, המחירים והזמינות בדפי ההזמנה הם מהפעם האחרונה.', TRY + ' היא תתחיל לבד מחר בבוקר.'],
    REP: ['המחשב מספר כאן מתי כל עבודה שלו רצה. כשהדיווח מאחר, גם השעות של שאר עבודות המחשב במסך הזה ישנות.', TRY + ' הדיווח חוזר לבד בשעה הבאה.'],
    ORD: ['מעדכנת את דפי ההזמנה לספקים בכל בוקר. כשהיא מאחרת, ההצעות בדפים הן של אתמול.', TRY + ' אם צריך להזמין היום, מודיעים למי שאחראי על המערכות לפני שמזמינים.'],
    CNP: ['מעבירה ספירות מאפליקציית הספירה לגיליון המלאי. כשהיא מאחרת, הספירות שמורות באפליקציה ועוד לא מופיעות בגיליון. לא סופרים שוב.', TRY + ' היא מתחילה לבד בכל שעה.'],
    CNC: ['מעדכנת את רשימת המוצרים באפליקציית הספירה. כשהיא מאחרת, מוצר חדש לא נמצא בסריקה.', TRY],
    CNG: ['מחפשת מוצרים שרשומים במלאי ואולי לא נמצאים בחנות. כשהיא מאחרת, הרשימה היא של אתמול.', TRY + ' זה לא דחוף, אפשר לחכות לבוקר הבא.'],
    CNW: ['מכינה את רשימת הספירה של השבוע. כשהיא מאחרת, הרשימה היא של אתמול.', TRY],
    POS: ['מעדכנת את המוצרים והמחירים בקופת הדוכן. כשהיא מאחרת, מוצר חדש או מחיר חדש חסרים בקופה.', TRY + ' אם יש היום דוכן, מריצים שוב לפני שיוצאים.'],
    CPY: ['שומרת בכל ערב עותק של הקוד של המערכות מחוץ למחשב. בחנות לא מרגישים כשהיא מאחרת.', 'היא תנסה שוב מחר בערב. אם היא אדומה יומיים, מודיעים למי שאחראי על המערכות.'],
    HRS: ['מביאה מכספית את שעות העבודה. כשהיא מאחרת, השעות שהגיעו מכספית הן של אתמול.', TRY + ' היא תתחיל לבד מחר בבוקר.'],
    SOR: ['קוראת את ההזמנות מהאתר. כשהיא מאחרת, הזמנה חדשה עוד לא מופיעה אצלנו. את ההזמנה עצמה רואים תמיד בוויקס.', 'היא מתחילה לבד כל 10 דקות.'],
    CMP: ['מביאה מהאתר את ההרשמות לימי הכיף. כשהיא מאחרת, הרשמה חדשה עוד לא מופיעה בגיליון.', 'היא מתחילה לבד כל 10 דקות.'],
    ONE: ['מביאה מהאתר את הנרשמים לוואן-שוטים. כשהיא מאחרת, נרשם חדש עוד לא מופיע בגיליון.', 'היא מתחילה לבד כל חצי שעה.'],
    CDG: ['שולחת בבוקר את רשימת ההורים שצריך לחזור אליהם לגבי ימי הכיף. כשהיא לא רצה, הרשימה לא מגיעה למייל.', 'היום פותחים את הגיליון של ימי הכיף ועוברים על הרשימה שם.'],
    ODG: ['שולחת בבוקר את רשימת מי שצריך לחזור אליו לגבי וואן-שוטים. כשהיא לא רצה, הרשימה לא מגיעה למייל.', 'היום פותחים את הגיליון של הוואן-שוטים ועוברים על הרשימה שם.']
  };

  // ---------- words and hours ----------
  function str(v) { return v === null || v === undefined ? '' : String(v); }
  function esc(s) { return str(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function day(iso, n) { return new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n)).toISOString().slice(0, 10); }
  function hm(stamp) { return str(stamp).slice(11, 16); }
  /** '2026-10-20 14:25' seen on `today` → 'ב-14:25', 'מחר ב-14:25', 'אתמול ב-14:25', 'ב-18/10 בשעה 14:25' */
  function at(stamp, today) {
    var s = str(stamp), d = s.slice(0, 10), h = 'ב-' + hm(s);
    if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(s)) return '';
    return d === today ? h : d === day(today, 1) ? 'מחר ' + h : d === day(today, -1) ? 'אתמול ' + h : 'ב-' + d.slice(8) + '/' + d.slice(5, 7) + ' בשעה ' + hm(s);
  }
  /** the alarm's 'dd/MM HH:mm' (its '—' = never) */
  function last(v, today) {
    var m = /^(\d\d)\/(\d\d) (\d\d:\d\d)$/.exec(str(v)), d = m && m[2] + '-' + m[1];
    if (!m) return 'עוד לא ידוע מתי רצה';
    return 'רצה לאחרונה: ' + (d === today.slice(5) ? 'היום' : d === day(today, -1).slice(5) ? 'אתמול' : m[1] + '/' + m[2]) + ' ' + m[3];
  }
  /** the alarm's note; the reason a sheet could not be read is a sentence of Google in English, so the screen says it in words */
  function note(r) { return r.state === 'grey' ? 'האזעקה לא הצליחה לקרוא מתי היא רצה. אולי היא רצה כרגיל.' : str(r.note); }

  // ---------- a request ----------
  function open(a) { return !!a && (a.phase === 'asked' || a.phase === 'silent' || a.phase === 'running'); }
  /** → { tag, cls, text } of a request, or null */
  function ask(a, me, today) {
    if (!a) return null;
    var by = (a.who === me ? 'ביקשתם ' : 'כבר ביקשו ') + at(a.at, today) + '.', when = at(a.answered, today), started = 'המחשב הפעיל אותה ' + when;
    switch (a.phase) {
      case 'asked': return { tag: 'ביקשו', cls: 'wait', text: by + ' המחשב יתחיל אותה ' + at(a.due, today) + '.' };
      case 'silent': return { tag: 'המחשב לא ענה', cls: 'bad', text: by + ' המחשב היה אמור להתחיל אותה ' + at(a.due, today) + '. ' + TRY + ' הבקשה מחכה לו עד ' + at(a.until, today).replace(/^ב-/, '') + '.' };
      case 'running': return { tag: 'רצה', cls: 'wait', text: started + '. עוד לא הגיע סימן שהיא הסתיימה. לפעמים הוא מגיע רק אחרי שעה.' };
      case 'done': return { tag: 'הסתיימה', cls: 'ok', text: started + ' והיא הסתיימה.' };
      case 'failed': return { tag: 'נכשלה', cls: 'bad', text: started + ' והיא הסתיימה בתקלה' + (a.text ? ' (קוד ' + a.text + ')' : '') + '. אם גם ניסיון שני נכשל, מודיעים למי שאחראי על המערכות.' };
      case 'nosign': return { tag: 'אין סימן שהסתיימה', cls: 'bad', text: started + ' ומאז לא הגיע סימן שהיא הסתיימה. אפשר לבקש שוב.' };
      case 'busy': return { tag: 'כבר רצה', cls: 'wait', text: 'כשהמחשב קרא את הבקשה, ' + when + ', העבודה כבר רצה. הוא לא הפעיל אותה פעם שנייה.' };
      case 'expired': return { tag: 'הבקשה פגה', cls: 'bad', text: by + ' המחשב לא היה זמין ולכן היא לא רצה. אפשר לבקש שוב.' };
      case 'missing': return { tag: 'לא הופעלה', cls: 'bad', text: 'העבודה הזאת לא קיימת במחשב. מודיעים למי שאחראי על המערכות.' };
      default: return { tag: 'לא הופעלה', cls: 'bad', text: 'המחשב ענה ' + when + '. ' + (a.text || 'אפשר לבקש שוב.') };
    }
  }

  // ---------- the order ----------
  /** a job that wants an eye: not green, or somebody asked for it and the story is not over */
  function wants(r) { return r.state !== 'ok' || (!!r.ask && r.ask.phase !== 'done' && r.ask.phase !== 'busy'); }
  /** ids in the order of the screen. While `old` still tells the truth (same jobs, each in its right part) it stays: no row moves under a finger. */
  function arrange(old, rows) {
    var key = function (l) { return l.slice().sort().join(' '); }, eye = rows.filter(wants), rest = rows.filter(function (r) { return !wants(r); }), ids = function (l) { return l.map(function (r) { return r.id; }); };
    if (old && key(old.eye) === key(ids(eye)) && key(old.rest) === key(ids(rest))) return old;
    return { eye: ids(eye.slice().sort(function (a, b) { return (a.state in RANK ? RANK[a.state] : 2) - (b.state in RANK ? RANK[b.state] : 2); })), rest: ids(rest) };
  }

  // ---------- drawing ----------
  function helpQ(id, what) { return '<p class="help-at"><button type="button" class="help-q" data-help="' + id + '" aria-label="עזרה: ' + what + '">?</button></p>'; }
  /** may a button be drawn for this job now? S.live = the rows are the server's of this minute and not the phone's old copy */
  function may(S, r) { return !!(S.live && S.srv.can && !S.srv.pcOff && r.rerun && !open(r.ask)); }
  function job(S, r) {
    var st = STATE[r.state] ? r.state : 'grey', a = ask(r.ask, S.srv.me, S.today), h = HELP[r.id], isOpen = S.open[r.id] === undefined ? st === 'bad' || st === 'warn' || !!(a && a.cls === 'bad') : S.open[r.id];
    var n = note(r), said = S.said[r.id], b = '';
    if (a) b += '<p class="ask ' + a.cls + '"><b>' + esc(a.tag) + '.</b> ' + esc(a.text) + '</p>';
    if (said) b += '<p class="ask ' + (said.cls || 'bad') + '" role="status">' + esc(said.text) + '</p>';
    if (n) b += '<p>' + esc(n) + '</p>';
    if (st === 'bad' || st === 'warn') b += '<h3 class="ui-t">מה עושים</h3>' + (h ? '<p>' + esc(h[0]) + '</p><p>' + esc(h[1]) + '</p>' : '') + (r.id === 'CPY' ? '' : '<p>' + CALL + '</p>');
    else if (h) b += '<p>' + esc(h[0]) + '</p>';
    if (r.where === 'google') b += '<p class="ui-dim">רץ בגוגל, לא במחשב. אי אפשר להריץ מכאן.</p>';
    else if (!r.rerun && S.srv.can) b += '<p class="ui-dim">אי אפשר להריץ אותה מכאן. היא מתחילה לבד ' + (r.where === 'hourly' ? 'בכל שעה' : 'פעם ביום') + '.</p>';
    if (S.sending[r.id]) b += '<div class="acts ui-acts"><button type="button" class="ui-btn" disabled>נשלח…</button></div>';
    else if (may(S, r)) b += '<div class="acts ui-acts"><button type="button" class="ui-btn main" data-act="run" data-id="' + esc(r.id) + '">להריץ שוב</button><button type="button" class="help-q" data-help="run" aria-label="עזרה: להריץ שוב">?</button></div><p class="ui-dim">המחשב יתחיל אותה ' + esc(at(S.srv.next, S.today)) + '.</p>';
    else if (S.live && !S.srv.can && !S.srv.asksError && r.rerun && st === 'bad') b += '<p class="ui-dim">רק מי שקיבל הרשאה מריץ שוב.</p>';
    return '<details class="row job ui-card" data-row="' + esc(r.id) + '"' + (isOpen ? ' open' : '') + '><summary><i class="dot ' + st + '"></i><span class="v"><b>' + esc(r.name) + '</b>' +
      '<span class="sub"><span class="st ' + st + '">' + STATE[st] + '</span> <span class="ui-dim">' + esc(last(r.last, S.today)) + '</span></span>' +
      (a && !isOpen ? '<span class="sub ' + a.cls + '">' + esc(a.tag) + '</span>' : '') + '</span></summary><div class="more">' + b + '</div></details>';
  }
  function render(S) {
    var s = S.srv, by = {}, part, h = '';
    if (!s) return S.err ? '' : '<p class="ui-empty">טוענים…</p>';
    if (!s.rows || !s.rows.length) return '<p class="alert ui-bad">הרשימה הגיעה ריקה וזה לא תקין. לחצו "רענון". אם היא עדיין ריקה, מודיעים למי שאחראי על המערכות.</p>';
    s.rows.forEach(function (r) { by[r.id] = r; });
    part = function (ids) { return ids.map(function (id) { return job(S, by[id]); }).join(''); };
    h += '<div class="tops">';
    if (s.pcOff) h += '<p class="alert ui-bad" role="alert">נראה שהמחשב בחנות כבוי או בלי אינטרנט. מדליקים אותו ומחברים לרשת והעבודות חוזרות לבד.</p>';
    if (s.asksError) h += '<p class="alert ui-bad">אי אפשר לבקש הרצה עכשיו, כי רשימת הבקשות השתנתה. מודיעים למי שאחראי על המערכות.</p>';
    h += '</div><section class="part" id="eye"><h2 class="ui-t">צריך לבדוק</h2>' + (S.order.eye.length ? part(S.order.eye) : '<p class="ui-empty">אין כרגע עבודה שצריך לבדוק.</p>') + helpQ('late', 'כשעבודה מאחרת') + '</section>';
    h += '<section class="part" id="rest"><h2 class="ui-t">רצות כסדר</h2>' + (S.order.rest.length ? part(S.order.rest) : '<p class="ui-empty">אף עבודה לא מסומנת עכשיו כתקינה.</p>') + helpQ('colours', 'מה אומרים הצבעים') + '</section>';
    return h;
  }

  /** a short stamp of whose view is kept on the phone; not a secret and not a way back to one */
  function tag(s) { var h = 5381; s = str(s); if (!s) return ''; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36) + s.length; }
  return { STATE: STATE, HELP: HELP, CALL: CALL, esc: esc, hm: hm, at: at, last: last, note: note, ask: ask, open: open, wants: wants, arrange: arrange, may: may, render: render, tag: tag };
});
