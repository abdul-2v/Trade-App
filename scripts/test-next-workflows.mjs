import assert from 'node:assert/strict';
import {ukDate,smartDay,outstanding,followUps,typicalDurations,searchRecords,healthRecords,warrantyRecords,homeReviewSummary,quoteComparison,quoteComparisonInsights,timelineRows,basketComparison,splitBasketPlan,invoiceFromDictation,accountingCSV,calendarICS} from '../lib/nextWorkflows.mjs';
const now=new Date('2026-07-01T09:00:00Z');
assert.equal(ukDate('2026-06-30T23:30:00Z'),'2026-07-01');
const invoices=[{id:'a',status:'sent',total:120,due_date:'2026-06-30',invoice_date:'2026-06-01',subtotal:100,vat_amount:20,description:'=cmd'}, {id:'b',status:'void',total:500}];
assert.equal(outstanding(invoices,[{id:'p1',invoice_id:'a',amount:20}])[0].balance,100);
assert.equal(outstanding(invoices,[{id:'p1',invoice_id:'a',amount:120}]).length,0);
const visits=[{id:'a',status:'scheduled',starts_at:'2026-07-01T08:00:00Z',ends_at:'2026-07-01T09:00:00Z'},{id:'b',status:'scheduled',starts_at:'2026-07-01T10:00:00Z',ends_at:'2026-07-01T11:00:00Z'}];
assert.equal(smartDay({appointments:visits,invoices,payments:[{id:'p1',invoice_id:'a',amount:20}]},now).gaps[0].minutes,60);
assert.equal(smartDay({appointments:visits,invoices},now).outstanding,120);
const conflictDay=smartDay({appointments:[...visits,{id:'overlap',title:'Overlap',status:'scheduled',starts_at:'2026-07-01T08:30:00Z',ends_at:'2026-07-01T09:30:00Z'}],invoices,payments:[{id:'bad',invoice_id:'a',amount:'1e3'}]},now);
assert.equal(conflictDay.invoiceReviewCount,1);assert.equal(conflictDay.outstanding,0);assert.equal(conflictDay.overlaps[0].minutes,30);assert.equal(conflictDay.bookedMinutes,150);assert.equal(conflictDay.gaps[0].minutes,30);
assert.equal(followUps({invoices,payments:[{id:'bad',invoice_id:'a',amount:'1e3'}]},now).length,0);
assert.equal(followUps({invoices,appointments:visits},now).length,3);
assert.equal(typicalDurations(visits).length,0);
assert.equal(typicalDurations(visits.map(v=>({...v,title:'Service',status:'completed'})))[0].minutes,60);
assert.equal(searchRecords({jobs:[{id:'a',issue:'Radiator fitting'}]},'rad').length,1);
assert.equal(searchRecords({jobs:[{id:'a',issue:'Radiator fitting'}]},'r').length,0);
assert.equal(healthRecords([{id:'a',next_due:'2026-06-29'},{id:'b',next_due:'2027-01-01'}],now)[0].dueState,'Overdue');
const docs=[{id:'a',job_id:'x',document:{total:100}},{id:'b',job_id:'y',document:{total:10}},{id:'c',job_id:'x',document:{total:120}}];
assert.equal(quoteComparison(docs,'a').length,2);
assert.equal(quoteComparison(docs,'unknown').length,0);
const matchingDoc={total:100,subtotal:100,vat_rate:0,vat_amount:0,scope_included:'Replace valve',scope_excluded:'Decorating',estimated_duration:'2 hours',deposit_percent:25,payment_terms:'Balance on completion',warranty:'See written agreement',valid_until:'2026-07-10',items:[{description:'Valve',kind:'material',unit:'each',quantity:2,unit_price:50}]};
const matching=[{id:'normal-a',job_id:'same',decision:'pending',document:{...matchingDoc,business_name:'A'}},{id:'normal-b',job_id:'same',decision:'pending',document:{...matchingDoc,business_name:'B',total:120,subtotal:120,items:[{...matchingDoc.items[0],unit_price:60}]}},{id:'urgent',urgent_request_id:'same',decision:'pending',document:matchingDoc},{id:'bad',job_id:'same',urgent_request_id:'same',document:matchingDoc}];
const quote=quoteComparisonInsights(matching,'normal-a',now);
assert.equal(quote.quotes.length,2);assert.equal(quote.spread,20);assert.deepEqual(quote.lowest,['A']);assert.equal(quote.quotes[0].illustrativeDeposit,25);
assert.equal(quoteComparison(matching,'urgent').length,1);assert.equal(quoteComparison(matching,'bad').length,1);
for(const patch of [{total:119.99},{subtotal:119.99},{vat_rate:20},{items:[{...matchingDoc.items[0],unit_price:60},{description:'',quantity:1,unit_price:0,unit:'each'}]},{valid_until:'2026-06-30'},{valid_until:''},{vat_amount:null},{vat_amount:121},{scope_excluded:'Nothing stated'},{optional_extras:[{}]},{items:[{...matchingDoc.items[0],quantity:3}]},{items:[{...matchingDoc.items[0],unit_price:null}]}]){
 const altered=[matching[0],{...matching[1],document:{...matching[1].document,...patch}}];assert.equal(quoteComparisonInsights(altered,'normal-a',now).spread,null);
}
assert.equal(quoteComparison([{id:'x',document:{items:[{description:'Valve',quantity:null,unit_price:null}]}}],'x')[0].items[0].unit_price,null);
const records=[{id:'a',category:'service',next_due:'2026-06-30'},{id:'b',category:'warranty',next_due:'2026-07-31'},{id:'c',category:'warranty',next_due:null},{id:'d',category:'repair',next_due:'2026-02-30'},{id:'e',category:'inspection',next_due:'2026-09-29'}];
const home=homeReviewSummary(records,now);assert.equal(home.overdue,1);assert.equal(home.missingMaintenance,1);assert.equal(home.expiringWarranty,1);assert.equal(home.missingWarranty,1);assert.deepEqual(home.maintenance.map(r=>r.id),['a','e']);assert.equal(warrantyRecords(records,now)[0].dueState,'Recorded expiry within 30 days');
const tracked={id:'same',status:'en_route',eta_updated_at:'2026-07-01T08:50:00Z',estimated_arrival_minutes:20};
const tl=timelineRows([tracked,{id:'past',status:'completed'}],[{...tracked,estimated_arrival_minutes:5}], [{id:'visit',job_id:'same',starts_at:'2026-07-01T09:30:00Z'}],now);
assert.deepEqual(tl.map(r=>r.key),['job:same','urgent:same','job:past']);assert.equal(tl[0].arrival,'2026-07-01T09:10:00.000Z');assert.equal(tl[0].visits.length,1);assert.equal(tl[1].visits.length,0);assert.equal(tl[1].arrival,null);assert.match(tl[1].etaState,/passed/);assert.equal(tl[2].closed,true);
assert.equal(timelineRows([{...tracked,eta_updated_at:'2026-07-01T08:00:00Z'}],[],[],now)[0].arrival,null);
const basket=[{id:'a',name:'Valve',qty:2},{id:'b',name:'Pipe',qty:3}];
const comparison=basketComparison(basket,[{merchant:'A',itemId:'a',unitPrice:5},{merchant:'B',itemId:'a',unitPrice:6},{merchant:'B',itemId:'b',unitPrice:2}]);
assert.equal(comparison[0].merchant,'B');assert.equal(comparison[0].total,18);assert.equal(comparison[1].complete,false);
const voice=invoiceFromDictation('Fitted two radiators, changed three valves, £180 labour and £95 materials.');
assert.equal(voice.lines.length,2);assert.equal(voice.lines[0].unit_price,180);assert.equal(voice.lines[1].unit_price,95);
assert.equal(invoiceFromDictation('Fitted a radiator').lines.length,0);
assert.equal(invoiceFromDictation('£100 labour plus VAT').warnings.length,1);
assert.ok(accountingCSV(invoices,[],'2026-06-01','2026-06-30').includes("'=cmd"));
assert.ok(!accountingCSV(invoices,[],'2026-06-01','2026-06-30').includes('500'));
assert.equal(followUps({credentials:[{id:'no-date',valid_until:null},{id:'bad-date',valid_until:'2026-02-30'}]},now).length,0);
assert.equal(healthRecords([{id:'invalid',next_due:'2026-02-30'}],now).length,0);
assert.equal(invoiceFromDictation('labour £180.999').lines.length,0);
assert.throws(()=>accountingCSV([],[],'2026-02-30','2026-06-30'),/valid date/);
const calendar=calendarICS([{...visits[0],title:'Service, test;\nLOCATION:private',address:'Private address'},{...visits[1],status:'cancelled'},visits[0]],now);
assert.equal((calendar.match(/BEGIN:VEVENT/g)||[]).length,1);
assert.ok(calendar.includes('DTSTART:20260701T080000Z'));
assert.ok(calendar.includes('SUMMARY:Service\\, test\\;\\nLOCATION:private'));
assert.ok(!calendar.includes('Private address'));
assert.ok(!calendar.includes('\r\nLOCATION:'));
console.log('Next workflow logic: PASS');

import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const workspace=read('lib/useWorkspaceRefresh.ts');
assert.ok(workspace.includes("filter:'user_id=eq.'+uid")&&workspace.includes("filter:'recipient_id=eq.'+uid"));
assert.ok(workspace.includes('running||timer||paused.current')&&workspace.includes("AppState.currentState!=='active'")&&workspace.includes('supabase.removeChannel(channel)'));
for(const [name,scope] of [['TradarrCrewScreen.tsx','crew'],['CustomerHomePassportScreen.tsx','home-passport'],['CustomerPriceLensScreen.tsx','price-lens'],['TradeCollectiveScreen.tsx','trade-collectives'],['CustomerCollectiveScreen.tsx','customer-collectives']])assert.ok(read(name).includes("useWorkspaceRefresh(uid,'"+scope+"'"),name+' must listen to private workspace changes');
assert.ok(read('NextWorkflowScreen.tsx').includes("()=>load(true),loading")&&read('NextWorkflowScreen.tsx').includes('if(!silent)setLoading(true)'));
console.log('Native private workspace refresh guards: PASS');

assert.ok(read('TradarrCrewScreen.tsx').includes(".order('created_at',{ascending:false}).order('id',{ascending:false}).limit(150)")&&read('TradarrCrewScreen.tsx').includes('if(sequence!==threadSequence.current||!owner.current)return;'));
console.log('Crew message history and stale thread guards: PASS');

const {
 parseSupplierPrice,mergeSupplierPrices,savedSupplierComparison,saveSupplierComparison,supplierPricesForItems,
 readFollowUpReviews,updateFollowUpReview,hasFollowUpReview,searchToolRecords,accountingOverview,accountingLedgerCSV,
 validAccountingRange,reviewedDictation
}=await import('../lib/nativeWorkflowTools.mjs');
const fakeStorage=(()=>{
 const map=new Map();
 return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,value),removeItem:key=>map.delete(key)};
})();
const observationTime=Date.parse('2026-06-30T12:00:00Z');
assert.equal(parseSupplierPrice('£1,230.50'),1230.5);
assert.equal(parseSupplierPrice('12,34'),12.34);
for(const invalid of ['-1','1e2','0xA','1.234','2,3,4','NaN','1000000.01','',null])assert.equal(parseSupplierPrice(invalid),null);
const kitItems=[{id:'valve',name:'Valve',unit:'each',qty:2,quantity_confirmed:true},{id:'pipe',name:'Copper pipe',unit:'metre',qty:3,quantity_confirmed:false}];
let observed=mergeSupplierPrices(kitItems,[],'Merchant A',{valve:'£3.21'},observationTime);
assert.equal(observed[0].unitPrice,3.21);
observed=mergeSupplierPrices(kitItems,observed,'merchant a',{valve:'4.20'},observationTime+60);
assert.equal(observed.length,1);
assert.equal(observed[0].merchant,'Merchant A');
assert.throws(()=>mergeSupplierPrices(kitItems,observed,'A',{pipe:'4'},observationTime),/confirm the quantity/i);
assert.deepEqual(savedSupplierComparison(fakeStorage,'owner-a','kit-a',kitItems,observationTime),[]);
saveSupplierComparison(fakeStorage,'owner-a','kit-a',kitItems,observed,observationTime+60);
assert.deepEqual(savedSupplierComparison(fakeStorage,'owner-a','kit-a',kitItems,observationTime+60),observed);
assert.deepEqual(savedSupplierComparison(fakeStorage,'owner-about','kit-a',kitItems,observationTime+60),[]);
assert.deepEqual(savedSupplierComparison(fakeStorage,'owner-a','kit-b',kitItems,observationTime+60),[]);
assert.deepEqual(supplierPricesForItems(observed,[{...kitItems[0],unit:'pack'}],observationTime+60),[]);
assert.deepEqual(supplierPricesForItems(observed,[{...kitItems[0],done:true}],observationTime+60),[]);
saveSupplierComparison(fakeStorage,'owner-a','kit-a',kitItems,[],observationTime+60);
assert.deepEqual(savedSupplierComparison(fakeStorage,'owner-a','kit-a',kitItems,observationTime+60),[]);
const row=followUps({invoices},now)[0];
let review=updateFollowUpReview(fakeStorage,'owner-a',row,false,observationTime);
assert.ok(hasFollowUpReview(row,review));
assert.ok(!hasFollowUpReview({...row,detail:'Balance changed'},review));
assert.deepEqual(readFollowUpReviews(fakeStorage,'owner-b',observationTime),{});
review=updateFollowUpReview(fakeStorage,'owner-a',row,true,observationTime+60);
assert.ok(!hasFollowUpReview(row,review));
const searchFixture={
 jobs:[{id:'same',issue:'Radiator work',trade:'Heating',status:'listed'}],
 urgent:[{id:'same',issue:'Radiator emergency',location_label:'Leicester',status:'accepted'}],
 quotes:[{id:'quote',title:'Radiator renewal',quote_no:'Q123',customer_name:'Béa'}],
 kits:[{id:'kit',name:'Kit 1',items:[{name:'Copper valve'}]}],
};
assert.equal(searchToolRecords(searchFixture,'accepted radiator')[0].id,'urgent:same');
assert.equal(searchToolRecords(searchFixture,'bea Q123','quotes')[0].id,'quotes:quote');
assert.equal(searchToolRecords(searchFixture,'copper valve','kits')[0].id,'kits:kit');
assert.deepEqual(searchToolRecords(searchFixture,'leicester','jobs'),[]);
assert.equal(searchToolRecords(searchFixture,'radiator emergency')[0].kind,'Urgent job');
const finances={
 invoices,
 payments:[{id:'later',invoice_id:'a',paid_on:'2026-06-20',amount:'19.55',reference:'=unsafe'},
  {id:'earlier',invoice_id:'a',paid_on:'2026-06-12',amount:30},{id:'outside',paid_on:'2026-07-01',amount:2}],
 costs:[{id:'cost',spent_on:'2026-06-30',amount:'10.45'}],
};
assert.deepEqual(accountingOverview(finances,'2026-06-01','2026-06-30'),{issued:120,recordedPayments:49.55,costs:10.45,invoiceCount:1,paymentCount:2,costCount:1,invalid:[],monthly:[{month:'2026-06',issued:120,costs:10.45,recordedPayments:49.55,netRecorded:39.1}],netRecorded:39.1});
const ledger=accountingLedgerCSV(finances.payments,'2026-06-01','2026-06-30');
assert.match(ledger,/'=unsafe/);assert.doesNotMatch(ledger,/outside/);assert.ok(ledger.indexOf('earlier')<ledger.indexOf('later'));
assert.throws(()=>validAccountingRange('2026-12-31','2026-06-01'),/earliest/i);
const spoken=reviewedDictation('Fitted a radiator, 180 pounds labour, materials GBP95');
assert.deepEqual(spoken.lines.map(x=>x.unit_price),[180,95]);
for(const note of ['labour -180 pounds','labour −£180','minus £180 labour','credit note £180 labour','labour £25 and fifty pence','1.234 pounds labour'])assert.equal(reviewedDictation(note).lines.length,0,note);
assert.match(reviewedDictation('labour 80 pounds per hour').warnings.join(' '),/per-unit/);
console.log('Native Tool contracts: explicit price ownership, review fingerprints, scoped search, cash-vs-billed CSV, safe voice inputs PASS');

const recents=[{merchant:'A',itemId:'a',unitPrice:3},{merchant:'A',itemId:'b',unitPrice:4},{merchant:'B',itemId:'a',unitPrice:5},{merchant:'B',itemId:'b',unitPrice:2}].map(x=>({...x,observedAt:now.toISOString()}));
const split=splitBasketPlan(basket,recents,now.getTime());
assert.equal(split.total,12);assert.equal(split.groups.length,2);assert.equal(split.bestSingle,'B');assert.equal(split.saving,4);
assert.equal(splitBasketPlan(basket,recents,now.getTime()+8*86400000).complete,false);
assert.equal(splitBasketPlan([{...basket[0],quantity_confirmed:false},basket[1]],recents,now.getTime()).total,null);

const rates=reviewedDictation('Fitted radiator, labour 2 hours at £45, materials £95');
assert.equal(rates.lines.length,2);assert.equal(rates.lines[0].quantity,2);assert.equal(rates.lines[0].unit,'hour');assert.equal(rates.lines[0].unit_price,45);
assert.equal(reviewedDictation('labour £45 per hour').lines.length,0);
assert.equal(reviewedDictation('labour £45 per hour for 2').lines[0].quantity,2);
assert.equal(reviewedDictation('materials 3 packs at £10').lines[0].unit,'pack');
assert.match(reviewedDictation('labour £100, total £110').warnings.join(' '),/stated total differs/);

assert.equal(searchToolRecords({quotes:[{id:'q',quote_no:27,title:'Plumbing'}]},'QUO-00027')[0].id,'quotes:q');
assert.equal(searchToolRecords({customers:[{id:'c',name:'Customer',phone:'07123 456789'}]},'07123456789')[0].id,'customers:c');
const invalidAccounting=accountingOverview({...finances,costs:[{id:'bad',spent_on:'2026-06-01',amount:'bad'}]},'2026-06-01','2026-06-30');assert.equal(invalidAccounting.invalid.length,1);assert.equal(invalidAccounting.costs,0);
assert.match(accountingLedgerCSV([{id:'p',paid_on:'2026-06-01',amount:'bad'}],'2026-06-01','2026-06-30'),/Check amount/);
assert.match(accountingCSV([{id:'i',status:'sent',invoice_date:'2026-06-01',subtotal:100,discount_amount:10,vat_amount:18,total:108}],[],'2026-06-01','2026-06-30'),/"90.00","18.00","108.00"/);

const duplicateAccounting=accountingOverview({payments:[{id:'p',paid_on:'2026-06-01',amount:10},{id:'p',paid_on:'2026-06-01',amount:20}]},'2026-06-01','2026-06-30');assert.equal(duplicateAccounting.recordedPayments,0);assert.equal(duplicateAccounting.invalid.length,1);
const {accountingIdentityRows,ukAccountingTaxYear}=await import('../lib/nextWorkflows.mjs');
const repeatedFinance={...finances,invoices:[invoices[0],{...invoices[0],total:'120.00'},invoices[1]],costs:[finances.costs[0],{...finances.costs[0]}],payments:[...finances.payments,{...finances.payments[0]}]};
const reconciled=accountingOverview(repeatedFinance,'2026-06-01','2026-06-30');
assert.equal(reconciled.invoiceCount,1);assert.equal(reconciled.costCount,1);assert.equal(reconciled.paymentCount,2);assert.equal(reconciled.issued,120);assert.equal(reconciled.recordedPayments,49.55);
assert.equal(accountingCSV(repeatedFinance.invoices,repeatedFinance.costs,'2026-06-01','2026-06-30').split('\r\n').length,3);
assert.equal(accountingLedgerCSV(repeatedFinance.payments,'2026-06-01','2026-06-30').split('\r\n').length,3);
const mixedDates=[{id:'same',paid_on:'2026-06-20',amount:10,invoice_id:'a'},{id:'same',paid_on:'2026-07-20',amount:10,invoice_id:'a'}];
assert.equal(accountingOverview({payments:mixedDates},'2026-06-01','2026-06-30').recordedPayments,0);
assert.equal(accountingIdentityRows(mixedDates,'recordedPayments','2026-06-01','2026-06-30').invalid.length,1);
assert.doesNotMatch(accountingLedgerCSV(mixedDates,'2026-06-01','2026-06-30'),/"10\.00"/);
assert.equal(accountingOverview({costs:[{id:'x',spent_on:'2026-02-30',amount:100}]},'2026-06-01','2026-06-30').invalid[0].reason,'Missing or invalid accounting date');
assert.equal(accountingOverview({costs:[{id:'x',spentOn:'2026-06-07',amount:100}]},'2026-06-01','2026-06-30').costs,100);
assert.deepEqual(ukAccountingTaxYear('2027-04-05'),{from:'2026-04-06',to:'2027-04-05'});
assert.deepEqual(ukAccountingTaxYear('2027-04-06'),{from:'2027-04-06',to:'2028-04-05'});
assert.deepEqual(ukAccountingTaxYear('2027-04-06',1),{from:'2026-04-06',to:'2027-04-05'});
console.log('Accounting export de-duplicates exact IDs, withholds conflicting date/identity records and handles UK tax year boundaries.');

await import('./test-quote-reconciliation.mjs');

await import('./test-smart-day-intervals.mjs');

await import('./test-home-reminder-review.mjs');
