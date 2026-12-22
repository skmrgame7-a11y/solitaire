// DiveⅡCore 0.2.0
const FORMAT = "diveiigame.save";
const ID = /^[a-z0-9][a-z0-9-]{0,62}$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const fail = (code, extra = {}) => ({ ok: false, code, ...extra });
const good = (extra = {}) => ({ ok: true, ...extra });

export function createSaveStore({gameId, appVersion, schemaVersion=1, validate,
    storage=globalThis.localStorage, legacy=null, now=()=>Date.now(),
    maxChars=1000000, backupIntervalMs=300000}) {
  if (!ID.test(gameId) || !VERSION.test(appVersion) || !Number.isSafeInteger(schemaVersion) ||
      schemaVersion<1 || typeof validate!=="function" || !storage ||
      !Number.isSafeInteger(maxChars) || maxChars<1 ||
      !Number.isFinite(backupIntervalMs) || backupIntervalMs<0) throw new TypeError("Invalid save configuration");
  const prefix = "diveiigame:"+gameId+":";
  const keys = Object.fromEntries(["main","auto","previous","manual","before","legacy-original"].map(k=>[k,prefix+k]));
  if (legacy && (typeof legacy.key!=="string" || !legacy.key || legacy.key.startsWith("diveiigame:") ||
      typeof legacy.convert!=="function")) throw new TypeError("Invalid legacy mapping");
  let loaded=false, baseline=null;
  const get=k=>storage.getItem(k);
  const put=(k,v)=>{storage.setItem(k,v); if (get(k)!==v) throw new Error("Readback mismatch");};
  function decode(raw) {
    if(raw===null) return fail("EMPTY");
    if(typeof raw!=="string" || raw.length>maxChars) return fail("TOO_LARGE");
    try {
      const v=JSON.parse(raw);
      if(!v || v.format!==FORMAT) return fail("BAD_FORMAT");
      if(v.gameId!==gameId) return fail("WRONG_GAME");
      if(("slot" in v||"versionId" in v||"parentVersionId" in v)&&!identityOK(v,"main"))return fail("BAD_IDENTITY");
      if(!Number.isSafeInteger(v.schemaVersion) || v.schemaVersion<1) return fail("BAD_SCHEMA");
      if(v.schemaVersion!==schemaVersion) return fail(v.schemaVersion>schemaVersion?"FUTURE_SCHEMA":"OLD_SCHEMA");
      if(typeof v.appVersion!=="string" || !VERSION.test(v.appVersion) ||
         !Number.isSafeInteger(v.revision) || v.revision<1 ||
         typeof v.savedAt!=="string" || !Number.isFinite(Date.parse(v.savedAt)) ||
         !Object.hasOwn(v,"payload") || validate(v.payload)!==true) return fail("INVALID_DATA");
      return good({record:v});
    } catch { return fail("INVALID_DATA"); }
  }
  function encode(payload,revision) {
    try{
      // Reject non-JSON values rather than silently converting numbers to null or dropping fields.
      const raw=JSON.stringify({format:FORMAT,gameId,schemaVersion,appVersion,
        ...stamp(decode(baseline).record),revision,savedAt:new Date(now()).toISOString(),payload},(k,v)=>{
          if(v===undefined || typeof v==="function" || typeof v==="symbol" ||
             (typeof v==="number"&&!Number.isFinite(v))) throw new Error("Invalid JSON value");
          return v;
        });
      return decode(raw).ok?good({raw,record:JSON.parse(raw)}):fail("INVALID_DATA");
    } catch {return fail("INVALID_DATA");}
  }
  function legacyChanged(){
    if(!legacy) return false;
    const kept=get(keys["legacy-original"]);
    return kept!==null && get(legacy.key)!==kept;
  }
  function listBackups(){
    try {
      return good({backups:["auto","previous","manual","before"].map(slot=>{
        const result=decode(get(keys[slot]));return {slot,...result};
      })});
    } catch {return fail("STORAGE_UNAVAILABLE");}
  }
  function load(){
    loaded=false;
    try{
      const raw=get(keys.main), result=decode(raw);
      baseline=raw; loaded=true;
      if(legacyChanged()) return fail("LEGACY_CHANGED",{current:result,backups:listBackups()});
      if(raw===null){
        if(get(keys["legacy-original"])!==null) return fail("RECOVERY_REQUIRED",{backups:listBackups()});
        if(legacy && get(legacy.key)!==null) return fail("LEGACY_AVAILABLE",{backups:listBackups()});
        const backups=listBackups();
        if(!backups.ok) return backups;
        if(backups.backups.some(x=>x.code!=="EMPTY")) return fail("RECOVERY_REQUIRED",{backups});
      }
      return result.ok?result:{...result,backups:listBackups()};
    }catch {loaded=false;return fail("STORAGE_UNAVAILABLE");}
  }
  function freshAllowed(){
    if(legacy && get(legacy.key)!==null) return false;
    return ["auto","previous","manual","before","legacy-original"].every(slot=>get(keys[slot])===null);
  }
  function guard(){
    if(!loaded) return fail("LOAD_REQUIRED");
    if(get(keys.main)!==baseline) return fail("CONFLICT");
    if(legacyChanged()) return fail("LEGACY_CHANGED");
    return good();
  }
  function rotate(raw,critical) {
    if(raw===null || !decode(raw).ok) return good();
    try{
      const auto=get(keys.auto), old=decode(auto);
      if(!critical && old.ok && now()-Date.parse(old.record.savedAt)<backupIntervalMs) return good();
      if(old.ok) put(keys.previous,auto);
      put(keys.auto,raw);
      return good();
    }catch{return fail("BACKUP_FAILED");}
  }
  function writeMain(raw){
    try{put(keys.main,raw);baseline=raw;return decode(raw);}
    catch{loaded=false;return fail("WRITE_FAILED_OR_UNVERIFIED");}
  }
  function save(payload,{critical=false}={}){
    try{
      const g=guard();if(!g.ok)return g;
      const current=decode(baseline);
      if(!current.ok && !(baseline===null&&freshAllowed()))return fail("RECOVERY_REQUIRED");
      const next=encode(payload,current.ok?current.record.revision+1:1);
      if(!next.ok)return next;
      const backup=rotate(baseline,critical);
      if(critical&&!backup.ok)return backup;
      const result=writeMain(next.raw);
      return result.ok?{...result,backupOk:backup.ok}:result;
    }catch{return fail("STORAGE_UNAVAILABLE");}
  }
  function manualBackup(){
    try{
      const g=guard();if(!g.ok)return g;
      if(!decode(baseline).ok)return fail("NO_VALID_SAVE");
      put(keys.manual,baseline);return good();
    }catch{return fail("BACKUP_FAILED");}
  }
  function exportSave(){
    try{const raw=get(keys.main);const result=decode(raw);return result.ok?good({raw,record:result.record}):result;}
    catch{return fail("STORAGE_UNAVAILABLE");}
  }
  function previewImport(raw){return decode(raw);}
  // An import/restore overwrites the main record ONLY after an explicit caller confirmation.
  // Future/old schema records are not downgraded by this generic module.
  function replaceWith(raw,{confirmed=false}={}){
    if(confirmed!==true)return fail("CONFIRM_REQUIRED");
    try{
      const g=guard();if(!g.ok)return g;
      const incoming=decode(raw);if(!incoming.ok)return incoming;
      const current=decode(baseline);
      if(["FUTURE_SCHEMA","OLD_SCHEMA","WRONG_GAME"].includes(current.code))return fail("INCOMPATIBLE_CURRENT");
      const next=encode(incoming.record.payload,Math.max(current.ok?current.record.revision:0,incoming.record.revision)+1);
      if(!next.ok)return next;
      if(baseline!==null){
        // Prevent a repeated recovery from overwriting an earlier unresolved recovery copy.
        const before=get(keys.before);
        if(before!==null && before!==baseline) return fail("BEFORE_EXISTS_EXPORT_FIRST");
        try{put(keys.before,baseline);}catch{return fail("BACKUP_FAILED");}
      }
      return writeMain(next.raw);
    }catch{return fail("STORAGE_UNAVAILABLE");}
  }
  function restore(slot,options){
    if(!["auto","previous","manual","before"].includes(slot))return fail("BAD_SLOT");
    try{return replaceWith(get(keys[slot]),options);}catch{return fail("STORAGE_UNAVAILABLE");}
  }
  function exportRecovery(slot){
    if(!["before","legacy-original","main","auto","previous","manual"].includes(slot))return fail("BAD_SLOT");
    try{const raw=get(keys[slot]);return raw===null?fail("EMPTY"):good({raw});}catch{return fail("STORAGE_UNAVAILABLE");}
  }
  function clearRecoveryCopy({confirmed=false,exportedRaw}={}){
    if(confirmed!==true || typeof exportedRaw!=="string")return fail("CONFIRM_REQUIRED");
    try{
      if(get(keys.before)!==exportedRaw)return fail("CONFLICT");
      storage.removeItem(keys.before);
      return get(keys.before)===null?good():fail("WRITE_FAILED_OR_UNVERIFIED");
    }catch{return fail("STORAGE_UNAVAILABLE");}
  }
  function migrateLegacy({confirmed=false}={}){
    if(confirmed!==true)return fail("CONFIRM_REQUIRED");
    if(!legacy)return fail("NO_LEGACY_MAPPING");
    try{
      const g=guard();if(!g.ok)return g;
      if(baseline!==null)return fail("MAIN_EXISTS");
      if(get(keys["legacy-original"])!==null)return fail("RECOVERY_REQUIRED");
      if(["auto","previous","manual","before"].some(slot=>get(keys[slot])!==null))return fail("RECOVERY_REQUIRED");
      const raw=get(legacy.key);
      if(raw===null)return fail("EMPTY");
      if(raw.length>maxChars)return fail("TOO_LARGE");
      let payload;
      try{payload=legacy.convert(JSON.parse(raw));}catch{return fail("INVALID_LEGACY");}
      const next=encode(payload,1);if(!next.ok)return next;
      try{put(keys["legacy-original"],raw);}catch{return fail("BACKUP_FAILED");}
      // Recheck old data and main before writing; localStorage is not a transactional lock.
      if(get(legacy.key)!==raw||get(keys.main)!==null)return fail("CONFLICT");
      return writeMain(next.raw);
    }catch{return fail("STORAGE_UNAVAILABLE");}
  }
  return {load,save,listBackups,manualBackup,exportSave,previewImport,importSave:replaceWith,
    restore,exportRecovery,clearRecoveryCopy,migrateLegacy,keys:Object.freeze(keys)};
}
// DiveⅡCore 0.2.0. Revision identity is independent of device clocks.
export function stamp(previous, slot='main') {
  return {slot,versionId:crypto.randomUUID(),parentVersionId:previous?.versionId??null}
}
export function identityOK(r,slot) {
  const id=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(x)
  return r.slot===slot && id(r.versionId) && (r.parentVersionId===null||id(r.parentVersionId)) && r.parentVersionId!==r.versionId
}
// Compare validated snapshots only. Unknown ancestry must never discard either branch.
export function compareVersions(a,b){
  if(!a||!b||!identityOK(a,a.slot)||!identityOK(b,a.slot)||a.gameId!==b.gameId||a.schemaVersion!==b.schemaVersion)throw Error('incompatible')
  if(a.versionId===b.versionId&&JSON.stringify(a)===JSON.stringify(b))return {status:'duplicate',keep:[a]}
  if(a.parentVersionId===b.versionId&&a.revision===b.revision+1)return {status:'stale',keep:[a]}
  if(b.parentVersionId===a.versionId&&b.revision===a.revision+1)return {status:'next',keep:[b]}
  return {status:'conflict',keep:[a,b]}
}
