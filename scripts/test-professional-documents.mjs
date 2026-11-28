import assert from 'node:assert/strict';
import {templates,validateDocument,validDate,restoreValues,clauses,signatureLabels,presetKinds,documentCategory,documentFieldText,documentText,paymentProgress,cleanDraftValues} from '../lib/professionalDocuments.mjs';
let count=0;
for(const role of Object.keys(templates)){
 const ids=templates[role].map(t=>t.id);assert.equal(ids.length,new Set(ids).size);
 for(const t of templates[role]){
  const fields=t.groups.flatMap(g=>g.fields);assert.equal(fields.length,new Set(fields.map(f=>f.key)).size,t.id);
  assert.ok(validateDocument(t,{}).length,t.id);
  const v=Object.fromEntries(fields.filter(f=>f.required).map(f=>[f.key,f.options?.[0]||(f.date?'2027-01-01':f.amount?'0':'Example')]));
  if(t.contract){v.traderEmail='trader@example.com';v.total='100';v.deposit='10';v.finalAmount='90';}
  if(t.id==='payment-receipt')v.paidAmount='100';if(t.id==='timesheet')v.hours='8';
  assert.deepEqual(validateDocument(t,v),[],t.id);assert.ok(documentText(t,v).includes('DRAFT'));assert.ok(documentCategory(t.id));count++;
 }
}
assert.equal(validDate('2026-02-30'),false);assert.equal(validDate('2028-02-29'),true);
const contract=templates.tradesperson.find(t=>t.id==='domestic-contract');
assert.ok(clauses(contract,{salesChannel:'Distance (online / phone)'}).some(c=>c.title.includes('Cancellation form')));
assert.ok(!clauses(contract,{salesChannel:'At business premises'}).some(c=>c.title.includes('Cancellation form')));
assert.ok(validateDocument(contract,{total:'100',deposit:'101'}).some(x=>x.includes('Deposit cannot')));
assert.ok(validateDocument(contract,{start:'2027-02-01',end:'2027-01-01'}).some(x=>x.includes('End date')));
assert.ok(validateDocument(contract,{salesChannel:'forged'}).some(x=>x.includes('Choose')));
assert.equal(documentFieldText({key:'total',amount:true},{total:'123.4'}),'£123.40');
const risk=templates.tradesperson.find(t=>t.id==='risk-assessment');
assert.ok(validateDocument(risk,{hazard2:'Incomplete'}).some(x=>x.includes('hazard 2')));
assert.ok(clauses(risk,{residual1:'High / unacceptable — stop work'}).some(x=>x.title.includes('STOP WORK')));
const variation=templates.tradesperson.find(t=>t.id==='variation');
assert.ok(validateDocument(variation,{approval:'Approved'}).some(x=>x.includes('actual approval')));
assert.equal(restoreValues(variation,{approval:'Approved',approvalDate:'2026-01-01',notes:'old approval',job:'Legacy',addedCost:'100'},'2027-01-01').approval,'Pending');
assert.equal(restoreValues(variation,{job:'Legacy',addedCost:'100'},'2027-01-01').cost,'100');
assert.deepEqual(presetKinds('job'),['job','job-sheet']);assert.equal(signatureLabels(contract).length,2);
console.log('PASS '+count+' document fixtures, required fields, dates, money, cancellation, risk and legacy preset checks');

assert.ok(templates.tradesperson.some(t=>t.id==='plumbing-contract'&&t.groups.some(g=>g.title==='Trade-specific schedule')));
assert.ok(validateDocument(contract,{priceBasis:'Fixed quotation',total:'100',deposit:'10',finalAmount:'80'}).some(x=>x.includes('add up exactly')));
assert.ok(validateDocument(contract,{stage1Amount:'10'}).some(x=>x.includes('milestone')));
assert.deepEqual(paymentProgress(contract,{total:'100',deposit:'10',stage1Amount:'40',finalAmount:'50',priceBasis:'Fixed quotation'}),{total:100,allocated:100,remaining:0,fixed:true});
assert.deepEqual(cleanDraftValues(contract,{title:'Job',unknown:'hidden',total:100}),{title:'Job'});

assert.equal(documentFieldText({key:'total',amount:true},{total:'1234.5'}),'£1,234.50');
for(const template of templates.tradesperson.filter(t=>t.id.endsWith('-spec')))assert.ok(template.groups.some(g=>g.title==='Detailed trade schedule'&&g.fields.length>=5),template.id);
