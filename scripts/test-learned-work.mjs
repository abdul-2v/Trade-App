import assert from 'node:assert/strict';
import {learnedWork,learnedBundles} from '../lib/learnedWork.mjs';
const row=(price,description='Fit radiator')=>({kind:'labour',description,quantity:1,unit_price:price,unit:'job'});
const result=learnedWork([{created_at:'2026-11-28',items:[row(120),row(999)]},{created_at:'2026-11-27',items:[row(80,'fit  radiator')]},{status:'draft',items:[row(999)]},{items:[row(''),row(-1),row(Infinity),null]}]);
assert.equal(result.length,1);assert.equal(result[0].count,2);assert.equal(result[0].typicalPrice,100);assert.equal(result[0].line.unit_price,120);
assert.deepEqual(learnedWork(null),[]);
console.log('Owner history learning, median, duplicate lines and invalid input checks passed');

const labour={kind:'labour',description:'Fit radiator',quantity:1,unit_price:120,unit:'job'};
const material={kind:'material',description:'Radiator valve',quantity:2,unit_price:20,unit:'item'};
const examples=[
 {id:'inv1',quote_id:'q1',status:'paid',created_at:'2026-11-28',items:[labour,material],customer_name:'PRIVATE'},
 {id:'q1',status:'converted',created_at:'2026-11-27',items:[labour,material]},
 {id:'inv2',status:'sent',created_at:'2026-11-26',items:[{...material,quantity:1,unit_price:15},{...labour,unit_price:100}]},
 {id:'draft1',status:'draft',created_at:'2026-11-29',items:[labour,material]}
];
const bundles=learnedBundles(examples);assert.equal(bundles.length,1);assert.equal(bundles[0].count,2);
assert.equal(bundles[0].subtotal,160);assert.deepEqual(bundles[0].lines,[labour,material]);assert.ok(!JSON.stringify(bundles).includes('PRIVATE'));
assert.equal(learnedBundles(examples.slice(0,2)).length,0);assert.equal(learnedBundles([{items:[labour,labour]}]).length,0);
assert.equal(learnedWork(examples).find(x=>x.line.kind==='labour').count,2);
console.log('Recurring work packages and quote-to-invoice deduplication passed');

assert.equal(result[0].minPrice,80);assert.equal(result[0].maxPrice,120);assert.match(result[0].lastRecorded,/2026-11-28/);
assert.equal(learnedWork([{id:'same',_kind:'invoice',status:'paid',items:[row(10)]},{id:'same',_kind:'quote',status:'sent',items:[row(20)]}])[0].count,2);
assert.equal(learnedWork([{id:'same',_kind:'invoice',status:'paid',quote_id:'same',items:[row(10)]},{id:'same',_kind:'quote',status:'sent',items:[row(20)]}])[0].count,1);
