import {ukDayWindow} from './nextWorkflows.mjs';
// Read exact overlapping appointments for one UK civil day, not a global
// workspace cap. End is exclusive and overnight visits are included.
export async function loadSmartDay(db,now=new Date(),expectedOwner){
 const window=ukDayWindow(now);if(!window)throw Error('Could not determine the UK diary date.');
 const auth=await db.auth.getUser(),owner=auth.data?.user?.id;
 if(auth.error||!owner||expectedOwner&&owner!==expectedOwner)throw Error('Sign in to review your diary.');
 const result=await db.from('trade_appointments').select('id,tradesperson_id,status,title,starts_at,ends_at,address',{count:'exact'}).eq('tradesperson_id',owner).eq('status','scheduled').lt('starts_at',window.end).gt('ends_at',window.start).order('starts_at',{ascending:true}).order('id',{ascending:true}).limit(501);
 const after=await db.auth.getUser();
 if(result.error||after.error||after.data?.user?.id!==owner)throw Error('Could not verify your current diary.');
 const records=Array.isArray(result.data)?result.data:[];
 if(!Number.isSafeInteger(result.count)||records.length!==result.count||result.count>500||records.some(r=>r.tradesperson_id!==owner||r.status!=='scheduled'||!(Date.parse(r.starts_at)<Date.parse(window.end)&&Date.parse(r.ends_at)>Date.parse(window.start))))throw Error('Diary coverage is incomplete. Open the diary to review appointments.');
 return {owner,window,records};
}
