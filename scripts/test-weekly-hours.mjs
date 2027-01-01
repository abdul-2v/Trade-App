import assert from 'node:assert/strict';
import {loadWeeklyHours,matchHours,scheduleMinutes,timeMinutes,validInterval,weeklyDays,weeklyPayload} from '../lib/weeklyHours.mjs';
import {confirmedWrite,createSingleFlight} from '../lib/confirmedWrite.mjs';
const row={weekday:1,enabled:true,start_local:'07:30:00',end_local:'17:00:00'};
const partial=loadWeeklyHours([row]);
assert.equal(partial.filter(d=>d.enabled).length,1,'A partially saved schedule cannot advertise unsaved default hours');
assert.equal(scheduleMinutes(partial),570);
assert.equal(scheduleMinutes(loadWeeklyHours([])),3000);
assert.equal(timeMinutes('00:00'),0);
assert.equal(timeMinutes('23:59'),1439);
for(const value of ['8:00','08:60','24:00','invalid'])assert.equal(timeMinutes(value),null);
assert.equal(validInterval('18:00','08:00'),false);
assert.throws(()=>loadWeeklyHours([{...row,end_local:'banana'}]),/unsupported/);
const edited=partial.map(d=>d.weekday===1?{...d,enabled:false,start:'0',end:'nope'}:d);
const owner='own-trader',stamp='2026-12-04T19:00:00.000Z';
const wanted=weeklyPayload(edited,partial,owner,stamp);
assert.equal(wanted.length,7);
assert.deepEqual(wanted[0],{weekday:1,enabled:false,start_local:'07:30',end_local:'17:00',tradesperson_id:owner,updated_at:stamp});
assert.throws(()=>weeklyPayload(weeklyDays.map(d=>({...d,start:'19:00'})),weeklyDays,owner,stamp),/Monday/);
const after=wanted.map(d=>({...d,start_local:d.start_local+':00',end_local:d.end_local+':00'})).reverse();
assert.ok(matchHours(after,wanted));
assert.ok(!matchHours(after.slice(1),wanted));
assert.ok(!matchHours(after.map((d,i)=>i===1?{...d,end_local:'19:00:00'}:d),wanted));
assert.ok(!matchHours(after.map((d,i)=>i===1?{...d,weekday:after[0].weekday}:d),wanted));
let writes=0,reads=0;
const operation=await confirmedWrite({
 write:async()=>{writes++;throw new Error('ack dropped after upsert');},
 verify:async()=>{reads++;return {data:after,error:null};},matches:data=>matchHours(data,wanted)
});
assert.deepEqual(operation,after);assert.equal(writes,1);assert.equal(reads,1);
const flight=createSingleFlight();const release=flight.start();assert.ok(release);
assert.equal(flight.start(),null);release();assert.ok(flight.start());
console.log('PASS: weekly availability includes exact readback after a lost acknowledgement, closed-days fallback, partial schedules, London wall-clock validation and a single write lock.');

const {normalizeWorkingTime,hourlyQuickTimes}=await import('../lib/weeklyHours.mjs');
assert.equal(hourlyQuickTimes.length,24);assert.equal(hourlyQuickTimes[0],'00:00');assert.equal(hourlyQuickTimes[23],'23:00');
for(let h=0;h<24;h++)for(let m=0;m<60;m++){const expected=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');assert.equal(normalizeWorkingTime(expected),expected);assert.equal(normalizeWorkingTime(expected.replace(':','')),expected);}
assert.equal(normalizeWorkingTime('5:42pm'),'17:42');assert.equal(normalizeWorkingTime('25:00'),null);

const advanced=await import('../lib/weeklyHours.mjs');const defaults=advanced.weeklyDays,changed=defaults.map(d=>d.weekday===1?{...d,start:'09:00'}:d),fresh=defaults.map(d=>d.weekday===2?{...d,start:'10:00'}:d);
const merged=advanced.mergeWeeklyEdits(changed,defaults,fresh);assert.deepEqual(merged.changed,[1]);assert.equal(merged.merged.find(d=>d.weekday===2).start,'10:00');
assert.deepEqual(advanced.mergeWeeklyEdits(changed,defaults,defaults.map(d=>d.weekday===1?{...d,start:'11:00'}:d)).conflicts,['Monday']);
assert.equal(advanced.weeklyCapacity(defaults,60,15).visits,40);
