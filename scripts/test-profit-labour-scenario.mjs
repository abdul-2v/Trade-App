import assert from 'node:assert/strict';
import {profitLabourScenario} from '../lib/profitLabourScenario.mjs';
let seed=98734;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
const gbp=p=>(p/100).toFixed(2);
for(let i=0;i<750;i++){
 const revenue=1000+rand(1000000),recorded=rand(500000),other=rand(50000),rate=rand(10000)+1,hours=rand(20000),percent=rand(9999);
 const plan=profitLabourScenario({revenuePence:revenue,recordedPence:recorded,otherCost:gbp(other),marginPercent:gbp(percent),remainingHours:gbp(hours),hourlyCost:gbp(rate)});
 assert.equal(plan.state,'ready');
 const labour=Number((BigInt(hours)*BigInt(rate)+50n)/100n),total=recorded+other+labour;
 const ceiling=Number(BigInt(revenue)*BigInt(10000-percent)/10000n);
 assert.equal(plan.labourPence,labour);assert.equal(plan.scenario.projected,total);assert.equal(plan.scenario.contribution,revenue-total);assert.equal(plan.scenario.headroom,ceiling-total);
 const available=ceiling-recorded-other,maximum=Number(BigInt(Math.max(0,available))*100n/BigInt(rate));
 assert.equal(plan.maxHoursHundredths,maximum);
 if(available>=0){assert(maximum*rate<=available*100);assert((maximum+1)*rate>available*100);}
}
const base={revenuePence:10000,recordedPence:3000,otherCost:'5',remainingHours:'1.25',hourlyCost:'19.95',marginPercent:'30'};
const plan=profitLabourScenario(base);assert.equal(plan.labourPence,2494);assert.equal(plan.scenario.projected,5994);assert.equal(plan.scenario.headroom,1006);assert.equal(plan.maxHoursHundredths,175);
assert.equal(profitLabourScenario({...base,remainingHours:''}).state,'incomplete');assert.equal(profitLabourScenario({...base,hourlyCost:''}).state,'incomplete');assert.equal(profitLabourScenario({...base,remainingHours:'1e3'}).state,'invalid');assert.equal(profitLabourScenario({...base,remainingHours:'0',hourlyCost:'0'}).labourPence,0);assert.equal(profitLabourScenario({...base,hourlyCost:'0'}).maxHoursHundredths,null);assert.equal(profitLabourScenario({...base,remainingHours:'',hourlyCost:''}).hasLabour,false);assert.equal(profitLabourScenario({...base,recordedPence:null}).state,'unavailable');
console.log('Profit labour forecast: 750 exact-pence labour, target ceiling and conservative hundredth-hour comparisons; zero/unknown and half-penny cases passed.');
