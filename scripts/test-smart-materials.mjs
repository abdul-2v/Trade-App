import assert from 'node:assert/strict';
import {jobTypes,starterFor,quoteItems,cleanItems,summarize,priorMaterials,materialGroups} from '../lib/smartMaterials.mjs';
let n=0;const id=()=>String(++n);
for(const t of jobTypes){const items=starterFor(t.id,id);assert.ok(items.length>2);assert.equal(summarize(items).unknown,items.length);assert.equal(summarize(items).unconfirmed,items.length);assert.deepEqual(cleanItems(items),items);}
const imported=quoteItems({items:[{kind:'material',description:'Pipe',quantity:2,unit:'metre',unit_price:90},{kind:'labour',description:'Work',quantity:1}]},id);
assert.equal(imported.length,1);assert.equal(imported[0].unit_cost,0);assert.equal(imported[0].price_known,false);
const priced={...imported[0],unit_cost:12.5,price_known:true,quantity_confirmed:true,merchant:'Supplier'};
assert.equal(summarize([priced]).remaining,25);assert.equal(summarize([{...priced,done:true}]).remaining,0);assert.equal(summarize([{...priced,unit_cost:0}]).unknown,0);
assert.equal(materialGroups([priced,imported[0]]).length,2);assert.equal(priorMaterials([{name:'old',items:[priced]}],'pipe')[0].unit_cost,12.5);
assert.throws(()=>cleanItems([{...priced,qty:Infinity}]));assert.throws(()=>cleanItems([priced,priced]));
console.log('Smart materials checks passed');