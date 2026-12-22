import {deal,solve} from './rules.js';
self.onmessage=({data:{board,n}})=>{
  if(board)return postMessage({path:solve(board,n,20000)});
  for(let i=0;i<40;i++){
    const next=deal();
    if(solve(next,n,2500))return postMessage({next});
  }
  postMessage({});
};
