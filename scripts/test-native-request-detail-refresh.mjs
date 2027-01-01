import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import {appointmentWindow} from '../lib/jobAppointment.mjs';
import {budgetRangeFromIssue,customerBudgetLabel} from '../lib/jobBudget.mjs';
import {createSingleFlight} from '../lib/confirmedWrite.mjs';
import {withRequestDeadline as realDeadline} from '../lib/requestDeadline.mjs';
global.IS_REACT_ACT_ENVIRONMENT=true;
const {act,create}=TestRenderer;
const observed=[],wakes=new Set(),channels=[];
const standard={id:'job-a',customer_id:'customer-a',issue:'Tap replacement',trade:'Plumber',timing:'Flexible',status:'posted'};
let job,jobBlock,profileBlock,jobError,errorStatus,jobNever;
let conversation,chatFail=false,chatAckLost=false,chatWrites=0,chatAuth='customer-a';
const opened=[],alerts=[];
const supabase={
 auth:{getUser:async()=>({data:{user:{id:chatAuth}}})},
 channel(){const channel={on(_event,opts,fn){channel.opts=opts;channel.invalidate=fn;return channel;},subscribe(fn){channel.state=fn;return channel;}};channels.push(channel);return channel;},
 removeChannel(channel){channel.removed=true;},
 from(table){
  const where={};let fields,inserted;
  const q={select(f){fields=f;return q;},eq(k,v){where[k]=v;return q;},maybeSingle(){return q;},single(){return q;},limit(){return q;},order(){return q;},insert(v){inserted=v;return q;},
   then(ok,err){
    observed.push({table,where,fields});
    if(table==='jobs'||table==='urgent_requests'){
     const result={data:job,error:jobError,status:errorStatus??200};
     return (jobNever?new Promise(()=>{}):(jobBlock??Promise.resolve())).then(()=>result).then(ok,err);
    }
    if(table==='conversations'){
     if(inserted){chatWrites++;conversation={id:'new-thread',...inserted};if(chatAckLost)return Promise.reject(new Error('connection dropped')).then(ok,err);}
     return Promise.resolve({data:conversation??null,error:chatFail?{message:'offline'}:null}).then(ok,err);
    }
    if(table==='tradesperson_profiles'){
     return (profileBlock??Promise.resolve()).then(()=>({data:{user_id:where.user_id,display_name:'Trade '+where.user_id}})).then(ok,err);
    }
    return Promise.resolve({data:[]}).then(ok,err);
   }};
  return q;
 },
};
const app=fs.readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const text=app.slice(app.indexOf('function RequestDetailScreen('),app.indexOf('\nfunction MessagesScreen('));
assert.ok(text.includes('function RequestDetailScreen('));
const {outputText}=ts.transpileModule(text,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}});
const proxy=new Proxy({}, {get:(_target,key)=>String(key)});
const values={React,supabase,trades:[],appointmentWindow,createSingleFlight,budgetRangeFromIssue,customerBudgetLabel,JobPriceProposals:'JobPriceProposals',Alert:{alert(...args){alerts.push(args);}},useState:React.useState,useEffect:React.useEffect,useRef:React.useRef,
 CustomerRequestOverview:'Overview',ActivityIndicator:'Loading',AppState:{addEventListener(_event,fn){wakes.add(fn);return {remove(){wakes.delete(fn);}};}},
 withRequestDeadline:(task,_ms,why)=>realDeadline(task,60,why),
 marketJobStatusLabel:s=>'Job '+s,dispatchStatusLabel:s=>'Urgent '+s,inlineStatus:s=>s,liveStage:()=>null,
 Wrench:'Wrench',ArrowLeft:'ArrowLeft',MotionPressable:'MotionPressable',AppIcon:'AppIcon',Modal:'Modal',ModalSafeArea:'SafeArea',
 GuideButton:'GuideButton',CustomerShell:'Shell',ScrollView:'ScrollView',Text:'Text',View:'View',styles:proxy,C:proxy,theme:{colors:proxy},
};
const names=Object.keys(values);
const Detail=new Function(...names,outputText+'; return RequestDetailScreen;')(...names.map(k=>values[k]));
const make=(source='job',id='job-a',overrides={})=>React.createElement(Detail,{key:source+id,viewerId:'customer-a',
 request:{id,source,trade:'Plumber',issue:'Tap replacement',status:'Posted',urgency:'Flexible',...overrides},navigate(){},openStageTool(){},onOpenConversation(id){opened.push(id);},openTrade(){},startRelay(){}});
let tree;
const status=()=>tree.root.findAllByType('Overview')[0]?.props.status;
const all=()=>tree.root.findAllByType('Text').flatMap(n=>n.props.children).filter(x=>typeof x==='string').join(' ');
const wait=()=>new Promise(resolve=>setTimeout(resolve,252));
const deliver=()=>{for(const fn of wakes)fn('active');};
const retry=()=>tree.root.findAllByType('MotionPressable').find(n=>n.findAllByType('Text').some(v=>v.props.children==='Retry request')).props.onPress();
job=standard;
await act(async()=>{tree=create(make());});
assert.equal(status(),'Job posted');
assert.deepEqual(observed[0].where,{id:'job-a',customer_id:'customer-a'});
assert.equal(channels[0].opts.table,'jobs');
job={...standard,status:'accepted',accepted_tradesperson_id:'trader-a'};
await act(async()=>{deliver();await wait();});
assert.equal(status(),'Job accepted','Job stays current while open after returning from the website');
assert.equal(typeof tree.root.findByType('Overview').props.onChat,'function');
const chat=()=>tree.root.findByType('Overview').props.onChat;
conversation={id:'shared-thread',customer_id:'customer-a',tradesperson_id:'trader-a'};
await act(async()=>chat()());
assert.deepEqual(opened,['shared-thread'],'opens the existing shared thread, not the general Inbox');
assert.deepEqual(observed.at(-1).where,{customer_id:'customer-a',tradesperson_id:'trader-a'});
assert.equal(chatWrites,0);
chatFail=true;conversation=null;
await act(async()=>chat()());
assert.equal(chatWrites,0,'failed lookup does not create a duplicate thread');
assert.equal(alerts.at(-1)[0],'Could not open chat');
chatFail=false;chatAuth='wrong-viewer';
await act(async()=>chat()());
assert.equal(chatWrites,0);
chatAuth='customer-a';chatAckLost=true;
await act(async()=>{const click=chat();click();click();});
assert.deepEqual(opened,['shared-thread','new-thread'],'lost create acknowledgement reloads exact shared thread');
assert.equal(chatWrites,1,'double tap sends only one create');

job={...standard,status:'in_progress',accepted_tradesperson_id:'trader-b'};
await act(async()=>{channels[0].invalidate({new:{status:'cancelled'}});channels[0].invalidate();await wait();});
assert.equal(status(),'Job in_progress','Realtime payload cannot replace a fresh scoped read');
const jobReads=()=>observed.filter(v=>v.table==='jobs').length;
assert.equal(jobReads(),3,'bursts coalesce into one read');
let releaseProfile;
profileBlock=new Promise(resolve=>{releaseProfile=resolve;});
job={...standard,status:'accepted',accepted_tradesperson_id:'trader-old'};
await act(async()=>{deliver();await wait();});
assert.equal(tree.root.findByType('Overview').props.onChat,undefined);
profileBlock=null;job={...standard,status:'cancelled'};
await act(async()=>{channels[0].state('SUBSCRIBED');await wait();});
await act(async()=>releaseProfile());
assert.equal(status(),'Job cancelled');
assert.equal(tree.root.findByType('Overview').props.onChat,undefined,'Late trader data cannot reopen the old contact');
jobError={message:'offline'};errorStatus=500;
await act(async()=>{deliver();await wait();});
assert.match(all(),/Showing last loaded details/);
assert.equal(status(),'Job cancelled');
jobError=null;errorStatus=undefined;job={...standard,status:'completed'};
await act(async()=>retry());
assert.equal(status(),'Job completed');
assert.doesNotMatch(all(),/Showing last loaded details/);
assert.ok(observed.some(x=>x.table==='market_job_reviews'&&x.where.customer_id==='customer-a'));
job={...standard,customer_id:'someone-else'};
await act(async()=>{deliver();await wait();});
assert.match(all(),/Request unavailable/);
assert.equal(status(),undefined,'Unexpected owner never renders data or controls');
job={...standard,id:'urgent-a',status:'matched'};
await act(async()=>tree.update(make('urgent','urgent-a')));
assert.equal(status(),'Urgent matched');
assert.deepEqual(observed.at(-1).where,{id:'urgent-a',customer_id:'customer-a'});
assert.equal(channels[0].removed,true);
jobNever=true;
await act(async()=>tree.update(make('job','job-slow')));
await act(async()=>{await new Promise(r=>setTimeout(r,78));});
assert.match(all(),/Could not load your request/);
assert.equal(tree.root.findAllByType('Loading').length,0);
const count=observed.length;
await act(async()=>tree.update(make('demo','demo-one')));
assert.equal(observed.length,count,'Demo has no live data flow');
await act(async()=>tree.unmount());
assert.equal(wakes.size,0);
console.log('PASS real native job detail and chat: foreground/reconnect, stale read rejection, retry, exact shared thread, lost create acknowledgement, double tap and isolated demos.');
