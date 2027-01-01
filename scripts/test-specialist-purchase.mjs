import assert from 'node:assert/strict';
import {optimiseTwoPacks,exactMaterialPackCount,exactAllowanceCount,markupPence,poundsFromPence,repeatedObservationStats} from '../lib/specialistPurchase.mjs';
import {specialistTools,calculateSpecialist,specialistExamples} from '../lib/specialistTools.mjs';
let seed=20270101;
const random=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
for(let i=0;i<1000;i++){
 // Entirely independent integer exhaustive reference; six decimal scale.
 const need=1+random(90),a=1+random(15),b=a+random(15),pa=random(1000),pb=random(1000);
 const expected=[];
 for(let x=0;x<=Math.ceil(need/a);x++)for(let y=0;y<=Math.ceil(need/b);y++){
  const coverage=x*a+y*b;if(coverage>=need)expected.push({cost:x*pa+y*pb,coverage,count:x+y});
 }
 expected.sort((x,y)=>x.cost-y.cost||x.coverage-y.coverage||x.count-y.count);
 const best=optimiseTwoPacks(need/1e6,a/1e6,b/1e6,pa,pb);
 assert.equal(best.cost,BigInt(expected[0].cost));
 assert.equal(Math.round(best.coverage*1e6),expected[0].coverage);
 assert.equal(best.smallCount+best.largeCount,expected[0].count);
}
for(let i=0;i<500;i++){
 const l=1+random(10000),w=1+random(10000),extra=random(10001),pack=1+random(100);
 const a=BigInt(l)*BigInt(w)*BigInt(10000+extra),b=BigInt(pack)*1000000n;
 assert.equal(exactMaterialPackCount([l/100,w/100],0,extra/100,pack/100),Number((a+b-1n)/b));
}
assert.equal(exactMaterialPackCount([2.123456,1.987654],.1,5.25,.3),15);
assert.equal(exactAllowanceCount(.3,0,.1),3);
assert.equal(exactAllowanceCount(.300001,0,.1),4);
assert.throws(()=>exactAllowanceCount(.3000001,0,.1),/six decimal/);
assert.equal(markupPence(1,50),1n);
assert.equal(markupPence(10000,12.345678),1235n);
assert.equal(poundsFromPence(100000000000000001n),'1000000000000000.01');
assert.equal(repeatedObservationStats([1,2,3]).sampleDeviation,1);
assert.equal(repeatedObservationStats([1,2,3,100]).median,2.5);
assert.equal(repeatedObservationStats([2]).sampleDeviation,null);
const run=(id,change)=>{const tool=specialistTools.find(t=>t.id===id),r=calculateSpecialist(tool,{...specialistExamples(tool),...change});assert.equal(r.error,'',id+': '+r.error);return Object.fromEntries(r.results.map(v=>[v.label,v.value]));};
const paint=run('painter-decorator-2',{0:'.300001',1:'.1',2:'1',3:'.3',4:'2'});
assert.equal(paint['Purchased litres'],'0.4');
assert.equal(paint['Total cost (£)'],'3');
const tile=run('tiler-4',{0:'.300001',1:'0',2:'.1',3:'0',4:'19.95'});
assert.equal(tile.Boxes,'4');assert.equal(tile['Total cost (£)'],'79.8');
assert.equal(run('builder-1',{0:'2.123456',1:'1.987654',2:'.1',3:'.3',4:'5.25'}).Packs,'15');
assert.equal(run('locksmith-5',{0:'0',1:'0',2:'.01',3:'50'})['Materials markup (£)'],'0.01');
assert.equal(run('mechanic-1',{0:'21, 22, 23',1:'22'})['Observed sample standard deviation'],'1');
console.log('1,000 exact mixed-pack oracle comparisons, 500 measured-area pack count comparisons and actual specialist tool entrypoints passed.');
