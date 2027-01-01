import {validateVehicle,validateRecord,recordText} from './automotive.mjs';
import {confirmedWrite,makeClientWriteId} from './confirmedWrite.mjs';
import {withRequestDeadline} from './requestDeadline.mjs';
import {startToolReceipt,clearToolReceipt,vaultFileFingerprint} from './businessSuiteWorkflows.mjs';
const V='tradarr_auto_vehicles',R='tradarr_auto_records',P='tradarr_auto_reports',B='tradarr-vehicle-files';
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
const same=(a,b)=>JSON.stringify(canonical(a??null))===JSON.stringify(canonical(b??null));
const signature=value=>{const text=JSON.stringify(canonical(value));let a=2166136261,b=1597334677;for(let i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),16777619);b=Math.imul(b+text.charCodeAt(i),1597334677)^a;}return text.length+':'+(a>>>0).toString(16)+(b>>>0).toString(16);};
const rowMatches=(row,expected)=>!!row&&Object.entries(expected).every(([key,value])=>same(row[key],value));
const request=(fn,label='Could not confirm the change.')=>withRequestDeadline(fn,12000,label);
function mergeData(baseline,current,desired){
 const out={...current},keys=new Set([...Object.keys(baseline),...Object.keys(desired)]);
 const comparable=(a,b)=>same(a??'',b??'');
 for(const key of keys){
  if(comparable(baseline[key],desired[key]))continue;
  if(!comparable(current[key],baseline[key])&&!comparable(current[key],desired[key]))throw Error('This record changed on another device. Reopen it before saving the conflicting field.');
  if(Object.hasOwn(desired,key))out[key]=desired[key];else delete out[key];
 }
 return out;
}
const check=r=>{if(r.error)throw Error(r.error.message||'Could not complete this request.');return r.data;};
export function automotiveRepository(client,role){
 if(!client)throw Error('Sign in to your Tradar account to save vehicle records.');
 if(!['mechanic','customer'].includes(role))throw Error('Invalid automotive workspace.');
 const memory=new Map();
 let storage;
 try{storage=globalThis.localStorage;}catch{}
 if(!storage)storage={getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)};
 const receipt=(uid,table,payload)=>{const key={fingerprint:signature(payload)},slot=table+':'+role;const id=startToolReceipt(storage,uid,slot,key,makeClientWriteId);return {id,clear:()=>{try{clearToolReceipt(storage,uid,slot,key,id);}catch{/* exact receipt retained */}}};};
 const user=async(expected)=>{const r=await request(()=>client.auth.getUser(),'Could not verify your account.');if(r.error||!r.data.user)throw Error('Sign in to use your garage.');if(expected&&r.data.user.id!==expected)throw Error('Your account changed. Refresh before saving.');return r.data.user.id;};
 const list=async()=>{const uid=await user(),column=role==='mechanic'?'accepted_tradesperson_id':'customer_id';
  const [v,r,shared,j,u]=await Promise.all([
   client.from(V).select('*').eq('owner_id',uid).eq('workspace',role).order('created_at',{ascending:false}).limit(500),
   client.from(R).select('*').eq('owner_id',uid).eq('workspace',role).order('created_at',{ascending:false}).limit(1000),
   client.from(P).select('*').or('sender_id.eq.'+uid+',recipient_id.eq.'+uid).order('created_at',{ascending:false}).limit(500),
   client.from('jobs').select('id,trade,issue,status,customer_id,accepted_tradesperson_id').eq(column,uid).ilike('trade','mechanic').not('accepted_tradesperson_id','is',null).limit(200),
   client.from('urgent_requests').select('id,trade,issue,status,customer_id,accepted_tradesperson_id').eq(column,uid).ilike('trade','mechanic').not('accepted_tradesperson_id','is',null).limit(200)
  ]);
  await user(uid);return {uid,vehicles:check(v),records:check(r),reports:check(shared),limited:[v.data?.length>=500,r.data?.length>=1000,shared.data?.length>=500,j.data?.length>=200,u.data?.length>=200].some(Boolean),jobs:[...check(j).map(x=>({...x,type:'job'})),...check(u).map(x=>({...x,type:'urgent'}))].filter(x=>x.customer_id!==x.accepted_tradesperson_id)};
 };
 const savePrivate=async(table,uid,identity,data,id,baseline)=>{
  const owned=()=>client.from(table).select('*').eq('id',id).eq('owner_id',uid).eq('workspace',role);
  if(!id){
   const value={owner_id:uid,workspace:role,...identity,data},attempt=receipt(uid,table,value);
   const expected={id:attempt.id,...value};
   const read=()=>request(()=>client.from(table).select('*').eq('id',attempt.id).eq('owner_id',uid).eq('workspace',role).maybeSingle());
   const prior=await read();if(prior.error)throw prior.error;
   if(prior.data){if(!rowMatches(prior.data,expected))throw Error('An earlier save has different details. Refresh before trying again.');attempt.clear();return prior.data;}
   const saved=await confirmedWrite({write:()=>request(()=>client.from(table).insert(expected).select('*').maybeSingle()),verify:read,matches:row=>rowMatches(row,expected)});
   attempt.clear();return saved;
  }
  const read=()=>request(()=>owned().maybeSingle());
  const prior=check(await read());
  if(!prior||!rowMatches(prior,{id,owner_id:uid,workspace:role,...identity}))throw Error('This record is no longer available. Reopen your garage.');
  const target=baseline?mergeData(baseline,prior.data,data):data;
  if(same(prior.data,target))return prior;
  return confirmedWrite({
   write:()=>request(()=>{let q=client.from(table).update({data:target}).eq('id',id).eq('owner_id',uid).eq('workspace',role).eq('data',JSON.stringify(prior.data));for(const [key,value] of Object.entries(identity))q=q.eq(key,value);return q.select('*').maybeSingle();}),
   verify:read,matches:row=>rowMatches(row,{id,owner_id:uid,workspace:role,...identity,data:target})
  });
 };
 const saveVehicle=async(data,id,expectedOwner,expectedData)=>{
  const uid=await user(expectedOwner);data=validateVehicle(data);
  return savePrivate(V,uid,{},data,id,expectedData);
 };
 const saveRecord=async(def,vehicleId,data,id,expectedOwner,expectedData)=>{
  const uid=await user(expectedOwner);validateRecord(def,data);
  // Title is immutable during record updates; validate only actual identity.
  return savePrivate(R,uid,id?{vehicle_id:vehicleId,kind:def.id}:{vehicle_id:vehicleId,kind:def.id,title:def.title},data,id,expectedData);
 };
 const share=async(def,vehicle,data,job,expectedOwner)=>{
  const uid=await user(expectedOwner);
  if(!['job','urgent'].includes(job.type)||(role==='mechanic'?job.accepted_tradesperson_id:job.customer_id)!==uid)throw Error('Choose an assigned mechanic job.');
  const recipient=job.customer_id===uid?job.accepted_tradesperson_id:job.customer_id;
  if(!recipient||recipient===uid)throw Error('Choose an assigned mechanic job.');
  validateRecord(def,data);
  const body=recordText(def,vehicle,data);if(!body||body.length>20000)throw Error('The report is too long. Shorten it before sharing.');
  const value={sender_id:uid,recipient_id:recipient,job_id:job.id,job_type:job.type,title:def.title,body},attempt=receipt(uid,P,value),expected={id:attempt.id,...value};
  const read=()=>request(()=>client.from(P).select('*').eq('id',attempt.id).eq('sender_id',uid).maybeSingle());
  const prior=await read();if(prior.error)throw prior.error;
  if(prior.data){if(!rowMatches(prior.data,expected))throw Error('A shared report receipt has different details. Refresh.');attempt.clear();return prior.data;}
  const current=check(await request(()=>client.from(job.type==='job'?'jobs':'urgent_requests').select('id,trade,customer_id,accepted_tradesperson_id').eq('id',job.id).maybeSingle()));
  if(!current||String(current.trade).toLowerCase()!=='mechanic'||current.customer_id!==job.customer_id||current.accepted_tradesperson_id!==job.accepted_tradesperson_id)throw Error('This job changed. Review its current assigned participant before sharing.');
  const saved=await confirmedWrite({write:()=>request(()=>client.from(P).insert(expected).select('*').maybeSingle()),verify:read,matches:row=>rowMatches(row,expected)});
  attempt.clear();return saved;
 };
 const attach=async(record,file,expectedOwner)=>{
  const uid=await user(expectedOwner);
  if(record.owner_id!==uid||record.workspace!==role)throw Error('Only the record owner may attach files.');
  const allowed=['image/jpeg','image/png','image/webp','application/pdf'];
  if(!allowed.includes(file.type))throw Error('Choose a JPG, PNG, WebP or PDF.');
  const bytes=file.body instanceof Uint8Array?file.body:new Uint8Array(file.body);
  if(bytes.length<=0||bytes.length!==file.size||bytes.length>10*1024*1024)throw Error('Files must be non-empty, up to 10 MB.');
  const prefix=(s,offset=0)=>[...s].every((c,i)=>bytes[offset+i]===c.charCodeAt(0));
  const valid=file.type==='application/pdf'?prefix('%PDF-'):file.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:file.type==='image/png'?[137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n):prefix('RIFF')&&prefix('WEBP',8);
  if(!valid)throw Error('The file content does not match its declared type.');
  const name=String(file.name||'File').slice(0,160);
  const key={recordId:record.id,name,type:file.type,fingerprint:vaultFileFingerprint(bytes)};
  const attempt=receipt(uid,'attachment',key),path=uid+'/'+record.id+'/'+attempt.id+(file.type==='application/pdf'?'.pdf':file.type==='image/png'?'.png':file.type==='image/webp'?'.webp':'.jpg');
  const metadata={path,name,type:file.type};
  const read=()=>request(()=>client.from(R).select('*').eq('id',record.id).eq('owner_id',uid).eq('workspace',role).maybeSingle());
  const latest=check(await read());if(!latest)throw Error('Record unavailable. Refresh before attaching.');
  const has=row=>!!row&&row.id===record.id&&row.owner_id===uid&&row.workspace===role&&Array.isArray(row.attachments)&&row.attachments.some(a=>same(a,metadata));
  if(has(latest)){attempt.clear();return latest;}
  const prev=latest.attachments||[];if(prev.length>=8)throw Error('A record can hold up to eight files.');
  const storage=client.storage.from(B);
  let uploaded=false;
  // Stable owner/record path and exact file signature reconcile a lost upload response.
  if(typeof storage.exists==='function'){
   const exists=await request(()=>storage.exists(path));if(exists.error)throw exists.error;uploaded=exists.data===true;
  }
  if(!uploaded){
   let failure;
   try{const result=await request(()=>storage.upload(path,bytes,{contentType:file.type,upsert:false}));if(result.error)throw result.error;uploaded=true;}catch(e){failure=e;}
   if(!uploaded&&typeof storage.exists==='function'){const exists=await request(()=>storage.exists(path)).catch(()=>null);uploaded=exists?.data===true&&!exists.error;}
   if(!uploaded)throw failure||Error('File upload was not confirmed. Retry the same file.');
  }
  // Never remove an object after an ambiguous metadata write. A confirmed
  // receipt allows a retry to finish the existing object rather than duplicate it.
  const saved=await confirmedWrite({write:()=>request(()=>client.from(R).update({attachments:[...prev,metadata]}).eq('id',record.id).eq('owner_id',uid).eq('workspace',role).eq('attachments',JSON.stringify(prev)).select('*').maybeSingle()),verify:read,matches:has});
  attempt.clear();return saved;
 };
 const openFile=async (path,expectedOwner)=>{const uid=await user(expectedOwner);if(!path.startsWith(uid+'/'))throw Error('File access denied.');return check(await client.storage.from(B).createSignedUrl(path,60)).signedUrl;};
 const removeRecord=async(record,expectedOwner)=>{
  const uid=await user(expectedOwner);
  const read=()=>request(()=>client.from(R).select('id,data,attachments').eq('id',record.id).eq('owner_id',uid).eq('workspace',role).maybeSingle());
  const before=check(await read());
  if(before&&(!same(before.data,record.data)||!same(before.attachments||[],record.attachments||[])))throw Error('This record changed on another device. Refresh before deleting.');
  if(before){
   const deleted=await request(()=>client.from(R).delete().eq('id',record.id).eq('owner_id',uid).eq('workspace',role).eq('data',JSON.stringify(before.data)).eq('attachments',JSON.stringify(before.attachments||[])).select('id,attachments').maybeSingle()).catch(()=>null);
   if(!deleted?.data||deleted.error){const after=await read();if(after.error||after.data)throw Error('This record changed on another device or deletion was not confirmed. Refresh before deleting.');}
  }
  await user(uid);
  const paths=(record.attachments||[]).map(a=>a.path).filter(p=>typeof p==='string'&&p.startsWith(uid+'/'+record.id+'/'));
  try{if(paths.length)check(await request(()=>client.storage.from(B).remove(paths)));return {cleanupConfirmed:true};}catch{return {cleanupConfirmed:false};}
 };
 const removeVehicle=async(id,expectedOwner,expectedData)=>{
  const uid=await user(expectedOwner);const records=check(await request(()=>client.from(R).select('id').eq('vehicle_id',id).eq('owner_id',uid).eq('workspace',role).limit(1)));
  if(records.length)throw Error('Remove this vehicle’s records first.');
  const read=()=>request(()=>client.from(V).select('id,data').eq('id',id).eq('owner_id',uid).eq('workspace',role).maybeSingle());
  const before=check(await read());if(!before)return;
  if(expectedData&&!same(before.data,expectedData))throw Error('The vehicle changed on another device. Reopen it before removing.');
  const deleted=await request(()=>client.from(V).delete().eq('id',id).eq('owner_id',uid).eq('workspace',role).eq('data',JSON.stringify(before.data)).select('id').maybeSingle()).catch(()=>null);
  if(!deleted?.data||deleted.error){const after=await read();if(after.error||after.data)throw Error('Vehicle removal was not confirmed. Refresh your garage.');}
 };
 return {list,saveVehicle,saveRecord,share,attach,openFile,removeRecord,removeVehicle};
}
