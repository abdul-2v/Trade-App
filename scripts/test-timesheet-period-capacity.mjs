import assert from 'node:assert/strict';
import {ukPeriodCapacity,appendTimeEntry,timesheetSummary} from '../lib/documentTime.mjs';
import {templates,validateDocument} from '../lib/professionalDocuments.mjs';
const DAY=86400000,iso=ms=>new Date(ms).toISOString().slice(0,10);
const lastSunday=(y,m)=>{const last=new Date(Date.UTC(y,m+1,0));return Date.UTC(y,m,last.getUTCDate()-last.getUTCDay());};
// At civil midnight the March transition has not happened yet; the October
// transition has not happened either. The days AFTER each transition have
// the new midnight offset. Independent statutory last-Sunday reference.
const midnightOffset=ms=>{const y=new Date(ms).getUTCFullYear();return ms>lastSunday(y,2)&&ms<=lastSunday(y,9)?60:0;};
let seed=87653;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
for(let i=0;i<500;i++){
 const year=2020+rand(20),start=Date.UTC(year,0,1)+rand(365)*DAY,days=1+rand(366),end=start+(days-1)*DAY,next=end+DAY;
 assert.equal(ukPeriodCapacity(iso(start),iso(end)),days*1440+midnightOffset(start)-midnightOffset(next));
}
assert.equal(ukPeriodCapacity('2027-03-28','2027-03-28'),23*60);
assert.equal(ukPeriodCapacity('2027-10-31','2027-10-31'),25*60);
assert.equal(ukPeriodCapacity('2027-03-29','2027-03-28'),null);
assert.equal(ukPeriodCapacity('bad','2027-03-28'),null);
const t=templates.tradesperson.find(x=>x.id==='timesheet');
const issues=(v)=>validateDocument(t,v);
const spring={start:'2027-03-28',end:'2027-03-28',hours:'24',entries:'Manual record'};
assert(issues(spring).some(x=>x.includes('actual elapsed time')));
assert(!issues({...spring,hours:'23'}).some(x=>x.includes('actual elapsed time')));
const autumn={start:'2027-10-31',end:'2027-10-31',hours:'25',entries:'Manual record'};
assert(!issues(autumn).some(x=>x.includes('actual elapsed time')));
assert(issues({...autumn,hours:'25.01'}).some(x=>x.includes('actual elapsed time')));
const e=appendTimeEntry('',{date:'2027-10-31',start:'00:30',finish:'03:30',breakMinutes:'0',overnight:false,task:'Actual recorded work'}).value;
const mixed={...autumn,entries:e+'\nManual extra shift',hours:'3.99'};
assert.equal(timesheetSummary(mixed.entries,mixed.start,mixed.end).hours,4);
assert(issues(mixed).some(x=>x.includes('below the calculated shifts')));
assert(!issues({...mixed,hours:'4'}).some(x=>x.includes('below the calculated shifts')));
assert(!issues({...mixed,hours:'5'}).some(x=>x.includes('below the calculated shifts')));
assert(issues({...mixed,entries:e,hours:'5'}).some(x=>x.includes('do not match')));
console.log('Timesheet periods: 500 independent statutory clock-change periods, 23/25-hour day limits and mixed manual/calculated subtotal checks passed.');
