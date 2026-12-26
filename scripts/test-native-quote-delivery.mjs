import assert from 'node:assert/strict';
import loadToolInterface from './load-tool-interface.cjs';
import fs from 'node:fs';
import ts from 'typescript';
import React from 'react';
import TestRenderer from 'react-test-renderer';
import * as money from '../lib/documentMoney.mjs';
import * as workflows from '../lib/businessSuiteWorkflows.mjs';
import * as confirmed from '../lib/confirmedWrite.mjs';
import * as deadline from '../lib/requestDeadline.mjs';
global.IS_REACT_ACT_ENVIRONMENT=true;
const {act,create}=TestRenderer;
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const trader=id(1),customer=id(2),quote=id(3),regular=id(4),urgent=id(5),invoice=id(6);
const draft={id:quote,tradesperson_id:trader,quote_no:1,status:'draft',invoice_id:null,
 customer_name:'Example customer',business_name:'Example trade',title:'Tap fitting',quote_date:'2026-12-04',valid_until:'2027-01-01',
 items:[{kind:'material',description:'Copper fittings',quantity:1.5,unit_price:19.95,unit:'item'}],total:29.93,vat_rate:0,subtotal:29.93};
const assignment={id:regular,customer_id:customer,accepted_tradesperson_id:trader,trade:'Plumber',issue:'Scheduled fitting',status:'accepted'};
const urgency={...assignment,id:urgent,issue:'Urgent repair',status:'matched'};
let authId=trader,delivery,invoiceRow,quoteRow,readFails=false,retired=false,stolen=false,mutations=[],alerts=[],opened=[],conversions=0,watcher,workspaceBlock,workspaceReads=0,statusWrites=[];
const supabase={
 auth:{async getUser(){return {data:{user:{id:authId}}};}},
 async rpc(name,input){
  if(name==='tradarr_quote_job_context'){
   assert.ok([regular,urgent].includes(input.p_job));assert.equal(input.p_source,input.p_job===regular?'job':'urgent');
   return {data:retired?null:{...(input.p_job===regular?assignment:urgency),job_kind:input.p_source,customer_name:'Example customer',customer_address:'Job address held in Tradarr — confirm separately'},error:null};
  }
  if(name==='tradarr_attach_job_quote'){
   assert.equal(input.p_quote,quote);assert.ok([regular,urgent].includes(input.p_job));
   const body={quote_id:quote,tradesperson_id:trader,customer_id:customer,job_id:input.p_source==='job'?input.p_job:null,urgent_request_id:input.p_source==='urgent'?input.p_job:null};
   mutations.push(body);delivery={id:id(7),...body,decision:'accepted',feedback:'Please proceed'};quoteRow={...draft,status:'accepted'};throw Error('lost delivery acknowledgement');
  }
  assert.equal(name,'tradarr_convert_quote_to_invoice');
  assert.deepEqual(input,{p_quote_id:quote});
  conversions++;invoiceRow={id:invoice,tradesperson_id:trader,quote_id:quote};quoteRow={...draft,status:'converted',invoice_id:invoice};throw Error('lost invoice acknowledgement');
 },
 from(table){
  let body;const filters={};
  const query={select(){return query;},eq(k,v){filters[k]=v;return query;},order(){return query;},limit(){return query;},in(k,v){filters[k]=v;return query;},
   update(data){assert.equal(table,'trade_quotes');body=data;return query;},
   insert(data){body=data;return query;},
   async maybeSingle(){
    if(table==='jobs'||table==='urgent_requests'){
     assert.equal(filters.customer_id,customer);assert.equal(filters.accepted_tradesperson_id,trader);assert.ok(Array.isArray(filters.status));
     return {data:retired?null:table==='jobs'?assignment:urgency,error:null};
    }
    if(table==='trade_quotes'){
     if(body){
      assert.deepEqual(filters,{id:quote,tradesperson_id:trader,status:'draft'});
      statusWrites.push(body);quoteRow={...draft,...body};return {data:quoteRow,error:null};
     }
     assert.deepEqual(filters,{id:quote,tradesperson_id:trader});return {data:quoteRow??draft,error:null};
    }
    if(table==='trade_invoices'){
     if(!filters.quote_id)return {data:null,error:null};
     assert.deepEqual(filters,{quote_id:quote,tradesperson_id:trader});
     return {data:invoiceRow??null,error:null};
    }
    if(table==='trade_customer_proposals'){
     if(!body){
      assert.deepEqual(filters,{quote_id:quote,tradesperson_id:trader});
      if(readFails)return {data:null,error:{message:'Connect again'}};
      if(stolen)return {data:{id:id(7),quote_id:quote,tradesperson_id:trader,customer_id:customer,job_id:id(90),urgent_request_id:null}};
      return {data:delivery??null,error:null};
     }
     mutations.push(body);
     assert.equal(body.tradesperson_id,trader);assert.equal(body.customer_id,customer);
     // Same server transaction produces a receipt; the website customer replies
     // before the phone gets its acknowledgement.
     delivery={id:id(7),...body,decision:'accepted',feedback:'Please proceed'};
     quoteRow={...draft,status:'accepted'};
     throw Error('lost delivery acknowledgement');
    }
    return {data:null,error:null};
   },
   then(ok,err){
    const data=table==='trade_quotes'?[quoteRow??draft]:table==='jobs'?[assignment]:table==='urgent_requests'?[urgency]:
      table==='trade_customer_proposals'&&delivery?[delivery]:[];
    if(table==='trade_quotes')workspaceReads++;
    return (workspaceBlock&&table==='trade_quotes'?workspaceBlock:Promise.resolve()).then(()=>({data,error:null})).then(ok,err);
   }
  };return query;
 },
};
const icons=new Proxy({},{get:(_,key)=>String(key)});
const rn=new Proxy({Alert:{alert(...args){alerts.push(args);}},Platform:{OS:'ios'},StyleSheet:{create:x=>x}},{get:(o,k)=>o[k]??String(k)});
const modules={react:React,'react-native':rn,'lucide-react-native':icons,
 './SwipeNavigation':{useSwipeActions(){}},'./lib/documentMoney.mjs':money,'./lib/businessSuiteWorkflows.mjs':workflows,
 './lib/confirmedWrite.mjs':confirmed,'./lib/requestDeadline.mjs':deadline,
 'expo-print':{},'expo-sharing':{},'react-native-webview':{WebView:'WebView'},'./Motion':{MotionPressable:'MotionPressable'},
 './lib/supabase':{supabase},'./lib/workspaceSync':{watchWorkspace(_uid,run){watcher=run;return ()=>{};}},'./theme':{theme:{colors:icons,font:icons}},
 './lib/documentUnits':{formatTradeQuantity:String},
 './PremiumFormFlow':{FormFlowSteps:'Steps',FormFlowFooter:'Foot',DocumentPreviewRegion:'Preview',useInlineDocumentFooter:()=>true},
 './SavedWorkLibrary':{SavedWorkLibrary:'Library',SaveWorkPreset:'SavePreset',DocumentPresetBar:'PresetBar'},'./DocumentComposerOverview':{default:'Composer',__esModule:true},
};
modules['./ToolInterface']=loadToolInterface(modules);
const src=fs.readFileSync(new URL('../TradeQuotesScreen.tsx',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}});
const out={};
new Function('exports','require',outputText)(out,name=>{assert.ok(name in modules,name);return modules[name];});
const Screen=out.default;
const props={goBack(){},onInvoiceCreated:v=>opened.push(v),onMaterialsCreated(){}};
const hasText=(n,t)=>n.findAllByType('Text').some(v=>v.props.children===t);
let tree;
const button=label=>tree.root.findAllByType('MotionPressable').find(n=>n.props.accessibilityLabel===label||hasText(n,label));
const click=async label=>await act(async()=>{const target=button(label);assert.ok(target,label);await target.props.onPress();});
const start=async()=>{
 authId=trader;delivery=invoiceRow=quoteRow=undefined;readFails=retired=stolen=false;mutations=[];opened=[];alerts=[];conversions=0;workspaceBlock=null;workspaceReads=0;
 await act(async()=>{tree=create(React.createElement(Screen,props));});
 await click('View');await click('Send inside Tradarr');
};
for(const [label,expected] of [['Scheduled fitting',{job_id:regular,urgent_request_id:null}],['Urgent repair',{job_id:null,urgent_request_id:urgent}]]){
 await start();
 const pick=button('Send to '+label);
 await act(async()=>{pick.props.onPress();pick.props.onPress();});
 assert.equal(alerts.filter(x=>x[0]==='Send quote to this customer?').length,1);
 const confirm=alerts.at(-1)[2].find(x=>x.text==='Send in Tradarr').onPress;
 await act(async()=>await Promise.all([confirm(),confirm()]));
 assert.deepEqual(mutations,[{quote_id:quote,tradesperson_id:trader,customer_id:customer,...expected}]);
 assert.equal(alerts.at(-1)[0],'Delivered');
 assert.ok(tree.root.findAllByType('Text').some(n=>n.props.children==='Customer message: Please proceed')||
  JSON.stringify(tree.toJSON()).includes('Please proceed'));
 assert.ok(button('Convert to invoice'),'Customer acceptance reflected immediately, not reset to sent');
 let release;
 workspaceBlock=new Promise(resolve=>{release=resolve;});
 const reportsBefore=workspaceReads;
 let refreshing;
 await act(async()=>{refreshing=watcher(()=>true);await Promise.resolve();});
 const convert=button('Convert to invoice');
 await act(async()=>{convert.props.onPress();convert.props.onPress();});
 workspaceBlock=null;
 await act(async()=>{release();await refreshing;});
 assert.equal(workspaceReads,reportsBefore+2,'A stale workspace read is replaced by a fresh read');
 assert.equal(conversions,1);
 assert.deepEqual(opened,[invoice],'Existing exact invoice opens after lost acknowledgement');
 assert.ok(button('View linked invoice'));
 await click('View linked invoice');
 assert.equal(conversions,1,'Opening the invoice never runs a conversion again');
 await act(async()=>tree.unmount());
}
for(const flag of ['retired','other quote','read failed','changed account','no longer draft']){
 await start();
 if(flag==='retired')retired=true;
 if(flag==='other quote')stolen=true;
 if(flag==='read failed')readFails=true;
 if(flag==='changed account')authId=id(10);
 if(flag==='no longer draft')quoteRow={...draft,status:'declined'};
 await click('Send to Scheduled fitting');
 await act(async()=>await alerts.at(-1)[2].find(x=>x.text==='Send in Tradarr').onPress());
 assert.equal(mutations.length,0,flag);
 assert.equal(alerts.at(-1)[0],'Could not confirm delivery');
 await act(async()=>tree.unmount());
}
console.log('PASS real native trader quotes: exact normal/urgent recipient, no duplicate confirmations, lost acknowledgements, website approval not downgraded, linked invoice navigation, and no writes on failed preflight.');

assert(src.includes('setCustomerName(data.customer_name)'));assert(src.includes('tradarr_attach_job_quote'));assert(!src.includes('What\'s NOT included?'));assert(fs.readFileSync(new URL('../QuickJobQuote.tsx',import.meta.url),'utf8').includes('tradarr_quick_job_quote'));

for(const flag of ['website delivered pending','read failed','status changed','external']){
 authId=trader;delivery=invoiceRow=quoteRow=undefined;readFails=retired=stolen=false;mutations=[];opened=[];alerts=[];conversions=0;workspaceBlock=null;workspaceReads=0;statusWrites=[];
 await act(async()=>{tree=create(React.createElement(Screen,props));});
 await click('View');
 assert.ok(button('Mark accepted'),flag);
 if(flag==='website delivered pending')delivery={id:id(7),quote_id:quote,tradesperson_id:trader,customer_id:customer,job_id:regular,urgent_request_id:null,decision:'pending',feedback:null};
 if(flag==='read failed')readFails=true;
 if(flag==='status changed')quoteRow={...draft,status:'declined'};
 const control=button('Mark accepted');
 await act(async()=>{await Promise.all([control.props.onPress(),control.props.onPress()]);});
 assert.equal(statusWrites.length,flag==='external'?1:0,flag+' must not override customer approval or stale state');
 if(flag==='website delivered pending'){assert.equal(alerts.at(-1)[0],'Customer response required');assert.ok(!button('Mark accepted'));assert.ok(!button('Convert to invoice'));}
 if(flag==='external')assert.equal(quoteRow.status,'accepted');
 await act(async()=>tree.unmount());
}
console.log('PASS native manual quote status exact delivery preflight, stale CAS, duplicate tap guard and external quote acceptance.');
