/* Exercise the actual native planner with isolated in-memory device storage. */
import assert from 'node:assert/strict';
import loadToolInterface from './load-tool-interface.cjs';
import fs from 'node:fs';
import ts from 'typescript';
const root=new URL('../',import.meta.url);
const transpile=(path,req)=> {
 const script=ts.transpileModule(fs.readFileSync(new URL(path,root),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}
 }).outputText;
 const exports={};new Function('exports','require',script)(exports,req);
 return exports;
};
const domain=transpile('lib/customerPlanning.ts',()=>{throw Error('unexpected helper import');});
const rows=new Map();
let failSave=false, saveCalls=0,readWait=null;
const alerts=[], shares=[];
const fakeStorage={
 async getItem(key){if(readWait)await readWait;return rows.get(key)??null;},
 async setItem(key,value){saveCalls++;if(failSave)throw Error('fixture storage failure');rows.set(key,value);},
 async removeItem(key){rows.delete(key);}
};
const element=(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)});
const rn={ActivityIndicator:'ActivityIndicator',ScrollView:'ScrollView',Text:'Text',TextInput:'TextInput',View:'View',
 StyleSheet:{create:x=>x}, Alert:{alert:(...args)=>alerts.push(args)}, Share:{share:async value=>shares.push(value)}};
const icons=new Proxy({}, {get:(_,k)=>String(k)});
function mount({mode,userId}){
 const stack=[], effects=[];
 let pointer=0, left=0;
 const leaveGuard={current:null};
 const ctx={
  createElement:element,useRef(initial){const i=pointer++;return stack[i]??(stack[i]={current:initial});},
  useState(initial){
   const i=pointer++;
   if(!(i in stack))stack[i]=typeof initial==='function'?initial():initial;
   return [stack[i],next=>{stack[i]=typeof next==='function'?next(stack[i]):next;}];
  },
  useEffect(effect,deps){
   const i=pointer++,old=stack[i];
   if(old&&deps?.length===old.deps?.length&&deps.every((x,j)=>Object.is(x,old.deps[j])))return;
   effects.push(()=>{old?.cleanup?.();stack[i]={deps,cleanup:effect()};});
  }
 };
 const comp=transpile('CustomerPlanningScreen.tsx',name=>({
  react:{__esModule:true,default:ctx,...ctx},'react-native':rn,
  'expo-sqlite/kv-store':fakeStorage,'lucide-react-native':icons,'./Motion':{MotionPressable:'MotionPressable'},
  './theme':{theme:{colors:icons,font:icons}},'./ToolInterface':loadToolInterface({'./theme':{theme:{colors:icons,font:icons}}}),'./lib/customerPlanning':domain
 })[name]).default;
 function render(){
  pointer=0;
  const tree=comp({userId,mode,goBack:()=>left++,leaveGuard});
  effects.splice(0).forEach(fn=>fn());
  return tree;
 }
 const all=t=>t?.children?[t,...t.children.flatMap(all)]:[];
 const select=(label,pred=()=>true)=>{
  const item=all(render()).find(n=>n.props.accessibilityLabel===label&&pred(n));assert.ok(item,'visible '+label);return item;
 };
 return {render,select,leaveGuard,backCount:()=>left,switchAccount:(next)=>{userId=next;return render();},
  edit:(label,value)=>select(label).props.onChangeText(value),
  press:(label)=>select(label,n=>typeof n.props.onPress==='function').props.onPress(),
  text:()=>all(render()).flatMap(n=>n.children.filter(c=>['string','number'].includes(typeof c))).join(' ')};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const mk=async config=>{const view=mount(config);view.render();await flush();return view;};
const budget=await mk({mode:'budget',userId:'fixture-A'});
budget.edit('Project or job name','Kitchen');
budget.edit('Total budget in pounds','200');
budget.edit('New item','Parts');budget.press('Add item');
assert.match(budget.text(),/Partial forecast including reserve/);assert.match(budget.text(),/Unpriced open items: +Parts/);assert.doesNotMatch(budget.text(),/left against budget/);
budget.edit('Parts estimated','100.25');budget.edit('Parts paid','35.50');
assert.match(budget.text(),/What if the remaining costs increase/);assert.match(budget.text(),/\+ *10 *% remaining costs/);
assert.match(budget.text(),/£110\.28/);assert.match(budget.text(),/£35\.50/);
budget.edit('Parts paid','125.50');
assert.match(budget.text(),/£135\.53/,'over-estimate spend counts toward forecast');assert.match(budget.text(),/Costs above estimate/);
budget.edit('Parts paid','35.50');
budget.press('Mark Parts as settled');
assert.match(budget.text(),/£45\.53/,'settled cost is not projected again');
budget.press('Mark Parts as settled');
budget.edit('New item','Pending typed item');
await budget.press('Save plan');
assert.equal(alerts.at(-1)[0],'Item not added');
assert.equal(saveCalls,0);
budget.edit('New item','');
budget.press('Back to Discover');
assert.equal(budget.backCount(),0);
assert.equal(alerts.at(-1)[0],'Unsaved changes');
budget.edit('Parts estimated','-100');
assert.equal(budget.select('Save plan').props.disabled,true);
budget.edit('Parts estimated','100.25');
failSave=true;
await budget.press('Save plan');
assert.equal(alerts.at(-1)[0],'Could not save');
assert.match(budget.text(),/Unsaved changes/);
failSave=false;
const first=budget.select('Save plan').props.onPress;
await Promise.all([first(),first()]);
assert.equal(saveCalls,2,'retry plus earlier failure; rapid second submission is blocked');
assert.match(budget.text(),/Plans are separate/);
const reload=await mk({mode:'budget',userId:'fixture-A'});
assert.equal(reload.select('Project or job name').props.value,'Kitchen');
assert.equal(reload.select('Parts paid').props.value,'35.50');
const other=await mk({mode:'budget',userId:'fixture-B'});
assert.equal(other.select('Project or job name').props.value,'');
await reload.press('Share plan');
assert.match(shares.at(-1).message,/Kitchen\nBudget: £200\.00/);
// The same mounted component can receive a different account before an
// async device-store read has resolved. No old plan or stale action may leak.
const previousShare=reload.select('Share plan').props.onPress,previousSave=reload.select('Save plan').props.onPress;
reload.press('Reset this saved plan');const previousReset=alerts.at(-1)[2].find(x=>x.text==='Reset').onPress;
let releaseRead;readWait=new Promise(resolve=>{releaseRead=resolve;});
reload.switchAccount('fixture-B');
assert.doesNotMatch(reload.text(),/Kitchen|Parts/);
const before=shares.length,priorWrites=saveCalls;
await Promise.all([previousShare(),previousSave(),previousReset()]);
assert.equal(shares.length,before);assert.equal(saveCalls,priorWrites);
assert.equal(rows.get('tradarr:customer-planning:v1:fixture-A:budget')!==undefined,true);
releaseRead();readWait=null;await flush();
assert.equal(reload.select('Project or job name').props.value,'');
reload.edit('Total budget in pounds','0');reload.edit('New item','Unpaid work');reload.press('Add item');reload.edit('Unpaid work estimated','20');
assert.match(reload.text(),/Open items with no recorded spend/);assert.doesNotMatch(reload.text(),/over budget at this forecast/);
reload.edit('Unpaid work paid','0');assert.match(reload.text(),/£22\.00 over budget at this forecast/);

const snags=await mk({mode:'snags',userId:'fixture-A'});
snags.edit('New item','Leaking pipe');snags.press('Add item');
snags.edit('Snag location','Main bathroom');
snags.edit('Private snag note','Internal budget and access note');
snags.press('Mark snag as priority');
snags.edit('New item','Loose handle');snags.press('Add item');snags.press('Loose handle');
await snags.press('Share open snags');
assert.match(shares.at(-1).message,/\[Priority\] Leaking pipe \(Main bathroom\)/);
assert.doesNotMatch(shares.at(-1).message,/Loose handle|Internal budget/);
snags.press('Show open snags');
assert.doesNotMatch(snags.text(),/Loose handle/);
await snags.press('Save plan');
const snagsReload=await mk({mode:'snags',userId:'fixture-A'});
assert.equal(snagsReload.select('Leaking pipe').props.accessibilityState.checked,false);
assert.equal(snagsReload.select('Loose handle').props.accessibilityState.checked,true);
snagsReload.press('Edit snag Leaking pipe');
assert.equal(snagsReload.select('Private snag note').props.value,'Internal budget and access note');
assert.equal(snagsReload.select('Mark snag as priority').props.accessibilityState.checked,true);
snagsReload.press('Reset this saved plan');
await alerts.at(-1)[2].find(x=>x.text==='Reset').onPress();
assert.match(snagsReload.text(),/0 +\/ +0/);
assert.equal(rows.size,1,'resetting a snag list must not erase the budget');
const hire=await mk({mode:'hire',userId:'fixture-A'});assert.match(hire.text(),/Ask for a fixed, itemised written price/);
hire.press('Ask for evidence of appropriate insurance');
await hire.press('Save plan');
const hireReload=await mk({mode:'hire',userId:'fixture-A'});
assert.equal(hireReload.select('Ask for evidence of appropriate insurance').props.accessibilityState.checked,true);
console.log('PASS actual Budget, Hire and Snag controls with account/mode-isolated storage, pence, reset, sharing and failed/duplicate save handling');
