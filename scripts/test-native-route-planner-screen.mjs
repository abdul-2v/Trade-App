import loadToolInterface from './load-tool-interface.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as writes from '../lib/confirmedWrite.mjs';
import * as routeFuel from '../lib/routeFuel.mjs';

const hooks=[],effects=[],alerts=[],calls=[],lookups=[];
let cursor=0;
const React={
 createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
 useState(initial){const i=cursor++;if(!(i in hooks))hooks[i]=initial;return [hooks[i],value=>{hooks[i]=typeof value==='function'?value(hooks[i]):value;}];},
 useRef(initial){const i=cursor++;if(!(i in hooks))hooks[i]={current:initial};return hooks[i];},
 useCallback(fn){cursor++;return fn;},
 useEffect(fn){const i=cursor++;if(!(i in hooks)){hooks[i]=true;effects.push(fn);}},
};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const start=new Date(Date.now()+86400000).toISOString();
const end=new Date(Date.now()+90000000).toISOString();
const anchor={id:'appointment',title:'Existing visit',starts_at:start,ends_at:end,address:null};
let authDown=true,planReadDown=false,diaryDown=false,stopsDown=false,verifyDown=false,statusDown=false;
let stored=null,acceptedFixture=false,providerCalls=0;
function from(table){
 const call={table,action:'read',filters:{},payload:null};
 const reply=async single=>{
  calls.push(call);
  if(table==='tradesperson_profiles')return {data:{primary_trade:'Plumber'},error:null};
  if(table==='trade_appointments'){
   if(diaryDown)throw Error('diary unavailable');
   return {data:[{...anchor},...(acceptedFixture?[{id:'visit',title:'Second visit',starts_at:start,ends_at:end,address:'1 Market Street, Leicester LE1 5AA'}]:[])],error:null};
  }
  if(table==='job_offers'){
   if(stopsDown)throw Error('stops unavailable');
   return {data:acceptedFixture?[{job_id:'job',route_plan_id:stored.id,status:'accepted'}]:[],error:null};
  }
  if(table==='jobs')return {data:[{id:'job',issue:'Repair tap',status:'accepted',requested_start:start,requested_end:end,appointment_id:'visit'}],error:null};
  if(table==='job_locations')return {data:[{job_id:'job',latitude:52.6,longitude:-1.1}],error:null};
  if(table==='trade_route_plans'){
   if(call.action==='insert'){
    await tick();
    if(stored?.id===call.payload.id)return {data:null,error:{code:'23505'}};
    stored={...call.payload,updated_at:'2026-12-04T00:00:00Z'};
    throw Error('lost publish ACK');
   }
   if(call.action==='update'){
    if(statusDown)throw Error('status offline');
    stored={...stored,status:call.payload.status,updated_at:'2026-12-04T00:00:01Z'};
    throw Error('lost status ACK');
   }
   if(single&&verifyDown)throw Error('verification offline');
   if(!single&&planReadDown)throw Error('list unavailable');
   return {data:single?stored:stored?[stored]:[],error:null};
  }
  throw Error('Unexpected table '+table);
 };
 const chain={
  select(){return chain;},eq(k,v){call.filters[k]=v;return chain;},gte(){return chain;},in(){return chain;},order(){return chain;},
  limit(){return chain;},not(){return chain;},insert(payload){call.action='insert';call.payload=payload;return chain;},
  update(payload){call.action='update';call.payload=payload;return chain;},
  single:()=>reply(true),maybeSingle:()=>reply(true),then(resolve,reject){return reply(false).then(resolve,reject);},
 };
 return chain;
}
const ui=Object.fromEntries(['ActivityIndicator','ScrollView','Text','TextInput','View'].map(n=>[n,n]));
Object.assign(ui,{StyleSheet:{create:styles=>styles},Alert:{alert:(...args)=>alerts.push(args)},AppState:{addEventListener:()=>({remove(){}})}});
const deps={
 react:React,'react-native':ui,'lucide-react-native':new Proxy({},{get:(_,key)=>String(key)}),
 './Motion':{MotionPressable:'Button'},'./BookingReschedulePanel':{__esModule:true,default:'Reschedule'},
 './theme':{theme:{colors:{},font:{}}},'./lib/confirmedWrite.mjs':writes,'expo-location':{getForegroundPermissionsAsync:async()=>({granted:false})},
 './lib/jobJourney':{},'./lib/routeFuel.mjs':routeFuel,'./lib/scheduling':{formatUKDateTime:iso=>iso||''},
 './lib/visitAddress':{hasFullVisitAddress:address=>!!address?.includes('1 Market Street'),visitAddressDirectionsUrl:()=>null},
 './lib/supabase':{supabase:{
  auth:{async getUser(){if(authDown)throw Error('offline');return {data:{user:{id:'owner'}},error:null};}},
  functions:{invoke:async()=>{providerCalls++;return {data:{roadDistanceMiles:30,drivingMinutes:60,trafficAware:true,calculatedAt:new Date().toISOString(),scheduleFeasible:true,originType:'postcode_area',legs:[{id:'a',arrivalAt:start,drivingMinutes:30,slackMinutes:5},{id:'b',arrivalAt:end,drivingMinutes:30,slackMinutes:20}],extraDrivingMinutes:10,extraRoadMiles:5},error:null};}},
  channel(){return {on(){return this;},subscribe(){return this;}};},removeChannel(){},from,
 }},
};
deps['./ToolInterface']=loadToolInterface(deps);
const source=fs.readFileSync(new URL('../TradeRoutePlannerScreen.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
const context={exports:{},require:path=>{assert.ok(path in deps,path);return deps[path];},AbortController,setTimeout,clearTimeout,setInterval:()=>0,clearInterval:()=>{},
 fetch:async url=>{lookups.push(url);return {ok:true,json:async()=>({result:{latitude:52.63456,longitude:-1.13158}})};},
};
vm.runInNewContext(compiled,context);
const screen=context.exports.default;
function render(){cursor=0;const tree=screen({goBack(){},openDiary(){},openMessages(){}});while(effects.length)effects.shift()();return tree;}
function* nodes(tree){if(!tree||typeof tree!=='object')return;yield tree;for(const c of tree.children)yield* nodes(c);}
const text=n=>typeof n==='string'||typeof n==='number'?String(n):n?.children?.map(text).join('')||'';
const find=(n,check)=>{const match=[...nodes(n)].find(check);assert.ok(match,'Missing control in '+text(n));return match;};
const button=(n,label)=>find(n,x=>x.type==='Button'&&(text(x)===label||x.props.accessibilityLabel===label));
const wait=async()=>{await tick();await tick();};
const retry=()=>button(render(),'Try again').props.onPress();
const refresh=()=>button(render(),'Refresh journeys and visits').props.onPress();

render();await wait();
assert.match(text(render()),/Reconnect/);
assert.doesNotMatch(text(render()),/No published journeys yet/);
authDown=false;diaryDown=true;planReadDown=true;
retry();await wait();
assert.match(text(render()),/upcoming diary appointments · published journeys/);
assert.doesNotMatch(text(render()),/No published journeys yet/);
button(render(),'Publish').props.onPress();
assert.match(text(render()),/Could not check upcoming diary appointments/);
diaryDown=false;planReadDown=false;retry();await wait();
assert.match(text(render()),/No published journeys yet/);
button(render(),'Existing visit'+start).props.onPress();
find(render(),x=>x.type==='TextInput'&&x.props.placeholder==='Example: LE1').props.onChangeText('LE1');
find(render(),x=>x.type==='TextInput'&&x.props.placeholder==='Example: LE4').props.onChangeText('LE4');
button(render(),'Publish real journey').props.onPress();await wait();
assert.match(alerts.at(-1)[0],/Original destination needed/);
assert.equal(lookups.length,0);
anchor.address='1 Market Street, Leicester LE1 5AA';refresh();await wait();
verifyDown=true;
const publish=button(render(),'Publish real journey');
publish.props.onPress();publish.props.onPress();await wait();
assert.equal(calls.filter(x=>x.action==='insert').length,1);
assert.match(alerts.at(-1)[0],/Could not confirm publication/);
assert.equal(button(render(),'Publish real journey').props.disabled,false);
const first=stored.id;
assert.match(first,/^[0-9a-f-]{36}$/i);
assert.equal(stored.start_area,'LE1');
assert.equal(stored.start_latitude,52.63);
verifyDown=false;
button(render(),'Publish real journey').props.onPress();await wait();
assert.equal(calls.filter(x=>x.action==='insert').length,1);
assert.equal(lookups.length,2);
assert.match(alerts.at(-1)[0],/Journey published/);
assert.ok(calls.some(x=>x.action==='read'&&x.filters.id===first&&x.filters.tradesperson_id==='owner'));

statusDown=true;
const pause=button(render(),'Pause');pause.props.onPress();pause.props.onPress();await wait();
assert.equal(calls.filter(x=>x.action==='update').length,1);
assert.equal(button(render(),'Pause').props.disabled,false);
assert.match(alerts.at(-1)[0],/Could not confirm journey change/);
statusDown=false;
button(render(),'Pause').props.onPress();await wait();
assert.equal(button(render(),'Resume').props.disabled,false);
assert.equal(calls.filter(x=>x.action==='update').length,2);
assert.deepEqual(calls.find(x=>x.action==='update').filters,
 {id:first,tradesperson_id:'owner',status:'open',updated_at:'2026-12-04T00:00:00Z'});
stopsDown=true;refresh();await wait();
assert.match(text(render()),/Accepted stops unavailable/);
assert.doesNotMatch(text(render()),/0\/1 accepted extra visits/);
console.log('Route planner screen checks passed: authenticated read retry, unavailable stops, exact-address guard, stable publish replay and verified status transitions.');

stopsDown=false;acceptedFixture=true;refresh();await wait();await wait();
button(render(),'Calculate road journey').props.onPress();await wait();
assert.equal(providerCalls,1);assert.match(text(render()),/What if traffic takes longer/);
assert.match(text(render()),/12 extra driving minutes/);
button(render(),'Journey slowdown 0 percent').props.onPress();
assert.match(text(render()),/0 extra driving minutes/);assert.equal(providerCalls,1);
for(const [label,val] of [['Vehicle miles per imperial gallon','30'],['Fuel price per litre','1.50'],['Non-fuel cost per mile','0.15'],['Known road charges','3']])find(render(),x=>x.type==='TextInput'&&x.props.accessibilityLabel===label).props.onChangeText(val);
assert.match(text(render()),/14\.32 before time value/);assert.equal(providerCalls,1);
console.log('Native route review: actual stress/cost controls change estimates without re-requesting routes; complete entered vehicle/road costs.');
