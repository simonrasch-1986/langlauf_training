/* Langlauf-Videoanalyse – Offline-Speicher (nur App-Dateien und KI, niemals Videos) */
const VERSION = 'll-offline-v1';
const APP = ['./', './index.html', './manifest.json', './icon.svg'];
const KI_HOSTS = ['cdn.jsdelivr.net', 'storage.googleapis.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('ll-offline-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol === 'blob:' || url.protocol === 'data:') return;   // lokale Videos nie anfassen

  // KI-Dateien (versioniert, ändern sich nicht): zuerst aus dem Speicher
  if (KI_HOSTS.includes(url.hostname)){
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req, { ignoreVary: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && res.type !== 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  // Eigene App-Dateien: zuerst aus dem Netz (damit Updates sofort ankommen), offline aus dem Speicher
  if (url.origin === self.location.origin){
    e.respondWith(fetch(req).then(res => {
      if (res.ok){ const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(async () => {
      const c = await caches.open(VERSION);
      return (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? c.match('./index.html') : Response.error());
    }));
  }
});
