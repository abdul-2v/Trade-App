import {oneJobWholeDays,validateOneJobDependencies,oneJobDependencyPlan,removeOneJobStageAndLinks} from './oneJobDependencies.mjs';
export {removeOneJobStageAndLinks};
export const oneJobTrades=['Plumber','Electrician','Builder','Heating','Locksmith','Carpenter','Roofer','Multi-trade','Mechanic','Engineer','Gas Engineer','Handyman','Painter & Decorator','Plasterer','Tiler','Bricklayer','Landscaper','Groundworker','Glazier','Flooring Fitter','Drainage Engineer','HVAC Engineer','Welder','Joiner','Appliance Repair','Other'] as const;
type Trade=(typeof oneJobTrades)[number];
type StageStatus='planned'|'requested'|'booked'|'done';
export type OneJobStage={id:string;trade:Trade|'';task:string;status:StageStatus;targetDate?:string;note?:string;title?:string;done?:boolean;notes?:string;target_date?:string;estimate?:number|string|null;spent?:number|string|null;durationDays?:number|string|null;dependsOnId?:string|null;waitDays?:number|string|null;completedOn?:string};
export type OneJobProject={id:string;customer_id:string;title:string;address:string|null;brief:string|null;stages:OneJobStage[];updated_at:string};
export type OneJobDraft={title:string;address:string;brief:string;stages:OneJobStage[]};
export const oneJobTemplates=[
 {name:'Bathroom refurbishment',stages:[['Plumber','Plumbing and sanitaryware'],['Electrician','Bathroom electrical work'],['Builder','Tiling and finishing']]},
 {name:'Kitchen renovation',stages:[['Builder','Preparation and installation'],['Plumber','Kitchen plumbing'],['Electrician','Sockets, lighting and testing']]},
 {name:'General renovation',stages:[['Builder','Site preparation and structural work'],['Electrician','Electrical work'],['Plumber','Plumbing work'],['Carpenter','Final carpentry and finishing']]},
] as const;
export const oneJobStatuses:Record<StageStatus,string>={planned:'To arrange',requested:'Enquiry in progress',booked:'Booked (manual)',done:'Completed (manual)'};

export function stageDateLabel(text?:string){
 const formatted=text?.trim()||'';
 const match=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(formatted);
 if(!match)return '';
 const [,day,month,year]=match;
 if(+year<1900)return '';
 const date=new Date(Date.UTC(+year,+month-1,+day));
 return date.getUTCDate()===+day&&date.getUTCMonth()===+month-1&&date.getUTCFullYear()===+year?formatted:'';
}

const stageRecord=(raw:unknown):Record<string,unknown>=>raw!==null&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
const text=(value:unknown)=>typeof value==='string'?value:'';
export function stageDateFromISO(value:unknown){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(text(value));return m?stageDateLabel(m[3]+'/'+m[2]+'/'+m[1]):'';
}
export function stageDateISO(value:unknown){
 const s=stageDateLabel(text(value));if(!s)return '';const [d,m,y]=s.split('/');return y+'-'+m+'-'+d;
}
// Legacy website stages stored title/done/notes and optional cost figures.
// Preserve all JSON metadata, use explicit native status if present, and
// never invent a trade, appointment or unknown budget from blank input.
export function oneJobStageView(raw:unknown):OneJobStage{
 const r=stageRecord(raw);
 const trade=oneJobTrades.includes(r.trade as Trade)?r.trade as Trade:'';
 const status=typeof r.status==='string'&&Object.prototype.hasOwnProperty.call(oneJobStatuses,r.status)?r.status as StageStatus:r.done===true?'done':'planned';
 const task=typeof r.task==='string'?r.task:text(r.title);
 const note=typeof r.note==='string'?r.note:text(r.notes);
 const targetDate=typeof r.targetDate==='string'?r.targetDate:stageDateFromISO(r.target_date);
 return {...r,id:text(r.id),trade,status,task,note,targetDate,estimate:r.estimate as OneJobStage['estimate'],spent:r.spent as OneJobStage['spent'],durationDays:r.durationDays as OneJobStage['durationDays'],dependsOnId:r.dependsOnId as OneJobStage['dependsOnId'],waitDays:r.waitDays as OneJobStage['waitDays'],completedOn:text(r.completedOn)};
}
export function stageMoneyPence(value:unknown):number|null|'invalid'{
 if(value==null||typeof value==='string'&&!value.trim())return null;
 if(typeof value!=='number'&&typeof value!=='string')return 'invalid';
 const raw=String(value).trim();
 if(!/^\d{1,9}(?:[.,]\d{1,2})?$/.test(raw))return 'invalid';
 const [whole,decimal='']=raw.split(/[.,]/);
 const pence=Number(whole)*100+Number(decimal.padEnd(2,'0'));
 return Number.isSafeInteger(pence)&&pence<=10_000_000_000?pence:'invalid';
}
export function stageMoneyText(value:unknown){
 const amount=stageMoneyPence(value);
 return typeof amount==='number'?new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(amount/100):amount==='invalid'?'Needs review':'Not recorded';
}
export function buildOneJobStage(raw:unknown):OneJobStage{
 const stage=oneJobStageView(raw),estimate=stageMoneyPence(stage.estimate),spent=stageMoneyPence(stage.spent);
 if(estimate==='invalid'||spent==='invalid')throw Error('Enter valid recorded costs or leave unknown amounts blank.');
 const task=stage.task.trim(),note=stage.note?.trim()||'',targetDate=stage.targetDate?.trim()||'';
 const duration=oneJobWholeDays(stage.durationDays,1,365),wait=oneJobWholeDays(stage.waitDays,0,365),dependsOnId=text(stage.dependsOnId).trim(),completedOn=stage.status==='done'?text(stage.completedOn).trim():'';
 if(duration==='invalid'||wait==='invalid')throw Error('Use whole calendar days for duration and waiting period.');
 return {...stage,task,title:task,note:note||undefined,notes:note,targetDate:targetDate||undefined,target_date:targetDate?stageDateISO(targetDate):undefined,done:stage.status==='done',estimate:estimate===null?null:estimate/100,spent:spent===null?null:spent/100,durationDays:duration===null?undefined:duration,dependsOnId:dependsOnId||undefined,waitDays:dependsOnId&&wait!==null?wait:undefined,completedOn:completedOn||undefined};
}
export function oneJobBudgetInsights(input:unknown[]){
 const stages=(Array.isArray(input)?input:[]).map(oneJobStageView);
 let estimatedPence=0,spentPence=0,missingEstimate=0,missingSpent=0,invalidRecords=0;
 for(const stage of stages){
  const estimate=stageMoneyPence(stage.estimate),spent=stageMoneyPence(stage.spent);
  if(typeof estimate==='number')estimatedPence+=estimate;else missingEstimate++;
  if(typeof spent==='number')spentPence+=spent;else missingSpent++;
  if(estimate==='invalid'||spent==='invalid')invalidRecords++;
 }
 return {estimatedPence,spentPence,knownEstimate:stages.length-missingEstimate,knownSpent:stages.length-missingSpent,missingEstimate,missingSpent,invalidRecords,headroom:stages.length&&missingEstimate===0&&missingSpent===0?estimatedPence-spentPence:null};
}
export function oneJobIssue(draft:OneJobDraft){
 if(draft.title.trim().length<3||draft.title.trim().length>160)return 'Enter a project name between 3 and 160 characters.';
 if(draft.address.trim().length>300||draft.brief.trim().length>1500)return 'Shorten your address or project brief before saving.';
 if(!draft.stages.length||draft.stages.length>20)return 'Add between 1 and 20 trade stages.';
 const ids=new Set<string>();
 for(let i=0;i<draft.stages.length;i++){
  const stage=oneJobStageView(draft.stages[i]);
  if(!stage.id||ids.has(stage.id))return 'Review duplicated or missing stage identifiers.';ids.add(stage.id);
  if(!stage.task.trim()||stage.task.trim().length>220)return 'Enter a task in stage '+(i+1)+' (up to 220 characters).';
  if(stage.targetDate?.trim()&&!stageDateLabel(stage.targetDate))return 'Enter a real date in DD/MM/YYYY format for stage '+(i+1)+'.';
  if((stage.note?.trim().length||0)>600)return 'Shorten the note for stage '+(i+1)+' to 600 characters.';
  if(stageMoneyPence(stage.estimate)==='invalid'||stageMoneyPence(stage.spent)==='invalid')return 'Enter valid costs in stage '+(i+1)+' (up to two decimals) or leave unknown amounts blank.';
 }
 return validateOneJobDependencies(draft.stages.map(oneJobStageView))[0]||'';
}

export function moveOneJobStage(stages:OneJobStage[],index:number,delta:-1|1){
 const to=index+delta;
 if(!Number.isInteger(index)||index<0||index>=stages.length||to<0||to>=stages.length)return stages;
 const copy=[...stages];
 const [stage]=copy.splice(index,1);
 copy.splice(to,0,stage);
 return copy;
}

// JSONB key order is not significant; amount, note, status, ordering and
// any extension fields are all significant for an exact write receipt.
const stable=(value:unknown):unknown=>Array.isArray(value)?value.map(stable):value!==null&&typeof value==='object'?Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,stable(v)])):value;
export function sameOneJobStage(a:unknown,b:unknown){return JSON.stringify(stable(a))===JSON.stringify(stable(b));}
export function sameOneJobFields(row:OneJobProject,wanted:Pick<OneJobProject,'title'|'address'|'brief'|'stages'>){
 return row.title===wanted.title&&row.address===wanted.address&&row.brief===wanted.brief&&Array.isArray(row.stages)&&sameOneJobStage(row.stages,wanted.stages);
}

function dayKey(value?:string){const s=stageDateLabel(value);if(!s)return '';const [d,m,y]=s.split('/');return y+'-'+m+'-'+d;}
function londonDay(now:Date){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const get=(t:string)=>parts.find(p=>p.type===t)?.value||'';return get('year')+'-'+get('month')+'-'+get('day');}
/** Planning observations, not bookings/dependency inference. Stages may legitimately overlap. */
export function oneJobScheduleInsights(stages:OneJobStage[],now=new Date()){
 const today=londonDay(now),open=stages.map(oneJobStageView).filter(s=>s.status!=='done');
 const overdue=open.filter(s=>{const date=dayKey(s.targetDate);return date&&date<today;});
 const dueToday=open.filter(s=>dayKey(s.targetDate)===today);
 const undated=open.filter(s=>!dayKey(s.targetDate));
 const dated=open.filter(s=>dayKey(s.targetDate)).sort((a,b)=>dayKey(a.targetDate).localeCompare(dayKey(b.targetDate)));
 const orderConflicts:{earlier:OneJobStage;later:OneJobStage}[]=[];
 let previous:OneJobStage|undefined;
 for(const stage of open){const date=dayKey(stage.targetDate);if(!date)continue;if(previous&&dayKey(previous.targetDate)>date)orderConflicts.push({earlier:previous,later:stage});previous=stage;}
 return {dependencyPlan:oneJobDependencyPlan(stages.map(oneJobStageView),today),overdue,dueToday,undated,earliest:dated[0]??null,orderConflicts,booked:open.filter(s=>s.status==='booked').length,requested:open.filter(s=>s.status==='requested').length};
}
