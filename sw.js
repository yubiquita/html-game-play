// html-game のオフライン用。tools/list-page.mjs が作る（手で直さない）
'use strict';
const CACHE = 'html-game';
const VERSION = "9179330dac4f";
const WAIT_MS = 4000;
const URLS = ["./","hoppe-piece/","hoppe-piece/card.png?v=6f2d1a6c","hoppe-connect/","hoppe-connect/card.png?v=5c0b9f71","hoppe-word/","hoppe-word/card.png?v=c73a1b13","hoppe-walk/","hoppe-walk/card.png?v=c389428e","hoppe-clock/","hoppe-clock/card.png?v=1707c380","hoppe-bridge/","hoppe-bridge/card.png?v=cfc6aa56","hoppe-dive/","hoppe-dive/card.png?v=d10f4974","fever-tank/","fever-tank/card.png?v=72bc4fab"];
const KEYS = new Set(URLS.map((u) => new URL(u, self.location).href));

// 中身が正しく取れたものだけしまう（転送や失敗はしまわない）
function good(r) { return r && r.ok && r.type === 'basic' && !r.redirected; }

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(URLS.map((u) =>
    fetch(u, { cache: 'reload' }).then((r) => good(r) ? c.put(new URL(u, self.location).href, r) : null).catch(() => null))))
    .then(() => self.skipWaiting()));
});

// 一覧にない物（消えたゲームなど）は捨てる
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.keys().then((reqs) =>
    Promise.all(reqs.filter((q) => !KEYS.has(q.url)).map((q) => c.delete(q)))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') url.search = '';
  url.hash = '';
  const key = url.href;
  if (!KEYS.has(key)) return;
  e.respondWith(caches.open(CACHE).then((c) => new Promise((resolve, reject) => {
    let done = false;
    const fallback = (err) => c.match(key).then((hit) => {
      if (hit) { if (!done) { done = true; resolve(hit); } return true; }
      return false;
    });
    // ネットが先。遅いときはしまった版を先に出し、ネットの分はあとでしまうだけ
    const net = fetch(req).then((r) => {
      if (good(r)) e.waitUntil(c.put(key, r.clone()));
      if (!done) { done = true; resolve(r); }
    }, (err) => fallback(err).then((ok) => { if (!ok && !done) { done = true; reject(err); } }));
    e.waitUntil(net.catch(() => {}));
    setTimeout(() => { if (!done) fallback(); }, WAIT_MS);
  })));
});
