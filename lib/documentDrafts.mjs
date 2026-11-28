
import {VERSION,cleanDraftValues} from './professionalDocuments.mjs';
const TABLE='tradarr_document_drafts';
const META='id,workspace_role,template_id,template_version,title,revision,updated_at';
const check=(error)=>{if(error)throw Error(error.message||'Document storage unavailable');};
const assertOwner=async(db,ownerId)=>{const {data,error}=await db.auth.getUser();check(error);if(!data.user||data.user.id!==ownerId)throw Error('Your account changed. Reopen documents.');};
export async function listDrafts(db,ownerId,role){
 const {data,error}=await db.from(TABLE).select(META).eq('owner_id',ownerId).eq('workspace_role',role).order('updated_at',{ascending:false}).order('id',{ascending:false}).limit(100);
 check(error);return data||[];
}
export async function readDraft(db,ownerId,role,id){
 await assertOwner(db,ownerId);
 const {data,error}=await db.from(TABLE).select(META+',payload').eq('owner_id',ownerId).eq('workspace_role',role).eq('id',id).maybeSingle();
 check(error);if(!data)throw Error('This draft is no longer available. Refresh your list.');return data;
}
export async function saveDraft(db,ownerId,role,template,values,prior=null){
 await assertOwner(db,ownerId);
 const payload=cleanDraftValues(template,values),title=(payload.title||'').trim().slice(0,180)||template.title;
 if(prior&&(prior.workspace_role!==role||prior.template_id!==template.id))throw Error('Draft type changed. Save as a new document instead.');
 const body={title,payload,template_version:VERSION};
 const request=prior?db.from(TABLE).update({...body,revision:prior.revision+1}).eq('owner_id',ownerId).eq('workspace_role',role).eq('id',prior.id).eq('revision',prior.revision):
  db.from(TABLE).insert({...body,owner_id:ownerId,workspace_role:role,template_id:template.id});
 const {data,error}=await request.select(META).maybeSingle();
 check(error);
 if(!data)throw Error('Another device changed or deleted this draft. Your edits remain here; reopen the latest draft or save a separate copy.');
 return data;
}
export async function deleteDraft(db,ownerId,role,prior){
 await assertOwner(db,ownerId);
 const {data,error}=await db.from(TABLE).delete().eq('owner_id',ownerId).eq('workspace_role',role).eq('id',prior.id).eq('revision',prior.revision).select('id').maybeSingle();
 check(error);if(!data)throw Error('This draft changed or was deleted. Refresh the list.');
}
