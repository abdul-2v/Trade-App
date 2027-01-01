import {civilDocumentDate,offsetDocumentDate} from './documentMoney.mjs';
const clock=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const london=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
// Enumerate possible UK instants and round-trip them, rather than subtracting
// local wall-clock hours. A repeated autumn time has two valid answers.
export function ukTimeOccurrences(date,time){
 if(!civilDocumentDate(date)||!clock(time))return [];
 const utc=Date.parse(date+'T'+time+':00Z');
 const matches=[2,1,0,-1].map(hours=>({hours,t:utc-hours*3600000})).filter(({t})=>{
  const parts=london.formatToParts(new Date(t)),get=type=>parts.find(p=>p.type===type)?.value;
  return [get('year'),get('month'),get('day')].join('-')===date&&[get('hour'),get('minute')].join(':')===time;
 }).sort((a,b)=>a.t-b.t);
 return matches.map(({hours,t},i)=>({instant:new Date(t).toISOString(),occurrence:matches.length===2?(i===0?'first':'second'):null,label:(matches.length===2?(i===0?'First ':'Second '):'')+time+(hours===1?' (BST)':hours===0?' (GMT)':' (UTC'+(hours>=0?'+':'')+hours+')')}));
}
// Inclusive civil date period bounded by actual London midnights, not 24 ×
 // day count. This is a physical elapsed-time bound, never a working-time rule.
export function ukPeriodCapacity(start,end){
 if(!civilDocumentDate(start)||!civilDocumentDate(end)||start>end)return null;
 const from=ukTimeOccurrences(start,'00:00')[0],after=offsetDocumentDate(end,1),to=ukTimeOccurrences(after,'00:00')[0];
 if(!from||!to)return null;
 const minutes=(Date.parse(to.instant)-Date.parse(from.instant))/60000;
 return Number.isSafeInteger(minutes)&&minutes>0?minutes:null;
}
export function calculateTimeEntry({date,start,finish,breakMinutes,overnight,task,startOccurrence,finishOccurrence}){
 if(!civilDocumentDate(date))return {error:'Enter a real work date (YYYY-MM-DD).'};
 const breaks=String(breakMinutes??'').trim(),rest=/^\d{1,4}$/.test(breaks)?Number(breaks):null;
 if(!clock(start)||!clock(finish)||rest===null)return {error:'Enter 24-hour start/finish times (HH:MM) and break minutes (0 if none).'};
 const endDate=overnight?offsetDocumentDate(date,1):date,from=ukTimeOccurrences(date,start),to=ukTimeOccurrences(endDate,finish);
 if(!from.length||!to.length)return {error:'This local UK time does not exist on the clock-change day. Check the actual recorded time.'};
 const chosenFrom=from.length===1?from[0]:from.find(v=>v.occurrence===startOccurrence);
 const chosenTo=to.length===1?to[0]:to.find(v=>v.occurrence===finishOccurrence);
 if(!chosenFrom||!chosenTo)return {error:'This UK clock-change time occurred twice. Choose the first (earlier) or second (later) occurrence.'};
 const elapsed=(Date.parse(chosenTo.instant)-Date.parse(chosenFrom.instant))/60000;
 if(elapsed<=0||elapsed>1440||rest>=elapsed)return {error:'Check finish time, overnight selection and break duration. One entry must cover no more than 24 actual hours.'};
 const description=String(task??'').replace(/\s+/g,' ').trim();
 if(!description||description.length>200)return {error:'Describe the actual task in 1–200 characters.'};
 return {date,start,finish,endDate,breakMinutes:rest,elapsedMinutes:elapsed,netMinutes:elapsed-rest,description,overnight:Boolean(overnight),startInstant:chosenFrom.instant,endInstant:chosenTo.instant,startOccurrence:chosenFrom.occurrence,finishOccurrence:chosenTo.occurrence};
}
const prefix='TRADAR TIME | ';
const clockToken=(time,occurrence)=>time+(occurrence?' ('+occurrence+')':'');
function parseClockToken(value){
 const m=String(value??'').match(/^([0-9]{2}:[0-9]{2})(?: \((first|second)\))?$/);
 return m?{time:m[1],occurrence:m[2]??null}:null;
}
export function appendTimeEntry(value,form){
 const entry=calculateTimeEntry(form);if(entry.error)return entry;
 const previous=typeof value==='string'?value:'';
 const line=prefix+[entry.date,clockToken(entry.start,entry.startOccurrence),clockToken(entry.finish,entry.finishOccurrence),entry.overnight?'next day':'same day',entry.breakMinutes+' min break',entry.netMinutes+' net min',entry.description.replace(/\|/g,'/')].join(' | ');
 if(previous.length+line.length+1>4000)return {error:'This time log is full. Start another timesheet.'};
 const text=previous+(previous&&!previous.endsWith('\n')?'\n':'')+line;
 const summary=timesheetSummary(text);
 if(summary.overlap)return {error:'This entry overlaps another recorded shift. Check start and finish times.'};
 return {value:text,entry};
}
export function timesheetSummary(value,periodStart='',periodEnd=''){
 const lines=String(value??'').split(/\r?\n/).filter(l=>l.trim()),entries=[];let unverified=0,invalidCalculated=0;
 for(const line of lines){
  if(!line.startsWith(prefix)){unverified++;continue;}
  const parts=line.slice(prefix.length).split(' | ');if(parts.length!==7){unverified++;invalidCalculated++;continue;}
  const [date,rawStart,rawFinish,day,breaks,net,task]=parts,start=parseClockToken(rawStart),finish=parseClockToken(rawFinish);
  if(!start||!finish||!/^\d{1,4} min break$/.test(breaks)||!['same day','next day'].includes(day)){unverified++;invalidCalculated++;continue;}
  const entry=calculateTimeEntry({date,start:start.time,finish:finish.time,startOccurrence:start.occurrence,finishOccurrence:finish.occurrence,overnight:day==='next day',breakMinutes:breaks.replace(/ min break$/,''),task});
  if(entry.error||entry.startOccurrence!==start.occurrence||entry.finishOccurrence!==finish.occurrence||net!==entry.netMinutes+' net min'){unverified++;invalidCalculated++;continue;}entries.push(entry);
 }
 const ranges=entries.map(e=>({start:Date.parse(e.startInstant),end:Date.parse(e.endInstant)})).sort((a,b)=>a.start-b.start);
 let overlap=false,last=-Infinity;for(const r of ranges){if(r.start<last)overlap=true;last=Math.max(last,r.end);}
 const hasStart=civilDocumentDate(periodStart),hasEnd=civilDocumentDate(periodEnd);
 const periodInvalid=!!(periodStart&&!hasStart||periodEnd&&!hasEnd||hasStart&&hasEnd&&periodStart>periodEnd);
 // The final day includes all work up to (exclusive) the next midnight.
 const outside=entries.filter(e=>hasStart&&e.date<periodStart||hasEnd&&e.endDate>periodEnd&&!(e.finish==='00:00'&&e.endDate===offsetDocumentDate(periodEnd,1))).length;
 const totalMinutes=entries.reduce((n,e)=>n+e.netMinutes,0);
 return {entries,totalMinutes,hours:Math.round(totalMinutes*100/60)/100,periodMinutes:ukPeriodCapacity(periodStart,periodEnd),unverified,invalidCalculated,overlap,outside,periodInvalid,complete:entries.length>0&&!unverified&&!overlap&&!outside&&!periodInvalid};
}
