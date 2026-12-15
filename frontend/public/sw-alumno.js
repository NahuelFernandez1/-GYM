/*
 * Service worker de la app del alumno (alcance /alumno/). Solo hace que la app abra
 * sin señal: guarda la pagina y los archivos del build. La API nunca pasa por aca
 * (el ultimo plan para ver offline lo guarda la app en localStorage).
 */
const CACHE = 'masgym-alumno-v1';
const PAGINA = '/alumno/rutina'; // la pagina de la app (cualquier ruta de /alumno/ es el mismo index.html)

// Si nunca se guardo la pagina y no hay señal: un mensaje simple en vez del error del navegador.
const SIN_CONEXION = '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>+GYM</title><body style="margin:0;font-family:Inter,system-ui,sans-serif;background:#0f172a;color:#fff;display:flex;' +
  'align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:24px;box-sizing:border-box">' +
  '<div><h1 style="font-size:22px">Sin conexión</h1><p style="color:#cbd5e1">Conectate a internet y volvé a abrir +GYM.</p></div></body></html>';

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
          if (resp.ok) caches.open(CACHE).then((c) => c.put(PAGINA, copia));
          return resp;
        })
        .catch(() => caches.match(PAGINA).then((guardada) =>
          guardada || new Response(SIN_CONEXION, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })))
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
