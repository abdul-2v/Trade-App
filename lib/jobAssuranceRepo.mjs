import {assuranceMatches,assuranceReceiptKey,serverAllocatedReceipt} from './jobAssuranceIntelligence.mjs';
import {withRequestDeadline} from './requestDeadline.mjs';
import {makeClientWriteId} from './confirmedWrite.mjs';
import {vaultFileFingerprint,startToolReceipt,clearToolReceipt} from './businessSuiteWorkflows.mjs';
const B='tradarr-finishproof',S='tradarr_scope_changes',H='tradarr_job_handovers',U='tradarr_handover_updates';
const request=(fn)=>withRequestDeadline(fn,12000,'The server did not confirm this request. Check your connection.');
const checked=r=>{if(r.error)throw r.error;return r.data;};
const partyColumn=role=>role==='tradesperson'?'tradesperson_id':'customer_id';
const identity=job=>({job_id:job.id,customer_id:job.customer_id,tradesperson_id:job.accepted_tradesperson_id});
const fail=()=>{throw Error('This job or its assigned participants changed. Refresh and review it first.');};
function filter(q,values){for(const [k,v] of Object.entries(values))q=v===null?q.is(k,null):q.eq(k,v);return q;}
export function jobAssuranceRepository(client,storage,role,uid){
 if(!uid||!['customer','tradesperson'].includes(role))throw Error('Select an active job workspace.');
 const assertOwner=async()=>{const r=await request(()=>client.auth.getUser());if(r.error||r.data?.user?.id!==uid)throw Error('Your account has changed. Reopen this tool.');};
 const job=async(snapshot,statuses)=>{
  await assertOwner();
  const row=checked(await request(()=>client.from('jobs').select('id,customer_id,accepted_tradesperson_id,status').eq('id',snapshot.id).eq(role==='tradesperson'?'accepted_tradesperson_id':'customer_id',uid).maybeSingle()));
  if(!assuranceMatches(row,{id:snapshot.id,customer_id:snapshot.customer_id,accepted_tradesperson_id:snapshot.accepted_tradesperson_id})||(statuses&&!statuses.includes(row.status)))fail();
  return row;
 };
 const getOne=(table,values)=>request(()=>filter(client.from(table).select('*'),values).maybeSingle()).then(checked);
 const getMany=async(table,values)=>{
  const rows=checked(await request(()=>filter(client.from(table).select('*'),values).limit(501)))||[];
  if(rows.length>=501)throw Error('There are too many matching records to confirm this safely. Review the history.');
  return rows;
 };
 const writeAndCheck=async(invoke,read,match)=>{
  const prior=await read();if(match(prior))return prior;
  let failure;
  try{const r=await request(invoke);if(r.error)throw r.error;}catch(e){failure=e;}
  const result=await read().catch(()=>null);
  if(match(result))return result;
  throw failure||Error('The requested change was not confirmed. Refresh and check the exact saved record.');
 };
 const propose=async(snapshot,draft)=>{
  if(role!=='tradesperson')fail();
  await job(snapshot,['accepted','en_route','arrived','in_progress']);
  const fields={...identity(snapshot),...draft};
  return serverAllocatedReceipt({storage,key:assuranceReceiptKey(uid,'scope',fields),readMatching:()=>getMany(S,fields),invoke:()=>client.rpc('tradarr_scope_propose',{p_job_id:snapshot.id,p_title:draft.title,p_details:draft.details,p_amount_delta_pence:draft.amount_delta_pence,p_extra_minutes:draft.extra_minutes})});
 };
 const decide=async(snapshot,proposal,status,note)=>{
  if(status==='withdrawn'?role!=='tradesperson':role!=='customer')fail();
  await job(snapshot);
  const fields={id:proposal.id,...identity(snapshot),title:proposal.title,details:proposal.details,amount_delta_pence:proposal.amount_delta_pence,extra_minutes:proposal.extra_minutes};
  const read=()=>getOne(S,{id:proposal.id,...identity(snapshot)});
  const prior=await read();
  if(!assuranceMatches(prior,fields))fail();
  const expected={...fields,status,customer_note:status==='withdrawn'?null:note||null};
  if(prior.status!=='pending'&&!assuranceMatches(prior,expected))throw Error('This proposal already has a different decision. Refresh it.');
  return writeAndCheck(()=>client.rpc('tradarr_scope_decide',{p_id:proposal.id,p_decision:status,p_customer_note:status==='withdrawn'?'':note}),read,row=>assuranceMatches(row,expected));
 };
 const submit=async(snapshot,draft,files)=>{
  if(role!=='tradesperson')fail();
  await job(snapshot,['completed']);
  if(files.length>3)throw Error('Choose up to three photos.');
  for(const f of files){if(!['image/jpeg','image/png','image/webp'].includes(f.mime)||!(f.bytes instanceof Uint8Array)||!f.bytes.length||f.bytes.length>4194304)throw Error('Each photo must be a supported image no larger than 4 MB.');}
  const values={fingerprint:assuranceReceiptKey(uid,'handover',{...identity(snapshot),...draft,files:files.map(f=>[f.mime,vaultFileFingerprint(f.bytes)])})};
  const id=startToolReceipt(storage,uid,'finishproof',values,makeClientWriteId);
  const paths=files.map((f,i)=>uid+'/'+snapshot.id+'/'+id+'-'+i+'.'+(f.mime==='image/jpeg'?'jpg':f.mime==='image/png'?'png':'webp'));
  const expected={...identity(snapshot),...draft,photo_paths:paths};
  const read=()=>getOne(H,identity(snapshot)),match=row=>assuranceMatches(row,expected);
  const clear=()=>{try{clearToolReceipt(storage,uid,'finishproof',values,id);}catch{/* Retain exact receipt. */}};
  const prior=await read();if(prior){if(!match(prior))throw Error('This job already has another handover. Refresh to review it.');clear();return prior;}
  const bucket=client.storage.from(B);
  for(let i=0;i<files.length;i++){
   await assertOwner();
   const path=paths[i],file=files[i];
   const exists=()=>request(()=>bucket.exists(path));
   const existing=await exists();if(existing.error)throw existing.error;
   if(existing.data===true)continue;
   let failure;
   try{const r=await request(()=>bucket.upload(path,file.bytes,{contentType:file.mime,cacheControl:'3600',upsert:false}));if(r.error)throw r.error;continue;}catch(e){failure=e;}
   const verified=await exists().catch(()=>null);if(verified?.error||verified?.data!==true)throw failure;
  }
  await job(snapshot,['completed']);
  // One immutable handover per job. Reconciliation never deletes photos after an uncertain RPC.
  const row=await writeAndCheck(()=>client.rpc('tradarr_finishproof_submit',{p_job_id:snapshot.id,p_summary:draft.work_summary,p_tested:draft.tested_where_applicable,p_tidy:draft.site_left_tidy,p_briefed:draft.customer_briefed,p_outstanding:draft.outstanding_items,p_aftercare:draft.aftercare_notes,p_photo_paths:paths}),read,match);
  clear();return row;
 };
 const respond=async(snapshot,handover,status,note)=>{
  if(role!=='customer')fail();
  await job(snapshot);
  const fields={id:handover.id,...identity(snapshot)};
  const read=async()=>{
   const row=await getOne(H,fields);if(!row)return null;
   if(row.status===status&&note){
    const notes=await getMany(U,{handover_id:row.id,author_id:uid,body:note,created_at:row.responded_at});
    return {...row,verifiedNote:notes.length===1?note:null};
   }
   return {...row,verifiedNote:note?'':undefined};
  };
  const prior=await read();if(!prior)fail();
  const match=row=>assuranceMatches(row,{...fields,status,...(note?{verifiedNote:note}:{})});
  if(prior.status==='acknowledged'||prior.status===status){if(!match(prior))throw Error('A different response is already recorded. Refresh the handover.');return prior;}
  return writeAndCheck(()=>client.rpc('tradarr_finishproof_respond',{p_id:handover.id,p_decision:status,p_note:note}),read,match);
 };
 const message=async(snapshot,handover,body)=>{
  await job(snapshot);
  const existing=await getOne(H,{id:handover.id,...identity(snapshot)});if(!existing)fail();
  const fields={handover_id:handover.id,author_id:uid,body};
  return serverAllocatedReceipt({storage,key:assuranceReceiptKey(uid,'aftercare',fields),readMatching:()=>getMany(U,fields),invoke:()=>client.rpc('tradarr_finishproof_message',{p_id:handover.id,p_body:body})});
 };
 const photo=async(snapshot,handover,path)=>{
  await job(snapshot);
  const current=await getOne(H,{id:handover.id,...identity(snapshot)});
  if(!current?.photo_paths?.includes(path)||!path.startsWith(snapshot.accepted_tradesperson_id+'/'+snapshot.id+'/'))fail();
  const result=checked(await request(()=>client.storage.from(B).createSignedUrl(path,90)));
  if(!result?.signedUrl)throw Error('Private photo unavailable.');
  return result.signedUrl;
 };
 return {job,propose,decide,submit,respond,message,photo};
}
