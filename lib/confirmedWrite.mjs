// The caller chooses the row by owner + stable ID. A lost acknowledgement is
// not proof an insert/update failed; never retry with a different ID blindly.
export async function confirmedWrite({write,verify,matches}){
 let failure;
 try{
  const result=await write();
  if(!result.error&&matches(result.data))return result.data;
  failure=result.error??new Error('The requested change was not confirmed.');
 }catch(error){failure=error;}
 const code=typeof failure==='object'&&failure!==null?failure.code:undefined;
 // A duplicate can mean our first call succeeded. Missing/transport codes
 // or an empty conditional update also need verification; permission, validation
 // and other definite database errors must be treated as failures.
 if(code&&code!=='23505'&&!/^5\d{2}$/.test(String(code)))throw failure;
 try{
  const result=await verify();
  if(!result.error&&matches(result.data))return result.data;
 }catch{/* Keep the original reason for the unconfirmed operation. */}
 throw failure;
}

export function makeClientWriteId(){
 // A correlation ID, not a credential or proof of identity.
 if(typeof globalThis.crypto?.randomUUID==='function')return globalThis.crypto.randomUUID();
 return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,ch=>{
  const n=Math.floor(Math.random()*16);
  return (ch==='x'?n:(n&3)|8).toString(16);
 });
}

export function sameInstant(a,b){
 if(!a||!b)return false;
 const time=Date.parse(a);
 return Number.isFinite(time)&&time===Date.parse(b);
}

export function createLatestRequest(){
 let generation=0;
 return {
  start(){const current=++generation;return ()=>current===generation;},
  invalidate(){generation++;}
 };
}

export function createSingleFlight(){
 let current=null;
 return {
  busy:()=>current!==null,
  start(){
   if(current!==null)return null;
   const token={};
   current=token;
   return ()=>{if(current===token)current=null;};
  }
 };
}

// PostgREST builders are lazy PromiseLike objects: constructing one without
// awaiting it or attaching a handler never sends the request.
export async function runOptionalWrite(query){
 try{await query;}catch{/* Ancillary effects must not interrupt the main flow. */}
}
