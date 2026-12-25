import {S,r,u,red,L,copy,cs,legal,apply} from './rules.js';
import {openStore,convert,legacyKey,validBoard,pack,unpack} from './storage.js';
import {monitorUpdate,prepareToCloseForUpdate} from './common/update.js';
const $=id=>document.getElementById(id);
let dismissed=false,auto=false,busy=false;
let n=1,s,initial,h=[],sel=null,hi=[],msg='',hintIndex=0;
function positions(){return new Map([...document.querySelectorAll('[data-card]')].map(e=>[e.dataset.card,e.getBoundingClientRect()]))}
function animate(old,ms){document.querySelectorAll('[data-card]').forEach(e=>{let a=old.get(e.dataset.card),b=e.getBoundingClientRect();if(a&&(a.x!==b.x||a.y!==b.y))e.animate([{transform:`translate(${a.x-b.x}px,${a.y-b.y}px)`,zIndex:100},{transform:'translate(0,0)',zIndex:100}],{duration:ms,easing:'ease-out'})})}
function victory(){let o=document.createElement('div');o.style.cssText='position:fixed;inset:0;z-index:999;background:var(--bg);display:grid;place-items:center;overflow:hidden';let c=document.createElement('canvas');c.style.cssText='position:absolute;inset:0;width:100%;height:100%';o.append(c);let m=document.createElement('div');m.style.pointerEvents='none';m.style.cssText='position:relative;text-align:center;opacity:0;pointer-events:none;transition:opacity .7s';let gold=document.body.className==='sepia'?'#c8ac78':'#ffdf75';m.innerHTML=`<div style="color:${gold};font-size:26px;letter-spacing:8px">♠ ♥ ♣ ♦</div><div style="color:${gold};font:bold 56px Georgia;letter-spacing:4px;margin:18px 0">CLEAR!</div><p>おめでとうございます！</p><button id="winnew">新規ゲーム</button> <button id="winclose">閉じる</button>`;o.append(m);document.body.append(o);let w=c.width=innerWidth,hh=c.height=innerHeight,g=c.getContext('2d'),start=performance.now(),stop=false,face=getComputedStyle(document.body).getPropertyValue('--face'),ink=getComputedStyle(document.body).getPropertyValue('--ink'),rr=getComputedStyle(document.body).getPropertyValue('--red');let cards=Array.from({length:52},(_,i)=>({i,x:w*(.48+i%4*.13),y:40,vx:(Math.random()-.6)*8,vy:-3-Math.random()*5,a:0,spin:(Math.random()-.5)*.15}));function finish(){stop=true;g.clearRect(0,0,w,hh);m.style.opacity=1;m.style.pointerEvents='auto'}
function frame(now){if(stop)return;let t=now-start;g.clearRect(0,0,w,hh);for(let a of cards){if(t<a.i*35)continue;a.x+=a.vx;a.y+=a.vy;a.vy+=.2;a.a+=a.spin;if(a.x<18||a.x>w-18){a.x=Math.max(18,Math.min(w-18,a.x));a.vx*=-1}if(a.y>hh-25&&a.vy>0){a.y=hh-25;a.vy*=-.7}g.save();g.globalAlpha=Math.min(1,Math.max(0,(3500-t)/700));g.translate(a.x,a.y);g.rotate(a.a);g.fillStyle=face;g.fillRect(-18,-27,36,54);g.fillStyle=red(a.i)?rr:ink;g.font='bold 23px Georgia';g.textAlign='center';g.fillText(L(a.i),0,-2);g.fillText(S[u(a.i)],0,20);g.restore()}if(t>2300)m.style.opacity=1;if(t<3600)requestAnimationFrame(frame);else finish()}c.onclick=finish;m.querySelector('#winclose').onclick=()=>{stop=true;o.remove()};m.querySelector('#winnew').onclick=()=>{stop=true;o.remove();fresh()};requestAnimationFrame(frame)}

const key=a=>a.k+':'+(a.i??'')+':'+(a.j??'');
function highlight(a=null,element=null){
  sel=a;hi=[];
  for(const card of document.querySelectorAll('.card.selected,.card.hint,.card.bad'))
    card.classList.remove('selected','hint','bad');
  if(element)element.classList.add('selected');
  $('status').textContent=a?'移動先をタップ':msg||' ';
}
function tap(a,e){if(!s||busy||auto)return;if(sel){if(key(sel)===key(a)){highlight()}else if(legal(s,sel,a))commit({a:sel,b:a});else{e.classList.remove('bad');void e.offsetWidth;e.classList.add('bad');$('status').textContent='移動不可 — 選択を維持'}return}if(a.k==='s'){if(s.stock.length||s.w.length)commit({a});return}if(cs(s,a).length&&(a.k!=='t'||s.t[a.i][a.j]?.up)){highlight(a,e)}}
function card(c,a,kind='',compact=false){let e=document.createElement('div');e.className='card '+kind;if(kind==='empty')e.textContent=a.k==='f'?'A':a.k==='s'?'⟳':a.k==='t'?'K':'';else if(kind!=='back'){let color=red(c)?'var(--red)':'var(--ink)';e.innerHTML=compact?`<svg viewBox="0 0 60 90"><text x="30" y="25" text-anchor="middle" font-size="${r(c)===10?24:31}" font-weight="850" fill="${color}">${S[u(c)]}${L(c)}</text></svg>`:`<svg viewBox="0 0 60 90"><text x="30" y="48" text-anchor="middle" font-size="${r(c)===10?46:57}" font-weight="850" letter-spacing="-2" fill="${color}">${L(c)}</text><text x="30" y="83" text-anchor="middle" font-size="40" fill="${color}">${S[u(c)]}</text></svg>`}if(kind!=='empty'&&kind!=='back')e.dataset.card=c;if(sel&&key(sel)===key(a))e.classList.add('selected');if(hi.some(x=>x.k===a.k&&x.i===a.i&&(x.j===undefined||x.j===a.j)))e.classList.add('hint');e.onclick=ev=>{ev.stopPropagation();tap(a,e)};return e}
function pile(){let p=document.createElement('div');p.className='pile';return p}
function render(){if(!s)return;let top=$('top'),tab=$('table');top.replaceChildren();tab.replaceChildren();let p=pile();p.append(card(0,{k:'s'},s.stock.length?'back':'empty'));let sm=document.createElement('small');sm.textContent=s.stock.length;p.append(sm);top.append(p);p=pile();p.id='waste';let placeholder=card(0,{k:'w'},'empty');placeholder.classList.remove('selected','hint');p.append(placeholder);s.w.slice(-n).forEach((c,i,a)=>{let e=card(c,{k:'w'});e.style.left=i*32+'%';if(i<a.length-1){e.classList.remove('selected','hint');e.onclick=ev=>ev.stopPropagation();}p.append(e)});top.append(p,pile());s.f.forEach((f,i)=>{let p=pile();p.append(card(f.at(-1)??0,{k:'f',i},f.length?'':'empty'));top.append(p)});let w=(tab.clientWidth-18)/7,max=0;s.t.forEach((col,i)=>{let p=pile(),y=0;tab.append(p);if(!col.length)p.append(card(0,{k:'t',i,j:0},'empty'));col.forEach((x,j)=>{let e=card(x.c,{k:'t',i,j},x.up?'':'back',x.up&&j<col.length-1);e.style.top=y+'px';p.append(e);if(j<col.length-1)y+=w*(x.up?Math.max(.48,Math.min(.53,(innerHeight*.48/w-1.5)/Math.max(1,col.length-1))):.28)});max=Math.max(max,y+w*1.5)});tab.style.minHeight=Math.max(innerHeight*.45,max+8)+'px';$('status').textContent=sel?'移動先をタップ':msg||' ';$('draw').value=n}
function hintMoves(s){let sources=[];s.t.forEach((col,i)=>col.forEach((x,j)=>{if(x.up)sources.push({k:'t',i,j})}));if(s.w.length)sources.push({k:'w'});s.f.forEach((f,i)=>{if(f.length)sources.push({k:'f',i})});let out=[];for(let a of sources){let emptyFoundation=false;for(let k of ['t','f'])for(let i=0;i<(k==='f'?4:7);i++){let b={k,i};if(k==='t')b.j=Math.max(0,s.t[i].length-1);if(!legal(s,a,b))continue;if(k==='f'&&!s.f[i].length){if(emptyFoundation)continue;emptyFoundation=true}out.push({a,b})}}return out}
function nextHint(){if(!s||busy||auto)return;let candidates=hintMoves(s),p=candidates[hintIndex%candidates.length];hintIndex++;sel=null;hi=p?[p.a,p.b]:[];msg=p?'光っている場所を確認':'移動のヒントが見つかりません';render()}
let store, blocked=false;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function warn(message){
  $('notice').hidden=false;
  $('notice').textContent=message;
}
function lock(flag){
  busy=flag;
  document.querySelector('main').inert=flag;
}
function stop(reason){
  blocked=true;
  lock(true);
  warn(reason+'　元の記録を保護するため停止しました。別の画面や空き容量を確認して再起動してください。');
}
function payload(){
  return {s:pack(s),initial:pack(initial),h,n,theme:document.body.className,dismissed};
}
function save(critical=false){
  try{
    const data=payload();
    const result=critical?prepareToCloseForUpdate(store,data):store.save(data);
    if(!result.ok){stop('保存を確認できません（'+result.code+'）。');return false}
    if(result.backupOk===false)warn('保存済みですが、予備の記録を作れませんでした。');
    return true;
  }catch{stop('保存できませんでした。');return false}
}
function boot(){
  try{
    store=openStore(localStorage);
    let result=store.load();
    if(result.code==='EMPTY')return fresh();
    if(result.code==='LEGACY_AVAILABLE'){
      const raw=localStorage.getItem(legacyKey);
      const data=convert(JSON.parse(raw));
      if(!confirm('途中のゲームと「戻す」履歴を新しい保存形式に引き継ぎますか？ 旧データも残ります。'))
        return stop('移行を見送りました。');
      if(localStorage.getItem(legacyKey)!==raw)return stop('旧データが変わりました。');
      result=store.migrateLegacy({confirmed:true});
      if(!result.ok)return stop('移行できません（'+result.code+'）。');
      result=store.load();
      if(!result.ok||JSON.stringify(result.record.payload)!==JSON.stringify(data))
        return stop('移行結果が一致しません。');
    }
    if(!result.ok){
      const backup=result.backups?.backups?.filter(x=>x.ok)
        .sort((a,b)=>b.record.revision-a.record.revision)[0];
      if(!backup||!['BAD_FORMAT','BAD_SCHEMA','INVALID_DATA','RECOVERY_REQUIRED','TOO_LARGE'].includes(result.code)
        ||!confirm('保存状態を確認できません。現在の記録を残して、'+new Date(backup.record.savedAt).toLocaleString()+' のバックアップに戻しますか？'))
        return stop('読み込みを中止しました（'+result.code+'）。');
      result=store.restore(backup.slot,{confirmed:true});
      if(!result.ok)return stop('復元できません（'+result.code+'）。');
    }
    const q=result.record.payload;
    s=unpack(q.s);initial=unpack(q.initial);h=q.h;n=q.n;dismissed=q.dismissed;
    document.body.className=$('theme').value=q.theme;
    render();
  }catch{stop('保存データを読み込めません。')}
}
function search(board,n){
  return new Promise((resolve,reject)=>{
    const worker=new Worker('./solver.js',{type:'module'});
    worker.onmessage=e=>{worker.terminate();resolve(e.data)};
    worker.onerror=e=>{worker.terminate();reject(e)};
    worker.postMessage({board,n});
  });
}
function reset(){
  sel=null;hi=[];hintIndex=0;msg='';
}
async function fresh(k=n){
  if(busy)return;
  lock(true);
  $('status').textContent='配置を確認中…';
  try{
    const {next}=await search(null,k);
    if(!validBoard(next))throw Error('No verified deal');
    n=k;s=next;initial=copy(next);h=[];dismissed=false;reset();
    save(true);render();
  }catch{
    $('draw').value=n;
    $('status').textContent='配置を生成できませんでした。新規ゲームをお試しください。';
  }finally{if(!blocked)lock(false)}
}
function won(){return validBoard(s)&&s.f.every(p=>p.length===13)}
function commit(m){
  if(blocked||(busy&&!auto))return false;
  if(!validBoard(s)||!(m.a.k==='s'?s.stock.length||s.w.length:legal(s,m.a,m.b)))return false;
  const next=copy(s);
  apply(next,m,n);
  if(!validBoard(next))return false;
  const before=positions();
  h.push(pack(s));s=next;reset();
  const ok=save();render();animate(before,auto?95:150);
  if(!ok)return false;
  if(won())victory();
  else if(!auto)checkAuto();
  return true;
}
async function checkAuto(){
  if(busy||dismissed||!s.t.every(p=>p.every(c=>c.up)))return;
  lock(true);
  try{
    const start=pack(s);
    const [{path}]=await Promise.all([search(s,n),wait(170)]);
    if(!path?.length||pack(s)!==start)return;
    const accepted=confirm('残りのカードを自動回収しますか？');
    dismissed=true;
    if(!save()||!accepted)return;
    auto=true;
    for(const move of path){
      if(!commit(move))throw Error('Invalid move');
      await wait(100);
    }
  }catch{if(!blocked)warn('自動回収を中断しました。手動で続けられます。')}
  finally{auto=false;if(!blocked)lock(false)}
}
$('gear').onclick=()=>$('settings').hidden=!$('settings').hidden;
$('theme').onchange=e=>{if(!busy&&s){document.body.className=e.target.value;save()}};
$('draw').onchange=e=>{
  if(!busy&&confirm('新しいゲームを開始しますか？'))fresh(+e.target.value);
  else e.target.value=n;
};
$('table').onclick=()=>{if(!busy){highlight()}};
$('undo').onclick=()=>{
  if(busy||!h.length)return;
  const before=positions();
  s=unpack(h.pop());reset();save();render();animate(before,80);
};
$('hint').onclick=nextHint;
$('restart').onclick=()=>{
  if(!busy&&initial&&confirm('同じ配置でやり直しますか？')){
    s=copy(initial);h=[];reset();dismissed=false;save(true);render();
  }
};
$('new').onclick=()=>{if(!busy&&(!s||confirm('新しいゲームを開始しますか？')))fresh()};
addEventListener('resize',render);
monitorUpdate({onStatus:status=>{
  const el=$('updates');
  el.replaceChildren();
  if(status==='UPDATE_WAITING'){
    const button=document.createElement('button');
    button.textContent='更新あり・保存して終了準備';
    button.onclick=()=>{if(!busy&&s&&save(true))el.textContent='保存しました。全てのソリティア画面を閉じて再起動してください。'};
    el.append(button);
  }else if(['REGISTRATION_FAILED','UNSUPPORTED'].includes(status))el.textContent='オフライン準備を確認できません';
}});
boot();
