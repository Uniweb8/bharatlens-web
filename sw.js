const CACHE_NAME = 'bharat-lens-hq-pwa-v3.0';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/01-tokens.css?v=2.0',
  '/css/02-layout-nav.css?v=2.3',
  '/css/03-editorial.css?v=2.0',
  '/css/04-store-commerce.css?v=2.0',
  '/css/05-auth-membership.css?v=2.0',
  '/css/06-policies-modals.css?v=2.0',
  '/data/articles.json',
  '/data/store_catalog.json',
  '/data/payment_config.json',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/icon-maskable-512.png',
  '/assets/apple-touch-icon.png',
  '/assets/favicon-48.png',
  '/favicon.ico'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  // Network-first so latest reports, store products & payment configs always load fresh
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match('/index.html')))
  );
});
