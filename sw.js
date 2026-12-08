const CACHE = 'ptg-games-v8';
const ASSETS = [
  './',
  './index.html',
  './html2canvas.min.js',
  './manifest.json',
  './Clutch_Mot_Logo.png',
];
// Au-delà de ce délai sans réponse du réseau, on affiche la version déjà enregistrée sur l'appareil
const NETWORK_TIMEOUT = 3000;

self.addEventListener('install', e => {
  self.skipWaiting(); // Active immédiatement sans attendre la fermeture des onglets
  e.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(ASSETS))
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.endsWith('/sw.js')) return; // le navigateur gère lui-même les mises à jour du service worker

  // Réseau d'abord (toujours la dernière version), mise en cache au passage
  const network = fetch(e.request).then(res => {
    if (res.ok && res.status !== 206) {
      const clone = res.clone();
      caches.open(CACHE).then(cache => cache.put(e.request, clone));
    }
    return res;
  });
  e.waitUntil(network.catch(() => {}));

  e.respondWith(new Promise(resolve => {
    let done = false;
    const fallback = () => caches.match(e.request, { ignoreSearch: e.request.mode === 'navigate' });
    // Réseau lent : on sert la copie enregistrée si elle existe (le réseau continue de mettre le cache à jour)
    const timer = setTimeout(() => {
      fallback().then(cached => { if (cached && !done) { done = true; resolve(cached); } });
    }, NETWORK_TIMEOUT);
    network.then(res => {
      clearTimeout(timer);
      if (!done) { done = true; resolve(res); }
    }).catch(() => {
      clearTimeout(timer);
      fallback().then(cached => {
        if (done) return;
        done = true;
        resolve(cached || Response.error());
      });
    });
  }));
});
