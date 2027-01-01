import assert from 'node:assert/strict';
import {collectiveCostScenario,collectiveOfferPriceReview} from '../lib/collectiveScenario.mjs';
let seed=77343;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
const gbp=p=>(p/100).toFixed(2);
for(let i=0;i<750;i++){
 const revenue=rand(100000),variable=rand(100000),fixed=rand(100000),count=rand(25)+1;
 const plan=collectiveCostScenario({revenue:gbp(revenue),variable:gbp(variable),fixed:gbp(fixed),count:String(count),target:25,interested:7,advertised:gbp(revenue)});
 assert.equal(plan.state,'ready');assert.equal(plan.scenario.revenuePence,revenue*count);assert.equal(plan.scenario.costPence,variable*count+fixed);assert.equal(plan.scenario.balancePence,revenue*count-variable*count-fixed);
 const minimum=Math.ceil((variable*count+fixed)/count);assert.equal(plan.scenario.neededPence,minimum);
 if(revenue>variable){const n=plan.breakEven;assert(n>=1);assert(revenue*n>=variable*n+fixed);if(n>1)assert(revenue*(n-1)<variable*(n-1)+fixed);}
 else assert.equal(plan.breakEven,revenue===variable&&fixed===0?1:null);
}
const initial={revenue:'65.00',variable:'40',fixed:'75',count:'3',target:5,interested:2};const result=collectiveCostScenario(initial);assert.equal(result.breakEven,3);assert.equal(result.scenario.balancePence,0);assert.deepEqual(result.options.map(x=>x.count),[1,2,3,5]);assert.equal(collectiveCostScenario({...initial,advertised:'60'}).netExceedsAdvertised,true);
for(const input of [{...initial,revenue:''},{...initial,variable:null},{...initial,count:''}])assert.equal(collectiveCostScenario(input).state,'incomplete');
for(const input of [{...initial,variable:'1e4'},{...initial,fixed:'-1'},{...initial,count:'0'},{...initial,count:'251'},{...initial,count:'2.5'}])assert.equal(collectiveCostScenario(input).state,'invalid');
const o={status:'active',price_per_home:'25',includes_vat:true,terms:'Scope'};
const review=collectiveOfferPriceReview([{...o,id:'a'},{...o,id:'a'},{...o,id:'b',price_per_home:34.21},{...o,id:'c',price_per_home:2,includes_vat:false},{...o,id:'d',price_per_home:'bad'},{...o,id:'e',status:'withdrawn'}, {...o,id:'f'}, {...o,id:'f',price_per_home:1}],{complete:false});
assert.deepEqual(review,{includedCount:2,unavailable:1,unconfirmed:1,conflicts:1,complete:false,lowest:2500,highest:3421});
console.log('Collective: 750 exact-pence participation scenarios, break-even boundaries, zero/unknown validation, VAT-declared offer range and conflict exclusion passed.');
