import loadToolWorkspace from './load-tool-workspace.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as diary from '../lib/tradeDiary.mjs';
import * as writes from '../lib/confirmedWrite.mjs';

const transpile=(path,require=()=>{})=>{
 const source=fs.readFileSync(new URL(path,import.meta.url),'utf8');
 const output=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
 const context={exports:{},require,Date};
 vm.runInNewContext(output,context);
 return context.exports;
};
const scheduling=transpile('../lib/scheduling.ts');
const hooks=[],effects=[];
let slot=0;
const React={
 createElement:(type,props,...children)=>typeof type==='function'?type(props||{}):({type,props:props||{},children:children.flat(Infinity)}),
 useState(initial){const i=slot++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;return [hooks[i],val=>{hooks[i]=typeof val==='function'?val(hooks[i]):val;}];},
 useRef(initial){const i=slot++;if(!(i in hooks))hooks[i]={current:initial};return hooks[i];},
 useEffect(fn,deps){const i=slot++;const prev=hooks[i];if(!prev||deps.some((v,j)=>v!==prev.deps[j])){hooks[i]={deps,clean:prev?.clean};effects.push(()=>{prev?.clean?.();hooks[i].clean=fn();});}},
};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const futureDay=(days)=>{const d=new Date();d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
const base={tradesperson_id:'owner',customer_id:null,customer_name:null,address:null,notes:null,
 starts_at:futureDay(5)+'T09:00:00Z',ends_at:futureDay(5)+'T10:00:00Z',status:'scheduled',updated_at:'2026-12-04T00:00:00Z'};
const rows=[{...base,id:'negotiated',job_id:'job',grid_request_id:null,title:'Accepted job'},{
 ...base,id:'grid',job_id:null,grid_request_id:'slot',title:'Grid job'}];
let authReject=true,readReject=false,readbackReject=false,createMode='lost',updateMode='normal';
const logs=[], alerts=[];let workspaceRefresh;
const from=table=>{
 const row={table,action:'read',clauses:[],payload:null};
 const returns=async single=>{
  logs.push(row);
  if(row.action==='create'){
   await tick();
   if(createMode==='conflict')return {data:null,error:{code:'23P01'}};
   if(rows.some(r=>r.id===row.payload.id))return {data:null,error:{code:'23505'}};
   const inserted={...row.payload,job_id:null,grid_request_id:null};
   rows.push(inserted);
   if(createMode==='lost'){createMode='normal';throw Error('commit ACK lost');}
   return {data:inserted,error:null};
  }
  if(row.action==='update'&&updateMode==='throw')throw Error('offline update');
  if(readReject&&table==='trade_appointments'&&row.action==='read')throw Error('cannot read diary');
  if(readbackReject&&single&&row.action==='read')throw Error('cannot verify diary');
  if(table==='trade_customers')return {data:[],error:null};
  if(table==='trade_working_hours')return {data:{weekday:1,enabled:true,start_local:'09:00:00',end_local:'17:00:00'},error:null};
  if(table==='trade_grid_slots')return {data:[{status:'open',starts_at:futureDay(4)+'T10:00:00Z',ends_at:futureDay(4)+'T11:00:00Z'}],error:null};
  const selected=rows.filter(r=>row.clauses.every(([op,k,v])=>op==='is'?r[k]==null:op==='eq'?r[k]===v:op==='gte'?r[k]>=v:op==='lt'?r[k]<v:op==='gt'?r[k]>v:op==='in'?v.includes(r[k]):true));
  if(row.action==='update'&&selected[0])Object.assign(selected[0],row.payload);
  return {data:single?selected[0]||null:selected,error:null};
 };
 const chain={
  select(){return chain;},eq(k,v){row.clauses.push(['eq',k,v]);return chain;},is(k,v){row.clauses.push(['is',k,v]);return chain;},
  gte(k,v){row.clauses.push(['gte',k,v]);return chain;},lt(k,v){row.clauses.push(['lt',k,v]);return chain;},gt(k,v){row.clauses.push(['gt',k,v]);return chain;},in(k,v){row.clauses.push(['in',k,v]);return chain;},or(){return chain;},
  order(){return chain;},limit(){return chain;},insert(payload){row.action='create';row.payload=payload;return chain;},
  update(payload){row.action='update';row.payload=payload;return chain;},delete(){row.action='delete';return chain;},
  single:()=>returns(true),maybeSingle:()=>returns(true),then(resolve,reject){return returns(false).then(resolve,reject);},
 };
 return chain;
};
const names=new Proxy({},{get:(_,k)=>String(k)});
const deps={
 react:React,'react-native':{...Object.fromEntries(['ActivityIndicator','ScrollView','Text','TextInput','View'].map(n=>[n,n])),
  useWindowDimensions:()=>({width:320,fontScale:1.3}),StyleSheet:{create:styles=>styles},Alert:{alert:(...args)=>alerts.push(args)}},
 'lucide-react-native':names,'./Motion':{MotionPressable:'Button'},'./theme':{theme:{colors:{},shadow:{}}},
 './SwipeNavigation':{useSwipeActions(){}},'./BookingReschedulePanel':{__esModule:true,default:'ReschedulePanel'},
 './PremiumFormFlow':{FormFlowSteps:'Steps',FormFlowFooter:'Footer'},'./SavedWorkLibrary':{DocumentPresetBar:'Presets'},
 './lib/scheduling':scheduling,'./lib/tradeDiary.mjs':diary,'./lib/confirmedWrite.mjs':writes,
 './lib/workspaceSync':{watchWorkspace(id,refresh,options){assert.equal(id,'owner');assert.equal(options.appointments,true);workspaceRefresh=refresh;return ()=>{workspaceRefresh=undefined;};}},
 './lib/supabase':{supabase:{auth:{getUser:async()=>{if(authReject)throw Error('expired login');return {data:{user:{id:'owner'}}};}},from}},
};
deps['./ToolWorkspaceSummary']=loadToolWorkspace(deps);
const Screen=transpile('../TradeDiaryScreen.tsx',path=>{assert.ok(path in deps,path);return deps[path];}).default;
const goBack=()=>{};
function render(props={}){slot=0;const tree=Screen({goBack,...props});while(effects.length)effects.shift()();return tree;}
function* nodes(tree){if(!tree||typeof tree!=='object')return;yield tree;for(const c of tree.children)yield* nodes(c);}
function textual(tree){return typeof tree==='string'?tree:typeof tree==='number'?String(tree):tree?.children?.map(textual).join('')||'';}
function find(tree,fn){const node=[...nodes(tree)].find(fn);assert.ok(node);return node;}
const button=(tree,label)=>find(tree,n=>n.type==='Button'&&(n.props.accessibilityLabel===label||textual(n)===label));
const field=(tree,key,value)=>find(tree,n=>n.type==='TextInput'&&key(n.props)).props.onChangeText(value);
const footer=tree=>find(tree,n=>n.type==='Footer');
const setStep=(tree,step)=>find(tree,n=>n.type==='Steps').props.onSelect(step);

render();await tick();
assert.match(textual(render()),/expired login/);
assert.doesNotMatch(textual(render()),/No upcoming/);
authReject=false;readReject=true;
button(render(),'Retry diary').props.onPress();render();await tick();
assert.match(textual(render()),/Could not load your appointments/);
readReject=false;
button(render(),'Retry diary').props.onPress();render();await tick();
let tree=render();
assert.match(textual(tree),/Accepted job/);
assert.match(textual(tree),/Grid booking/);
assert.equal([...nodes(tree)].filter(n=>n.type==='ReschedulePanel').length,1);
assert.equal([...nodes(tree)].some(n=>n.type==='Button'&&textual(n)==='Edit'),false);
assert.equal(typeof workspaceRefresh,'function');
const websiteBooking={...base,id:'website-booking',title:'Synced website appointment',job_id:null,grid_request_id:null,starts_at:futureDay(12)+'T10:00:00Z',ends_at:futureDay(12)+'T11:00:00Z'};
rows.push(websiteBooking);
await workspaceRefresh(()=>true);tree=render();
assert.match(textual(tree),/Synced website appointment/);
rows.splice(rows.indexOf(websiteBooking),1);
await workspaceRefresh(()=>true);tree=render();
assert.doesNotMatch(textual(tree),/Synced website appointment/);
readReject=true;await workspaceRefresh(()=>true);tree=render();readReject=false;
assert.match(textual(tree),/Accepted job/);
assert.match(textual(tree),/Could not refresh the diary/);
await workspaceRefresh(()=>true);tree=render();
assert.doesNotMatch(textual(tree),/Could not refresh the diary/);

button(tree,'Add').props.onPress();tree=render();
field(tree,p=>p.placeholder==='e.g. Replace radiator valves','Private repair');
tree=render();button(tree,'Back').props.onPress();
assert.equal(alerts.at(-1)[0],'Discard unsaved booking changes?');
assert.match(textual(render()),/New booking/);
assert.equal(logs.filter(x=>x.action==='create').length,0);
setStep(render(),1);field(render(),p=>/^\d{4}-\d{2}-\d{2}$/.test(p.value),futureDay(7));
setStep(render(),2);tree=render();
readbackReject=true;
footer(tree).props.onNext();footer(tree).props.onNext();
await tick();await tick();
assert.equal(logs.filter(x=>x.action==='create').length,1);
assert.equal(alerts.at(-1)[0],'Could not confirm the booking');
assert.equal(footer(render()).props.nextDisabled,false);
readbackReject=false;
footer(render()).props.onNext();await tick();await tick();
assert.equal(rows.filter(r=>r.title==='Private repair').length,1);
assert.equal(logs.filter(x=>x.action==='create').length,1);
assert.ok(logs.some(x=>x.action==='read'&&x.clauses.some(([,k,v])=>k==='id'&&v===rows.at(-1).id)&&x.clauses.some(([,k,v])=>k==='tradesperson_id'&&v==='owner')));

tree=render();button(tree,'Edit').props.onPress();
field(render(),p=>p.placeholder==='e.g. Replace radiator valves','Edited repair');setStep(render(),2);
updateMode='throw';
footer(render()).props.onNext();await tick();await tick();
assert.equal(footer(render()).props.nextDisabled,false);
const update=logs.find(r=>r.action==='update');
assert.ok(update.clauses.some(([op,key,val])=>op==='is'&&key==='job_id'&&val===null));
assert.ok(update.clauses.some(([op,key,val])=>op==='is'&&key==='grid_request_id'&&val===null));
console.log('Private Diary screen checks passed: read error + retry, protected negotiated bookings, discard, same-draft post-commit recovery, and rejected write unlock.');

assert.deepEqual(diary.diaryWeek('2026-03-29'),[
 '2026-03-23','2026-03-24','2026-03-25','2026-03-26','2026-03-27','2026-03-28','2026-03-29',
]);
const sunday='2026-03-29';
const start=scheduling.ukSlotToISO(sunday,'00:00');
const end=scheduling.ukSlotToISO(diary.shiftDiaryDay(sunday,1),'00:00');
assert.equal((Date.parse(end)-Date.parse(start))/3600000,23);
assert.equal(diary.appointmentsInDay([
 {starts_at:'2026-03-28T23:30:00Z',ends_at:'2026-03-29T01:30:00Z'},
 {starts_at:'2026-03-28T23:00:00Z',ends_at:'2026-03-29T00:00:00Z'},
 {starts_at:end,ends_at:'2026-03-29T23:50:00Z'},
],start,end).length,1);
button(render(),'Back').props.onPress();
alerts.at(-1)[2].find(x=>x.text==='Discard changes').onPress();
button(render(),'Week').props.onPress();
button(render(),'Next week').props.onPress();
assert.match(textual(render()),/Week of/);
button(render(),'Add').props.onPress();
setStep(render(),1);
const expected=diary.shiftDiaryDay(scheduling.ukDayOf(new Date()),7);
assert.equal(find(render(),n=>n.type==='TextInput'&&n.props.value===expected).props.value,expected);
console.log('Diary UK week navigation + day prefill checks passed');

const writesBefore=logs.filter(x=>x.action!=='read').length;
for(const hook of hooks)hook?.clean?.();
hooks.splice(0);
const appointmentDay=futureDay(4);
const appointmentStart=appointmentDay+'T10:00:00Z';
render({appointmentStart});await tick();
const linked=render({appointmentStart});
assert.match(textual(linked),/Week of/);
button(linked,'Add').props.onPress();
setStep(render({appointmentStart}),1);
assert.equal(find(render({appointmentStart}),n=>n.type==='TextInput'&&n.props.value===appointmentDay).props.value,appointmentDay);
assert.equal(logs.filter(x=>x.action!=='read').length,writesBefore,'linked diary opens the exact week preview without creating an appointment');
console.log('PASS real Job-to-Diary entry focuses the booked UK day without publishing anything.');

button(render({appointmentStart}),'Find available diary times').props.onPress();await tick();
let suggestionsView=render({appointmentStart});
assert.ok([...nodes(suggestionsView)].some(n=>n.props.accessibilityLabel==='Choose diary time 12:00'));
assert.ok(![...nodes(suggestionsView)].some(n=>n.props.accessibilityLabel==='Choose diary time 10:00'));
button(suggestionsView,'Choose diary time 12:00').props.onPress();
assert.ok([...nodes(render({appointmentStart}))].some(n=>n.type==='TextInput'&&n.props.value==='12:00'));
assert.equal(logs.filter(x=>x.action!=='read').length,writesBefore);
console.log('PASS actual diary exact day read, published slot/buffer exclusions, manual time choice and no automatic booking');
