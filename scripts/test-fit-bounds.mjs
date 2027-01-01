import assert from 'node:assert/strict';
import {dimensionalBounds} from '../lib/fitBounds.mjs';
import {calculateSpecialist,specialistTools,specialistExamples} from '../lib/specialistTools.mjs';
let seed=76543;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
const input=n=>n/1e3;
for(let i=0;i<1000;i++){
 const a=[1000+rand(1000000),1000+rand(1000000),1000+rand(1000000)],r=a.map(x=>Math.max(1,x+rand(40001)-20000)),m=rand(20001);
 const result=dimensionalBounds(a.map(input),r.map(input),input(m));
 const d=a.map((x,j)=>x-r[j]),lo=d.map(x=>x-m),hi=d.map(x=>x+m);
 assert.deepEqual(result.nominal,d.map(input));assert.deepEqual(result.lower,lo.map(input));assert.deepEqual(result.upper,hi.map(input));
 const combinations=Array.from({length:8},(_,mask)=>d.map((x,j)=>x+((mask>>j)&1?m:-m)));
 const any=combinations.some(c=>c.every(x=>x>=0)),all=combinations.every(c=>c.every(x=>x>=0)),positive=combinations.every(c=>c.every(x=>x>0));
 assert.equal(result.state,!any?'short':positive?'positive':all?'boundary':'uncertain');
}
assert.equal(dimensionalBounds([600],[600],null).state,'unknown');assert.equal(dimensionalBounds([600],[600],0).state,'boundary');assert.equal(dimensionalBounds([600],[601],1).state,'uncertain');assert.equal(dimensionalBounds([600],[602],1).state,'short');
assert.deepEqual(dimensionalBounds([600.000001],[600],.000001).lower,[0]);assert.throws(()=>dimensionalBounds([1.0000001],[1],0),/six decimal/);
const names=['Replacement appliance fit','Boiler casing fit check','Door clearance geometry','Furniture clearance checker','Kitchen clearance check','Recess fit calculator','Door fit & trim check','Drawer clearance check','Sealed unit fit check'];
for(const name of names){
 const tool=specialistTools.find(t=>t.name===name);assert(tool);const values=specialistExamples(tool),field=tool.fields.length-1;assert(tool.fields[field].optional);
 const withBound=calculateSpecialist(tool,values),without=calculateSpecialist(tool,{...values,[field]:''});
 assert.equal(withBound.error,'');assert.equal(without.error,'');assert.match(without.results.find(x=>x.label==='Allowance check').value,/Not evaluated/);
 assert(withBound.results.some(r=>r.label.includes('possible clearance')));assert(calculateSpecialist(tool,{...values,[field]:'-1'}).error);
}
const appliance=specialistTools.find(t=>t.name==='Replacement appliance fit');
const boundary=calculateSpecialist(appliance,{0:'600.1',1:'850',2:'570',3:'600',4:'840',5:'560',6:'.1'});
assert.match(boundary.results.find(x=>x.label==='Allowance check').value,/zero spare clearance/);
const uncertain=calculateSpecialist(appliance,{0:'600.1',1:'850',2:'570',3:'600',4:'840',5:'560',6:'.2'});
assert.match(uncertain.results.find(x=>x.label==='Allowance check').value,/remeasure/);
console.log('Dimensional bounds: 1,000 independently enumerated tolerance corners, 9 actual fit calculators, unknown/zero and micro-mm boundaries passed.');
