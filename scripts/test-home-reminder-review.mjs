import assert from 'node:assert/strict';
import {homeReviewSummary,homeReminderEvents,homeReminderICS} from '../lib/nextWorkflows.mjs';
import {loadHomeToolRecords} from '../lib/homeToolRepo.mjs';
const now=new Date('2027-03-28T12:00:00Z'),base=Date.parse('2027-03-28T00:00:00Z');
const record=(id,category,date,extra={})=>({id,customer_id:'owner',property_id:'home',title:id,category,next_due:date,...extra});
const records=[record('service','service','2027-03-28'),record('repair','repair',null),record('other','other',null),record('missing-service','service',null),record('invalid-inspection','inspection','2027-02-30'),record('chronology','repair','2027-04-01',{completed_on:'2027-04-05'}),record('future','service','2027-08-01'),record('warranty','warranty','2027-04-01',{notes:'PRIVATE NOTE',address:'PRIVATE ADDRESS'}),record('expired','warranty','2027-03-27'),record('unknown','warranty',null)];
const report=homeReviewSummary(records,now);
assert.equal(report.optionalMaintenance,2);assert.equal(report.missingMaintenance,3);assert.equal(report.expiringWarranty,1);assert.equal(report.expiredWarranty,1);assert.equal(report.missingWarranty,1);
assert.deepEqual(report.maintenance.map(r=>r.id),['service']);assert.equal(report.maintenanceAll.length,5);
const events=homeReminderEvents(records,'warranties',now);assert.deepEqual(events.map(r=>r.id),['warranty']);
const ics=homeReminderICS(events,now);assert.match(ics,/DTSTART;VALUE=DATE:20270401/);assert.match(ics,/DTEND;VALUE=DATE:20270402/);assert.doesNotMatch(ics,/PRIVATE|expired|unknown/);
assert.equal(homeReminderEvents([...records,{...records[0],next_due:'2027-03-29'}],'homeHealth',now).length,0);
for(let i=0;i<=500;i++){
 const offset=i-180,date=new Date(base+offset*86400000).toISOString().slice(0,10),r=record('event','service',date),h=homeReviewSummary([r],now),events=homeReminderEvents([r],'homeHealth',now);
 assert.equal(h.maintenanceAll[0].daysUntil,offset);
 assert.equal(events.length,offset>=0&&offset<=90?1:0);
 assert.equal(h.overdue,offset<0?1:0);
 if(events.length){const out=homeReminderICS(events,now);assert.match(out,new RegExp('DTSTART;VALUE=DATE:'+date.replaceAll('-','')));assert.match(out,new RegExp('DTEND;VALUE=DATE:'+new Date(base+(offset+1)*86400000).toISOString().slice(0,10).replaceAll('-','')));}
}
const properties=[{id:'home',customer_id:'owner',label:'Main'}];
function fake({props=properties,rows=records,propCount=props.length,rowCount=rows.length,switchAccount=false,error=false}={}){
 let auth=0;
 return {auth:{getUser:async()=>({data:{user:{id:switchAccount&&++auth>1?'other':'owner'}}})},from(table){const property=table==='customer_properties';assert(property||table==='customer_home_records');const q={select(fields,options){assert.equal(options.count,'exact');assert(!fields.includes('address'));assert(!fields.includes('notes'));return q},eq(k,v){assert.equal(k,'customer_id');assert.equal(v,'owner');return q},order(){return q},limit(n){assert.equal(n,501);return Promise.resolve({data:property?props:rows,count:property?propCount:rowCount,error:error?{message:'offline'}:null})}};return q;}}
}
assert.equal((await loadHomeToolRecords(fake())).records.length,records.length);
for(const opts of [{rowCount:501},{switchAccount:true},{error:true},{rows:[{...records[0],property_id:'unknown'}]},{rows:[{...records[0],customer_id:'other'}]}])await assert.rejects(()=>loadHomeToolRecords(fake(opts)));
console.log('501 independent civil day checks, optional repair history, missing/invalid/contradictory dates, calendar all-day export, account/property coverage passed.');
