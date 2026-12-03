// Native status can arrive asynchronously while a live Settings event is
// already in flight. Begin with a still UI and never apply an older reading.
export function createMotionPreference(read){
 let reduced=true;
 let revision=0;
 const subscribers=new Set();
 const set=enabled=>{
  if(typeof enabled!=='boolean'||enabled===reduced)return;
  reduced=enabled;
  subscribers.forEach(notify=>notify());
 };
 return {
  snapshot:()=>reduced,
  subscribe:notify=>{subscribers.add(notify);return()=>{subscribers.delete(notify);};},
  change:enabled=>{revision++;set(enabled);},
  refresh:async()=>{
   const request=++revision;
   try{
    const enabled=await read();
    if(request===revision)set(enabled);
   }catch{
    // Do not invent a value when the platform can't answer.
   }
  }
 };
}
