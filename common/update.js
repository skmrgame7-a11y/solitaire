// No skipWaiting or forced reload. Existing controlled pages must close naturally.
export async function monitorUpdate({navigatorObject=globalThis.navigator,onStatus=()=>{}}={}) {
  if(!navigatorObject?.serviceWorker){onStatus("UNSUPPORTED");return null;}
  try{
    const registration=await navigatorObject.serviceWorker.register("./sw.js",{updateViaCache:"none"});
    const report=()=>{
      if(registration.waiting)onStatus("UPDATE_WAITING");
      else if(registration.installing)onStatus("INSTALLING");
      else if(navigatorObject.serviceWorker.controller)onStatus("CONTROLLED");
      else onStatus("REOPEN_REQUIRED");
    };
    const observe=()=>{registration.installing?.addEventListener("statechange",report);report();};
    registration.addEventListener("updatefound",observe);
    navigatorObject.serviceWorker.addEventListener("controllerchange",report);
    observe();return registration;
  }catch{onStatus("REGISTRATION_FAILED");return null;}
}
export function prepareToCloseForUpdate(saveStore,payload){
  const result=saveStore.save(payload,{critical:true});
  // UI must tell user the result; never message a waiting worker or reload here.
  return result.ok?{ok:true,code:"SAFE_TO_CLOSE",record:result.record}:result;
}
