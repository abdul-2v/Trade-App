import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import * as money from '../lib/documentMoney.mjs';
import * as confirmed from '../lib/confirmedWrite.mjs';
import loadToolInterface from './load-tool-interface.cjs';
global.IS_REACT_ACT_ENVIRONMENT=true;
const {act,create}=TestRenderer;
const mockRequests=[],watchers=new Map();
let authOwner='customer-a',mockRows={},held=null;
const deferred=()=>{let resolve;const promise=new Promise(fn=>{resolve=fn});return {promise,resolve};};
const queryFor=(table)=>{
 const filters={};let take=Infinity;
 const respond=single=>{
  mockRequests.push({table,filters});
  const rows=(mockRows[table]||[]).filter(row=>Object.entries(filters).every(([k,v])=>k.startsWith('neq:')?row[k.slice(4)]!==v:Array.isArray(v)?v.includes(row[k]):row[k]===v)).slice(0,take).map(row=>structuredClone(row));
  const answer={data:single?rows[0]||null:rows,error:null};
  if(held&&!single){const gate=held;held=null;gate.started.resolve();return gate.release.promise.then(()=>answer);}
  return Promise.resolve(answer);
 };
 const query={select(){return query;},eq(key,value){filters[key]=value;return query;},in(key,value){filters[key]=value;return query;},neq(key,value){filters['neq:'+key]=value;return query;},order(){return query;},limit(n){take=n;return query;},maybeSingle(){return respond(true);},
  then(resolve,reject){return respond(false).then(resolve,reject);}};
 return query;
};
const libs={
 react:React,'./lib/documentMoney.mjs':money,'./lib/confirmedWrite.mjs':confirmed,
 './lib/requestDeadline.mjs':{withRequestDeadline:fn=>fn()},
 './lib/workspaceSync':{watchWorkspace(uid,refresh){watchers.set(uid,refresh);return ()=>watchers.delete(uid);}},
 './lib/supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:authOwner}}})},from:queryFor}},
 './theme':{theme:{colors:{},shadow:{}}},'./lib/documentUnits':{formatTradeQuantity:String},
 'expo-print':{},'expo-sharing':{},'react-native-webview':{WebView:'WebView'},'./PremiumFormFlow':{DocumentPreviewRegion:'DocumentPreviewRegion'},
 './lib/tradarrInvoicePdf':{invoiceHtml(){throw Error('no export during focused read');}},
 './Motion':{MotionPressable:'MotionPressable'},
 'react-native':new Proxy({StyleSheet:{create:value=>value},AppState:{addEventListener:()=>({remove(){}})},Platform:{OS:'ios'}},{get:(o,k)=>o[k]??String(k)}),
 'lucide-react-native':new Proxy({},{get:(_,k)=>String(k)}),
};
libs['./ToolInterface']=loadToolInterface(libs);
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
 ['CustomerInvoicesScreen.tsx','trade_invoices','app_job_id',{source:'app',status:['sent','paid'],'neq:tradesperson_id':'customer-a'}],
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

// Simulate the owner SELECT policy allowing a dual-role user to read outgoing
// invoices as well as the customer policy allowing received invoices. The
// client must not mix these two roles, and notifications outside the list cap
// must still open the exact record.
const InvoiceScreen=load('CustomerInvoicesScreen.tsx');
const invoice={source:'app',status:'sent',tradesperson_id:'sender',app_job_id:'job-42',urgent_request_id:null,invoice_no:9,invoice_date:'2026-12-26',due_date:'2027-01-01',total:100,items:[],business_name:'Received invoice',vat_rate:0,subtotal:100,vat_amount:0};
mockRows.trade_invoices=[
 {...invoice,id:'outgoing',tradesperson_id:authOwner,business_name:'My outgoing invoice'},
 ...Array.from({length:100},(_,i)=>({...invoice,id:'recent-'+i,invoice_no:i+10,business_name:'Recent '+i})),
 {...invoice,id:'old-notification',invoice_no:1,business_name:'Old received invoice'}
];
let tree;
await act(async()=>{tree=create(React.createElement(InvoiceScreen,{goBack(){},openActivity(){},initialRecordId:'old-notification'}));});
const rendered=()=>tree.root.findAllByType('Text').map(n=>n.children.filter(x=>typeof x==='string'||typeof x==='number').join('')).join(' ');
assert.match(rendered(),/Old received invoice/);assert.match(rendered(),/Invoice details/);
assert.ok(mockRequests.some(x=>x.table==='trade_invoices'&&x.filters.id==='old-notification'&&x.filters['neq:tradesperson_id']===authOwner));
assert.doesNotMatch(rendered(),/My outgoing invoice/);
mockRows.trade_invoices.at(-1).status='paid';
await act(async()=>watchers.get(authOwner)(()=>true));
assert.match(rendered(),/Tradesperson marked this invoice paid/);
// A delayed old snapshot cannot undo a newly refreshed payment status.
mockRows.trade_invoices.at(-1).status='sent';
const old={started:deferred(),release:deferred()};held=old;
let olderRead;
await act(async()=>{olderRead=watchers.get(authOwner)(()=>true);await old.started.promise;});
mockRows.trade_invoices.at(-1).status='paid';
await act(async()=>watchers.get(authOwner)(()=>true));
await act(async()=>{old.release.resolve();await olderRead;});
assert.match(rendered(),/Tradesperson marked this invoice paid/);
await act(async()=>tree.unmount());
// A normal invoice list must exclude outgoing records even when no job
// target is specified. Use a small list so all rows would otherwise appear.
mockRows.trade_invoices=[mockRows.trade_invoices[0],mockRows.trade_invoices.at(-1)];
await act(async()=>{tree=create(React.createElement(InvoiceScreen,{goBack(){},openActivity(){}}));});
assert.match(rendered(),/Old received invoice/);assert.doesNotMatch(rendered(),/My outgoing invoice/);
await act(async()=>tree.unmount());
const QuoteScreen=load('CustomerQuotesScreen.tsx');
const quote={id:'proposal-old',quote_id:'quote-notification',customer_id:authOwner,tradesperson_id:'sender',job_id:'job-42',urgent_request_id:null,decision:'pending',feedback:null,document:{quote_no:1,title:'Older delivered quotation',business_name:'Sender',quote_date:'2026-12-01',valid_until:'2027-01-01',customer_name:'Customer',items:[],subtotal:100,vat_rate:0,vat_amount:0,total:100}};
mockRows.trade_customer_proposals=[...Array.from({length:100},(_,i)=>({...quote,id:'p-'+i,quote_id:'q-'+i,document:{...quote.document,title:'Recent '+i}})),quote];
await act(async()=>{tree=create(React.createElement(QuoteScreen,{goBack(){},openActivity(){},initialRecordId:'quote-notification'}));});
assert.match(rendered(),/Older delivered quotation/);assert.match(rendered(),/Review quotation/);
assert.ok(mockRequests.some(x=>x.table==='trade_customer_proposals'&&x.filters.quote_id==='quote-notification'&&x.filters.customer_id===authOwner));
quote.decision='accepted';
await act(async()=>watchers.get(authOwner)(()=>true));
assert.match(rendered(),/Accepted/);
await act(async()=>tree.unmount());
console.log('PASS customer invoice role segregation, out-of-window exact records, live payment and quote refresh, and stale snapshot rejection.');
