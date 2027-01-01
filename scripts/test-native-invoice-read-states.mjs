import loadToolInterface from './load-tool-interface.cjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import * as money from '../lib/documentMoney.mjs';
import * as payments from '../lib/invoicePayment.mjs';
import * as ledger from '../lib/invoiceLedger.mjs';
const slots=new Map();globalThis.localStorage={getItem:k=>slots.get(k)??null,setItem:(k,v)=>slots.set(k,v),removeItem:k=>slots.delete(k)};
const requireLocal=createRequire(import.meta.url);
const React=requireLocal('react');
const {act,create}=requireLocal('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const invoice={
 id:'invoice-fixture',invoice_no:17,tradesperson_id:'fixture-owner',customer_name:'Fixture customer',
 status:'sent',total:120,invoice_date:'2026-12-04',due_date:'2026-12-18',
};
let authId='fixture-owner',savedError=true,ledgerError=false,exactError=false,saved=[],exactReads=0,alerts=[];
const query=(table)=>{
 const filters={};
 const q={
  select(){return q},eq(field,value){filters[field]=value;return q},order(){return q},limit(){return q},maybeSingle(){return q},
  then(resolve,reject){
   try{
    if(table==='trade_invoices'){
     assert.equal(filters.tradesperson_id,'fixture-owner');
     return Promise.resolve({data:savedError?null:filters.id?saved.find(i=>i.id===filters.id):saved,error:savedError?{code:'fixture'}:null}).then(resolve,reject);
    }
    if(table==='trade_invoice_payments'){
     assert.equal(filters.tradesperson_id,'fixture-owner');
     if(filters.invoice_id){assert.equal(filters.invoice_id,invoice.id);exactReads++;
      return Promise.resolve({data:exactError?null:[{id:'p1',amount:35}],error:exactError?{code:'fixture'}:null}).then(resolve,reject);
     }
     return Promise.resolve({data:ledgerError?null:[],error:ledgerError?{code:'fixture'}:null}).then(resolve,reject);
    }
    return Promise.resolve({data:[],error:null}).then(resolve,reject);
   }catch(e){return Promise.reject(e).then(resolve,reject);}
  }
 };
 return q;
};
const propsToHost=key=>(props)=>React.createElement(key,props,props.children);
const mocks={
 react:React,'react/jsx-runtime':requireLocal('react/jsx-runtime'),
 'react-native':{ActivityIndicator:'ActivityIndicator',Alert:{alert:(...args)=>alerts.push(args)},
  Platform:{OS:'android'},ScrollView:'ScrollView',StyleSheet:{create:x=>x},Switch:'Switch',Text:'Text',TextInput:'TextInput',View:'View'},
 'lucide-react-native':new Proxy({}, {get:(_,key)=>typeof key==='string'?()=>null:undefined}),
 './Motion':{MotionPressable:propsToHost('Button')},'./SwipeNavigation':{useSwipeActions(){}},
 './lib/supabase':{supabase:{auth:{async getUser(){return {data:{user:authId?{id:authId}:null}}}},from:query,rpc:query}},
 './lib/workspaceSync':{watchWorkspace:()=>()=>{}},'./lib/documentMoney.mjs':money,'./lib/invoicePayment.mjs':payments,'./lib/invoiceLedger.mjs':ledger,
 './lib/requestDeadline.mjs':{withRequestDeadline:fn=>fn()},'./lib/tradarrInvoicePdf':{invoiceHtml:()=>'<html></html>'},
 './lib/documentUnits':{formatTradeQuantity:String,hasInvalidTradeQuantity:()=>false,unitOptionLabel:String},
 './PremiumFormFlow':{useInlineDocumentFooter:()=>false,DocumentPreviewRegion:'View'},
 './SavedWorkLibrary':{},'./InvoiceComposerOverview':{__esModule:true,default:'InvoiceComposerOverview'},
 './InvoicePaymentModal':{__esModule:true,default:'PaymentModal'},'expo-print':{},'expo-sharing':{},'react-native-webview':{WebView:'WebView'},
 './theme':{theme:{colors:{},font:{},shadow:{}}},
};
mocks['./ToolInterface']=loadToolInterface(mocks);
const compiled=ts.transpileModule(readFileSync(new URL('../TradeInvoicesScreen.tsx',import.meta.url),'utf8'),{compilerOptions:{
 module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,
}}).outputText;
const c={exports:{}};
new Function('require','module','exports',compiled)(id=>{
 if(id in mocks)return mocks[id];
 throw Error('Unexpected dependency '+id);
},c,c.exports);
const Screen=c.exports.default;
let root;
const mount=async()=>{await act(async()=>{root=create(React.createElement(Screen,{goBack(){}}));});};
const unmount=async()=>{await act(async()=>root.unmount());};
const flat=value=>Array.isArray(value)?value.map(flat).join(''):String(value??'');
const text=()=>root.root.findAllByType('Text').map(t=>flat(t.props.children)).join('\n');
const button=label=>root.root.findAllByType('Button').find(t=>t.props.accessibilityLabel===label||t.findAllByType('Text').some(x=>flat(x.props.children)===label));
const press=async label=>{const found=button(label);assert.ok(found,label);await act(async()=>{await found.props.onPress();});};
await mount();
assert.match(text(),/Invoice records unavailable/);
assert.doesNotMatch(text(),/No invoices yet|Payment overview/);
assert.equal(button('Create an invoice').props.disabled,true);
savedError=false;
await press('Retry loading invoices');
assert.match(text(),/No invoices yet/);
assert.match(text(),/Payment overview/);
assert.equal(button('Create an invoice').props.disabled,false);
await unmount();
authId=null;
await mount();
assert.match(text(),/Sign in to view your invoices/);
assert.doesNotMatch(text(),/No invoices yet/);
await unmount();
authId='fixture-owner';
saved=[invoice];
ledgerError=true;
await mount();
assert.match(text(),/Fixture customer/);
assert.match(text(),/Unavailable/);
assert.doesNotMatch(text(),/£120\.00\n.*Sent · unpaid/);
exactError=true;
await press('Record payment');
assert.equal(root.root.findAllByType('PaymentModal').length,0);
assert.match(alerts[0][0],/Could not verify invoice balance/);
exactError=false;
await press('Record payment');
assert.equal(exactReads,2);
assert.equal(root.root.findByType('PaymentModal').props.remaining,85);
await unmount();
console.log('PASS native invoice read failure and retry, signed-out copy, honest balance summary and exact-ledger payment preflight');
