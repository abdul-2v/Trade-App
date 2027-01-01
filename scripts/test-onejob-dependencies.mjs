import assert from 'node:assert/strict';
import {oneJobDependencyPlan,validateOneJobDependencies,removeOneJobStageAndLinks} from '../lib/oneJobDependencies.mjs';
const today='2027-01-01';
const iso=n=>new Date(Date.UTC(2027,0,1+n)).toISOString().slice(0,10);
let seed=231719;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
for(let t=0;t<500;t++){
 const count=2+rand(12),rows=[],expected=[];
 for(let i=0;i<count;i++){
  const parent=i&&rand(4)!==0?rand(i):-1,target=rand(60),duration=1+rand(10),wait=rand(9);
  const earliest=parent<0?null:expected[parent].finish+1+wait;
  const start=earliest===null?target:Math.max(earliest,target);
  expected.push({start,finish:start+duration-1,earliest,conflict:earliest!==null&&target<earliest});
  rows.push({id:'stage'+i,task:'Task '+i,status:'planned',targetDate:iso(target),durationDays:String(duration),...(parent>=0?{dependsOnId:'stage'+parent,waitDays:wait}:{})});
 }
 // User may reorder the list; timing must follow IDs rather than display order.
 const plan=oneJobDependencyPlan(rows.reverse(),today);assert.deepEqual(plan.issues,[]);
 for(const r of plan.rows){const e=expected[Number(r.id.slice(5))];assert.equal(r.scenarioStart,iso(e.start));assert.equal(r.scenarioFinish,iso(e.finish));assert.equal(r.earliestStart,e.earliest===null?'':iso(e.earliest));assert.equal(r.conflict,e.conflict);}
}
const a={id:'a',task:'Prepare',status:'done',completedOn:'31/12/2026',targetDate:'2027-01-10',durationDays:3};
const b={id:'b',task:'Install',status:'planned',dependsOnId:'a',waitDays:2,durationDays:4,targetDate:'2027-01-02'};
let p=oneJobDependencyPlan([b,a],today);assert.equal(p.rows[0].earliestStart,'2027-01-03');assert.equal(p.rows[0].scenarioFinish,'2027-01-06');assert.equal(p.rows[0].dependencyBasis,'recorded completion');assert.equal(p.rows[0].waitingOnCompletion,false);
p=oneJobDependencyPlan([{...a,status:'planned',durationDays:''},b,{id:'c',task:'Third',dependsOnId:'b',waitDays:0,durationDays:2}],today);assert.equal(p.unresolved.length,2);
assert.equal(oneJobDependencyPlan([a,{...b,waitDays:''}],today).unresolved.length,1);
for(const rows of [[{...a,dependsOnId:'b',waitDays:0},b],[a,{...b,dependsOnId:'b'}],[a,{...b,dependsOnId:'missing'}],[a,{...b,waitDays:'1.5'}],[a,{...b,durationDays:0}],[{...a,completedOn:'02/01/2027'},b],[a,{...b,id:'a'}],[a,{...b,dependsOnId:'',waitDays:0}]])assert(validateOneJobDependencies(rows,today).length);
assert.deepEqual(removeOneJobStageAndLinks([a,b],'a'),[{...b,dependsOnId:'',waitDays:null}]);
console.log('OneJob: 500 independent civil-day DAG scenarios, actual completion, target conflicts, unresolved chains, cycles, and removal passed.');
