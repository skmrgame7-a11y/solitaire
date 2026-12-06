const VERSION = '0.5.6';
const CACHE = 'solitaire-offline-v056';
const ROOT = new URL('./', self.location.href);
const INDEX = new URL('index.html', ROOT).href;
const ASSETS = ['index.html','icon.png','icon-192.png','icon-512.png','manifest.webmanifest'].map(p=>new URL(p,ROOT).href);
self.addEventListener('install', event => {
  event.waitUntil((async()=>{
    const cache = await caches.open(CACHE);
    const responses = await Promise.all(ASSETS.map(url=>fetch(url,{cache:'reload'})));
    if(responses.some(r=>!r.ok)) throw new Error('Incomplete release');
    if(!(await responses[0].clone().text()).includes('id="app-version" style="margin-top:10px">Ver.'+VERSION+'</small>')) throw new Error('Version mismatch');
    await Promise.all(ASSETS.map((url,i)=>cache.put(url,responses[i])));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()) if(key.startsWith('solitaire-offline-')&&key!==CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event=>{
  const req=event.request, url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==ROOT.origin) return;
  if(req.mode==='navigate'&&(url.pathname===ROOT.pathname||url.pathname===new URL(INDEX).pathname)) {
    event.respondWith((async()=> (await (await caches.open(CACHE)).match(INDEX)) || fetch(req))());
  } else if(ASSETS.includes(url.href)) {
    event.respondWith((async()=> (await (await caches.open(CACHE)).match(url.href)) || fetch(req))());
  }
});
