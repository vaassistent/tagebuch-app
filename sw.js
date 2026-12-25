// Legt die App komplett auf dem Gerät ab, damit sie ohne Internet startet.
const V = 'tagebuch-v2';
const FILES = ['./', 'index.html', 'calc.js', 'sync.js', 'app.js', 'xlsx.full.min.js', 'f400.woff2', 'f700.woff2', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
importScripts('sync.js');
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('tagebuch-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(caches.open(V).then(c => c.match(key, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
// Android meldet sich hier, sobald wieder Internet da ist, auch bei geschlossener App
self.addEventListener('sync', e => { if (e.tag === 'abgleich') e.waitUntil(Sync.sync().then(async r => {
  for (const c of await self.clients.matchAll()) c.postMessage('neu');
  if (r.code === 'offline') throw new Error('offline');
})); });
