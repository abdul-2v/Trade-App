// Pure, London-local weekly recurring-hour model. No scheduling or date conversion.
export const weeklyDays=[
 {weekday:1,name:'Monday',enabled:true,start:'08:00',end:'18:00'},
 {weekday:2,name:'Tuesday',enabled:true,start:'08:00',end:'18:00'},
 {weekday:3,name:'Wednesday',enabled:true,start:'08:00',end:'18:00'},
 {weekday:4,name:'Thursday',enabled:true,start:'08:00',end:'18:00'},
 {weekday:5,name:'Friday',enabled:true,start:'08:00',end:'18:00'},
 {weekday:6,name:'Saturday',enabled:false,start:'09:00',end:'15:00'},
 {weekday:0,name:'Sunday',enabled:false,start:'09:00',end:'15:00'},
];
export const hourlyQuickTimes=Array.from({length:24},(_,h)=>String(h).padStart(2,'0')+':00');
export function normalizeWorkingTime(value){
 const text=String(value??'').trim().toLowerCase(),m=text.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
 let hour,minute;
 if(m){hour=Number(m[1]);minute=Number(m[2]||0);if(m[3]){if(hour<1||hour>12)return null;hour=hour%12+(m[3]==='pm'?12:0);}}
 else if(/^\d{3,4}$/.test(text)){hour=Number(text.slice(0,-2));minute=Number(text.slice(-2));}
 else return null;
 return hour<=23&&minute<=59?String(hour).padStart(2,'0')+':'+String(minute).padStart(2,'0'):null;
}
export function timeMinutes(value){
 if(typeof value!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return null;
 const [hour,min]=value.split(':').map(Number);return hour*60+min;
}
export function validInterval(start,end){
 const a=timeMinutes(start),b=timeMinutes(end);return a!==null&&b!==null&&b>a;
}
export function scheduleMinutes(days){
 return days.reduce((total,d)=>total+(d.enabled&&validInterval(d.start,d.end)?timeMinutes(d.end)-timeMinutes(d.start):0),0);
}
export function loadWeeklyHours(rows){
 const saved=new Map(rows.map(x=>[Number(x.weekday),x]));
 // Saved partial schedules do not silently show other weekdays as published.
 return weeklyDays.map(d=>{
  const previous=saved.get(d.weekday);
  if(!previous)return {...d,enabled:rows.length?false:d.enabled};
  const start=String(previous.start_local).slice(0,5),end=String(previous.end_local).slice(0,5);
  if(!validInterval(start,end))throw new Error('Saved hours include an unsupported time. Reload before changing your schedule.');
  return {...d,enabled:previous.enabled===true,start,end};
 });
}
export function weeklyPayload(days,baseline,owner,stamp){
 return days.map(d=>{
  let {start,end}=d;
  if(!validInterval(start,end)){
   if(d.enabled)throw new Error(d.name+': choose valid opening and closing times. Closing must be later.');
   // The database time check still applies to closed rows. Preserve the last
   // valid interval so editing then closing a day cannot fail a weekly save.
   const old=baseline.find(x=>x.weekday===d.weekday);
   const fallback=old&&validInterval(old.start,old.end)?old:weeklyDays.find(x=>x.weekday===d.weekday);
   start=fallback?.start??'08:00';end=fallback?.end??'18:00';
  }
  return {weekday:d.weekday,enabled:d.enabled,start_local:start,end_local:end,tradesperson_id:owner,updated_at:stamp};
 });
}
export function matchHours(returned,wanted){
 if(!Array.isArray(returned)||returned.length!==wanted.length)return false;
 const byDay=new Map(returned.map(r=>[r.weekday,r]));
 return byDay.size===wanted.length&&wanted.every(w=>{
  const found=byDay.get(w.weekday);
  return found&&found.enabled===w.enabled&&String(found.start_local).slice(0,5)===w.start_local&&String(found.end_local).slice(0,5)===w.end_local;
 });
}
const signature=day=>JSON.stringify([day.enabled,day.start,day.end]);
export function mergeWeeklyEdits(draft,baseline,current,published=true){
 const changed=[],conflicts=[],merged=[];
 for(const wanted of draft){
  const before=baseline.find(d=>d.weekday===wanted.weekday),latest=current.find(d=>d.weekday===wanted.weekday);
  if(!before||!latest)throw Error('Weekly schedule could not be verified.');
  const changedHere=signature(wanted)!==signature(before),changedElsewhere=signature(latest)!==signature(before);
  if(changedHere&&changedElsewhere&&signature(wanted)!==signature(latest))conflicts.push(wanted.name);
  if(!published||changedHere&&signature(wanted)!==signature(latest)){changed.push(wanted.weekday);merged.push(wanted);}
  else merged.push(latest);
 }
 return {merged,changed,conflicts};
}
export function matchHoursSubset(returned,wanted){
 if(!Array.isArray(returned))return false;
 const byDay=new Map(returned.map(row=>[row.weekday,row]));
 return byDay.size===returned.length&&wanted.every(w=>{const r=byDay.get(w.weekday);return r&&r.enabled===w.enabled&&String(r.start_local).slice(0,5)===w.start_local&&String(r.end_local).slice(0,5)===w.end_local;});
}
export function weeklyCapacity(days,jobMinutes,buffer){
 if(!Number.isInteger(jobMinutes)||jobMinutes<15||jobMinutes>720||!Number.isInteger(buffer)||buffer<0||buffer>120)return null;
 if(days.some(d=>d.enabled&&!validInterval(d.start,d.end)))return null;
 const perDay=days.map(d=>{const minutes=d.enabled?timeMinutes(d.end)-timeMinutes(d.start):0;return {name:d.name,minutes,visits:minutes>=jobMinutes?Math.floor((minutes+buffer)/(jobMinutes+buffer)):0};});
 return {perDay,visits:perDay.reduce((n,d)=>n+d.visits,0),minutes:perDay.reduce((n,d)=>n+d.minutes,0)};
}
