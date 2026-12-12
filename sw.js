/* Zürafayı Yakala — internetsiz oynama için önbellek.
   Sayfa her zaman önce internetten alınır (güncellemeler hemen gelir); internet yoksa kayıtlı kopya açılır.
   Supabase (skor/giriş) ve yonetim.html hiç önbelleğe alınmaz. Developed by Tolgahan Kas */
const SURUM = 'zy-v1';
const ONCE = ['./', './index.html', './ud.mp3', './br.mp3', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SURUM).then(c => Promise.all(ONCE.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SURUM && k !== 'zy-kimlik').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const sakla = (req, res) => { if (res && (res.ok || res.type === 'opaque')) { const k = res.clone(); caches.open(SURUM).then(c => c.put(req, k)).catch(() => {}) } return res };

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  // yazı tipleri: önce kayıtlı kopya, arkada tazele
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.match(req).then(m => { const ag = fetch(req).then(r => sakla(req, r)).catch(() => m); return m || ag }));
    return;
  }
  if (u.origin !== location.origin) return;            // Supabase vb. dokunma
  if (/yonetim/.test(u.pathname)) return;             // yönetim paneli her zaman canlı
  if (req.headers.has('range')) return;
  const sayfa = req.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('.html');
  if (sayfa) {
    // önce internet (5 sn), olmazsa kayıtlı oyun
    e.respondWith(new Promise(ok => {
      let bitti = false;
      const yedek = () => caches.match(req, { ignoreSearch: true }).then(m => m || caches.match('./index.html')).then(m => { if (!bitti && m) { bitti = true; ok(m) } return m });
      const z = setTimeout(yedek, 5000);
      fetch(req).then(r => { clearTimeout(z); if (r.ok) sakla(new Request(u.origin + u.pathname), r.clone()); if (!bitti) { bitti = true; ok(r) } })
        .catch(() => { clearTimeout(z); yedek().then(m => { if (!bitti) { bitti = true; ok(m || Response.error()) } }) });
    }));
    return;
  }
  // ses, ikon vb.: kayıtlıysa oradan, değilse internetten alıp kaydet
  e.respondWith(caches.match(req).then(m => m || fetch(req).then(r => sakla(req, r))));
});
