const C='masroofat-v78',F=['./','./index.html','./app.js','./sync.js','./manifest.webmanifest','./mr-192.png','./bg.jpg','./gold-night.jpg','./gold-day.jpg','./icon-mic.png','./mr-512.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(a=>Promise.all(a.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
e.respondWith(fetch(e.request,{cache:'no-cache'}).then(v=>{if(v.ok){const q=v.clone();caches.open(C).then(c=>c.put(e.request,q))}return v}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.matchAll({type:'window'}).then(a=>a[0]?a[0].focus():clients.openWindow('./')))});
