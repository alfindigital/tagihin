// Service worker: simpan berkas aplikasi supaya bisa dibuka tanpa internet.
// Naikkan VERSI setiap kali berkas aplikasi atau daftar halaman berubah.
const VERSI = 'tagihin-v2';
const BERKAS = [
  '/', '/contoh-invoice-jasa/', '/pesan-tagihan-whatsapp/',
  '/manifest.webmanifest', '/css/style.css', '/js/app.js', '/js/lib.js',
  '/icons/apple-touch-icon.png', '/icons/favicon-32.png', '/icons/icon-192.png', '/icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(VERSI)
      .then((c) => c.addAll(BERKAS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== VERSI).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // Jaringan dulu supaya versi baru cepat sampai; jatuh ke cache saat offline.
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSI).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(async () => {
        // Hanya dari versi ini, supaya halaman dan skripnya selalu sepasang.
        const c = await caches.open(VERSI);
        return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' && (await c.match('/'))) || Response.error();
      })
  );
});
