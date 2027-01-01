import assert from 'node:assert/strict';
import {automotiveRepository} from '../lib/automotiveRepo.mjs';
import {mechanicTools} from '../lib/automotive.mjs';
const owner='mechanic-fixture';
const stored=new Map();Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},configurable:true});
const tables={tradarr_auto_vehicles:[],tradarr_auto_records:[],tradarr_auto_reports:[],jobs:[{id:'job-1',trade:'Mechanic',customer_id:'customer-a',accepted_tradesperson_id:owner}],urgent_requests:[]};
const files=new Map();
let failAfterInsert=null,failAfterMetadata=false,failVerifyOnce=false,failAfterUpload=false,failAfterDelete=false,uploads=0,removes=0,writes=0;
function query(table){
 let operation='read',payload,filters={};
 const rowMatches=r=>Object.entries(filters).every(([k,v])=>['data','attachments'].includes(k)?JSON.stringify(r[k])===v:r[k]===v);
 const q={select(){return q},eq(k,v){filters[k]=v;return q},limit(){return q},update(v){operation='update';payload=v;return q},insert(v){operation='insert';payload=v;return q},delete(){operation='delete';return q},
  async maybeSingle(){
   const rows=tables[table];const current=rows.find(rowMatches);
   if(operation==='read'){
    if(failVerifyOnce){failVerifyOnce=false;throw Error('readback unavailable');}
    return {data:current?structuredClone(current):null,error:null};
   }
   if(operation==='insert'){
    assert(!rows.some(r=>r.id===payload.id),'No duplicate receipt ID');
    const row={...structuredClone(payload),...(table==='tradarr_auto_records'?{attachments:[]}:{}),created_at:'2027-01-01T00:00:00Z'};
    rows.push(row);writes++;
    if(failAfterInsert===table){failAfterInsert=null;failVerifyOnce=true;throw Error('insert response lost');}
    return {data:structuredClone(row),error:null};
   }
   if(!current)return {data:null,error:null};
   if(operation==='delete'){
    const copy=structuredClone(current);rows.splice(rows.indexOf(current),1);
    if(failAfterDelete){failAfterDelete=false;throw Error('delete response lost');}
    return {data:copy,error:null};
   }
   Object.assign(current,structuredClone(payload));writes++;
   if(failAfterMetadata&&payload.attachments){failAfterMetadata=false;failVerifyOnce=true;throw Error('metadata response lost');}
   return {data:structuredClone(current),error:null};
  },
  then(ok,bad){return Promise.resolve({data:tables[table].filter(rowMatches),error:null}).then(ok,bad);}
 };return q;
}
const db={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:query,storage:{from:()=>({
 async exists(path){return {data:files.has(path),error:null}},
 async upload(path,body){assert(!files.has(path));files.set(path,body);uploads++;if(failAfterUpload){failAfterUpload=false;throw Error('upload response lost');}return {data:{path},error:null}},
 async remove(paths){removes++;for(const path of paths)files.delete(path);return {data:null,error:null}}
})}};
let repo=automotiveRepository(db,'mechanic');
const vehicleDraft={make:'Ford',model:'Focus',label:'Workshop example'};
failAfterInsert='tradarr_auto_vehicles';
await assert.rejects(repo.saveVehicle(vehicleDraft,undefined,owner,null),/response lost/);
assert.equal(tables.tradarr_auto_vehicles.length,1);assert.equal(stored.size,1);
const stableId=tables.tradarr_auto_vehicles[0].id;
repo=automotiveRepository(db,'mechanic');
const vehicle=await repo.saveVehicle(vehicleDraft,undefined,owner,null);
assert.equal(vehicle.id,stableId);assert.equal(tables.tradarr_auto_vehicles.length,1);assert.equal(stored.size,0);
tables.tradarr_auto_vehicles[0].data.label='Website edit';
const patched=await repo.saveVehicle({...vehicleDraft,model:'Fiesta'},vehicle.id,owner,vehicle.data);
assert.equal(patched.data.label,'Website edit');assert.equal(patched.data.model,'Fiesta');
const def=mechanicTools.find(t=>t.id==='health'),data={check0:'Good',check1:'Attention',notes:'Check brake finding with workshop'};
failAfterInsert='tradarr_auto_records';
await assert.rejects(repo.saveRecord(def,vehicle.id,data,undefined,owner,null),/response lost/);
repo=automotiveRepository(db,'mechanic');
const record=await repo.saveRecord(def,vehicle.id,data,undefined,owner,null);
assert.equal(tables.tradarr_auto_records.length,1);assert.equal(stored.size,0);
const bytes=Uint8Array.from([37,80,68,70,45,49,46,55,10]);
const file={name:'inspection.pdf',type:'application/pdf',size:bytes.length,body:bytes};
await assert.rejects(repo.attach(record,{...file,body:new Uint8Array(bytes.length)},owner),/content does not match/);
failAfterUpload=true;failAfterMetadata=true;
await assert.rejects(repo.attach(record,file,owner),/metadata response lost/);
assert.equal(uploads,1);assert.equal(removes,0);assert.equal(files.size,1);
assert.equal(tables.tradarr_auto_records[0].attachments.length,1);assert.equal(stored.size,1);
repo=automotiveRepository(db,'mechanic');
const attached=await repo.attach(record,file,owner);
assert.equal(attached.attachments.length,1);assert.equal(uploads,1);assert.equal(removes,0);assert.equal(stored.size,0);
failAfterInsert='tradarr_auto_reports';
const job={...tables.jobs[0],type:'job'};
await assert.rejects(repo.share(def,patched.data,data,job,owner),/response lost/);
repo=automotiveRepository(db,'mechanic');
const report=await repo.share(def,patched.data,data,job,owner);
assert.equal(tables.tradarr_auto_reports.length,1);assert.equal(report.recipient_id,'customer-a');assert.equal(stored.size,0);
tables.jobs[0].accepted_tradesperson_id='other';
await assert.rejects(repo.share(def,patched.data,data,job,owner),/assigned participant/);
assert.equal(tables.tradarr_auto_reports.length,1);
failAfterDelete=true;
assert.deepEqual(await repo.removeRecord(attached,owner),{cleanupConfirmed:true});
assert.equal(tables.tradarr_auto_records.length,0);assert.equal(files.size,0);assert.equal(removes,1);
console.log('Automotive repository: durable exact vehicle/record/report retries, nonconflicting edits, file-signature guard, lost binary and metadata ACK without deleting linked file, job-party preflight and confirmed deletion cleanup passed.');
