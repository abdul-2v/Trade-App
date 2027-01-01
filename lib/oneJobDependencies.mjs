import {civilDocumentDate,offsetDocumentDate,ukDocumentToday} from './documentMoney.mjs';
const text=v=>typeof v==='string'?v.trim():'';
export function oneJobDateISO(v){
 const match=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text(v));
 const iso=match?match[3]+'-'+match[2]+'-'+match[1]:text(v);
 return civilDocumentDate(iso)&&iso.slice(0,4)>='1900'?iso:'';
}
export function oneJobWholeDays(value,min=0,max=365){
 if(value==null||typeof value==='string'&&!value.trim())return null;
 if(typeof value!=='string'&&typeof value!=='number'||!/^\d{1,3}$/.test(String(value).trim()))return 'invalid';
 const n=Number(value);return Number.isInteger(n)&&n>=min&&n<=max?n:'invalid';
}
export function validateOneJobDependencies(stages,today=ukDocumentToday()){
 const rows=Array.isArray(stages)?stages.map(s=>s&&typeof s==='object'?s:{}):[],byId=new Map(rows.map(s=>[s.id,s])),issues=[],seen=new Set();
 for(const [i,s] of rows.entries()){
  const name='Stage '+(i+1),parent=text(s.dependsOnId),duration=oneJobWholeDays(s.durationDays,1,365),lag=oneJobWholeDays(s.waitDays,0,365);
  if(!s.id||seen.has(s.id))issues.push(name+' has a missing or duplicate identifier.');seen.add(s.id);
  if(duration==='invalid')issues.push(name+': enter 1–365 whole calendar days for duration, or leave it blank.');
  if(lag==='invalid')issues.push(name+': enter 0–365 whole days of waiting, or leave it blank.');
  if(s.dependsOnId!=null&&typeof s.dependsOnId!=='string'||parent&&(parent===s.id||!byId.has(parent)))issues.push(name+': choose a different existing dependency.');
  if(!parent&&lag!==null&&lag!=='invalid')issues.push(name+': choose a dependency before entering a waiting period.');
  if(s.status==='done'&&text(s.completedOn)){const completed=oneJobDateISO(s.completedOn);if(!completed||completed>today)issues.push(name+': enter a real completion date on or before today.');}
 }
 const done=new Set(),visiting=new Set();
 function visit(id){
  if(done.has(id))return;
  if(visiting.has(id)){issues.push('Two or more stages depend on each other. Remove the circular dependency.');return;}
  visiting.add(id);const parent=text(byId.get(id)?.dependsOnId);if(parent&&byId.has(parent)&&parent!==id)visit(parent);
  visiting.delete(id);done.add(id);
 }
 for(const id of byId.keys())visit(id);
 return [...new Set(issues)];
}
// Explicit finish-to-start planning only, in civil calendar days. A stage
// can overlap any other stage that the user hasn't linked. No job booking,
// prescribed cure times or automatic edits are implied.
export function oneJobDependencyPlan(stages,today=ukDocumentToday()){
 const rows=Array.isArray(stages)?stages.map(s=>s&&typeof s==='object'?s:{}):[],issues=validateOneJobDependencies(rows,today);
 if(issues.length)return {issues,rows:[],conflicts:[],unresolved:[]};
 const byId=new Map(rows.map(s=>[s.id,s])),memo=new Map();
 const visit=id=>{
  if(memo.has(id))return memo.get(id);
  const stage=byId.get(id),dependsOnId=text(stage.dependsOnId),parent=dependsOnId?byId.get(dependsOnId):null;
  const target=oneJobDateISO(stage.targetDate||stage.target_date),duration=oneJobWholeDays(stage.durationDays,1,365),lag=oneJobWholeDays(stage.waitDays,0,365);
  const actualCompletion=stage.status==='done'?oneJobDateISO(stage.completedOn):'';
  let earliestStart='',dependencyBasis='',unresolvedReason='';
  if(parent){
   const earlier=visit(parent.id);
   if(lag===null)unresolvedReason='Enter the waiting days after the predecessor (0 if none).';
   else if(!earlier.finishForDependency)unresolvedReason='Predecessor needs a planned start and duration or an actual completion date.';
   else {earliestStart=offsetDocumentDate(earlier.finishForDependency,1+lag);dependencyBasis=earlier.actualCompletion?'recorded completion':'planning scenario';}
  }
  const conflict=!!(target&&earliestStart&&target<earliestStart);
  const scenarioStart=target&&earliestStart?(target>earliestStart?target:earliestStart):target||earliestStart;
  const scenarioFinish=scenarioStart&&typeof duration==='number'?offsetDocumentDate(scenarioStart,duration-1):'';
  const finishForDependency=actualCompletion||(!unresolvedReason?scenarioFinish:'');
  const result={id,dependsOnId,predecessorTitle:parent?text(parent.task||parent.title)||'Earlier stage':'',durationDays:duration,waitDays:lag,targetStart:target,earliestStart,scenarioStart,scenarioFinish,actualCompletion,finishForDependency,dependencyBasis,unresolvedReason,conflict,waitingOnCompletion:!!parent&&parent.status!=='done'&&stage.status!=='done'};
  memo.set(id,result);return result;
 };
 const result=rows.map(s=>visit(s.id));
 return {issues,rows:result,conflicts:result.filter(r=>r.conflict),unresolved:result.filter(r=>r.unresolvedReason)};
}
export function removeOneJobStageAndLinks(stages,removedId){
 return stages.filter(s=>s.id!==removedId).map(s=>s.dependsOnId===removedId?{...s,dependsOnId:'',waitDays:null}:s);
}
