import fs from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
const [core,out]=process.argv.slice(2);
const tmp=fs.mkdtempSync(path.join(tmpdir(),'solitaire-'));
try{
  fs.cpSync('src',tmp,{recursive:true});
  fs.mkdirSync(path.join(tmp,'assets'));
  for(const file of JSON.parse(fs.readFileSync('src/release.json')).assets)
    fs.copyFileSync(path.basename(file),path.join(tmp,file));
  for(const [tool,args] of [['build',[tmp,out]],['check',[out]]])
    execFileSync(process.execPath,[path.resolve(core,'tools',tool+'.mjs'),...args],{stdio:'inherit'});
} finally {fs.rmSync(tmp,{recursive:true,force:true})}
