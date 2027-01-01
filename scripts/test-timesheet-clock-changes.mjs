import assert from 'node:assert/strict';
import {calculateTimeEntry,appendTimeEntry,timesheetSummary,ukTimeOccurrences} from '../lib/documentTime.mjs';
import {templates,validateDocument} from '../lib/professionalDocuments.mjs';
const base={date:'2027-03-28',start:'00:30',finish:'02:30',breakMinutes:'0',overnight:false,task:'Actual recorded work'};
assert.equal(calculateTimeEntry(base).netMinutes,60);
assert.equal(calculateTimeEntry({...base,date:'2027-10-31'}).netMinutes,180);
const repeated={...base,date:'2027-10-31',start:'01:30',finish:'01:30'};
assert.match(calculateTimeEntry(repeated).error,/occurred twice/);
const explicit={...repeated,startOccurrence:'first',finishOccurrence:'second'};
assert.equal(calculateTimeEntry(explicit).netMinutes,60);
const first=appendTimeEntry('',explicit);assert.match(first.value,/01:30 \(first\).*01:30 \(second\)/);
assert.equal(timesheetSummary(first.value).totalMinutes,60);
assert.equal(timesheetSummary(first.value.replace('(first)','(second)')).invalidCalculated,1);
assert.match(calculateTimeEntry({...base,start:'01:15'}).error,/does not exist/);
const overnight={...base,date:'2027-03-27',start:'23:30',finish:'03:30',overnight:true};assert.equal(calculateTimeEntry(overnight).netMinutes,180);
const previous={...base,date:'2027-01-01',start:'23:00',finish:'00:00',overnight:true};
assert.equal(timesheetSummary(appendTimeEntry('',previous).value,'2027-01-01','2027-01-01').complete,true);
assert.equal(timesheetSummary(appendTimeEntry('',previous).value,'bad','2027-01-01').complete,false);
const tpl=templates.tradesperson.find(t=>t.id==='timesheet');assert(validateDocument(tpl,{entries:first.value.replace('60 net min','61 net min'),start:'2027-10-31',end:'2027-10-31',hours:'1'}).some(x=>x.includes('invalid calculated')));
const format=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function local(ms){const p=format.formatToParts(ms),get=k=>p.find(x=>x.type===k).value;const date=[get('year'),get('month'),get('day')].join('-'),time=[get('hour'),get('minute')].join(':');const choices=ukTimeOccurrences(date,time),found=choices.find(x=>Date.parse(x.instant)===ms);assert(found);return {date,time,occurrence:found.occurrence};}
for(const day of ['2027-03-27','2027-10-30'])for(let i=0;i<250;i++){
 const start=Date.parse(day+'T20:00:00Z')+(i*17%720)*60000,duration=15+(i*71)%400,finish=start+duration*60000,rest=i%10;
 const a=local(start),b=local(finish);
 const entry=calculateTimeEntry({...base,date:a.date,start:a.time,startOccurrence:a.occurrence,finish:b.time,finishOccurrence:b.occurrence,overnight:a.date!==b.date,breakMinutes:String(rest)});
 assert.equal(entry.netMinutes,duration-rest);assert.equal(Date.parse(entry.startInstant),start);assert.equal(Date.parse(entry.endInstant),finish);
 const saved=appendTimeEntry('',{...base,date:a.date,start:a.time,startOccurrence:a.occurrence,finish:b.time,finishOccurrence:b.occurrence,overnight:a.date!==b.date,breakMinutes:String(rest)});
 assert.equal(timesheetSummary(saved.value).totalMinutes,duration-rest);
}
const chronological=appendTimeEntry(first.value,{...base,date:'2027-10-31',start:'01:30',startOccurrence:'second',finish:'02:00'});
assert.equal(timesheetSummary(chronological.value).overlap,false);
assert.match(appendTimeEntry(first.value,{...base,date:'2027-10-31',start:'01:45',startOccurrence:'first',finish:'02:00'}).error,/overlap/);
console.log('500 independent UTC elapsed-time scenarios across both UK clock changes, repeated/nonexistent local times, true overlap and exclusive period-midnight boundary passed.');
