/* FREAK: the year-end count (STK-13, 24/12/2026). The sums, in one place for the phones (count.html) and for the closing document (count-year.html).
 *
 * A row = a piece: this many of a product, in this place, by this person. The total of a product is the sum of its living pieces. A row that names others in
 * `rep` takes their place (a corrected number, or a deletion when it has no quantity). The order in which rows arrive does not matter, and a row that
 * arrived twice counts once.
 *
 * CLASH: two living pieces of one product and place, saved by phones that did not know of each other, may be one shelf counted twice. The machine does not
 * decide: a person says "the same shelf" or "two shelves". A phone knew of a piece when it lists it, or an earlier version of it, in `seen`. Two different
 * corrections of one piece are always a clash.
 *
 * This file is public: no name, no number.
 */
(function (root) {
  'use strict';
  var F = ['id', 'at', 'year', 'by', 'code', 'bc', 'name', 'loc', 'qty', 'cond', 'note', 'rep', 'seen'];
  function words(v) { return Array.isArray(v) ? v.slice() : String(v || '').split(' ').filter(Boolean); }

  /** Rows as the server gives them (arrays) or as this phone holds them (objects) → { code: { code, name, bc, pieces, total, clash } } for one year. */
  function fold(rows, year) {
    var all = {}, dead = {}, out = {}, olds = {};
    rows.forEach(function (r) {
      var o = r;
      if (Array.isArray(r)) { o = {}; F.forEach(function (k, i) { o[k] = r[i]; }); }
      if (o.year !== year || !o.id || all[o.id]) return;
      all[o.id] = Object.assign({}, o, { rep: words(o.rep), seen: words(o.seen), qty: o.qty === '' || o.qty == null ? null : Number(o.qty) });
    });
    Object.keys(all).forEach(function (id) { all[id].rep.forEach(function (x) { dead[x] = true; }); });
    /** every earlier version of a piece */
    function old(id) {
      if (olds[id]) return olds[id];
      var got = olds[id] = {}, line = all[id] ? all[id].rep.slice() : [];
      while (line.length) { var x = line.pop(); if (got[x]) continue; got[x] = true; if (all[x]) line = line.concat(all[x].rep); }
      return got;
    }
    function knew(a, b) { return a.seen.some(function (x) { return x === b.id || old(b.id)[x]; }); }
    function clash(a, b) { return Object.keys(old(a.id)).some(function (x) { return old(b.id)[x]; }) || !(knew(a, b) || knew(b, a)); }
    Object.keys(all).forEach(function (id) {
      var p = all[id];
      if (dead[id] || p.qty === null) return;
      var it = out[p.code] || (out[p.code] = { code: p.code, name: '', bc: '', pieces: [], total: 0, clash: [] });
      it.name = it.name || p.name; it.bc = it.bc || p.bc;
      it.pieces.push(p); it.total += p.qty;
    });
    Object.keys(out).forEach(function (c) {
      var it = out[c], places = {};
      it.pieces.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : a.id < b.id ? -1 : 1; });
      it.at = it.pieces[it.pieces.length - 1].at;
      it.pieces.forEach(function (p) { (places[p.loc] = places[p.loc] || []).push(p); });
      Object.keys(places).forEach(function (l) {
        var a = places[l];
        if (a.some(function (p, i) { return a.some(function (q, j) { return j > i && clash(p, q); }); })) it.clash.push(l);
      });
    });
    return out;
  }

  /** The product should be in the shop: the stock system holds some of it, or the till does and the stock system knows the product. */
  function expected(it) { return Number(it.computed) > 0 || (Number(it.caspitQty) > 0 && !!it.status); }

  /** Only the till holds some of it: never counted, not sold for a year (250 cards on 24/12/2026). Shown apart, so that nobody looks all night for old cards; found on a shelf it is counted like any other. */
  function tillOnly(it) { return Number(it.caspitQty) > 0 && !expected(it); }

  /** The lines of the closing document: one for each product and condition, zero left out. Sorted by department and name. */
  function document_(folded, items) {
    var out = [];
    Object.keys(folded).forEach(function (c) {
      var f = folded[c], it = items.get(c), by = {};
      f.pieces.forEach(function (p) {
        if (!p.qty) return;
        var k = p.cond || 'תקין', x = by[k] || (by[k] = { code: c, name: (it && it.name) || f.name, bc: f.bc || (it && it.barcodes[0]) || '', dept: (it && it.dept) || (it ? '' : 'לא קיים בכספית'), cond: k, qty: 0, locs: [], who: [] });
        x.qty += p.qty;
        if (x.locs.indexOf(p.loc) < 0) x.locs.push(p.loc);
        if (p.by && x.who.indexOf(p.by) < 0) x.who.push(p.by);
      });
      Object.keys(by).forEach(function (k) { out.push(by[k]); });
    });
    return out.sort(function (a, b) { return a.dept.localeCompare(b.dept, 'he') || a.name.localeCompare(b.name, 'he') || (a.cond < b.cond ? -1 : 1); });
  }

  var api = { fold: fold, expected: expected, tillOnly: tillOnly, document: document_, FIELDS: F };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.FreakYear = api;
})(typeof self !== 'undefined' ? self : this);
