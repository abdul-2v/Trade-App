import assert from 'node:assert/strict';
import {learnedWork,learnedBundles} from '../lib/learnedWork.mjs';
const row=(price,description='Fit radiator')=>({kind:'labour',description,quantity:1,unit_price:price,unit:'job'});
const doc=(id,price,created_at='2026-11-28',extra={})=>({id,_kind:'invoice',status:'sent',created_at,items:[row(price)],...extra});
const result=learnedWork([doc('a',120,'2026-11-28',{items:[row(120),row(120)]}),doc('b',80,'2026-11-27',{items:[row(80,'fit  radiator')]}),doc('draft',999,'2026-11-29',{status:'draft'}),doc('bad',0,'2026-11-30',{items:[row(''),row(-1),row(Infinity),null]}),doc('ambiguous',0,'2026-11-30',{items:[row(10),row(900)]})]);
assert.equal(result.length,1);assert.equal(result[0].count,2);assert.equal(result[0].typicalPrice,100);assert.equal(result[0].line.unit_price,120);assert.equal(result[0].basis,'invoiced');
assert.deepEqual(learnedWork(null),[]);
assert.deepEqual(learnedWork([{items:[row(12)]}]),[],'anonymous records are not independent historical evidence');
const labour=row(120),material={kind:'material',description:'Radiator valve',quantity:2,unit_price:20,unit:'item'};
const examples=[
 {id:'inv1',quote_id:'q1',status:'paid',created_at:'2026-11-28',items:[labour,material],customer_name:'PRIVATE'},
 {id:'q1',status:'converted',created_at:'2026-11-27',items:[labour,material]},
 {id:'inv2',invoice_no:2,status:'sent',created_at:'2026-11-26',items:[{...material,quantity:1,unit_price:15},{...labour,unit_price:100}]},
 {id:'draft1',_kind:'invoice',status:'draft',created_at:'2026-11-29',items:[labour,material]}
];
const bundles=learnedBundles(examples);assert.equal(bundles.length,1);assert.equal(bundles[0].count,2);assert.equal(bundles[0].basis,'invoiced');
assert.equal(bundles[0].subtotal,160);assert.deepEqual(bundles[0].lines,[labour,material]);assert.ok(!JSON.stringify(bundles).includes('PRIVATE'));
assert.equal(learnedBundles(examples.slice(0,2)).length,0);assert.equal(learnedBundles([{...examples[0],items:[labour,labour]}]).length,0);
assert.equal(learnedWork(examples).find(x=>x.line.kind==='labour').count,2);
assert.equal(result[0].minPrice,80);assert.equal(result[0].maxPrice,120);assert.match(result[0].lastRecorded,/2026-11-28/);
const separated=learnedWork([doc('same',10,'2026-11-28',{status:'paid'}),doc('same',20,'2026-12-01',{_kind:'quote',status:'sent'}),doc('accepted',200,'2026-12-01',{_kind:'quote',status:'accepted'})]);
assert.deepEqual(separated.map(x=>[x.basis,x.count,x.typicalPrice]),[['invoiced',1,10],['accepted',1,200],['quoted',1,20]]);
assert.equal(learnedWork([doc('same',10,'2026-11-28',{status:'paid',quote_id:'same'}),doc('same',20,'2026-12-01',{_kind:'quote',status:'sent'})]).length,1);
assert.equal(learnedWork([doc('same',10),doc('same',20)]).length,0);
assert.equal(learnedWork([doc('same',10),doc('same',10)])[0].count,1);
assert.equal(learnedWork([doc('a',10.01),doc('b',10.02)])[0].typicalPrice,10.02);
const noUnit=doc('a',10);delete noUnit.items[0].unit;assert.equal(learnedWork([noUnit]).length,0);
for(let i=1;i<=400;i++){
 const amounts=Array.from({length:i%9+2},(_,j)=>(i*173+j*79)%100000).sort((a,b)=>a-b);
 const expected=amounts.length%2?amounts[Math.floor(amounts.length/2)]:Number((BigInt(amounts[amounts.length/2-1])+BigInt(amounts[amounts.length/2])+1n)/2n);
 const invoices=amounts.map((p,j)=>doc('i'+j,p/100));
 const quotes=[doc('q',9999,'2026-12-10',{_kind:'quote',status:'sent'}),doc('q2',99999,'2026-12-10',{_kind:'quote',status:'accepted'})];
 const [billing]=learnedWork([...invoices,...quotes]);
 assert.equal(billing.typicalPrice,expected/100);assert.equal(billing.count,amounts.length);assert.equal(billing.basis,'invoiced');
}
console.log('400 independent pence medians, issued/accepted/offered separation, missing units, conflict quarantine, recurring bundle and quote-invoice link checks passed.');
