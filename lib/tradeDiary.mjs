import {confirmedWrite,makeClientWriteId,sameInstant} from './confirmedWrite.mjs';

const normalized=value=>value??null;
export function samePrivateAppointment(row,expected){
 return !!row&&row.id===expected.id&&row.tradesperson_id===expected.tradesperson_id
  &&!row.job_id&&!row.grid_request_id&&row.status===expected.status
  &&row.title===expected.title&&normalized(row.customer_id)===normalized(expected.customer_id)
  &&normalized(row.customer_name)===normalized(expected.customer_name)
  &&normalized(row.address)===normalized(expected.address)&&normalized(row.notes)===normalized(expected.notes)
  &&sameInstant(row.starts_at,expected.starts_at)&&sameInstant(row.ends_at,expected.ends_at);
}
function draftKey(draft){
 return JSON.stringify([draft.tradesperson_id,draft.customer_id,draft.customer_name,draft.title,draft.address,draft.notes,
  draft.starts_at,draft.ends_at,draft.status]);
}
export function createDiaryAttempts(){
 const ids=new Map();
 return {
  previous:(draft)=>ids.get(draftKey(draft)),
  prepare(draft){
   const key=draftKey(draft);
   const previous=ids.get(key);
   const id=previous??makeClientWriteId();
   ids.set(key,id);
   return {attempt:{...draft,id},checkFirst:previous!==undefined};
  },
  forget(draft){ids.delete(draftKey(draft));},
 };
}
export async function confirmDiaryBooking({attempt,checkFirst,read,write}){
 const matches=row=>samePrivateAppointment(row,attempt);
 if(checkFirst){
  const prior=await Promise.resolve().then(read).catch(()=>null);
  if(prior&&!prior.error&&matches(prior.data))return prior.data;
 }
 return confirmedWrite({write,verify:read,matches});
}

export function shiftDiaryDay(day,offset){
 const date=new Date(day+'T12:00:00Z');
 date.setUTCDate(date.getUTCDate()+offset);
 return date.toISOString().slice(0,10);
}
export function diaryWeek(day){
 const weekday=new Date(day+'T12:00:00Z').getUTCDay();
 const monday=shiftDiaryDay(day,-(weekday+6)%7);
 return Array.from({length:7},(_,index)=>shiftDiaryDay(monday,index));
}
export function appointmentsInDay(items,start,end){
 const floor=Date.parse(start),ceiling=Date.parse(end);
 return items.filter(item=>Date.parse(item.starts_at)<ceiling&&Date.parse(item.ends_at)>floor);
}

// Work-window proposals only. Caller must supply exact day-scoped reads of
// scheduled appointments, published Grid slots and saved weekly hours.
export function recommendDiaryStarts({day,duration,buffer,workingHours,appointments,gridSlots,excludeId,now=Date.now()},toISO){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isInteger(duration)||duration<15||duration>720||![0,15,30,60].includes(buffer)||!workingHours?.enabled)return [];
 const open=Date.parse(toISO(day,String(workingHours.start_local).slice(0,5))),close=Date.parse(toISO(day,String(workingHours.end_local).slice(0,5)));
 if(!Number.isFinite(open)||!Number.isFinite(close)||close<=open)return [];
 const busy=[],pad=buffer*60000;
 for(const a of [...appointments.filter(x=>x.status==='scheduled'&&x.id!==excludeId),...gridSlots.filter(x=>['open','paused','booked'].includes(x.status))]){
  const start=Date.parse(a.starts_at),end=Date.parse(a.ends_at);if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)return [];
  busy.push([start-pad,end+pad]);
 }
 const proposals=[];
 for(let hour=0;hour<24;hour++){
  const time=String(hour).padStart(2,'0')+':00',iso=toISO(day,time),start=Date.parse(iso),end=start+duration*60000;
  if(!iso||!Number.isFinite(start)||start<open||end>close||start<now+5*60000||busy.some(([a,b])=>start<b&&end>a))continue;
  proposals.push({time,start:iso,end:new Date(end).toISOString()});if(proposals.length>=12)break;
 }
 return proposals;
}
