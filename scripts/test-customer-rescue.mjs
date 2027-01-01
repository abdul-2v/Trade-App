import loadToolWorkspace from './load-tool-workspace.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as writes from '../lib/confirmedWrite.mjs';
import * as rescueMatch from '../lib/rescueMatch.mjs';

const hooks=[],effects=[];
let index=0;
const React={
 createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
 useState(initial){const i=index++;if(!(i in hooks))hooks[i]=initial;return [hooks[i],value=>{hooks[i]=typeof value==='function'?value(hooks[i]):value;}];},
 useRef(initial){const i=index++;if(!(i in hooks))hooks[i]={current:initial};return hooks[i];},
 useEffect(fn,deps){const i=index++;if(!(i in hooks)){hooks[i]=deps;effects.push(fn);}},
};
const alerts=[],calls=[],ready=[];
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const normal={id:'shared-id',trade:'Plumber',issue:'Normal description',status:'cancelled',created_at:'2026-12-03T00:00:00Z'};
const urgent={id:'shared-id',trade:'Electrician',issue:'Urgent description',status:'expired',created_at:'2026-12-04T00:00:00Z'};
let authOwner='customer',authListener;let authThrows=true,urgentThrows=true,normalOpen=false,detailThrows=false,similarOpen=false;
function from(table){
 const call={table,filters:{}};
 const response=async single=>{
  calls.push(call);
  if(!single&&table==='urgent_requests'&&urgentThrows)throw Error('urgent history offline');
  if(!single&&call.filters.trade&&similarOpen)return {data:table==='jobs'?[{id:'other',trade:'Electrician',issue:'  LATEST  urgent DESCRIPTION ',status:'accepted'}]:[],error:null};
  if(single&&detailThrows)throw Error('status offline');
  const row=table==='jobs'?{...normal,status:normalOpen&&single?'accepted':normal.status}:{...urgent,issue:single?'Latest urgent description':urgent.issue};
  return {data:single?row:[row],error:null};
 };
 const api={
  select(){return api;},eq(k,v){call.filters[k]=v;return api;},in(k,v){call.filters[k]=v;return api;},
  order(){return api;},limit(){return api;},maybeSingle:()=>response(true),then(a,b){return response(false).then(a,b);},
 };
 return api;
}
const ui=Object.fromEntries(['ActivityIndicator','RefreshControl','ScrollView','Text','View'].map(n=>[n,n]));
Object.assign(ui,{StyleSheet:{create:styles=>styles},Alert:{alert:(...args)=>alerts.push(args)}});
const deps={
 react:React,'react-native':ui,'lucide-react-native':new Proxy({},{get:(_,key)=>String(key)}),'./Motion':{MotionPressable:'Button'},
 './theme':{theme:{colors:{}}},'./lib/confirmedWrite.mjs':writes,'./lib/rescueMatch.mjs':rescueMatch,'./lib/supabase':{supabase:{
  auth:{async getUser(){if(authThrows)throw Error('offline');return {data:{user:{id:authOwner}},error:null};},onAuthStateChange(fn){authListener=fn;return {data:{subscription:{unsubscribe(){}}}};}},from,
 }},
};
deps['./ToolWorkspaceSummary']=loadToolWorkspace(deps);
const input=fs.readFileSync(new URL('../CustomerRescueScreen.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(input,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
const context={exports:{},require:path=>{assert.ok(path in deps,path);return deps[path];}};
vm.runInNewContext(compiled,context);
const goBack=()=>{},onRetry=(...args)=>ready.push(args);
function render(){index=0;const tree=context.exports.default({goBack,onRetry});while(effects.length)effects.shift()();return tree;}
function* nodes(tree){if(!tree||typeof tree!=='object')return;yield tree;for(const c of tree.children)yield* nodes(c);}
const text=n=>typeof n==='string'||typeof n==='number'?String(n):n?.children?.map(text).join('')||'';
const find=(n,check)=>{const node=[...nodes(n)].find(check);assert.ok(node,'Missing control in '+text(n));return node;};
const button=(n,label)=>find(n,x=>x.type==='Button'&&(text(x)===label||x.props.accessibilityLabel===label));

render();await tick();
assert.match(text(render()),/Reconnect/);
assert.doesNotMatch(text(render()),/No cancelled requests/);

authThrows=false;
button(render(),'Try again').props.onPress();await tick();
assert.match(text(render()),/Could not load urgent requests/);
button(render(),'Rescue Normal description').props.onPress();
normalOpen=true;
button(render(),'Find a replacement').props.onPress();
alerts.at(-1)[2].at(-1).onPress();await tick();
assert.match(alerts.at(-1)[0],/no longer closed/);
assert.equal(ready.length,0);

urgentThrows=false;
button(render(),'Try again').props.onPress();await tick();
button(render(),'Rescue Urgent description').props.onPress();
detailThrows=true;
button(render(),'Request urgent help').props.onPress();
alerts.at(-1)[2].at(-1).onPress();await tick();
assert.match(alerts.at(-1)[0],/Could not check the original/);
assert.equal(button(render(),'Request urgent help').props.disabled,false);
assert.equal(ready.length,0);

detailThrows=false;similarOpen=true;
button(render(),'Request urgent help').props.onPress();
const continuePressed=alerts.at(-1)[2].at(-1);
continuePressed.onPress();continuePressed.onPress();await tick();assert.match(alerts.at(-1)[0],/Similar request already open/);assert.equal(ready.length,0);const proceed=alerts.at(-1)[2].at(-1);proceed.onPress();proceed.onPress();await tick();
assert.deepEqual(ready,[['Electrician','Latest urgent description',true]]);
assert.equal(calls.filter(x=>x.table==='urgent_requests'&&x.filters.id==='shared-id').length,3);
assert.equal(calls.at(-1).filters.customer_id,'customer');
console.log('Rescue checks passed: retryable partial read, colliding table IDs, original-status recheck, consent, transport retry, and one unposted handoff.');

authOwner='customer-B';authListener('SIGNED_IN',{user:{id:authOwner}});assert.doesNotMatch(text(render()),/Urgent description|Normal description/);assert.match(text(render()),/Your account changed/);await import('./test-rescue-match.mjs');
