import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import * as receipts from '../lib/confirmedWrite.mjs';
import {withRequestDeadline} from '../lib/requestDeadline.mjs';
global.IS_REACT_ACT_ENVIRONMENT=true;
const {act,create}=TestRenderer;
const work='same-job',customer='customer',trader='trader',other='other';
let row=null,actor=customer,mode='normal',plans=null,timeout=false;
const writes=[],alerts=[],channels=[];
const db={
 auth:{getUser:async()=>({data:{user:{id:actor}}})},
 channel(name){const ch={name,on(){return ch},subscribe(fn){ch.reconnected=fn;return ch}};channels.push(ch);return ch;},
 removeChannel(ch){ch.removed=true},
 from(table){
  let action='read',payload;const where={};
  const q={select(){return q},eq(k,v){where[k]=v;return q},order(){return q},limit(){return q},maybeSingle(){return q},
   insert(value){action='insert';payload=value;return q;},update(value){action='update';payload=value;return q;},
   then(ok,bad){return Promise.resolve().then(()=>{
    if(table==='jobs'){assert.equal(where.id,work);return {data:{job_mode:mode,customer_id:customer,accepted_tradesperson_id:trader}};}
    if(table==='job_offers'){assert.equal(where.job_id,work);assert.equal(where.tradesperson_id,trader);return {data:{route_plan_id:'fixture'}};}
    if(table==='trade_route_plans')return {data:plans};
    assert.equal(table,'trade_appointment_changes');
    if(action==='insert'){
     writes.push([actor,action,payload.job_id]);assert.equal(payload.job_id,work);assert.equal(payload.proposer_id,actor);
     row={...payload,status:'pending'};throw Error('Response lost after saving');
    }
    assert.equal(where.job_id,work);
    if(action==='update'){
     writes.push([actor,action,where.job_id]);assert.equal(where.id,row.id);assert.equal(where.status,'pending');
     assert.notEqual(actor,row.proposer_id);row={...row,status:payload.status};throw Error('Response lost after approval');
    }
    if(timeout)return new Promise(()=>{});
    if(where.id)return {data:row?.id===where.id?row:null};
    assert.equal(where.status,'pending');return {data:row?.status==='pending'?[row]:[]};
   }).then(ok,bad);}
  };
  return q;
 }
};
const deps={
 react:React,'react-native':new Proxy({StyleSheet:{create:s=>s},AppState:{addEventListener:()=>({remove(){}})},Alert:{alert:(...x)=>alerts.push(x)}},{get:(o,k)=>o[k]??String(k)}),
 'lucide-react-native':new Proxy({},{get:(_o,k)=>String(k)}),
 './lib/supabase':{supabase:db},'./lib/requestDeadline.mjs':{withRequestDeadline:(fn,_ms,message)=>withRequestDeadline(fn,50,message)},
 './lib/confirmedWrite.mjs':receipts,'./Motion':{MotionPressable:'Press'},'./theme':{theme:{colors:{teal:'#167',darkTeal:'#123'}}},
 './PhoneLayout':{usePhoneViewport:()=>({width:320,fontScale:1.5})},
 './lib/scheduling':{APPOINTMENT_TIMES:['09:00'],formatUKDateTime:v=>v,nextUKDays:()=>['2035-06-13'],
 ukSlotToISO:(d,t)=>d+'T'+t+':00.000Z',advanceISOByMinutes:(start,d)=>new Date(Date.parse(start)+d*60000).toISOString()},
};
const src=readFileSync(new URL('../BookingReschedulePanel.tsx',import.meta.url),'utf8');
const code=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
const out={};new Function('exports','require',code)(out,n=>{assert.ok(n in deps,n);return deps[n];});
const Panel=out.default;
const render=viewerId=>React.createElement(Panel,{jobId:work,viewerId,currentStart:null,currentEnd:null});
let tree;
const find=txt=>tree.root.findAllByType('Press').find(n=>n.findAllByType('Text').some(t=>t.children.join('')===txt));
const press=async txt=>{const b=find(txt);assert.ok(b,txt);await act(async()=>{b.props.onPress();});};
const show=txt=>tree.root.findAllByType('Text').some(t=>t.children.join('')===txt);
await act(async()=>{tree=create(render(customer));});
await press('Propose an appointment');
const send=find('Propose this time');assert.ok(send);
await act(async()=>{send.props.onPress();send.props.onPress();});
assert.deepEqual(writes,[[customer,'insert',work]]);
assert.ok(show('Waiting for the other person'));assert.equal(find('Accept new time'),undefined);
actor=trader;
await act(async()=>tree.update(render(trader)));
assert.ok(show('New time requested'));
actor=other;
await press('Accept new time');
assert.equal(writes.length,1,'A switched account cannot confirm a private visit');
actor=trader;
await press('Retry loading requests');
assert.ok(show('New time requested'));
await press('Accept new time');
assert.deepEqual(writes,[[customer,'insert',work],[trader,'update',work]]);
assert.ok(alerts.some(x=>x[0]==='Appointment confirmed'),'Exact updated status reconciles after losing the acknowledgement');
mode='street_run';plans={mode:'street_run',status:'closed',starts_at:'2035-06-13T09:00Z',ends_at:'2035-06-13T13:00Z'};
await act(async()=>channels.at(-1).reconnected('SUBSCRIBED'));
assert.ok(show('The available visit window could not be verified.'));
assert.equal(find('Propose an appointment'),undefined);
plans.status='open';
await press('Retry visit availability');
assert.ok(find('Propose an appointment'));
timeout=true;
await act(async()=>{channels.at(-1).reconnected('SUBSCRIBED');await new Promise(r=>setTimeout(r,90));});
assert.ok(find('Retry loading requests'),'A stuck connection cannot leave the appointment spinner indefinitely');
await act(async()=>tree.unmount());
console.log('PASS real native appointment panel: exact shared visit, both roles, duplicate taps, committed lost acknowledgements, account switch, closed route and stalled network.');
