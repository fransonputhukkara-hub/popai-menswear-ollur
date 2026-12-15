const cacheName='popai-shell-v1'
const shell=['/offline.html','/style.css','/assets/icon-192.png','/assets/icon-512.png']
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith('popai-shell-')&&name!==cacheName)await caches.delete(name)
  await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url)
  if(req.method!=='GET'||url.origin!==location.origin||url.searchParams.has('preview')||/^\/(?:admin|api)(?:\/|$)/.test(url.pathname))return
  if(req.mode==='navigate')e.respondWith(fetch(req).catch(()=>caches.match('/offline.html')))
  else if(shell.includes(url.pathname))e.respondWith(fetch(req).catch(()=>caches.match(url.pathname)))
})
