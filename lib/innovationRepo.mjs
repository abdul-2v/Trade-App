import {confirmedWrite,makeClientWriteId} from './confirmedWrite.mjs';
import {cleanPayload,evaluate,recordTitle,uuidLike,innovationById} from './innovation.mjs';
const RECORDS='tradar_innovation_records',INVITES='tradar_innovation_invites',SURPLUS='tradar_innovation_surplus';
const recordSummary='id,owner_id,workspace,kind,title,revision,created_at,updated_at';
const inviteCols='id,record_id,owner_id,expires_at,revoked,claimed_by,response,decision,owner_decision,created_at';
function unpack(result){if(result.error)throw result.error;return result.data;}
export async function listInnovation(db,uid,role){
 const records=unpack(await db.from(RECORDS).select(recordSummary).or('owner_id.neq.'+uid+',workspace.eq.'+role).order('updated_at',{ascending:false}).limit(100));
 const invites=unpack(await db.from(INVITES).select(inviteCols).order('created_at',{ascending:false}).limit(100));
 return {records:records||[],invites:invites||[]};
}
export async function getInnovation(db,uid,role,id){if(!uuidLike(id))throw Error('Invalid record ID.');const r=unpack(await db.from(RECORDS).select('*').eq('id',id).maybeSingle());if(!r||r.owner_id===uid&&r.workspace!==role)throw Error('Record is unavailable.');return r;}
export async function saveInnovation(db,uid,role,id,draft,existing,writeId){
 const cfg=innovationById[id];if(!cfg||cfg.tradeOnly&&role!=='tradesperson')throw Error('Tool unavailable for this account role.');
 const payload=cleanPayload(id,draft);evaluate(id,payload);
 const row={id:existing?.id||writeId||makeClientWriteId(),owner_id:uid,workspace:role,kind:id,title:recordTitle(id,payload),payload};
 const query=()=>db.from(RECORDS).select('*').eq('id',row.id).eq('owner_id',uid).eq('workspace',role).maybeSingle();
 if(existing&&(existing.owner_id!==uid||existing.workspace!==role||existing.kind!==id))throw Error('Shared records are read-only.');
 // Exact revision compare. Lost acknowledgement is resolved against the saved payload.
 const same=(x)=>x?.id===row.id&&x?.owner_id===uid&&x?.workspace===role&&x?.kind===id&&Object.keys(payload).every(k=>x.payload?.[k]===payload[k])&&(!existing||x.revision===existing.revision+1);
 return confirmedWrite({write:()=>existing?db.from(RECORDS).update({title:row.title,payload}).eq('id',row.id).eq('owner_id',uid).eq('workspace',role).eq('revision',existing.revision).select('*').maybeSingle():db.from(RECORDS).insert(row).select('*').single(),verify:query,matches:same});
}
export async function deleteInnovation(db,uid,role,record){if(record.owner_id!==uid||record.workspace!==role)throw Error('Cannot delete a shared record.');return unpack(await db.from(RECORDS).delete().eq('id',record.id).eq('owner_id',uid).eq('workspace',role).eq('revision',record.revision).select('id').single());}
export async function innovationRpc(db,name,args){const names=['invite','claim','respond','revoke','owner_decide','publish','unpublish','request_surplus'];if(!names.includes(name))throw Error('Unknown operation.');return unpack(await db.rpc('tradar_innovation_'+name,args));}
export async function listSurplus(db){return unpack(await db.from(SURPLUS).select('record_id,seller_id,product,quantity,condition,area,price,expires_at,active').eq('active',true).gt('expires_at',new Date().toISOString()).order('expires_at',{ascending:true}).limit(100))||[];}
