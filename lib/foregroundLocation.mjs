// Keep at most one foreground watcher. Realtime invalidations, app lifecycle
// changes and slow permission/start calls must never leave an old watcher alive.
export function createForegroundLocationController({readSettings,checkPermission,watch,publish,now=Date.now}){
 let active=true,foreground=false,permitted=false,expiresAt=0;
 let revision=0,watchTicket=0,watcher=null,pending=false,running=null;

 function stopWatcher(){
  permitted=false;
  watchTicket+=1;
  const previous=watcher;watcher=null;
  previous?.remove();
 }
 function refresh(invalidate=false){
  if(!active||!foreground)return Promise.resolve();
  if(invalidate){revision+=1;permitted=false;}
  pending=true;
  if(running)return running;
  running=Promise.resolve().then(async()=>{
   while(active&&foreground&&pending){
    pending=false;
    const version=revision;
    const current=()=>active&&foreground&&version===revision;
    try{
     const settings=await readSettings();
     if(!current())continue;
     const expiry=settings?.available_until==null?Infinity:Date.parse(settings.available_until);
     if(!settings?.is_available||settings.location_mode!=='live'||!(expiry>now())){
      stopWatcher();continue;
     }
     const granted=await checkPermission();
     if(!current())continue;
     if(!granted){stopWatcher();continue;}
     expiresAt=expiry;permitted=true;
     if(watcher)continue;
     const ticket=++watchTicket;
     const next=await watch(position=>{
      if(active&&foreground&&permitted&&ticket===watchTicket&&now()<expiresAt){
       // A temporary network failure should not become an uncaught rejection
       // from a native callback; the next position can retry.
       void Promise.resolve().then(()=>{
        if(active&&foreground&&permitted&&ticket===watchTicket&&now()<expiresAt){
         return publish(position);
        }
       }).catch(()=>{});
      }
     });
     if(current()&&ticket===watchTicket){
      watcher=next;
     }else{
      if(ticket===watchTicket)stopWatcher();
      next.remove();
     }
    }catch{
     // No authoritative settings or permission: fail closed while offline.
     if(current())stopWatcher();
    }
   }
  }).finally(()=>{
   running=null;
   if(active&&foreground&&pending)void refresh();
  });
  return running;
 }
 function setForeground(value){
  if(foreground===value||!active)return running??Promise.resolve();
  foreground=value;revision+=1;
  if(!value){pending=false;stopWatcher();return running??Promise.resolve();}
  return refresh();
 }
 function dispose(){
  active=false;pending=false;revision+=1;stopWatcher();
 }
 return {refresh,setForeground,dispose};
}
