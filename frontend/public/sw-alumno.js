/*
 * Service worker de la app del alumno (alcance /alumno/). Solo hace que la app abra
 * sin señal: guarda la pagina y los archivos del build. La API nunca pasa por aca
 * (el ultimo plan para ver offline lo guarda la app en localStorage).
 */
const CACHE = 'masgym-alumno-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c.startsWith('masgym-alumno-') && c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // La pagina: primero la red (para tener siempre la ultima version), si no hay, la guardada.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          const copia = resp.clone();
          caches.open(CACHE).then((c) => c.put('/alumno/', copia));
          return resp;
        })
        .catch(() => caches.match('/alumno/'))
    );
    return;
  }

  // Archivos del build (llevan hash en el nombre, no cambian) e iconos: primero lo guardado.
  if (url.pathname.startsWith('/static/') || /^\/(logo\d*\.png|favicon\.ico|manifest-alumno\.json)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then((guardado) => guardado || fetch(req).then((resp) => {
        if (resp.ok) {
          const copia = resp.clone();
          caches.open(CACHE).then((c) => c.put(req, copia));
        }
        return resp;
      }))
    );
  }
});
