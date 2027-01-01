// Cała aplikacja leży w pamięci telefonu, więc działa bez zasięgu. Po każdej zmianie plików podnieś WERSJA tu i w app.js.
// Nowa wersja przejmuje aplikację od razu po pobraniu.
const WERSJA = 'ogledziny-10';
const PLIKI = ['./', 'index.html', 'styl.css', 'app.js', 'rdzen.js', 'baza.js', 'sylwetka.js', 'manifest.webmanifest', 'ikona.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(WERSJA).then(c => c.addAll(PLIKI.map(p => new Request(p, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('ogledziny-') && k !== WERSJA) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(WERSJA).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
