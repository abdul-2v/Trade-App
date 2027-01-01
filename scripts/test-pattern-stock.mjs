import assert from 'node:assert/strict';
import {planPatternRolls,planPatternFabric} from '../lib/patternStock.mjs';
import {calculateSpecialist,specialistTools} from '../lib/specialistTools.mjs';
const close=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' vs '+b);
let seed=238691,improved=0,saved=0,scenarios=0;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
// Centimetre-based independent reference: enumerate the next matching start in
// whole centimetres, not the implementation's micro-unit remainder formula.
function start(cursor,phase,repeat){while(repeat&&cursor%repeat!==phase)cursor++;return cursor;}
for(let i=0;i<1200;i++){
 const h=60+rand(220),repeat=rand(100)+1,offset=rand(repeat),trim=rand(25),L=h+trim+repeat+rand(650),count=3+rand(35),rw=53;
 const plan=planPatternRolls({width:rw*count/100,rollWidth:rw/100,height:h/100,rollLength:L/100,repeat:repeat/100,offset:offset/100,trim:trim/100});
 let seq=1,cursor=trim;for(let d=0;d<count;d++){const p=d*offset%repeat;let a=start(cursor,p,repeat);if(a+h>L){seq++;cursor=trim;a=start(cursor,p,repeat);}cursor=a+h;}
 assert.equal(plan.baselineRolls,seq);assert(plan.rolls<=seq);assert(plan.rolls>=plan.lowerBound);
 const actual=[];
 for(const b of plan.bins){let prev=trim;
  for(const c of b.cuts){const a=Math.round(c.start*100),z=Math.round(c.end*100),p=(c.drop-1)*offset%repeat;assert.equal(a,start(prev,p,repeat));assert.equal(z-a,h);assert(z<=L);actual.push(c.drop);prev=z;}
  close(b.used,prev/100);
 }
 assert.deepEqual(actual.sort((a,b)=>a-b),Array.from({length:count},(_,j)=>j+1));if(plan.rolls<seq){improved++;saved+=seq-plan.rolls;}scenarios++;
}
assert(improved>20,'expected genuine improvement');
const plain=planPatternRolls({width:4,rollWidth:1,height:2.4,rollLength:9.9});assert.equal(plain.rolls,1);assert.equal(plain.provenOptimal,true);
const edge=planPatternRolls({width:2,rollWidth:1,height:1.000001,rollLength:2.000001});assert.equal(edge.rolls,2);
assert.throws(()=>planPatternRolls({width:1,rollWidth:1,height:1.0000001,rollLength:2}),/six decimal/);
assert.throws(()=>planPatternRolls({width:2,rollWidth:1,height:1,rollLength:1.1,repeat:0.4,offset:.2}),/pattern phase/);
for(let i=0;i<500;i++){
 const h=50+rand(280),hems=rand(20),r=rand(100)+1,offset=rand(r),trim=rand(40),n=1+rand(25),increment=1+rand(30);
 let cursor=trim;
 for(let j=0;j<n;j++)cursor=start(cursor,(j*offset)%r,r)+h+hems;
 const p=planPatternFabric({height:h/100,hems:hems/100,repeat:r/100,offset:offset/100,trim:trim/100,drops:n,saleIncrement:increment/100});
 close(p.minimum,cursor/100);close(p.purchase,Math.ceil(cursor/increment)*increment/100);close(p.matchingLoss,(cursor-trim-(h+hems)*n)/100);
}
const fabric=planPatternFabric({height:2.2,hems:.15,repeat:.32,drops:4,saleIncrement:.1});close(fabric.minimum,10.03);close(fabric.purchase,10.1);
const specialist=specialistTools.find(t=>t.name==='Fabric drop planner');
const out=calculateSpecialist(specialist,{0:'2.2',1:'.32',2:'4',3:'.15'});assert.equal(out.error,'');assert.equal(out.results.find(x=>x.label==='Total fabric (m)').value,'10.03');
assert.match(calculateSpecialist(specialist,{0:'2.2',1:'.32',2:'4',3:'.15',4:'.32'}).error,/offset/);
console.log('Pattern cut planning: '+scenarios+' independent roll cases, '+improved+' improved ('+saved+' rolls saved over sequential), 500 exact fabric cases and micro-unit boundary checks passed.');
