import assert from 'node:assert/strict';
import {rescueDescriptionKey,rescueDuplicateSummary,sameRescueWarning} from '../lib/rescueMatch.mjs';
const original={trade:'Plumber',issue:'Replace tap in kitchen 2'},statuses=[['posted','accepted'],['searching']];
const row={...original,status:'posted'};
const f=(data,count)=>({status:'fulfilled',value:{data,count}});
const r={status:'rejected',reason:'offline'};
for(let i=0;i<500;i++){
 const issue=(i%2?'REPLACE':'replace')+' '.repeat(i%17+1)+'tap\n in  KITCHEN'+(i%3?' ':'\t')+'2 ';
 assert.equal(rescueDescriptionKey(issue),rescueDescriptionKey(original.issue));
 assert.deepEqual(rescueDuplicateSummary([f([{...row,issue}]),f([])],original,statuses),{similar:true,uncertain:false});
}
for(const issue of ['Replace tap in kitchen 3','Do not replace tap in kitchen 2','Replace tap in kitchen 2?'])assert.equal(rescueDuplicateSummary([f([{...row,issue}]),f([])],original,statuses).similar,false);
assert.deepEqual(rescueDuplicateSummary([f([{...row,status:'cancelled'}]),f([{...row,status:'posted'}])],original,statuses),{similar:false,uncertain:false});
assert.equal(rescueDuplicateSummary([f([]),r],original,statuses).uncertain,true);
assert.equal(rescueDuplicateSummary([f([],101),f([])],original,statuses).uncertain,true);
assert.equal(rescueDuplicateSummary([f(Array.from({length:100},()=>({...row,issue:'different'}))),f([])],original,statuses).uncertain,true);
assert.equal(rescueDuplicateSummary([f([row]),{status:'fulfilled',value:{error:'offline'}}],original,statuses).similar,true);
const w={...original,similar:true,uncertain:false};assert(sameRescueWarning(w,{...w}));assert(!sameRescueWarning(w,{...w,issue:'changed'}));assert(!sameRescueWarning(w,{...w,uncertain:true}));
console.log('Rescue: 500 case/whitespace variants, numbers/negation/punctuation preserved, active source status, bounded/failed coverage, and changed warning checks passed.');
