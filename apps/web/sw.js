// Deliberately network-first for app navigation; cache only a generic offline page.
// Never intercept API/auth calls, cache sessions or persist financial content.
const key='atlas-product-offline-v2';
self.addEventListener('install',event=>event.waitUntil(caches.open(key).then(cache=>cache.add('/app/offline.html'))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('atlas-product-offline-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
  const u=new URL(event.request.url);
  if(event.request.method!=='GET'||event.request.mode!=='navigate'||u.origin!==self.location.origin||u.pathname!=='/app/')return;
  event.respondWith(fetch(event.request,{cache:'no-store'}).catch(async()=>await caches.match('/app/offline.html')||new Response('Aplicativo offline. Volte à internet.',{status:503,headers:{'Content-Type':'text/plain;charset=UTF-8'}})));
});
