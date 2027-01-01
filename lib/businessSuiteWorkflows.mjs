import {documentPricePence,documentQuantity} from './documentMoney.mjs';
import {invoiceLedger} from './invoiceLedger.mjs';
import {confirmedWrite} from './confirmedWrite.mjs';
// Unentered amounts are unknown, not free work. Exact explicit zero is
// preserved separately from a missing estimate, including in saved templates.
const quoteOptionalCost=(value,label,max)=>{
 const entered=String(value??'').trim();
 if(!entered)return null;
 const price=documentPricePence(value,max*100);
 if(price===null)throw new Error(label+' needs a non-negative amount with no more than two decimal places, up to '+max.toLocaleString('en-GB')+'.');
 return price/100;
};
const quoteCost=(value,label,max)=>quoteOptionalCost(value,label,max)??0;
export function quoteMaterialsPence(materials,markup){
 const pence=Math.round(materials*100),basisPoints=Math.round(markup*100);
 return Math.round(pence*(10000+basisPoints)/10000);
}
export function quoteHourlyLabour(hours,rate){
 const quantity=documentQuantity(hours),price=documentPricePence(rate);
 if(quantity===null||quantity>10000||price===null)return null;
 const scaled=Math.round(quantity*10000),pence=Math.floor(scaled/10000)*price+Math.floor(((scaled%10000)*price+5000)/10000);
 return Number.isSafeInteger(pence)&&pence<=100000000?pence/100:null;
}
export function buildQuoteScope(input){
 const title=String(input.title??'').trim(),included=String(input.included??'').trim();
 const excluded=String(input.excluded??'').trim(),assumptions=String(input.assumptions??'').trim();
 if(title.length<2||title.length>100)throw new Error('Enter a project name between 2 and 100 characters.');
 if(included.length<5)throw new Error('Describe the work included in at least 5 characters.');
 const labour=quoteOptionalCost(input.labour,'Labour',1000000),materials=quoteOptionalCost(input.materials,'Materials',1000000),markup=quoteOptionalCost(input.markup,'Markup',1000);
 const scope=[included,excluded&&'NOT INCLUDED\n'+excluded,assumptions&&'CUSTOMER TO CONFIRM\n'+assumptions].filter(Boolean).join('\n\n');
 const materialsSelling=materials===0?0:materials!==null&&markup!==null?quoteMaterialsPence(materials,markup)/100:null;
 if(materialsSelling!==null&&materialsSelling>1000000)throw new Error('Materials selling price is too large for one quote line. Split into separately priced items.');
 const knownSubtotal=labour===null&&materialsSelling===null?null:(Math.round((labour??0)*100)+Math.round((materialsSelling??0)*100))/100;
 const subtotal=labour!==null&&materialsSelling!==null?knownSubtotal:null;
 if(scope.length>3000)throw new Error('Keep the combined scope to 3,000 characters or fewer.');
 return {title,scope,included,excluded,assumptions,labour,materials,markup,subtotal,knownSubtotal,materialsSelling};
}
const money=value=>value===null?'Not entered':'£'+value.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
export function formatQuoteScope(draft){
 return 'PROJECT: '+draft.title+'\n\nPROPOSED SCOPE\n'+draft.scope+'\n\n'+
  'Labour: '+money(draft.labour)+'\nMaterials: '+money(draft.materials)+'\nMaterials markup: '+(draft.markup===null?'Not entered':draft.markup.toFixed(2)+'%')+'\n'+
  'Estimated subtotal (before any VAT): '+(draft.subtotal===null?'Not complete':money(draft.subtotal))+
  (draft.subtotal===null&&draft.knownSubtotal!==null?'\nKnown priced amount only: '+money(draft.knownSubtotal):'')+
  '\n\nDraft only. Confirm quantities, VAT, costs and any regulated requirements before issuing.'+
  '\n\nPRICE INPUTS: Labour '+(draft.labour===null?'not entered':'entered')+'; materials '+(draft.materials===null?'not entered':'entered')+'; markup '+(draft.markup===null?'not entered':'entered')+'.';
}
export function restoreQuoteScope(title,body){
 const value=String(body??'').trim().replace(/\r\n/g,'\n');
 const known=value.match(/^PROJECT: [\s\S]*?\n\nPROPOSED SCOPE\n([\s\S]+)\n\nLabour: (Not entered|£[\d,.]+)\nMaterials: (Not entered|£[\d,.]+)\nMaterials markup: (Not entered|[\d.]+%)\nEstimated subtotal \(before any VAT\): (?:Not complete|£[\d,.]+)(?:\nKnown priced amount only: £[\d,.]+)?\n\nDraft only\.[\s\S]*$/);
 const fallback={title:String(title??'').trim(),scope:value,labour:null,materials:null,markup:null};
 if(!known)return fallback;
 const flags=value.match(/\n\nPRICE INPUTS: Labour (entered|not entered); materials (entered|not entered)(?:; markup (entered|not entered))?\.$/);
 const parse=(raw,flag,max)=>{
  if(raw==='Not entered'||flag==='not entered')return null;
  const p=documentPricePence(raw.replace(/%$/,''),max*100);
  // Old native templates had no presence flags; their £0 values could
  // have meant missing costs. Only explicit modern flags prove zero.
  if(p===null||p===0&&!flag)return null;
  return p/100;
 };
 const labour=parse(known[2],flags?.[1],1000000),materials=parse(known[3],flags?.[2],1000000);
 // Legacy quote studio defaulted markup to zero; there wasn't a distinct
 // missing-markup state before the new cross-platform format.
 const markup=parse(known[4],flags?.[3]??'entered',1000);
 const scope=known[1],sections=scope.match(/^([\s\S]+?)(?:\n\nNOT INCLUDED\n([\s\S]+?))?(?:\n\nCUSTOMER TO CONFIRM\n([\s\S]+?))?$/);
 return {title:String(title??'').trim(),scope,included:sections?.[1]||scope,excluded:sections?.[2]||'',assumptions:sections?.[3]||'',labour,materials,markup};
}
// Shared handoff keeps unpriced items editable and invalid until entered
// or deliberately removed. A genuine zero is safe to omit from the quote.
export function quoteScopeLines(draft){
 const lines=[];
 if(draft.labour===null||draft.labour>0)lines.push({kind:'labour',description:'Labour for agreed scope',quantity:1,unit:'job',unit_price:draft.labour===null?'':String(draft.labour)});
 const selling=draft.materials===0?0:draft.materials!==null&&draft.markup!==null?quoteMaterialsPence(draft.materials,draft.markup)/100:null;
 if(selling===null||selling>0)lines.push({kind:'material',description:'Materials for agreed scope (including markup)',quantity:1,unit:'item',unit_price:selling===null?'':String(selling)});
 return lines;
}
export function saveLocalToolDraft(storage,owner,feature,value){
 if(!owner)return;
 const key='tradarr.native.tool-draft.'+owner+'.'+feature;
 try{if(value===null)storage.removeItem(key);else storage.setItem(key,JSON.stringify(value));}catch{/* Storage may be unavailable. The editing session remains usable. */}
}
export function readLocalToolDraft(storage,owner,feature){
 if(!owner)return null;
 try{return JSON.parse(storage.getItem('tradarr.native.tool-draft.'+owner+'.'+feature)||'null');}catch{return null;}
}

const dayPattern=/^(\d{4})-(\d{2})-(\d{2})$/;
export function civilUKDay(value){
 const parts=String(value??'').trim().match(dayPattern);
 if(!parts)return null;
 const date=new Date(parts[0]+'T12:00:00Z');
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===parts[0]&&parts[1]>='1900'?parts[0]:null;
}
export function londonDay(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(v=>[v.type,v.value]));
 return parts.year+'-'+parts.month+'-'+parts.day;
}
export function addCivilDays(day,days){
 const valid=civilUKDay(day);
 if(!valid||!Number.isInteger(days))return null;
 const result=new Date(valid+'T12:00:00Z');
 result.setUTCDate(result.getUTCDate()+days);
 return result.toISOString().slice(0,10);
}
export function formatCivilDay(day){
 const valid=civilUKDay(day);
 return valid?new Date(valid+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/London'}):'Date unavailable';
}
export function reminderGroup(reminder,today){
 if(reminder.status==='done')return 'done';
 const day=civilUKDay(reminder.due_on);
 if(!day)return 'later';
 if(day<=today)return 'due';
 return day<=addCivilDays(today,7)?'soon':'later';
}
export function validateServiceReminder(input){
 const title=String(input.title??'').trim(),note=String(input.note??'').trim(),due=civilUKDay(input.date);
 if(!input.customerId)throw new Error('Choose a customer.');
 if(title.length<3||title.length>120)throw new Error('Use a reminder title between 3 and 120 characters.');
 if(!due)throw new Error('Enter a real due date in YYYY-MM-DD format.');
 if(note.length>800)throw new Error('Keep the internal note to 800 characters or fewer.');
 return {customer_id:input.customerId,title,due_on:due,note,status:'due'};
}

export const CHECKLIST_STAGES=['Before visit','On site','Handover'];
const stageSet=new Set(CHECKLIST_STAGES);
export function formatChecklistTask(stage,text){
 const title=String(text??'').trim();
 if(!stageSet.has(stage)||title.length<2||title.length>220)throw new Error('Use a checklist task between 2 and 220 characters.');
 return '['+stage+'] '+title;
}
export function readChecklistTask(title){
 const value=String(title??'').trim(),known=value.match(/^\[(Before visit|On site|Handover)\] (.+)$/s);
 return known?{stage:known[1],title:known[2]}:{stage:'Existing tasks',title:value};
}
export const STARTER_TASKS=[
 {stage:'Before visit',title:'Confirm time, access and what the customer is supplying'},
 {stage:'Before visit',title:'Check tools, materials and documents before leaving'},
 {stage:'On site',title:'Confirm the agreed scope before starting work'},
 {stage:'On site',title:'Record agreed changes before doing extra work'},
 {stage:'Handover',title:'Record completion evidence and handover details'},
 {stage:'Handover',title:'Confirm next steps and prepare the invoice'},
];

// Pending receipt keys are local to a verified device account. Keep the
// exact payload until acknowledgement; re-entering a route never mints a
// second UUID for the same still-unconfirmed write.
const receiptKey=owner=>'tradarr.native.tool-receipts.'+owner;
const payloadSignature=(table,values)=>JSON.stringify([table,Object.entries(values).sort(([a],[b])=>a.localeCompare(b))]);
const receipts=(storage,owner)=>{
 const raw=storage.getItem(receiptKey(owner));
 const entries=raw?JSON.parse(raw):[];
 if(!Array.isArray(entries))throw new Error('Could not restore a pending save securely.');
 return entries;
};
export function startToolReceipt(storage,owner,table,values,createId){
 const entries=receipts(storage,owner),signature=payloadSignature(table,values);
 const current=entries.find(e=>e?.signature===signature);
 if(current?.id)return current.id;
 if(entries.length>=100)throw new Error('Too many local saves need checking. Reconnect and retry an earlier save.');
 const id=createId();
 storage.setItem(receiptKey(owner),JSON.stringify([...entries,{id,signature}]));
 return id;
}
export function clearToolReceipt(storage,owner,table,values,id){
 const signature=payloadSignature(table,values);
 const entries=receipts(storage,owner).filter(e=>e.id!==id||e.signature!==signature);
 if(entries.length)storage.setItem(receiptKey(owner),JSON.stringify(entries));
 else storage.removeItem(receiptKey(owner));
}

export function londonClock(value){
 const prior=new Date(value);
 return Number.isFinite(prior.getTime())?prior.toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):'';
}
export function diaryScheduleIssues({workingHours,appointments,gridSlots}){
 const issues=[],seen=new Set();
 for(const row of workingHours){const day=Number(row.weekday);if(!Number.isInteger(day)||day<0||day>6||seen.has(day)){issues.push('Duplicate or invalid working-day record.');continue;}seen.add(day);
  if(row.enabled===true){const start=String(row.start_local??'').slice(0,5),end=String(row.end_local??'').slice(0,5);if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)||start>=end)issues.push('Invalid opening and closing times.');}
 }
 for(const row of [...appointments.filter(a=>a.status==='scheduled'),...gridSlots.filter(a=>['open','paused','booked'].includes(a.status))])if(!Number.isFinite(Date.parse(row.starts_at))||!Number.isFinite(Date.parse(row.ends_at))||Date.parse(row.ends_at)<=Date.parse(row.starts_at))issues.push('A scheduled visit or published slot has invalid times.');
 return [...new Set(issues)];
}
export function findDiaryOpenings(input,ukSlotToISO){
 const {now,workingHours,appointments,gridSlots,minimum=60,buffer=15,horizon=14}=input;
 if(!Number.isInteger(minimum)||minimum<15||minimum>720||!Number.isInteger(buffer)||buffer<0||buffer>120||!Number.isInteger(horizon)||horizon<1||diaryScheduleIssues({workingHours,appointments,gridSlots}).length)return [];
 const startOfSearch=Math.ceil((now.getTime()+5*60000)/(15*60000))*15*60000;
 if(!Number.isFinite(startOfSearch))return [];
 const bufferMs=buffer*60000;
 const busy=[];
 for(const row of appointments){
  if(row.status!=='scheduled')continue;
  const start=Date.parse(row.starts_at),end=Date.parse(row.ends_at);
  if(Number.isFinite(start)&&Number.isFinite(end)&&end>start)busy.push([start-bufferMs,end+bufferMs]);
 }
 for(const row of gridSlots){
  if(!['open','paused','booked'].includes(row.status))continue;
  const start=Date.parse(row.starts_at),end=Date.parse(row.ends_at),padding=row.status==='booked'?bufferMs:0;
  if(Number.isFinite(start)&&Number.isFinite(end)&&end>start)busy.push([start-padding,end+padding]);
 }
 busy.sort((a,b)=>a[0]-b[0]);
 const windows=[];
 const today=londonDay(now);
 const emit=(start,end)=>{
  // Grid starts on an ordinary clock minute and takes a discrete duration.
  let aligned=Math.ceil(start/(15*60000))*15*60000;
  while(end-aligned>=minimum*60000){
   const date=londonDay(new Date(aligned)),time=londonClock(aligned);
   // An hour repeats in October. The review form uses the first occurrence,
   // so never propose a second-occurrence start that would change on review.
   const later=new Date(aligned+3600000),ambiguous=londonDay(later)===date&&londonClock(later.toISOString())===time;
   if(!ambiguous&&Date.parse(ukSlotToISO(date,time))===aligned){
    windows.push({date,time,startsAt:new Date(aligned).toISOString(),endsAt:new Date(end).toISOString(),
     minutes:Math.floor((end-aligned)/60000),duration:minimum});
    return;
   }
   aligned+=15*60000;
  }
 };
 for(let index=0;index<Math.min(31,horizon);index++){
  const day=addCivilDays(today,index);
  const weekday=new Date(day+'T12:00:00Z').getUTCDay();
  const selected=workingHours.find(row=>Number(row.weekday)===weekday&&row.enabled===true);
  if(!selected)continue;
  const start=ukSlotToISO(day,String(selected.start_local??'').slice(0,5));
  const end=ukSlotToISO(day,String(selected.end_local??'').slice(0,5));
  if(!start||!end)continue;
  let cursor=Math.max(Date.parse(start),startOfSearch);
  const until=Date.parse(end);
  for(const [from,to] of busy){
   if(to<=cursor)continue;
   if(from>=until)break;
   if(from>cursor)emit(cursor,Math.min(from,until));
   cursor=Math.max(cursor,to);
   if(cursor>=until)break;
  }
  if(cursor<until)emit(cursor,until);
 }
 return windows;
}

export function peekToolReceipt(storage,owner,table,values){
 const signature=payloadSignature(table,values);
 return receipts(storage,owner).find(e=>e?.signature===signature)?.id??null;
}
export function vaultFileFingerprint(bytes){
 // Local retry pairing, never an authentication or storage integrity check.
 // Hash all bytes (not just the file name) to separate same-name documents.
 let a=2166136261,b=1597334677;
 for(const byte of bytes){a=Math.imul(a^byte,16777619);b=Math.imul(b+byte,1597334677)^a;}
 return bytes.length+':'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}

export function invoiceCollections(invoices,payments,today){
 const rows=invoiceLedger(invoices,payments).map(row=>{
  const dueDay=civilUKDay(row.invoice.due_date);
  const queue=row.review?'review':row.remainingPence===0?'paid':dueDay&&dueDay<today?'overdue':dueDay&&dueDay<=addCivilDays(today,7)?'soon':'later';
  const daysOverdue=queue==='overdue'?Math.round((Date.parse(today+'T00:00:00Z')-Date.parse(dueDay+'T00:00:00Z'))/86400000):0;
  return {...row,dueDay,queue,daysOverdue};
 });
 const byDue=(a,b)=>(a.dueDay??'9999-12-31').localeCompare(b.dueDay??'9999-12-31');
 const overdue=rows.filter(row=>row.queue==='overdue').sort(byDue);
 const soon=rows.filter(row=>row.queue==='soon').sort(byDue);
 const later=rows.filter(row=>row.queue==='later').sort(byDue);
 const review=rows.filter(row=>row.queue==='review');
 const verified=rows.filter(row=>!row.review);
 const received=verified.filter(row=>row.recordedPence>0||row.paidStatusGapPence>0).sort((a,b)=>String(b.invoice.invoice_date||'').localeCompare(String(a.invoice.invoice_date||'')));
 const total=(key,items=verified)=>items.reduce((sum,row)=>sum+row[key],0);
 const ageing=[{label:'1–30 days',min:1,max:30},{label:'31–60 days',min:31,max:60},{label:'61–90 days',min:61,max:90},{label:'91+ days',min:91,max:Infinity}].map(bucket=>{const items=overdue.filter(r=>r.daysOverdue>=bucket.min&&r.daysOverdue<=bucket.max);return {label:bucket.label,count:items.length,pence:total('remainingPence',items)};});
 return {rows,overdue,soon,later,received,review,ageing,outstandingPence:total('remainingPence'),
  overduePence:total('remainingPence',overdue),recordedPence:total('recordedPence'),paidStatusGapPence:total('paidStatusGapPence')};
}
export function quotePerformance(quotes,cutoff,end=null){
 const rows=quotes.filter(q=>{
  if(typeof q.created_at!=='string')return false;
  const when=new Date(q.created_at);
  return Number.isFinite(when.getTime())&&londonDay(when)>=cutoff&&(!end||londonDay(when)<=end);
 });
 const count=status=>rows.filter(row=>status.includes(row.status)).length;
 const won=count(['accepted','converted']),declined=count(['declined']),awaiting=count(['sent']);
 return {won,declined,awaiting,issued:won+declined+awaiting,
  draft:count(['draft']),winRate:won+declined?Math.round(won/(won+declined)*100):null};
}

export function validateCrewTime(input,today){
 const workedOn=civilUKDay(input.date),note=String(input.note??'').trim();
 if(!input.applicationId)throw new Error('Select an accepted Crew member.');
 if(!workedOn||workedOn>today)throw new Error('Enter a real work date on or before today (UK time).');
 const hours=quoteCost(input.hours,'Hours',24);
 if(hours<=0)throw new Error('Enter hours above zero and up to 24.');
 const rate=String(input.rate??'').trim()?quoteCost(input.rate,'Hourly cost',10000):null;
 if(note.length>500)throw new Error('Keep the internal note to 500 characters or fewer.');
 return {application_id:input.applicationId,worked_on:workedOn,hours,hourly_cost:rate,note};
}
export function crewCostPence(hours,rate){
 const hourHundredths=Math.max(0,Math.round(Number(hours)*100));
 const ratePence=Math.max(0,Math.round(Number(rate)*100));
 const cost=Math.round(hourHundredths*ratePence/100);
 return Number.isSafeInteger(cost)?cost:0;
}

export function bookingProfileFields(draft){
 const headline=String(draft.headline??'').trim(),services=String(draft.services??'').trim();
 const booking_instructions=String(draft.instructions??'').trim();
 if(headline.length>140||services.length>700||booking_instructions.length>700)throw new Error('Keep the headline to 140 characters and each longer field to 700.');
 return {headline,services,booking_instructions};
}
export function bookingContactCard(profile,draft,includePublicPhone){
 const values=bookingProfileFields(draft);
 const name=String(profile?.business_name||profile?.display_name||'').trim();
 const trade=String(profile?.primary_trade||'').trim();
 const candidate=String(profile?.public_phone??'').trim();
 const number=candidate.replace(/[() .-]/g,'');
 const validPhone=/^\+?\d{7,15}$/.test(number)?candidate:'';
 const phone=includePublicPhone?validPhone:'';
 const reason=!name?'Add your business name in Profile first.':values.services.length<3?'Add the services customers can ask about.':
  !phone&&values.booking_instructions.length<5?'Add contact instructions or choose to include your public phone number.':'';
 const text=[
  name,trade,values.headline,values.services&&'Services: '+values.services,phone&&'Phone: '+phone,
  values.booking_instructions&&'How to get in touch: '+values.booking_instructions,
 ].filter(Boolean).join('\n\n');
 return {name,trade,phone,availablePhone:validPhone,text,reason,shareable:!reason};
}

export function knownNonnegative(value){
 if(value==null||typeof value==='boolean'||String(value).trim()==='')return null;
 const number=Number(value);
 return Number.isFinite(number)&&number>=0?number:null;
}
export function validateRadarPrefs(input){
 const trade_filter=String(input.trade??'').trim();
 const max_distance_miles=Number(input.miles);
 if(trade_filter.length>70)throw new Error('Keep the trade filter to 70 characters.');
 if(!Number.isInteger(max_distance_miles)||max_distance_miles<1||max_distance_miles>100)throw new Error('Enter a distance from 1 to 100 miles.');
 const minimum_job_value=quoteCost(input.minimum,'Minimum value',100000);
 return {trade_filter,max_distance_miles,minimum_job_value,urgent_only:Boolean(input.urgent)};
}
export function radarMatches(items,filters){
 const trade=String(filters.trade??'').trim().toLowerCase();
 return items.filter(o=>
  (filters.kind==='all'||o.kind===filters.kind)&&
  (o.distance===null?filters.allowUnknownDistance:o.distance<=filters.miles)&&
  (filters.minimum<=0||(o.value!==null&&o.value>=filters.minimum))&&
  (!trade||String(o.job?.trade??'').toLowerCase().includes(trade))
 ).sort((a,b)=>filters.sort==='nearest'?
  (a.distance??Infinity)-(b.distance??Infinity)||String(b.offeredAt??'').localeCompare(String(a.offeredAt??'')):
  String(b.offeredAt??'').localeCompare(String(a.offeredAt??'')));
}

export const GROWTH_EXAMPLES=[
 {category:'follow_up',title:'Quote follow-up',body:'Hi {{customer}}, I wanted to check whether you had any questions about the quote for {{job}}. Just let me know if anything needs clarifying. Thanks, {{business}}'},
 {category:'review',title:'Honest review invitation',body:'Hi {{customer}}, thank you for choosing {{business}} for {{job}}. If you’d like to leave an honest review of your experience, I’d appreciate it. No pressure at all.'},
 {category:'general',title:'After a visit',body:'Hi {{customer}}, thanks for your time today. If you have any questions after the visit for {{job}}, please let me know. Thanks, {{business}}'},
 {category:'general',title:'Confirm access',body:'Hi {{customer}}, before the appointment for {{job}}, could you confirm access arrangements and let us know if anything has changed? Thanks, {{business}}'},
 {category:'general',title:'Agree a variation',body:'Hi {{customer}}, we need to discuss a change to the agreed work for {{job}}. I will explain the proposed scope, cost and timing for your approval before proceeding. Thanks, {{business}}'},
 {category:'general',title:'Handover and aftercare',body:'Hi {{customer}}, please let us know if you have any questions about the completed work for {{job}} or the care instructions provided. Thanks, {{business}}'},
];
export function validateGrowthTemplate(input){
 if(!['follow_up','review','general'].includes(input.category))throw new Error('Choose a supported template type.');
 const title=String(input.title??'').trim(),body=String(input.body??'').trim();
 if(title.length<2||title.length>100)throw new Error('Use a template name between 2 and 100 characters.');
 if(body.length<5||body.length>3500)throw new Error('Use a message between 5 and 3,500 characters.');
 return {category:input.category,title,body};
}
export function renderGrowthMessage(body,context){
 const missing=new Set();
 const text=String(body??'').trim().replace(/\{\{([^{}]+)\}\}/g,(whole,key)=>{
  const field=key.trim();
  const value=['customer','job','business'].includes(field)?String(context[field]??'').trim():'';
  if(!value){missing.add(field);return whole;}
  return value;
 });
 if(!missing.size&&(text.includes('{{')||text.includes('}}')))missing.add('unfinished placeholder');
 return {text,missing:[...missing],ready:text.length>=5&&text.length<=3500&&missing.size===0};
}

// Explicitly selected recurrence from a saved or entered date, never a guessed service interval.
export function addCivilMonths(day,months){
 const valid=civilUKDay(day);
 if(!valid||!Number.isInteger(months)||Math.abs(months)>1200)return null;
 const [year,month,date]=valid.split('-').map(Number);
 const target=new Date(Date.UTC(year,month-1+months,1,12));
 const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0,12)).getUTCDate();
 target.setUTCDate(Math.min(date,last));
 return civilUKDay(target.toISOString().slice(0,10));
}
export function isSameReminder(a,b){
 const normalized=v=>String(v??'').trim().replace(/\s+/g,' ').toLowerCase();
 return a.customer_id===b.customer_id&&a.due_on===b.due_on&&normalized(a.title)===normalized(b.title)&&a.status==='due';
}
export function quoteFollowUps(quotes,today){
 const soon=addCivilDays(today,7),old=addCivilDays(today,-7);
 const sent=quotes.filter(q=>q.status==='sent');
 return {
  expired:sent.filter(q=>{const d=civilUKDay(q.valid_until);return d&&d<today;}),
  expiring:sent.filter(q=>{const d=civilUKDay(q.valid_until);return d&&d>=today&&d<=soon;}),
  waiting:sent.filter(q=>{const d=civilUKDay(q.quote_date);return d&&d<=old&&(!civilUKDay(q.valid_until)||q.valid_until>soon);}),
  unknown:sent.filter(q=>!civilUKDay(q.valid_until))
 };
}
export function checklistProgress(tasks){
 const stages=[...CHECKLIST_STAGES,'Existing tasks'].map(stage=>{
  const rows=tasks.filter(t=>readChecklistTask(t.title).stage===stage);
  return {stage,total:rows.length,done:rows.filter(t=>t.is_done===true).length};
 }).filter(x=>x.total);
 const next=[...CHECKLIST_STAGES,'Existing tasks'].flatMap(stage=>tasks.filter(t=>t.is_done!==true&&readChecklistTask(t.title).stage===stage))[0];
 return {stages,next:next?readChecklistTask(next.title):null};
}
export function vaultStatus(doc,today){
 if(!doc.expiry_date)return 'noExpiry';
 const expiry=civilUKDay(doc.expiry_date);
 if(!expiry)return 'review';
 return expiry<today?'expired':expiry<=addCivilDays(today,30)?'soon':'current';
}
export function filterVaultDocuments(docs,{category='all',search='',status='all',today}){
 const term=String(search).trim().toLowerCase();
 return docs.filter(d=>(category==='all'||d.category===category)&&
  (status==='all'||vaultStatus(d,today)===status)&&
  (!term||String(d.label??'').toLowerCase().includes(term)))
 .sort((a,b)=>{
  const weight={expired:0,review:1,soon:2,current:3,noExpiry:4};
  return weight[vaultStatus(a,today)]-weight[vaultStatus(b,today)]||
   String(a.expiry_date??'9999').localeCompare(String(b.expiry_date??'9999'))||
   String(b.created_at??'').localeCompare(String(a.created_at??''));
 });
}
export function radarDeadline(item,now=Date.now()){
 // Only published deadline/end timestamps, not guessed urgent expiry.
 const supplied=[item.job?.flexible_deadline,item.job?.requested_end].filter(v=>v!=null&&v!=='');
 const epochs=supplied.map(v=>Date.parse(v));
 if(epochs.some(v=>!Number.isFinite(v)))return {kind:'review',minutes:null};
 if(!epochs.length)return {kind:'unknown',minutes:null};
 const millis=Math.min(...epochs)-now;
 return {kind:millis<=0?'ended':'open',minutes:Math.max(0,Math.ceil(millis/60000))};
}

export function recordedCostSummary(costs){
 let pence=0,review=0;
 for(const row of costs){
  const value=documentPricePence(row.amount,Number.MAX_SAFE_INTEGER);
  if(value===null||!Number.isSafeInteger(pence+value)){review++;continue;}
  pence+=value;
 }
 return {pence,review};
}

// Content-format checks for the private business vault. They are deliberately
// structural (not a malware scan), bounded, and never decompress an archive.
const vaultMimes={pdf:'application/pdf',jpg:'image/jpeg',png:'image/png',webp:'image/webp',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
export function vaultExtension(name){const ext=String(name??'').trim().toLowerCase().match(/\.([a-z0-9]+)$/)?.[1];return ext==='jpeg'?'jpg':ext&&Object.hasOwn(vaultMimes,ext)?ext:null;}
export function vaultMime(ext){return Object.hasOwn(vaultMimes,ext)?vaultMimes[ext]:null;}
const ascii=(b,p,n)=>String.fromCharCode(...b.subarray(p,p+n));
function isBoundedDocx(bytes){
 const n=bytes.length,v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u16=p=>v.getUint16(p,true),u32=p=>v.getUint32(p,true);
 if(n<22||u32(0)!==0x04034b50)return false;
 let end=-1;
 for(let i=n-22;i>=Math.max(0,n-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===n){end=i;break;}
 if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))return false;
 const count=u16(end+10),size=u32(end+12),offset=u32(end+16);
 if(count<3||count>3000||offset+size!==end)return false;
 let cursor=offset,total=0;const names=new Set();
 for(let i=0;i<count;i++){
  if(cursor<0||cursor+46>end||u32(cursor)!==0x02014b50)return false;
  const flags=u16(cursor+8),method=u16(cursor+10),compressed=u32(cursor+20),expanded=u32(cursor+24),len=u16(cursor+28),extra=u16(cursor+30),comment=u16(cursor+32),disk=u16(cursor+34),local=u32(cursor+42),next=cursor+46+len+extra+comment;
  if(!len||len>512||disk||flags&1||![0,8].includes(method)||next>end||local+30>offset||u32(local)!==0x04034b50)return false;
  const name=ascii(bytes,cursor+46,len),localLen=u16(local+26),localExtra=u16(local+28);
  if(localLen!==len||u16(local+6)&1||u16(local+8)!==method||name!==ascii(bytes,local+30,localLen)||local+30+localLen+localExtra+compressed>offset||name.startsWith('/')||name.includes('\\')||name.includes('\0')||name.split('/').includes('..')||names.has(name)||/vbaProject\.bin$/i.test(name))return false;
  names.add(name);total+=expanded;if(total>100*1024*1024)return false;
  cursor=next;
 }
 return cursor===end&&['[Content_Types].xml','_rels/.rels','word/document.xml'].every(name=>names.has(name));
}
export function vaultFileMatches(bytes,ext){
 if(!(bytes instanceof Uint8Array)||bytes.length<8||bytes.length>10*1024*1024||!vaultMime(ext))return false;
 const n=bytes.length;
 if(ext==='pdf')return /^%PDF-\d\.\d/.test(ascii(bytes,0,8))&&ascii(bytes,Math.max(0,n-2048),Math.min(n,2048)).includes('%%EOF');
 if(ext==='jpg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.slice(Math.max(0,n-2048)).some((x,i,a)=>x===255&&a[i+1]===217);
 if(ext==='png')return n>=45&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)&&ascii(bytes,12,4)==='IHDR'&&ascii(bytes,n-8,4)==='IEND';
 if(ext==='webp')return n>=20&&ascii(bytes,0,4)==='RIFF'&&ascii(bytes,8,4)==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(ascii(bytes,12,4))&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(4,true)+8===n;
 if(ext==='docx')return isBoundedDocx(bytes);
 return false;
}
export function vaultPathMatches(record,owner){
 if(!record||record.tradesperson_id!==owner||typeof record.id!=='string'||typeof record.object_path!=='string'||typeof owner!=='string'||!owner)return false;
 if(!record.id||record.id.includes('/')||record.id.includes('\\')||owner.includes('/')||owner.includes('\\'))return false;
 const ext=vaultExtension(record.object_path);return !!ext&&record.object_path===owner+'/'+record.id+'.'+ext;
}

// Private booking contact text, synchronized without replacing unrelated
// fields edited on the other device. A missing baseline is not consent to
// overwrite newer data. The exact updated_at revision guards the final write.
export async function saveBookingContactDraft(db,owner,baseline,draft,clock=()=>new Date()){
 const desired=bookingProfileFields(draft),table='trade_suite_booking_profile';
 if(baseline===undefined)throw Error('The original saved draft is unknown. Reload the current contact card before saving.');
 const auth=await db.auth.getUser();if(auth.error||auth.data?.user?.id!==owner)throw Error('Sign in to the same business account.');
 const read=()=>db.from(table).select('*').eq('tradesperson_id',owner).maybeSingle();
 const prior=await read();if(prior.error)throw Error('Could not confirm the current contact draft.');
 const r=prior.data,keys=Object.keys(desired);
 const matches=(row,fields)=>!!row&&row.tradesperson_id===owner&&Object.entries(fields).every(([key,value])=>row[key]===value);
 if(!r){
  if(baseline!==null)throw Error('The saved contact draft was removed on another device. Reload before editing.');
  return confirmedWrite({write:()=>db.from(table).insert({tradesperson_id:owner,...desired,updated_at:clock().toISOString()}).select('*').maybeSingle(),verify:read,matches:row=>matches(row,desired)});
 }
 if(r.tradesperson_id!==owner)throw Error('Could not verify draft ownership.');
 if(baseline===null){if(matches(r,desired))return r;throw Error('A new contact draft was created on another device. Reload and review it first.');}
 if(baseline.tradesperson_id!==owner||keys.some(k=>typeof baseline[k]!=='string')||!r.updated_at)throw Error('The saved draft baseline is unavailable. Reload before editing.');
 const patch={};
 for(const key of keys){
  if(desired[key]===baseline[key])continue;
  if(r[key]!==baseline[key]&&r[key]!==desired[key])throw Error('This contact field changed on another device. Reload and review the saved text.');
  if(r[key]!==desired[key])patch[key]=desired[key];
 }
 if(!Object.keys(patch).length)return r;
 return confirmedWrite({write:()=>db.from(table).update({...patch,updated_at:clock().toISOString()}).eq('tradesperson_id',owner).eq('updated_at',r.updated_at).select('*').maybeSingle(),verify:read,matches:row=>matches(row,patch)});
}

export async function saveRadarPreferences(db,owner,baseline,input,clock=()=>new Date()){
 const desired=validateRadarPrefs(input),table='trade_suite_radar_prefs',keys=Object.keys(desired);
 if(baseline===undefined)throw Error('Refresh the saved Radar preferences before changing them.');
 const auth=await db.auth.getUser();if(auth.error||auth.data?.user?.id!==owner)throw Error('Sign in to your original business account.');
 const read=()=>db.from(table).select('*').eq('tradesperson_id',owner).maybeSingle(),response=await read();
 if(response.error)throw Error('Could not confirm the Radar preferences.');
 const prior=response.data;
 const equivalent=(key,a,b)=>['max_distance_miles','minimum_job_value'].includes(key)?a!=null&&b!=null&&Number(a)===Number(b):a===b;
 const matches=(row,fields)=>!!row&&row.tradesperson_id===owner&&Object.entries(fields).every(([k,v])=>equivalent(k,row[k],v));
 if(!prior){if(baseline!==null)throw Error('Radar preferences were removed. Refresh before saving.');
  return confirmedWrite({write:()=>db.from(table).insert({tradesperson_id:owner,...desired,updated_at:clock().toISOString()}).select('*').maybeSingle(),verify:read,matches:r=>matches(r,desired)});
 }
 if(prior.tradesperson_id!==owner)throw Error('Preference ownership unavailable.');
 if(baseline===null){if(matches(prior,desired))return prior;throw Error('Radar preferences were created on another device. Refresh and review them.');}
 if(baseline.tradesperson_id!==owner||!prior.updated_at)throw Error('Could not verify your previous preference revision.');
 const patch={};for(const k of keys){
  if(equivalent(k,desired[k],baseline[k]))continue;
  if(!equivalent(k,prior[k],baseline[k])&&!equivalent(k,prior[k],desired[k]))throw Error('This Radar preference changed on another device. Refresh and review it.');
  if(!equivalent(k,prior[k],desired[k]))patch[k]=desired[k];
 }
 if(!Object.keys(patch).length)return prior;
 return confirmedWrite({write:()=>db.from(table).update({...patch,updated_at:clock().toISOString()}).eq('tradesperson_id',owner).eq('updated_at',prior.updated_at).select('*').maybeSingle(),verify:read,matches:r=>matches(r,patch)});
}

export {crewHoursSummary,assertCrewWorkerDay,crewPeriodStart} from './crewHours.mjs';
