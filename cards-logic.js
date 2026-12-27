/* FREAK card offers: the reader of a seller's list, every sentence and every state of the screen (cl2.0, 25/12/2026). Pure: no network, no storage, no clock.
 * cards-page.js asks, keeps and sends, then hands one state object to render(). Runs in the page (window.FreakCards) and under node (the tests).
 * The sums that are kept are the server's (L1x_Card.gs). offerSums() here makes the same ones while a person types, by the same rule; a test holds the two together. */
(function (root) {
  'use strict';
  var LET = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
  var OLD_DAYS = 7;
  var GAMES = [{ id: 'mtg', he: "מג'יק" }, { id: 'pkm', he: 'פוקימון' }, { id: 'ygo', he: 'יו-גי-הו' }, { id: 'op', he: 'וואן פיס' }, { id: 'lor', he: 'לורקנה' }, { id: 'rift', he: 'ריפטבאונד' }, { id: 'other', he: 'אחר' }];
  var CONDS = ['NM', 'LP', 'MP', 'HP', 'DMG'];
  var KINDS = { normal: 'רגיל', foil: 'פויל', etched: 'פויל חרוט', holo: 'הולו', reverse: 'ריברס הולו', '1st': 'מהדורה ראשונה', '1st holo': 'מהדורה ראשונה, הולו', unlimited: 'Unlimited', 'unlimited holo': 'Unlimited, הולו' };
  var FINISHES = { mtg: ['normal', 'foil', 'etched'], pkm: ['normal', 'holo', 'reverse', '1st', '1st holo', 'unlimited', 'unlimited holo'], other: ['normal', 'foil'] };
  var SOURCES = ['TCGplayer', 'PriceCharting', 'eBay', 'אחר'];
  var N = { graded: 'מדורג' };
  var MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

  // ---------- small helpers (the same as the other screens') ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var F = null;
  function wall(ms) {
    if (!F) F = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
    var p = {}; F.formatToParts(new Date(ms)).forEach(function (x) { p[x.type] = x.value; });
    return { iso: p.year + '-' + p.month + '-' + p.day, hm: (p.hour === '24' ? '00' : p.hour) + ':' + p.minute };
  }
  function utc(iso) { return Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)); }
  function days(a, b) { return Math.round((utc(b) - utc(a)) / 86400000); }
  function dow(iso) { return new Date(utc(iso)).getUTCDay(); }
  function dm(iso) { return iso ? +iso.slice(8, 10) + '/' + +iso.slice(5, 7) : ''; }
  function dmy(iso, today) { return dm(iso) + (iso && today && iso.slice(0, 4) !== today.slice(0, 4) ? '/' + iso.slice(2, 4) : ''); }
  function stamp(s, today) { var m = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/.exec(String(s || '')); return m ? dmy(m[1], today) + (m[2] ? ' ' + m[2] : '') : ''; }
  function ago(ms, now) { var m = Math.floor((now - ms) / 60000); return m < 1 ? 'עכשיו' : m === 1 ? 'לפני דקה' : m < 60 ? 'לפני ' + m + ' דקות' : 'ב-' + (wall(ms).iso === wall(now).iso ? '' : dm(wall(ms).iso) + ' ') + wall(ms).hm; }
  function tag(s) { if (!s) return ''; var h = 5381; for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(16); }
  function num(n) { return Number(n).toLocaleString('en-US'); }
  function money(n) { return Number(n).toLocaleString('en-US', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }); }
  function nis(n) { return '<bdi class="sum">' + money(n) + ' ₪</bdi>'; }
  function usd(n) { return '<bdi>$' + Number(n).toFixed(2) + '</bdi>'; }
  function many(n, one, more) { return n === 1 ? one : num(n) + ' ' + more; }
  function cards(n) { return many(n, 'קלף אחד', 'קלפים'); }
  /** typed text → one line without control or direction characters (what the server also does to it). Nothing is cut: a text that is too long is refused by the server in words. */
  function clean(s) { return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function game(v) { return GAMES.filter(function (g) { return g.id === v || g.he === v; })[0] || GAMES[GAMES.length - 1]; }

  // ---------- a seller's file: data only ----------
  var STRANGE = 'הקובץ לא נקרא. צריך קובץ CSV או טקסט. קובץ אקסל שומרים כ-CSV.';
  /** the bytes of a file → { text } or { bad: a sentence }. Nothing in it is ever run or drawn: it is letters, cut into lines. */
  function decode(bytes) {
    var b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), t = null, i;
    if (!b.length) return { bad: 'הקובץ ריק.' };
    try {
      if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) t = new TextDecoder(b[0] === 0xff ? 'utf-16le' : 'utf-16be', { fatal: true }).decode(b);
      else {
        for (i = 0; i < b.length; i++) if (b[i] === 0) return { bad: STRANGE };            // Excel, a picture, a zip: a text has no zero bytes
        try { t = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { t = new TextDecoder('windows-1255').decode(b); }   // a CSV of a Hebrew Excel
      }
    } catch (e) { return { bad: STRANGE }; }
    return strange(t) ? { bad: STRANGE } : { text: t };
  }
  /** a text that is not a list: a program, a web page, a document, a mess */
  function strange(t) {
    var s = String(t).replace(/^\ufeff/, '');
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u0080-\u009f\ufffd]/.test(s)) return true;
    if (/^\s*(<|%PDF|\{|PK|MZ|#!)/.test(s)) return true;
    return s.split(/\r\n?|\n/).some(function (l) { return l.length > 2000; });
  }

  // ---------- the list reader ----------
  var COLS = { qty: ['quantity', 'qty', 'count', 'amount', 'כמות'], name: ['card name', 'name', 'שם הקלף', 'card', 'product name', 'שם'],
    set: ['set code', 'set', 'edition', 'expansion', 'set name', 'סט'], num: ['collector number', 'card number', 'number', '#', 'מספר'],
    cond: ['condition', 'cond', 'מצב', 'מצב הקלף'], finish: ['printing', 'finish', 'foil', 'גימור'] };
  var LONE = /^(deck|main ?(deck|board)?|side ?board|commander|companion|maybe ?board|tokens?|lands?|creatures?|spells?|trades?|binder|total|עסקה|סה"?כ|רשימה|קלפים)\s*:?\s*(\(?\d+\)?)?$/i;
  function cond(s) {
    var c = String(s || '').toLowerCase().replace(/[._-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/ (foil|holofoil|reverse holofoil|1st edition|unlimited|etched)$/, '');
    var M = { NM: ['nm', 'near mint', 'mint', 'm', 'nm/m', 'nm mt', 'nearmint', 'כמו חדש', 'חדש'], LP: ['lp', 'lightly played', 'light played', 'light play', 'excellent', 'ex', 'sp', 'slightly played', 'משומש קל'],
      MP: ['mp', 'moderately played', 'moderate play', 'played', 'pl', 'משומש'], HP: ['hp', 'heavily played', 'heavy play', 'משומש מאוד'], DMG: ['dmg', 'damaged', 'poor', 'd', 'פגום'] };
    for (var k in M) if (M[k].indexOf(c) >= 0) return k;
    return '';
  }
  function finish(s) {
    var f = String(s || '').toLowerCase().replace(/[*_-]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!f) return '';
    if (/^(normal|regular|non ?foil|no|false|0|רגיל|לא)$/.test(f)) return 'normal';
    if (/^(foil|f|yes|true|1|traditional foil|פויל|כן)$/.test(f)) return 'foil';
    if (/^(etched|foil etched|etched foil|e|פויל חרוט)$/.test(f)) return 'etched';
    if (/^(reverse|reverse ?holo|reverse ?holofoil|ריברס|ריברס הולו)$/.test(f)) return 'reverse';
    if (/^(holo|holofoil|holo foil|הולו)$/.test(f)) return 'holo';
    if (/^1st edition (holo|holofoil)$/.test(f)) return '1st holo';
    if (/^(1st|1st edition|1st edition normal|first edition|מהדורה ראשונה)$/.test(f)) return '1st';
    if (/^unlimited( normal)?$/.test(f)) return 'unlimited';
    if (/^unlimited (holo|holofoil)$/.test(f)) return 'unlimited holo';
    return clean(s);                                  // a word we do not know stays as it was written, so the line asks and nothing is guessed
  }
  /** a text of cells → rows of [{ cells, n, raw }]; quoted commas and quoted new lines are one cell */
  function rows(text, d) {
    var out = [], cells = [], c = '', q = false, n = 1, start = 1, from = 0, i, ch;
    var end = function (to) { cells.push(c); out.push({ cells: cells, n: start, raw: text.slice(from, to) }); cells = []; c = ''; };
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { c += '"'; i++; } else q = false; } else { c += ch; if (ch === '\n') n++; } }
      else if (ch === '"' && c.trim() === '') { q = true; c = ''; }
      else if (ch === d) { cells.push(c); c = ''; }
      else if (ch === '\n') { end(i); n++; start = n; from = i + 1; }
      else c += ch;
    }
    if (q) return null;                                   // a quote that never closes would swallow the rest of the list
    if (c || cells.length) end(text.length);
    return out;
  }
  function line(o) { return { qty: o.qty || 1, name: o.name, set: o.set || '', num: o.num || '', cond: o.cond || '', finish: o.finish || '' }; }
  function badName(s) { return !s || s.length > 1000 || !/[a-zA-Z\u0590-\u05ff\u00c0-\uffff]/.test(s) || /^[=@|]/.test(s) || LONE.test(s); }
  /** one plain line → a card, or null when it is not understood. '4 Name', '4x Name', 'Name x4', '4 Name (SET) 123', '1 Name [SET]', 'Name 58/102' */
  function plain(s) {
    var t = clean(s), qty = 1, set = '', no = '', fin = '', m;
    if (/^(\/\/|#)/.test(t)) return null;                 // a remark: a person looks, it is never dropped
    if (/^\d+\s*[,;\t|]/.test(t) || /\D,\S|,[^\s\d]/.test(t)) return null;   // a row of a table that came without its header
    if (/^\d+[^\s\d]/.test(t) && !/^\d+[x×]\s/i.test(t)) return null;       // '4Island': four of them, or a name that begins with a number
    if ((m = /\s+\*?(F|E|foil|etched)\*?$/i.exec(t)) && (/\*/.test(m[0]) || /^\s+(foil|etched)$/i.test(m[0]))) { fin = finish(m[1]); t = t.slice(0, m.index); }
    if ((m = /^(\d+)\s*[x×]?\s+(.+)$/i.exec(t))) { qty = +m[1]; t = m[2]; }
    else if ((m = /^(.+?)\s+[x×]\s*(\d+)$/i.exec(t))) { qty = +m[2]; t = m[1]; }
    if ((m = /^(.+?)\s+[([]([A-Za-z0-9]{2,6})[)\]](?:\s+#?([A-Za-z]*\d+[A-Za-z★]*))?$/.exec(t))) { t = m[1]; set = m[2].toUpperCase(); no = m[3] || ''; }
    else if ((m = /^(.+?)\s+#?([A-Za-z]{0,4}\d+)\/[A-Za-z]{0,4}\d+$/.exec(t))) { t = m[1]; no = m[2]; }
    else if ((m = /^(.+?)\s+([A-Z0-9]{2,5}-[A-Z]{0,2}\d{1,4})$/.exec(t))) { t = m[1]; set = m[2]; }
    t = t.trim();
    return badName(t) || !(qty >= 1 && qty <= 99999) ? null : line({ qty: qty, name: t, set: set, num: no, finish: fin });
  }
  /** any list → { lines: [{ qty, name, set, num, cond, finish }], unread: [{ n, text }], bad }. Every line that is not empty is in one of the two. */
  function readList(text) {
    var t = String(text == null ? '' : text).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'), out = { lines: [], unread: [] };
    if (strange(t)) return { lines: [], unread: [], bad: STRANGE };
    var all = t.split('\n'), i = 0;
    while (i < all.length && !all[i].trim()) i++;
    var first = all[i] || '', d = ['\t', ';', ','].filter(function (x) { return first.indexOf(x) >= 0; }).sort(function (a, b) { return first.split(b).length - first.split(a).length; })[0];
    var head = (d ? first.split(d) : [first]).map(function (h) { return clean(h.replace(/^\s*"|"\s*$/g, '')).toLowerCase(); }), at = {}, k;
    for (k in COLS) for (var w = 0; w < COLS[k].length && at[k] === undefined; w++) if (head.indexOf(COLS[k][w]) >= 0) at[k] = head.indexOf(COLS[k][w]);
    var isTable = d ? Object.keys(at).length >= (at.name !== undefined ? 1 : 2) : at.name !== undefined && head[0] !== 'card';
    if (!isTable) {
      all.forEach(function (raw, j) {
        var s = raw.trim();
        if (!s) return;
        var l = plain(s); if (l) out.lines.push(l); else out.unread.push({ n: j + 1, text: clean(s) });
      });
      return out;
    }
    var body = all.slice(i).join('\n'), table = rows(body, d || '\u0001') || body.split('\n').map(function (r, j) { return { cells: d ? r.split(d) : [r], n: j + 1, raw: r }; });
    table.slice(1).forEach(function (r) {
      if (!r.raw.replace(d ? new RegExp('[' + (d === '\t' ? '\\t' : d) + '"\\s]', 'g') : /\s/g, '')) return;
      var g = function (c) { return at[c] === undefined ? '' : clean(r.cells[at[c]]); }, q = g('qty').replace(/\.0+$/, ''), nm = at.name === undefined ? '' : clean(r.cells[at.name]);
      var qty = q === '' ? 1 : /^\d{1,5}$/.test(q) ? +q : 0;
      // a comma inside a name with no quotes moves every cell after it: more cells than the header has, or a cell after the name that begins with a space
      var moved = r.cells.slice(head.length).some(function (x) { return x.trim(); }) || (d === ',' && at.name !== undefined && !/,\s/.test(first) && /^\s+\S/.test(r.cells[at.name + 1] || ''));
      if (moved || badName(nm) || qty < 1) { out.unread.push({ n: i + r.n, text: clean(r.raw) }); return; }
      var c = g('cond'), f = finish(g('finish'));
      if (!f && / (foil|holofoil)$/i.test(c)) f = / foil$/i.test(c) ? 'foil' : / reverse holofoil$/i.test(c) ? 'reverse' : 'holo';
      out.lines.push(line({ qty: qty, name: nm, set: g('set'), num: g('num'), cond: cond(c), finish: f }));
    });
    return out;
  }

  // ---------- a line: its price, its source and what is unsure about it ----------
  function hasPrice(l) { return !!usdOf(l.usd); }                       // by the same reading as the save: what is saved is what is counted on the screen, also $7 and 1,5
  function usdOf(s) { var t = String(s == null ? '' : s).trim().replace(/^\$/, '').replace(',', '.'); return t === '' ? '' : /^\d{1,6}(\.\d{1,2})?$/.test(t) && +t > 0 && +t <= 100000 ? String(+t) : null; }
  /** 'TCGplayer 22/12' → the day it says, as yyyy-mm-dd: the last such day that is not after today */
  function srcDay(src, today) {
    var m = /(\d{1,2})\/(\d{1,2})(?:\/(\d{2}))?$/.exec(src || ''); if (!m) return '';
    var y = m[3] ? 2000 + +m[3] : +today.slice(0, 4), iso = y + '-' + pad(+m[2]) + '-' + pad(+m[1]);
    return !m[3] && iso > today ? (y - 1) + iso.slice(4) : iso;
  }
  function undated(l) { return hasPrice(l) && !/\d{1,2}\/\d{1,2}(\/\d{2})?$/.test(l.src || ''); }
  function isOld(l, today) { return hasPrice(l) && (undated(l) || days(srcDay(l.src, today), today) > OLD_DAYS); }
  function graded(l) { return l.note === N.graded; }
  function kindHe(k) { return KINDS[k] || k; }
  /** where a person looks the card up: the card's own page in its condition when we know which card it is, else a search. The page itself never asks a price site. */
  var COND_EN = { NM: 'Near+Mint', LP: 'Lightly+Played', MP: 'Moderately+Played', HP: 'Heavily+Played', DMG: 'Damaged' };
  var FIN_EN = { normal: 'Normal', foil: 'Foil', holo: 'Holofoil', reverse: 'Reverse Holofoil', '1st': '1st Edition', '1st holo': '1st Edition Holofoil', unlimited: 'Unlimited', 'unlimited holo': 'Unlimited Holofoil' };
  /** the printing, the condition and the language stand in the link, so the page opens on the market price of that very card in that condition (looked at on the site, 25/12/2026).
   *  c = the card of the pack, when it is known: the source's own word for the printing, and its language */
  function shopSearch(l, c) {
    if (!l.pid) return 'https://www.tcgplayer.com/search/all/product?q=' + encodeURIComponent([l.name, l.set, l.num].filter(Boolean).join(' '));
    var own = c && c.prices.filter(function (p) { return finish(p.finish) === l.finish; })[0], f = own ? own.finish : FIN_EN[l.finish] || '';
    var q = [f ? 'Printing=' + encodeURIComponent(f).replace(/%20/g, '+') : '', COND_EN[l.cond] ? 'Condition=' + COND_EN[l.cond] : '', c && c.lang === 'ja' ? '' : 'Language=English'].filter(Boolean);
    return 'https://www.tcgplayer.com/product/' + encodeURIComponent(l.pid) + (q.length ? '?' + q.join('&') : '');
  }

  // ---------- the market price of a card in NM (card.find). It fills only a card in NM; any other condition is priced by a person (APP-56) ----------
  var AUTO = 'TCGplayer NM';
  function auto(l) { return String(l.src || '').indexOf(AUTO + ' ') === 0; }
  function nmPrice(l) { return l.nm > 0 && !!l.nmd; }
  /** a card that we know and the market gives no price for it: nothing to look up, a person types */
  function noMarket(l) { return !!l.pid && !!l.nmd && !(l.nm > 0); }
  function byNm(l, today) { var o = unmark(put(l, { usd: String(l.nm), src: AUTO + ' ' + dmy(l.nmd, today) })); return l.odd && !graded(o) ? put(o, { note: ODD }) : o; }
  /** a price that was typed for another condition: the mark stands in the note, so it is saved with the line. → the condition it was typed for, or '' */
  var OTHER = 'קלף אחר';
  function markText(c) { return 'המחיר הוקלד ל' + (c === OTHER ? '' : '-') + c + '. לבדוק אותו'; }
  function typedFor(l) { var m = /^המחיר הוקלד ל-?(.+)\. לבדוק אותו$/.exec(l.note || ''); return m ? m[1] : ''; }
  function unmark(l) { return typedFor(l) || l.note === ODD ? put(l, { note: '' }) : l; }
  /** the market price of the source cannot be true beside what is offered on the site now (cards-find.js, odd): the line says so until a person looked */
  var ODD = 'מחיר חריג. לבדוק באתר';
  function strangePrice(l) { return l.note === ODD; }
  function mark(l, was) {
    var c = typedFor(l) || was;
    return !hasPrice(l) || auto(l) || c === l.cond ? unmark(l) : c && !graded(l) ? put(l, { note: markText(c) }) : l;
  }
  function put(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
  /** the condition of a line was chosen: NM takes the market price, another condition lets go of it. A price that a person typed stays, with a mark to check it */
  function withCond(l, c, today) {
    var o = put(l, { cond: c });
    if (c === 'NM' && nmPrice(o) && (!hasPrice(o) || auto(o))) return byNm(o, today);
    return c !== 'NM' && auto(o) && c !== l.cond ? put(o, { usd: '', src: '' }) : mark(o, l.cond);
  }
  /** a line is this card: hit = one of card.find, day = the day of the prices */
  function withCard(l, hit, day, today) {
    var o = put(l, { name: hit.name, set: hit.abbr || hit.set, num: hit.num, finish: finish(hit.finish), pid: hit.id, nm: hit.usd === null ? '' : hit.usd, was: hit.was === null ? '' : hit.was, nmd: day, pk: '', odd: !!hit.odd, low: hit.low || 0 });
    if (auto(o)) { o.usd = ''; o.src = ''; }
    return withCond(o, o.cond, today);
  }
  /** what card.find found for a line of a list → the one card it can only be, or null */
  function only(l, f) {
    var c = f.cards.filter(function (h) { return l.pid ? h.id === l.pid && (!l.finish || finish(h.finish) === l.finish) : !l.finish || finish(h.finish) === l.finish; });
    return c.length === 1 && f.all <= f.cards.length && (l.pid || !f.loose) ? c[0] : null;
  }
  /** lines that wait for the market price: no price yet, or our own price from more than a week ago */
  function wants(l, today) { return !graded(l) && (!hasPrice(l) && !nmPrice(l) && !noMarket(l) && !l.pk || auto(l) && isOld(l, today)); }
  /** did the price jump in a week? A fifth or more, and at least a dollar */
  function jump(now, was) {
    if (!(now > 0) || !(was > 0) || Math.abs(now - was) < 1 || Math.abs(now - was) / was < 0.2) return '';
    return (now > was ? 'עלה ' : 'ירד ') + Math.round(Math.abs(now - was) / was * 100) + '% בשבוע, היה ' + usd(was);
  }

  // ---------- the team's sums (APP-56, the file "card pricing"): a card of 1 to 3 dollars counts as a whole dollar, down ----------
  function cents(l) { return Math.round(+usdOf(l.usd) * 100) || 0; }
  function paidCents(c) { return c >= 100 && c <= 300 ? c - c % 100 : c; }
  /** → { usd, market, pay(pct) }; the same sums as L1x_card_sums_ */
  function offerSums(lines, rate) {
    var all = 0, clean = 0, r = Math.round(rate * 10000);
    lines.forEach(function (l) { if (!hasPrice(l) || usdOf(l.usd) === null) return; var c = cents(l), q = +l.qty || 0; all += q * c; clean += q * paidCents(c); });
    return { usd: all / 100, market: Math.round(all * r / 10000) / 100, pay: function (p) { return Math.round(Math.round(clean * r / 10000) * Math.round(p * 100) / 1000000); } };
  }
  // ---------- the deal (APP-77): how it is paid, by which percent, and the sum that is really agreed ----------
  /** t = { how: 'cash' | 'credit' | 'split', cash, credit: percents, part: what is paid in cash of a split, fin: the sum a person typed instead of the computed one }.
   *  In a split the cash covers its part of the value by the cash percent, and only what is left of the value is paid in credit by the credit percent.
   *  → { value: the value of the cards in shekels as the shop counts it, all: { cash, credit }: everything one way, comp, pay: { cash, credit }, sum, covers, left, typed, ok, part } */
  function deal(lines, rate, t) {
    var S = offerSums(lines, rate), pc = pct(t.cash), pr = pct(t.credit), num0 = function (v) { return typeof v === 'number' && v > 0 ? v : 0; }, value = S.pay(100);
    pc = num0(pc); pr = num0(pr);
    var all = { cash: pc ? S.pay(pc) : 0, credit: pr ? S.pay(pr) : 0 }, part = shekels(t.part), fin = shekels(t.fin), comp = { cash: 0, credit: 0 }, covers = 0;
    if (t.how === 'split') {
      if (part === null || part === '') part = part === '' ? half(all.cash) : 0;
      comp.cash = Math.min(part, all.cash); covers = pc ? Math.round(comp.cash * 100 / pc) : 0;
      comp.credit = Math.round(Math.max(0, comp.cash >= all.cash ? 0 : value - comp.cash * 100 / pc) * pr / 100);
    }
    else comp[t.how === 'credit' ? 'credit' : 'cash'] = all[t.how === 'credit' ? 'credit' : 'cash'];
    var pay = { cash: comp.cash, credit: comp.credit }, typed = typeof fin === 'number', last = t.how === 'cash' ? 'cash' : 'credit';
    if (t.how === 'split' && typeof part === 'number') pay.cash = part;
    if (typed) pay[last] = fin;
    return { value: value, market: S.market, usd: S.usd, all: all, comp: comp, pay: pay, sum: pay.cash + pay.credit, covers: covers, left: Math.max(0, value - covers), typed: typed && fin !== comp[last], over: t.how === 'split' && pay.cash > all.cash, ok: fin !== null && shekels(t.part) !== null && pay.cash + pay.credit > 0 };
  }
  function half(n) { return n >= 100 ? Math.round(n / 20) * 10 : Math.round(n / 2); }
  /** typed shekels → a whole number, '' when empty, null when it is not one */
  function shekels(v) { var x = String(v == null ? '' : v).replace(/[₪\s]/g, ''); if (/^\d{1,3}(,\d{3})+$/.test(x)) x = x.replace(/,/g, ''); return x === '' ? '' : /^\d{1,7}$/.test(x) ? +x : null; }
  /** the middle of a range, on a round five: what a new offer starts from */
  function middle(a) { var m = (+a[0] + +a[1]) / 2, r = Math.round(m / 5) * 5; return String(r >= +a[0] && r <= +a[1] ? r : Math.round(m)); }
  /** the terms on the screen: of what is being typed, else of the offer as it was saved */
  function terms(S) {
    var f = S.draft, o = S.offer && S.offer.data, r = S.list && S.list.data && S.list.data.range, d = o && o.deal, t;
    if (f) t = { how: f.how || 'cash', cash: f.cash, credit: f.credit, part: f.part || '', fin: f.fin || '' };
    else t = { how: d && d.cash && d.credit ? 'split' : d && d.credit ? 'credit' : 'cash', cash: o && shown(o.cashPct) ? String(o.cashPct) : '', credit: o && shown(o.creditPct) ? String(o.creditPct) : '', part: d && d.cash && d.credit ? String(d.cash) : '', fin: '' };
    if (r) { if (!shown(t.cash)) t.cash = middle(r.cash); if (!shown(t.credit)) t.credit = middle(r.credit); }
    if (!f && d) { var c = deal(S.lines, rateOf(S), t), k = t.how === 'cash' ? 'cash' : 'credit'; if (c.comp[k] !== d[k]) t.fin = String(d[k]); }
    return t;
  }
  function dealOf(S) { return deal(S.draft ? S.draft.lines : S.lines, rateOf(S), terms(S)); }
  /** is what is paid outside the usual range? The value it covers at the two ends of the ranges, against the value of the cards */
  function dealOut(x, r) { return !!r && x.sum > 0 && (x.pay.cash * 100 / r.cash[1] + x.pay.credit * 100 / r.credit[1] > x.value + 3 || x.pay.cash * 100 / r.cash[0] + x.pay.credit * 100 / r.credit[0] < x.value - 5); }
  function payHe(p) { return [p.cash ? '<span class="nw">' + nis(p.cash) + ' במזומן</span>' : '', p.credit ? '<span class="nw">' + nis(p.credit) + ' בקרדיט</span>' : ''].filter(Boolean).join(' + '); }
  function payWord(p) { return p.cash && p.credit ? 'פיצול' : p.cash ? 'מזומן' : 'קרדיט'; }

  /** the price on the sticker: up to 3 dollars times 5, above it times 4 to the nearest 5 shekels. 0 = the file gives none */
  function sticker(l) { var c = cents(l); return c < 100 ? Math.round(c * 4 / 500) * 5 : c <= 300 ? paidCents(c) / 100 * 5 : Math.round(c * 4 / 500) * 5; }

  /** the first line the server would refuse → its number, or 0 */
  function badLine(lines) { for (var i = 0; i < lines.length; i++) { var l = lines[i]; if (!(+l.qty >= 1 && +l.qty <= 99999 && +l.qty % 1 === 0) || !clean(l.name) || (l.usd !== '' && usdOf(l.usd) === null)) return i + 1; } return 0; }
  function pct(s) { var t = String(s == null ? '' : s).trim().replace(/%$/, '').trim(); return t === '' ? '' : /^\d{1,3}(\.\d{1,2})?$/.test(t) && +t > 0 && +t <= 100 ? +t : null; }

  /** the counts of the list: cards, lines without a price, old prices, lines to look at */
  function counts(lines, today) {
    var o = { qty: 0, none: 0, old: 0, todo: 0 };
    lines.forEach(function (l) { o.qty += +l.qty || 0; if (!hasPrice(l)) o.none++; else if (isOld(l, today)) o.old++; if (todo(l, today)) o.todo++; });
    return o;
  }
  function todo(l, today) { return !hasPrice(l) || isOld(l, today) || !!typedFor(l) || strangePrice(l) || (!l.cond && !graded(l)); }

  // ---------- an offer as the server keeps it ----------
  var ST_HE = { open: 'פתוחה', waiting: 'מחכה לאישור מנהל', approved: 'אושרה', refused: 'לא אושרה', closed: 'נסגרה', not_closed: 'הצעה שבוטלה', cancelled: 'עסקה שבוטלה' };
  function stateHe(o) { return ST_HE[o.state] || o.state; }
  function done(o) { return !!o && (o.state === 'closed' || o.state === 'not_closed' || o.state === 'cancelled'); }
  function chip(s) { return s === 'waiting' || s === 'refused' ? 'warn' : s === 'approved' || s === 'closed' ? 'on' : ''; }
  function shown(v) { return v !== null && v !== undefined && v !== ''; }

  // ---------- drawing: the list ----------
  function rowHtml(o, S) {
    return '<li><a class="ev" href="#' + esc(o.k) + '"><b><bdi>' + esc(o.k) + '</bdi></b><span class="dim">' + [esc(stamp(o.at || o.day, S.today)), o.seller ? '<bdi>' + esc(o.seller) + '</bdi>' : '', esc(game(o.game).he), o.cards ? '<bdi>' + esc(o.cards) + '</bdi>' : '', many(+o.lines || 0, 'שורה אחת', 'שורות')].filter(Boolean).join(' · ') +
      (o.state !== 'not_closed' && (o.deal || shown(o.paid)) ? ' · ' + payHe(o.deal || { cash: o.paidCash, credit: o.paidCredit }) : shown(o.market) ? ' · שוק ' + nis(o.market) : '') + '</span>' + (o.out && !done(o) ? OUT : '') + (noFormWaits(o) ? '<span class="chip warn">בלי טופס</span>' : '<span class="chip ' + chip(o.state) + '">' + esc(stateHe(o)) + '</span>') + '</a></li>';
  }
  var OUT = '<span class="chip warn">מחוץ לטווח הרגיל</span>';
  function band(S) {
    var d = S.list.data, h = '';
    if (!d) return '';
    if (d.ready === false) h += '<div class="band"><p>עוד לא הוגדרו האחוזים לקנייה. עד אז המסך מתמחר לפי השוק ולא מציע סכום.</p>' + (d.can.own && d.missing && d.missing.length ? '<p>חסר: ' + d.missing.map(function (m) { return { cash: 'הטווח למזומן', credit: 'הטווח לקרדיט', limit: 'הסכום שמעליו צריך אישור' }[m] || ''; }).filter(Boolean).join(', ') + '.</p>' : '') + '</div>';
    if (d.rate && d.rate.error) h += '<div class="band"><p>שער הדולר לא נקרא כרגע, אז אין סכומים בשקלים.</p></div>';
    return h;
  }
  function listHtml(S) {
    var d = S.list.data, h = '<section class="pick">';
    if (!d) return h + (S.list.err ? '<p class="late">ההצעות לא נקראו: ' + esc(S.list.err) + '.</p><div class="acts"><button type="button" data-act="reload">לנסות שוב</button></div>' : '<p class="wait">טוען…</p>') + '</section>';
    if (S.list.err) h += '<p class="late">' + esc(S.list.err) + '. מוצגת הרשימה מ-' + esc(dm(wall(S.list.at).iso) + ' ' + wall(S.list.at).hm) + '.</p>';
    h += band(S) + '<div class="acts">' + (d.can.act ? '<button type="button" data-act="new">הצעה חדשה</button>' : '') + (d.can.own ? '<button type="button" class="quiet" data-act="settings">הגדרות קנייה</button><button type="button" class="help-q" data-help="set" aria-label="עזרה: הגדרות קנייה">?</button>' : '') + '</div>';
    if (S.drafts.length) h += '<h3>בטלפון הזה, עוד לא נשמרו</h3><ul>' + S.drafts.map(function (x) {
      return '<li><a class="ev" href="#' + esc(x.k || x.id) + '"><b>' + (x.k ? '<bdi>' + esc(x.k) + '</bdi>' : 'הצעה חדשה') + '</b><span class="dim">' + [esc(game(x.game).he), x.lines.length ? '<bdi>' + esc(x.lines.slice(0, 3).map(function (l) { return String(l.name).slice(0, 40); }).join(', ')) + '</bdi>' : '', many(x.lines.length, 'שורה אחת', 'שורות')].filter(Boolean).join(' · ') + '</span><span class="chip warn">' + (x.out && !x.err ? 'ממתין לשליחה' : 'לא נשמרה') + '</span></a></li>';
    }).join('') + '</ul>';
    var by = { wait: [], open: [], end: [] }, nof = d.offers.filter(noFormWaits);
    if (nof.length) h += '<h3>בלי טופס, מחכות לאישור מנהל</h3><ul>' + nof.map(function (o) { return rowHtml(o, S); }).join('') + '</ul>';
    d.offers.forEach(function (o) { if (nof.indexOf(o) < 0) by[o.state === 'waiting' ? 'wait' : done(o) ? 'end' : 'open'].push(o); });
    if (by.wait.length) h += '<h3>מחכות לאישור מנהל</h3><ul>' + by.wait.map(function (o) { return rowHtml(o, S); }).join('') + '</ul>';
    h += '<h3>פתוחות</h3>' + (by.open.length ? '<ul>' + by.open.map(function (o) { return rowHtml(o, S); }).join('') + '</ul>' : '<p class="dim">' + (by.wait.length ? 'אין הצעות פתוחות אחרות.' : 'אין הצעות פתוחות.') + '</p>');
    if (by.end.length) h += '<h3>הסתיימו</h3><ul>' + by.end.map(function (o) { return rowHtml(o, S); }).join('') + '</ul>';
    if (!S.all && d.from) h += '<p class="dim">' + (by.end.length ? 'מוצגות ההצעות שנסגרו' : 'לא נסגרו הצעות') + ' מאז ' + esc(dmy(d.from, S.today)) + '.</p><div class="acts"><button type="button" class="quiet small" data-act="all">להראות גם ישנות יותר</button></div>';
    return h + (d.can.own ? numsHtml(S) : '') + '</section>';
  }

  // ---------- drawing: the owner's numbers of a month ----------
  function monthHe(m) { return MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4); }
  function monthStep(m, by) { var n = +m.slice(0, 4) * 12 + +m.slice(5, 7) - 1 + by; return Math.floor(n / 12) + '-' + pad(n % 12 + 1); }
  function table(head, rows) { return '<table><thead><tr>' + head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'; }
  function backHe(a) { return a.back && a.back.offers ? '<p>חזרו החודש מעסקאות של חודשים קודמים שבוטלו: ' + payHe(a.back) + '.</p>' : ''; }
  function numsHtml(S) {
    var n = S.nums, a = n.data, m = n.month, h = '<details class="row nums" data-row="nums"' + (n.open ? ' open' : '') + '><summary><span class="v">מה קנינו</span></summary><div class="more">';
    if (!m) return h + '</div></details>';
    h += '<div class="acts month"><button type="button" class="quiet" data-act="month" data-id="' + monthStep(m, -1) + '">החודש הקודם</button><b>' + esc(monthHe(m)) + '</b><button type="button" class="quiet" data-act="month" data-id="' + monthStep(m, 1) + '"' + (m >= S.today.slice(0, 7) ? ' disabled' : '') + '>החודש הבא</button></div>';
    if (n.err) h += '<p class="late">המספרים לא נקראו: ' + esc(n.err) + '.</p><div class="acts"><button type="button" class="quiet" data-act="month" data-id="' + m + '">לנסות שוב</button></div>';
    else if (!a || a.month !== m) h += '<p class="wait">טוען…</p>';
    else if (!a.offers) h += '<p class="dim">לא נסגרה אף קנייה בחודש הזה.</p>' + backHe(a);
    else {
      h += '<p>' + many(a.offers, 'קנייה אחת', 'קניות') + ', ' + cards(a.cards) + '. סוכם לשלם <b>' + nis(a.paid) + '</b>: מזומן ' + nis(a.cash) + ', קרדיט ' + nis(a.credit) + '. שווי השוק ' + nis(a.market) + '.</p>';
      h += backHe(a);
      h += '<h3>לפי משחק</h3>' + table(['משחק', 'קלפים', 'שווי שוק', 'סוכם'], a.games.map(function (g) { return [esc(g.name), num(g.cards), nis(g.market), nis(g.paid)]; }));
      h += '<h3>זולים מול יקרים</h3>' + table(['מחיר לקלף', 'קלפים', 'שווי שוק'], a.bands.map(function (b) { return [b.to === null ? 'מעל <bdi>$' + b.from + '</bdi>' : b.from ? '<bdi>$' + b.from + '</bdi> עד <bdi>$' + b.to + '</bdi>' : 'עד <bdi>$' + b.to + '</bdi>', num(b.cards), nis(b.market)]; }));
      if (a.unpriced) h += '<p class="dim">' + (a.unpriced === 1 ? 'קלף אחד נקנה בלי מחיר ולא נספר כאן.' : num(a.unpriced) + ' קלפים נקנו בלי מחיר ולא נספרו כאן.') + '</p>';
      if (a.top.length) h += '<h3>הקלפים היקרים</h3><ol class="top">' + a.top.map(function (c) { return '<li><span><bdi>' + esc(c.name) + '</bdi><small>' + [esc(game(c.game).he), [c.set, c.num].filter(Boolean).length ? '<bdi>' + esc([c.set, c.num].filter(Boolean).join(' ')) + '</bdi>' : '', c.qty > 1 ? num(c.qty) + ' עותקים' : ''].filter(Boolean).join(' · ') + '</small></span>' + usd(c.usd) + '</li>'; }).join('') + '</ol>';
    }
    return h + '</div></details>';
  }

  // ---------- drawing: an offer ----------
  function lineHtml(l, i, S, ro) {
    var old = isOld(l, S.today), marks = [], g = graded(l), typed = !ro && !g;       // a graded card is priced in its own window, where its source is chosen
    var what = [[l.set, l.num].filter(Boolean).join(' '), l.finish ? kindHe(l.finish) : ''].filter(Boolean).map(function (x) { return '<bdi>' + esc(x) + '</bdi>'; });
    if (!typed) { if (l.cond) what.push('<bdi>' + esc(l.cond) + '</bdi>'); else if (!g) what.push('<span class="ask">מצב?</span>'); }
    if (l.src && l.usd !== '') what.push('<bdi>' + esc(l.src) + '</bdi>');
    if (typed) marks.push('<select data-cond="' + esc(l.id) + '" aria-label="מצב הקלף, ' + esc(l.name) + '"' + (l.cond ? '' : ' class="ask"') + '><option value="">מצב?</option>' + CONDS.concat(l.cond && CONDS.indexOf(l.cond) < 0 ? [l.cond] : []).map(function (x) { return '<option' + (x === l.cond ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>');
    if (typed && l.pk) marks.push('<button type="button" class="quiet small" data-act="pick" data-id="' + esc(l.id) + '">' + (l.pk === 'none' ? 'לא נמצא. לחפש' : 'לבחור איזה קלף') + '</button>');
    if (nmPrice(l) && l.cond && !g && (l.cond !== 'NM' || !hasPrice(l))) marks.push(typed && !hasPrice(l) ? '<span class="dim">NM עולה ' + usd(l.nm) + '.' + (l.cond === 'NM' ? '' : ' מחפשים מחיר ' + esc(l.cond) + ' או') + '</span><button type="button" class="quiet small" data-act="useNm" data-id="' + esc(l.id) + '">לפי NM</button>' : '<span class="dim">NM עולה ' + usd(l.nm) + '</span>');
    if (!g && noMarket(l)) marks.push('<span class="dim">אין מחיר שוק לקלף הזה. ' + (hasPrice(l) ? 'המחיר הוקלד ביד.' : 'מקלידים מחיר ביד.') + '</span>');
    if (!g && jump(+l.nm, +l.was)) marks.push('<span class="chip warn">' + jump(+l.nm, +l.was) + '</span>');
    if (g) marks.push('<span class="chip">מדורג</span>'); else if (l.note) marks.push('<span class="chip warn">' + esc(l.note) + '</span>' + (typed && typedFor(l) ? '<button type="button" class="quiet small" data-act="okPrice" data-id="' + esc(l.id) + '">המחיר נכון</button>' : ''));
    if (old) marks.push('<span class="chip warn">' + (undated(l) ? 'מחיר בלי תאריך' : 'מחיר ישן') + '</span>');
    if (l.usd !== '' && usdOf(l.usd) === null) marks.push('<span class="late">המחיר לא מובן. כותבים מספר, למשל 4.50.</span>');
    var d = S.list && S.list.data, rg = d && d.range, one = hasPrice(l) && usdOf(l.usd) !== null, rt = rateOf(S), st = one ? sticker(l) : 0, m1 = one && rg && rt ? offerSums([put(l, { qty: 1 })], rt) : null;
    if (m1 && !ro) marks.push('<span class="dim per">לקלף: מזומן ' + num(m1.pay(rg.cash[0])) + '-' + num(m1.pay(rg.cash[1])) + ' · קרדיט ' + num(m1.pay(rg.credit[0])) + '-' + num(m1.pay(rg.credit[1])) + (st ? ' · למדבקה ' + nis(st) : '') + '</span>');
    var body = '<span class="q">' + esc(l.qty) + '</span><span class="nm"><bdi>' + esc(l.name) + '</bdi><small>' + what.join(' · ') + '</small></span>' + (typed ? '' : '<span class="pr">' + (hasPrice(l) ? usd(l.usd) : '<i>בלי מחיר</i>') + '</span>');
    return '<li data-line="' + esc(l.id) + '">' + (ro ? '<div class="ln">' + body + '</div>' : '<div class="lr"><button type="button" class="ln' + (typed ? ' ty' : '') + '" data-act="line" data-id="' + esc(l.id) + '" aria-label="שורה ' + (i + 1) + ', ' + esc(l.name) + ': עריכה">' + body + '</button>' +
      (typed ? '<input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="next" dir="ltr" placeholder="$" data-price="' + esc(l.id) + '" value="' + esc(l.usd) + '" aria-label="מחיר בדולרים לקלף אחד, ' + esc(l.name) + '"><a class="go" href="' + esc(shopSearch(l)) + '" target="_blank" rel="noopener noreferrer" aria-label="חיפוש ' + esc(l.name) + ' ב-TCGplayer">חיפוש</a>' : '') + '</div>') +
      (marks.length ? '<div class="mk">' + marks.join('') + '</div>' : '') + '</li>';
  }
  /** the rate of the sums on the screen: of today while something is typed, of its own day for an offer as it was saved */
  function rateOf(S) { var d = S.list && S.list.data, o = S.offer && S.offer.data; return !S.draft && o && o.rate ? o.rate : d && d.rate && d.rate.usd || 0; }
  /** what is offered as it stands while a person types: the page draws only this part again at every key */
  function liveHtml(S) {
    var d = S.list.data || {}, f = S.draft, o = S.offer && S.offer.data, h = '', rt = rateOf(S), now = offerSums(f ? f.lines : S.lines, rt), cur = pcts(S, o);
    h += rt ? '<p>שוק: <b>' + nis(now.market) + '</b> (' + usd(now.usd) + ', שער ' + esc(rt) + ')</p>' : '<p>שומרים כדי לראות סכומים.</p>';
    var mine = [['cash', 'מזומן'], ['credit', 'קרדיט']].filter(function (x) { return rt && d.ready && typeof pct(cur[x[0]]) === 'number'; }).map(function (x) { var p = pct(cur[x[0]]); return { sum: now.pay(p), he: x[1] + ': <b>' + nis(now.pay(p)) + '</b> <span class="dim">(' + esc(p) + '%)</span>' }; });
    if (mine.length) h += '<p class="offer">' + mine.map(function (x) { return x.he; }).join(' · ') + '</p>';
    if (shown(d.limit) && mine.some(function (x) { return x.sum > d.limit; })) h += '<p class="warnline">מעל ' + nis(d.limit) + '. אחרי השמירה זה מחכה לאישור מנהל.</p>';
    return h;
  }
  function pcts(S, o) { var f = S.draft; return f ? { cash: f.cash, credit: f.credit } : { cash: o && shown(o.cashPct) ? o.cashPct : '', credit: o && shown(o.creditPct) ? o.creditPct : '' }; }
  function sumsHtml(S, o, c) {
    var d = S.list.data || {}, r = d.range, h = '<div class="sums"><h3>' + (done(o) ? 'לפי החישוב' : 'סכומים') + '</h3>', f = S.draft, dirty = !!f, asOf = o && d.rate && d.rate.usd === o.rate ? d.rate.asOf : '';
    var rt = rateOf(S), now = offerSums(f ? f.lines : S.lines, rt), cur = pcts(S, o);
    if (dirty || !o) {
      h += '<div id="live">' + liveHtml(S) + '</div>';
    }
    else {
      h += '<p>שווי שוק: ' + (shown(o.market) ? '<b>' + nis(o.market) + '</b> (' + usd(o.usd || 0) + (o.rate ? ', שער ' + esc(o.rate) + (asOf ? ' מ-' + esc(dmy(asOf, S.today)) : '') : '') + ')' : usd(o.usd || 0)) + '</p>';
      if (shown(o.cash) || shown(o.credit)) h += '<p class="offer">' + [shown(o.cash) ? 'מזומן: <b>' + nis(o.cash) + '</b>' + (shown(o.cashPct) ? ' <span class="dim">(' + esc(o.cashPct) + '%)</span>' : '') : '', shown(o.credit) ? 'קרדיט: <b>' + nis(o.credit) + '</b>' + (shown(o.creditPct) ? ' <span class="dim">(' + esc(o.creditPct) + '%)</span>' : '') : ''].filter(Boolean).join(' · ') + '</p>';
      else if (d.ready === false) h += '<p class="dim">אין סכום לקנייה עד שהבעלים מגדיר את האחוזים.</p>';
      
    }
    if (c.none) h += '<p class="late">' + many(c.none, 'שורה אחת בלי מחיר', 'שורות בלי מחיר') + '. ' + (c.none === 1 ? 'היא לא נספרת בסכום.' : 'הן לא נספרות בסכום.') + '</p>';
    if (c.old) h += '<p class="late">' + many(c.old, 'שורה אחת במחיר ישן', 'שורות במחיר ישן') + '.</p>';
    if (!S.edit && o && o.out) h += '<p>' + OUT + '</p>';
    if (S.edit && r && d.ready) {
      var v = cur;
      if (rt && now.usd) h += '<div class="ends">' + [['cash', 'מזומן', r.cash], ['credit', 'קרדיט', r.credit]].map(function (x) { return x[2].map(function (p) { var on = pct(v[x[0]]) === +p; return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-act="pct" data-id="' + x[0] + '" data-i="' + esc(p) + '" aria-pressed="' + on + '"><span>' + x[1] + ' ' + esc(p) + '%<b>' + nis(now.pay(p)) + '</b></span></button>'; }).join(''); }).join('') + '</div>';
      var fld = function (key, he, a) { return '<label class="in col">' + he + ' %<input type="text" inputmode="decimal" autocomplete="off" dir="ltr" data-pct="' + key + '" value="' + esc(v[key]) + '"><small class="dim">בין ' + esc(a[0]) + ' ל-' + esc(a[1]) + '</small></label>'; };
      h += '<div class="two">' + fld('cash', 'מזומן', r.cash) + fld('credit', 'קרדיט', r.credit) + '</div>';
      if (outside(v.cash, r.cash) || outside(v.credit, r.credit)) h += '<p class="warnline">האחוז מחוץ לטווח הרגיל. אפשר להמשיך. המנהלים רואים את זה ברשימה.</p>';
    }
    return h + '</div>';
  }
  /** one card that was found, as a button */
  function hitHtml(h, i) {
    var j = jump(h.usd, h.was);
    return '<li><button type="button" class="ln" data-hit="' + i + '"><span class="nm"><bdi>' + esc(h.name) + '</bdi><small><bdi>' + esc([h.set, h.num].filter(Boolean).join(' · ')) + '</bdi>' + (h.finish ? ' · ' + esc(kindHe(finish(h.finish))) : '') + (j ? ' · <span class="ask">' + j + '</span>' : '') + '</small></span><span class="pr">' + (h.usd > 0 ? usd(h.usd) : '<i>אין מחיר</i>') + '</span></button></li>';
  }
  function outside(v, a) { var p = pct(v); return typeof p === 'number' && a && (p < +a[0] || p > +a[1]); }
  /** who did it: the first name when this browser may know it, 'אתה', and a code only for a manager who has no names here */
  function whoHe(S, by) { return !by ? '' : by === 'own-code' ? 'בקוד אישי' : by === S.me ? 'אתה' : S.names && S.names[by] ? '<bdi>' + esc(S.names[by]) + '</bdi>' : S.list.data && S.list.data.can.approve ? '<bdi>' + esc(by) + '</bdi>' : 'איש צוות אחר'; }
  function doneBy(S, o, what) { var h = (o.history || []).filter(function (x) { return x.what === what; }).pop(), w = h && whoHe(S, h.by); return w ? ' · ' + w : ''; }
  function lostWhy(o) { return o.why ? ': ' + esc(o.why) : ''; }
  function decideHtml(S, o) {
    var d = S.list.data || { can: {} }, h = '', busy = S.busy.act ? ' disabled' : '', y;
    if (!o) return '';
    var s = o.state;
    if (s === 'waiting') {
      h += '<p class="warnline">מחכה לאישור מנהל: ' + esc(o.why) + (o.deal ? '. לתשלום: <b>' + payHe(o.deal) + '</b>' : '') + '</p>';
      if (o.own) h += !d.can.approve ? '' : '<p>הקלדת סכומים בהצעה הזו, אז מנהל אחר מאשר אותה.</p>';
      else if (d.can.approve) h += S.draft ? '<p class="dim">קודם שומרים את השינויים או מוותרים עליהם.</p>' : '<label class="in col">הערה (לא חובה)<input type="text" id="okNote" autocomplete="off" value="' + esc(S.ui.note || '') + '"></label><div class="acts"><button type="button" class="quiet bad" data-act="no"' + busy + '>לא מאשר</button><button type="button" class="help-q" data-help="ok" aria-label="עזרה: אישור מנהל">?</button></div>';
    }
    if ((y = o.approval) && (s === 'approved' || s === 'closed')) h += '<p class="ok">אושרה על ידי ' + (y.role === 'בעלים' || y.role === 'owner' ? 'הבעלים' : 'מנהל') + ', ' + esc(stamp(y.at, S.today)) + (y.note ? '. ' + esc(y.note) : '') + '</p>';
    if (s === 'refused') h += '<p class="late">לא אושרה' + lostWhy(o) + '</p><p class="dim">משנים סכום או מחירים ושולחים שוב.</p>';
    if (s === 'closed') h += '<div class="big"><p>' + (o.form || o.noForm ? 'לתת למוכר' : 'לתשלום אחרי הטופס') + '</p><p class="k">' + payHe({ cash: o.paidCash, credit: o.paidCredit }) + '</p><p>' + (o.form && o.form.sum === o.paid ? 'טופס המוכר הגיע. עכשיו נותנים לו את הכסף.' : o.form ? '<b class="late">הסכום בטופס שונה: בטופס ' + nis(o.form.sum) + ', סגרנו על ' + nis(o.paid) + '.</b> בודקים עם המוכר לפני שנותנים כסף.' : o.noForm ? 'נעשה בלי טופס. המוכר לא צריך לחכות למנהל.' : 'עכשיו המוכר ממלא את טופס קניית הקלפים. רק אחר כך הוא מקבל את הכסף.') + '</p></div>' + formHtml(S, o) + noFormHtml(S, o, busy) +
      '<p class="dim">' + (o.closedAt ? 'נסגרה ב-' + esc(stamp(o.closedAt, S.today)) + (o.did ? ' · ' + whoHe(S, o.did) : doneBy(S, o, 'נסגרה')) + '. ' : '') + 'הקלפים הולכים לאלבומים או לתצוגה. לא מוסיפים אותם למלאי בקופה.</p>';
    if (s === 'not_closed') h += '<p>ההצעה בוטלה לפני סגירה' + lostWhy(o) + '</p>';
    if (s === 'cancelled') h += '<div class="big off"><p class="k">העסקה בוטלה</p><p>' + esc(o.why) + ' <span class="dim">' + esc(stamp(o.cancelledAt, S.today)) + doneBy(S, o, 'בוטלה') + '</span></p><p>מה ששולם וחוזר לחנות: <b>' + payHe({ cash: o.paidCash, credit: o.paidCredit }) + '</b></p></div>';
    if (d.can.act && done(o)) h += '<div class="acts"><button type="button" data-act="new">הצעה חדשה</button>' + (s === 'closed' ? !d.can.approve && String(o.closedAt).slice(0, 10) !== S.today ? '<span class="dim">עסקה מיום קודם רק מנהל מבטל.</span>' : '<button type="button" class="quiet bad" data-act="cancel"' + busy + '>ביטול העסקה</button>' : '<button type="button" class="quiet" data-act="copy">לעשות ממנה הצעה חדשה</button>') + '</div>';
    if (d.can.approve && !S.draft && (s === 'not_closed' || s === 'refused' || s === 'approved')) h += '<div class="acts"><button type="button" class="quiet" data-act="reopen"' + busy + '>פתיחה מחדש</button></div>';
    if (S.actErr) h += '<p class="late" role="alert">' + esc(S.actErr) + '</p>';
    return h ? '<div class="decide">' + h + '</div>' : '';
  }
  var FORM_GAMES = ['mtg', 'pkm', 'ygo', 'op'];                   // the games the seller's form offers; any other one is 'אחר' there, with its name beside it
  function formGame(id) { return FORM_GAMES.indexOf(id) >= 0 ? id : 'other'; }
  function paysHe(p) { return [p.cash ? 'במזומן' : '', p.credit ? 'קרדיט חנות' : ''].filter(Boolean).join(' וגם '); }
  /** the way to the seller's form with the deal in the address: the sum, the game, the kind of payment and the day. Nothing of the seller */
  function formUrl(base, o) {
    if (!base || !o || !(o.paid > 0)) return '';
    return base + (base.indexOf('?') < 0 ? '?' : '&') + ['sum=' + o.paid, 'game=' + encodeURIComponent(o.game), 'pay=' + [o.paidCash ? 'cash' : '', o.paidCredit ? 'credit' : ''].filter(Boolean).join(','), 'd=' + String(o.closedAt).slice(0, 10)].join('&');
  }
  /** what in a form is not as it was agreed → ['הסכום: בטופס 480 ₪, סגרנו על 500 ₪', …] */
  function formDiff(o, f) {
    var a = [], cash = o.paidCash > 0, credit = o.paidCredit > 0, way = cash && credit ? '' : cash ? 'מזומן' : 'קרדיט';
    if (f.sum !== o.paid) a.push('הסכום: בטופס ' + nis(f.sum) + ', סגרנו על ' + nis(o.paid));
    if ((f.pay || '') !== way) a.push('התשלום: בטופס ' + (f.pay ? esc(f.pay) : 'לא סומנה דרך אחת') + ', סגרנו על ' + payWord({ cash: cash, credit: credit }));
    if (f.game !== formGame(o.game)) a.push('המשחק: בטופס ' + esc(game(f.game).he) + ', בעסקה ' + esc(game(o.game).he));
    return a;
  }
  /** the form of a seller who stands here, with a mistake in it: the last one that came after the closing, of the same game and with another sum. Older ones stay in the folded list */
  function formNear(o, list) {
    return list.filter(function (f) { return String(f.at) >= String(o.closedAt) && f.sum !== o.paid && f.game === formGame(o.game); }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }).slice(0, 1);
  }
  /** a deal whose seller left with no form (APP-91): the way to say so, and what happened since. d = the list's rights */
  function noFormWaits(o) { return o.state === 'closed' && !!o.noForm && !o.noForm.ok && !o.form; }
  function noFormHtml(S, o, off) {
    var n = o.noForm, d = S.list.data || { can: {} }, who = function (c) { return whoHe(S, c); };
    if (o.state !== 'closed') return '';
    if (!n) return o.form || !d.can.act ? '' : '<div class="acts"><button type="button" class="quiet small" data-act="noForm"' + off + '>המוכר הלך בלי למלא טופס</button></div>';
    var h = '<div class="nof' + (noFormWaits(o) ? ' wait' : '') + '"><p><b>' + (o.form ? 'סומן בלי טופס, ואחר כך הטופס הגיע' : n.ok ? 'נעשה בלי טופס. אושר' : 'נעשה בלי טופס. מחכה לאישור מנהל') + '</b></p><p>הסיבה: <bdi>' + esc(n.why) + '</bdi></p><p class="dim">' +
      (n.did ? 'עשה את העסקה: ' + who(n.did) + '. ' : '') + 'סומן ב-' + esc(stamp(n.at, S.today)) + (n.did && n.did === n.by ? '' : ' · ' + who(n.by)) + '</p>' + (n.ok ? '<p class="ok">אישר: ' + (who(n.ok.by) || esc(n.ok.role)) + ', ' + esc(stamp(n.ok.at, S.today)) + '</p>' : '');
    if (!o.form && !n.ok) {
      if (d.can.approve && !o.ownNoForm) h += '<button type="button" data-act="noFormOk"' + off + '>לאשר שנעשה בלי טופס</button>';
      else if (d.can.approve) h += '<p>סימנת, עשית או סגרת את העסקה הזו, אז מנהל אחר מאשר.</p>';
      if (d.can.approve || n.by === S.me) h += '<button type="button" class="quiet small" data-act="noFormOff"' + off + '>סומן בטעות, להסיר</button>';
    }
    return h + '</div>';
  }
  /** the form the seller fills on the site. S.form = { on: the door to it is connected, busy, err, watch: it is looked for by itself, forms: what to choose from, fit: how many of
   *  them fit in day, sum, game and payment }. Of a form only its hour, game, sum and the seller's name are known here */
  function formHtml(S, o) {
    var f = S.form || {}, list = f.forms || [], fit, near, h, off = f.busy ? ' disabled' : '';
    if (!f.on || !o || o.state === 'not_closed') return '';
    if (o.form) return '<div class="sform"><span class="chip form on">טופס המוכר: אושר · נשלח ב-' + esc(stamp(o.form.at, S.today)) + ' · ' + nis(o.form.sum) + '</span>' + (o.seller ? '<p class="sname">שם המוכר: <b><bdi>' + esc(o.seller) + '</bdi></b></p>' : '') + (o.formOff ? '<button type="button" class="quiet small" data-act="formOff"' + off + '>זה לא הטופס הנכון</button>' : '') + '</div>';
    if (o.state !== 'closed') return '<span class="chip form">טופס המוכר: ממלאים אחרי שהמוכר מסכים. שם המוכר יתמלא ממנו.</span>';
    fit = list.filter(function (x) { return x.fit; }); near = fit.length ? [] : formNear(o, list);
    list = list.filter(function (x) { return !x.fit && near.indexOf(x) < 0; });
    h = '<div class="sform"><div class="acts"><button type="button" class="chip form" data-act="form"' + off + '>טופס המוכר: ' + (fit.length ? 'מחכה לאישור שלך' : near.length ? 'הגיע עם סכום אחר' : 'עוד לא הגיע') + '</button>' +
      (f.err ? '<span class="late" role="alert">' + esc(f.err) + '</span>' : '<span class="dim">' + (f.watch ? 'נבדק לבד. לחיצה בודקת עכשיו.' : 'לחיצה בודקת שוב.') + '</span>') + '</div>';
    if (fit.length) h += '<div class="fask"><p><b>' + (fit.length === 1 ? 'הגיע טופס עם אותו סכום. זה הטופס הנכון?' : 'הגיעו ' + num(fit.length) + ' טפסים עם אותו סכום. איזה מהם של המוכר הזה?') + '</b></p>' + fit.map(function (x) {
      return '<div class="fone"><p class="fn1">' + (x.name ? '<bdi>' + esc(x.name) + '</bdi>' : 'בלי שם') + '</p><p>' + nis(x.sum) + ' · ' + esc(game(x.game).he) + ' · ' + (x.pay ? esc(x.pay) : 'מזומן וקרדיט') + ' · נשלח ב-' + esc(stamp(x.at, S.today)) + '</p>' +
        formDiff(o, x).map(function (t) { return '<p class="ask">' + t + '</p>'; }).join('') + '<button type="button" data-act="formPick" data-id="' + esc(x.id) + '"' + off + '>כן, זה הטופס הנכון</button></div>';
    }).join('') + '<p class="dim">בודקים את השם מול המוכר. עד האישור לא משלמים.</p></div>';
    near.forEach(function (x) {
      h += '<div class="fdiff" role="alert"><p><b>הסכום בטופס שונה מהעסקה. לא משלמים עדיין.</b></p><ul>' + formDiff(o, x).map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' +
        '<p>' + (x.name ? 'מילא: <bdi>' + esc(x.name) + '</bdi>, ' : 'נשלח ב-') + esc(stamp(x.at, S.today)) + '. אם זה המוכר הזה, הוא ממלא טופס חדש עם הסכום הנכון.</p>' +
        '<button type="button" class="quiet small" data-act="formPick" data-id="' + esc(x.id) + '"' + off + '>זה הטופס הנכון, הסכום שונה</button></div>';
    });
    if (!fit.length) h += '<div class="ffill"><p><b>מה המוכר ממלא בטופס</b></p><dl><div><dt>קלפי איסוף של</dt><dd>' + esc(formGame(o.game) === 'other' ? 'אחר' : game(o.game).he) + (formGame(o.game) === 'other' && o.game !== 'other' ? ' (בפירוט: ' + esc(game(o.game).he) + ')' : '') + '</dd></div><div><dt>סכום</dt><dd>' + nis(o.paid) + '</dd></div><div><dt>קיבלתי תשלום</dt><dd>' + paysHe({ cash: o.paidCash, credit: o.paidCredit }) + '</dd></div></dl>' +
      (S.formPage ? '<a class="btn" data-formlink href="' + esc(formUrl(S.formPage, o)) + '" target="_blank" rel="noopener noreferrer">לפתוח את הטופס למוכר</a>' : '') + '</div>';
    if (list.length) h += '<details data-row="forms"' + (S.ui.forms ? ' open' : '') + '><summary>' + (list.length === 1 ? 'יש עוד טופס אחד באתר' : 'יש עוד ' + num(list.length) + ' טפסים באתר') + '</summary><p class="dim">אם אחד מהם של המוכר הזה, לוחצים עליו.</p><ul>' +
      list.map(function (x) { return '<li><button type="button" class="quiet" data-act="formPick" data-id="' + esc(x.id) + '"' + off + '>' + esc(stamp(x.at, S.today)) + ' · ' + esc(game(x.game).he) + ' · ' + nis(x.sum) + (x.name ? ' · <bdi>' + esc(x.name) + '</bdi>' : '') + '</button></li>'; }).join('') + '</ul></details>';
    return h + '</div>';
  }
  function histHtml(S, o) {
    var h = o && o.history || []; if (!h.length) return '';
    return '<details class="row" data-row="hist"' + (S.ui.hist ? ' open' : '') + '><summary><span class="v">מה קרה בהצעה</span></summary><div class="more"><ul>' + h.map(function (x) { return '<li>' + esc(stamp(x.at, S.today)) + ' · ' + esc(x.what) + (x.detail ? ' · ' + esc(x.detail) : '') + (x.did && x.did !== x.by ? ' · השם שנבחר: ' + whoHe(S, x.did) + ' <span class="dim">' + (x.by === S.me ? 'בכניסה שלך' : x.by === 'own-code' ? 'בקוד אישי' : 'בכניסה של ' + whoHe(S, x.by)) + '</span>' : x.by ? ' <span class="dim">' + whoHe(S, x.by) + '</span>' : '') + '</li>'; }).join('') + '</ul></div></details>';
  }
  /** somebody else saved this offer after these changes began: both are shown and a person decides */
  function clashHtml(S, o, f, c) {
    if (!(f && o && f.v !== o.v)) return '';
    var t = counts(S.lines, S.today);
    return '<div class="band clash"><p>ההצעה נשמרה בינתיים מטלפון אחר. שם: ' + cards(t.qty) + (shown(o.market) ? ', שוק ' + nis(o.market) : '') + '. אצלך: ' + cards(c.qty) + '.</p><details><summary>מה נשמר שם</summary><ul class="lns">' + S.lines.map(function (l, i) { return lineHtml(l, i, { today: S.today }, true); }).join('') + '</ul></details>' +
      (S.edit ? '<div class="acts"><button type="button" class="quiet" data-act="keepMine">להמשיך עם שלי</button></div>' : '') + '</div>';
  }
  /** the lines of a list that were not understood */
  function unreadHtml(f) {
    if (!(f && f.unread && f.unread.length)) return '';
    return '<div class="unread"><p>' + (f.read ? (f.read === 1 ? 'נקראה שורה אחת. ' : 'נקראו ' + num(f.read) + ' שורות. ') : '') + (f.unread.length === 1 ? 'שורה אחת לא הובנה:' : num(f.unread.length) + ' לא הובנו:') + '</p><ul>' + f.unread.map(function (u, i) {
      return '<li><span><small class="dim">' + (u.n ? 'שורה ' + num(u.n) : '') + '</small> <bdi>' + esc(u.text) + '</bdi></span><button type="button" class="quiet small" data-act="unAdd" data-i="' + i + '">להוסיף כשורה</button><button type="button" class="quiet small" data-act="unSkip" data-i="' + i + '">להתעלם</button></li>';
    }).join('') + '</ul>' + (f.unread.length > 1 ? '<div class="acts"><button type="button" class="quiet small" data-act="unAll">להתעלם מכולן</button></div>' : '') + '</div>';
  }
  function offerHtml(S) {
    var o = S.offer.data, f = S.draft, d = S.list.data, h = '<a class="link back" href="#">לכל ההצעות</a>';
    if (!o && !f) return '<div class="head">' + h + (S.offer.err ? '<p class="late">ההצעה לא נקראה: ' + esc(S.offer.err) + '.</p><div class="acts"><button type="button" data-act="reload">לנסות שוב</button></div>' : '<p class="wait">טוען…</p>') + '</div>';
    var g = game(f ? f.game : o.game), lines = f ? f.lines : S.lines, c = counts(lines, S.today), ro = !S.edit;
    h += '<h2>' + (o ? '<bdi>' + esc(o.k) + '</bdi>' : 'הצעה חדשה') + (o ? ' <span class="chip ' + chip(o.state) + '">' + esc(stateHe(o)) + '</span>' : '') + '</h2>';
    if (S.noKeep) h += '<p class="late" role="alert">הטלפון לא מצליח לשמור את מה שמקלידים. לא לסגור את המסך לפני "שמירה".</p>';
    if (S.offer.err && o) h += '<p class="late">' + esc(S.offer.err) + '. מוצג מה שנקרא קודם.</p>';
    if (ro) h += '<p class="dim">' + [esc(g.he), o && o.seller ? '<bdi>' + esc(o.seller) + '</bdi>' : ''].filter(Boolean).join(' · ') + '</p>';
    if (f) h += '<div class="acts"><button type="button" class="quiet small" data-act="dropDraft">' + (f.k ? 'לוותר על השינויים שלי' : 'לוותר על ההצעה') + '</button></div>';
    if (f && ro && f.err) h += '<p class="late" role="alert">' + esc(f.err) + '</p>';
    h += clashHtml(S, o, f, c);
    h = '<div class="head">' + h + band(S) + '</div><div class="side">';
    if (!ro) h += '<div class="who"><label class="in col">משחק<select data-f="game">' + GAMES.map(function (x) { return '<option value="' + x.id + '"' + (x.id === g.id ? ' selected' : '') + '>' + esc(x.he) + '</option>'; }).join('') + '</select></label></div>';
    h += (done(o) ? decideHtml(S, o) + sumsHtml(S, o, c) : sumsHtml(S, o, c) + decideHtml(S, o)) + histHtml(S, o) + '</div><div class="list">';
    if (!ro) h += '<h3>הוספת קלפים</h3><div class="acts add"><button type="button" data-act="find">חיפוש קלף</button><button type="button" class="quiet" data-act="file">קובץ מהמוכר</button><button type="button" class="quiet" data-act="paste">הדבקת רשימה</button><button type="button" class="quiet" data-act="hand">שורה ביד</button><button type="button" class="help-q" data-help="add" aria-label="עזרה: הוספת קלפים">?</button></div>';
    if (S.ui.fileErr) h += '<p class="late" role="alert">' + esc(S.ui.fileErr) + '</p>';
    if (S.ui.fileNote) h += '<p class="dim" role="status">' + esc(S.ui.fileNote) + '</p>';
    if (S.ui.fill) h += '<p class="dim" role="status">' + esc(S.ui.fill) + '</p>';
    var wait = ro ? 0 : lines.filter(function (l) { return wants(l, S.today); }).length, bare = ro ? 0 : lines.filter(function (l) { return !l.cond && !graded(l); }).length;
    if (!S.busy.fill && (wait || bare > 1)) h += '<div class="acts">' + (wait ? '<button type="button" class="quiet small" data-act="fill">למלא מחירי NM (' + num(wait) + ')</button>' : '') + (bare > 1 ? '<button type="button" class="quiet small" data-act="allNm">כל ' + num(bare) + ' השורות בלי מצב הן NM</button>' : '') + '</div>';
    if (!ro) h += unreadHtml(f);
    if (!lines.length) h += '<p class="dim empty">' + (ro ? 'אין שורות בהצעה הזו.' : 'עוד אין קלפים בהצעה.') + '</p>';
    else {
      h += '<h3>' + cards(c.qty) + (lines.length !== c.qty ? ' ב' + (lines.length === 1 ? 'שורה אחת' : '-' + num(lines.length) + ' שורות') : '') + '</h3>';
      if (!ro) h += '<div class="src"><label class="in col">מאיפה המחירים שמקלידים ביד<select data-f="src">' + SOURCES.map(function (x) { return '<option' + (x === (f && f.src || SOURCES[0]) ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label><button type="button" class="help-q" data-help="price" aria-label="עזרה: מחירים">?</button></div>';
      var few = lines; if (!ro && S.ui.todo && c.todo) few = lines.filter(function (l) { return todo(l, S.today); });
      if (!ro && c.todo && (c.todo < lines.length || S.ui.todo)) h += '<div class="acts"><button type="button" class="chip' + (S.ui.todo ? ' on' : '') + '" data-act="todo" aria-pressed="' + !!S.ui.todo + '">רק שורות לבדיקה (' + num(c.todo) + ')</button></div>';
      h += '<div class="lhead" aria-hidden="true"><span>כמות</span><span>קלף</span><span>מחיר לקלף אחד, $</span></div><ul class="lns">' + few.map(function (l) { return lineHtml(l, lines.indexOf(l), S, ro); }).join('') + '</ul>';
    }
    return h + '</div>';
  }
  // ---------- the fast screen (APP-60): one search field beside the offer, the cards as pictures, everything of a line on the line ----------
  var PIC = 'https://tcgplayer-cdn.tcgplayer.com/product/';
  /** the picture of a card, straight from TCGplayer's picture server by the card's id: no key, nothing of ours is sent. 200 pixels wide (about 25 KB) */
  function pic(id) { return /^\d+$/.test(String(id == null ? '' : id)) ? PIC + id + '_200w.jpg' : ''; }
  /** a picture in its frame. The frame draws the name and the number of the card, and the picture covers them when it comes: a card with no picture is still told apart */
  function img(id, cls, name, num) {
    var p = pic(id);
    return '<span class="cw ' + cls + '"><span class="cx" aria-hidden="true"><b>' + esc(name || '') + '</b><i>' + esc(num || '') + '</i></span>' + (p ? '<img class="cp" src="' + p + '" data-pid="' + esc(id) + '" alt="" decoding="async">' : '') + '</span>';
  }
  function finHe(f) { return kindHe(finish(f)); }
  var LANG_HE = { ja: 'יפנית', en: 'אנגלית' };
  /** the cards that were found, as pictures. r = what cards-find.js found, at = the one that Enter takes, wait = more cards are on their way, firstOf = which of its prices a press takes */
  function tilesHtml(r, at, firstOf, wait) {
    if (!r.cards.length) return r.total ? '<li class="tile none"><button type="button" class="tb" data-clear="1"><span class="tn">אין קלף כזה עם הסינון הזה</span><small>לחיצה מנקה את הסינון (' + num(r.total) + ' קלפים)</small></button></li>'
      : wait ? '<li class="tile none"><button type="button" class="tb" disabled><span class="tn">עוד טוען קלפים, רגע</span><small class="ts">קלף שיימצא יופיע כאן</small></button></li>'
      : '<li class="tile none"><button type="button" class="tb" data-hand="1"><span class="tn">לא נמצא קלף כזה</span><small>Enter מוסיף אותו כשורה ביד</small></button></li>';
    return r.cards.map(function (c, i) {
      var k = firstOf(c, r.fin || r.ask.fin), p = c.prices[k], j = p ? jump(p.usd, p.was) : '', has = p && p.usd > 0, m = has && r.pay ? r.pay(p.usd) : null;
      var more = c.prices.map(function (x, n) { return n === k ? '' : '<button type="button" class="tf" data-hit="' + i + '" data-fin="' + n + '"><span>' + esc(finHe(x.finish)) + '</span>' + (x.usd > 0 ? usd(x.usd) : '<i>אין מחיר</i>') + (x.odd ? ' <em class="odd">לבדוק</em>' : '') + '</button>'; }).join('');
      return '<li class="tile' + (i === at ? ' on' : '') + (has ? '' : ' np') + '"><button type="button" class="tb" data-hit="' + i + '" data-fin="' + k + '" title="' + esc(c.name + ' · ' + c.set) + '">' + img(c.id, 'tp', c.name, c.num) +
        '<span class="tn"><bdi>' + esc(c.name) + '</bdi></span><small class="ts"><bdi>' + esc(c.set || c.abbr) + '</bdi></small><small class="tc"><bdi>' + esc([c.abbr, c.num].filter(Boolean).join(' ')) + '</bdi>' + (c.lang === 'ja' ? ' <em class="lg ja">יפנית</em>' : '') + '</small>' +
        '<span class="pr">' + (has ? usd(p.usd) : '<i>אין מחיר</i>') + (p && p.finish && finish(p.finish) !== 'normal' ? ' <small>' + esc(finHe(p.finish)) + '</small>' : '') + '</span>' +
        (m ? '<small class="ils two2"><span>מזומן ' + num(m.cash) + ' ₪</span><span>קרדיט ' + num(m.credit) + ' ₪</span></small>' : '') +
        (p && p.odd ? '<small class="odd">מחיר חריג, לבדוק</small>' : !has && p && p.low ? '<small class="ils">הכי זול באתר ' + usd(p.low) + '</small>' : j ? '<small class="ask">' + j + '</small>' : '') + '</button>' + more + '</li>';
    }).join('');
  }
  var SORTS = [['rel', 'הכי מתאים'], ['down', 'יקר קודם'], ['up', 'זול קודם'], ['set', 'סט ומספר']];
  var RAR = { C: 'Common', U: 'Uncommon', R: 'Rare', M: 'Mythic', T: 'Token', L: 'Land', S: 'Special', P: 'Promo' };
  function rarHe(x) { return x === 'None' ? 'לא רשומה' : RAR[x] || x; }
  function filled(f) { return ['lang', 'fin', 'rar', 'price', 'lo', 'hi'].filter(function (k) { return !!f[k]; }).length; }
  /** one row under the field: the game, the set, the other filters, the order. o = { game, st, f, sort, open: 'set' | 'more' | '', set: the chosen set } */
  function toolsHtml(o) {
    var opts = '<option value="">כל המשחקים</option>' + GAMES.filter(function (g) { return g.id !== 'other' && o.st[g.id] !== 'none'; }).map(function (g) { return '<option value="' + g.id + '"' + (o.game === g.id ? ' selected' : '') + (o.st[g.id] === 'bad' ? ' disabled' : '') + '>' + esc(g.he) + '</option>'; }).join('');
    var n = filled(o.f), but = function (k, text, on) { return '<button type="button" class="tool' + (on ? ' on' : '') + '" data-panel="' + k + '" aria-expanded="' + (o.open === k) + '" aria-controls="' + k + 'Panel">' + text + '</button>'; };
    return '<select id="gameSel" class="tool' + (o.game ? ' on' : '') + '" aria-label="באיזה משחק לחפש">' + opts + '</select>' + but('set', o.set ? '<bdi>' + esc(o.set.name) + '</bdi>' : 'כל הסטים', !!o.set) + but('more', 'סינון' + (n ? ' <b class="cnt">' + n + '</b>' : ''), !!n) +
      '<select id="sortSel" class="tool" aria-label="סדר הקלפים">' + SORTS.map(function (x) { return '<option value="' + x[0] + '"' + (o.sort === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>';
  }
  /** the sets of what was found, whole names, the newest first; q = what was typed in the panel (a name or the code on the card) */
  function setsHtml(list, on, q) {
    var w = clean(q).toLowerCase().split(' ').filter(Boolean), few = list.filter(function (x) { var h = (x.name + ' ' + x.abbr + ' ' + x.day.slice(0, 4)).toLowerCase(); return w.every(function (y) { return h.indexOf(y) >= 0; }); });
    return '<li><button type="button" class="opt' + (on ? '' : ' on') + '" data-set="">כל הסטים</button></li>' + (few.length ? few.map(function (x) {
      return '<li><button type="button" class="opt' + (x.k === on ? ' on' : '') + '" data-set="' + esc(x.k) + '" aria-pressed="' + (x.k === on) + '"><span class="on1"><bdi>' + esc(x.name) + '</bdi></span><small><bdi>' + esc([x.abbr, x.day.slice(0, 4)].filter(Boolean).join(' · ')) + '</bdi>' + (x.ja ? (x.abbr || x.day ? ' · ' : '') + 'יפנית' : '') + '</small><small class="c">' + (x.n === '' ? '' : num(x.n)) + '</small></button></li>';
    }).join('') : '<li class="dim">אין סט כזה בתוצאות.</li>');
  }
  /** the other filters, each group only when there is something to choose in it */
  function moreHtml(x, f) {
    var grp = function (k, he, list) { return list.length > 1 || f[k] ? '<div class="grp" role="group" aria-label="' + he + '"><h3>' + he + '</h3><div>' + list.map(function (o) { return '<button type="button" class="chip fx' + (f[k] === o[0] ? ' on' : '') + '" data-fk="' + k + '" data-fv="' + esc(o[0]) + '" aria-pressed="' + (f[k] === o[0]) + '">' + o[2] + ' <small>' + num(o[1]) + '</small></button>'; }).join('') + '</div></div>' : ''; };
    if (!x) return '<p class="dim">קודם מחפשים קלף.</p>';
    return grp('fin', 'הדפסה', x.fin.map(function (o) { return [o[0], o[1], esc(finHe(o[0]))]; })) + grp('lang', 'שפה', ['en', 'ja'].filter(function (l) { return x.lang[l] || f.lang === l; }).map(function (l) { return [l, x.lang[l], LANG_HE[l]]; })) +
      grp('rar', 'נדירות', x.rar.slice(0, 14).map(function (o) { return [o[0], o[1], '<bdi>' + esc(rarHe(o[0])) + '</bdi>']; })) +
      '<div class="grp"><h3>עוד</h3><div><button type="button" class="chip fx' + (f.price ? ' on' : '') + '" data-fk="price" data-fv="1" aria-pressed="' + !!f.price + '">רק עם מחיר <small>' + num(x.price) + '</small></button></div></div>';
  }
  /** what is chosen now, each with its own × */
  function activeHtml(f, set) {
    var a = [], chip = function (k, t) { a.push('<button type="button" class="act" data-off="' + k + '" aria-label="להסיר את הסינון">' + t + ' <span aria-hidden="true">×</span></button>'); };
    if (set) chip('set', '<bdi>' + esc(set.name) + '</bdi>');
    if (f.fin) chip('fin', esc(finHe(f.fin))); if (f.lang) chip('lang', LANG_HE[f.lang]); if (f.rar) chip('rar', '<bdi>' + esc(rarHe(f.rar)) + '</bdi>'); if (f.price) chip('price', 'רק עם מחיר');
    if (f.lo || f.hi) chip('range', f.lo && f.hi ? '<bdi>$' + f.lo + '</bdi> עד <bdi>$' + f.hi + '</bdi>' : f.lo ? 'מ-<bdi>$' + f.lo + '</bdi>' : 'עד <bdi>$' + f.hi + '</bdi>');
    return a.length ? a.join('') + (a.length > 1 ? '<button type="button" class="act all" data-off="all">לנקות הכול</button>' : '') : '';
  }
  /** the prices are of more than a day ago: said in a line that stands out. day = when they are from */
  function staleNote(day, today) { return day ? '<b>המחירים לא עודכנו בלילה האחרון. הם מ-' + esc(stamp(day, today)) + '.</b> לפני שמציעים על קלף יקר, לוחצים "באתר" ובודקים את המחיר של עכשיו.' : ''; }
  /** the line under the search field. o = { r, q, st, on, day, today, pick, n } */
  function findNote(o) {
    var st = o.st, ids = GAMES.map(function (g) { return g.id; }).filter(function (g) { return g !== 'other'; }), wait = ids.filter(function (g) { return !st[g] || st[g] === 'load'; }), ok = ids.filter(function (g) { return st[g] === 'ok'; }), bad = ids.filter(function (g) { return st[g] === 'bad'; }), h = [];
    if (o.link) { h.push(o.link); return h.join(' '); }
    if (o.pick) h.push('<b>בוחרים קלף לשורה: <bdi>' + esc(o.pick) + '</bdi>.</b> Esc מבטל.');
    if (!ok.length) h.push(wait.length ? 'טוען את הקלפים והמחירים…' : 'הקלפים והמחירים לא נטענו. אפשר להוסיף שורה ביד ולרענן.');
    else if (o.r && o.r.total) {
      if (o.r.near) h.push('לא נמצא בדיוק. אלה הקרובים.');
      if (o.r.ask.qty > 1 || o.r.ask.cond || o.r.ask.fin || o.r.ask.lang) h.push('<b>' + [o.r.ask.qty > 1 ? 'כמות ' + num(o.r.ask.qty) : '', o.r.ask.cond ? 'מצב <bdi>' + esc(o.r.ask.cond) + '</bdi>' : '', o.r.ask.fin ? esc(kindHe(o.r.ask.fin === '1st' ? '1st' : o.r.ask.fin)) : '', o.r.ask.lang ? LANG_HE[o.r.ask.lang] + ' קודם' : ''].filter(Boolean).join(' · ') + '</b> ·');
      h.push('<b>' + cards(o.r.all) + '</b>' + (o.r.bulk ? ' <button type="button" class="lk" data-showbulk="1">' + num(o.r.bulk) + ' מוסתרים</button>' : ''));
    }
    else if (!o.q) h.push('למשל <bdi>mew ex 232/091</bdi>. אפשר גם להדביק קישור של TCGplayer או רשימה שלמה.' + (o.day ? ' מחירי TCGplayer מ-' + esc(stamp(o.day, o.today)) + (o.rate && o.rate.usd ? ', שער הדולר ' + esc(o.rate.usd) + (o.rate.asOf ? ' מ-' + esc(dmy(o.rate.asOf, o.today)) : '') : '') + '.' : ''));
    if (ok.length && (wait.length || bad.length)) h.push('<span class="dim">' + (wait.length ? 'עוד נטען: ' : 'לא נטען: ') + (wait.length ? wait : bad).map(function (g) { return esc(game(g).he); }).join(', ') + '.</span>');
    return h.join(' ');
  }
  var APART = 20;      // a stack of up to so many copies is taken apart at once; from a bigger one a copy is taken out at each press
  /** one line of an offer that is being typed: picture, quantity, condition, finish and price, each changed by one press */
  function fastLine(l, i, S) {
    var g = graded(l), id = esc(l.id), marks = [], fins = S.fins ? S.fins(l) : [], kc = S.cardOf && l.pid ? S.cardOf(l.pid) : null, alts = !g && !hasPrice(l) && !(l.nm > 0) && S.alts ? S.alts(l) : [], one = hasPrice(l) && usdOf(l.usd) !== null, st = one ? sticker(l) : 0, away = l.cond && l.cond !== 'NM' && !g;
    var but = function (act, text, cls, extra) { return '<button type="button" class="' + cls + '" data-act="' + act + '" data-id="' + id + '"' + (extra || '') + '>' + text + '</button>'; };
    var fin = fins.length > 1 ? fins.map(function (f) { var on = finish(f.finish) === l.finish; return but('fin', esc(finHe(f.finish)), 'chip sm' + (on ? ' on' : ''), ' data-i="' + esc(f.finish) + '" aria-pressed="' + on + '"'); }).join('') : '';
    var conds = g ? '<span class="chip sm">מדורג</span>' : CONDS.concat(l.cond && CONDS.indexOf(l.cond) < 0 ? [l.cond] : []).map(function (x) { var on = x === l.cond; return but('cond', esc(x), 'cd' + (on ? ' on' : ''), ' data-i="' + esc(x) + '" aria-pressed="' + on + '"'); }).join('');
    if (+l.qty > 1) marks.push(but('split', +l.qty > APART ? 'להוציא עותק אחד לשורה' : 'לפרק ל-' + num(l.qty) + ' שורות', 'quiet small', ' title="לכל עותק מצב ומחיר משלו"'));
    if (l.pk) marks.push(but('pick', l.pk === 'none' ? 'לא נמצא. לחפש' : 'לבחור איזה קלף', 'quiet small'));
    if (nmPrice(l) && !g && !hasPrice(l)) marks.push('<span class="dim">NM עולה ' + usd(l.nm) + '.' + (away ? ' מקלידים מחיר ' + esc(l.cond) + ' או' : '') + '</span>' + but('useNm', 'לפי NM', 'quiet small'));
    else if (nmPrice(l) && away) marks.push(+usdOf(l.usd) > +l.nm ? '<span class="ask">NM עולה ' + usd(l.nm) + ', פחות ממה שהוקלד.</span>' : '<span class="dim">NM עולה ' + usd(l.nm) + '</span>');
    if (!g && noMarket(l)) marks.push('<span class="' + (hasPrice(l) ? 'dim' : 'ask') + '">אין מחיר שוק לקלף הזה. ' + (hasPrice(l) ? 'המחיר הוקלד ביד.' : alts.length ? 'מקלידים מחיר, או שזה אחד מאלה:' : 'מקלידים מחיר.') + '</span>');
    else if (!g && l.pid && !l.nmd && !kc && S.packsOk) marks.push('<span class="' + (hasPrice(l) ? 'dim' : 'ask') + '">הקלף לא ברשימת המחירים שלנו. ' + (hasPrice(l) ? 'המחיר הוקלד ביד.' : 'פותחים אותו ב-TCG ומקלידים מחיר.') + '</span>');
    if (alts.length) marks.push(alts.map(function (c) { var p = c.prices.filter(function (x) { return x.usd > 0; })[0]; return but('swap', '<bdi>' + esc([c.abbr || c.set, c.num].filter(Boolean).join(' ')) + '</bdi>' + (c.lang === 'ja' ? ' JP' : '') + ' ' + usd(p.usd), 'chip sm alt', ' data-i="' + esc(c.id) + '" title="' + esc(c.name + ' · ' + c.set) + '"'); }).join(''));
    if (!g && jump(+l.nm, +l.was)) marks.push('<span class="chip warn">' + jump(+l.nm, +l.was) + '</span>');
    if (!g && l.note) marks.push('<span class="chip warn">' + esc(l.note) + '</span>' + (strangePrice(l) && l.low > 0 ? '<span class="ask">הכי זול שם עכשיו: ' + usd(l.low) + '</span>' : '') + (typedFor(l) || strangePrice(l) ? but('okPrice', 'בדקתי, המחיר נכון', 'quiet small') : ''));
    if (isOld(l, S.today)) marks.push('<span class="chip warn">' + (undated(l) ? 'מחיר בלי תאריך' : 'מחיר ישן') + '</span>');
    if (l.usd !== '' && usdOf(l.usd) === null) marks.push('<span class="late">כותבים מספר, למשל 4.50.</span>');
    if (!l.cond && !g) marks.push('<span class="ask">באיזה מצב הקלף?</span>');
    var pays = one && S.payOf ? S.payOf(l) : null;
    return '<li class="fl' + (S.ui.last === l.id ? ' new' : '') + (hasPrice(l) ? '' : ' bare') + '" data-line="' + id + '">' + but('line', img(l.pid, 'th', l.name, l.num), 'pb', ' aria-label="פרטי השורה, ' + esc(l.name) + '"') +
      '<div class="fn"><b><bdi>' + esc(l.name) + '</bdi></b><div class="fs"><small><bdi>' + esc([l.set, l.num].filter(Boolean).join(' ')) + '</bdi>' + (!fin && l.finish && l.finish !== 'normal' ? ' · ' + esc(kindHe(l.finish)) : '') + (kc && kc.lang === 'ja' ? ' · יפנית' : '') + (st ? '<span class="stk"> · למדבקה ' + nis(st) + '</span>' : '') + '</small>' + fin + '</div>' + (pays ? '<small class="ils">מזומן ' + nis(pays.cash) + ' · קרדיט ' + nis(pays.credit) + '</small>' : '') + '</div>' +
      '<div class="fq">' + but('less', '−', 'stp', ' aria-label="פחות"' + (+l.qty > 1 ? '' : ' disabled')) + '<b class="q">' + esc(l.qty) + '</b>' + but('more', '+', 'stp', ' aria-label="עוד אחד"') + '</div>' +
      '<div class="fc" role="group" aria-label="מצב הקלף">' + conds + '</div>' +
      '<div class="fp">' + (g ? '<span class="pr">' + (hasPrice(l) ? usd(l.usd) : '<i>בלי מחיר</i>') + '</span>' : '<input type="text" inputmode="decimal" autocomplete="off" enterkeyhint="done" dir="ltr" placeholder="' + (hasPrice(l) ? '$' : 'מחיר $') + '" data-price="' + id + '" value="' + esc(l.usd) + '" aria-label="מחיר בדולרים לקלף אחד, ' + esc(l.name) + '">') +
      '<a class="go" href="' + esc(shopSearch(l, kc)) + '" target="_blank" rel="noopener noreferrer" title="המחיר של עכשיו באתר" aria-label="' + esc(l.name) + ': המחיר עכשיו ב-TCGplayer">באתר</a>' + but('drop', '×', 'stp x', ' aria-label="הסרת השורה"') + '</div>' +
      (marks.length ? '<div class="mk">' + marks.join('') + '</div>' : '') + '</li>';
  }
  function undoBut(S) { return S.ui.undo ? '<button type="button" class="quiet small undo" data-act="undo" title="' + esc(S.ui.undo.what) + ' (Ctrl+Z)">↩ צעד אחורה</button>' : ''; }
  /** the offer while it can be changed: the head, what the seller decided, the lines (the last one typed is the first), and the rare things folded under them */
  function fastHtml(S) {
    var o = S.offer.data, f = S.draft, lines = f ? f.lines : S.lines, c = counts(lines, S.today), h = '';
    h += '<div class="fh"><a class="link back" href="#">לכל ההצעות</a><h2>' + (o ? 'הצעה <bdi>' + esc(o.k) + '</bdi> <span class="chip ' + chip(o.state) + '">' + esc(stateHe(o)) + '</span>' : 'הצעה חדשה') + '</h2>' +
      (f && f.k ? '<button type="button" class="quiet small" data-act="dropDraft">לבטל את השינויים</button>' : '') + (f && lines.length ? '<button type="button" class="quiet small" data-act="keep"' + (bar(S) && !bar(S).off ? '' : ' disabled') + '>לשמור בלי לסגור</button>' : '') + '<button type="button" class="quiet small bad" data-act="cancel">ביטול ההצעה</button></div>';
    if (S.noKeep) h += '<p class="late" role="alert">המכשיר לא מצליח לשמור את מה שמקלידים. לא לסגור את המסך לפני "לשמור בלי לסגור".</p>';
    if (S.offer.err && o) h += '<p class="late">' + esc(S.offer.err) + '. מוצג מה שנקרא קודם.</p>';
    h += clashHtml(S, o, f, c) + band(S);
    if (o) h += decideHtml(S, o);
    if (S.ui.fileErr) h += '<p class="late" role="alert">' + esc(S.ui.fileErr) + '</p>';
    if (S.ui.fileNote) h += '<p class="dim" role="status">' + esc(S.ui.fileNote) + '</p>';
    if (S.ui.fill) h += '<p class="dim" role="status">' + esc(S.ui.fill) + '</p>';
    var wait = lines.filter(function (l) { return wants(l, S.today); }).length, bare = lines.filter(function (l) { return !l.cond && !graded(l); }).length;
    if (!S.busy.fill && (wait || bare > 1)) h += '<div class="acts">' + (wait ? '<button type="button" class="quiet small" data-act="fill">למלא מחירי NM (' + num(wait) + ')</button>' : '') + (bare > 1 ? '<button type="button" class="quiet small" data-act="allNm">כל ' + num(bare) + ' השורות בלי מצב הן NM</button>' : '') + '</div>';
    h += unreadHtml(f);
    var few = lines; if (S.ui.todo && c.todo) few = lines.filter(function (l) { return todo(l, S.today); });
    if (lines.length) h += '<div class="lt"><h3>' + cards(c.qty) + (lines.length !== c.qty ? ' ב' + (lines.length === 1 ? 'שורה אחת' : '-' + num(lines.length) + ' שורות') : '') + '</h3>' +
      (c.todo && (c.todo < lines.length || S.ui.todo) ? '<button type="button" class="chip sm' + (S.ui.todo ? ' on' : '') + '" data-act="todo" aria-pressed="' + !!S.ui.todo + '">רק לבדיקה (' + num(c.todo) + ')</button>' : '') + undoBut(S) + '</div>';
    else if (S.ui.undo) h += '<div class="lt">' + undoBut(S) + '</div>';
    h += lines.length ? '<ul class="lns">' + few.slice().reverse().map(function (l) { return fastLine(l, lines.indexOf(l), S); }).join('') + '</ul>'
      : '<ol class="steps"><li><b>מחפשים קלף</b> ולוחצים על התמונה שלו.</li><li><b>בודקים את המצב</b> של כל קלף ומשנים אם הוא לא NM.</li><li><b>סוגרים למטה:</b> מזומן, קרדיט או פיצול. את הסכום אפשר לשנות.</li></ol>';
    h += '<div class="acts add"><button type="button" class="quiet small" data-act="paste">הדבקת רשימה</button><button type="button" class="quiet small" data-act="file">קובץ מהמוכר</button><button type="button" class="quiet small" data-act="hand">קלף שלא נמצא</button><button type="button" class="help-q" data-help="add" aria-label="עזרה: הוספת קלפים">?</button></div>';
    return h + histHtml(S, o);
  }
  /** can the deal be closed now? → { go: the words on the button, act: 'close' | 'send' | '', why: what is missing } */
  function closeState(S, x) {
    var d = S.list.data || {}, o = S.offer && S.offer.data, f = S.draft, b = bar(S), n = (f ? f.lines : S.lines).length, big = shown(d.limit) && x.sum > d.limit, ok = o && !f && o.state === 'approved';
    var no = function (why, go) { return { go: go || 'סגירת עסקה', act: '', why: why }; };
    if (!n) return no('');
    if (b && b.off && !S.busy.save) return no(b.text);
    if (d.ready === false) return no('אי אפשר לסגור לפני שהבעלים מגדיר את האחוזים.');
    if (!rateOf(S)) return no('שער הדולר לא נקרא. מנסים שוב בעוד דקה.');
    if (S.busy.save || S.busy.act) return no('', 'רגע…');
    if (!x.ok) return no(x.sum > 0 ? 'סכום הוא מספר שלם בשקלים.' : 'אין עדיין סכום לתשלום.');
    if (!f && o && o.state === 'waiting') return d.can.approve && !o.own ? { go: 'אישור ההצעה', act: 'approve', why: '' } : no('', 'מחכה למנהל');
    if (!f && o && o.state === 'refused') return no('המנהל לא אישר. משנים סכום או מחירים ושולחים שוב.');
    return big && !ok ? { go: 'לשלוח לאישור מנהל', act: 'send', why: '' } : { go: 'סגירת עסקה', act: 'close', why: '' };
  }
  function pctSel(k, he, now, a) {
    var h = '', lo = Math.max(1, Math.ceil(+a[0] - 15)), hi = Math.min(100, Math.floor(+a[1] + 15)), v = pct(now), list = [+a[0], +a[1]].concat(v || []), p;
    for (p = lo; p <= hi; p++) list.push(p);
    list.sort(function (x, y) { return x - y; }).forEach(function (p, i) { if (i && list[i - 1] === p) return; h += '<option value="' + p + '"' + (p === v ? ' selected' : '') + '>' + p + '%' + (p < +a[0] || p > +a[1] ? ' חריג' : '') + '</option>'; });
    return '<label class="ps"><span>' + he + '</span><select data-term="' + k + '">' + h + '</select></label>';
  }
  /** the closing row that always stands at the bottom: what the cards are worth, how it is paid, the sum that is really agreed, and one button.
   *  Each part has its own place, so a field that is being typed in is never drawn again under the finger. → { part: html } */
  function dealBar(S) {
    var d = S.list.data || {}, r = d.range, lines = S.draft ? S.draft.lines : S.lines, c = counts(lines, S.today), t = terms(S), x = deal(lines, rateOf(S), t), g = closeState(S, x), has = c.qty > 0 && x.value > 0, note = [];
    var o = { sum: '<b>' + (c.qty ? cards(c.qty) : 'אין קלפים') + '</b><small>' + (rateOf(S) ? 'שווי שוק ' + nis(x.market) : usd(x.usd)) + '</small>', how: '', pct: '', fin: '', note: '', go: '' };
    if (r && d.ready) {
      o.how = [['cash', 'מזומן', nis(x.all.cash)], ['credit', 'קרדיט', nis(x.all.credit)], ['split', 'פיצול', t.how === 'split' && has ? nis(x.sum) : 'גם וגם']].map(function (b) { var on = t.how === b[0]; return '<button type="button" class="hw' + (on ? ' on' : '') + '" data-how="' + b[0] + '" aria-pressed="' + on + '"><span>' + b[1] + '</span><b>' + b[2] + '</b></button>'; }).join('');
      o.pct = (t.how !== 'credit' ? pctSel('cash', t.how === 'split' ? 'מזומן' : 'לפי', t.cash, r.cash) : '') + (t.how !== 'cash' ? pctSel('credit', t.how === 'split' ? 'קרדיט' : 'לפי', t.credit, r.credit) : '');
      var fld = function (k, he, v, ph) { return '<label class="fi"><span>' + he + '</span><span class="fw"><input type="text" inputmode="numeric" autocomplete="off" enterkeyhint="done" dir="ltr" data-term="' + k + '" value="' + esc(v) + '" placeholder="' + esc(ph) + '"' + (has ? '' : ' disabled') + '><i>₪</i></span></label>'; };
      o.fin = t.how === 'split' ? fld('part', 'במזומן', shown(t.part) ? t.part : has ? String(x.comp.cash) : '', '0') + '<em class="plus">+</em>' + fld('fin', 'בקרדיט', shown(t.fin) ? t.fin : has ? String(x.comp.credit) : '', '0') : fld('fin', t.how === 'credit' ? 'סוגרים בקרדיט על' : 'סוגרים במזומן על', shown(t.fin) ? t.fin : has ? String(x.sum) : '', '0');
      if (has && x.typed) { var k = t.how === 'cash' ? 'cash' : 'credit'; note.push('<span>לפי החישוב: ' + (t.how === 'split' ? payHe(x.comp) : nis(x.comp[k])) + '. <button type="button" class="lk" data-how="back">לחזור למחושב</button></span>'); }
      else if (has && t.how === 'split' && !x.over) note.push('<span>' + nis(x.pay.cash) + ' במזומן מכסים ' + nis(x.covers) + ' מהשווי. על ' + nis(x.left) + ' שנשארו: ' + nis(x.comp.credit) + ' קרדיט.</span>');
      if (x.over) note.push('<span class="warnline">זה יותר מכל הסכום במזומן (' + nis(x.all.cash) + ').</span>');
      else if (has && dealOut(x, r)) note.push('<span class="warnline">מחוץ לטווח הרגיל. אפשר להמשיך.</span>');
      if (c.none) note.push('<span class="warnline">' + (c.none === 1 ? 'קלף אחד בלי מחיר ולא נספר.' : num(c.none) + ' קלפים בלי מחיר ולא נספרו.') + '</span>');
      if (g.act === 'send') note.push('<span class="warnline">מעל ' + nis(d.limit) + ' צריך אישור מנהל.</span>');
    }
    if (g.why) note.push('<span class="' + (/ולא|לא /.test(g.why) ? 'late' : 'dim') + '">' + esc(g.why) + '</span>');
    if (S.ui.back) note.unshift('<span class="warnline">הקלפים השתנו, אז הסכום חזר למחושב.</span>');
    if (S.actErr) note.unshift('<span class="late" role="alert">' + esc(S.actErr) + '</span>');
    o.note = note.join(' ');
    o.go = '<button type="button" id="goDeal" data-go="' + g.act + '"' + (g.act ? '' : ' disabled') + '>' + g.go + '</button>';
    o.mode = (c.qty ? '' : 'none ') + t.how;
    return o;
  }
  /** the last look before the money: what is given, for what, and what is still open */
  function lastLook(S) {
    var lines = S.draft ? S.draft.lines : S.lines, c = counts(lines, S.today), x = dealOf(S), odd = lines.filter(function (l) { return strangePrice(l) || typedFor(l); }).length, r = (S.list.data || {}).range, a = [];
    if (c.none) a.push(c.none === 1 ? 'קלף אחד בלי מחיר. הוא נכנס לעסקה בלי תשלום.' : num(c.none) + ' קלפים בלי מחיר. הם נכנסים לעסקה בלי תשלום.');
    if (odd) a.push(odd === 1 ? 'מחיר אחד מסומן לבדיקה.' : num(odd) + ' מחירים מסומנים לבדיקה.');
    if (c.old) a.push(c.old === 1 ? 'מחיר אחד ישן, מלפני יותר משבוע.' : num(c.old) + ' מחירים ישנים, מלפני יותר משבוע.');
    var o = S.offer && S.offer.data; if (!S.draft && o && o.savedAt && String(o.savedAt).slice(0, 10) !== S.today) a.push('ההצעה נשמרה ב-' + esc(stamp(o.savedAt, S.today)) + '. המחירים והשער הם של אז.');
    if (dealOut(x, r)) a.push('הסכום מחוץ לטווח הרגיל.');
    return { sum: payHe(x.pay), body: '<p>' + cards(c.qty) + ', שווי שוק ' + nis(x.market) + (x.typed ? '. לפי החישוב: ' + payHe(x.comp) : '') + '.</p>' + (a.length ? '<ul class="warns">' + a.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' : '') };
  }
  /** the bar at the bottom of an offer that has something to save → { text, off, busy } or null */
  function bar(S) {
    var f = S.draft; if (!S.id || !f || !S.edit) return null;
    var n = f.lines.length, bad = badLine(f.lines);
    if (S.offer.data && f.v !== S.offer.data.v) return { text: 'קודם בוחרים איזו גרסה נשארת.', late: true, off: true };
    if (f.err) return { text: f.err, late: true, off: !!S.busy.save };
    if (f.out) return { text: S.busy.save ? 'נשמר…' : f.dirty ? 'השמירה הקודמת ממתינה לשליחה. אחריה שומרים את השינויים החדשים.' : 'ממתין לשליחה', off: true };
    if (!n) return { text: '', off: true };
    if (f.unread && f.unread.length) return { text: 'נשארו שורות שלא הובנו. מוסיפים אותן או מתעלמים מהן.', off: true };
    if (bad) return { text: 'שורה ' + bad + ' לא תקינה. לבדוק כמות ומחיר.', late: true, off: true };
    if (pct(f.cash) === null || pct(f.credit) === null) return { text: 'אחוז הוא מספר מ-1 עד 100.', late: true, off: true };
    if (shekels(f.fin) === null || shekels(f.part) === null) return { text: 'סכום הוא מספר שלם בשקלים.', late: true, off: true };
    return { text: 'יש שינויים שעוד לא נשמרו.', off: !!S.busy.save };
  }
  function render(S) { return !S.id ? listHtml(S) : S.fast && S.edit && (S.offer.data || S.draft) ? fastHtml(S) : offerHtml(S); }

  /** a refusal of the server in words. n = the number of the line it named */
  function errHe(j) {
    var e = j && j.error, M = { NO_REASON: 'לכתוב סיבה קצרה.', BAD_WHO: 'לבחור מי עשה את העסקה.', HAS_FORM: 'הטופס של המוכר כבר מחובר לעסקה.', MARKED: 'כבר סומן בלי טופס. לרענן.', OWN_NOFORM: 'סימנת, עשית או סגרת את העסקה הזו, אז מנהל אחר מאשר.', NO_FORM: 'אין טופס שמחובר לעסקה. לרענן.', OWN_SUMS: 'הקלדת סכומים בהצעה הזו, אז מנהל אחר מאשר אותה.', NEEDS_OK: 'ההצעה מחכה לאישור מנהל ואי אפשר לסגור אותה עדיין.', NOT_READY: 'אי אפשר לסגור הצעה לפני שהבעלים מגדיר את האחוזים.', CLOSED: 'ההצעה כבר נסגרה.', NOT_WAITING: 'ההצעה כבר לא מחכה לאישור. לרענן ולבדוק מה השתנה.',
      RATE_DOWN: 'שער הדולר לא נקרא כרגע. לנסות שוב בעוד דקה.', CHANGED: 'ההצעה השתנתה בטלפון אחר. לבדוק מה נשמר שם ולנסות שוב.', NO_SUM: 'לדרך התשלום הזו אין סכום. כותבים אחוז ושומרים.', NOT_CLOSED: 'ההצעה כבר פתוחה.', NO_OFFER: 'ההצעה הזו לא נמצאה. לרענן.', BAD_GAME: 'לבחור משחק.', BAD_PAY: 'הסכום השתנה בינתיים. לרענן ולסגור שוב.', BAD_DEAL: 'סכום הוא מספר שלם בשקלים.', NO_WHY: 'לבחור למה מבטלים.', PAID: 'העסקה נסגרה. חוזרים ממנה רק עם "ביטול העסקה".', CANCEL_LATE: 'עסקה מיום קודם רק מנהל מבטל.', BAD_SET: 'הערך לא התקבל. אחוז הוא מספר מ-1 עד 100. בשדה הראשון כותבים את הקטן.', BAD_PCT: 'אחוז הוא מספר מ-1 עד 100.',
      BAD_TAP: 'הבקשה לא התקבלה. לרענן ולנסות שוב.', TAB_CHANGED: 'הגיליון של ההצעות שונה ביד ולכן לא נשמר. לפנות למנהל.', NOT_ALLOWED: 'אין לך הרשאה לזה.', BAD_ACTION: 'המסך הזה עוד לא מחובר לשרת.', PRICES_DOWN: 'המחירים לא נטענו. אפשר להקליד מחיר ביד או לנסות שוב.', NOT_PAID: 'ההצעה לא סגורה עכשיו. לרענן.', FORMS_DOWN: 'הטפסים באתר לא נקראו.', FORMS_DENIED: 'אין הרשאה לקרוא את הטפסים באתר. לפנות למנהל.', FORM_GONE: 'הטופס הזה כבר שייך להצעה אחרת.', BAD_FORMS: 'הטפסים באתר לא נקראו.', NO_PRICES: 'למשחק הזה אין מחירים אוטומטיים. מוסיפים שורה ביד.' };
    if (e === 'LONG') return (+j.line ? 'בשורה ' + j.line + ' ' : 'בהערה ') + 'יש טקסט ארוך מדי. לקצר אותו ולנסות שוב.';
    if (e === 'BAD_LINES') { var n = +j.line || 0; return n && j.field === 'src' ? 'בשורה ' + n + ' יש מחיר בלי מקור. לבחור מאיפה המחיר.' : n ? 'שורה ' + n + ' לא תקינה. לבדוק כמות ומחיר.' : 'אחת השורות לא תקינה. לבדוק כמות ומחיר.'; }
    return M[e] || '';
  }
  /** passing troubles: the same request is sent again by itself */
  function passing(j) { return !j || ['BUSY', 'NOT_SAVED', 'FAILED', 'RATE_DOWN', 'BAD_PASS', 'NO_APP'].indexOf(j.error) >= 0 || (j.ok !== true && j.retry === true); }

  var api = { ODD: ODD, GAMES: GAMES, CONDS: CONDS, FINISHES: FINISHES, SOURCES: SOURCES, NOTE: N, LET: LET, STRANGE: STRANGE,
    esc: esc, wall: wall, dow: dow, dm: dm, dmy: dmy, stamp: stamp, ago: ago, tag: tag, clean: clean, game: game, decode: decode, readList: readList, cond: cond, finish: finish, kindHe: kindHe,
    staleNote: staleNote, formUrl: formUrl, formDiff: formDiff, formNear: formNear, noFormWaits: noFormWaits, hasPrice: hasPrice, usdOf: usdOf, pct: pct, srcDay: srcDay, isOld: isOld, undated: undated, graded: graded, shopSearch: shopSearch, auto: auto, OTHER: OTHER, markText: markText, byNm: byNm, unmark: unmark, withCond: withCond, withCard: withCard, only: only, wants: wants, jump: jump, offerSums: offerSums, sticker: sticker, hitHtml: hitHtml, liveHtml: liveHtml, monthStep: monthStep, badLine: badLine, counts: counts,
    APART: APART, done: done, shown: shown, bar: bar, render: render, pic: pic, tilesHtml: tilesHtml, toolsHtml: toolsHtml, setsHtml: setsHtml, moreHtml: moreHtml, activeHtml: activeHtml, findNote: findNote, dealBar: dealBar, deal: deal, dealOf: dealOf, dealOut: dealOut, terms: terms, payWord: payWord, payHe: payHe, shekels: shekels, middle: middle, lastLook: lastLook, nmPrice: nmPrice, errHe: errHe, passing: passing };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FreakCards = api;
})(typeof window !== 'undefined' ? window : this);
