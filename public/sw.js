// Service Worker para PWA - Shain
const CACHE_NAME = 'shain-v4';
const PRECACHE_URLS = [
  './',
  './icon-192.png',
  './icon-512.png',
  './manifest.json',
];

// Instalar: cachear recursos esenciales
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  self.skipWaiting();
});

// Activar: limpiar caches antiguos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch: network first, fallback a cache
self.addEventListener('fetch', (event) => {
  // Solo manejar GET requests
  if (event.request.method !== 'GET') return;

  // No cachear requests a APIs
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api') || url.pathname.startsWith('/chat')) {
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Cachear respuestas exitosas de navegación
        if (response.ok && event.request.mode === 'navigate') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      })
      .catch(() => {
        // Si falla la red, intentar desde cache
        return caches.match(event.request).then((cached) => {
          if (cached) return cached;
          // Para navegación, devolver la página cacheada
          if (event.request.mode === 'navigate') {
            return caches.match('./');
          }
          return new Response('', { status: 408 });
        });
      })
  );
});
