/* generated; do not edit */
const RELEASE = {"gameId":"solitaire","appVersion":"0.5.8","coreVersion":"0.2.0","schemaVersion":1,"workerGeneratorHash":"6879dd8c0aa3b0271b040a8cfbd84f686a71da999fec7ea65d7b319f84688e8a","hashes":{"assets/icon-192.png":"a4fec97390fa6627469b15271f09293e490411f2623049eea282b237ca006afc","assets/icon-512.png":"6fd7f4ab9eacb0b708a4dfcfe9f9350a3a8427ef6c62c4b4f1ebcf56127b50f8","common/release.js":"75de5283ef9ea7b436e8df756cbf6125102d51c6b5673f38328ff1de13807d16","common/save.js":"c04aa34ecf30535b86f6a70595ee75935e046755f9c491bf37fb9ab7ed75150b","common/update.js":"4ddb9d69bba6d433362bf4b9a3ae984b2060e9a741ed2500c3e7674e9b9b1fe1","game.js":"3ff5eb63cf7a33489e4c7ecf920b46d385976d06d91eb7a8e710c581bd891c15","icon-192.png":"a4fec97390fa6627469b15271f09293e490411f2623049eea282b237ca006afc","icon-512.png":"6fd7f4ab9eacb0b708a4dfcfe9f9350a3a8427ef6c62c4b4f1ebcf56127b50f8","icon.png":"b28c292a8a94d1e7161b1f23202c079a23ab4c0a4cc04fe4c42087372c30351c","index.html":"8b5daf2dd59586c3d57e8cefe8e9650b4fab9600003d58908b45c42ee64470b7","manifest.webmanifest":"e4302647d3306d1e8cc5afd6730ab67703e6012700643a5c3ab21ae6fdaefa99","rules.js":"099a001091804c07daa7e5c31a5922410080a2ea59d7e6c646f51f0790f65551","solver.js":"235c125c6a80c843a14db96efa11833545ba3d4972202a4ee8ae863c43328b5a","storage.js":"0b60e005b9a8931a7e043d7432bfdac8d89d465323364dfbbbc34fe55ba8ecdf"},"buildHash":"cac0e3a64567fa15367b3ab21994f5621cd2ea12e441ce98bd620d770c937b08"};
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'diveii:' + encodeURIComponent(SCOPE.href) + ':' + RELEASE.gameId + ':';
const CACHE = PREFIX + RELEASE.appVersion + ':' + RELEASE.buildHash;
const ASSETS = new Map(Object.entries(RELEASE.hashes).map(([p,h])=>[new URL(p,SCOPE).href,h]));
async function digest(response) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
}
self.addEventListener('install',event=>event.waitUntil((async()=>{
  // Fetch and verify all assets before publishing this worker's cache.
  const responses=await Promise.all([...ASSETS].map(async ([url,hash])=>{
    const response=await fetch(new Request(url,{cache:'reload',credentials:'same-origin'}));
    if(!response.ok || response.redirected || await digest(response.clone())!==hash)throw Error('Asset mismatch: '+url);
    return [url,response];
  }));
  const cache=await caches.open(CACHE);
  for(const [url,response] of responses)await cache.put(url,response);
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);
})()));
self.addEventListener('fetch',event=>{
  const req=event.request;if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.origin!==SCOPE.origin||!url.pathname.startsWith(SCOPE.pathname))return;
  // version.json intentionally does not appear in the precache.
  if(url.pathname===new URL('version.json',SCOPE).pathname){event.respondWith(fetch(req,{cache:'no-store'}));return;}
  let key=url.href;
  if(url.search&&ASSETS.has(url.origin+url.pathname))key=url.origin+url.pathname;
  if(req.mode==='navigate'&&(url.pathname===SCOPE.pathname||url.pathname===new URL('index.html',SCOPE).pathname))key=new URL('index.html',SCOPE).href;
  if(!ASSETS.has(key))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    return await cache.match(key)||new Response('Cached release incomplete. Reopen online.',{status:503});
  })());
});
