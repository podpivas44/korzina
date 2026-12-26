const C = 'korzina-4';
const FILES = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
// Эти версии показывали старую страницу из памяти, поэтому открытые вкладки один раз перезагружаем
const STUCK = ['korzina-1', 'korzina-2', 'korzina-3'];
const WAIT = 3000;

self.addEventListener('install', e => e.waitUntil(
  caches.open(C).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil((async () => {
  const old = (await caches.keys()).filter(k => k.startsWith('korzina-') && k !== C);
  await Promise.all(old.map(k => caches.delete(k)));
  await self.clients.claim();
  if (old.some(k => STUCK.includes(k)))
    for (const w of await self.clients.matchAll({ type: 'window' })) w.navigate(w.url).catch(() => {});
})()));

// Страница: сначала сеть, чтобы обновления были видны сразу. Нет сети или она медленная: сохранённая копия.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const page = e.request.mode === 'navigate';
  const key = page ? './' : e.request;
  e.respondWith((async () => {
    const c = await caches.open(C);
    const hit = await c.match(key);
    if (hit && !page) return hit;
    const net = fetch(page ? './' : e.request, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put(key, r.clone()); return r; });
    if (!hit) return net;
    e.waitUntil(net.catch(() => {}));
    return Promise.race([
      net.then(r => r.ok ? r : hit, () => hit),
      new Promise(done => setTimeout(done, WAIT, hit)),
    ]);
  })());
});
