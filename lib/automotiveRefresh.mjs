// Both clients use the same bounded refresh policy. Automotive records are
// private; don't subscribe to public Realtime payloads or publish whole rows.
export const AUTOMOTIVE_REFRESH_MS=20000;
export const browserAutomotiveActivity={
 isActive:()=>typeof document==='undefined'||document.visibilityState!=='hidden',
 subscribe:notify=>{
  if(typeof document==='undefined'||typeof window==='undefined')return ()=>{};
  const change=()=>{if(document.visibilityState!=='hidden')notify();};
  document.addEventListener('visibilitychange',change);
  window.addEventListener('focus',change);window.addEventListener('online',change);
  return ()=>{document.removeEventListener('visibilitychange',change);window.removeEventListener('focus',change);window.removeEventListener('online',change);};
 }
};
// At most one read, one trailing read. Invalidating a request on a write or
// account transition prevents an older snapshot from overwriting newer state.
export function createAutomotiveRefresh({read,commit,failed=()=>{},settled=()=>{},canRead=()=>true}){
 let alive=true,running=false,pending=false,epoch=0;
 const run=async()=>{
  if(!alive||running||!pending||!canRead())return;
  pending=false;running=true;const token=epoch;
  try{const value=await read();if(alive&&token===epoch)commit(value);}
  catch(error){if(alive&&token===epoch)failed(error);}
  finally{running=false;if(alive){settled();if(pending&&canRead())void run();}}
 };
 return {
  request(){if(!alive)return;pending=true;void run();},
  invalidate(){if(!alive)return;epoch++;pending=true;},
  dispose(){alive=false;pending=false;epoch++;},
 };
}
