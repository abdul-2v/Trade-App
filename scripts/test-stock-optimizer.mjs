import assert from 'node:assert/strict';
import {optimizeStock,ceilCount,floorCount,exactGridCoordinate} from '../lib/stockOptimizer.mjs';
import {calculateSpecialist,specialistTools} from '../lib/specialistTools.mjs';
// Independently enumerate bin assignments for small integer fixtures.
function exact(cuts,stock,kerf){let best=cuts.length;const load=[];function visit(i){if(i===cuts.length){best=Math.min(best,load.length);return;}if(load.length>=best)return;const x=cuts[i]+kerf;for(let j=0;j<load.length;j++)if(load[j]+x<=stock){load[j]+=x;visit(i+1);load[j]-=x;}load.push(x);visit(i+1);load.pop();}visit(0);return best;}
function verify(cuts,stock,kerf,plan){assert.deepEqual(plan.bins.flatMap(b=>b.cuts).sort((a,b)=>a-b),[...cuts].sort((a,b)=>a-b));for(const b of plan.bins){const used=b.cuts.reduce((sum,c)=>sum+c+kerf,0);assert.ok(used<=stock+1e-7);assert.ok(Math.abs(b.left-(stock-used))<1e-7);}assert.ok(plan.lowerBound<=plan.bins.length);}
const counter=optimizeStock([6,5,3,2,2,2],10);assert.equal(counter.firstFitCount,3);assert.equal(counter.bins.length,2);assert.equal(counter.provenOptimal,true);
let rng=42;const rand=max=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng%max;};
let improved=0,proven=0;for(let i=0;i<600;i++){const stock=10+rand(20),kerf=rand(3),cuts=Array.from({length:3+rand(7)},()=>1+rand(stock-kerf));const plan=optimizeStock(cuts,stock,kerf);verify(cuts,stock,kerf,plan);assert.equal(plan.bins.length,exact(cuts,stock,kerf));assert.equal(plan.provenOptimal,true);improved+=plan.firstFitCount>plan.bins.length?1:0;proven+=plan.provenOptimal?1:0;}
const bounded=optimizeStock([6,5,3,2,2,2],10,0,{maxNodes:0});verify([6,5,3,2,2,2],10,0,bounded);assert.ok(!bounded.provenOptimal||bounded.bins.length===2);
assert.throws(()=>optimizeStock([0,2],10));assert.throws(()=>optimizeStock([10],10,0.001));assert.equal(ceilCount(0.30000000000000004/0.1),3);assert.equal(floorCount(0.3/0.1),3);assert.equal(ceilCount(1e-16),1);assert.equal(ceilCount(3.0000001),4);assert.equal(floorCount(2.9999999),2);
const run=(id,vals)=>calculateSpecialist(specialistTools.find(t=>t.id===id),vals);
assert.equal(run('plumber-1',{0:'0.0001',1:'120',2:'1'}).results[0].value,'0.00005');
assert.ok(run('plumber-4',{0:'15',1:'10',2:'1.5'}).error);assert.ok(run('electrician-3',{0:'50',1:'8',2:'12',3:'25',4:'0.28'}).error);
assert.equal(run('multi-trade-3',{0:'6,5,3,2,2,2',1:'10',2:'0'}).results[0].value,'2');
console.log(`Verified ${proven} independent exact packing fixtures; ${improved} improved over first-fit, plus adversarial, decimal and bounded-search cases.`);

// Exact decimal capacities and large totals that exceed the safe scaled sum.
let seed=123456789;const random=n=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)%n};
for(let i=0;i<500;i++){
 const cap=50+random(120),loss=random(5),integerCuts=Array.from({length:3+random(7)},()=>1+random(cap-loss));
 const result=optimizeStock(integerCuts.map(n=>n/1e6),cap/1e6,loss/1e6);
 assert.equal(result.bins.length,exact(integerCuts,cap,loss));assert(result.provenOptimal);for(const b of result.bins)assert.equal(Math.round(b.left*1e6)+b.cuts.reduce((sum,c)=>sum+Math.round(c*1e6)+loss,0),cap);
}
assert.equal(optimizeStock([.1,.2],.3).bins.length,1);
assert.equal(optimizeStock([.1+.2],.3).bins[0].left,0);
assert.throws(()=>optimizeStock([.300001],.3),/longer/);
assert.throws(()=>optimizeStock([.0000001],1),/six decimal/);
const huge=optimizeStock(Array(150).fill(99000000),100000000);assert.equal(huge.bins.length,150);assert.equal(huge.lowerBound,150);
assert.deepEqual(exactGridCoordinate(.3,.1,0),{index:4,local:0,inJoint:false,edgeDistance:0});
assert.deepEqual(exactGridCoordinate(.2,.2,.1),{index:1,local:.2,inJoint:true,edgeDistance:null});
const plan=run('plumber-2',{0:'1.235, 0.765',1:'2.01',2:'3'});
assert(plan.results.find(r=>r.label==='Cut allocation').value.includes('1.235'));assert(!plan.results.find(r=>r.label==='Cut allocation').value.includes('1.24'));
seed=123456789;let better=0,totalSaved=0;
for(let i=0;i<1000;i++){const stock=100+random(100),cuts=Array.from({length:31+random(120)},()=>1+random(stock)),p=optimizeStock(cuts,stock);
 const baseline=Math.min(p.firstFitCount,p.bestFitCount);assert(p.bins.length<=baseline);verify(cuts,stock,0,p);
 if(p.bins.length<baseline){better++;totalSaved+=baseline-p.bins.length;}
}
assert(better>=27);console.log('Exact decimal packing: 500 independent comparisons; pair-pattern heuristic improved '+better+' of 1,000 large fixtures, saving '+totalSaved+' stock lengths, never worse than either original heuristic; exact grid and cut report precision verified.');
