// Cache de la app para que abra sin cobertura con lo último cargado.
// Las peticiones a Supabase no pasan por aquí: los datos van por la cola de la app.
const VERSION = 'cuadrante-v1';
const BASE = self.registration.scope;

self.addEventListener('install', e => {
  // Precarga la app: el HTML y todos los JS/CSS que referencia (con su hash de build).
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    const res = await fetch('./index.html', { cache: 'no-cache' });
    await c.put('./index.html', res.clone());
    const html = await res.text();
    const rutas = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(m => m[1]);
    const todas = new Set(['./', ...rutas, './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png']);
    await c.addAll([...todas]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || !url.href.startsWith(BASE)) return; // fuentes y Supabase: directo

  // Páginas: red primero, y si no hay, la última copia.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { caches.open(VERSION).then(c => c.put('./index.html', r.clone())); return r; })
      .catch(() => caches.match('./index.html').then(r => r || caches.match('./'))));
    return;
  }
  // Resto (JS, CSS, iconos): caché primero, y la red si no está. Se guarda lo que llega.
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const hit = await c.match(req.url, { ignoreVary: true, ignoreSearch: false });
    if (hit) return hit;
    try {
      const r = await fetch(req);
      if (r.ok && r.type === "basic" || r.type === "cors") c.put(req.url, r.clone()).catch(() => {});
      return r;
    } catch {
      return new Response("", { status: 504, statusText: "Sin conexión" });
    }
  })());
});
