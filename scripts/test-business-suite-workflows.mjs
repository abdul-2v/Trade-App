import assert from 'node:assert/strict';
import {quoteMaterialsPence,buildQuoteScope,formatQuoteScope,restoreQuoteScope,readLocalToolDraft,saveLocalToolDraft} from '../lib/businessSuiteWorkflows.mjs';
const draft=buildQuoteScope({
 title:'Replace radiator',included:'Drain, install and test the radiator',excluded:'No painting',
 assumptions:'Please clear the room',labour:'100,50',materials:'19.95',markup:'20'
});
assert.equal(draft.subtotal,124.44);
assert.match(draft.scope,/NOT INCLUDED\nNo painting/);
assert.match(draft.scope,/CUSTOMER TO CONFIRM\nPlease clear the room/);
assert.deepEqual(restoreQuoteScope(draft.title,formatQuoteScope(draft)),Object.fromEntries(Object.entries(draft).filter(([k])=>!['subtotal','knownSubtotal','materialsSelling'].includes(k))));
const old='PROJECT: Legacy install\n\nPROPOSED SCOPE\nRemove and replace boiler\n\nLabour: £1,234.56\nMaterials: £720.00\nMaterials markup: 12.5%\nEstimated subtotal (before any VAT): £2,044.56\n\nDraft only. Confirm quantities.';
assert.deepEqual(restoreQuoteScope('Legacy install',old),{title:'Legacy install',scope:'Remove and replace boiler',included:'Remove and replace boiler',excluded:'',assumptions:'',labour:1234.56,materials:720,markup:12.5});
assert.deepEqual(restoreQuoteScope('Imported','Labour: £50 manual note'),{title:'Imported',scope:'Labour: £50 manual note',labour:null,materials:null,markup:null});
for(const bad of ['-10','0.005','1e8',Infinity,'10 bananas'])assert.throws(()=>buildQuoteScope({title:'Valid title',included:'Valid description',labour:bad,materials:0,markup:0}));
assert.equal(quoteMaterialsPence(19.95,20),2394);
assert.equal(quoteMaterialsPence(0.05,10),6,'A half-penny is rounded after applying markup');
const shelf=new Map(),storage={getItem:key=>shelf.get(key)??null,setItem:(key,val)=>shelf.set(key,val),removeItem:key=>shelf.delete(key)};
saveLocalToolDraft(storage,'owner-1','quote',{title:draft.title,labour:'100.50'});
assert.equal(readLocalToolDraft(storage,'owner-1','quote').labour,'100.50');
assert.equal(readLocalToolDraft(storage,'owner-2','quote'),null);
assert.equal(readLocalToolDraft(storage,'owner-1','repeat'),null);
console.log('PASS quote pricing, structured scope, legacy template recovery, and account-scoped offline drafts');

const {civilUKDay,londonDay,addCivilDays,reminderGroup,validateServiceReminder,formatChecklistTask,readChecklistTask,STARTER_TASKS,startToolReceipt,clearToolReceipt}=await import('../lib/businessSuiteWorkflows.mjs');
assert.equal(civilUKDay('2027-02-30'),null);
assert.equal(civilUKDay('2028-02-29'),'2028-02-29');
assert.equal(londonDay(new Date('2027-07-01T23:31:00Z')),'2027-07-02');
assert.equal(addCivilDays('2028-02-27',2),'2028-02-29');
assert.equal(reminderGroup({due_on:'2026-12-05',status:'due'},'2026-12-05'),'due');
assert.equal(reminderGroup({due_on:'2026-12-12',status:'due'},'2026-12-05'),'soon');
assert.equal(reminderGroup({due_on:'2026-12-13',status:'due'},'2026-12-05'),'later');
assert.equal(reminderGroup({due_on:'2026-12-03',status:'done'},'2026-12-05'),'done');
assert.throws(()=>validateServiceReminder({customerId:'1',title:'Boiler service',date:'2027-02-30',note:''}),/real due date/);
assert.deepEqual(validateServiceReminder({customerId:'1',title:' Boiler service ',date:'2027-03-01',note:' Private '}),
 {customer_id:'1',title:'Boiler service',due_on:'2027-03-01',note:'Private',status:'due'});
assert.deepEqual(readChecklistTask('Photograph finished work'),{stage:'Existing tasks',title:'Photograph finished work'});
for(const task of STARTER_TASKS)assert.deepEqual(readChecklistTask(formatChecklistTask(task.stage,task.title)),task);
assert.equal(STARTER_TASKS.length,6);
const values={invoice_id:'1',title:'Trial'};
const first=startToolReceipt(storage,'owner-1','test',values,()=> 'attempt-1');
assert.equal(first,'attempt-1');
assert.equal(startToolReceipt(storage,'owner-1','test',{title:'Trial',invoice_id:'1'},()=>assert.fail('Use existing ID across remount')),'attempt-1');
assert.equal(startToolReceipt(storage,'owner-2','test',values,()=> 'attempt-2'),'attempt-2');
clearToolReceipt(storage,'owner-1','test',values,first);
assert.equal(startToolReceipt(storage,'owner-1','test',values,()=> 'attempt-3'),'attempt-3');
console.log('PASS UK civil dates, due queues, staged and legacy checklists, and persisted owner-scoped write receipts');

const {findDiaryOpenings}=await import('../lib/businessSuiteWorkflows.mjs');
const ts=(await import('typescript')).default;
const {readFileSync}=await import('node:fs');
const schedule={exports:{}};
new Function('exports',ts.transpileModule(readFileSync(new URL('../lib/scheduling.ts',import.meta.url),'utf8'),
 {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(schedule.exports);
const diary={
 now:new Date('2027-07-05T06:55:00Z'),horizon:2,buffer:15,minimum:60,
 workingHours:[{weekday:1,enabled:true,start_local:'08:00:00',end_local:'17:00:00'},{weekday:2,enabled:false,start_local:'08:00',end_local:'17:00'}],
 appointments:[{status:'scheduled',starts_at:'2027-07-05T09:00:00Z',ends_at:'2027-07-05T10:00:00Z'},
  {status:'cancelled',starts_at:'2027-07-05T06:00:00Z',ends_at:'2027-07-05T23:00:00Z'}],
 gridSlots:[{status:'open',starts_at:'2027-07-05T11:45:00Z',ends_at:'2027-07-05T12:45:00Z'}]
};
const windows=findDiaryOpenings(diary,schedule.exports.ukSlotToISO);
assert.deepEqual(windows.map(g=>[g.time,g.minutes,g.duration]),[['08:00',105,60],['11:15',90,60],['13:45',195,60]]);
assert.equal(windows[0].startsAt,'2027-07-05T07:00:00.000Z','UK daylight savings handled');
assert.deepEqual(findDiaryOpenings({...diary,minimum:120},schedule.exports.ukSlotToISO).map(g=>g.time),['13:45']);
assert.deepEqual(findDiaryOpenings({...diary,workingHours:[]},schedule.exports.ukSlotToISO),[]);
const repeated=findDiaryOpenings({now:new Date('2027-10-31T01:00:00Z'),horizon:1,buffer:0,minimum:60,
 workingHours:[{weekday:0,enabled:true,start_local:'00:30',end_local:'04:00'}],appointments:[],gridSlots:[]},schedule.exports.ukSlotToISO);
assert.equal(repeated[0].time,'02:00','Skip ambiguous second-hour starts that would shift in Grid');
console.log('PASS Smart Diary excludes existing work, travel buffers, published slots and closed days across UK clock changes');

const {peekToolReceipt,vaultFileFingerprint}=await import('../lib/businessSuiteWorkflows.mjs');
assert.equal(vaultFileFingerprint(Uint8Array.from([37,80,68,70,45,49])),vaultFileFingerprint(Uint8Array.from([37,80,68,70,45,49])));
assert.notEqual(vaultFileFingerprint(Uint8Array.from([37,80,68,70,45,49])),vaultFileFingerprint(Uint8Array.from([37,80,68,70,45,50])));
const vaultPayload={label:'Private receipt',fileFingerprint:'binary-1',expiry_date:null};
assert.equal(peekToolReceipt(storage,'owner-1','vault',vaultPayload),null);
assert.equal(startToolReceipt(storage,'owner-1','vault',vaultPayload,()=> 'vault-id'),'vault-id');
assert.equal(peekToolReceipt(storage,'owner-1','vault',vaultPayload),'vault-id');
assert.equal(peekToolReceipt(storage,'owner-2','vault',vaultPayload),null);
const source=readFileSync(new URL('../TradeBusinessSuiteScreen.tsx',import.meta.url),'utf8');
const vault=source.slice(source.indexOf(' const submitDocument='),source.indexOf(' const deleteDocument='));
assert.ok(vault.indexOf('civilUKDay(documentExpiry)')<vault.indexOf('bucket.upload'));
assert.match(vault,/bucket\.exists\(path\)/);
assert.match(vault,/\.eq\('id',id\)\.eq\('tradesperson_id',uid\)/);
assert.doesNotMatch(vault,/\.remove\(/,'An uncertain store must never delete the binary');
console.log('PASS Vault strict date preflight, distinct file identity, owner-only durable receipts and loss-safe storage wiring');
const grid=readFileSync(new URL('../TradeGridScreen.tsx',import.meta.url),'utf8');
assert.match(grid,/setDate\(initialDraft\.date\);setTime\(initialDraft\.time\)/);
assert.match(grid,/setReviewingDiary\(true\);setCreating\(true\);onDraftOpened\?\.\(\)/);
assert.match(grid,/const start=ukSlotToISO\(date\.trim\(\),time\.trim\(\)\)/);
assert.match(grid,/\.lt\('starts_at',end\)\.gt\('ends_at',start\)/);
assert.match(grid,/confirmedWrite<Slot>/);
assert.match(grid,/\.eq\('id',id\)\.eq\('tradesperson_id',uid\)/);
assert.match(grid,/Nothing has been published/);
console.log('PASS editable Grid review, UK-local parsing, schedule recheck and exact publication reconciliation wiring');

const {invoiceCollections,quotePerformance}=await import('../lib/businessSuiteWorkflows.mjs');
const collect=invoiceCollections([
 {id:'partial',status:'sent',total:'100.00',due_date:'2027-06-29'},
 {id:'due-soon',status:'sent',total:50,due_date:'2027-07-04'},
 {id:'later',status:'sent',total:20,due_date:null},
 {id:'legacy-paid',status:'paid',total:100},
 {id:'draft',status:'draft',total:300},
 {id:'void',status:'void',total:1000},
],[
 {id:'p1',invoice_id:'partial',amount:'29.93'},
 {id:'p1',invoice_id:'partial',amount:'29.93'},
 {id:'p2',invoice_id:'partial',amount:'10.07'},
 {id:'p3',invoice_id:'draft',amount:1000},
 {id:'unknown',invoice_id:'other owner invoice',amount:9999}
],'2027-07-01');
assert.equal(collect.outstandingPence,13000);
assert.equal(collect.overduePence,6000);
assert.equal(collect.recordedPence,4000);
assert.equal(collect.paidStatusGapPence,10000);
assert.equal(collect.overdue[0].id,'partial');
assert.equal(collect.soon[0].id,'due-soon');
assert.equal(collect.later[0].id,'later');
assert.equal(collect.received.length,2);
assert.equal(collect.ageing[0].pence,6000);
const reviewCollect=invoiceCollections([{id:'bad',status:'sent',total:100},{id:'overpaid',status:'sent',total:10},{id:'good',status:'sent',total:20,due_date:'2027-03-01'},{id:'conflict',status:'sent',total:100}],[{id:'p',invoice_id:'bad',amount:'not money'},{id:'o',invoice_id:'overpaid',amount:20},{id:'x',invoice_id:'conflict',amount:10},{id:'x',invoice_id:'conflict',amount:11}],'2027-07-01');
assert.equal(reviewCollect.review.length,3);assert.equal(reviewCollect.outstandingPence,2000);assert.equal(reviewCollect.ageing[3].pence,2000);
const quotes=quotePerformance([
 {status:'accepted',created_at:'2027-06-30T23:30:00Z'},
 {status:'declined',created_at:'2027-07-01T11:00:00Z'},
 {status:'sent',created_at:'2027-07-01T11:00:00Z'},
 {status:'draft',created_at:'2027-07-01T11:00:00Z'},
 {status:'converted',created_at:'2027-06-29T11:00:00Z'},
],'2027-07-01');
assert.deepEqual(quotes,{won:1,declined:1,awaiting:1,issued:3,draft:1,winRate:50});
assert.equal(quotePerformance([{status:'sent',created_at:'2027-07-01T11:00:00Z'}],'2027-07-01').winRate,null);
console.log('PASS exact payment ledger balances, duplicate/unrelated entry exclusion, legacy status separation, and honest UK-period quote decisions');
const {validateCrewTime,crewCostPence}=await import('../lib/businessSuiteWorkflows.mjs');
const worked=validateCrewTime({applicationId:'crew-1',date:'2027-07-05',hours:'1,5',rate:'19.95',note:' Lift support '},'2027-07-05');
assert.deepEqual(worked,{application_id:'crew-1',worked_on:'2027-07-05',hours:1.5,hourly_cost:19.95,note:'Lift support'});
assert.equal(crewCostPence(worked.hours,worked.hourly_cost),2993);
assert.equal(validateCrewTime({applicationId:'crew-1',date:'2027-07-05',hours:'2',rate:'',note:''},'2027-07-05').hourly_cost,null);
for(const values of [{hours:'0'},{hours:'1.555'},{hours:'25'},{rate:'10001'},{date:'2027-02-30'},{date:'2027-07-06'},{applicationId:''}]){
 assert.throws(()=>validateCrewTime({applicationId:'crew-1',date:'2027-07-05',hours:'1',rate:'0',note:'',...values},'2027-07-05'));
}
console.log('PASS exact Crew cost amounts, decimal/date constraints, and empty optional rate');
const {bookingProfileFields,bookingContactCard}=await import('../lib/businessSuiteWorkflows.mjs');
const contact={business_name:'Example Trade',primary_trade:'Plumber',public_phone:'0116 123 4567',private_phone:'07000 000000'};
const profileDraft={headline:'Local repairs',services:'Heating and plumbing',instructions:'Message us with your postcode'};
assert.equal(bookingContactCard(contact,profileDraft,false).shareable,true);
assert.doesNotMatch(bookingContactCard(contact,profileDraft,false).text,/0116|07000|https?:/);
assert.match(bookingContactCard(contact,profileDraft,true).text,/0116 123 4567/);
assert.equal(bookingContactCard({...contact,public_phone:'not a valid phone'}, {...profileDraft,instructions:''},true).shareable,false);
assert.equal(bookingContactCard(undefined,profileDraft,false).shareable,false);
assert.equal(bookingContactCard(contact,{...profileDraft,services:''},false).shareable,false);
assert.throws(()=>bookingProfileFields({...profileDraft,services:'x'.repeat(701)}),/700/);
console.log('PASS exact private contact preview, explicit public phone opt-in, and share guards without generating a public URL');
const {knownNonnegative,validateRadarPrefs,radarMatches}=await import('../lib/businessSuiteWorkflows.mjs');
assert.equal(knownNonnegative(null),null);
assert.equal(knownNonnegative(''),null);
assert.equal(knownNonnegative('0'),0);
assert.equal(knownNonnegative('-2'),null);
assert.deepEqual(validateRadarPrefs({trade:' Plumbing ',miles:'20',minimum:'25,50',urgent:true}),
 {trade_filter:'Plumbing',max_distance_miles:20,minimum_job_value:25.5,urgent_only:true});
assert.throws(()=>validateRadarPrefs({trade:'',miles:'101',minimum:'0',urgent:false}));
const offers=[
 {id:'unknown',kind:'urgent',distance:null,value:null,offeredAt:'2027-02-01',job:{trade:'Plumber'}},
 {id:'zero',kind:'standard',distance:0,value:75,offeredAt:'2027-01-01',job:{trade:'Plumber'}},
 {id:'further',kind:'standard',distance:12,value:90,offeredAt:'2027-02-01',job:{trade:'Electrician'}}
];
const prefs={kind:'all',miles:20,minimum:0,trade:'',allowUnknownDistance:true,sort:'nearest'};
assert.deepEqual(radarMatches(offers,prefs).map(x=>x.id),['zero','further','unknown']);
assert.deepEqual(radarMatches(offers,{...prefs,allowUnknownDistance:false,miles:10}).map(x=>x.id),['zero']);
assert.deepEqual(radarMatches(offers,{...prefs,minimum:80}).map(x=>x.id),['further']);
console.log('PASS Radar distinctions between zero/unknown, known price filtering, sort and bounded decimal preferences');
const {GROWTH_EXAMPLES,validateGrowthTemplate,renderGrowthMessage}=await import('../lib/businessSuiteWorkflows.mjs');
const example=GROWTH_EXAMPLES[0];
assert.deepEqual(validateGrowthTemplate(example),example);
assert.equal(renderGrowthMessage(example.body,{customer:'Alex',job:'bathroom quote',business:'Example Trades'}).ready,true);
assert.match(renderGrowthMessage(example.body,{customer:'Alex',job:'bathroom quote',business:'Example Trades'}).text,/Hi Alex.*bathroom quote.*Example Trades/);
assert.deepEqual(renderGrowthMessage(example.body,{customer:'Alex'}).missing,['job','business']);
assert.equal(renderGrowthMessage('Hello, {{unsupported}}',{}).ready,false);
assert.equal(renderGrowthMessage('Hello, {{customer',{}).ready,false);
assert.deepEqual(renderGrowthMessage('Legacy template without placeholders',{}),
 {text:'Legacy template without placeholders',missing:[],ready:true});
assert.throws(()=>validateGrowthTemplate({...example,title:'T'}),/between 2 and 100/);
assert.doesNotMatch(GROWTH_EXAMPLES.find(x=>x.category==='review').body,/if you were happy/i);
console.log('PASS reusable Growth templates, exact personalised preview, missing/malformed fields and legacy plain text');

const {diaryScheduleIssues}=await import('../lib/businessSuiteWorkflows.mjs');
assert.ok(diaryScheduleIssues({workingHours:[{weekday:1,enabled:true,start_local:'09:00',end_local:'08:00'}],appointments:[],gridSlots:[]}).length);
assert.ok(diaryScheduleIssues({workingHours:[],appointments:[{status:'scheduled',starts_at:'bad',ends_at:'bad'}],gridSlots:[]}).length);

const {addCivilMonths,isSameReminder,quoteFollowUps,checklistProgress,vaultStatus,filterVaultDocuments,radarDeadline}=await import('../lib/businessSuiteWorkflows.mjs');
assert.equal(addCivilMonths('2028-01-31',1),'2028-02-29');
assert.equal(addCivilMonths('2027-01-31',1),'2027-02-28');
assert.equal(addCivilMonths('2028-02-29',12),'2029-02-28');
assert.equal(addCivilMonths('2027-02-30',3),null);
const rem={customer_id:'owner/customer',title:' Boiler  service ',due_on:'2027-02-28',status:'due'};
assert(isSameReminder(rem,{...rem,title:'boiler service'}));
assert(!isSameReminder({...rem,status:'done'},rem));
assert(!isSameReminder(rem,{...rem,customer_id:'someone-else'}));
const sent=[
 {id:'expired',status:'sent',valid_until:'2026-12-31',quote_date:'2026-12-01'},
 {id:'soon',status:'sent',valid_until:'2027-01-08',quote_date:'2026-12-01'},
 {id:'old',status:'sent',valid_until:'2027-02-01',quote_date:'2026-12-01'},
 {id:'draft',status:'draft',valid_until:'2026-12-31',quote_date:'2026-12-01'},
 {id:'unknown',status:'sent',valid_until:null,quote_date:'2026-12-01'}
];
const followups=quoteFollowUps(sent,'2027-01-01');
assert.deepEqual(followups.expired.map(x=>x.id),['expired']);
assert.deepEqual(followups.expiring.map(x=>x.id),['soon']);
assert.deepEqual(followups.waiting.map(x=>x.id),['old','unknown']);
assert.deepEqual(followups.unknown.map(x=>x.id),['unknown']);
assert.equal(quotePerformance([{status:'accepted',created_at:'2027-01-02T12:00:00Z'}],'2026-12-01','2027-01-01').won,0);
const checklist=checklistProgress([{title:'[Handover] Photos',is_done:false},{title:'[Before visit] Access',is_done:false},{title:'[On site] Confirm scope',is_done:true}]);
assert.deepEqual(checklist.next,{stage:'Before visit',title:'Access'});
assert.deepEqual(checklist.stages.map(x=>x.done),[0,1,0]);
const documents=[{label:'Public liability',category:'insurance',expiry_date:'2027-01-15'},{label:'Expired liability',category:'insurance',expiry_date:'2026-12-30'},{label:'Invoice',category:'receipt',expiry_date:null},{label:'Wrong date',expiry_date:'2027-02-30'}];
assert.equal(vaultStatus(documents[3],'2027-01-01'),'review');
assert.deepEqual(filterVaultDocuments(documents,{today:'2027-01-01',category:'insurance',search:'liability'}).map(x=>x.label),['Expired liability','Public liability']);
assert.deepEqual(filterVaultDocuments(documents,{today:'2027-01-01',status:'soon'}).map(x=>x.label),['Public liability']);
const now=Date.parse('2027-01-01T12:00:00Z');
assert.deepEqual(radarDeadline({job:{flexible_deadline:'2027-01-01T12:01:01Z',requested_end:'2027-01-01T13:00:00Z'}},now),{kind:'open',minutes:2});
assert.equal(radarDeadline({job:{requested_end:'2027-01-01T11:59:00Z'}},now).kind,'ended');
assert.equal(radarDeadline({job:{requested_end:'bad'}},now).kind,'review');
assert.equal(radarDeadline({job:{}},now).kind,'unknown');
console.log('PASS business intelligence validity periods, previous quote comparison, explicit recurrence dates, duplicate detection, ordered checklist next action, document expiry/search and published Radar deadlines');

const {recordedCostSummary}=await import('../lib/businessSuiteWorkflows.mjs');
assert.deepEqual(recordedCostSummary([{amount:'0.10'},{amount:'0.20'},{amount:null},{amount:'bad'}]),{pence:30,review:2});

await import('./test-quote-scope-completeness.mjs');
