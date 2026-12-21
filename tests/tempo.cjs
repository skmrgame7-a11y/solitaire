// Run in fresh, isolated contexts. Instrument only responses served on loopback.
const http=require('node:http'),fs=require('node:fs'),assert=require('node:assert/strict');
const engine=process.env.ENGINE||'chromium';
const inject=`
let times={};
function timed(name,fn){return function(...args){
 const t=performance.now();try{return fn.apply(this,args)}finally{times[name]=(times[name]||0)+performance.now()-t}
}}
save=timed('save',save);render=timed('render',render);positions=timed('positions',positions);animate=timed('animate',animate);
const originalWrite=Storage.prototype.setItem;
Storage.prototype.setItem=timed('write',originalWrite);
window.measure=(action)=>{
 times={};const el=document.querySelector(action);
 const t=performance.now();el.click();
 return {...times,total:performance.now()-t,history:h.length,animations:document.getAnimations().length};
};
`;
let root;
const server=http.createServer((req,res)=>{
 const path=req.url.slice(1);
 if(!['index.html','game.js','rules.js','storage.js','common/update.js','common/save.js','common/release.js'].includes(path))
   return res.writeHead(404).end();
 let body=fs.readFileSync(root+'/'+path,'utf8');
 if(path==='game.js')body+=inject;
 if(path==='index.html'&&root==='baseline')body=body.replace('</script>',()=>inject+'</script>');
 res.writeHead(200,{'Content-Type':path==='index.html'?'text/html; charset=utf-8':'text/javascript','Cache-Control':'no-store'});
 res.end(body);
});
function seed(depth){
 const rest=Array.from({length:52},(_,i)=>i).filter(c=>![6,20,46].includes(c));
 const t=[[],[],[],[],[],[],[]];
 for(let i=0;i<7;i++){
   for(let j=0;j<i;j++)t[i].push({c:rest.pop(),up:false});
   t[i].push({c:[6,20,46][i]??rest.pop(),up:true});
 }
 const s={t,w:[],stock:rest,f:[[],[],[],[]]},initial=structuredClone(s),h=[];
 for(let i=0;i<depth;i++){
   h.push(structuredClone(s));
   if(i===0)t[1].push(t[0].pop());
   else t[1+i%2].push(t[2-i%2].pop());
 }
 return {s,initial,h,n:1,theme:'',dismissed:false};
}
async function sample(browser,version,depth){
 root=version;
 const ctx=await browser.newContext({viewport:{width:375,height:812},serviceWorkers:'block'});
 try{
  const p=await ctx.newPage();p.on('dialog',d=>d.accept());p.on('pageerror',e=>console.error(e));
  await p.addInitScript(q=>localStorage.setItem('solitaire-v05',JSON.stringify(q)),seed(depth));
  await p.goto('http://127.0.0.1:'+server.address().port+'/index.html');
  await p.waitForFunction(()=>window.measure&&document.querySelector('[data-card="6"]'));
  const result=await p.evaluate(async depth=>{
    const frame=()=>new Promise(requestAnimationFrame);
    const rows={select:[],move:[],undo:[]};
    const card=n=>'[data-card="'+n+'"]';
    for(let i=-5;i<48;i++){
      for(const [kind,selector,count] of [['select',card(6),depth],['move',card(20),depth+1],['undo','#undo',depth]]){
        await frame();
        const row=window.measure(selector);
        if(row.history!==count||document.querySelector('main').inert)throw Error('state '+kind+JSON.stringify(row));
        const t=performance.now();
        await frame();row.next=performance.now()-t+row.total;
        if(i>=0)rows[kind].push(row);
      }
    }
    // A separate paced run, sampling actual animation lifetimes.
    const durations=[];
    for(let i=0;i<5;i++){
      window.measure(card(6));await frame();
      const start=performance.now();window.measure(card(20));
      await Promise.all(document.getAnimations().map(a=>a.finished));
      durations.push(performance.now()-start);
      window.measure('#undo');await Promise.all(document.getAnimations().map(a=>a.finished));
    }
    const cadence=[];
    if(depth===100){
      for(const delay of [80,120,150,180,240]){
        const entry={delay,active:0,detached:0};
        for(let i=0;i<8;i++){
          window.measure(card(6));await frame();window.measure(card(20));
          const el=document.querySelector(card(6));
          const anim=el.getAnimations()[0];
          if(!anim)throw Error('missing move animation');
          await new Promise(r=>setTimeout(r,delay));
          const active=anim.playState==='running';
          window.measure(card(6));
          if(active){entry.active++;if(!el.isConnected)entry.detached++}
          window.measure('#undo');
          await Promise.all(document.getAnimations().map(a=>a.finished));
        }
        cadence.push(entry);
      }
    }
    return {rows,durations,cadence};
  },depth);
  if(depth===100)console.log('CADENCE '+JSON.stringify({engine,version,rows:result.cadence}));
  for(const [kind,rows] of Object.entries(result.rows)){
    const stats={};
    for(const k of ['total','save','write','render','positions','animate','next']){
      const v=rows.map(r=>r[k]||0).sort((a,b)=>a-b);
      stats[k]=[v.reduce((a,b)=>a+b,0)/v.length,v[23],v[45],v[47]].map(x=>+x.toFixed(2));
    }
    stats.over16=rows.filter(x=>x.total>16.67).length;
    console.log('TEMPO '+JSON.stringify({engine,version,depth,kind,...stats,duration:kind==='move'?result.durations.map(Math.round):undefined}));
  }
  assert(result.durations.every(x=>x>0));
 }finally{await ctx.close()}
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await require('playwright')[engine].launch();
 try{for(const depth of [0,100,500,1000]){
   const order=['baseline','candidate'];
   if(depth===100||depth===1000)order.reverse();
   for(const version of order)await sample(browser,version,depth);
 }}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
