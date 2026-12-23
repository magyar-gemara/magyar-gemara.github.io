/* The app, the text and the fonts live on the device and open at once, with or without internet.
   A new version (another V, set by tools/release.py) is downloaded whole in the background and is used from the next start.
   The Vilna pages are kept as they arrive. */
const V = 'mg-c9ca9ee368', PICS = 'mg-pics-1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/i18n.js', 'js/translit.js', 'js/store.js', 'js/page.js', 'js/sync.js', 'js/vilna.js', 'js/app.js', 'js/speller.js', 'spell/hunspell.js', 'spell/hu.aff.txt', 'spell/hu.dic.txt', 'spell/hu.freq.txt', 'data/server.json', 'data/taanit.json', 'data/rules.json', 'data/taanit.start.json', 'data/taanit.vilna.json', 'fonts/cardo-he.woff2', 'fonts/dv-r.woff2', 'fonts/dv-b.woff2', 'fonts/dv-i.woff2', 'img/gemara-192.png', 'img/gemara-512.png', 'img/gemara-mask.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V && k !== PICS).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('.webp')) {
    e.respondWith(caches.open(PICS).then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }))); return;
  }
  e.respondWith(caches.open(V).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && (await c.match('index.html'))) || fetch(e.request)));
});
