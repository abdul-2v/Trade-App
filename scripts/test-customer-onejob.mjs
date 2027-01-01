import loadToolWorkspace from './load-tool-workspace.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import * as confirmedWrite from '../lib/confirmedWrite.mjs';
import * as requestDeadline from '../lib/requestDeadline.mjs';

const compile=(path,load)=>{
 const exported={};
 const {outputText}=ts.transpileModule(fs.readFileSync(new URL('../'+path,import.meta.url),'utf8'),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}
 });
 new Function('exports','require',outputText)(exported,load);
 return exported;
};

const domain=compile('lib/customerOneJob.ts',()=>{throw Error('unexpected helper import');});
assert.equal(domain.stageDateLabel('29/02/2027'),'');
assert.equal(domain.stageDateLabel('29/02/2028'),'29/02/2028');
assert.equal(domain.stageDateLabel('31/04/2028'),'');
const planning=domain.oneJobScheduleInsights([{id:'a',task:'Preparation',status:'planned',targetDate:'03/01/2027'},{id:'b',task:'Fit',status:'requested',targetDate:'01/01/2027'},{id:'c',task:'Done',status:'done',targetDate:'01/12/2026'},{id:'d',task:'Undated',status:'booked'}],new Date('2027-01-02T00:00:00Z'));assert.deepEqual(planning.overdue.map(x=>x.id),['b']);assert.deepEqual(planning.undated.map(x=>x.id),['d']);assert.equal(planning.orderConflicts.length,1);assert.equal(planning.earliest.id,'b');assert.equal(planning.requested,1);assert.equal(planning.booked,1);
let saved=null,offline=false,authFailure=false,dropAck=false,failReceipts=false;
const writes=[], reads=[], alerts=[], map=[];
const users={id:'customer-A'};
const supabase={
 auth:{async getUser(){if(authFailure)throw Error('fixture server unreachable');return {data:{user:users}};}},
 from(table){
  assert.equal(table,'customer_onejob_projects');
  let operation='read',payload;
  const filters={};
  const exec=async()=>{
   if(operation==='read'){
    reads.push(filters);
    if(filters.id&&failReceipts)throw Error('fixture receipt unreachable');
    const matches=saved&&Object.keys(filters).every(key=>filters[key]===saved[key]);
    return {data:filters.id?(matches?structuredClone(saved):null):(matches?[structuredClone(saved)]:[])};
   }
   writes.push({operation,filters,payload});
   if(offline)throw Error('fixture server unreachable');
   if(operation==='insert'){
    assert.equal(payload.customer_id,users.id);
    assert.match(payload.id,/^[\da-f-]{36}$/i);
    if(saved?.id===payload.id)return {error:{code:'23505'}};
    saved={...structuredClone(payload),updated_at:'2026-12-04T19:10:00Z'};
    if(dropAck)throw Error('fixture dropped acknowledgement');
    return {data:structuredClone(saved)};
   }
   if(!saved||Object.keys(filters).some(k=>filters[k]!==saved[k]))return {data:null};
   if(operation==='update'){
    saved={...saved,...structuredClone(payload)};
    if(dropAck)throw Error('fixture dropped acknowledgement');
    return {data:structuredClone(saved)};
   }
   saved=null;return {data:{id:filters.id}};
  };
  const chain={select(){return chain;},eq(k,v){filters[k]=v;return chain;},order(){return chain;},limit(){return chain;},
   insert(x){operation='insert';payload=x;return chain;},update(x){operation='update';payload=x;return chain;},delete(){operation='delete';return chain;},
   single:exec,maybeSingle:exec,then:(resolve,reject)=>exec().then(resolve,reject)};
  return chain;
 }
};
function mount(){
 let slot=0,leaves=0;
 const hooks=[],effects=[];
 const guard={current:null};
 const React={
  createElement(type,props,...children){return {type,props:props||{},children:children.flat(Infinity)};},
  useState(initial){
   const i=slot++;if(!(i in hooks))hooks[i]=typeof initial==='function'?initial():initial;
   return [hooks[i],value=>{hooks[i]=typeof value==='function'?value(hooks[i]):value;}];
  },
  useRef(initial){const i=slot++;return hooks[i]??(hooks[i]={current:initial});},
  useEffect(effect,deps){
   const i=slot++,old=hooks[i];if(old&&deps.every((value,j)=>value===old.deps[j]))return;
   effects.push(()=>{old?.clean?.();hooks[i]={deps,clean:effect()};});
  }
 };
 const deps={
  react:{__esModule:true,default:React,...React},'react-native':new Proxy({
   StyleSheet:{create:s=>s},Alert:{alert:(...a)=>alerts.push(a)}
  },{get:(o,k)=>o[k]??String(k)}),
  'lucide-react-native':new Proxy({},{get:(_,k)=>String(k)}),'./Motion':{MotionPressable:'MotionPressable'},'./lib/supabase':{supabase},
  './theme':{theme:{colors:{},shadow:{}}},'./lib/customerOneJob':domain,'./lib/confirmedWrite.mjs':confirmedWrite,'./lib/requestDeadline.mjs':requestDeadline
 };
 deps['./ToolWorkspaceSummary']=loadToolWorkspace(deps);
 const screen=compile('CustomerOneJobScreen.tsx',name=>{assert.ok(name in deps,name);return deps[name];}).default;
 const all=n=>!n?.children?[]:typeof n.type==='function'?all(n.type(n.props)):[n,...n.children.flatMap(all)];
 const render=()=>{slot=0;const root=screen({goBack:()=>leaves++,onFindTrade:(...args)=>map.push(args),leaveGuard:guard});effects.splice(0).forEach(fn=>fn());return all(root);};
 const control=(label)=>{const hit=render().find(n=>n.props.accessibilityLabel===label);assert.ok(hit,'Expected control: '+label);return hit.props;};
 return {render,control,press(label){const props=control(label);assert.notEqual(props.disabled,true);return props.onPress();},
  type(label,value){const props=control(label);assert.equal(props.editable,true);props.onChangeText(value);},
  text(){return render().flatMap(n=>n.children.filter(c=>['string','number'].includes(typeof c))).join(' ');},guard,leaves:()=>leaves};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const enter=async()=>{const page=mount();page.render();await flush();return page;};
const answer=(text)=>{const action=alerts.at(-1)[2].find(x=>x.text===text);assert.ok(action,'Expected dialog action: '+text);return action.onPress?.();};
authFailure=true;
const page=await enter();
assert.match(page.text(),/Check your connection/);
authFailure=false;
page.press('Retry loading projects');page.render();await flush();
assert.deepEqual(reads.at(-1),{customer_id:'customer-A'});
page.press('Plan a multi-trade project');
page.press('Bathroom refurbishment');
page.type('Property address (optional)','Private property address');
page.type('Private project brief (optional)','Private budget and supplier notes');
page.press('Kitchen renovation');
assert.equal(alerts.at(-1)[0],'Replace the title and stages?');
assert.equal(page.control('Project name').value,'Bathroom refurbishment');
page.press('Edit stage 2');
page.type('Stage task','Review electrical plan');
page.type('Private stage note (optional)','Await tiles');
page.type('Target date (DD/MM/YYYY, optional)','31/02/2027');
page.press('Move stage up');
await page.press('Save project plan');
assert.match(page.text(),/Enter a real date.*stage 1/);
assert.equal(writes.length,0);
page.type('Target date (DD/MM/YYYY, optional)','24/02/2027');
page.guard.current(()=>{throw Error('unsafe external leave');});
assert.equal(alerts.at(-1)[0],'Discard unsaved changes?');
offline=true;
await page.press('Save project plan');
assert.match(page.text(),/Your edits are still here/);
assert.equal(page.control('Private stage note (optional)').value,'Await tiles');
offline=false;
dropAck=true;failReceipts=true;
const writable=page.control('Save project plan').onPress;
await Promise.all([writable(),writable()]);
assert.equal(writes.length,2,'double tap starts one write');
assert.match(page.text(),/Your edits are still here/);
const savedId=saved.id;
dropAck=false;failReceipts=false;
await page.press('Save project plan');
assert.equal(writes.length,3,'retry checks the same draft after losing its first receipt');
assert.deepEqual(writes.slice(0,3).map(entry=>entry.payload.id),[savedId,savedId,savedId]);
assert.deepEqual(reads.at(-1),{id:savedId,customer_id:'customer-A'});
assert.equal(saved.stages[0].task,'Review electrical plan');
assert.equal(saved.stages[0].note,'Await tiles');
assert.match(page.text(),/Next step/);assert.match(page.text(),/Schedule attention/);assert.match(page.text(),/Earliest open target: +Review electrical plan/);
assert.deepEqual(page.control('Project progress').accessibilityValue,{min:0,max:3,now:0});
page.press('Find trade for next stage');
assert.deepEqual(map,[['Electrician','Review electrical plan']]);
assert.equal(writes.length,3,'opening map does not write a request');
assert.equal(saved.stages[0].status,'planned');

const resumed=await enter();
resumed.press('Open project Bathroom refurbishment');
resumed.press('Update Review electrical plan');
assert.equal(resumed.control('Target date (DD/MM/YYYY, optional)').value,'24/02/2027');
resumed.press('Booked (manual)');
dropAck=true;
await resumed.press('Save project plan');
dropAck=false;
assert.deepEqual(reads.at(-1),{id:savedId,customer_id:'customer-A'});
assert.equal(saved.stages[0].status,'booked');
assert.equal(writes.at(-1).filters.customer_id,'customer-A');
assert.equal(writes.at(-1).filters.id,savedId);
assert.ok(writes.at(-1).filters.updated_at);
assert.match(resumed.text(),/Check the appointment details/);

resumed.press('Update Review electrical plan');
resumed.press('Completed (manual)');
saved={...saved,title:'Edited somewhere else',updated_at:'2026-12-05T12:00:00Z'};
await resumed.press('Save project plan');
assert.match(resumed.text(),/Your edits are still here/);
assert.equal(resumed.control('Completed (manual)').accessibilityState.checked,true);
assert.equal(saved.stages[0].status,'booked');
resumed.press('Load latest project');answer('Discard changes');resumed.render();await flush();
assert.match(resumed.text(),/Edited somewhere else/);
resumed.press('Delete project');
await answer('Delete');
assert.equal(saved,null);
assert.match(resumed.text(),/No multi-trade projects yet/);
console.log('PASS OneJob controls: retry, templates, date validation, stage order, save/reopen, private map handoff, manual status, lost create/update confirmations, stale write protection and deletion');
