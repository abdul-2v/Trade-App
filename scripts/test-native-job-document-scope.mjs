import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import * as money from '../lib/documentMoney.mjs';
import * as confirmed from '../lib/confirmedWrite.mjs';
global.IS_REACT_ACT_ENVIRONMENT=true;
const {act,create}=TestRenderer;
const mockRequests=[];
const queryFor=(table)=>{
 const filters={};
 const query={select(){return query;},eq(key,value){filters[key]=value;return query;},in(key,value){filters[key]=value;return query;},order(){return query;},limit(){return query;},
  then(resolve,reject){mockRequests.push({table,filters});return Promise.resolve({data:[],error:null}).then(resolve,reject);}};
 return query;
};
const libs={
 react:React,'./lib/documentMoney.mjs':money,'./lib/confirmedWrite.mjs':confirmed,
 './lib/requestDeadline.mjs':{withRequestDeadline:fn=>fn()},
 './lib/supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:'customer-a'}}})},from:queryFor}},
 './theme':{theme:{colors:{},shadow:{}}},'./lib/documentUnits':{formatTradeQuantity:String},
 'expo-print':{},'expo-sharing':{},'react-native-webview':{WebView:'WebView'},'./PremiumFormFlow':{DocumentPreviewRegion:'DocumentPreviewRegion'},
 './lib/tradarrInvoicePdf':{invoiceHtml(){throw Error('no export during focused read');}},
 './Motion':{MotionPressable:'MotionPressable'},
 'react-native':new Proxy({StyleSheet:{create:value=>value},AppState:{addEventListener:()=>({remove(){}})},Platform:{OS:'ios'}},{get:(o,k)=>o[k]??String(k)}),
 'lucide-react-native':new Proxy({},{get:(_,k)=>String(k)}),
};
function load(file){
 const {outputText}=ts.transpileModule(fs.readFileSync(new URL('../'+file,import.meta.url),'utf8'),{compilerOptions:{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}});
 const exports={};
 new Function('exports','require','setTimeout',outputText)(exports,name=>{
  assert.ok(name in libs,name);return libs[name];
 },()=>0); // Fixture resolves the request without a real 15-second timer.
 return exports.default;
}
const fixtures=[
 ['CustomerQuotesScreen.tsx','trade_customer_proposals','job_id',{customer_id:'customer-a'}],
 ['CustomerInvoicesScreen.tsx','trade_invoices','app_job_id',{source:'app',status:['sent','paid']}],
];
for(const [file,table,marketKey,otherFilters] of fixtures){
 const Screen=load(file);
 for(const kind of ['job','urgent',null]){
  const expected={table,filters:{...otherFilters,...(kind?{[kind==='job'?marketKey:'urgent_request_id']:'record-42'}:{})}};
  const jobTarget=kind?{kind,id:'record-42',title:'Sample private request'}:null;
  let tree;
  await act(async()=>{tree=create(React.createElement(Screen,{goBack(){},openActivity(){},jobTarget}));});
  assert.deepEqual(mockRequests.at(-1),expected);
  await act(async()=>tree.unmount());
 }
}
assert.equal(mockRequests.length,6,'No external mutation or fallback to all records in the scoped view.');
console.log('PASS actual customer quote/invoice stage entry reads the exact standard or urgent job and preserves account/status constraints.');
