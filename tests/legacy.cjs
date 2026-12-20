const vm=require('node:vm'), fs=require('node:fs'), assert=require('node:assert/strict');
const script=fs.readFileSync(process.argv[2]+'/index.html','utf8').split('<script>')[1].split('</script>')[0];
let saved, tasks=[];
const ctx=vm.createContext({document:{body:{className:''},getElementById:()=>({}),querySelector:()=>({style:{}})},localStorage:{setItem:(k,v)=>saved=v,getItem:()=>saved},confirm:()=>true,addEventListener(){},setTimeout:f=>tasks.push(f)});
const run=code=>vm.runInContext(code,ctx);
run(script.replace(/boot\(\);\s*$/,'')+`
render=animate=victory=()=>{};positions=()=>new Map();
s={t:Array.from({length:7},()=>[]),stock:[51],w:[],f:[0,1,2,3].map(i=>Array.from({length:i===3?12:13},(_,j)=>i*13+j))};
initial=copy(s);checkAuto();tap({k:'s'});`);
while(tasks.length)tasks.shift()();
assert.equal(run('won()'),true);
assert.equal(JSON.parse(saved).s.f[3][12],null);
console.log('S1 reproduced: false win with null foundation');
saved=run('JSON.stringify({s:{stock:[0,0]}})');
run('boot()');assert.equal(run('s.stock.join()'),'0,0');
ctx.localStorage.setItem=()=>{throw Error('quota')};assert.equal(run('save()'),undefined);
console.log('S2 reproduced: duplicate accepted, write failure swallowed');
