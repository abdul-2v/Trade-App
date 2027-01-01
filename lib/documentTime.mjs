import {civilDocumentDate,offsetDocumentDate} from './documentMoney.mjs';
const minutes=s=>typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s)?Number(s.slice(0,2))*60+Number(s.slice(3)):null;
const transition=day=>{const d=new Date(day+'T00:00:00Z'),month=d.getUTCMonth();return (month===2||month===9)&&d.getUTCDay()===0&&d.getUTCDate()+7>31;};
export function calculateTimeEntry({date,start,finish,breakMinutes,overnight,task}){
 if(!civilDocumentDate(date))return {error:'Enter a real work date (YYYY-MM-DD).'};
 const from=minutes(start),to=minutes(finish),breaks=String(breakMinutes??'').trim(),rest=/^\d{1,4}$/.test(breaks)?Number(breaks):null;
 if(from===null||to===null||rest===null)return {error:'Enter 24-hour start/finish times (HH:MM) and break minutes (0 if none).'};
 const endDate=overnight?offsetDocumentDate(date,1):date,elapsed=to-from+(overnight?1440:0);
 if(elapsed<=0||elapsed>1440||rest>=elapsed)return {error:'Check finish time, overnight selection and break duration.'};
 if(transition(date)||transition(endDate))return {error:'This shift touches a UK clock-change day. Enter actual elapsed net hours manually instead.'};
 const description=String(task??'').replace(/\s+/g,' ').trim();
 if(!description||description.length>200)return {error:'Describe the actual task in 1–200 characters.'};
 return {date,start,finish,endDate,breakMinutes:rest,netMinutes:elapsed-rest,description,overnight:Boolean(overnight)};
}
const prefix='TRADAR TIME | ';
export function appendTimeEntry(value,form){
 const entry=calculateTimeEntry(form);if(entry.error)return entry;
 const previous=typeof value==='string'?value:'';
 const line=prefix+[entry.date,entry.start,entry.finish,entry.overnight?'next day':'same day',entry.breakMinutes+' min break',entry.netMinutes+' net min',entry.description.replace(/\|/g,'/')] .join(' | ');
 if(previous.length+line.length+1>4000)return {error:'This time log is full. Start another timesheet.'};
 const text=previous+(previous&&!previous.endsWith('\n')?'\n':'')+line;
 const summary=timesheetSummary(text);
 if(summary.overlap)return {error:'This entry overlaps another recorded shift. Check start and finish times.'};
 return {value:text,entry};
}
export function timesheetSummary(value,periodStart='',periodEnd=''){
 const lines=String(value??'').split(/\r?\n/).filter(l=>l.trim()),entries=[];let unverified=0;
 for(const line of lines){
  if(!line.startsWith(prefix)){unverified++;continue;}
  const parts=line.slice(prefix.length).split(' | ');if(parts.length!==7){unverified++;continue;}
  const [date,start,finish,day,breaks,net,task]=parts,entry=calculateTimeEntry({date,start,finish,overnight:day==='next day',breakMinutes:breaks.replace(/ min break$/,''),task});
  if(entry.error||!['same day','next day'].includes(day)||net!==entry.netMinutes+' net min'){unverified++;continue;}entries.push(entry);
 }
 const ranges=entries.map(e=>({start:Date.parse(e.date+'T'+e.start+':00Z'),end:Date.parse(e.endDate+'T'+e.finish+':00Z')})).sort((a,b)=>a.start-b.start);
 let overlap=false,last=-Infinity;for(const r of ranges){if(r.start<last)overlap=true;last=Math.max(last,r.end);}
 const outside=entries.filter(e=>civilDocumentDate(periodStart)&&e.date<periodStart||civilDocumentDate(periodEnd)&&e.endDate>periodEnd).length;
 const totalMinutes=entries.reduce((n,e)=>n+e.netMinutes,0);
 return {entries,totalMinutes,hours:Math.round(totalMinutes*100/60)/100,unverified,overlap,outside,complete:entries.length>0&&!unverified&&!overlap&&!outside};
}
