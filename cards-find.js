/* FREAK card offers: the search in the device's memory (cf2.0, 25/12/2026). Pure: no network, no storage, no clock.
 * A pack is the text of one game that the shop's server hands out once a day (card.pack): the first line is JSON
 * { v, game, asOf, fin: [finish names], sets: [[name, abbreviation, language]], rar: [rarity names] }, then one card a line: id TAB name TAB set index TAB number TAB prices
 * TAB rarity index. prices = finish index:NM market price:the price a week ago[:the cheapest copy offered now], joined with ';' (an empty number = no price). The fourth part
 * is there only when there is no market price, or when the market price cannot be true beside it (odd). A set may end with its day, yyyy-mm-dd. language = 'ja' for a set of the
 * source's Japanese list (tcgcsv category 85), else ''. The rarity and the language are there only when the daily job wrote them.
 * cards-page.js loads and keeps the packs; here they are indexed and searched, so a key stroke never waits for the server.
 * { v, game, asOf, n } of the first line: n = how many cards follow, so half a text is never taken for a whole one.
 * Runs in the page (window.FreakFind) and under node: the daily job on the PC (card-prices) holds a copy of this very file and writes the packs with its write()
 * and cells(); a test there compares the two copies byte by byte. */
(function (root) {
  'use strict';
  // a name typed while the keyboard stands on Hebrew: the same keys, as English letters
  var HE = { 'ק': 'e', 'ר': 'r', 'א': 't', 'ט': 'y', 'ו': 'u', 'ן': 'i', 'ם': 'o', 'פ': 'p', 'ש': 'a', 'ד': 's', 'ג': 'd', 'כ': 'f', 'ע': 'g', 'י': 'h', 'ח': 'j', 'ל': 'k', 'ך': 'l', 'ז': 'z', 'ס': 'x', 'ב': 'c', 'ה': 'v', 'נ': 'b', 'מ': 'n', 'צ': 'm', 'ת': ',', 'ץ': '.', 'ף': ';' };
  var CELL = 45000;
  var CONDS = { nm: 'NM', lp: 'LP', mp: 'MP', hp: 'HP', dmg: 'DMG' };
  var FINS = { f: 'foil', foil: 'foil', holo: 'foil', rev: 'reverse', reverse: 'reverse', '1st': '1st', etched: 'etched' };
  var LANGS = { jp: 'ja', ja: 'ja', jpn: 'ja', japanese: 'ja', en: 'en', eng: 'en', english: 'en' };

  // printings that are not the card itself: a token, an art card, a piece of a picture puzzle. They have the card's name, so they stand after it unless they were asked for
  var ODD = / (?:tokens?|puzzle|art card) /, ODDW = /^(?:token|tokens|puzzle|art)$/;

  function low(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function words(s) { return low(s).split(/[^a-z0-9]+/).filter(Boolean); }
  /** a number as it is printed → without the zeros in front: 058/102 = 58/102, 0420 = 420, LOB-EN001 = lob-en1 */
  function bare(s) { return low(s).replace(/\s+/g, '').replace(/(^|[^0-9])0+(?=[0-9])/g, '$1'); }
  function english(q) { return /[\u05d0-\u05ea]/.test(q) ? q.replace(/[\u05d0-\u05ea]/g, function (c) { return HE[c] || c; }).replace(/\.(?=\d)/g, '/') : q; }

  // ---------- writing and reading a pack ----------
  /** cards = [[id, name, set id, number, [[finish, now, a week ago]]]], sets = { id: [name, abbreviation] } → the text. A card that is there twice counts once, the last. */
  function write(game, asOf, cards, sets) {
    var ids = Object.keys(sets).map(Number).sort(function (a, b) { return a - b; }), at = {}, fin = [], fat = {}, rar = [], rat = {};
    ids.forEach(function (id, i) { at[id] = i; });
    var flat = function (s) { return String(s == null ? '' : s).replace(/[\t\r\n]+/g, ' ').trim(); };
    var once = new Map(); cards.forEach(function (c) { once.set(c[0], c); });
    var rows = Array.from(once.values()).sort(function (a, b) { return a[0] - b[0]; }).map(function (c) {
      var p = (c[4] || []).map(function (f) { if (!(f[0] in fat)) { fat[f[0]] = fin.length; fin.push(f[0]); } return fat[f[0]] + ':' + (f[1] > 0 ? f[1] : '') + ':' + (f[2] > 0 ? f[2] : '') + (f[3] > 0 ? ':' + f[3] : ''); }).join(';');
      var r = flat(c[5]); if (r && !(r in rat)) { rat[r] = rar.length; rar.push(r); }
      return [c[0], flat(c[1]), at[c[2]] === undefined ? '' : at[c[2]], flat(c[3]), p].concat(r ? [rat[r]] : []).join('\t');
    });
    var head = { v: 1, game: game, asOf: asOf, n: rows.length, fin: fin, sets: ids.map(function (id) { var t = sets[id]; return [flat(t[0]), flat(t[1])].concat(t[2] || t[3] ? [flat(t[2])] : [], t[3] ? [flat(t[3])] : []); }) };
    if (rar.length) head.rar = rar;
    return JSON.stringify(head) + '\n' + rows.join('\n');
  }
  /** the text → cells of whole lines, none longer than a cell of a sheet holds (Google's own limit is 50,000 characters). Joined with a line end they are the text again */
  function cells(text) {
    var out = [], cur = [], len = 0;
    text.split('\n').forEach(function (l) {
      if (l.length > CELL) throw new Error('one line is longer than a cell');
      if (cur.length && len + l.length + 1 > CELL) { out.push(cur.join('\n')); cur = []; len = 0; }
      cur.push(l); len += l.length + 1;
    });
    out.push(cur.join('\n'));
    return out;
  }
  /** the text → a pack that is ready to be searched, or null when it is not one or not all of it is there */
  function read(text) {
    var t = String(text || ''), end = t.indexOf('\n'), head;
    try { head = JSON.parse(end < 0 ? t : t.slice(0, end)); } catch (e) { return null; }
    if (!head || head.v !== 1 || !Array.isArray(head.sets) || !Array.isArray(head.fin)) return null;
    var rows = end < 0 ? [] : t.slice(end + 1).split('\n'), n = rows.length, P = { game: head.game, asOf: head.asOf, fin: head.fin, sets: head.sets, rar: head.rar || [], n: 0, id: new Array(n), name: new Array(n), hay: new Array(n), set: new Array(n), num: new Array(n), nn: new Array(n), pr: new Array(n),
      usd: new Float64Array(n), top: new Float64Array(n), fm: new Int32Array(n), rr: new Int16Array(n), at: null, voc: null, near: {} };
    P.setHay = head.sets.map(function (s) { return ' ' + words(s[0]).concat(words(s[1])).join(' ') + ' '; });
    P.abbr = head.sets.map(function (s) { return low(s[1]).replace(/[^a-z0-9]/g, ''); });
    P.ja = head.sets.map(function (s) { return s[2] === 'ja' ? 1 : 0; }); P.two = P.ja.indexOf(1) >= 0;        // a game with cards in two languages says the language of each
    var plain = head.fin.map(function (f) { return /^(normal|unlimited)$/i.test(f); });
    for (var i = 0, k = 0; i < n; i++) {
      var c = rows[i].split('\t'); if (c.length < 5) continue;
      P.id[k] = +c[0]; P.name[k] = c[1]; P.hay[k] = ' ' + words(c[1]).join(' ') + ' '; P.set[k] = c[2] === '' ? -1 : +c[2]; P.num[k] = c[3]; P.nn[k] = bare(c[3]); P.pr[k] = c[4]; P.rr[k] = c[5] === undefined || c[5] === '' ? -1 : +c[5];
      var usd = 0, isPlain = false, mask = 0, top = 0;                // the price a card is sorted by: of its plain finish, else the first one that has a price
      if (c[4]) for (var ps = c[4].split(';'), j = 0; j < ps.length; j++) { var x = ps[j].split(':'), v = +x[1] || 0; mask |= 1 << +x[0]; if (v > top) top = v; if (v > 0 && (!usd || (plain[+x[0]] && !isPlain))) { usd = v; isPlain = plain[+x[0]]; } }
      P.usd[k] = usd; P.top[k] = top; P.fm[k] = mask; k++;
    }
    P.n = k;
    return head.n === undefined || head.n === k ? P : null;
  }
  /** one card of a pack as the screen and cards-logic.js know a card: prices = [{ finish, usd, was }], lang = 'ja' or '' */
  function card(P, i) {
    var s = P.sets[P.set[i]] || ['', ''];
    return { g: P.game, id: P.id[i], name: P.name[i], set: s[0], abbr: s[1], lang: s[2] === 'ja' ? 'ja' : P.two ? 'en' : '', rar: P.rr[i] >= 0 ? P.rar[P.rr[i]] || '' : '', num: P.num[i], prices: P.pr[i] ? P.pr[i].split(';').map(function (x) { var p = x.split(':'); return { finish: P.fin[+p[0]] || '', usd: p[1] === '' ? null : +p[1], was: p[2] === '' ? null : +p[2], low: +p[3] > 0 ? +p[3] : null, odd: +p[1] > 0 && +p[3] > 0 }; }) : [] };
  }
  /** the card with this TCGplayer id, in any of the packs, or null */
  function byId(packs, id) {
    for (var k = 0; k < packs.length; k++) {
      var P = packs[k]; if (!P.at) { P.at = new Map(); for (var i = 0; i < P.n; i++) P.at.set(P.id[i], i); }
      var j = P.at.get(+id); if (j !== undefined) return card(P, j);
    }
    return null;
  }
  /** the links of TCGplayer cards in a text → [{ id, finish, cond, lang, url }]: the number after /product/, and what the link says of the printing and the condition */
  function links(text) {
    var out = [], re = /(?:https?:\/\/)?(?:[\w-]+\.)?tcgplayer\.com\/product\/(\d{1,9})([^\s<>"']*)/gi, m;
    while ((m = re.exec(String(text || '')))) {
      var q = {}; (m[2].split('?')[1] || '').split('&').forEach(function (kv) { var p = kv.split('='); try { q[p[0].toLowerCase()] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); } catch (e) { /* a broken % in a link: that part is not read */ } });
      out.push({ id: +m[1], finish: q.printing || '', cond: q.condition || '', lang: q.language || '', url: 'https://www.tcgplayer.com/product/' + m[1], words: (m[2].split('?')[0].split('/')[1] || '').replace(/-/g, ' ').trim() });
    }
    return out;
  }

  // ---------- what was typed ----------
  /** 'ltr 420 x4 lp f' → { words: ['ltr', '420'], qty: 4, cond: 'LP', fin: 'foil', lang: '', only: '' }. The quantity, the condition, the finish and the language
   *  (jp) are read only at the end, and only while something else is left: a card that is called Foil is still found. only = 'qty' when nothing but a quantity
   *  was typed (it is for the last line). */
  function ask(q) {
    var t = low(english(String(q || ''))).replace(/[()\[\]{},:;"!?]+/g, ' ').split(/\s+/).filter(function (x) { return x && /[a-z0-9]/.test(x); }), o = { words: [], qty: 0, cond: '', fin: '', lang: '', only: '' }, m;
    if (t.length === 1 && (m = /^(?:x(\d{1,3})|(\d{1,3})x)$/.exec(t[0])) && +(m[1] || m[2]) >= 1) { o.qty = +(m[1] || m[2]); o.only = 'qty'; return o; }
    if (t.length > 1 && (m = /^(\d{1,3})x$/.exec(t[0])) && +m[1] >= 1) { o.qty = +m[1]; t.shift(); }
    for (;;) {
      var last = t[t.length - 1];
      if (t.length < 2) break;
      if (!o.qty && (m = /^x(\d{1,3})$/.exec(last)) && +m[1] >= 1) o.qty = +m[1];
      else if (!o.cond && CONDS[last]) o.cond = CONDS[last];
      else if (!o.fin && FINS[last]) o.fin = FINS[last];
      else if (!o.lang && LANGS[last]) o.lang = LANGS[last];
      else break;
      t.pop();
    }
    o.words = t;
    return o;
  }
  /** does a finish of the site answer the word that was typed (f, rev, 1st, etched), or is it the very finish that was chosen? */
  function finIs(name, want) {
    var f = low(name);
    if (f === low(want)) return true;
    if (want === 'foil') return /foil/.test(f) && !/reverse/.test(f);
    if (want === 'reverse') return /reverse/.test(f);
    if (want === '1st') return /1st/.test(f);
    return f.indexOf(low(want)) >= 0;
  }
  /** which price of a card a press takes: the finish that was typed or chosen, else the plain one when it has a price, else the first that has one. → its place, or -1 */
  function first(c, want) {
    var p = c.prices, i;
    if (want) for (i = 0; i < p.length; i++) if (finIs(p[i].finish, want)) return i;
    for (i = 0; i < p.length; i++) if (/^(normal|unlimited)$/i.test(p[i].finish) && p[i].usd > 0) return i;
    for (i = 0; i < p.length; i++) if (p[i].usd > 0) return i;
    for (i = 0; i < p.length; i++) if (/^(normal|unlimited)$/i.test(p[i].finish)) return i;
    return p.length ? 0 : -1;
  }

  // ---------- a word with a typing mistake: the words of the names that are one letter away (two in a long word) ----------
  function vocab(P) {
    if (P.voc) return P.voc;
    var v = new Map();
    for (var i = 0; i < P.n; i++) for (var w = P.hay[i].split(' '), k = 0; k < w.length; k++) if (w[k].length > 3 && !/\d/.test(w[k])) v.set(w[k], (v.get(w[k]) || 0) + 1);
    return (P.voc = v);
  }
  /** how many letters apart, up to max (a pair of letters that changed places is one); more → max + 1 */
  function apart(a, b, max) {
    var n = a.length, m = b.length; if (Math.abs(n - m) > max) return max + 1;
    var prev2 = null, prev = [], cur, i, j;
    for (j = 0; j <= m; j++) prev[j] = j;
    for (i = 1; i <= n; i++) {
      cur = [i]; var best = i;
      for (j = 1; j <= m; j++) {
        var cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1, v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
        if (prev2 && i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1)) v = Math.min(v, prev2[j - 2] + 1);
        cur[j] = v; if (v < best) best = v;
      }
      if (best > max) return max + 1;
      prev2 = prev; prev = cur;
    }
    return prev[m];
  }
  /** the words of the names of a pack that a typed word may have meant → [[word, how many cards]], the nearest and the most common first */
  function near(P, w) {
    if (w.length < 4 || /\d/.test(w)) return [];
    if (P.near[w]) return P.near[w];
    var max = w.length >= 8 ? 2 : 1, out = [], c0 = w.charCodeAt(0);
    vocab(P).forEach(function (n, v) { if (v.charCodeAt(0) !== c0 || v === w || v.indexOf(w) === 0) return; var d = apart(w, v, max); if (d <= max) out.push([v, n, d]); });
    out.sort(function (a, b) { return a[2] - b[2] || b[1] - a[1]; });
    return (P.near[w] = out.slice(0, 8));
  }

  // ---------- the search: every word stands in the name, in the set or in the number, in any order; the beginning of a word is enough ----------
  /** packs = the games to look in, q = what was typed → M = { ask, n, p: pack of each card found, i: its place, key: how well it fits, maybe: [[word, cards]] }.
   *  The order of a fit: the words as typed before a word with a typing mistake; then the English printing before the Japanese (the other way when jp was typed);
   *  then a card with a price before one without; then the short name, then the new set. fz marks a card that came by a typing mistake: in every order it stands
   *  after the cards that have the words as typed. */
  function match(packs, q) {
    var a = ask(q), M = { ask: a, n: 0, p: [], i: [], key: [], fz: [], maybe: [], packs: packs }, may = {};
    if (!a.words.length || a.words.join('').length < 2) return M;
    packs.forEach(function (P, pi) {
      var T = a.words.map(function (w) {
        var parts = w.split(/[^a-z0-9]+/).filter(Boolean), alts = [];
        parts.forEach(function (x) { near(P, x).forEach(function (v) { alts.push(v[0]); may[v[0]] = (may[v[0]] || 0) + v[1]; }); });
        return { num: /\d/.test(w) ? bare(w) : '', flat: bare(w).replace(/[^a-z0-9]/g, ''), parts: parts.map(function (x) { return ' ' + x; }), one: parts.length === 1, ex: w === 'ex',
          inSet: parts.map(function (x) { return P.setHay.map(function (h) { return h.indexOf(' ' + x) >= 0; }); }), abbr: P.abbr.map(function (b) { return !!b && b === parts.join(''); }),
          alt: alts.length ? new RegExp(' (?:' + alts.join('|') + ') ') : null };
      });
      var nT = T.length, hay = P.hay, nn = P.nn, set = P.set, ja = a.lang === 'ja', odd = !a.words.some(function (w) { return ODDW.test(w); });
      for (var i = 0; i < P.n; i++) {
        var score = 0, ok = true, h = hay[i], s = set[i], fz = 0, hitNum = false;
        for (var k = 0; k < nT && ok; k++) {
          var t = T[k], hit = false;
          if (t.num) { var x = nn[i]; if (x === t.num || (x.length > t.num.length && x.indexOf(t.num) === 0 && (x.charCodeAt(t.num.length) === 47 || t.num.charCodeAt(t.num.length - 1) === 47))) { hit = hitNum = true; score += 8; } else if (t.flat.length > 3 && x.replace(/[^a-z0-9]/g, '') === t.flat) { hit = hitNum = true; score += 8; } else if (t.num.length > 1 && x.indexOf(t.num) === 0) { hit = true; score += 3; } }
          if (!hit) {
            hit = true;
            for (var p = 0; p < t.parts.length; p++) { var w = h.indexOf(t.parts[p]); if (w >= 0) score += (k ? 2 : 4) + (h.charCodeAt(w + t.parts[p].length) === 32 ? 1 : 0) + (!k && !p && !w ? 1 : 0); else if (s >= 0 && t.inSet[p][s]) score += 1; else { hit = false; break; } }
            if (hit && s >= 0 && t.abbr[s]) score += k && t.ex ? 0 : 4;                              // 'charizard ex' is a kind of card, not the set EX
            if (!hit && t.one && t.alt && t.alt.test(h)) { hit = true; score -= 6; fz = 1; }                // a typing mistake: after every card that has the word as typed
          }
          ok = hit;
        }
        if (!ok) continue;
        if (odd && !hitNum && ODD.test(h)) score -= 1;                                                // one step is enough: after the card of the same name, before other names; a number that was typed says it is this one
        var far = s >= 0 && P.ja[s] ? 1 : 0;
        M.p.push(pi); M.i.push(i); M.fz.push(fz);
        M.key.push(((score + 20) * 4 + (far === (ja ? 1 : 0) ? 2 : 0) + (P.usd[i] > 0 ? 1 : 0)) * 1e7 - Math.min(h.length, 999) * 1e4 + Math.min(s < 0 ? 0 : s, 9999));
      }
    });
    M.n = M.i.length;
    M.maybe = Object.keys(may).map(function (w) { return [w, may[w]]; }).sort(function (x, y) { return y[1] - x[1]; }).slice(0, 3);
    return M;
  }
  /** the price a card is sorted and shown by, under a chosen finish */
  function priceOf(P, i, fin) {
    if (!fin) return P.usd[i];
    var k = P.fin.indexOf(fin); if (k < 0 || !(P.fm[i] & (1 << k))) return 0;
    for (var ps = P.pr[i].split(';'), j = 0; j < ps.length; j++) { var x = ps[j].split(':'); if (+x[0] === k) return +x[1] || 0; }
    return 0;
  }
  /** what was found, narrowed and ordered. f = { set: 'game:set index', lang: 'en' | 'ja', fin: a finish name, price: true, rar: a rarity, lo, hi: dollars, bulk: dollars },
   *  sort = 'rel' | 'up' | 'down' | 'set'. bulk hides a card whose dearest printing has a market price under that sum; a card with no price is not known to be cheap and stays.
   *  → { ask, cards: the first max, all: how many after the narrowing, total, bulk: how many only the bulk switch hides, facets }. The counts of a facet are of the cards that
   *  pass every other choice, so another set can be chosen while one is chosen. */
  function view(M, f, sort, max) {
    f = f || {};
    var packs = M.packs, keep = [], n, facets = { set: {}, lang: { en: 0, ja: 0 }, fin: {}, rar: {}, price: 0 }, out = { ask: M.ask, cards: [], all: 0, total: M.n, bulk: 0, facets: null, maybe: M.maybe };
    for (n = 0; n < M.n; n++) {
      var P = packs[M.p[n]], i = M.i[n], s = P.set[i], ja = s >= 0 && P.ja[s] ? 1 : 0, usd = priceOf(P, i, f.fin), sk = P.game + ':' + s, rar = P.rr[i] >= 0 ? P.rar[P.rr[i]] : '', no = '', many = 0;
      if (f.set && f.set !== sk) { no = 'set'; many++; }
      if (f.lang && (f.lang === 'ja') !== !!ja) { no = 'lang'; many++; }
      if (f.fin && !(P.fm[i] & (1 << P.fin.indexOf(f.fin)))) { no = 'fin'; many++; }
      if (f.rar && rar !== f.rar) { no = 'rar'; many++; }
      if (f.price && !(usd > 0)) { no = 'price'; many++; }
      if ((f.lo > 0 && !(usd >= f.lo)) || (f.hi > 0 && !(usd > 0 && usd <= f.hi))) { no = 'range'; many++; }
      if (f.bulk > 0 && P.top[i] > 0 && P.top[i] < f.bulk) { no = 'bulk'; many++; }
      if (many > 1) continue;
      if (no === 'bulk') out.bulk++;
      if (!no) keep.push(n);
      if (!no || no === 'set') facets.set[sk] = (facets.set[sk] || 0) + 1;
      if (!no || no === 'lang') facets.lang[ja ? 'ja' : 'en']++;
      if ((!no || no === 'price') && usd > 0) facets.price++;
      if (!no || no === 'fin') for (var m = P.fm[i], b = 0; m; m >>>= 1, b++) if (m & 1) facets.fin[P.fin[b]] = (facets.fin[P.fin[b]] || 0) + 1;
      if ((!no || no === 'rar') && rar) facets.rar[rar] = (facets.rar[rar] || 0) + 1;
    }
    out.all = keep.length;
    var price = function (x) { return priceOf(packs[M.p[x]], M.i[x], f.fin); }, numOf = function (x) { return parseInt(packs[M.p[x]].nn[M.i[x]].replace(/^\D+/, ''), 10) || 0; };
    if (sort === 'up') keep.sort(function (x, y) { var a = price(x), b = price(y); return M.fz[x] - M.fz[y] || (a > 0 ? a : Infinity) - (b > 0 ? b : Infinity) || M.key[y] - M.key[x]; });
    else if (sort === 'down') keep.sort(function (x, y) { return M.fz[x] - M.fz[y] || price(y) - price(x) || M.key[y] - M.key[x]; });
    else if (sort === 'set') keep.sort(function (x, y) { return M.fz[x] - M.fz[y] || M.p[x] - M.p[y] || packs[M.p[y]].set[M.i[y]] - packs[M.p[x]].set[M.i[x]] || numOf(x) - numOf(y) || M.key[y] - M.key[x]; });
    else keep.sort(function (x, y) { return M.key[y] - M.key[x]; });
    out.cards = keep.slice(0, max || 24).map(function (x) { return card(packs[M.p[x]], M.i[x]); });
    var list = function (o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }).sort(function (x, y) { return y[1] - x[1]; }); };
    out.facets = { set: Object.keys(facets.set).map(function (k) { return setOf(packs, k, facets.set[k]); }).sort(function (x, y) { return x.day < y.day ? 1 : x.day > y.day ? -1 : x.name < y.name ? -1 : 1; }), lang: facets.lang, fin: list(facets.fin), rar: list(facets.rar), price: facets.price };
    return out;
  }
  /** 'game:set index' → { k, n, name: whole, abbr, day, ja } */
  function setOf(packs, k, n) {
    var g = k.split(':')[0], P = packs.filter(function (p) { return p.game === g; })[0], s = P && P.sets[+k.split(':')[1]] || ['', ''];
    return { k: k, n: n || 0, name: s[0] || s[1] || 'בלי סט', abbr: s[1] || '', day: s[3] || '', ja: s[2] === 'ja' };
  }
  /** a search that found nothing is tried once more without each word in turn: one word that fits no card does not hide the card */
  function find(packs, q) {
    var M = match(packs, q), w = M.ask.words;
    if (M.n || w.length < 2) return M;
    var tail = (M.ask.qty ? ' x' + M.ask.qty : '') + (M.ask.cond ? ' ' + M.ask.cond : '') + (M.ask.fin ? ' ' + M.ask.fin : '') + (M.ask.lang ? ' ' + M.ask.lang : ''), best = null, out = -1;
    for (var i = 0; i < w.length; i++) {
      var x = match(packs, w.filter(function (_, j) { return j !== i; }).join(' ') + tail);
      if (x.n && (!best || w[i].length < w[out].length)) { best = x; out = i; }                     // the shortest word is left out: the most of what was typed is kept
    }
    if (best) { best.near = true; best.ask = M.ask; return best; }
    return M;
  }
  /** the other printings of a card that have a market price: the same name without its number and its brackets, in the same game. The very same name first,
   *  English before Japanese, the new set first */
  function same(packs, c, max) {
    var base = function (s) { return words(String(s).replace(/\s+-\s+\S+$/, '').replace(/\([^)]*\)/g, ' ')).join(' '); }, want = base(c.name), out = [];
    packs.forEach(function (P) {
      if (P.game !== c.g || !want) return;
      var w0 = ' ' + want.split(' ')[0], odd = ODD.test(' ' + words(c.name).join(' ') + ' ');
      for (var i = 0; i < P.n; i++) if (P.usd[i] > 0 && P.id[i] !== c.id && P.hay[i].indexOf(w0) >= 0 && (odd || !ODD.test(P.hay[i])) && base(P.name[i]) === want) out.push([(P.name[i] === c.name ? 0 : 2) + (P.ja[P.set[i]] ? 1 : 0), -P.set[i], P, i]);
    });
    return out.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).slice(0, max || 11).map(function (x) { return card(x[2], x[3]); });
  }

  // ---------- a line of a seller's list → the cards it can be, by the same rule as the server's card.find ----------
  /** l = { name, set, num } → { cards: [{ id, name, set, abbr, num, finish, usd, was, g }], all, loose }: every word of the name; then the set and the number.
   *  loose = the name only was found, in another set or number. cards-logic.js only() decides whether it is one card. */
  function line(packs, l, max) {
    var w = words(l.name), yes = [], nearby = [], set = words(l.set), no = words(l.num).map(function (x) { return bare(x); });
    if (w.length) packs.forEach(function (P) {
      for (var i = 0; i < P.n; i++) {
        var h = P.hay[i], ok = true, k;
        for (k = 0; k < w.length && ok; k++) ok = h.indexOf(' ' + w[k] + ' ') >= 0;
        if (!ok) continue;
        var where = (P.setHay[P.set[i]] || ' ') + words(P.num[i]).join(' ') + ' ', num = words(P.num[i]).map(function (x) { return bare(x); });
        var fits = set.every(function (x) { return where.indexOf(' ' + x + ' ') >= 0; }) && (!no.length || no[0] === num[0] || no.join() === num.join());
        (fits ? yes : nearby).push([P, i]);
      }
    });
    var got = yes.length ? yes : nearby, whole = w.join(' '), out = [];
    got.map(function (x) { return { x: x, w: x[0].hay[x[1]].trim() }; })
      .sort(function (a, b) { return (b.w === whole) - (a.w === whole) || a.w.length - b.w.length || b.x[0].set[b.x[1]] - a.x[0].set[a.x[1]] || a.x[0].id[a.x[1]] - b.x[0].id[b.x[1]]; })
      .forEach(function (o) { var c = card(o.x[0], o.x[1]); (c.prices.length ? c.prices : [{ finish: '', usd: null, was: null }]).forEach(function (p) { out.push({ g: c.g, id: c.id, name: c.name, set: c.set, abbr: c.abbr, lang: c.lang, num: c.num, finish: p.finish, usd: p.usd, was: p.was, odd: p.odd, low: p.low }); }); });
    return { cards: out.slice(0, max || 40), all: out.length, loose: !yes.length && !!nearby.length };
  }

  var api = { write: write, cells: cells, read: read, card: card, byId: byId, links: links, ask: ask, first: first, finIs: finIs, match: match, view: view, find: find, setOf: setOf, same: same, line: line, near: near, apart: apart, words: words, bare: bare, english: english };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FreakFind = api;
})(typeof window !== 'undefined' ? window : this);
