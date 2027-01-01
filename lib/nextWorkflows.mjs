import {invoiceLedger,recordPence} from './invoiceLedger.mjs';
import {documentPricePence,documentQuantity,linePence,documentPercentPence} from './documentMoney.mjs';
// Shared deterministic calculations. Only caller-authorised, real records enter here.
const rows=x=>Array.isArray(x)?x:[];
const str=x=>typeof x==='string'?x.trim():'';
const key=x=>str(x).toLowerCase().replace(/\s+/g,' ');
const validMoney=x=>x!==null&&x!==undefined&&typeof x!=='boolean'&&String(x).trim()!==''&&Number.isFinite(Number(x))&&Number(x)>=0&&Number(x)<=1000000;
const pence=x=>validMoney(x)?Math.round(Number(x)*100):null;
export function ukDate(value=new Date()){
 if(value===null||value===''||typeof value==='boolean')return '';
 const d=new Date(value);if(!Number.isFinite(d.getTime()))return '';
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k)?.value).join('-');
}
export const money=x=>Number.isFinite(x)?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(x):'Not recorded';
const validDay=x=>{const v=str(x);if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const t=new Date(v+'T00:00:00Z');return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===v;};
const day=x=>!str(x)?'':/^\d{4}-\d{2}-\d{2}$/.test(str(x))?(validDay(x)?str(x):''):ukDate(x);
export function outstanding(invoices,payments=[]){
 return invoiceLedger(invoices,payments).filter(r=>!r.review&&r.remainingPence>0).map(r=>({...r.invoice,balance:r.remainingPence/100}));
}
export function invoiceReviewCount(invoices,payments=[]){return invoiceLedger(invoices,payments).filter(r=>r.review).length;}
// UK civil-midnight boundaries preserve the 23/25-hour clock-change days.
export function ukDayWindow(now=new Date()){
 const today=ukDate(now);if(!validDay(today))return null;
 const tomorrow=addDays(today,1),fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 const midnight=day=>{
  const utc=Date.parse(day+'T00:00:00Z');
  return [utc-3600000,utc].find(t=>ukDate(t)===day&&fmt.format(t)==='00:00');
 };
 const start=midnight(today),end=midnight(tomorrow);
 return Number.isFinite(start)&&Number.isFinite(end)&&end>start?{today,start:new Date(start).toISOString(),end:new Date(end).toISOString(),minutes:(end-start)/60000}:null;
}
export function smartDay({appointments=[],invoices=[],payments=[],kits=[],travelAllowance=0},now=new Date()){
 const window=ukDayWindow(now),today=window?.today||'',dayStart=Date.parse(window?.start),dayEnd=Date.parse(window?.end);
 const allowance=Number.isInteger(travelAllowance)&&travelAllowance>=0&&travelAllowance<=240?travelAllowance:0;
 const known=new Map(),invalid=new Set(),conflicting=new Set();let anonymous=0;
 for(const a of rows(appointments)){
  if(a?.status!=='scheduled')continue;
  const start=Date.parse(a.starts_at||a.when),end=Date.parse(a.ends_at||a.endsAt),id=str(a.id);
  if(!/^[A-Za-z0-9_-]{1,100}$/.test(id)||!Number.isFinite(start)||!Number.isFinite(end)||end<=start){invalid.add(id||'missing-'+(++anonymous));continue;}
  // Half-open overlap: an appointment ending at midnight isn't in the new day.
  if(!(start<dayEnd&&end>dayStart))continue;
  const sig=JSON.stringify([start,end,str(a.title),str(a.address)]),prior=known.get(id);
  if(prior&&prior.sig!==sig){conflicting.add(id);continue;}if(!prior)known.set(id,{sig,a,start,end});
 }
 const visits=[...known.entries()].filter(([id])=>!invalid.has(id)&&!conflicting.has(id)).map(([,v])=>({...v.a,dayStart:new Date(Math.max(dayStart,v.start)).toISOString(),dayEnd:new Date(Math.min(dayEnd,v.end)).toISOString(),continuesFromPreviousDay:v.start<dayStart,continuesIntoNextDay:v.end>dayEnd})).sort((a,b)=>Date.parse(a.dayStart)-Date.parse(b.dayStart)||Date.parse(a.dayEnd)-Date.parse(b.dayEnd)||a.id.localeCompare(b.id));
 const scheduleReviewCount=invalid.size+conflicting.size, scheduleComplete=!!window&&scheduleReviewCount===0;
 const gaps=[],overlaps=[],tightTransitions=[];let last=null,booked=0;
 if(scheduleComplete)for(const v of visits){const start=Date.parse(v.dayStart),end=Date.parse(v.dayEnd);
  if(last!==null&&start<last)overlaps.push({id:v.id,title:str(v.title)||'Appointment',minutes:Math.ceil((Math.min(last,end)-start)/60000)});
  booked+=Math.max(0,end-Math.max(start,last??start));
  if(last!==null&&start>=last){const minutes=Math.floor((start-last)/60000),gap={start:new Date(last).toISOString(),end:new Date(start).toISOString(),minutes,availableMinutes:Math.max(0,minutes-allowance),shortfallMinutes:Math.max(0,allowance-minutes),nextTitle:str(v.title)||'Appointment'};
   if(minutes>=30)gaps.push(gap);if(gap.shortfallMinutes>0)tightTransitions.push(gap);
  }
  last=Math.max(last??end,end);
 }
 const suppliers=new Map();let unknown=0;let count=0;
 for(const k of rows(kits))for(const item of rows(k.items))if(!item.done){count++;if(!str(item.merchant)){unknown++;continue;}const name=str(item.merchant);suppliers.set(name,(suppliers.get(name)||0)+1);}
 const due=outstanding(invoices,payments);
 return {today,visits,gaps,overlaps,tightTransitions,travelAllowance:allowance,scheduleReviewCount,scheduleComplete,dayMinutes:window?.minutes??null,bookedMinutes:scheduleComplete?Math.round(booked/60000):null,invoiceReviewCount:invoiceReviewCount(invoices,payments),collectionStops:[...suppliers].map(([name,count])=>({name,count})),unassignedMaterials:unknown,openMaterials:count,outstanding:due.reduce((n,i)=>n+Math.round(i.balance*100),0)/100};
}
export function followUps({invoices=[],payments=[],quotes=[],reminders=[],credentials=[],appointments=[]},now=new Date()){
 const today=ukDate(now),horizon=addDays(today,30);
 const items=[];
 for(const i of outstanding(invoices,payments))if(day(i.due_date)&&day(i.due_date)<=today)items.push({id:'i:'+i.id,kind:'Invoice due',title:'Invoice '+(i.invoice_no??''),detail:money(i.balance)+' outstanding',date:day(i.due_date),route:'invoices'});
 for(const q of rows(quotes))if(q.status==='sent'&&day(q.valid_until)&&day(q.valid_until)<=horizon)items.push({id:'q:'+q.id,kind:'Quotation follow-up',title:str(q.title)||'Quotation',detail:'Check whether a response is needed',date:day(q.valid_until),route:'quotes'});
 for(const r of rows(reminders))if(r.status!=='done'&&r.status!=='completed'&&r.status!=='cancelled'&&!r.done&&day(r.due_on||r.dueOn)&&day(r.due_on||r.dueOn)<=horizon)items.push({id:'r:'+r.id,kind:'Service reminder',title:str(r.title),detail:'Review before contacting the customer',date:day(r.due_on||r.dueOn),route:'reminders'});
 for(const c of rows(credentials))if(day(c.valid_until)&&day(c.valid_until)<=horizon)items.push({id:'c:'+c.id,kind:'Credential expiry',title:str(c.kind)||'Credential',detail:'Check renewal requirements',date:day(c.valid_until),route:'credentials'});
 for(const a of rows(appointments))if(a.status==='scheduled'&&day(a.starts_at||a.when)===today)items.push({id:'a:'+a.id,kind:'Appointment today',title:str(a.title)||'Appointment',detail:'Review visit and confirmation',date:today,route:'bookings'});
 return items.sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
}
export function typicalDurations(appointments){
 const g=new Map();for(const a of rows(appointments)){if(a.status!=='completed')continue;const title=str(a.title),start=Date.parse(a.starts_at||a.when),end=Date.parse(a.ends_at||a.endsAt),minutes=(end-start)/60000;
 if(!title||!Number.isFinite(minutes)||minutes<5||minutes>1440)continue;const k=key(title);const x=g.get(k)||{title,minutes:[]};x.minutes.push(minutes);g.set(k,x);}
 return [...g.values()].filter(x=>x.minutes.length>=2).map(x=>{const v=x.minutes.sort((a,b)=>a-b),m=Math.floor(v.length/2);return {title:x.title,count:v.length,minutes:Math.round(v.length%2?v[m]:(v[m-1]+v[m])/2)};}).sort((a,b)=>b.count-a.count);
}
export function searchRecords(data,query){
 const q=key(query);if(q.length<2)return [];
 const sources=[
 ['jobs','Job','jobs',x=>x.issue||x.title,x=>x.trade||x.status],
 ['customers','Customer','customers',x=>x.name,x=>x.email||x.address],
 ['invoices','Invoice','invoices',x=>'Invoice '+(x.invoice_no??x.invoiceNo??''),x=>[x.customer_name||x.customer,x.description,x.status].filter(Boolean).join(' · ')],
 ['quotes','Quote','quotes',x=>x.title||'Quotation',x=>x.customer_name||x.customer],
 ['documents','Document','documents',x=>x.label,x=>x.category],
 ['appointments','Appointment','bookings',x=>x.title,x=>x.address],
 ['kits','Material list','materials',x=>x.name,x=>x.job_address]
 ];
 return sources.flatMap(([k,kind,route,title,detail])=>rows(data[k]).map(x=>({id:k+':'+x.id,kind,route,title:str(title(x)),detail:str(detail(x))}))).filter(x=>key(x.title+' '+x.detail+' '+x.kind).includes(q)).slice(0,60);
}
const addDays=(date,n)=>{const d=new Date(date+'T00:00:00Z');if(!Number.isFinite(d.getTime()))return '';d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const homeDayDifference=(a,b)=>(Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000;
function classifyHomeRows(records,now){
 const today=ukDate(now),valid=new Map(),conflicts=new Set();
 for(const r of rows(records)){
  if(!r||!str(r.id))continue;
  const id=r.id,sig=JSON.stringify([r.property_id,r.title,r.category,r.completed_on,r.next_due]);
  if(valid.has(id)){if(valid.get(id).sig!==sig)conflicts.add(id);}else valid.set(id,{sig,r});
 }
 return [...valid.values()].map(({r})=>{
  const warranty=r.category==='warranty',due=str(r.next_due),completed=str(r.completed_on);
  const requiredDue=warranty||['service','inspection'].includes(r.category);
  let dueKind,reason='',daysUntil=null;
  if(conflicts.has(r.id)){dueKind='invalid';reason='Conflicting record copies; review the original.';}
  else if(due&&!validDay(due)){dueKind='invalid';reason='Recorded date is invalid.';}
  else if(completed&&(!validDay(completed)||completed>today)){dueKind='invalid';reason='Review the recorded completion date.';}
  else if(due&&completed&&due<completed){dueKind='invalid';reason='Recorded due date precedes completion.';}
  else if(!due){dueKind=requiredDue?'missing':'optional';reason=warranty?'Expiry not recorded':requiredDue?'Next maintenance date not recorded':'No follow-up date requested';}
  else{daysUntil=homeDayDifference(due,today);dueKind=daysUntil<0?'overdue':daysUntil===0?'today':daysUntil<=(warranty?30:90)?'soon':'later';}
  const labels=warranty?{overdue:'Recorded expiry passed',today:'Recorded expiry today',soon:'Recorded expiry within 30 days',later:'Recorded expiry later'}:{overdue:'Overdue',today:'Due today',soon:'Upcoming',later:'Later'};
  return {...r,dueKind,daysUntil,dueState:reason||labels[dueKind]};
 });
}
const homeSort=(a,b)=>{const rank={overdue:0,today:1,soon:2,later:3,missing:4,invalid:5,optional:6};return rank[a.dueKind]-rank[b.dueKind]||String(a.next_due??'').localeCompare(String(b.next_due??''))||String(a.id).localeCompare(String(b.id));};
export function healthRecords(records,now=new Date()){
 return classifyHomeRows(records,now).filter(r=>r.category!=='warranty'&&['overdue','today','soon'].includes(r.dueKind)).sort(homeSort);
}
export function warrantyRecords(records,now=new Date()){
 return classifyHomeRows(records,now).filter(r=>r.category==='warranty').sort(homeSort);
}
export function homeReviewSummary(records,now=new Date()){
 const classified=classifyHomeRows(records,now),maintenanceAll=classified.filter(r=>r.category!=='warranty'&&r.dueKind!=='optional').sort(homeSort);
 const maintenance=maintenanceAll.filter(r=>['overdue','today','soon'].includes(r.dueKind)),maintenanceReview=maintenanceAll.filter(r=>['missing','invalid'].includes(r.dueKind));
 const warranty=classified.filter(r=>r.category==='warranty').sort(homeSort);
 return {maintenance,maintenanceAll,maintenanceReview,warranty,optionalMaintenance:classified.filter(r=>r.category!=='warranty'&&r.dueKind==='optional').length,missingMaintenance:maintenanceReview.length,overdue:maintenance.filter(r=>r.dueKind==='overdue').length,missingWarranty:warranty.filter(r=>['missing','invalid'].includes(r.dueKind)).length,expiredWarranty:warranty.filter(r=>r.dueKind==='overdue').length,expiringWarranty:warranty.filter(r=>['today','soon'].includes(r.dueKind)).length};
}
export function homeReminderEvents(records,kind,now=new Date()){
 if(!['homeHealth','warranties'].includes(kind))return [];
 return classifyHomeRows(records,now).filter(r=>(r.category==='warranty')===(kind==='warranties')&&Number.isInteger(r.daysUntil)&&r.daysUntil>=0&&r.daysUntil<=90&&/^[A-Za-z0-9_-]{1,100}$/.test(r.id)).sort(homeSort).map(r=>({id:r.id,date:r.next_due,title:(r.category==='warranty'?'Review recorded warranty expiry: ':'Recorded home maintenance due: ')+(str(r.title)||'Home record')}));
}
// All-day RFC 5545 dates are civil dates, not UTC midnight timestamps.
// No address, property label or notes are copied to the user's export.
export function homeReminderICS(events,now=new Date()){
 const stamp=new Date(now).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 const escape=x=>str(x).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'');
 const fold=line=>{let out='',part='',bytes=0;for(const ch of line){const n=ch.codePointAt(0),w=n<=127?1:n<=2047?2:n<=65535?3:4;if(bytes+w>75){out+=part+'\r\n';part=' ';bytes=1;}part+=ch;bytes+=w;}return out+part;};
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tradar//Home reminders//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'];const seen=new Set();
 for(const r of rows(events)){
  if(!validDay(r.date)||!/^[A-Za-z0-9_-]{1,100}$/.test(r.id)||seen.has(r.id))continue;
  seen.add(r.id);lines.push('BEGIN:VEVENT','UID:home-'+r.id+'@tradar.local','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+r.date.replace(/-/g,''),'DTEND;VALUE=DATE:'+addDays(r.date,1).replace(/-/g,''),'SUMMARY:'+escape(str(r.title).slice(0,200)),'TRANSP:TRANSPARENT','END:VEVENT');
 }
 lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
}
const proposalJobKey=p=>Boolean(p?.job_id)===Boolean(p?.urgent_request_id)?null:p.job_id?'job:'+p.job_id:'urgent:'+p.urgent_request_id;
// Compare only exact, reconciled prices from delivered snapshots. Never infer
// missing line prices, VAT, quantities, or discounts from a displayed total.
const quotePence=x=>documentPricePence(x,999999999999);
const quoteMoney=x=>{const p=quotePence(x);return p===null?null:p/100;};
const quoteRate=x=>documentPricePence(x,10000);
export function quoteComparison(proposals,selectedId){
 const chosen=rows(proposals).find(p=>p.id===selectedId);if(!chosen)return [];
 const group=proposalJobKey(chosen);const same=p=>p.id===chosen.id||!!group&&proposalJobKey(p)===group;
 return rows(proposals).filter(same).map(p=>{
  const d=p.document||{},rate=quoteRate(d.vat_rate);
  const items=rows(d.items).map(x=>{
   const quantity=documentQuantity(x?.quantity),unitPricePence=documentPricePence(x?.unit_price),unit_price=unitPricePence===null?null:unitPricePence/100,description=str(x?.description),unit=str(x?.unit);
   const line=quantity!==null&&unit_price!==null?linePence({quantity,unit_price}):null;
   return {description,kind:str(x?.kind),quantity,unit,unit_price,lineTotal:Number.isSafeInteger(line)&&line>=0&&line<=999999999999?line/100:null};
  });
  return {id:p.id,quoteId:p.quote_id||null,title:str(d.business_name)||'Business',job:str(d.title),total:quoteMoney(d.total),subtotal:quoteMoney(d.subtotal),vat:quoteMoney(d.vat_amount),vatRate:rate===null?null:rate/100,includes:str(d.scope_included),excludes:str(d.scope_excluded),duration:str(d.estimated_duration),deposit:quoteRate(d.deposit_percent)===null?null:quoteRate(d.deposit_percent)/100,validUntil:str(d.valid_until),decision:p.decision,terms:str(d.payment_terms),warranty:str(d.warranty||d.guarantee),extras:rows(d.optional_extras).length,items};
 });
}
export function quoteComparisonInsights(proposals,selectedId,now=new Date()){
 const quotes=quoteComparison(proposals,selectedId),today=ukDate(now);
 const identifiers=quotes.map(q=>q.id),quoteIds=quotes.map(q=>q.quoteId).filter(Boolean);
 const duplicated=identifiers.some(id=>!id)||new Set(identifiers).size!==identifiers.length||new Set(quoteIds).size!==quoteIds.length;
 const evaluated=quotes.map(q=>{const issues=[];
  const total=quotePence(q.total),vat=quotePence(q.vat),subtotal=quotePence(q.subtotal),rate=quoteRate(q.vatRate);
  const completeItems=q.items.length>0&&q.items.every(i=>i.description&&i.quantity!==null&&i.unit_price!==null&&i.lineTotal!==null&&i.unit);
  const itemSum=completeItems?q.items.reduce((sum,i)=>sum+quotePence(i.lineTotal),0):null;
  const safeSum=Number.isSafeInteger(itemSum)&&itemSum>=0&&itemSum<=999999999999?itemSum:null;
  const expectedVat=subtotal!==null&&rate!==null?documentPercentPence(subtotal,rate):null;
  const reconciled=total!==null&&subtotal!==null&&vat!==null&&safeSum!==null&&expectedVat!==null&&safeSum===subtotal&&subtotal+vat===total&&expectedVat===vat;
  if(total===null||vat===null||subtotal===null||rate===null)issues.push('Confirm the subtotal, VAT rate, VAT amount and final total.');
  else if(!reconciled&&completeItems)issues.push('Recorded totals do not reconcile with the item prices and VAT. Ask for a corrected or explained quote.');
  if(!q.includes)issues.push('Included scope is missing.');if(!q.excludes)issues.push('Exclusions are not stated.');
  if(!completeItems)issues.push('Confirm all item descriptions, quantities, units and pricing.');
  if(q.extras)issues.push('Review optional extras in the original proposal.');
  if(q.deposit===null||!q.terms)issues.push('Confirm deposit and payment stages.');
  if(!q.duration)issues.push('Confirm the expected duration.');if(!q.warranty)issues.push('Confirm any applicable warranty or guarantee.');
  const hasValidity=validDay(q.validUntil),expired=hasValidity&&q.validUntil<today;if(expired)issues.push('Recorded validity date has passed.');else if(!hasValidity)issues.push('Confirm when the quote expires.');
  if(duplicated)issues.push('Duplicate quote records require review.');
  const comparable=!duplicated&&['pending','accepted'].includes(q.decision)&&hasValidity&&!expired&&reconciled&&q.includes&&q.excludes&&!q.extras;
  const signature=JSON.stringify([key(q.includes),key(q.excludes),q.items.map(i=>JSON.stringify([key(i.kind),key(i.description),i.quantity,key(i.unit)])).sort()]);
  const deposit=total!==null&&q.deposit!==null?documentPercentPence(total,quoteRate(q.deposit)):null;
  return {...q,issues,comparable:!!comparable,signature,reconciled,itemSubtotal:safeSum===null?null:safeSum/100,illustrativeDeposit:reconciled&&deposit!==null?deposit/100:null};});
 if(evaluated.length<2||evaluated.some(q=>!q.comparable||q.signature!==evaluated[0]?.signature))return {quotes:evaluated,spread:null,lowest:[],message:'Do not rank these quotes by price yet: confirm matching scope, reconciled item prices, VAT, extras and validity.'};
 const amounts=evaluated.map(q=>quotePence(q.total));const min=Math.min(...amounts),max=Math.max(...amounts);
 return {quotes:evaluated,spread:(max-min)/100,lowest:evaluated.filter(q=>quotePence(q.total)===min).map(q=>q.title),message:'Recorded work, item quantities and totals reconcile. Check specifications and terms before choosing; this is not a quality or best-value recommendation.'};
}
export function timelineRows(jobs,urgent,appointments,now=new Date()){
 const terminal=new Set(['completed','cancelled','expired','declined','paid','canceled']);const timestamp=now.getTime();
 const list=[...rows(jobs).map(j=>({...j,source:'job'})),...rows(urgent).map(j=>({...j,source:'urgent'}))];
 return list.filter(j=>j.id).map(j=>{const visits=j.source==='job'?rows(appointments).filter(a=>a.job_id===j.id&&Number.isFinite(Date.parse(a.starts_at))).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at)):[];
 const eta=validMoney(j.estimated_arrival_minutes)?Number(j.estimated_arrival_minutes):null,updated=Date.parse(j.eta_updated_at||''),age=timestamp-updated;
 const tracking=['en_route','on_my_way'].includes(j.status);let etaState='';let arrival=null;
 if(tracking&&eta!==null&&eta<=1440&&age>=0&&age<30*60000){const expected=updated+eta*60000;if(expected>=timestamp){arrival=new Date(expected).toISOString();etaState='Shared estimate, not live tracking';}else etaState='Shared arrival estimate has passed. Check with your trade.';}
 else if(tracking)etaState='No recent arrival estimate available.';
 return {...j,key:j.source+':'+j.id,visits,arrival,etaState,closed:terminal.has(j.status)};
 }).sort((a,b)=>Number(a.closed)-Number(b.closed)||(Date.parse(b.created_at)||0)-(Date.parse(a.created_at)||0));
}
function basketLinePence(item,observation){
 const raw=String(item?.qty??'').trim();
 if(item?.quantity_confirmed===false||!/^\d+(?:\.\d{1,4})?$/.test(raw)||!validMoney(item.qty)||Number(item.qty)<=0||Number(item.qty)>10000)return null;
 const price=recordPence(observation?.unitPrice);if(price===null||price>100000000)return null;
 const qty=Math.round(Number(item.qty)*10000);
 return Math.floor(qty/10000)*price+Math.floor(((qty%10000)*price+5000)/10000);
}
export function basketComparison(items,observations){
 const needed=rows(items).filter(i=>!i.done);
 const result=[];const merchants=[...new Set(rows(observations).map(o=>str(o.merchant)).filter(Boolean))];
 for(const merchant of merchants){let total=0,priced=0;const missing=[];
  for(const i of needed){const o=rows(observations).find(o=>str(o.merchant)===merchant&&o.itemId===i.id&&validMoney(o.unitPrice)),line=basketLinePence(i,o);
   if(line===null){missing.push(str(i.name));continue;}total+=line;priced++;}
  result.push({merchant,total:total/100,priced,missing,complete:needed.length>0&&missing.length===0});
 }
 return result.sort((a,b)=>Number(b.complete)-Number(a.complete)||b.priced-a.priced||a.total-b.total);
}
export function splitBasketPlan(items,observations,now=Date.now()){
 const needed=rows(items).filter(i=>!i.done),current=rows(observations).filter(o=>{const t=Date.parse(o.observedAt);return Number.isFinite(t)&&t<=now+60000&&t>=now-7*86400000;});
 const groups=new Map(),missing=[];let total=0;
 for(const item of needed){
  const candidates=current.filter(o=>o.itemId===item.id&&str(o.merchant)).map(o=>({merchant:str(o.merchant),pence:basketLinePence(item,o)})).filter(x=>x.pence!==null).sort((a,b)=>a.pence-b.pence||a.merchant.localeCompare(b.merchant));
  const best=candidates[0];if(!best){missing.push(str(item.name));continue;}
  const group=groups.get(best.merchant)||{merchant:best.merchant,pence:0,items:[]};group.pence+=best.pence;group.items.push({name:str(item.name),quantity:Number(item.qty),unit:str(item.unit),total:best.pence/100});groups.set(best.merchant,group);total+=best.pence;
 }
 const bestSingle=basketComparison(needed,current).find(r=>r.complete);
 const complete=needed.length>0&&!missing.length;
 return {complete,total:complete?total/100:null,groups:[...groups.values()].map(g=>({merchant:g.merchant,total:g.pence/100,items:g.items})),missing,stale:rows(observations).length-current.length,bestSingle:bestSingle?.merchant??null,saving:complete&&bestSingle?Math.max(0,pence(bestSingle.total)-total)/100:null};
}
// Fixed per-order costs are user-entered scenarios, not live delivery
// quotations. Enumerate at most ten usable suppliers; exact subset search
// avoids choosing the cheapest item-level basket when extra orders cost more.
export function landedBasketPlan(items,observations,fees,now=Date.now()){
 const needed=rows(items).filter(i=>!i.done),fresh=rows(observations).filter(o=>{const t=Date.parse(o?.observedAt);return Number.isFinite(t)&&t>=now-7*86400000&&t<=now+60000;});
 const merchantNames=[...new Set(fresh.filter(o=>needed.some(i=>i.id===o.itemId&&basketLinePence(i,o)!==null)).map(o=>str(o.merchant)).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 const fail=(status,missing=[])=>({status,merchants:merchantNames,missing,total:null,goods:null,fees:null,groups:[]});
 if(!needed.length)return fail('empty');
 if(new Set(needed.map(i=>i.id)).size!==needed.length||needed.some(i=>!str(i.id)))return fail('missing-prices',needed.map(i=>str(i.name)));
 if(merchantNames.length>10)return fail('too-many');
 // Duplicate supplier/item rows with conflicting values must not create a
 // false cheapest price. Normal callers already provide deduplicated rows.
 const candidates=needed.map(item=>merchantNames.map(merchant=>{
  const values=[...new Set(fresh.filter(o=>o.itemId===item.id&&str(o.merchant)===merchant).map(o=>basketLinePence(item,o)))];
  return values.length===1&&values[0]!==null?values[0]:null;
 }));
 const missing=needed.filter((_,i)=>candidates[i].every(x=>x===null)).map(i=>str(i.name));if(missing.length)return fail('missing-prices',missing);
 const feePence=merchantNames.map(m=>Object.hasOwn(fees??{},m)?recordPence(fees[m]):null);
 const missingFees=merchantNames.filter((_,i)=>feePence[i]===null||feePence[i]>100000000);
 if(missingFees.length)return fail('missing-fees',missingFees);
 let best=null;
 for(let mask=1;mask<(1<<merchantNames.length);mask++){
  let goods=0,used=0;const assignments=[];let valid=true;
  for(let i=0;i<needed.length;i++){
   let chosen=-1,price=Infinity;
   for(let j=0;j<merchantNames.length;j++)if((mask&(1<<j))&&candidates[i][j]!==null&&candidates[i][j]<price){chosen=j;price=candidates[i][j];}
   if(chosen<0){valid=false;break;}assignments.push({chosen,price});used|=1<<chosen;goods+=price;
  }
  if(!valid)continue;
  let fee=0,count=0;for(let j=0;j<merchantNames.length;j++)if(used&(1<<j)){fee+=feePence[j];count++;}
  const total=goods+fee;if(!Number.isSafeInteger(total))continue;
  if(!best||total<best.total||total===best.total&&(count<best.count||count===best.count&&goods<best.goods))best={total,goods,fee,count,assignments};
 }
 if(!best)return fail('missing-prices',needed.map(i=>str(i.name)));
 const groups=new Map();
 best.assignments.forEach(({chosen,price},i)=>{const merchant=merchantNames[chosen],group=groups.get(merchant)||{merchant,goodsPence:0,feePence:feePence[chosen],items:[]};group.goodsPence+=price;group.items.push({name:str(needed[i].name),quantity:Number(needed[i].qty),unit:str(needed[i].unit),total:price/100});groups.set(merchant,group);});
 return {status:'ready',merchants:merchantNames,missing:[],total:best.total/100,goods:best.goods/100,fees:best.fee/100,groups:[...groups.values()].map(g=>({merchant:g.merchant,goods:g.goodsPence/100,fee:g.feePence/100,total:(g.goodsPence+g.feePence)/100,items:g.items}))};
}
export function invoiceFromDictation(text){
 const value=str(text).slice(0,4000);if(!value)return {description:'',lines:[],warnings:['Enter or dictate the work first.']};
 // Only explicit GBP amounts associated with a named category. Never infer a price.
 const pattern=/(?:£\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)\s*(labour|labor|materials?|parts|other charges)|\b(labour|labor|materials?|parts|other charges)\s*(?:cost|total|is|:|=)?\s*£\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]{1,2})?)(?![\d.]|,\d))/gi;
 const lines=[],warnings=[];const description=value.replace(pattern,'').replace(/(?:[,;]\s*)+\s*(?:and\s*)?$/i,'').replace(/\s+and\s*$/i,'').trim()||'Work described in voice note';
 for(const m of value.matchAll(pattern)){const category=(m[2]||m[3]).toLowerCase(),amount=Number((m[1]||m[4]).replace(/,/g,''));if(!validMoney(amount)){warnings.push('An amount was outside the supported range.');continue;}const kind=/labou?r/.test(category)?'labour':category==='other charges'?'other':'material';
 lines.push({kind,description:kind==='labour'?description:kind==='material'?'Materials — review itemisation':'Other charges — review',quantity:1,unit:'job',unit_price:amount});}
 if(!lines.length)warnings.push('No explicit categorised GBP amounts found. Use “£180 labour” or “materials £95”.');
 if((value.match(/£/g)||[]).length!==lines.length)warnings.push('Some amounts may not have been recognised. Review the entire note.');
 if(/\b(?:VAT|deposit|discount|per hour|each|per item|including|excluding)\b/i.test(value))warnings.push('VAT, discounts, deposits and per-unit prices need manual review.');
 return {description,lines,warnings};
}
// Keep overview and exports aligned: exact repeated records count once;
// conflicting identities or dates do not acquire a monetary value by guesswork.
export function accountingIdentityRows(items,kind,from,to){
 if(!validDay(from)||!validDay(to)||from>to)throw Error('Choose a valid date range.');
 const fields=kind==='issued'?['invoice_date','invoice_no','description','status','subtotal','vat_amount','discount_amount','total']:kind==='costs'?['spent_on','description','amount']:['paid_on','invoice_id','method','reference','amount'];
 const dateKey=fields[0],amountFields=new Set(['subtotal','vat_amount','discount_amount','total','amount']);
 const normal=row=>{
  let d=row?.[dateKey];if(kind==='costs'&&!d&&row?.spentOn)d=row.spentOn;
  const ambiguous=kind==='costs'&&row?.spent_on&&row?.spentOn&&str(row.spent_on)!==str(row.spentOn);
  const canonical=ambiguous?'':validDay(d)?str(d):'';
  return {row:{...row,[dateKey]:canonical||d},date:canonical,eligible:kind!=='issued'||['sent','paid'].includes(row?.status)};
 };
 const signature=row=>JSON.stringify(fields.map(f=>amountFields.has(f)?recordPence(row[f]??(f==='discount_amount'?0:null))??('invalid:'+String(row[f])):String(row[f]??'')));
 const relevant=v=>v.eligible&&(!v.date||v.date>=from&&v.date<=to);
 const grouped=new Map(),invalid=[],valid=[];
 for(const raw of rows(items)){
  const entry=normal(raw),id=str(raw?.id);
  if(!id){if(relevant(entry))invalid.push({kind,id:'',reason:'Missing accounting record ID'});continue;}
  const key=signature(entry.row)+'|'+entry.date,previous=grouped.get(id);
  if(!previous)grouped.set(id,{...entry,key,conflict:false,include:relevant(entry)});
  else{previous.conflict ||= previous.key!==key;previous.include ||= relevant(entry);}
 }
 for(const [id,entry] of grouped){
  if(!entry.include)continue;
  if(entry.conflict){invalid.push({kind,id,reason:'Conflicting duplicate record'});continue;}
  if(!entry.date){invalid.push({kind,id,reason:'Missing or invalid accounting date'});continue;}
  valid.push(entry.row);
 }
 return {records:valid,invalid};
}
export function ukAccountingTaxYear(reference=new Date(),previous=0){
 const current=typeof reference==='string'?reference:ukDate(reference);
 if(!validDay(current)||!Number.isInteger(previous)||previous<0||previous>10)return null;
 const year=Number(current.slice(0,4)),start=(current.slice(5)>='04-06'?year:year-1)-previous;
 return {from:start+'-04-06',to:(start+1)+'-04-05'};
}
const csvCell=x=>{let v=String(x??'');if(/^[\s]*[=+\-@\uff1d\uff0b\uff0d\uff20\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};
export function accountingCSV(invoices,costs,from,to){
 if(!validDay(from)||!validDay(to)||from>to)throw Error('Choose a valid date range.');
 const invoiceSet=accountingIdentityRows(invoices,'issued',from,to),costSet=accountingIdentityRows(costs,'costs',from,to);
 const out=[['Type','Date','Reference','Description','Net GBP','VAT GBP','Gross GBP','Status','Review']];
 for(const i of invoiceSet.records){
  const subtotal=recordPence(i.subtotal),vat=recordPence(i.vat_amount),gross=recordPence(i.total),discount=i.discount_amount==null?0:recordPence(i.discount_amount);
  const net=subtotal===null||discount===null||discount>subtotal?null:subtotal-discount,render=v=>v===null?'':(v/100).toFixed(2);
  const review=net===null||vat===null||gross===null?'Confirm missing/invalid amounts':net+vat!==gross?'Check net, VAT and gross reconciliation':'';
  out.push(['Invoice',day(i.invoice_date),i.invoice_no,i.description,render(net),render(vat),render(gross),i.status,review]);
 }
 for(const c of costSet.records)out.push(['Expense',c.spent_on,c.id,c.description,'','',recordPence(c.amount)===null?'':(recordPence(c.amount)/100).toFixed(2),'Recorded',recordPence(c.amount)===null?'Check amount':'']);
 for(const issue of [...invoiceSet.invalid,...costSet.invalid])out.push(['Review','',issue.id,'','','','','Unconfirmed',issue.reason]);
 return out.map(r=>r.map(csvCell).join(',')).join('\r\n');
}

// A user-initiated calendar export, not a background calendar connection.
// Only confirmed scheduled visits, no customer addresses or private notes.
export function calendarICS(appointments,now=new Date()){
 const stamp=x=>new Date(x).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 const escape=x=>str(x).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'');
 const fold=line=>{let out='',part='',bytes=0;for(const ch of line){const n=ch.codePointAt(0),w=n<=127?1:n<=2047?2:n<=65535?3:4;if(bytes+w>75){out+=part+'\r\n';part=' ';bytes=1;}part+=ch;bytes+=w;}return out+part;};
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tradarr//Diary export//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'];const seen=new Set();
 for(const a of rows(appointments)){const id=str(a.id),start=Date.parse(a.starts_at||a.when),end=Date.parse(a.ends_at||a.endsAt);if(a.status!=='scheduled'||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||seen.has(id)||!Number.isFinite(start)||!(end>start))continue;
  seen.add(id);lines.push('BEGIN:VEVENT','UID:'+id+'@tradarr.local','DTSTAMP:'+stamp(now),'DTSTART:'+stamp(start),'DTEND:'+stamp(end),'SUMMARY:'+escape(str(a.title).slice(0,200)||'Tradarr visit'),'STATUS:CONFIRMED','END:VEVENT');
 }
 lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
}
