import assert from 'node:assert/strict';
import {saveBookingContactDraft,bookingContactCard,findDiaryOpenings} from '../lib/businessSuiteWorkflows.mjs';
const uid='owner',old={tradesperson_id:uid,headline:'Old headline',services:'Old services',booking_instructions:'Original instructions',updated_at:'2027-01-01T01:00:00Z'};
let row={...old},owner=uid,writes=0,lose=true,failRead=false;
const db={auth:{getUser:async()=>({data:{user:{id:owner}}})},from(table){assert.equal(table,'trade_suite_booking_profile');const filters={};let op='read',payload;const q={select(){return q},eq(k,v){filters[k]=v;return q},update(v){op='update';payload=v;return q},insert(v){op='insert';payload=v;return q},async maybeSingle(){const match=row&&Object.entries(filters).every(([k,v])=>row[k]===v);if(op==='read'){if(failRead){failRead=false;throw Error('unavailable read');}return {data:match?{...row}:null};}
 if(op==='update'&&!match)return {data:null};
 writes++;row=op==='insert'?{...payload}:{...row,...payload};
 if(lose){lose=false;throw Error('lost acknowledgement');}return {data:{...row}};}};return q;}};
row.services='Changed on website';row.updated_at='2027-01-01T02:00:00Z';
const desired={headline:'New headline',services:old.services,instructions:old.booking_instructions},saved=await saveBookingContactDraft(db,uid,old,desired,()=>new Date('2027-01-01T03:00:00Z'));
assert.equal(saved.headline,'New headline');assert.equal(saved.services,'Changed on website');assert.equal(writes,1);
await assert.rejects(saveBookingContactDraft(db,uid,old,{...desired,services:'Conflicting service'}),/changed on another device/);assert.equal(writes,1);
await assert.rejects(saveBookingContactDraft(db,uid,undefined,desired),/unknown/);
await assert.rejects(saveBookingContactDraft(db,uid,null,desired),/created on another device/);
row=null;await saveBookingContactDraft(db,uid,null,{headline:'First',services:'New services',instructions:'Phone for details'});assert.equal(writes,2);
owner='other';await assert.rejects(saveBookingContactDraft(db,uid,row,desired),/same business account/);
const card=bookingContactCard({display_name:'Fixture',primary_trade:'Plumber',public_phone:'07123456789'},{headline:'',services:'Plumbing',instructions:'Message for booking'},false);
assert.doesNotMatch(card.text,/07123456789/);assert.equal(card.shareable,true);
console.log('Private booking card: changed-only cross-device fields, revision CAS, lost acknowledgement, new-baseline/ownership guards and no phone without explicit opt-in passed.');
