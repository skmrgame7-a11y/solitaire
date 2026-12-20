import assert from 'node:assert/strict';
import {deal,apply,legal,solve,copy} from '../rules.js';
import {openStore,legacyKey,convert,validBoard,pack,unpack} from '../storage.js';
let seed=20261221;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
for(const n of [1,2,3]){
  let verified=0;
  for(let i=0;i<40&&verified<3;i++){
    const b=deal(),path=solve(b,n,2500);
    if(!path)continue;
    for(const {a,b:to} of path){
      assert(a.k==='s'||legal(b,a,to));
      apply(b,{a,b:to},n);
      assert(validBoard(b));
      assert.deepEqual(unpack(pack(b)),b);
    }
    assert(b.f.every(p=>p.length===13));verified++;
  }
  console.log({n,verified});assert(verified>=1);
}
const initial=deal(),s=copy(initial),h=[];
const q={initial,s,h,n:3,theme:'sepia',dismissed:false};
for(let i=0;i<1000;i++){h.push(copy(s));apply(s,{a:{k:'s'}},3)}
const m=new Map(),storage={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
const store=openStore(storage),key=store.keys.main;
for(const change of [
  x=>x.s.stock[0]=x.s.stock[1],x=>x.initial.t[0][0].up=false,x=>x.h[0].w.push(null),
  x=>x.n=4,x=>x.theme='bad',x=>x.h[5].stock.pop(),x=>x.s.t[1][0].c=-1
]){
  const bad=copy(q);change(bad);const raw=JSON.stringify(bad);
  m.set(legacyKey,raw);store.load();
  assert.equal(store.migrateLegacy({confirmed:true}).ok,false);
  assert(!m.has(key));assert.equal(m.get(legacyKey),raw);
}
const raw=JSON.stringify(q);
m.set(legacyKey,raw);store.load();assert(!store.migrateLegacy().ok);
assert(store.migrateLegacy({confirmed:true}).ok);
console.log('legacy chars',raw.length,'new chars',m.get(key).length);
const other=openStore(storage);
const data=other.load().record.payload;
assert.deepEqual(data,convert(q));
for(let i=999;i>=0;i--)assert.deepEqual(unpack(data.h[i]),h[i]);
console.log("migration storage total chars",Array.from(m.values()).reduce((v,x)=>v+x.length,0));
const start=performance.now();
for(let i=0;i<1000;i++){
  data.s=data.h.pop();assert(other.save(data).ok);
}
console.log('1000 persisted undos ms',Math.round(performance.now()-start));
assert.equal(openStore(storage).load().record.payload.s,pack(initial));
assert.equal(store.save(data).code,'CONFLICT');
assert.equal(m.get(legacyKey),raw);
m.set(legacyKey,raw+' ');assert.equal(other.save(data).code,'LEGACY_CHANGED');
console.log('PASS migration, bad saves, histories, two writers and legacy conflict');
