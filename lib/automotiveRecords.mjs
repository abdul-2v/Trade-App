import {civilUKDay,londonDay,addCivilDays} from './businessSuiteWorkflows.mjs';
import {documentPricePence} from './documentMoney.mjs';

const text=v=>String(v??'').trim();
const nonnegativeWhole=v=>/^\d{1,8}$/.test(text(v))?Number(v):null;
const check=(value,label,limit=2000)=>{if(!text(value)||text(value).length>limit)throw Error('Enter '+label+' before saving.');};
const date=(value,label,today,allowFuture=false)=>{const day=civilUKDay(value);if(!day||(!allowFuture&&day>today))throw Error('Enter a real '+label+(allowFuture?'':' on or before today')+' (YYYY-MM-DD).');return day;};

/** Validate the record's purpose, not the car's roadworthiness. Legacy records
 * stay readable; new/updated records require enough actual data to be useful. */
export function validateAutomotiveRecordPurpose(def,data,today=londonDay()){
 switch(def.id){
  case 'health':
   if(!def.inbox&&!def.fields.some(f=>f.key.startsWith('check')&&data[f.key]&&data[f.key]!=='Not checked')&&!text(data.notes))throw Error('Record an actual observation or finding.');
   break;
  case 'damage':
   if(!Array.isArray(data.areas)||!data.areas.length)throw Error('Select the panel or area where damage was observed.');
   check(data.damageType,'the damage type');check(data.details,'what you observed');break;
  case 'parts':
   check(data.part,'the part or reference');check(data.status,'the part status');break;
  case 'service-check':
   if(!def.fields.some(f=>data[f.key]&&data[f.key]!=='Not done')&&!text(data.notes))throw Error('Record a completed check, an outstanding item or an observation.');break;
  case 'evidence':
   check(data.stage,'the evidence stage');check(data.component,'the component');check(data.description,'the work or observation');break;
  case 'approval':
   check(data.scope,'the additional work');check(data.reason,'the reason for it');
   if(documentPricePence(data.price)===null)throw Error('Enter the proposed price, including zero only if nothing is charged.');break;
  case 'handover':
   if(nonnegativeWhole(data.miles)===null)throw Error('Enter actual whole mileage.');
   check(data.condition,'the observed collection condition');check(data.keys,'the keys/items returned or none');break;
  case 'service-history':
   const serviceDate=date(data.date,'service date',today);
   if(nonnegativeWhole(data.miles)===null)throw Error('Enter actual whole service mileage.');
   check(data.work,'the completed work');if(data.due&&(!civilUKDay(data.due)||data.due<serviceDate))throw Error('Next service date cannot precede the actual service.');
   break;
  case 'progress':
   if(!def.inbox){check(data.stage,'the progress stage');check(data.update,'the actual progress update');if(data.expected&&!civilUKDay(data.expected))throw Error('Check the expected completion date.');}
   break;
  case 'warning':
   check(data.symbol,'the warning symbol');check(data.colour,'the warning colour');check(data.behaviour,'when the light appears');break;
  case 'symptom':
   check(data.symptom,'what is happening');check(data.when,'when the symptom occurs');break;
  case 'reminders':
   check(data.name,'a reminder name');date(data.due,'due date',today,true);check(data.reference,'the source of the date');break;
  case 'running':
   date(data.date,'expense date',today);check(data.category,'the expense category');
   if(documentPricePence(data.cost)===null)throw Error('Enter the actual cost.');break;
  case 'compare':
   check(data.a,'the first garage');check(data.b,'the second garage');check(data.scopeA,'the first quote scope');check(data.scopeB,'the second quote scope');break;
  case 'documents':
   check(data.name,'the document name');check(data.category,'the document type');date(data.date,'document date',today);break;
  case 'breakdown':
   check(data.location,'the location');check(data.symptoms,'what happened');break;
  case 'used':
   if(!def.fields.some(f=>data[f.key]&&data[f.key]!=='Not checked')&&!text(data.notes))throw Error('Record an actual observation before saving.');break;
  case 'tyres':
   check(data.position,'the tyre position');date(data.date,'check date',today);break;
  case 'maintenance':
   check(data.item,'the maintenance item');
   if(!data.due&&nonnegativeWhole(data.mileage)===null)throw Error('Enter a confirmed next date or mileage.');
   if(data.due)date(data.due,'due date',today,true);
   if(data.mileage&&nonnegativeWhole(data.mileage)===null)throw Error('Use whole next-due mileage.');
   check(data.reference,'the interval source or mechanic instruction');break;
 }
 return data;
}
export function vehicleInspectionSummary(def,data){
 const choices=def.fields.filter(f=>f.type==='choice'&&/^(check|service|used)\d+$/.test(f.key));
 if(!choices.length)return null;
 let untouched=0,observed=0,attention=0,urgent=0,na=0;
 const findings=[];
 for(const f of choices){
  const v=data[f.key];
  if(!v||['Not checked','Not done'].includes(v)){untouched++;continue;}
  if(v==='Not applicable'){na++;continue;}
  observed++;
  if(['Attention','Concern','Needs professional check','Needs attention','Urgent attention'].includes(v)){attention++;findings.push({label:f.label,status:v});}
  if(v==='Urgent attention')urgent++;
 }
 return {total:choices.length,observed,attention,urgent,untouched,na,findings};
}
export function runningExpenseSummary(records,{period='all',today=londonDay()}={}){
 const start=period==='month'?today.slice(0,7)+'-01':period==='year'?today.slice(0,4)+'-01-01':null;
 let pence=0,review=0,missingDate=0,included=0;
 const categories={};
 for(const r of records.filter(r=>r.kind==='running')){
  const data=r.data||{},day=civilUKDay(data.date),value=documentPricePence(data.cost,Number.MAX_SAFE_INTEGER);
  if(day&&day>today){missingDate++;review++;continue;}
  if(!day){missingDate++;if(start)continue;}
  if(start&&day<start)continue;
  if(value===null||!Number.isSafeInteger(pence+value)){review++;continue;}
  pence+=value;included++;
  const category=['Fuel','Insurance','Tax','Service','Repair','MOT','Other'].includes(data.category)?data.category:'Uncategorised';
  categories[category]=(categories[category]||0)+value;
 }
 return {pence,review,missingDate,included,categories:Object.entries(categories).map(([label,pence])=>({label,pence})).sort((a,b)=>b.pence-a.pence)};
}
export function maintenanceTimeline(vehicle,records,today=londonDay()){
 const items=[];
 const mileage=nonnegativeWhole(vehicle?.mileage);
 const add=(title,due,miles=null,source='Recorded date')=>{
  const day=civilUKDay(due),target=nonnegativeWhole(miles);
  if(!day&&target===null)return;
  const remaining=target!==null&&mileage!==null?target-mileage:null;
  const days=day?Math.round((Date.parse(day+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000):null;
  const status=days!==null&&days<0||remaining!==null&&remaining<0?'Overdue':days===0||remaining===0?'Due today / mileage reached':
   (days!==null&&days<=30||remaining!==null&&remaining<=500)?'Coming up':day||remaining!==null?'Upcoming':'Mileage not recorded';
  items.push({title,due:day||'',mileage:target,remainingMiles:remaining,days,status,source});
 };
 add('MOT',vehicle?.mot_due,null,'Vehicle saved date');add('Service',vehicle?.service_due,null,'Vehicle saved date');
 // A superseded historic service entry must not repeatedly show the old due date.
 const history=records.filter(r=>r.kind==='service-history'&&civilUKDay(r.data?.date)&&r.data.date<=today).sort((a,b)=>String(b.data.date).localeCompare(String(a.data.date))||String(b.created_at??'').localeCompare(String(a.created_at??'')))[0];
 if(history?.data?.due&&history.data.due!==vehicle?.service_due)add('Service · latest service record',history.data.due,null,'Last service entry');
 // Repeated reminders are separate saved records. Keep them distinct, and do not
 // infer completion or a manufacturer interval from an old entry.
 for(const r of records.filter(r=>['reminders','maintenance'].includes(r.kind))){
  const d=r.data||{};add(d.name||d.item||r.title,d.due,d.mileage,d.reference||'Recorded reminder');
 }
 const rank={'Overdue':0,'Due today / mileage reached':1,'Coming up':2,'Upcoming':3,'Mileage not recorded':4};
 return items.sort((a,b)=>rank[a.status]-rank[b.status]||String(a.due||'9999').localeCompare(String(b.due||'9999'))||(a.remainingMiles??Infinity)-(b.remainingMiles??Infinity));
}

// Saved measured fuel entries are independent user records, not receipts or
// live fuel consumption. Combine distance and litres before calculating MPG
// (an arithmetic mean of individual MPGs is wrong for varying trip lengths).
export function fuelHistorySummary(records){
 const numericTrip=value=>{
  const raw=String(value??'').trim().replace(',','.');
  if(!/^(?:\d+(?:\.\d{1,6})?|\.\d{1,6})$/.test(raw))return null;
  const n=Number(raw);return Number.isFinite(n)&&n>=.01&&n<=1000000?n:null;
 };
 const byId=new Map(),conflicts=new Set();let missingId=0,duplicates=0,review=0,missingCost=0;
 for(const r of records.filter(r=>r.kind==='fuel')){
  const id=text(r.id),d=r.data||{},miles=numericTrip(d.distance),litres=numericTrip(d.litres),cost=documentPricePence(d.cost),entry={miles,litres,cost};
  if(!id){missingId++;continue;}
  if(byId.has(id)){
   if(JSON.stringify(byId.get(id))===JSON.stringify(entry))duplicates++;
   else conflicts.add(id);
  }else byId.set(id,entry);
 }
 let miles=0,litres=0,pence=0,included=0,minMpg=Infinity,maxMpg=0;
 for(const [id,row] of byId){
  if(conflicts.has(id)||row.miles===null||row.litres===null){review++;continue;}
  miles+=row.miles;litres+=row.litres;included++;
  const mpg=row.miles*4.54609/row.litres;minMpg=Math.min(minMpg,mpg);maxMpg=Math.max(maxMpg,mpg);
  if(row.cost===null||!Number.isSafeInteger(pence+row.cost))missingCost++;
  else pence+=row.cost;
 }
 review+=missingId;
 return {included,review,duplicates,missingCost,miles,litres,pence,
  mpg:included?miles*4.54609/litres:null,litresPer100Km:included?litres*100/(miles*1.609344):null,
  minMpg:included?minMpg:null,maxMpg:included?maxMpg:null,
  pencePerMile:included&&!missingCost?pence/miles:null};
}
