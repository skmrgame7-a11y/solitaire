/* generated; do not edit */
const RELEASE = {"gameId":"solitaire","appVersion":"0.5.9","coreVersion":"0.2.0","schemaVersion":1,"workerGeneratorHash":"4a5f9cf98010648a34f252e9652247f6d2ef109f532bec81a27b0bf2d3215d96","hashes":{"assets/icon-192.png":"a4fec97390fa6627469b15271f09293e490411f2623049eea282b237ca006afc","assets/icon-512.png":"6fd7f4ab9eacb0b708a4dfcfe9f9350a3a8427ef6c62c4b4f1ebcf56127b50f8","common/release.js":"abbf9d743059ed25088a240dc2a18e2a52cbb4c4465c20e2ade99f5306e118d8","common/save.js":"c04aa34ecf30535b86f6a70595ee75935e046755f9c491bf37fb9ab7ed75150b","common/update.js":"4ddb9d69bba6d433362bf4b9a3ae984b2060e9a741ed2500c3e7674e9b9b1fe1","game.js":"5fe9193754ebc9eb9d5c79f28af56db5df18524eac11f88e62509dc3400e8a70","icon-192.png":"a4fec97390fa6627469b15271f09293e490411f2623049eea282b237ca006afc","icon-512.png":"6fd7f4ab9eacb0b708a4dfcfe9f9350a3a8427ef6c62c4b4f1ebcf56127b50f8","icon.png":"b28c292a8a94d1e7161b1f23202c079a23ab4c0a4cc04fe4c42087372c30351c","index.html":"5cf2620bd51b907f368189131b45b2557f78fcc3273df8bc1f3f1f8a85890b8f","manifest.webmanifest":"e4302647d3306d1e8cc5afd6730ab67703e6012700643a5c3ab21ae6fdaefa99","rules.js":"099a001091804c07daa7e5c31a5922410080a2ea59d7e6c646f51f0790f65551","solver.js":"235c125c6a80c843a14db96efa11833545ba3d4972202a4ee8ae863c43328b5a","storage.js":"0b60e005b9a8931a7e043d7432bfdac8d89d465323364dfbbbc34fe55ba8ecdf"},"buildHash":"1eac7efe496e033a9d006fcedd165ce79bc45cf1905f4ca203fd764166b0447c"};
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
// Restore only the currently active build. Never mix network and cached versions.
let pending;
function repair(cache) {
  if(!pending) pending=(async()=>{
    const present=new Set((await cache.keys()).map(r=>r.url));
    const missing=[...ASSETS].filter(([u])=>!present.has(u));
    const outcomes=await Promise.allSettled(missing.map(async ([u,h])=>{
      const r=await fetch(u,{cache:'no-store',credentials:'same-origin',redirect:'error',signal:AbortSignal.timeout(12000)});
      if(!r.ok||await digest(r.clone())!==h)throw Error('Release mismatch');
      await cache.put(u,r);
    }));
    if(outcomes.some(result=>result.status==="rejected"))throw Error("Incomplete cache");
  })().finally(()=>{pending=null});
  return pending;
}
function unavailable(){
  return new Response('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ソリティア</title><body style="background:#132637;color:#fff;padding:8vw;font:18px/1.7 system-ui"><h2>ソリティア</h2>起動に必要なファイルが不足しています。セーブは変更していません。<p>通信できる場所で再試行してください。更新中の場合はすべてのソリティア画面を閉じてから開き直してください。</p><a style="color:#fc6" href="./">再試行</a></body></html>',{status:503,headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}});
}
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
    try {
      const cache=await caches.open(CACHE);
      if(req.mode==='navigate'){
        try {await repair(cache)}
        catch {
          // Missing optional icons must not prevent offline play.
          const present=new Set((await cache.keys()).map(r=>r.url));
          if([...ASSETS.keys()].some(u=>(u.endsWith('.js')||u.endsWith('.html'))&&!present.has(u)))return unavailable();
        }
      }
      const hit=await cache.match(key);
      if(hit)return hit;
      await repair(cache);
      return await cache.match(key)||unavailable();
    } catch {return unavailable()}
  })());
});
