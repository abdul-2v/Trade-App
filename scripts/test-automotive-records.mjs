import assert from 'node:assert/strict';
import {validateAutomotiveRecordPurpose,vehicleInspectionSummary,runningExpenseSummary,maintenanceTimeline} from '../lib/automotiveRecords.mjs';
import {mechanicTools,customerTools,validateVehicle,calendarReminder} from '../lib/automotive.mjs';
const today='2027-01-01';
const mechanic=id=>mechanicTools.find(x=>x.id===id),customer=id=>customerTools.find(x=>x.id===id);
assert.throws(()=>validateAutomotiveRecordPurpose(mechanic('health'),{check0:'Not checked'},today),/actual observation/);
const check=vehicleInspectionSummary(mechanic('health'),{check0:'Good',check1:'Urgent attention',check2:'Not checked'});
assert.deepEqual([check.total,check.observed,check.untouched,check.attention,check.urgent],[9,2,7,1,1]);
assert.deepEqual(check.findings,[{label:'Brakes',status:'Urgent attention'}]);
assert.throws(()=>validateAutomotiveRecordPurpose(mechanic('damage'),{damageType:'Scratch',details:'small'},today),/Select the panel/);
assert.doesNotThrow(()=>validateAutomotiveRecordPurpose(mechanic('damage'),{areas:['Bonnet'],damageType:'Scratch',details:'small mark observed'},today));
assert.throws(()=>validateAutomotiveRecordPurpose(mechanic('service-history'),{date:'2027-01-02',miles:'1000',work:'Service'},today));
assert.throws(()=>validateAutomotiveRecordPurpose(mechanic('service-history'),{date:'2027-01-01',miles:'1000',work:'Service',due:'2026-12-31'},today));
assert.throws(()=>validateAutomotiveRecordPurpose(customer('maintenance'),{item:'Oil',mileage:'10.5',reference:'Manual'},today));
assert.doesNotThrow(()=>validateAutomotiveRecordPurpose(customer('maintenance'),{item:'Oil',mileage:'10000',reference:'Manual'},today));
assert.throws(()=>validateVehicle({make:' Ford ',model:'Focus',mileage:'1.5'}));
assert.equal(validateVehicle({make:'Ford',model:'Focus',registration:'ab01 cde'}).registration,'AB01 CDE');
const records=[
 {kind:'running',data:{date:'2027-01-01',category:'Fuel',cost:'19.95'}},
 {kind:'running',data:{date:'2027-01-01',category:'Fuel',cost:'0.05'}},
 {kind:'running',data:{date:'2026-12-31',category:'Tax',cost:'20.00'}},
 {kind:'running',data:{date:'',category:'Repair',cost:'2.50'}},
 {kind:'running',data:{date:'2027-01-02',category:'Repair',cost:'500'}},
 {kind:'running',data:{date:'2027-01-01',category:'Other',cost:'not money'}},
 {kind:'fuel',data:{cost:'1000'}},
];
const month=runningExpenseSummary(records,{period:'month',today});
assert.equal(month.pence,2000);assert.equal(month.included,2);assert.equal(month.review,2);
assert.deepEqual(month.categories,[{label:'Fuel',pence:2000}]);
assert.equal(runningExpenseSummary(records,{period:'all',today}).pence,4250);
const timing=maintenanceTimeline({mileage:'9900',mot_due:'2027-01-01',service_due:'2027-01-05'},[
 {kind:'service-history',data:{date:'2025-01-01',due:'2026-01-01'}},
 {kind:'service-history',data:{date:'2026-12-01',due:'2027-01-05'}},
 {kind:'service-history',data:{date:'2027-01-10',due:'2027-01-11'}},
 {kind:'maintenance',data:{item:'Oil change',mileage:'10000',reference:'Manual'}},
 {kind:'maintenance',data:{item:'Filter',mileage:'9000',reference:'Manual'}},
 {kind:'reminders',data:{name:'MOT review',due:'2027-01-03',reference:'Certificate'}},
],today);
assert.equal(timing[0].title,'Filter');assert.equal(timing[0].remainingMiles,-900);
assert.equal(timing.find(x=>x.title==='Oil change').status,'Coming up');
assert.equal(timing.find(x=>x.title==='Oil change').due,'');
assert.equal(timing.find(x=>x.title==='MOT').status,'Due today / mileage reached');
assert(!timing.some(x=>x.due==='2026-01-01'||x.due==='2027-01-11'));
const ics=calendarReminder('MOT','2028-02-29','vehicle-a');
assert.match(ics,/DTEND;VALUE=DATE:20280301/);
assert.notEqual(ics.match(/UID:.*/)[0],calendarReminder('MOT','2028-02-29','vehicle-b').match(/UID:.*/)[0]);
console.log('Vehicle record intelligence: real observations not automatic passes, date/mileage and purpose-specific validation, exact recorded expense periods, latest service due and mileage-based schedule, distinct calendar reminder IDs passed.');
