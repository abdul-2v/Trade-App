import assert from 'node:assert/strict';
import {jobTypes,starterFor,quoteItems,cleanItems,summarize,priorMaterials,materialGroups,packPurchasePlan,materialLinePence,parseMaterialQuantity} from '../lib/smartMaterials.mjs';
let n=0;const id=()=>String(++n);
for(const t of jobTypes){const items=starterFor(t.id,id);assert.ok(items.length>2);assert.equal(summarize(items).unknown,items.length);assert.equal(summarize(items).unconfirmed,items.length);assert.deepEqual(cleanItems(items),items);}
const imported=quoteItems({items:[{kind:'material',description:'Pipe',quantity:2,unit:'metre',unit_price:90},{kind:'labour',description:'Work',quantity:1}]},id);
assert.equal(imported.length,1);assert.equal(imported[0].unit_cost,0);assert.equal(imported[0].price_known,false);
const priced={...imported[0],unit_cost:12.5,price_known:true,quantity_confirmed:true,merchant:'Supplier'};
assert.equal(summarize([priced]).remaining,25);assert.equal(summarize([{...priced,done:true}]).remaining,0);assert.equal(summarize([{...priced,unit_cost:0}]).unknown,0);
assert.equal(materialGroups([priced,imported[0]]).length,2);assert.equal(priorMaterials([{name:'old',items:[priced]}],'pipe')[0].unit_cost,12.5);
assert.throws(()=>cleanItems([{...priced,qty:Infinity}]));assert.throws(()=>cleanItems([priced,priced]));
console.log('Smart materials checks passed');
const { createMaterialMutationGate, nextMaterialRevision, shoppingChecklist } = await import('../lib/smartMaterials.mjs');
const gate=createMaterialMutationGate();
const oldRefresh=gate.snapshot();
let release;
let writes=0;
const queued=gate.run(async()=>{writes++;await new Promise(resolve=>{release=resolve;});throw Error('network dropped');});
assert.equal(gate.canRefresh(oldRefresh),false);
assert.equal(await gate.run(async()=>{writes++;return true;}),false);
assert.equal(writes,1);
release();
await assert.rejects(queued,/network dropped/);
assert.equal(gate.isBusy(),false);
assert.equal(gate.canRefresh(oldRefresh),false);
assert.equal(gate.canRefresh(gate.snapshot()),true);
assert.equal(await gate.run(async()=>{writes++;return true;}),true);
assert.equal(writes,2);
assert.equal(nextMaterialRevision('2026-12-04T00:00:00.000Z',Date.parse('2026-12-04T00:00:00.000Z')),'2026-12-04T00:00:00.001Z');
const basket=[priced,{...priced,id:'2',name:'Already bought',done:true},{...imported[0],id:'3',name:'Valve'}];
assert.match(shoppingChecklist(basket),/Supplier not assigned[\s\S]+Valve \(confirm quantity\)/);
assert.doesNotMatch(shoppingChecklist(basket),/Already bought|12.5/);
assert.match(shoppingChecklist(basket,'Supplier'),/Pipe/);
assert.doesNotMatch(shoppingChecklist(basket,'Supplier'),/Valve/);
assert.equal(shoppingChecklist(basket,'Another supplier'),'');
assert.equal(shoppingChecklist([{...priced,done:true}]),'');
console.log('Material shopping and mutation regression checks passed');

const { makeMaterialCreateAttempts, sameMaterialCreate, confirmMaterialCreate } = await import('../lib/smartMaterials.mjs');
const draft={tradesperson_id:'owner',name:'Test kit',job_address:null,items:[priced]};
const attempts=makeMaterialCreateAttempts();
const first=attempts.prepare(draft);
assert.match(first.attempt.id,/^[a-f0-9-]{36}$/i);
assert.equal(first.checkFirst,false);
const retry=attempts.prepare(draft);
assert.equal(retry.attempt.id,first.attempt.id);
assert.equal(retry.checkFirst,true);
assert.notEqual(attempts.prepare({...draft,name:'Different list'}).attempt.id,first.attempt.id);
assert.notEqual(attempts.prepare({...draft,tradesperson_id:'other'}).attempt.id,first.attempt.id);
const fromJsonb={...first.attempt,items:[Object.fromEntries(Object.entries(priced).reverse())],source_quote_id:null};
assert.equal(sameMaterialCreate(fromJsonb,first.attempt),true);
assert.equal(sameMaterialCreate({...fromJsonb,tradesperson_id:'other'},first.attempt),false);
assert.equal(sameMaterialCreate({...fromJsonb,job_address:'Other address'},first.attempt),false);
assert.equal(sameMaterialCreate({...fromJsonb,items:[{...priced,unit_cost:0}]},first.attempt),false);
assert.equal(sameMaterialCreate({...fromJsonb,source_quote_id:'other quote'},first.attempt),false);

let createWrites=0,readBack=0;
const transport={write:async()=>{createWrites++;throw Error('lost acknowledgement');},
 verify:async()=>({data:++readBack>1?fromJsonb:null,error:null})};
await assert.rejects(confirmMaterialCreate({...first,...transport}),/lost acknowledgement/);
assert.deepEqual(await confirmMaterialCreate({...retry,...transport}),fromJsonb);
assert.equal(createWrites,1);
let validationReads=0;
await assert.rejects(confirmMaterialCreate({...first,write:async()=>({data:null,error:{code:'23514'}}),
 verify:async()=>{validationReads++;return {data:fromJsonb,error:null};}}),{code:'23514'});
assert.equal(validationReads,0);
await assert.rejects(confirmMaterialCreate({...first,
 write:async()=>({data:null,error:{code:'23505'}}),
 verify:async()=>({data:{...fromJsonb,tradesperson_id:'other'},error:null})}),{code:'23505'});
attempts.forget(first.attempt);
assert.notEqual(attempts.prepare(draft).attempt.id,first.attempt.id,'a later intentional creation has a new operation ID');
console.log('Materials creation reconciliation checks passed');

const pack=packPurchasePlan('10','2.4','10','19.95');assert.equal(pack.count,5);assert.equal(pack.required,11);assert.equal(pack.purchased,12);assert.equal(pack.surplus,1);assert.equal(pack.total,99.75);
assert.equal(packPurchasePlan('0.3','0.1','0','1').count,3);
assert.equal(packPurchasePlan('0.3001','0.1','0','1').count,4);
assert.equal(packPurchasePlan('10','0','0','1'),null);
assert.equal(packPurchasePlan('10','2','1e2','1'),null);
assert.equal(parseMaterialQuantity('0x1'),null);
assert.equal(materialLinePence({...priced,qty:1.5,unit_cost:19.95}),2993);
assert.equal(materialLinePence({...priced,qty:10000,unit_cost:1000000}),1000000000000);
assert.equal(summarize([{...priced,quantity_confirmed:false}]).total,0);
assert.equal(summarize([{...priced,quantity_confirmed:false}]).unpricedRemaining,1);
assert.equal(materialGroups([priced,{...priced,id:'d',merchant:'  supplier  '}]).length,1);
