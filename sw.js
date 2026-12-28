/* generated; do not edit */
const RELEASE = {"gameId":"solitaire","appVersion":"0.5.10","coreVersion":"0.2.0","schemaVersion":1,"workerGeneratorHash":"39c4452735a2ee7f43c42ffbf3ebbb61ccbbaebef6c443604376256ba82b16ef","hashes":{"assets/icon-192.png":"a4fec97390fa6627469b15271f09293e490411f2623049eea282b237ca006afc","assets/icon-512.png":"6fd7f4ab9eacb0b708a4dfcfe9f9350a3a8427ef6c62c4b4f1ebcf56127b50f8","common/release.js":"34937c10b71b7dfbf57b02345f494cd970cf5e46b0b0da239fa56deac85d9c8b","common/save.js":"c04aa34ecf30535b86f6a70595ee75935e046755f9c491bf37fb9ab7ed75150b","common/update.js":"4ddb9d69bba6d433362bf4b9a3ae984b2060e9a741ed2500c3e7674e9b9b1fe1","game.js":"5fe9193754ebc9eb9d5c79f28af56db5df18524eac11f88e62509dc3400e8a70","icon-192.png":"a4fec97390fa6627469b15271f09293e490411f2623049eea282b237ca006afc","icon-512.png":"6fd7f4ab9eacb0b708a4dfcfe9f9350a3a8427ef6c62c4b4f1ebcf56127b50f8","icon.png":"b28c292a8a94d1e7161b1f23202c079a23ab4c0a4cc04fe4c42087372c30351c","index.html":"d2f6a6ad086ddbcd99b36250734afda9f132a9ee67aa223cb38789acf0359b89","manifest.webmanifest":"e4302647d3306d1e8cc5afd6730ab67703e6012700643a5c3ab21ae6fdaefa99","rules.js":"099a001091804c07daa7e5c31a5922410080a2ea59d7e6c646f51f0790f65551","solver.js":"235c125c6a80c843a14db96efa11833545ba3d4972202a4ee8ae863c43328b5a","storage.js":"0b60e005b9a8931a7e043d7432bfdac8d89d465323364dfbbbc34fe55ba8ecdf","manual.js":"94f6a3924078f749b5e75b113b47db30b1d0aec7d18dde9ef0dd271f199e14dc"},"buildHash":"1ede03dda01541a0f3e91a9128ff69aee69bb6e0c400870bb49f051c99eb89d0"};
const SCOPE = new URL(self.registration.scope);
const PREFIX = 'diveii:' + encodeURIComponent(SCOPE.href) + ':' + RELEASE.gameId + ':';
const CACHE = PREFIX + RELEASE.appVersion + ':' + RELEASE.buildHash;
const ASSETS = new Map(Object.entries(RELEASE.hashes).map(([p,h])=>[new URL(p,SCOPE).href,h]));
async function digest(response) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await response.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
}
const BUILD="0.5.10", GAME="solitaire";
const HASHES=RELEASE.hashes;
const ROOT=self.registration.scope
const absolute=p=>new URL(p,ROOT).href
const files=new Map(Object.entries(HASHES).map(([f,h])=>[absolute(f),h]))
async function good(r,hash){
 if(!r||!r.ok||r.redirected||r.status!==200)return false
 const bytes=await crypto.subtle.digest('SHA-256',await r.clone().arrayBuffer())
 return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('')===hash
}
async function download(url,hash){
 for(let i=0;i<3;i++){
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),20000)
 try{
 const r=await fetch(url,{cache:'no-store',redirect:'error',signal:ctl.signal})
 if(await good(r,hash))return r
 }catch{}finally{clearTimeout(timer)}
 if(i!==2)await new Promise(r=>setTimeout(r,400*(i+1)))
 }
 throw Error('取得・検証に失敗しました。通信を確認して再試行してください。')
}
async function refresh(progress){
 const todo=[...files],entries=[]
 async function collect(){
 while(todo.length){
 const [url,hash]=todo.shift()
 entries.push([url,await download(url,hash)])
 progress('検証済み '+entries.length+' / '+files.size)
 }}
 await Promise.all([collect(),collect(),collect()])
 const c=await caches.open(CACHE)
 for(const [url,res] of entries)await c.put(url,res)
}
self.addEventListener('install',e=>e.waitUntil(refresh(progress=>{
 clients.matchAll({includeUncontrolled:true,type:'window'}).then(list=>list.filter(c=>c.url.startsWith(ROOT)).forEach(c=>c.postMessage({diveBuild:BUILD,progress})))
})))
let fetching
self.addEventListener('message',e=>{
 const port=e.ports[0],action=e.data?.action
 if(!port||!action||!e.source?.url?.startsWith(ROOT))return
 e.waitUntil((async()=>{
 try{
 if(e.data.version!==BUILD)throw Error('更新を準備できません。少し待って再試行してください。')
 if(action==='refresh'){
 if(!fetching)fetching=refresh(progress=>port.postMessage({progress})).finally(()=>fetching=null)
 await fetching
 }else if(action==='apply'||action==='ready'){
 const c=await caches.open(CACHE)
 for(const url of files.keys())if(!await c.match(url))throw Error('準備が完了していません。再試行してください。')
 if(action==='apply'){
 const list=await clients.matchAll({type:'window',includeUncontrolled:true})
 if(list.some(w=>w.id!==e.source.id&&w.url.startsWith(ROOT)))throw Error('同じゲームの別画面を閉じて再試行してください。')
 await self.skipWaiting()
 }
 }else return
 port.postMessage({ok:true})
 }catch(err){port.postMessage({error:err.message||'更新失敗'})}
 })())
})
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
