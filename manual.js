(()=>{
const {build,game}=document.currentScript.dataset,sw=navigator.serviceWorker,base=new URL('./',location.href)
const key='dive-check:'+base.href
let busy=false
const wait=n=>new Promise(r=>setTimeout(r,n))
async function deadline(p,n){
 let t;try{return await Promise.race([p,new Promise((_,reject)=>t=setTimeout(()=>reject(Error('時間切れ。通信が安定してから再試行してください。')),n))])}finally{clearTimeout(t)}
}
function request(worker,action,version,progress){
 if(!worker)throw Error('初回準備中です。一度閉じて再度開いてください。')
 const ch=new MessageChannel()
 return deadline(new Promise((resolve,reject)=>{
 ch.port1.onmessage=({data:d})=>{if(d.progress)progress(d.progress);else if(d.error)reject(Error(d.error));else resolve(d)}
 worker.postMessage({action,version},[ch.port2])
 }),action==='refresh'?180000:7000).finally(()=>ch.port1.close())
}
async function latest(){
 for(let i=0;i<3;i++){
 const a=new AbortController(),t=setTimeout(()=>a.abort(),9000)
 try{
 const r=await fetch(new URL('version.json?manual='+Date.now(),base),{cache:'no-store',signal:a.signal,redirect:'error'})
 if(r.ok){const {version:v}=await r.json();if(/^\d+\.\d+\.\d+$/.test(v))return v}
 }catch{}finally{clearTimeout(t)}
 if(i<2)await wait(450*(i+1))
 }
 throw Error('最新版を確認できません。通信を確認して再試行してください。')
}
function stamp(){try{return localStorage.getItem(key)||'未確認'}catch{return '未確認'}}
function show(){
 const dialog=document.createElement('dialog')
 dialog.className='dive-dialog'
 dialog.innerHTML='<div class="du-inner"><b>アップデート管理</b><p>実行中　v'+build+'</p><div role="status">最終確認　'+stamp().replace(/[^0-9/:. v年月日　-]/g,'')+'</div><button data-c>更新を確認</button><button data-a hidden>今すぐ更新</button><button data-r hidden>再ダウンロード</button><small>通信が必要です。更新の反映時は画面が開き直ります。</small><button data-x>閉じる</button></div>'
 document.body.append(dialog)
 const q=s=>dialog.querySelector(s),say=s=>q('[role]').textContent=s
 dialog.addEventListener('close',()=>dialog.remove())
 
 dialog.showModal()
 q('[data-x]').onclick=()=>dialog.close()
 async function run(mode){
 if(busy){say('更新処理中です。しばらく待ってからもう一度お試しください。');return}
 busy=true
 const lock=v=>dialog.querySelectorAll('button:not([data-x])').forEach(b=>b.disabled=v)
 lock(true);q('[data-a]').hidden=q('[data-r]').hidden=true
 try{
 if(!sw)throw Error('この環境では手動更新を利用できません。')
 say('最新版を確認中…')
 const v=await latest(),now=new Date().toLocaleString('ja-JP')
 try{localStorage.setItem(key,now+' v'+v)}catch{}
 const delta=v.localeCompare(build,'en',{numeric:true})
 if(delta<0)throw Error('配信切替中です。旧版には戻しません。')
 const msg='配信版 v'+v+'　'+now
 if(mode==='check'||(mode==='repair'&&delta>0)){
 say((delta?'更新あり　':'最新です　')+msg)
 q(delta?'[data-a]':'[data-r]').hidden=false
 return
 }
 const reg=await sw.getRegistration(base.href)
 if(!reg||reg.scope!==base.href)throw Error('準備中です。画面を開き直してください。')
 if(!dialog.open)return
 if(!delta){
 say('再取得中…')
 if(reg.installing||reg.waiting)throw Error('更新準備中です。すべての画面を閉じてから開き直してください。')
 await request(reg.active,'refresh',v,say)
 say('同じ版の全ファイルを再取得・検証しました。次の起動から使用します。');return
 }
 say('新しい版を取得・検証中…')
 const on=e=>{if(e.data?.diveBuild===v)say(e.data.progress)}
 sw.addEventListener('message',on)
 try{
 await deadline(reg.update(),32000)
 const start=Date.now()
 while(reg.installing&&Date.now()-start<160000)await wait(220)
 }finally{sw.removeEventListener('message',on)}
 const target=reg.waiting||reg.active
 await request(target,'ready',v,say)
 if(!dialog.open)return
 if(!confirm('v'+v+' の準備ができました。画面を開き直して反映しますか？')){say('準備完了。ゲームを全て閉じて開き直すと反映されます。');return}
 if(game==='infinity-incremental'){sync();if(!save(true))throw Error('保存できなかったため再起動を中止しました。')}
 if(game==='pinball'&&state!=='over'&&!confirm('プレイ中のスコアはリセットされます。再起動しますか？')){say('準備完了。再起動は見送りました。');return}
 say('切り替え中…')
 if(reg.waiting){
 await request(target,'apply',v,say)
 for(let i=0;i<60&&target.state!=='activated';i++)await wait(100)
 }
 if(target.state!=='activated')throw Error('すべての画面を閉じ、開き直してください。')
 location.reload()
 }catch(e){say(e.message||'更新できませんでした。再試行してください。')}
 finally{busy=false;lock(false)}
 }
 q('[data-c]').onclick=()=>run('check')
 q('[data-a]').onclick=()=>run('update')
 q('[data-r]').onclick=()=>run('repair')
}
const css=document.createElement('style')
css.textContent=`
button.dive-open,.dive-dialog .du-inner button{display:block;position:static;box-sizing:border-box;width:100%;max-width:320px;min-height:44px;height:auto;padding:9px 12px;margin:9px auto;border-radius:10px;border:1px solid #8299aa;background:#182e42;color:white;font:600 14px system-ui;cursor:pointer;letter-spacing:normal;touch-action:manipulation}
dialog.dive-dialog[open]{display:block;position:fixed;inset:0;margin:auto;box-sizing:border-box;background:#132637;color:white;width:min(346px,92vw);height:fit-content;max-height:90dvh;overflow:auto;border-radius:18px;padding:20px;border:1px solid #7893a6;text-align:left;font:15px/1.6 system-ui;touch-action:pan-y}
.dive-dialog::backdrop{background:#081223bc}
.dive-dialog .du-inner b{font-size:19px;color:white}
.dive-dialog .du-inner p,.dive-dialog .du-inner [role]{font:14px/1.6 system-ui;color:#d3ebff;overflow-wrap:anywhere}
.dive-dialog .du-inner small{display:block;color:#c0d1dc;font:13px/1.5 system-ui}
.dive-dialog .du-inner button[hidden]{display:none!important}
.dive-dialog .du-inner button[data-a],.dive-dialog .du-inner button[data-c]{background:#95e7db;color:#0a2330}
.dive-dialog .du-inner button:disabled{opacity:.55}
`
document.head.append(css)
document.addEventListener('click',e=>{if(e.target.closest('.dive-open')){e.preventDefault();e.stopPropagation();show()}},true)
})()
