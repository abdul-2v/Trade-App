import loadToolWorkspace from './load-tool-workspace.cjs';
/* In-memory PostgREST transport exercises the rendered native checklist control. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=process.env.TRADARR_NATIVE_QA_ROOT||fileURLToPath(new URL('..',import.meta.url));
const materials=await import(pathToFileURL(resolve(root,'lib/smartMaterials.mjs')));
const profit=await import(pathToFileURL(resolve(root,'lib/nativeProfitTools.mjs')));
const alerts=[];
const rows=[{id:'kit',tradesperson_id:'fixture',name:'Fixture job',job_address:null,created_at:'2026-12-04T10:00:00Z',updated_at:'2026-12-04T10:00:00Z',
 items:[{id:'pipe',name:'Copper pipe',qty:1.5,unit:'metre',unit_cost:5.25,merchant:'Fixture',done:false,price_known:true,quantity_confirmed:true}]}];
let failure=null, writes=0, creates=0, lostCreate=true;
const writeFilters=[];
const supabase={
 auth:{getUser:async()=>({data:{user:{id:'fixture'}}})},
 from(table){
  const filters=[];let data, action;
  const chain={
   select(){return chain;},eq(key,value){filters.push([key,value]);return chain;},order(){return chain;},limit(){return chain;},
   update(next){action="update";data=next;return chain;},
   insert(next){action="insert";data=next;return chain;},
   single(){return chain.maybeSingle();},
   async maybeSingle(){
    if(!data)return {data:structuredClone(rows.find(row=>filters.every(([key,value])=>row[key]===value))??null),error:null};
    if(action==='insert'){
      creates++;const id=data.id||'generated-'+creates;
      if(rows.some(row=>row.id===id))return {data:null,error:{code:'23505'}};
      const row={...data,id,created_at:'2026-12-04T10:00:00Z',updated_at:'2026-12-04T10:00:00Z'};
      rows.push(row);if(lostCreate){lostCreate=false;throw Error('Commit succeeded; response lost');}
      return {data:structuredClone(row),error:null};
    }
    assert.equal(table,'trade_material_kits'); writes++;
    writeFilters.push(filters);
    await new Promise(resolve=>setImmediate(resolve));
    if(failure==='transport')throw Error('Network down');
    if(failure==='stale'){rows[0].updated_at='2026-12-04T10:02:00Z';return {data:null,error:null};}
    Object.assign(rows[0],data);return {data:structuredClone(rows[0]),error:null};
   },
   then(resolve,reject){return Promise.resolve({data:structuredClone(rows),error:null}).then(resolve,reject);}
  };
  return chain;
 }
};
const icons=new Proxy({}, {get:(_,k)=>String(k)});
const effects=[];
const state=[];
let index=0;
const runtime={
 createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
 useState(initial){
  const i=index++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;
  return [state[i],next=>{state[i]=typeof next==='function'?next(state[i]):next;}];
 },
 useMemo:factory=>factory(),
 useRef(initial){const i=index++;return state[i]??(state[i]={current:initial});},
 useEffect(effect,deps){const i=index++;if(!(i in state)){state[i]=deps;effects.push(effect);}}
};
const reactNative=Object.fromEntries(['ActivityIndicator','Modal','Pressable','ScrollView','Text','TextInput','View'].map(name=>[name,name]));
Object.assign(reactNative,{StyleSheet:{create:x=>x},useWindowDimensions:()=>({width:320,fontScale:1.2}),Alert:{alert:(...args)=>alerts.push(args)}});
const exp={};
const compiled=ts.transpileModule(fs.readFileSync(resolve(root,'TradeMaterialsScreen.tsx'),'utf8'),{
 compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
}).outputText;
const modules={
 './PhoneLayout':{ModalSafeArea:'ModalSafeArea'},'./SwipeNavigation':{useSwipeActions(){}},
 react:{...runtime,__esModule:true,default:runtime},'react-native':reactNative,'lucide-react-native':icons,
 './lib/supabase':{supabase},'./theme':{theme:{colors:icons,font:icons}},'./SavedWorkLibrary':{DocumentPresetBar:'DocumentPresetBar'},
 './lib/smartMaterials.mjs':materials,'./lib/nativeProfitTools.mjs':profit,'./lib/workspaceSync':{watchWorkspace:()=>()=>{}}
};
modules['./ToolWorkspaceSummary']=loadToolWorkspace(modules,root);
new Function('exports','require',compiled)(exp,name=>{assert.ok(name in modules,'unexpected import '+name);return modules[name]});
const props={goBack(){},openMerchants(){},openProfit(){},initialKitId:process.env.TRADARR_QA_MATERIAL_CREATE?'':'kit'};
function render(){index=0;const tree=exp.default(props);effects.splice(0).forEach(effect=>effect());return tree;}
const all=node=>node?.children?[node,...node.children.flatMap(all)]:[];
const check=()=>{const item=all(render()).find(node=>node.props.accessibilityRole==='checkbox');assert.ok(item);return item;};
render();
await new Promise(resolve=>setImmediate(resolve));
if(process.env.TRADARR_QA_MATERIAL_CREATE){
 const fields=()=>all(render());
 const find=predicate=>{const match=fields().find(predicate);assert.ok(match);return match;};
 const build=()=>find(node=>typeof node.props.onPress==='function'&&all(node).some(child=>child.children.includes('Build smart list'))).props.onPress();
 find(n=>n.props.placeholder==='e.g. Radiator installation').props.onChangeText('Fixture radiator');
 build();await new Promise(resolve=>setImmediate(resolve));
 const notice=fields().some(n=>n.props.accessibilityRole==='alert');
 if(notice){build();await new Promise(resolve=>setImmediate(resolve));}
 assert.equal(rows.filter(r=>r.name==='Fixture radiator').length,1,'a manual list retry must not duplicate a committed list after a lost response');
 assert.equal(fields().some(n=>n.props.accessibilityRole==='alert'),false,'recovered list must not show a failure');
 console.log('PASS a manual materials list recovers after a post-commit lost response without duplicating');
 process.exit(0);
}
failure='transport';
const before=check();
assert.equal(before.props.accessibilityState.checked,false);
const lost=await Promise.allSettled([before.props.onPress(),before.props.onPress()]);
assert.equal(check().props.disabled,false,'a rejected request must release the busy control');
assert.equal(writes,1,'duplicate taps must start one request');
assert.ok(lost.every(x=>x.status==='fulfilled'),'network rejection handled inside the control');
assert.equal(check().props.accessibilityState.checked,false,'no success state without acknowledgment');
assert.ok(alerts.length>0,'the failed update should have actionable feedback');
failure='stale';
await check().props.onPress();
assert.equal(check().props.disabled,false);
assert.equal(check().props.accessibilityState.checked,false,'stale update does not overwrite the server snapshot');
assert.deepEqual(alerts.at(-1),['List changed','The latest version is loaded. Review it before trying again.']);
failure=null;
await check().props.onPress();
assert.equal(check().props.accessibilityState.checked,true,'confirmed save updates the checkbox');
assert.equal(rows[0].items[0].done,true);
assert.deepEqual(writeFilters.at(-1),[['id','kit'],['tradesperson_id','fixture'],['updated_at','2026-12-04T10:02:00Z']]);
console.log('PASS actual Materials checklist control unlocks/retries, prevents duplicate writes and preserves optimistic revision and owner scopes');
