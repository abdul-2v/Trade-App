import assert from 'node:assert/strict';
import {createAutomotiveRefresh,AUTOMOTIVE_REFRESH_MS} from '../lib/automotiveRefresh.mjs';
import {automotiveRepository} from '../lib/automotiveRepo.mjs';
assert.ok(AUTOMOTIVE_REFRESH_MS>=10000&&AUTOMOTIVE_REFRESH_MS<=30000);
const tick=()=>new Promise(resolve=>setImmediate(resolve));
let reads=[],applied=[],errors=[],active=true;
const sync=createAutomotiveRefresh({
 read:()=>new Promise((resolve,reject)=>reads.push({resolve,reject})),
 commit:value=>applied.push(value),failed:error=>errors.push(error),canRead:()=>active
});
sync.request();sync.request();sync.request();assert.equal(reads.length,1);
reads[0].resolve('initial');await tick();assert.deepEqual(applied,['initial']);assert.equal(reads.length,2);
// A write or user switch invalidates an older in-flight result.
active=false;sync.invalidate();reads[1].resolve('stale prior account/device');await tick();
assert.deepEqual(applied,['initial']);assert.equal(reads.length,2);
active=true;sync.request();assert.equal(reads.length,3);reads[2].resolve('cross-device updated');await tick();
assert.deepEqual(applied,['initial','cross-device updated']);
sync.request();reads[3].reject(Error('network unavailable'));await tick();assert.equal(errors.length,1);assert.deepEqual(applied,['initial','cross-device updated']);
sync.request();sync.dispose();reads[4].resolve('after unmount');await tick();assert.deepEqual(applied,['initial','cross-device updated']);
let user='owner-a',rows=[],record={id:'vehicle-a',owner_id:user,workspace:'customer',data:{make:'Ford',model:'Focus'}};
function query(table){
 let patch,filters={};
 return {update(value){patch=value;return this;},insert(value){patch=value;return this;},
 eq(k,v){filters[k]=v;return this;},select(){return this;},
 maybeSingle:async()=>{rows.push({table,filters,patch});if(filters.id!==record.id||filters.owner_id!==record.owner_id||filters.workspace!==record.workspace||(patch&&filters.data!==JSON.stringify(record.data)))return {data:null,error:null};if(patch)record={...record,...patch};return {data:structuredClone(record),error:null};}};
}
const client={auth:{getUser:async()=>({data:{user:{id:user}}})},from:query};
const repo=automotiveRepository(client,'customer');
await assert.rejects(repo.saveVehicle({make:'Ford',model:'Fiesta'},'vehicle-a','owner-b',record.data),/account changed/);assert.equal(rows.length,0);
await assert.rejects(repo.saveVehicle({make:'Ford',model:'Fiesta'},'vehicle-a',user,{make:'Old',model:'Model'}),/changed on another device/);
assert.equal(record.data.model,'Focus');
const result=await repo.saveVehicle({make:'Ford',model:'Fiesta'},'vehicle-a',user,record.data);
assert.equal(result.data.model,'Fiesta');
assert.equal(rows.at(-1).filters.owner_id,user);assert.equal(rows.at(-1).filters.workspace,'customer');
await assert.rejects(repo.share({},null,{}, {id:'job',customer_id:'other',accepted_tradesperson_id:'another'},user),/assigned mechanic job/);
console.log('Automotive shared refresh coalesces, rejects stale results/account changes, retains good reads on error and prevents overwriting cross-device edits.');
let deleted=false,storageCalls=0;
let liveRecord={id:'r',owner_id:'owner-a',workspace:'customer',data:{finding:'before'},attachments:[{path:'owner-a/r/file.pdf'}]};
const deleteClient={auth:{getUser:async()=>({data:{user:{id:'owner-a'}}})},from:()=>{const filters={};let removing=false;return {delete(){removing=true;return this;},eq(k,v){filters[k]=v;return this;},select(){return this;},maybeSingle:async()=>{
 if(!removing)return {data:deleted?null:structuredClone(liveRecord),error:null};
 if(filters.data!==JSON.stringify(liveRecord.data)||filters.attachments!==JSON.stringify(liveRecord.attachments))return {data:null,error:null};
 assert.equal(filters.owner_id,'owner-a');assert.equal(filters.workspace,'customer');deleted=true;return {data:liveRecord,error:null};}};},storage:{from:()=>({remove:async()=>{assert.ok(deleted,'Do not remove a file until its exact record is deleted');storageCalls++;return {data:null,error:{message:'offline'}};}})}};
const deletionRepo=automotiveRepository(deleteClient,'customer');
await assert.rejects(deletionRepo.removeRecord({...liveRecord,data:{finding:'old'}},'owner-a'),/changed on another device/);
assert.equal(storageCalls,0);assert.equal(deleted,false);
assert.deepEqual(await deletionRepo.removeRecord(liveRecord,'owner-a'),{cleanupConfirmed:false});assert.equal(storageCalls,1);
console.log('Automotive record deletion preserves attachments on conflict and separates cleanup failure from confirmed deletion.');
