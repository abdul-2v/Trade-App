import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import * as quoteSignals from '../lib/jobQuoteSignals.mjs';
import * as jobAppointment from '../lib/jobAppointment.mjs';
import {withRequestDeadline} from '../lib/requestDeadline.mjs';
global.IS_REACT_ACT_ENVIRONMENT=true;
const {create,act}=TestRenderer;
const channels=[];
const listeners=new Set();
const reads=[];
let activeId='customer-a',width=390,fontScale=1,snapshot={quotes:1,invoices:0,pending:1},failed=false,block;
const appState={currentState:'active',addEventListener(_event,callback){listeners.add(callback);return {remove(){listeners.delete(callback);}};}};
const supabase={auth:{getUser:async()=>({data:{user:{id:activeId}}})},
 channel(name){const ch={name,on(_event,options,cb){ch.filter=options.filter;ch.invalidate=cb;return ch;},subscribe(cb){ch.status=cb;return ch;}};channels.push(ch);return ch;},
 removeChannel(ch){ch.removed=true;},
 from(table){
  const filters={};const result={select(_field,options){assert.deepEqual(options,{count:'exact',head:true});return result;},eq(k,v){filters[k]=v;return result;},in(k,v){filters[k]=v;return result;},
   then(ok,error){reads.push({table,filters});const count=table==='trade_invoices'?snapshot.invoices:filters.decision==='pending'?snapshot.pending:snapshot.quotes;
    return (block??Promise.resolve()).then(()=>({count,error:failed?{message:'offline'}:null})).then(ok,error);}};
  return result;
 },
};
const libraries={
 react:React,'./jobQuoteSignals.mjs':quoteSignals,'./lib/supabase':{supabase},'./supabase':{supabase},'./lib/requestDeadline.mjs':{withRequestDeadline},'./lib/jobAppointment.mjs':jobAppointment,
 'react-native':new Proxy({StyleSheet:{create:v=>v},AppState:appState,Platform:{OS:'android'},useWindowDimensions:()=>({width,fontScale})},{get:(o,k)=>o[k]??String(k)}),
 'lucide-react-native':new Proxy({},{get:(_,k)=>String(k)}),
 './lib/scheduling':{formatUKDateTime:String},'./lib/adminSandbox':{stageName:String},
};
function load(file){const out={};const {outputText}=ts.transpileModule(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{
 target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}});
 new Function('exports','require',outputText)(out,name=>{assert.ok(name in libraries,name);return libraries[name];});
 return out;
}
libraries['./lib/customerActivity']=load('lib/customerActivity.ts');
libraries['./lib/useWorkspaceRefresh']=load('lib/useWorkspaceRefresh.ts');
const Overview=load('CustomerRequestOverview.tsx').default;
let tree,opened=[];
const props={viewerId:'customer-a',id:'record-A',title:'Kitchen tap',trade:'Plumbing',timing:'Flexible',status:'Booked',rawStatus:'accepted',
 details:{},demo:false,market:true,tab:'overview',onTool:t=>opened.push(t),onTab:t=>opened.push(t),onChat(){},onAssurance(){}};
const render=(patch={})=>React.createElement(Overview,{...props,...patch});
const allText=()=>tree.root.findAllByType('Text').flatMap(n=>n.props.children).filter(x=>typeof x==='string').join(' ');
const wait=()=>new Promise(resolve=>setTimeout(resolve,430));
await act(async()=>{tree=create(render());});
assert.equal(channels.at(-1).filter,'user_id=eq.customer-a');
assert.match(allText(),/Review your quotation/);
assert.match(allText(),/1 document/);
const offer=tree.root.findAllByType('Pressable').find(n=>n.findAllByType('Text').some(t=>t.props.children==='Review quotes'));
await act(async()=>offer.props.onPress());
assert.deepEqual(opened,['quotes']);
assert.deepEqual(reads.slice(0,3).map(r=>r.filters),[
 {customer_id:'customer-a',job_id:'record-A'},
 {source:'app',status:['sent','paid'],app_job_id:'record-A'},
 {customer_id:'customer-a',job_id:'record-A',decision:'pending'},
]);
snapshot={quotes:2,invoices:1,pending:0};
await act(async()=>{channels.at(-1).invalidate();channels.at(-1).invalidate();await wait();});
assert.equal(reads.length,6,'Coalesces a burst of Web-originated revisions');
assert.doesNotMatch(allText(),/Review your quotation/);
assert.match(allText(),/3 documents/);
snapshot={quotes:2,invoices:2,pending:0};
await act(async()=>{for(const cb of listeners)cb('active');await wait();});
assert.match(allText(),/4 documents/,'Foreground catch-up sees missed web updates');
failed=true;
await act(async()=>{channels.at(-1).status('SUBSCRIBED');await wait();});
assert.match(allText(),/View records/,'A failed read is not rendered as zero records');
failed=false;
width=320;fontScale=1.4;
await act(async()=>tree.update(render({tab:'documents'})));
const tab=tree.root.findAllByType('Pressable').find(n=>n.props.accessibilityState?.selected);
assert.equal(tab.props.style[0].minHeight,48);
assert.equal(tab.props.style[1].flexBasis,'46%');
let release;
block=new Promise(resolve=>{release=resolve;});
await act(async()=>{channels.at(-1).invalidate();await wait();});
block=undefined;
activeId='customer-b';
snapshot={quotes:0,invoices:1,pending:0};
await act(async()=>tree.update(render({viewerId:'customer-b',id:'record-B',market:false,tab:'documents'})));
await act(async()=>release());
assert.match(allText(),/1 invoice linked to this job/);
assert.doesNotMatch(allText(),/2 invoices linked to this job/,'Late previous-account read cannot overwrite the new job');
assert.deepEqual(reads.at(-1).filters,{customer_id:'customer-b',urgent_request_id:'record-B',decision:'pending'});
assert.ok(channels[0].removed);
const readsBeforeDemo=reads.length,channelsBeforeDemo=channels.length;
await act(async()=>tree.update(render({demo:true})));
assert.equal(reads.length,readsBeforeDemo);
assert.equal(channels.length,channelsBeforeDemo);
await act(async()=>tree.unmount());
assert.equal(listeners.size,0);
console.log('PASS actual job paperwork updates after workspace revisions and foreground, keeps job/account scope, handles failures, and fits larger text controls.');
