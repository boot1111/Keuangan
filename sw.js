const CACHE_NAME = 'keuangan-bulanan-v1';

// Aset inti lokal yang wajib disimpan saat instalasi
const CORE_ASSETS = [
  './',
  './index_2.html',
  './manifest.json',
  './icon-192.png'
  './icon-512.png'
];

// Instalasi Service Worker: pre-cache aset lokal
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('Gagal cache aset:', url, err);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// Aktivasi: bersihkan cache versi lama
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// Strategi Fetch:
// 1. Navigasi halaman -> Network first, fallback ke cache
// 2. Aset lokal & CDN (Tailwind/Google Fonts) -> Cache first, lalu simpan ke cache saat online
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Abaikan request non-http/https (misal chrome-extension://)
  if (!url.protocol.startsWith('http')) return;

  // Untuk navigasi HTML utama
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./index_2.html')))
    );
    return;
  }

  // Untuk aset statis lokal & eksternal (Tailwind CDN, Google Fonts, gambar)
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;

      return fetch(req)
        .then((res) => {
          // Hanya simpan response yang valid (termasuk opaque response untuk CDN)
          if (res && (res.status === 200 || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => {
          // Jika offline dan tidak ada di cache, biarkan gagal dengan tenang
          return new Response('', { status: 408, statusText: 'Offline' });
        });
    })
  );
});
