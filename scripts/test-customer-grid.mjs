import loadToolWorkspace from './load-tool-workspace.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as writes from '../lib/confirmedWrite.mjs';

const hooks=[],effects=[];
let slotIndex=0;
const React={
 createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
 useState(initial){const i=slotIndex++;if(!(i in hooks))hooks[i]=initial;return [hooks[i],value=>{hooks[i]=typeof value==='function'?value(hooks[i]):value;}];},
 useRef(initial){const i=slotIndex++;if(!(i in hooks))hooks[i]={current:initial};return hooks[i];},
 useMemo(fn){slotIndex++;return fn();},
 useEffect(fn,deps){const i=slotIndex++;if(!(i in hooks)){hooks[i]=deps;effects.push(fn);}},
};
const alerts=[],calls=[],openings=[];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const start=new Date(Date.now()+36000000).toISOString(),end=new Date(Date.now()+39600000).toISOString();
const open={id:'slot',tradesperson_id:'trader',trade:'Plumber',area_label:'Leicester',status:'open',starts_at:start,ends_at:end};
const request={id:'request',slot_id:'slot',customer_id:'customer',summary:'Fit the spare kitchen tap',status:'pending',created_at:start,
 slot_trade:'Plumber',slot_area_label:'Leicester',slot_starts_at:start,slot_ends_at:end,slot_tradesperson_id:'trader'};
let data=null, authThrows=true, slotsThrows=false, withdrawRace=false, changedSlot=false;
function from(table){
 const call={table,action:'read',filters:{}};
 const response=async single=>{
  calls.push(call);
  if(table==='trade_grid_slots'){
   if(slotsThrows)throw Error('slot load offline');
   return {data:single?(changedSlot?{...open,price_note:"Changed price"}:open):[open],error:null};
  }
  if(table==='trade_grid_requests'){
   if(call.action==='insert'){await tick();data={...request,...call.payload};throw Error('lost ACK after commit');}
   if(call.action==='update'){
    data={...data,status:withdrawRace?'accepted':call.payload.status};
    return {data:withdrawRace?null:data,error:null};
   }
   return {data:single?data:data?[data]:[],error:null};
  }
  if(table==='conversations'){
   if(call.action==='upsert')throw Error('lost conversation ACK');
   return {data:{id:'thread',customer_id:'customer',tradesperson_id:'trader'},error:null};
  }
  return {data:null,error:null};
 };
 const api={
  select(){return api;},eq(k,v){call.filters[k]=v;return api;},gt(k,v){call.filters[k]=v;return api;},
  order(){return api;},limit(){return api;},
  insert(payload){call.action='insert';call.payload=payload;return api;},update(payload){call.action='update';call.payload=payload;return api;},
  upsert(payload){call.action='upsert';call.payload=payload;return api;},
  single:()=>response(true),maybeSingle:()=>response(true),then(a,b){return response(false).then(a,b);},
 };
 return api;
}
const ui=Object.fromEntries(['ActivityIndicator','RefreshControl','ScrollView','Text','TextInput','View'].map(n=>[n,n]));
Object.assign(ui,{StyleSheet:{create:styles=>styles},Alert:{alert:(...args)=>alerts.push(args)}});
const deps={
 react:React,'react-native':ui,'lucide-react-native':new Proxy({},{get:(_,key)=>String(key)}),'./Motion':{MotionPressable:'Button'},
 './theme':{theme:{colors:{}}},'./lib/confirmedWrite.mjs':writes,'./lib/supabase':{supabase:{
  auth:{async getUser(){if(authThrows)throw Error('offline');return {data:{user:{id:'customer'}},error:null};}},from,
 }},
};
const gridCode=ts.transpileModule(fs.readFileSync(new URL('../lib/customerGrid.ts',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;const gridLogic={};new Function('exports',gridCode)(gridLogic);deps['./lib/customerGrid']=gridLogic;
const summer={...open,starts_at:'2027-07-01T11:30:00Z',ends_at:'2027-07-01T12:30:00Z',area_label:'LE1 2AB'};const opts={owner:'customer',trade:'Plumber',area:'LE12AB',period:1,daypart:'afternoon',minMinutes:60,now:Date.parse('2027-07-01T08:00:00Z')};assert.equal(gridLogic.filterGridSlots([summer],opts).length,1,'BST local 12:30 is afternoon');assert.equal(gridLogic.filterGridSlots([summer],{...opts,daypart:'morning'}).length,0);assert.equal(gridLogic.filterGridSlots([{...summer,tradesperson_id:'customer'}],opts).length,0);assert.equal(gridLogic.filterGridSlots([{...summer,ends_at:summer.starts_at}],opts).length,0);assert.equal(gridLogic.filterGridSlots([{...summer,ends_at:'2027-07-01T12:29:59Z'}],opts).length,0);assert.equal(gridLogic.overlappingAcceptedGrid(summer,[{slot_id:'other',status:'accepted',slot_starts_at:'2027-07-01T11:59:00Z',slot_ends_at:'2027-07-01T12:10:00Z'}]).length,1);
deps['./ToolWorkspaceSummary']=loadToolWorkspace(deps);
const source=fs.readFileSync(new URL('../CustomerGridScreen.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
const context={exports:{},require:path=>{assert.ok(path in deps,path);return deps[path];}};
vm.runInNewContext(compiled,context);
let initialRequestId;function render(){slotIndex=0;const tree=context.exports.default({goBack(){},openMessages(){openings.push(true);},initialRequestId});while(effects.length)effects.shift()();return tree;}
function* nodes(tree){if(!tree||typeof tree!=='object')return;yield tree;for(const c of tree.children)yield* nodes(c);}
const text=n=>typeof n==='string'||typeof n==='number'?String(n):n?.children?.map(text).join('')||'';
const find=(n,check)=>{const node=[...nodes(n)].find(check);assert.ok(node,'Missing control in '+text(n));return node;};
const button=(n,label)=>find(n,x=>x.type==='Button'&&(text(x)===label||x.props.accessibilityLabel===label));
render();await tick();
assert.match(text(render()),/Reconnect/);
assert.doesNotMatch(text(render()),/No slots match/);
authThrows=false;slotsThrows=true;
button(render(),'Try again').props.onPress();await tick();
assert.match(text(render()),/Could not refresh available slots/);
assert.doesNotMatch(text(render()),/No slots match/);
slotsThrows=false;
button(render(),'Try again').props.onPress();await tick();
button(render(),'At least 120 minutes').props.onPress();assert.match(text(render()),/No slots match/);button(render(),'Any duration').props.onPress();
button(render(),'Plumber · Leicester'+new Date(start).toLocaleString('en-GB',{timeZone:'Europe/London',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+'60 min windowPrice to be agreed').props.onPress();
find(render(),n=>n.type==='TextInput'&&n.props.multiline).props.onChangeText(request.summary);
changedSlot=true;button(render(),"Request this slot").props.onPress();await tick();await tick();assert.equal(calls.filter(x=>x.action==="insert").length,0);assert.match(alerts.at(-1)[0],/slot changed/);changedSlot=false;
// refresh the changed slot before trying the same reviewed enquiry
const control=[...nodes(render())].find(x=>x.props?.refreshControl);await control.props.refreshControl.props.onRefresh();await tick();await tick();
const submit=button(render(),'Request this slot');
submit.props.onPress();submit.props.onPress();await tick();await tick();
assert.equal(calls.filter(x=>x.action==='insert').length,1);
assert.match(text(render()),/Awaiting tradesperson · not booked/);
assert.equal(data.summary,request.summary);
assert.ok(calls.some(c=>c.action==='read'&&c.filters.slot_id==='slot'&&c.filters.customer_id==='customer'));
withdrawRace=true;
button(render(),'Withdraw request').props.onPress();
assert.match(alerts.at(-1)[0],/Withdraw this enquiry/);
const confirm=alerts.at(-1)[2].at(-1);confirm.onPress();await tick();await tick();
assert.match(text(render()),/Accepted appointment window/);
assert.deepEqual(calls.find(c=>c.action==='update').filters,{id:'request',customer_id:'customer',status:'pending'});
assert.equal(openings.length,0);
const message=button(render(),'Message tradesperson');message.props.onPress();message.props.onPress();await tick();await tick();
assert.equal(openings.length,1);
assert.equal(calls.filter(x=>x.action==='upsert').length,1);
button(render(),'Back').props.onPress();initialRequestId='request';render();await tick();await tick();assert.match(text(render()),/Accepted appointment window/);
console.log('Customer Grid checks passed: auth/read retry, one lost-ACK request, consent, acceptance race, and one reconciled Inbox opening.');
