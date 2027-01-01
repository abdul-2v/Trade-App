import assert from 'node:assert/strict';
import {buildQuoteScope,formatQuoteScope,restoreQuoteScope,quoteScopeLines} from '../lib/businessSuiteWorkflows.mjs';
import {documentPricePence} from '../lib/documentMoney.mjs';
const base={title:'Install valve',included:'Supply and install valve',excluded:'Decoration',assumptions:'Access confirmed'};
for(let i=0;i<600;i++){
 const l=(i*173+31)%100000,m=(i*149+7)%100000,basis=(i*17)%10000;
 const labour=i%3===0?'':(l/100).toFixed(2),materials=i%5===0?'':(m/100).toFixed(2),markup=i%7===0?'':(basis/100).toFixed(2);
 const draft=buildQuoteScope({...base,labour,materials,markup});
 const expectedMaterial=materials===''?null:m===0?0:markup===''?null:Number((BigInt(m)*BigInt(10000+basis)+5000n)/10000n);
 assert.equal(draft.materialsSelling,expectedMaterial===null?null:expectedMaterial/100);
 const expectedSubtotal=labour===''||expectedMaterial===null?null:(l+expectedMaterial)/100;
 assert.equal(draft.subtotal,expectedSubtotal);
 const restored=restoreQuoteScope(draft.title,formatQuoteScope(draft));
 assert.equal(restored.labour,draft.labour);assert.equal(restored.materials,draft.materials);assert.equal(restored.markup,draft.markup);
 const lines=quoteScopeLines(restored);
 if(labour==='')assert(lines.some(line=>line.kind==='labour'&&documentPricePence(line.unit_price)===null));
 if(expectedMaterial===null)assert(lines.some(line=>line.kind==='material'&&documentPricePence(line.unit_price)===null));
 if(expectedSubtotal===null)assert.match(formatQuoteScope(draft),/Estimated subtotal \(before any VAT\): Not complete/);
}
const zero=buildQuoteScope({...base,labour:'0',materials:'0',markup:''});assert.equal(zero.subtotal,0);assert.equal(restoreQuoteScope(zero.title,formatQuoteScope(zero)).labour,0);
const unknown=buildQuoteScope({...base,labour:'10',materials:'',markup:'0'});assert.equal(unknown.subtotal,null);assert.equal(unknown.knownSubtotal,10);assert(!formatQuoteScope(unknown).includes('Materials: £0'));
const legacy='PROJECT: Legacy\n\nPROPOSED SCOPE\nFit valve\n\nLabour: £0.00\nMaterials: £0.00\nMaterials markup: 0.00%\nEstimated subtotal (before any VAT): £0.00\n\nDraft only. Check costs.';
assert.equal(restoreQuoteScope('Legacy',legacy).labour,null);assert.equal(restoreQuoteScope('Legacy',legacy+'\n\nPRICE INPUTS: Labour entered; materials not entered.').labour,0);assert.equal(restoreQuoteScope('Legacy',legacy+'\n\nPRICE INPUTS: Labour entered; materials not entered.').materials,null);
assert.throws(()=>buildQuoteScope({...base,labour:'0',materials:'1000000',markup:'1000'}),/too large/);
assert.equal(buildQuoteScope({...base,labour:'1,234.56',materials:'0',markup:'0'}).subtotal,1234.56);
console.log('600 independent exact markup and partial-price cases, template round trips, legacy zero ambiguity and editable missing-price lines passed.');
