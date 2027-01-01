import loadToolWorkspace from './load-tool-workspace.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as materials from '../lib/smartMaterials.mjs';
import * as profit from '../lib/nativeProfitTools.mjs';

// Exercise the actual Tools screen's user handlers without native rendering or Supabase.
const hooks=[],effects=[];
let slot=0;
const react={
 createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
 useState(initial){const i=slot++;if(!(i in hooks))hooks[i]=initial;return [hooks[i],next=>{hooks[i]=typeof next==='function'?next(hooks[i]):next;}];},
 useRef(initial){const i=slot++;if(!(i in hooks))hooks[i]={current:initial};return hooks[i];},
 useEffect(fn,deps){const i=slot++;if(!hooks[i]||deps.some((dep,j)=>dep!==hooks[i][j])){hooks[i]=deps;effects.push(fn);}},
 useMemo(fn){slot++;return fn();},
};
const alerts=[],shared=[],requests=[];
const kit={id:'kit-1',name:'Kitchen fit',tradesperson_id:'trader',job_address:'Private location',updated_at:'2026-12-04T00:00:00.000Z',items:[{id:'item-1',name:'Kitchen handles',qty:4,unit:'each',unit_cost:5,merchant:'Hardware shop',done:false}]};
let stored=null, failNextUpdate=false;
function query(table){
 const log={table,filter:{},action:'read'};
 const response=async()=>{
  requests.push(log);
  if(table==='jobs')return {data:[{id:'job-1',issue:'Kitchen fit',location_label:'Leicester'}],error:null};
  if(table==='trade_quotes')return {data:[{id:'q1',title:'Kitchen quote',quote_no:7,items:[{kind:'material',description:'Kitchen handles',quantity:4}]}],error:null};
  if(log.action==='create'){stored={...kit,...log.payload};return {data:stored,error:null};}
  if(log.action==='update'){
   if(failNextUpdate){failNextUpdate=false;throw Error('mock offline');}
   if(log.filter.updated_at!==stored.updated_at)return {data:null,error:null};
   stored={...stored,...log.payload};return {data:stored,error:null};
  }
  return {data:log.filter.id||log.filter.source_quote_id?stored:stored?[stored]:[],error:null};
 };
 const api={
  select(){return api;},eq(key,value){log.filter[key]=value;return api;},in(key,value){log.filter[key]=value;return api;},
  order(){return api;},limit(){return api;},
  insert(payload){log.action='create';log.payload=payload;return api;},
  update(payload){log.action='update';log.payload=payload;return api;},
  single:response,maybeSingle:response,then(resolve,reject){return response().then(resolve,reject);},
 };
 return api;
}
const reactNative=new Proxy({
 useWindowDimensions:()=>({width:320,fontScale:1.35}),StyleSheet:{create:styles=>styles},
 Alert:{alert:(...args)=>alerts.push(args)},Share:{share:async msg=>{shared.push(msg);}},
},{get:(o,k)=>o[k]??String(k)});
const icons=new Proxy({},{get:(_,key)=>String(key)});
const args={
 'react':react,'react-native':reactNative,'lucide-react-native':icons,
 './PhoneLayout':{ModalSafeArea:'ModalSafeArea'},'./SwipeNavigation':{useSwipeActions(){}},
 './lib/supabase':{supabase:{auth:{getUser:async()=>({data:{user:{id:'trader'}}})},from:query}},
 './theme':{theme:{colors:{},font:{},shadow:{}}},'./SavedWorkLibrary':{DocumentPresetBar:'DocumentPresetBar'},
 './lib/smartMaterials.mjs':materials,'./lib/nativeProfitTools.mjs':profit,'./lib/workspaceSync':{watchWorkspace:()=>()=>{}},
};
args['./ToolWorkspaceSummary']=loadToolWorkspace(args);
const source=fs.readFileSync(new URL('../TradeMaterialsScreen.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}}).outputText;
const context={exports:{},require:(path)=>{assert.ok(path in args,`Unexpected dependency: ${path}`);return args[path];}};
vm.runInNewContext(compiled,context);
const screen=context.exports.default;
const goBack=()=>{},openMerchants=()=>{navigation.push('merchants')},openProfit=()=>{navigation.push('profit')},navigation=[];
const nextTick=()=>new Promise(resolve=>setImmediate(resolve));
function render(){slot=0;const tree=screen({goBack,openMerchants,openProfit});while(effects.length)effects.shift()();return tree;}
function* nodes(tree){if(!tree||typeof tree!=='object')return;yield tree;for(const child of tree.children)yield* nodes(child);}
const text=tree=>tree==null||typeof tree==='boolean'?'':typeof tree!=='object'?String(tree):tree.children.map(text).join('');
function button(tree,label){
 const hit=[...nodes(tree)].find(node=>node.type==='Pressable'&&(node.props.accessibilityLabel===label||text(node)===label));
 assert.ok(hit,'Expected button: '+label);return hit;
}

render();await nextTick();
let tree=render();
button(tree,'From my jobs').props.onPress();await nextTick();
tree=render();
const jobQuery=requests.find(r=>r.table==='jobs');
assert.equal(jobQuery.filter.accepted_tradesperson_id,'trader');
assert.ok(jobQuery.filter.status.includes('accepted'));
button(tree,'Kitchen fitLeicester · copy job details to a new list').props.onPress();
tree=render();
assert.ok([...nodes(tree)].some(n=>n.type==='TextInput'&&n.props.value==='Kitchen fit'));
assert.ok([...nodes(tree)].some(n=>n.type==='TextInput'&&n.props.value==='Leicester'));

button(tree,'From quote').props.onPress();await nextTick();
tree=render();
button(tree,'Kitchen quoteQuote 7 · quantities only').props.onPress();
tree=render();
button(tree,'Build smart list').props.onPress();await nextTick();
assert.equal(requests.find(r=>r.action==='create').payload.source_quote_id,'q1');
assert.equal(stored.items[0].price_known,false);
assert.equal(stored.items[0].quantity_confirmed,false);

tree=render();
button(tree,'Share shopping list by supplier').props.onPress();await nextTick();
assert.match(shared[0].message,/Kitchen handles \(confirm quantity\)/);
assert.doesNotMatch(shared[0].message,/Private location|Leicester/);
button(tree,'Find nearby merchants').props.onPress();
button(tree,'Record actual costs in Job Profit').props.onPress();
assert.deepEqual(navigation,['merchants','profit']);
const check=button(tree,'Mark Kitchen handles as bought');
failNextUpdate=true;
check.props.onPress();check.props.onPress();await nextTick();
assert.equal(requests.filter(r=>r.action==='update').length,1);
assert.match(alerts.at(-1)[1],/mock offline/);
tree=render();
button(tree,'Mark Kitchen handles as bought').props.onPress();await nextTick();
assert.equal(requests.filter(r=>r.action==='update').length,2);
assert.ok(stored.items[0].done);
assert.equal(button(render(),'Mark Kitchen handles as needed').props.accessibilityState.checked,true);
const progress=[...nodes(render())].find(n=>n.props?.accessibilityLabel==='Materials ready');
assert.ok(progress);assert.equal(progress.props.accessibilityValue.now,1);
// An already-open older revision must not overwrite newer data.
const fetchedRevision=stored.updated_at;
stored={...stored,updated_at:materials.nextMaterialRevision(fetchedRevision),items:[{...stored.items[0],qty:6}]};
button(render(),'Mark Kitchen handles as needed').props.onPress();await nextTick();
assert.equal(requests.filter(r=>r.action==='update').at(-1).filter.updated_at,fetchedRevision);
assert.equal(stored.items[0].done,true);
assert.match(alerts.at(-1)[1],/latest version is loaded/);
assert.ok([...nodes(render())].some(n=>n.type==='Text'&&text(n).startsWith('6 each')));

// Importing the same quote opens its existing kit instead of creating another.
button(render(),'Back').props.onPress();
button(render(),'From quote').props.onPress();await nextTick();
button(render(),'Kitchen quoteQuote 7 · quantities only').props.onPress();
assert.equal(requests.filter(r=>r.action==='create').length,1);
assert.ok(button(render(),'Mark Kitchen handles as needed'));
console.log('Materials planner screen interaction checks passed (mock Supabase, narrow/high-font viewport)');
// Explicit pack conversion from a measured quantity and unit.
const setField=(label,value)=>{const input=[...nodes(render())].find(n=>typeof n.type==='function'&&n.props.label===label);assert.ok(input,label);input.props.set(value);};
button(render(),'Add a part').props.onPress();
setField('Part or material *','Floor tiles');setField('Quantity','10');
button(render(),'m²').props.onPress();
button(render(),'Calculate packs and allowance').props.onPress();
setField('Coverage per pack','2.4');setField('Extra allowance (%)','10');setField('Price per pack (£, optional)','19.95');
button(render(),'Use calculated pack count').props.onPress();
assert.ok([...nodes(render())].some(n=>typeof n.type==='function'&&n.props.label==='Quantity'&&n.props.value==='5'));
button(render(),'Add to checklist').props.onPress();await nextTick();
assert.equal(stored.items.at(-1).qty,5);assert.equal(stored.items.at(-1).unit,'pack');assert.equal(stored.items.at(-1).unit_cost,19.95);assert.match(stored.items.at(-1).name,/pack covers 2.4 m²/);
console.log('PASS actual pack conversion and stored purchase quantity');
