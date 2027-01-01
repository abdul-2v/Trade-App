/* Run the real Customer Book JSX with synthetic records and an in-memory PostgREST transport. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const ts=require('typescript');
const React=require('react');
const {act,create}=require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT=true;
(async()=>{
 const guards=await import('../lib/confirmedWrite.mjs');
 const deadline=await import('../lib/requestDeadline.mjs');
 const intelligence=await import('../lib/customerBookIntelligence.mjs');
 const workflows=await import('../lib/businessSuiteWorkflows.mjs');
 const receiptStorage=new Map(),localStorage={getItem:k=>receiptStorage.get(k)??null,setItem:(k,v)=>receiptStorage.set(k,v),removeItem:k=>receiptStorage.delete(k)};
 let authListener;
 let reports=[],urls=[],routes=[],writes=0,drop=true,requests=[],failedHistory=true,owner='trader-one';
 const existing={id:'contact-1',tradesperson_id:owner,name:'Riley Demo',phone:'01632 960123',email:'riley@example.test',address:'Example street',notes:'Private lockbox details',created_at:'2026-12-01T00:00:00Z',updated_at:'2026-12-01T00:00:00Z'};
 const records=[existing,{...existing,id:'foreign',tradesperson_id:'trader-two',name:'Foreign contact'}];
 const data={trade_customers:records,trade_quotes:[],trade_invoices:[{id:'invoice-1',tradesperson_id:owner,customer_id:'contact-1',invoice_no:42,total:120,status:'sent',created_at:'2026-12-04T00:00:00Z'}],trade_appointments:[],trade_invoice_payments:[{id:'payment-1',invoice_id:'invoice-1',tradesperson_id:owner,amount:20}]};
 const query=table=>{
  let operation='read',value,filters=[],single=false;
  const q={
   select:()=>q,order:()=>q,limit:()=>q,single:()=>{single=true;return q;},maybeSingle:()=>{single=true;return q;},
   eq:(field,item)=>{filters.push([field,item]);return q;},in:(field,items)=>{filters.push([field,items]);return q;},gt:(field,value)=>{filters.push([field,{gt:value}]);return q;},
   insert:value0=>{operation='insert';value=value0;return q;},
   update:value0=>{operation='update';value=value0;return q;},
   delete:()=>{operation='delete';return q;},
   then:(resolve,reject)=>Promise.resolve().then(()=>{
    requests.push({table,operation,filters});
    const result=data[table].filter(row=>filters.every(([key,v])=>Array.isArray(v)?v.includes(row[key]):v&&typeof v==='object'&&'gt' in v?row[key]>v.gt:row[key]===v));
    if(table==='trade_quotes'&&failedHistory)return {data:null,error:new Error('quotes unavailable')};
    if(operation==='insert'){
     writes++;
     const created={...value,created_at:'2026-12-04T00:00:00Z'};
     data[table].push(created);
     if(drop){drop=false;throw new Error('transport dropped after commit');}
     return {data:created,error:null};
    }
    if(operation==='delete')for(const row of result)data[table].splice(data[table].indexOf(row),1);
    if(operation==='update')for(const row of result)Object.assign(row,value);
    return {data:single?result[0]??null:result,error:null};
   }).then(resolve,reject),
  };
  return q;
 };
 const stubs={
  react:React,'react/jsx-runtime':require('react/jsx-runtime'),
  'react-native':{...Object.fromEntries(['ActivityIndicator','ScrollView','Text','TextInput','View'].map(k=>[k,k])),StyleSheet:{create:x=>x},Alert:{alert:(...args)=>reports.push(args)},Linking:{openURL:async url=>urls.push(url)}},
  'lucide-react-native':new Proxy({}, {get:(_,key)=>key==='__esModule'?false:()=>null}),
  './Motion':{MotionPressable:'Button'},'./lib/supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:owner}}}),onAuthStateChange:fn=>{authListener=fn;return {data:{subscription:{unsubscribe(){}}}}}},from:query}},
  './theme':{theme:{colors:{teal:'#246'},shadow:{}}},'./SwipeNavigation':{useSwipeActions:()=>{}},
  './lib/confirmedWrite.mjs':guards,'./lib/requestDeadline.mjs':deadline,'./lib/customerBookIntelligence.mjs':intelligence,'./lib/businessSuiteWorkflows.mjs':workflows,'./lib/useWorkspaceRefresh':{useWorkspaceRefresh(){}}
 };
 stubs['./ToolWorkspaceSummary']=require('./load-tool-workspace.cjs')(stubs);
 const file=path.join(__dirname,'../TradeCustomersScreen.tsx');
 const js=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const module={exports:{}};
 vm.runInNewContext(js,{module,exports:module.exports,setTimeout,clearTimeout,localStorage,require:id=>{if(id in stubs)return stubs[id];throw Error(id);}});
 const Screen=module.exports.default;
 const guard={current:null};
 let root;
 const flush=async()=>{for(let i=0;i<10;i++)await Promise.resolve();};
 const onOpenHistory=(...args)=>routes.push(args);
 await act(async()=>{root=create(React.createElement(Screen,{goBack:()=>{},leaveGuard:guard,onOpenHistory}));await flush();});
 assert.equal(requests.length,1,'The directory loads no document data before opening a contact');
 const control=(label)=>root.root.findAll(x=>x.props.accessibilityLabel===label)[0];
 assert.ok(!control('Open Foreign contact'));
 const tap=async(label)=>act(async()=>{control(label).props.onPress();await flush();});
 const input=async(label,value)=>act(async()=>{control(label).props.onChangeText(value);await flush();});
 await tap('Open Riley Demo');
 assert.equal(requests.length,6);
 for(const row of requests.slice(1,4)){ assert.deepEqual(row.filters,[['tradesperson_id',owner],['customer_id','contact-1']]); }
 const paymentQuery=requests.find(r=>r.table==='trade_invoice_payments');assert.deepEqual(paymentQuery.filters,[['tradesperson_id',owner],['invoice_id',['invoice-1']]]);
 assert.ok(control('Retry customer history'));
 failedHistory=false;await tap('Retry customer history');
 assert.ok(!control('Retry customer history'));
 await tap('Invoices history');assert(root.root.findAllByType('Text').some(n=>n.children.join('').includes('£100.00')));await tap('Open Invoice 42');
 assert.deepEqual(routes,[['invoices','invoice-1','contact-1']]);
 await tap('Open phone dialler');await tap('Open email draft');
 assert.deepEqual(urls,['tel:01632960123','mailto:riley%40example.test']);
 await tap('Back');await tap('New customer');await input('Customer or company name *','Taylor Example');
 let left=0;
 await act(async()=>guard.current(()=>left++));assert.equal(left,0);assert.equal(reports.at(-1)[0],'Discard customer changes?');
 const save=root.root.findAll(x=>x.type==='Button'&&x.findAll(y=>y.type==='Text'&&y.props.children==='Save customer').length)[0];
 assert.ok(save);
 await act(async()=>{save.props.onPress();save.props.onPress();await flush();});
 assert.equal(writes,1);assert.equal(receiptStorage.size,0);
 assert.equal(records.filter(r=>r.name==='Taylor Example').length,1);
 assert.ok(requests.some(q=>q.operation==='read'&&q.table==='trade_customers'&&q.filters.some(([k])=>k==='id')&&q.filters.some(([k,v])=>k==='tradesperson_id'&&v===owner)));
 assert.ok(control('Edit customer'));
 await tap('Back');await input('Search customer book','01632960123');assert.ok(control('Open Riley Demo'));
 await input('Search customer book','');await tap('Open Riley Demo');await tap('Edit customer');
 await input('Customer or company name *','Riley Updated');
 existing.notes='Other-device note';existing.updated_at='2026-12-05T00:00:00Z';
 await act(async()=>{root.root.findAll(x=>x.type==='Button'&&x.findAll(y=>y.type==='Text'&&y.props.children==='Save customer').length)[0].props.onPress();await flush();});
 assert.equal(existing.name,'Riley Updated');assert.equal(existing.notes,'Other-device note');
 await tap('Back');await tap('New customer');await input('Customer or company name *','New contact');await tap('Additional customer information');await input('Phone (optional)','01632 960123');
 await act(async()=>{root.root.findAll(x=>x.type==='Button'&&x.findAll(y=>y.type==='Text'&&y.props.children==='Save customer').length)[0].props.onPress();await flush();});
 assert.equal(records.filter(r=>r.name==='New contact').length,0);assert(root.root.findAllByType('Text').some(n=>n.props.children==='Possible existing contact'));
 await act(async()=>{root.root.findAll(x=>x.type==='Button'&&x.findAll(y=>y.type==='Text'&&y.props.children==='Save separate customer').length)[0].props.onPress();await flush();});
 assert.equal(records.filter(r=>r.name==='New contact').length,1);
 owner='trader-two';await act(async()=>{authListener('SIGNED_IN',{user:{id:owner}});await new Promise(r=>setTimeout(r,20));await flush();});
 assert(!control('Open Riley Updated'));assert(control('Open Foreign contact'));
 await act(async()=>root.unmount());
 console.log('PASS customer book directory, owner/contact history, retry, saved quote/invoice separation, dialler/email composer, exact lost-ACK save, and dirty leave guard');
})().catch(error=>{console.error(error);process.exitCode=1;});
