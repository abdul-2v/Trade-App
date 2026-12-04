import assert from 'node:assert/strict';
import {quoteMaterialsPence,buildQuoteScope,formatQuoteScope,restoreQuoteScope,readLocalToolDraft,saveLocalToolDraft} from '../lib/businessSuiteWorkflows.mjs';
const draft=buildQuoteScope({
 title:'Replace radiator',included:'Drain, install and test the radiator',excluded:'No painting',
 assumptions:'Please clear the room',labour:'100,50',materials:'19.95',markup:'20'
});
assert.equal(draft.subtotal,124.44);
assert.match(draft.scope,/NOT INCLUDED\nNo painting/);
assert.match(draft.scope,/CUSTOMER TO CONFIRM\nPlease clear the room/);
assert.deepEqual(restoreQuoteScope(draft.title,formatQuoteScope(draft)),Object.fromEntries(Object.entries(draft).filter(([k])=>k!=='subtotal')));
const old='PROJECT: Legacy install\n\nPROPOSED SCOPE\nRemove and replace boiler\n\nLabour: £1,234.56\nMaterials: £720.00\nMaterials markup: 12.5%\nEstimated subtotal (before any VAT): £2,044.56\n\nDraft only. Confirm quantities.';
assert.deepEqual(restoreQuoteScope('Legacy install',old),{title:'Legacy install',scope:'Remove and replace boiler',included:'Remove and replace boiler',excluded:'',assumptions:'',labour:1234.56,materials:720,markup:12.5});
assert.deepEqual(restoreQuoteScope('Imported','Labour: £50 manual note'),{title:'Imported',scope:'Labour: £50 manual note',labour:0,materials:0,markup:0});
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
