/* Optional synthetic component rehearsal (no Supabase or native device):
 * npm install --prefix /tmp/tradarr-workflow-renderer react@19.3.0 react-test-renderer@19.3.0
 * TRADARR_TEST_RENDERER=/tmp/tradarr-workflow-renderer node scripts/test-native-tool-entrypoints.cjs
 */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createRequire}=require('node:module');
const ts=require('typescript');
const rendererDeps=createRequire(path.join(process.env.TRADARR_TEST_RENDERER||path.resolve(__dirname,'..'),'package.json'));
const React=rendererDeps('react');
const {create}=rendererDeps('react-test-renderer');
const {act}=React;
global.IS_REACT_ACT_ENVIRONMENT=true;
const base=path.resolve(__dirname,'..');
const {ukDate}=require('../lib/nextWorkflows.mjs');
const today=ukDate();
const lines=[
 {kind:'labour',description:'Replace valve',quantity:2,unit:'job',unit_price:80},
 {kind:'material',description:'Copper valve',quantity:1,unit:'each',unit_price:6},
];
const common={tradesperson_id:'owner-one'};
const fixtures={
 trade_appointments:[
  {id:'visit1',...common,starts_at:today+'T09:00:00Z',ends_at:today+'T10:00:00Z',status:'scheduled',title:'Today’s visit'},
  {id:'visit2',...common,starts_at:today+'T11:00:00Z',ends_at:today+'T12:00:00Z',status:'scheduled',title:'Second visit'},
  {id:'past',...common,starts_at:'2024-01-01T10:00:00Z',ends_at:'2024-01-01T11:00:00Z',status:'scheduled',title:'Old appointment'},
 ],
 trade_invoices:[
  {id:'inv-current',...common,status:'sent',invoice_no:'T100',invoice_date:today,due_date:today,total:166,subtotal:166,vat_amount:0,items:lines,description:'Replace valve and fittings'},
  {id:'inv-old',...common,status:'paid',invoice_no:'T090',invoice_date:'2025-04-01',due_date:'2025-04-10',total:166,subtotal:166,vat_amount:0,items:lines,description:'Historical job'},
 ],
 trade_invoice_payments:[{id:'paid',...common,invoice_id:'inv-old',paid_on:'2025-04-12',amount:25,method:'bank',reference:'=bad'}],
 trade_quotes:[
  {id:'quote1',...common,status:'sent',title:'Matched quote',items:lines,created_at:today+'T12:00:00Z',valid_until:today},
 ],
 trade_material_kits:[
  {id:'k1',...common,name:'Valve job list',items:[{id:'part',name:'Copper valve',qty:2,unit:'each',quantity_confirmed:true},{id:'later',name:'Quantity unknown',qty:5,unit:'each',quantity_confirmed:false}]},
  {id:'k2',...common,name:'Tap job list',items:[{id:'part',name:'Tap',qty:1,unit:'each',quantity_confirmed:true}]},
 ],
 trade_job_costs:[{id:'cost',...common,spent_on:'2025-04-12',amount:12.25,description:'Copper fittings'}],
 urgent_requests:[{id:'urgent-id',accepted_tradesperson_id:'owner-one',issue:'Broken shower valve',status:'accepted',location_label:'Leicester'}],
};
const quoteDoc={business_name:'A quote business',total:36,subtotal:30,vat_rate:20,vat_amount:6,scope_included:'Valve',scope_excluded:'Decorating',deposit_percent:25,valid_until:'2099-01-01',items:[{kind:'material',description:'Valve',quantity:2,unit:'each',unit_price:15}]};
fixtures.trade_customer_proposals=[{id:'received1',quote_id:'quote1',customer_id:'owner-one',job_id:'job-a',urgent_request_id:null,decision:'pending',document:quoteDoc},{id:'received2',quote_id:'quote2',customer_id:'owner-one',job_id:'job-a',urgent_request_id:null,decision:'pending',document:{...quoteDoc,business_name:'B quote business',subtotal:40,vat_amount:8,total:48,items:[{...quoteDoc.items[0],unit_price:20}]}}];
let uid='owner-one';
const queryLog=[];
const makeQuery=table=>{
 const comparisons=[];
 const op=(kind,column,value)=>{comparisons.push({kind,column,value});return api;};
 const filtered=()=> (fixtures[table]||[]).filter(row=>comparisons.every(({kind,column,value})=>{if(kind==='eq'||kind==='is')return row[column]===value;if(kind==='gte')return row[column]>=value;if(kind==='lt')return row[column]<value;if(kind==='gt')return row[column]>value;if(kind==='lte')return row[column]<=value;return value.includes(row[column]);}));
 const api={
  select(){return api;},is(k,v){return op('is',k,v)},maybeSingle(){return Promise.resolve({data:filtered()[0]??null,error:null})},eq(k,v){return op('eq',k,v)},gte(k,v){return op('gte',k,v)},lt(k,v){return op('lt',k,v)},gt(k,v){return op('gt',k,v)},lte(k,v){return op('lte',k,v)},in(k,v){return op('in',k,v)},order(){return api},
  limit(n){queryLog.push({table,comparisons,limit:n});const data=filtered();return Promise.resolve({data:data.slice(0,n),count:data.length,error:null});},
 };
 return api;
};
const database={auth:{getUser:async()=>({data:{user:{id:uid}},error:null})},from:makeQuery};
const alerts=[],transfers=[],routes=[],shared=[];
const cacheFiles=new Map();
const m=new Map();
global.localStorage={getItem:key=>m.get(key)??null,setItem:(key,value)=>m.set(key,value),removeItem:key=>m.delete(key)};
class File {
 constructor(_cache,name){this.uri='fixture-safe:'+name;}
 create(){cacheFiles.set(this.uri,'');}
 write(value){cacheFiles.set(this.uri,value);}
 delete(){cacheFiles.delete(this.uri);}
}
const mocks={
 react:React,
 'react-native':{ActivityIndicator:'Progress',Platform:{OS:process.env.TRADARR_TEST_PLATFORM||'ios'},Alert:{alert:(...args)=>alerts.push(args)},ScrollView:'Scroll',Share:{share:async value=>shared.push(value)},StyleSheet:{create:v=>v},Text:'Text',TextInput:'TextInput',View:'View'},
 'lucide-react-native':{ArrowLeft:'Icon',ArrowRight:'Icon',RefreshCw:'Icon'},
 './Motion':{MotionPressable:'Action'},
 './lib/supabase':{supabase:database},
 './lib/useWorkspaceRefresh':{useWorkspaceRefresh:()=>{}},
 './SwipeNavigation':{useSwipeActions:()=>{}},
 'expo-file-system':{File,Paths:{cache:'fixture-cache'}},
 'expo-sharing':{isAvailableAsync:async()=>true,shareAsync:async(uri,options)=>{shared.push({uri,options,contents:cacheFiles.get(uri)});}},
};
function evaluate(file){
 const module={exports:{}};
 const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const importer=specifier=>{
  if(Object.hasOwn(mocks,specifier))return mocks[specifier];
  const resolved=path.resolve(path.dirname(file),specifier);
  if(specifier.endsWith('.mjs'))return require(resolved);
  if(fs.existsSync(resolved+'.ts'))return evaluate(resolved+'.ts');
  throw Error('Unstubbed dependency '+specifier);
 };
 new Function('require','module','exports',source)(importer,module,module.exports);
 return module.exports;
}
const Screen=evaluate(path.join(base,'NextWorkflowScreen.tsx')).default;
const props=(feature,role='tradesperson')=>({feature,role,goBack:()=>routes.push('back'),openTool:x=>routes.push(x),openVoiceDraft:x=>transfers.push(x)});
let screen;
const match=(node,text)=>node.findAllByType('Text').some(e=>e.children.includes(text)||e.children.join('')===text);
const has=text=>match(screen.root,text);
const action=(name,byText=false)=>{
 const found=screen.root.findAllByType('Action').find(node=>byText?match(node,name):node.props.accessibilityLabel===name);
 assert(found,'action missing: '+name);return found;
};
const tap=async(name,byText=false)=>{
 const a=action(name,byText);assert(!a.props.disabled,'disabled action: '+name);
 await act(async()=>{await a.props.onPress()});
};
const type=async(label,value)=>{
 const input=screen.root.findAllByType('TextInput').find(x=>x.props.accessibilityLabel===label);
 assert(input,'input missing: '+label);
 await act(async()=>{input.props.onChangeText(value)});
};
const mount=async (feature,role='tradesperson')=>{
 if(screen)await act(async()=>screen.unmount());
 await act(async()=>{screen=create(React.createElement(Screen,props(feature,role)))});
};
(async()=>{
 await mount('voice');
 await type('Work note','Fitted a radiator, 180 pounds labour plus VAT');
 await tap('Prepare invoice draft');
 assert.equal(action('Continue to invoice editor').props.disabled,true);
 await tap('I’ve checked the warnings');
 await tap('Continue to invoice editor');
 assert.equal(transfers.at(-1).lines[0].unit_price,180);
 await type('Work note','Fitted a radiator, minus 180 pounds labour');
 await tap('Prepare invoice draft');
 assert.equal(action('Continue to invoice editor').props.disabled,true);
 console.log('PASS Voice: keyboard transcription, VAT review gate, editor transfer and blocked unsafe negative amount');
 await type('Work note','Fitted radiator, labour 2 hours at £45, materials £95');
 await tap('Prepare invoice draft');assert(has('2 hour × £45.00 = £90.00'));await tap('Remove extracted line 2');await tap('I’ve checked the warnings');await tap('Continue to invoice editor');assert.equal(transfers.at(-1).lines[0].quantity,2);assert.equal(transfers.at(-1).lines.length,1);


 await mount('supply');
 await type('Supplier name','Test merchant');
 await type('Copper valve · £ per each × 2','4.75');
 await tap('Add supplier prices');
 assert(has('Test merchant · £9.50'));
 assert(has('Confirm quantity in Materials Planner first.'));
 assert.equal(m.size,0);
 await tap('Save prices on this device');
 assert.equal(m.size,1);
 await tap('Share comparison');
 assert.match(shared.at(-1).message,/Valve job list\nTest merchant: £9\.50/);
 await mount('supply');
 assert(has('Test merchant · £9.50'),'explicitly saved prices survive revisit');
 await tap('Tap job list',true);
 assert(!has('Test merchant · £9.50'));
 await type('Supplier name','A');await type('Tap · £ per each × 1','5');await tap('Add supplier prices');
 await type('Supplier name','B');await type('Tap · £ per each × 1','4');await tap('Add supplier prices');
 await tap('Compare including order costs');await type('A · fixed order cost (£)','0');await type('B · fixed order cost (£)','3');
 assert(has('£5.00 including order costs'));await tap('Share comparison');assert.match(shared.at(-1).message,/Order-cost scenario: £5\.00/);
 uid='other-owner';
 await tap('Refresh records');
 assert(!has('Valve job list'));
 uid='owner-one';
 console.log('PASS Supplier comparison: actual basket subtotal, unresolved quantity, explicit save, sharing, kit/account isolation');

 await mount('quoteIntelligence','customer');await tap('A quote business',true);
 assert(has('Lowest recorded comparable total: A quote business · spread £12.00'));
 assert(has('Item prices and VAT reconcile.'));
 fixtures.trade_customer_proposals[1].document.total=47.99;
 await tap('Refresh records');assert(!has('Lowest recorded comparable total: A quote business · spread £12.00'));
 assert(has('Recorded totals do not reconcile with the item prices and VAT. Ask for a corrected or explained quote.')||screen.root.findAllByType('Text').some(x=>x.children.join('').includes('Recorded totals do not reconcile')));
 console.log('PASS Quote Intelligence: exact same-job customer query, reconciled prices and changed-total review');
 await mount('followUps');
 await tap('Mark Invoice T100 reviewed');
 assert(!has('Invoice due · Invoice T100'));
 await tap('Reviewed (1)');
 assert(has('Invoice due · Invoice T100'));
 await tap('Return Invoice T100 to review');
 assert(!has('Invoice due · Invoice T100'));
 await tap('To review (4)');
 assert(has('Invoice due · Invoice T100'));
 assert(!queryLog.some(x=>x.table==='tradarr_notifications'));
 console.log('PASS Follow-up review: mark, inspect, reopen; no contact or notification request');

 await mount('memory');
 await tap('Replace valve',true);
 assert.equal(alerts.at(-1)[0],'Start an editable invoice?');
 await act(async()=>alerts.at(-1)[2][1].onPress());
 assert.equal(transfers.at(-1).description,'Replace valve');
 console.log('PASS Business Memory: deliberate preview and transfer to invoice editor');

 await mount('search');
 await type('Search jobs, invoices, customers or documents','Leicester shower');
 assert(has('Urgent job · Broken shower valve'));
 await tap('Search invoice');
 assert(!has('Urgent job · Broken shower valve'));
 await tap('Search urgent job');
 await tap('Urgent job · Broken shower valve',true);
 assert.equal(routes.at(-1),'jobs');
 console.log('PASS Search: multi-term match, case/category filtering and correct navigation');

 await mount('smartDay');
 assert(has('Today’s visit'));assert(!has('Old appointment'));assert(has('60 minute gap · 60 minutes after your allowance'));await tap('30 min');assert(has('60 minute gap · 30 minutes after your allowance'));
 assert(queryLog.some(x=>x.table==='trade_appointments'&&x.comparisons.some(y=>y.column==='ends_at'&&y.kind==='gt')));
 await tap('Export today’s calendar');
 assert.match(shared.at(-1).uri,/\.ics$/);
 assert.match(shared.at(-1).contents,/BEGIN:VCALENDAR/);
 assert(!shared.at(-1).contents.includes('Old appointment'));
 const countBefore=shared.length;
 fixtures.trade_appointments[1].title='Changed second visit';
 await tap('Export today’s calendar');assert.equal(shared.length,countBefore);assert.equal(alerts.at(-1)[0],'Diary changed');assert(has('Changed second visit'));
 await tap('Export today’s calendar');assert.equal(shared.length,countBefore+1);assert.match(shared.at(-1).contents,/Changed second visit/);
 fixtures.trade_appointments[1].title='Second visit';
 console.log('PASS Smart Day: exact UK overlap query, explicit allowance, stale export blocked and reviewed ICS share');
 fixtures.trade_appointments.push({id:'overlap',...common,status:'scheduled',title:'Overlap fixture',starts_at:today+'T09:30:00Z',ends_at:today+'T10:30:00Z'});
 fixtures.trade_invoice_payments.push({id:'malformed',...common,invoice_id:'inv-current',amount:'not money'});
 await tap('Refresh records');assert(has('Review possible double-bookings'));assert(has('Overlap fixture · 30 minutes overlapping'));assert(has('1 invoice records need reconciliation before their balances can be used.'));
 fixtures.trade_appointments.pop();fixtures.trade_invoice_payments.pop();


 await mount('accounting');
 await tap('Current UK tax year');assert.equal(action('Share invoices and expenses CSV').props.disabled,true);
 await type('From (YYYY-MM-DD)','2025-04-01');
 await type('To (YYYY-MM-DD)','2025-04-30');
 assert.equal(action('Share invoices and expenses CSV').props.disabled,true);
 await tap('Load date range');
 assert(has('£25.00 · 1 ledger entries'));
 await tap('Share recorded payment ledger CSV');
 assert.match(shared.at(-1).uri,/\.csv$/); assert.match(shared.at(-1).contents,/'=bad/);
 await tap('Share invoices and expenses CSV');
 assert.match(shared.at(-1).contents,/Historical job/); assert.doesNotMatch(shared.at(-1).contents,/Replace valve and fittings/);
 assert.equal(cacheFiles.size,0);
 const beforeExport=shared.length;
 fixtures.trade_invoice_payments.push({id:'new-payment',...common,invoice_id:'inv-old',paid_on:'2025-04-15',amount:10,method:'bank',reference:'late update'});
 await tap('Share recorded payment ledger CSV');assert.equal(shared.length,beforeExport);assert.equal(alerts.at(-1)[0],'Accounting records changed');assert(has('£35.00 · 2 ledger entries'));
 await tap('Share recorded payment ledger CSV');assert.equal(shared.length,beforeExport+1);assert.match(shared.at(-1).contents,/late update/);
 uid='other-owner';await tap('Share recorded payment ledger CSV');assert.equal(shared.length,beforeExport+1);uid='owner-one';
 fixtures.trade_invoice_payments.pop();
 console.log('PASS Accounting: applied date filter, separate receipts vs invoices, CSV sanitisation, no stale-period export');
 const customer={customer_id:'owner-one'};
 fixtures.customer_properties=[{id:'home-a',...customer,label:'Main home'},{id:'home-b',...customer,label:'Flat'}];
 fixtures.customer_home_records=[{id:'record-a',...customer,property_id:'home-a',title:'Annual service',category:'service',next_due:today},{id:'record-b',...customer,property_id:'home-b',title:'Boiler warranty',category:'warranty',next_due:today},{id:'record-c',...customer,property_id:'home-b',title:'Undated',category:'repair'}];
 await mount('homeHealth','customer');
 assert(has('Annual service'));assert(!has('Boiler warranty'));assert(has('0 overdue · 1 due within 90 days · 0 dates to review'));
 const homeShareCount=shared.length;fixtures.customer_home_records[0].next_due=new Date(Date.parse(today+'T00:00:00Z')+86400000).toISOString().slice(0,10);
 await tap('Export next 90 days (1)');assert.equal(shared.length,homeShareCount);assert.equal(alerts.at(-1)[0],'Home dates changed');
 await tap('Export next 90 days (1)');assert.equal(shared.length,homeShareCount+1);assert.match(shared.at(-1).contents,/DTSTART;VALUE=DATE:/);assert.match(shared.at(-1).contents,/Annual service/);assert.doesNotMatch(shared.at(-1).contents,/Boiler warranty/);
 await tap('Show records for Flat');assert(!has('Annual service'));assert(has('0 overdue · 0 due within 90 days · 0 dates to review'));assert.equal(action('Export next 90 days (0)').props.disabled,true);
 await mount('warranties','customer');assert(has('Boiler warranty'));assert(!has('Annual service'));
 fixtures.jobs=[{id:'j1',...customer,issue:'Current repair',status:'en_route',eta_updated_at:new Date().toISOString(),estimated_arrival_minutes:15},{id:'old',...customer,issue:'Done repair',status:'completed'}];
 fixtures.urgent_requests.push({id:'j1',...customer,issue:'Urgent repair',status:'completed'});
 await mount('timeline','customer');assert(has('Current repair'));assert(has('Urgent repair'));await tap('Timeline active');assert(has('Current repair'));assert(!has('Urgent repair'));assert(!has('Done repair'));
 const doc={title:'Valve quote',scope_included:'Fit valve',scope_excluded:'Decoration',total:166,subtotal:166,vat_rate:0,vat_amount:0,valid_until:'2099-01-01',items:lines};
 fixtures.trade_customer_proposals=[{id:'p1',...customer,job_id:'j1',urgent_request_id:null,decision:'pending',document:{...doc,business_name:'Merchant A'}},{id:'p2',...customer,job_id:'j1',urgent_request_id:null,decision:'pending',document:{...doc,business_name:'Merchant B',total:176,subtotal:176,items:[{...lines[0],unit_price:85},lines[1]]}}];
 await mount('quoteIntelligence','customer');await tap('Merchant A',true);assert(has('Merchant A · £166.00'));assert(has('Lowest recorded comparable total: Merchant A · spread £10.00'));
 uid='other-owner';await tap('Refresh records');assert(!has('Merchant A · £166.00'));uid='owner-one';
 console.log('PASS Customer tools: property filter, independent warranty records, timeline scope and comparison, account clearing');
 await act(async()=>screen.unmount());
})().catch(async error=>{console.error(error);if(screen)await act(async()=>screen.unmount());process.exitCode=1;});
