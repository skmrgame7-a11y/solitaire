setTimeout(()=>{console.error('Browser suite timeout');process.exit(1)},170000).unref();
const engine=process.env.ENGINE||'chromium',driver=require('playwright')[engine],assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http');
const old=process.argv[2],candidate=process.argv[3];
let root=old, disconnected=false;
const server=http.createServer((req,res)=>{
  console.log(root,req.url);
  if(disconnected){req.socket.destroy();return}
  const file=req.url.split('?')[0].slice('/solitaire/'.length)||'index.html';
  if(!/^[a-z0-9./-]+$/i.test(file)||file.includes('..')||!fs.existsSync(root+'/'+file))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':({'html':'text/html','js':'text/javascript','png':'image/png','webmanifest':'application/manifest+json'})[file.split('.').pop()]||'application/json','Cache-Control':'no-store'});
  let body=fs.readFileSync(root+'/'+file);
  // Only for the old installed-state fixture. Chromium stalls at three
  // pending fetches if 0.5.6 defers consuming all bodies until Promise.all.
  if(root===old&&file==='sw.js'&&!process.env.EXACT_OLD){
    body=body.toString().replace("fetch(url,{cache:'reload'})",
      "fetch(url,{cache:'reload'}).then(async r=>{await r.clone().arrayBuffer();return r})");
    console.log('0.5.6 fixture: drain cloned response bodies');
  }
  res.end(body);
});
const board={t:Array.from({length:7},()=>[]),stock:[51],w:[],f:[0,1,2,3].map(i=>Array.from({length:i===3?12:13},(_,j)=>i*13+j))};
const legacy={s:board,initial:board,h:[board],n:3,theme:'sepia',dismissed:false};
const main='diveiigame:solitaire:main';
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port+'/solitaire/';
  const browser=await driver.launch();console.log(engine,browser.version());
  try{
    const errors=[];
    browser.on('disconnected',()=>{});
    const ctx=await browser.newContext({viewport:{width:375,height:812},hasTouch:true});
    ctx.on('serviceworker',worker=>console.log('Worker',worker.url()));
    ctx.on('requestfailed',req=>console.log('Failed',req.url(),req.failure()));
    async function open(c=ctx){
      const p=await c.newPage();
      p.setDefaultTimeout(15000);
      p.on('console',m=>console.log(m.text()));
      p.on('pageerror',e=>{console.error(e);errors.push(e.message)});
      p.on('dialog',d=>d.accept());
      return p;
    }
    let p=await open();
    async function swState(field){
      for(let i=0;i<80;i++){
        const status=await p.evaluate(async()=>{
          const r=await navigator.serviceWorker.getRegistration();
          return {active:r?.active?.state,waiting:r?.waiting?.state,installing:r?.installing?.state,
            control:navigator.serviceWorker.controller?.state,keys:await caches.keys()};
        });
        if(i%10===0)console.log(field,status);
        if(status[field]===(field==='waiting'?'installed':'activated'))return;
        await new Promise(r=>setTimeout(r,250));
      }
      throw Error('SW state timeout '+field);
    }
    const data=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k))?.payload,main);
    const ready=()=>p.waitForSelector('#top .card');
    const stock='#top .pile:first-child .card';
    await p.goto(url+'version.json');
    await p.evaluate(q=>localStorage.setItem('solitaire-v05',JSON.stringify(q)),legacy);
    await p.goto(url);await ready();
    await swState('active');
    if(process.env.EXACT_OLD)return;
    await p.reload();await ready();
    assert.equal(await p.textContent('#app-version'),'Ver.0.5.6');
    root=candidate;
    await p.evaluate(async()=>{(await navigator.serviceWorker.getRegistration()).update()});
    await swState('waiting');
    await p.close();await new Promise(r=>setTimeout(r,500));
    p=await open();await p.goto(url);await ready();
    assert.equal(await p.textContent('#app-version'),'Ver.0.5.7');
    assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('solitaire-v05'))),legacy);
    assert.equal((await data()).h.length,1);
    assert.equal(await p.inputValue('#theme'),'sepia');
    console.log('PASS old SW -> new SW, legacy migration');
    await p.evaluate(sel=>{
      document.querySelector(sel).click();
      document.querySelector(sel).click();
      document.querySelector('#undo').click();
      if(!document.querySelector('main').inert)throw Error('not locked');
    },stock);
    await p.waitForSelector('#winclose');
    await p.locator('canvas').click({position:{x:10,y:10}});
    await p.click('#winclose');
    assert.equal((await data()).h.length,3);
    assert.equal(await p.locator('#top .pile:nth-child(n+4) .card').count(),4);
    await swState('control');await p.close();disconnected=true;server.closeAllConnections();if(engine!=='webkit')await ctx.setOffline(true);
    p=await open();await p.goto(url+'?offline=1');await ready();
    await p.click('#undo');assert.equal((await data()).h.length,2);
    await p.click('#undo');assert.deepEqual(await data(),{...await data(),s:(await data()).initial});
    await p.click('#new');await p.waitForFunction(()=>!document.querySelector('main').inert);
    assert.equal((await data()).h.length,0);
    await p.tap(stock);
    await p.tap('#waste .card:last-child');
    assert.equal(await p.locator('.selected').count(),1);
    await p.tap('#waste .card:last-child');
    assert.equal(await p.locator('.selected').count(),0);
    await p.reload();await ready();
    assert.equal((await data()).h.length,1);
    await p.click('#undo');assert.equal((await data()).h.length,0);
    console.log('PASS race, win, skip, offline restart, Worker deal, draw 3, selection, persistent undo');
    disconnected=false;if(engine!=='webkit')await ctx.setOffline(false);
    await p.evaluate(k=>localStorage.setItem(k,'{bad'),main);
    await p.reload();await ready();
    assert.equal(await p.evaluate(()=>localStorage.getItem('diveiigame:solitaire:before')),'{bad');
    console.log('PASS confirmed recovery with original retained');
    p=await open(await browser.newContext());
    await p.goto(url);await ready();
    await p.evaluate(()=>{Storage.prototype.setItem=()=>{throw Error('quota')}});
    await p.click(stock);await p.waitForSelector('#notice');
    assert.match(await p.textContent('#notice'),/保存/);
    assert.deepEqual(errors,[]);
    console.log('PASS desktop, quota notification');
    // Use a dedicated browser profile and a legal 52-card deal for manual operations.
    p=await open(await browser.newContext({viewport:{width:375,height:812},hasTouch:true}));
    await p.goto(url+'version.json');
    const tops=[46,37,16,43,32,34,11];
    const rest=Array.from({length:52},(_,i)=>i).filter(c=>!tops.includes(c));
    const t=tops.map((c,i)=>[...rest.splice(0,i).map(c=>({c,up:false})),{c,up:true}]);
    const deal={t,stock:rest,w:[],f:[[],[],[],[]]};
    await p.evaluate(q=>localStorage.setItem('solitaire-v05',JSON.stringify(q)),{...legacy,s:deal,initial:deal,h:[]});
    await p.goto(url);await ready();
    const hints=async()=>{
      await p.tap('#hint');
      return p.locator('.hint').evaluateAll(els=>els.map(e=>+e.dataset.card));
    };
    assert.deepEqual(await hints(),[46,34]);
    assert.deepEqual(await hints(),[46,32]);
    assert.deepEqual(await hints(),[46,34]);
    const card=c=>'[data-card="'+c+'"]';
    await p.tap(card(46));await p.tap(card(37));
    assert.equal(await p.locator('.selected').getAttribute('data-card'),'46');
    await p.tap(card(34));
    assert.equal((await data()).h.length,1);
    await p.tap('#undo');
    assert.equal((await data()).s,(await data()).initial);
    await p.setViewportSize({width:320,height:568});
    await p.click('#gear');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    console.log('PASS hint rotation, illegal tap, valid move, undo, narrow screen');
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
