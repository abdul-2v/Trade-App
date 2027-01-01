const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),ts=require('typescript'),React=require('react');
const {act}=React,{create}=require('react-test-renderer');global.IS_REACT_ACT_ENVIRONMENT=true;
const owner='owner',start=new Date(Date.now()+86400000).toISOString(),end=new Date(Date.now()+90000000).toISOString();
let slot={id:'slot',tradesperson_id:owner,trade:'Plumber',area_label:'Leicester',starts_at:start,ends_at:end,status:'open'},req={id:'request',slot_id:'slot',customer_id:'other',summary:'A fixture request',status:'pending',trade_grid_slots:{tradesperson_id:owner}},writes=[],lost=false,alerts=[];
let conflict=false;const from=table=>{let filters={},action=null,single=false,excluded=null;const q={select(){return q},eq(k,v){filters[k]=v;return q},neq(k,v){excluded=v;return q},in(){return q},lt(){return q},gt(){return q},limit(){return q},order(){return q},maybeSingle(){single=true;return q},update(p){action=p;return q},then(resolve,reject){let data;if(table==='tradesperson_profiles')data={primary_trade:'Plumber'};
 else if(table==='trade_availability')data={work_area_label:'Leicester'};
 else if(table==='trade_appointments')data=conflict?[{id:'changed-diary'}]:[];
 else if(table==='trade_grid_slots'&&excluded===slot.id)data=[];
 else{const target=table==='trade_grid_slots'?slot:req;const matching=Object.entries(filters).every(([k,v])=>k.includes('.')?true:target[k]===v);if(action&&matching){writes.push({table,action,filters});Object.assign(target,action);if(lost){lost=false;return Promise.reject(Error('ack lost')).then(resolve,reject);}}data=single?matching?{...target}:null:matching?[{...target}]:[];}
 return Promise.resolve({data,error:null}).then(resolve,reject);}};return q;};
const mocks={react:React,'react-native':{ActivityIndicator:'Spinner',Alert:{alert:(...x)=>alerts.push(x)},AppState:{currentState:'active'},ScrollView:'Scroll',StyleSheet:{create:v=>v},Text:'Text',TextInput:'Input',View:'View'},'lucide-react-native':new Proxy({},{get:(_,k)=>String(k)}),'./Motion':{MotionPressable:'Button'},'./theme':{theme:{colors:{}}},'./lib/supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:owner}},error:null})},from}},'./lib/scheduling':{formatUKDateTime:x=>x,advanceISOByMinutes:(x,n)=>new Date(Date.parse(x)+n*60000).toISOString(),ukSlotToISO:(d,t)=>d+'T'+t+':00Z'},'./lib/useWorkspaceRefresh':{useWorkspaceRefresh(){}},'./lib/requestDeadline.mjs':{withRequestDeadline:f=>f()}};
mocks['./ToolInterface']=require('./load-tool-interface.cjs')(mocks);
const logic=ts.transpileModule(fs.readFileSync(path.resolve(__dirname,'../lib/customerGrid.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;mocks['./lib/customerGrid']={};new Function('exports',logic)(mocks['./lib/customerGrid']);
const file=path.resolve(__dirname,'../TradeGridScreen.tsx'),code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
const c={exports:{}};new Function('require','module','exports',code)(id=>mocks[id]??require(path.resolve(path.dirname(file),id)),c,c.exports);
const Screen=c.exports.default;let root;
const button=name=>root.root.findAllByType('Button').find(n=>n.props.accessibilityLabel===name||n.findAllByType('Text').some(t=>t.children.join('')===name));
const tap=async name=>{const b=button(name);assert(b&&!b.props.disabled,name);await act(async()=>{await b.props.onPress();await new Promise(r=>setImmediate(r));});};
(async()=>{
 await act(async()=>{root=create(React.createElement(Screen,{goBack(){}}));});assert(button('Pause'));
 slot.status='booked';await tap('Pause');assert.equal(writes.length,0);
 slot.status='open';await tap('Refresh Grid availability');lost=true;await tap('Pause');assert.equal(writes.length,1);assert.equal(slot.status,'paused');assert.equal(writes[0].filters.status,'open');
 await tap('Reopen');assert.equal(slot.status,'open');assert.equal(writes.length,2);
 conflict=true;await tap('Accept');let confirm=alerts.at(-1)[2].find(x=>x.text==='Accept request');await act(async()=>{await confirm.onPress();await new Promise(r=>setImmediate(r));});assert.equal(req.status,'pending');assert.equal(writes.length,2);conflict=false;await tap('Refresh Grid availability');
 await tap('Accept');confirm=alerts.at(-1)[2].find(x=>x.text==='Accept request');await act(async()=>{await confirm.onPress();await new Promise(r=>setImmediate(r));});assert.equal(req.status,'accepted');assert.equal(writes.length,3);assert.equal(writes.at(-1).filters.status,'pending');
 await act(async()=>{root.update(React.createElement(Screen,{goBack(){},initialRequestId:'request'}));await new Promise(r=>setImmediate(r));});assert(root.root.findAllByType('Text').some(n=>n.children.includes('Referenced Grid enquiry')));
 await act(async()=>root.unmount());console.log('PASS actual Grid: stale status blocked, CAS, lost ACK pause readback, exact pending request acceptance');
})().catch(async e=>{console.error(e);if(root)await act(async()=>root.unmount());process.exitCode=1;});
