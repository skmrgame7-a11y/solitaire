import {createSaveStore} from './common/save.js';
import {release} from './common/release.js';
export const legacyKey='solitaire-v05';
export function validBoard(b){
  if(!b || !Array.isArray(b.t)||b.t.length!==7||!Array.isArray(b.f)||b.f.length!==4||
     !Array.isArray(b.stock)||!Array.isArray(b.w))return false;
  const all=[...b.stock,...b.w];
  for(const pile of b.f){
    if(!Array.isArray(pile)||pile.length>13||
       pile.some((c,i)=>c!==Math.floor(pile[0]/13)*13+i))return false;
    all.push(...pile);
  }
  for(const col of b.t){
    if(!Array.isArray(col)||(col.length&&!col.at(-1)?.up))return false;
    let prev;
    for(const x of col){
      if(typeof x?.up!=='boolean')return false;
      if(prev?.up&&(!x.up||prev.c%13!==x.c%13+1||
         Math.floor(prev.c/13)%2===Math.floor(x.c/13)%2))return false;
      all.push(x.c);prev=x;
    }
  }
  return all.length===52&&all.every(c=>Number.isInteger(c)&&c>=0&&c<52)&&new Set(all).size===52;
}
// Fixed 52 cards + 12 separators. A second alphabet marks hidden tableau cards.
const char=c=>String.fromCharCode(c+161);
export function pack(b){
  if(!validBoard(b))throw Error('Invalid board');
  return [b.stock,b.w,...b.f,...b.t.map(col=>col.map(x=>x.c+(x.up?0:52)))]
    .map(p=>p.map(char).join('')).join('|');
}
export function unpack(raw){
  if(typeof raw!=='string'||raw.length!==64)throw Error('Invalid snapshot');
  const piles=raw.split('|').map(p=>Array.from(p,c=>c.charCodeAt(0)-161));
  const b={t:piles.slice(6).map(p=>p.map(c=>({c:c>=52?c-52:c,up:c<52}))),
    stock:piles[0],w:piles[1],f:piles.slice(2,6)};
  if(pack(b)!==raw)throw Error('Invalid snapshot');
  return b;
}
const checked=new Set();
function validSnapshot(raw){
  if(!checked.has(raw)){
    unpack(raw);
    if(checked.size>=8192)checked.clear();
    checked.add(raw);
  }
  return true;
}
export function validate(q){
  try{return !!q&&[1,2,3].includes(q.n)&&['','sepia'].includes(q.theme)&&
    typeof q.dismissed==='boolean'&&validSnapshot(q.s)&&validSnapshot(q.initial)&&
    Array.isArray(q.h)&&q.h.every(validSnapshot)}
  catch{return false}
}
export function convert(q){
  const data={s:pack(q.s),initial:pack(q.initial),h:q.h.map(pack),n:q.n,theme:q.theme,dismissed:q.dismissed};
  if(!validate(data))throw Error('Invalid legacy data');
  return data;
}
export const openStore=storage=>createSaveStore({...release,storage,validate,maxChars:5000000,
  legacy:{key:legacyKey,convert}});
