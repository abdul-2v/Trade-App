export type PlanMode='budget'|'hire'|'snags';
export type SnagPriority='standard'|'priority';
export type PlanRow={id:string;label:string;estimated:string;paid:string;done:boolean;location?:string;priority?:SnagPriority;privateNote?:string};
export type Plan={title:string;limit:string;contingency:number;rows:PlanRow[]};
export function moneyPence(value:string):number|null{
 const text=value.trim();if(!text)return 0;
 if(!/^\d{1,9}(?:\.\d{0,2})?$/.test(text))return null;
 const [p,d='']=text.split('.');
 return Number(p)*100+Number(d.padEnd(2,'0'));
}
export function budgetSummary(p:Plan){
 const limit=moneyPence(p.limit);if(limit===null)return null;
 let estimated=0,paid=0;
 for(const row of p.rows){const e=moneyPence(row.estimated),a=moneyPence(row.paid);if(e===null||a===null)return null;estimated+=e;paid+=a;}
 const reserve=Math.round(estimated*p.contingency/100),planned=estimated+reserve;
 return {limit,estimated,paid,reserve,planned,remaining:limit-planned};
}
export function budgetForecast(plan:Plan){
 const totals=budgetSummary(plan);
 if(!totals)return null;
 const outstanding=plan.rows.reduce((sum,row)=>sum+(row.done?0:Math.max(0,(moneyPence(row.estimated)||0)-(moneyPence(row.paid)||0))),0);
 const estimatedFinal=totals.paid+outstanding;
 return {outstanding,estimatedFinal,withReserve:estimatedFinal+totals.reserve,headroom:totals.limit-estimatedFinal-totals.reserve};
}
export function openSnags(rows:PlanRow[]){
 const open=rows.filter(x=>!x.done);
 return [...open.filter(x=>x.priority==='priority'),...open.filter(x=>x.priority!=='priority')];
}
export function snagShareLines(title:string,rows:PlanRow[]){
 return [title,'Outstanding snag list',...openSnags(rows).map(x=>(x.priority==='priority'?'[Priority] ':'')+x.label+(x.location?.trim()?' ('+x.location.trim()+')':''))];
}

const hireLabels=['Obtain an itemised written quote and compare alternatives','Check relevant qualifications or registration for the work','Ask for evidence of appropriate insurance','Agree the work included, exclusions and materials in writing','Agree dates, payment stages and how extra work is approved','Agree how defects and completion will be handled','Confirm certificates, receipts or warranties needed at handover'];
export function initialPlan(mode:PlanMode):Plan{
 return {title:'',limit:'',contingency:10,rows:(mode==='hire'?hireLabels:[]).map((label,i)=>({id:'check-'+i,label,estimated:'',paid:'',done:false}))};
}
export function parsePlan(raw:string,mode:PlanMode):Plan{
 const p=JSON.parse(raw) as Plan;
 if(!p||typeof p.title!=='string'||typeof p.limit!=='string'||![0,5,10,15,20].includes(p.contingency)||!Array.isArray(p.rows)||p.rows.length>100)throw Error('Invalid plan');
 const ids=new Set<string>();
 for(const r of p.rows){if(!r||typeof r.id!=='string'||ids.has(r.id)||typeof r.label!=='string'||typeof r.estimated!=='string'||typeof r.paid!=='string'||typeof r.done!=='boolean'||(r.location!==undefined&&(typeof r.location!=='string'||r.location.length>100))||(r.priority!==undefined&&!['standard','priority'].includes(r.priority))||(r.privateNote!==undefined&&(typeof r.privateNote!=='string'||r.privateNote.length>500)))throw Error('Invalid plan item');ids.add(r.id);}
 return p;
}
