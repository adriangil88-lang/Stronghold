// Service worker de Stronghold — versión generada por build.py (cambia en CADA compilación)
const V = '__VERSION__';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'docs/pdf.min.js', 'docs/pdf.worker.min.js'];
const BIG = __BIG__;   // PDFs y texturas HQ: se descargan en segundo plano tras la instalación
self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));   // atómico: si falla uno, no se activa a medias
    self.skipWaiting();
  })());
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('stronghold-') && k !== V) await caches.delete(k);
    await self.clients.claim();
    prefetchBig();
  })());
});
async function say(msg) { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(msg); }
let busy = false;
async function prefetchBig() {
  if (busy) return; busy = true; const c = await caches.open(V); let done = 0;
  for (const u of BIG) { try { if (!(await c.match(u))) { const r = await fetch(u, { cache: 'reload' }); if (r.ok) await c.put(u, r); } } catch (e) {} done++; say({ type: 'offline-progress', done, total: BIG.length }); }
  busy = false; say({ type: 'offline-ready', version: V });
}
self.addEventListener('message', e => { if (e.data === 'prefetch') prefetchBig(); if (e.data === 'version') e.source.postMessage({ type: 'version', version: V }); if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return; const u = new URL(r.url);
  const sameOrigin = u.origin === location.origin, font = /fonts\.(googleapis|gstatic)\.com$/.test(u.host);
  if (!sameOrigin && !font) return;
  if (r.mode === 'navigate') {   // la app: red primero (ve las novedades enseguida), caché si no hay conexión
    e.respondWith((async () => { try { const n = await fetch(r, { cache: 'no-cache' }); return n; } catch (x) { return (await caches.match('index.html')) || (await caches.match('./')) || Response.error(); } })());
    return;
  }
  if (r.headers.has('range')) { e.respondWith((async () => { const m = await caches.match(r.url); if (!m) return fetch(r); const b = await m.arrayBuffer(); const t = /bytes=(\d*)-(\d*)/.exec(r.headers.get('range')); const s = +t[1] || 0, en = t[2] ? +t[2] : b.byteLength - 1; return new Response(b.slice(s, en + 1), { status: 206, headers: { 'Content-Type': m.headers.get('Content-Type') || 'application/pdf', 'Content-Range': `bytes ${s}-${en}/${b.byteLength}` } }); })()); return; }
  e.respondWith((async () => {   // recursos: caché primero y actualización en segundo plano
    const c = await caches.open(V); const hit = await c.match(r);
    const net = fetch(r).then(n => { if (n && (n.ok || n.type === 'opaque')) c.put(r, n.clone()); return n; }).catch(() => null);
    return hit || (await net) || Response.error();
  })());
});
