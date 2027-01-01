/* Optional actual component with fake React Native hosts, auth, and database.
 * TRADARR_TEST_RENDERER=/tmp/tradarr-workflow-renderer node scripts/test-native-profit-screen.cjs
 */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createRequire}=require('node:module');
const ts=require('typescript');
const deps=createRequire(path.join(process.env.TRADARR_TEST_RENDERER||path.resolve(__dirname,'..'),'package.json'));
const React=deps('react'),{create}=deps('react-test-renderer');
const {act}=React;
global.IS_REACT_ACT_ENVIRONMENT=true;
const today=require('../lib/nextWorkflows.mjs').ukDate();
const owner='fixture-trader';
const initialExpense={id:'materials',tradesperson_id:owner,invoice_id:null,quote_id:'q1',project_label:'Fixture quote',amount:'0.10',category:'materials',description:'Copper',spent_on:today};
const rows={
 trade_job_costs:[initialExpense,{...initialExpense,id:'other',tradesperson_id:'different',amount:'9000',description:'Hidden expense'}],
 trade_invoices:[
  {id:'i1',tradesperson_id:owner,invoice_no:15,customer_name:'Fixture',subtotal:'100.29',discount_amount:'10.29',vat_amount:'18',total:'108',status:'sent',quote_id:'q1'},
  {id:'i2',tradesperson_id:owner,invoice_no:16,customer_name:'Void fixture',subtotal:'9000',status:'void',quote_id:null},
 ],
 trade_invoice_payments:[{id:'p1',invoice_id:'i1',tradesperson_id:owner,amount:'25.50'},{id:'p2',invoice_id:'i1',tradesperson_id:'different',amount:'5000'}],
 trade_quotes:[{id:'q1',tradesperson_id:owner,invoice_id:'i1',subtotal:'80.27',status:'converted'}],
};
let user=owner,authEvent,failQuote=false,failPayment=false,hideRead=false,loseDelete=false;
const writes=[],reads=[],alerts=[];
function makeQuery(table){
 let verb='read',payload;
 const where=[];
 const matching=()=>rows[table].filter(row=>where.every(([key,value])=>row[key]===value));
 const api={select(){return api},order(){return api},eq(key,value){where.push([key,value]);return api},limit(n){return Promise.resolve({data:matching().slice(0,n),error:(table==='trade_quotes'&&failQuote||table==='trade_invoice_payments'&&failPayment)?new Error('fixture offline'):null})},
  insert(record){verb='insert';payload=record;return api},
  delete(){verb='delete';return api},
  async single(){assert.equal(verb,'insert');writes.push(payload);if(!rows[table].some(row=>row.id===payload.id))rows[table].push(payload);throw Error('committed but acknowledgement lost');},
  async maybeSingle(){
   reads.push([verb,[...where]]);
   if(verb==='delete'){
    const found=matching()[0];if(found)rows[table].splice(rows[table].indexOf(found),1);
    if(loseDelete)throw Error('ack lost after delete');
    return {data:found??null,error:null};
   }
   if(hideRead)return {data:null,error:Error('read disconnected')};
   return {data:matching()[0]??null,error:null};
  },
 };
 return api;
}
const mocks={
 react:React,'./Motion':{MotionPressable:'Action'},'./theme':{theme:{colors:{},shadow:{}}},
 'react-native':{ActivityIndicator:'Progress',RefreshControl:'Refresh',Alert:{alert:(...args)=>alerts.push(args)},ScrollView:'Scroll',StyleSheet:{create:v=>v},Text:'Text',TextInput:'TextInput',View:'View'},
 'lucide-react-native':new Proxy({}, {get:()=> 'Icon'}),
 './lib/supabase':{supabase:{from:makeQuery,auth:{getUser:async()=>({data:{user:user?{id:user}:null},error:null}),onAuthStateChange:fn=>{authEvent=fn;return {data:{subscription:{unsubscribe(){}}}}}}}},
};
mocks['./ToolInterface']=require('./load-tool-interface.cjs')(mocks);
const filename=path.resolve(__dirname,'../TradeProfitScreen.tsx');
const compiled=ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const mod={exports:{}};
new Function('require','module','exports',compiled)(name=>mocks[name]??require(path.resolve(path.dirname(filename),name)),mod,mod.exports);
const Screen=mod.exports.default;
let screen;
const includes=(root,value)=>root.findAllByType('Text').some(node=>node.children.includes(value));
const has=value=>includes(screen.root,value);
const action=value=>screen.root.findAllByType('Action').find(node=>node.props.accessibilityLabel===value||includes(node,value));
const press=async value=>{const node=action(value);assert(node,'missing action '+value);assert(!node.props.disabled);await act(async()=>{await node.props.onPress();});};
const input=async(label,value)=>{const node=screen.root.findAllByType('TextInput').find(n=>n.props.accessibilityLabel===label);assert(node);assert(node.props.editable);await act(async()=>{node.props.onChangeText(value);});};
(async()=>{
 await act(async()=>{screen=create(React.createElement(Screen,{goBack(){}}));});
 assert(has('£89.90'));assert(has('£90.00'));assert(!has('Hidden expense'));assert(!has('£9,000.00'));assert(has('£25.50'));assert(!has('£5,000.00'));
 failPayment=true;await act(async()=>{await screen.root.findByType('Scroll').props.refreshControl.props.onRefresh();});assert(has('Payment records are incomplete or need review. Refresh before relying on receipts.'));assert(has('£89.90'));assert(!has('£25.50'));
 failPayment=false;await act(async()=>{await screen.root.findByType('Scroll').props.refreshControl.props.onRefresh();});assert(has('£25.50'));
 await input('Remaining labour hours (optional)','1.25');await input('Hourly labour cost (£, optional)','19.95');assert(has('£24.94'));assert.equal(writes.length,0);await input('Remaining labour hours (optional)','');await input('Hourly labour cost (£, optional)','');
 await press('Add cost');
 await input('What was the expense?','Travel');
 await press('Save expense');assert.equal(writes.length,0);
 await input('Cost (£)','0.20');
 await input('Date (YYYY-MM-DD)','2026-02-30');await press('Save expense');assert.equal(writes.length,0);
 await input('Date (YYYY-MM-DD)',today);
 hideRead=true;await press('Save expense');assert.equal(writes.length,1);assert(has('Retry same expense'));
 hideRead=false;await press('Retry same expense');assert.equal(writes.length,2);assert.equal(writes[0].id,writes[1].id);assert(has('£89.70'));assert(has('£0.43'));
 assert(reads.some(([_verb,clauses])=>clauses.some(([key,value])=>key==='id'&&value===writes[0].id)&&clauses.some(([key,value])=>key==='tradesperson_id'&&value===owner)));
 loseDelete=true;await press('Remove expense: Travel');
 await act(async()=>{await alerts.at(-1)[2].find(x=>x.text==='Remove').onPress();});
 assert(has('£89.90'));
 user='different';await act(async()=>{authEvent('SIGNED_IN',{user:{id:user}});});
 assert(!has('Copper'));assert(has('Your account changed. Reload to open its job costs.'));
 failQuote=true;await press('Reload job costs');assert(has('Could not load costs, invoices and quotes together. Try again before relying on these figures.'));assert(!has('Hidden expense'));
 await act(async()=>{screen.unmount();});
 console.log('Actual Job profit screen: owner scope, quote conversion, strict inputs, retry same UUID after lost ACK, delete reconciliation and failed read UI passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
