/**
 * FREAK POS — service worker.
 *
 * This is the whole reason the front end moved off Apps Script. The shell is
 * cached, so the app opens with the radio off. Reload at the stall with no
 * signal and it still comes up; the catalog is already in localStorage and the
 * sale queue drains when signal returns.
 *
 * STRATEGY — two rules for the till, and the split matters:
 *
 *   index.html  → NETWORK FIRST, 3.5s fuse. It carries the app's code. If
 *                 there's signal, the newest copy wins, always. Cache is the
 *                 offline fallback. (v1 and v2 got this wrong: cache-first
 *                 meant a phone preferred its stale copy of the app over the
 *                 one just deployed, and no amount of reopening fixed it.)
 *                 The fuse exists because zombie wifi — connected, no
 *                 internet — hangs a fetch for 30s+ before the OS gives up,
 *                 which read as "the app won't open" at the stall.
 *
 *   the till's  → CACHE FIRST. The scanner library and icons don't change
 *   other files   except at release, and re-downloading 375KB per open on stall
 *                 reception is a waste.
 *
 * SCOPE — the worker sits at /freak-pos/, so every page under it passes
 * through here: the count, the supplier tasks, the home screen. The two rules
 * above are the till's alone. Any other path goes to the network and gets back
 * only its own saved copy when the network fails or is slow — never the till's
 * page (v10 answered a slow first open of count.html with the till), and never
 * a copy frozen until the next till release.
 *
 * Bump CACHE on every release. The name is the invalidation. Cleanup removes
 * only this worker's own old caches (freak-pos-v<n>): the schedule and every
 * other app on epic-pita.github.io share the same Cache Storage.
 */
const CACHE = 'freak-pos-v32';

const SHELL = [
  './',
  './index.html',
  './report.html',
  './help.css',        // the "?" of the count's report, the tasks for printing and the board: as they were before the new look (APP-87)
  './ui-help.css',     // the "?" of every page of the new look: SCR-26
  './help.js',
  './ui.css',          // one look for every page, and its signs
  './ui.js',
  './report.js',
  './guide.html',
  './quickstart.html',
  './app-pass.js',
  './till-door.js?v=27',
  './html5-qrcode.min.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  // the managers' numbers screen (its guides and pictures are not here: they come from the network like every other page)
  './numbers.html',
  './numbers.css?v=27',       // with the number: a page of this version never gets the older file of the saved copies
  './numbers-logic.js?v=27',
  './numbers-help.js',
  './numbers-page.js?v=27'
];

// The till's own paths: the shell, and the staff guide's pictures
// (guide/01-gate.jpg …). The count's pictures share that folder with a letter
// first (guide/c01-gate.jpg) and are not the till's.
const BASE = new URL('./', self.location).pathname;
const TILL = new Set(SHELL.map(u => new URL(u, self.location).pathname));
const isTill = path => TILL.has(path)
                    || (path.startsWith(BASE) && /^guide\/\d/.test(path.slice(BASE.length)));

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      // cache:'reload' forces past the HTTP cache. GitHub Pages serves assets
      // with a max-age, so a plain add() can install a copy that's already old.
      .then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })))))
      .then(take)
  );
});

/* A new version takes over by itself only when no till is in the middle of something (APP-92). Taking over makes an open till load again, and a
   till of the version before this one asks only about its basket: a price that was being typed for the first item would be lost. So every open
   till is asked first. One that does not answer (the older version) or says it is busy keeps its version until it is closed; the till of this
   version asks again when it is free (index.html). Every other page is not loaded again by a new version. */
const isTillPage = url => { const p = new URL(url).pathname; return p === BASE || p === BASE + 'index.html'; };
function askTill(c) {
  return new Promise(done => {
    const ch = new MessageChannel(), t = setTimeout(() => done(false), 1500);
    ch.port1.onmessage = e => { clearTimeout(t); done(e.data === 'free'); };
    c.postMessage('freak-pos-free?', [ch.port2]);
  });
}
async function take() {
  const tills = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => isTillPage(c.url));
  if ((await Promise.all(tills.map(askTill))).every(Boolean)) await self.skipWaiting();
}
self.addEventListener('message', e => { if (e.data === 'freak-pos-take') e.waitUntil(take()); });

// A release in the middle of a count (APP-87): the saved copies of the count's own pages move to the new cache, so a phone that is
// counting opens the count with no signal exactly as before the release. A copy the new version already holds is never replaced.
const COUNT = /^(count[\w-]*\.(html|js)|barcode\.js|guide\/c\d[\w-]*\.jpg)$/;
async function keepCount(name) {
  const from = await caches.open(name), to = await caches.open(CACHE);
  for (const req of await from.keys()) {
    const path = new URL(req.url).pathname;
    if (!path.startsWith(BASE) || !COUNT.test(path.slice(BASE.length)) || await to.match(req)) continue;
    const res = await from.match(req);
    if (res) await to.put(req, res);
  }
}

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      // Only our own old versions. Deleting every other name wiped the
      // schedule's offline copy on phones that have both apps.
      .then(ks => Promise.all(ks.filter(k => k !== CACHE && /^freak-pos-v\d+$/.test(k)).map(k => keepCount(k).catch(() => 0).then(() => caches.delete(k)))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  const url = new URL(e.request.url);

  // Never touch the API. A stale catalog is survivable; a stale sale response
  // would make the queue think money landed when it didn't.
  if (url.origin !== self.location.origin) return;

  // Another app's page or file: see SCOPE above.
  if (!isTill(url.pathname)) {
    e.respondWith(networkThenOwnCopy(e.request));
    return;
  }

  const isHTML = e.request.mode === 'navigate'
              || url.pathname.endsWith('.html')
              || url.pathname.endsWith('/');

  if (isHTML) {
    e.respondWith((async () => {
      const fetched = fetch(e.request).then(res => {
        // Cache only clean, direct 200s. A captive portal answering 200 for
        // our URL, or a 404 from a broken deploy, must never overwrite the
        // known-good shell — offline would then boot into the portal page.
        if (res.ok && !res.redirected) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      });

      // Race the network against a short fuse. If the fuse wins, serve cache;
      // the fetch keeps running and still refreshes the cache for next open.
      const winner = await Promise.race([
        fetched.catch(() => null),
        new Promise(r => setTimeout(() => r(null), 3500))
      ]);
      // An error of the server itself (500, 503) is not the page: its own saved copy answers. Everything else that came back is a real answer.
      if (winner && winner.status < 500) return winner;

      // An address with something after "?" is the same page: its copy is saved without it.
      const own = await caches.match(e.request) || await caches.match(url.origin + url.pathname);
      if (winner) return own || winner;
      const cached = own || await caches.match('./index.html');
      // Nothing cached (first-ever visit on a slow link): the network, however
      // long it takes, is all there is.
      return cached || fetched;
    })());
    return;
  }

  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    }))
  );
});

/* Another app's path: the network first. Its own saved copy comes back only
   when the network fails or answers with an error or a captive portal's page,
   or after the same 3.5s fuse. With no copy (a first open) it is the network
   however long it takes, or the browser's own offline page — never the till's
   index.html. Clean 200s are still saved, so a page opened once (the count)
   keeps opening offline as it did before. */
async function networkThenOwnCopy(req) {
  const fetched = fetch(req).then(res => {
    if (res.ok && !res.redirected) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  });
  fetched.catch(() => {});   // a failure is answered below; keep the console clean

  const own = await caches.match(req);
  if (!own) return fetched;

  const winner = await Promise.race([
    fetched.catch(() => null),
    new Promise(r => setTimeout(() => r(null), 3500))
  ]);
  return (winner && winner.ok && !winner.redirected) ? winner : own;
}
