import {validateVehicle,validateRecord,recordText} from './automotive.mjs';
const V='tradarr_auto_vehicles',R='tradarr_auto_records',P='tradarr_auto_reports',B='tradarr-vehicle-files';
const check=r=>{if(r.error)throw Error(r.error.message||'Could not complete this request.');return r.data;};
export function automotiveRepository(client,role){
 if(!client)throw Error('Sign in to your Tradar account to save vehicle records.');
 if(!['mechanic','customer'].includes(role))throw Error('Invalid automotive workspace.');
 const user=async(expected)=>{const r=await client.auth.getUser();if(r.error||!r.data.user)throw Error('Sign in to use your garage.');if(expected&&r.data.user.id!==expected)throw Error('Your account changed. Refresh before saving.');return r.data.user.id;};
 const list=async()=>{const uid=await user(),column=role==='mechanic'?'accepted_tradesperson_id':'customer_id';
  const [v,r,shared,j,u]=await Promise.all([
   client.from(V).select('*').eq('owner_id',uid).eq('workspace',role).order('created_at',{ascending:false}).limit(500),
   client.from(R).select('*').eq('owner_id',uid).eq('workspace',role).order('created_at',{ascending:false}).limit(1000),
   client.from(P).select('*').or('sender_id.eq.'+uid+',recipient_id.eq.'+uid).order('created_at',{ascending:false}).limit(500),
   client.from('jobs').select('id,trade,issue,status,customer_id,accepted_tradesperson_id').eq(column,uid).ilike('trade','mechanic').not('accepted_tradesperson_id','is',null).limit(200),
   client.from('urgent_requests').select('id,trade,issue,status,customer_id,accepted_tradesperson_id').eq(column,uid).ilike('trade','mechanic').not('accepted_tradesperson_id','is',null).limit(200)
  ]);
  await user(uid);return {uid,vehicles:check(v),records:check(r),reports:check(shared),jobs:[...check(j).map(x=>({...x,type:'job'})),...check(u).map(x=>({...x,type:'urgent'}))].filter(x=>x.customer_id!==x.accepted_tradesperson_id)};
 };
 const saveVehicle=async(data,id,expectedOwner,expectedData)=>{const uid=await user(expectedOwner);data=validateVehicle(data);let q=id?client.from(V).update({data}).eq('id',id).eq('owner_id',uid).eq('workspace',role):client.from(V).insert({owner_id:uid,workspace:role,data});if(id&&expectedData)q=q.eq('data',JSON.stringify(expectedData));const saved=check(await q.select('*').maybeSingle());if(!saved)throw Error('This vehicle changed on another device. Reopen it before saving.');return saved;};
 const saveRecord=async(def,vehicleId,data,id,expectedOwner,expectedData)=>{const uid=await user(expectedOwner);validateRecord(def,data);let q=id?client.from(R).update({data}).eq('id',id).eq('owner_id',uid).eq('workspace',role).eq('vehicle_id',vehicleId).eq('kind',def.id):client.from(R).insert({owner_id:uid,workspace:role,vehicle_id:vehicleId,kind:def.id,title:def.title,data});if(id&&expectedData)q=q.eq('data',JSON.stringify(expectedData));const saved=check(await q.select('*').maybeSingle());if(!saved)throw Error('This record changed on another device. Reopen it before saving.');return saved;};
 const share=async(def,vehicle,data,job,expectedOwner)=>{const uid=await user(expectedOwner);if((role==='mechanic'?job.accepted_tradesperson_id:job.customer_id)!==uid)throw Error('Choose an assigned mechanic job.');const recipient=job.customer_id===uid?job.accepted_tradesperson_id:job.customer_id;if(!recipient||recipient===uid)throw Error('Choose an assigned mechanic job.');validateRecord(def,data);return check(await client.from(P).insert({sender_id:uid,recipient_id:recipient,job_id:job.id,job_type:job.type,title:def.title,body:recordText(def,vehicle,data)}).select('*').single());};
 const attach=async(record,file,expectedOwner)=>{const uid=await user(expectedOwner);if(record.owner_id!==uid)throw Error('Only the record owner may attach files.');const allowed=['image/jpeg','image/png','image/webp','application/pdf'];if(!allowed.includes(file.type))throw Error('Choose a JPG, PNG, WebP or PDF.');if(file.size>10*1024*1024)throw Error('Files must be 10 MB or smaller.');
  const latest=check(await client.from(R).select('*').eq('id',record.id).eq('owner_id',uid).eq('workspace',role).single());
  const prev=latest.attachments||[];if(prev.length>=8)throw Error('A record can hold up to eight files.');
  const path=uid+'/'+record.id+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,12)+(file.type==='application/pdf'?'.pdf':file.type==='image/png'?'.png':file.type==='image/webp'?'.webp':'.jpg');
  check(await client.storage.from(B).upload(path,file.body,{contentType:file.type,upsert:false}));
  try{return check(await client.from(R).update({attachments:[...prev,{path,name:String(file.name||'File').slice(0,160),type:file.type}]}).eq('id',record.id).eq('owner_id',uid).eq('workspace',role).eq('attachments',JSON.stringify(prev)).select('*').single());}catch(e){await client.storage.from(B).remove([path]);throw e;}
 };
 const openFile=async (path,expectedOwner)=>{const uid=await user(expectedOwner);if(!path.startsWith(uid+'/'))throw Error('File access denied.');return check(await client.storage.from(B).createSignedUrl(path,60)).signedUrl;};
 const removeRecord=async (record,expectedOwner)=>{const uid=await user(expectedOwner);
  // Confirm the exact row was deleted before touching its private files.
  // A concurrent update or failed delete must not break existing attachments.
  const deleted=check(await client.from(R).delete().eq('id',record.id).eq('owner_id',uid).eq('workspace',role).eq('data',JSON.stringify(record.data)).eq('attachments',JSON.stringify(record.attachments||[])).select('id,attachments').maybeSingle());
  if(!deleted)throw Error('This record changed on another device. Refresh before deleting.');
  const paths=(deleted.attachments||[]).map(a=>a.path).filter(p=>typeof p==='string'&&p.startsWith(uid+'/'));
  try{if(paths.length)check(await client.storage.from(B).remove(paths));return {cleanupConfirmed:true};}catch{return {cleanupConfirmed:false};}
 };
 const removeVehicle=async (id,expectedOwner)=>{const uid=await user(expectedOwner);const records=check(await client.from(R).select('id').eq('vehicle_id',id).eq('owner_id',uid).eq('workspace',role).limit(1));if(records.length)throw Error('Remove this vehicle’s records first.');const deleted=check(await client.from(V).delete().eq('id',id).eq('owner_id',uid).eq('workspace',role).select('id').maybeSingle());if(!deleted)throw Error('This vehicle was already removed. Refresh your garage.');};
 return {list,saveVehicle,saveRecord,share,attach,openFile,removeRecord,removeVehicle};
}
