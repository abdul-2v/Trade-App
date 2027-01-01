export const oneJobTrades=['Plumber','Electrician','Builder','Heating','Locksmith','Carpenter','Roofer','Multi-trade','Mechanic','Engineer','Gas Engineer','Handyman','Painter & Decorator','Plasterer','Tiler','Bricklayer','Landscaper','Groundworker','Glazier','Flooring Fitter','Drainage Engineer','HVAC Engineer','Welder','Joiner','Appliance Repair','Other'] as const;
type Trade=(typeof oneJobTrades)[number];
type StageStatus='planned'|'requested'|'booked'|'done';
export type OneJobStage={id:string;trade:Trade;task:string;status:StageStatus;targetDate?:string;note?:string};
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

export function oneJobIssue(draft:OneJobDraft){
 if(draft.title.trim().length<3||draft.title.trim().length>160)return 'Enter a project name between 3 and 160 characters.';
 if(draft.address.trim().length>300||draft.brief.trim().length>1500)return 'Shorten your address or project brief before saving.';
 if(!draft.stages.length||draft.stages.length>20)return 'Add between 1 and 20 trade stages.';
 for(let i=0;i<draft.stages.length;i++){
  const stage=draft.stages[i];
  if(!stage.task.trim()||stage.task.trim().length>220)return 'Enter a task in stage '+(i+1)+' (up to 220 characters).';
  if(stage.targetDate?.trim()&&!stageDateLabel(stage.targetDate))return 'Enter a real date in DD/MM/YYYY format for stage '+(i+1)+'.';
  if((stage.note?.trim().length||0)>600)return 'Shorten the note for stage '+(i+1)+' to 600 characters.';
 }
 return '';
}

export function moveOneJobStage(stages:OneJobStage[],index:number,delta:-1|1){
 const to=index+delta;
 if(!Number.isInteger(index)||index<0||index>=stages.length||to<0||to>=stages.length)return stages;
 const copy=[...stages];
 const [stage]=copy.splice(index,1);
 copy.splice(to,0,stage);
 return copy;
}

// Postgres jsonb may return object keys in a different order. Match the
// business fields, including ordered stages, rather than raw JSON text.
export function sameOneJobFields(row:OneJobProject,wanted:Pick<OneJobProject,'title'|'address'|'brief'|'stages'>){
 return row.title===wanted.title&&row.address===wanted.address&&row.brief===wanted.brief&&
  Array.isArray(row.stages)&&row.stages.length===wanted.stages.length&&row.stages.every((actual,i)=>{
   const next=wanted.stages[i];
   return actual.id===next.id&&actual.trade===next.trade&&actual.task===next.task&&actual.status===next.status&&
    (actual.note??'')===(next.note??'')&&(actual.targetDate??'')===(next.targetDate??'');
  });
}

function dayKey(value?:string){const s=stageDateLabel(value);if(!s)return '';const [d,m,y]=s.split('/');return y+'-'+m+'-'+d;}
function londonDay(now:Date){const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const get=(t:string)=>parts.find(p=>p.type===t)?.value||'';return get('year')+'-'+get('month')+'-'+get('day');}
/** Planning observations, not bookings/dependency inference. Stages may legitimately overlap. */
export function oneJobScheduleInsights(stages:OneJobStage[],now=new Date()){
 const today=londonDay(now),open=stages.filter(s=>s.status!=='done');
 const overdue=open.filter(s=>{const date=dayKey(s.targetDate);return date&&date<today;});
 const dueToday=open.filter(s=>dayKey(s.targetDate)===today);
 const undated=open.filter(s=>!dayKey(s.targetDate));
 const dated=open.filter(s=>dayKey(s.targetDate)).sort((a,b)=>dayKey(a.targetDate).localeCompare(dayKey(b.targetDate)));
 const orderConflicts:{earlier:OneJobStage;later:OneJobStage}[]=[];
 let previous:OneJobStage|undefined;
 for(const stage of open){const date=dayKey(stage.targetDate);if(!date)continue;if(previous&&dayKey(previous.targetDate)>date)orderConflicts.push({earlier:previous,later:stage});previous=stage;}
 return {overdue,dueToday,undated,earliest:dated[0]??null,orderConflicts,booked:open.filter(s=>s.status==='booked').length,requested:open.filter(s=>s.status==='requested').length};
}
