// kill-switch: retire the old build-14 cache-first worker.
// skipWaiting + claim so phones pick this up on reload; unregister without
// navigating clients (the page reloads once on controllerchange if needed).
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.map(x=>caches.delete(x)))).then(()=>self.clients.claim()).then(()=>self.registration.unregister()));});
self.addEventListener('fetch',e=>{e.respondWith(fetch(e.request))});
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting();});
