// Reject a genuinely stalled UI operation and always clear its timer. This
// does not imply a timed-out write was rolled back: callers must reconcile.
export async function withRequestDeadline(work,limitMs,message){
 let timer;
 try{
  return await Promise.race([
   Promise.resolve().then(work),
   new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),limitMs);}),
  ]);
 }finally{
  if(timer!==undefined)clearTimeout(timer);
 }
}
