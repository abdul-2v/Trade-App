import loadToolInterface from './load-tool-interface.cjs';
/* Actual Working Hours screen: isolated partial schedule, real deadline, mocked DB. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import ts from 'typescript';
const root=process.env.TRADARR_NATIVE_QA_ROOT||fileURLToPath(new URL('..',import.meta.url));
const load=path=>import(pathToFileURL(resolve(root,path)));
const [weekly,confirmed,deadline]=await Promise.all(['weeklyHours','confirmedWrite','requestDeadline'].map(x=>load('lib/'+x+'.mjs')));
const userid='fixture-tradesperson';
let persisted=[
 {weekday:1,enabled:true,start_local:'09:00:00',end_local:'16:00:00'},
 {weekday:3,enabled:true,start_local:'10:00:00',end_local:'14:30:00'}
];
let failRead=true, reads=0, writes=0, acknowledged=false, swipe;
const alerts=[],captured=[];
const client={auth:{async getUser(){return {data:{user:{id:userid}},error:null};}},from(table){
 assert.equal(table,'trade_working_hours');let owner,body;
 const chain={
  select(columns){assert.equal(columns,'weekday,enabled,start_local,end_local');return chain;},
  eq(k,v){assert.equal(k,'tradesperson_id');owner=v;return chain;},
  upsert(payload,{onConflict}){assert.equal(onConflict,'tradesperson_id,weekday');body=payload;return chain;},
  then(ok,bad){
   if(body){writes++;captured.push(body);assert.ok(body.every(row=>row.tradesperson_id===userid));assert.equal(body.length,2);
    persisted=[...persisted.filter(row=>!body.some(d=>d.weekday===row.weekday)),...body.map(row=>({...row,start_local:row.start_local+':00',end_local:row.end_local+':00'}))];
    // The DB commits but the SDK transport never settles; real shortened deadline below.
    return new Promise(()=>{}).then(ok,bad);
   }
   reads++;assert.equal(owner,userid);
   const reply=failRead?{data:null,error:{message:'fixture read unavailable'}}:{data:structuredClone(persisted),error:null};
   if(writes)acknowledged=true;
   return Promise.resolve(reply).then(ok,bad);
  }
 };
 return chain;
}};
const icons=new Proxy({}, {get:(_,x)=>String(x)});
const stack=[],effects=[];let pointer=0;
const React={
 createElement:(type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)}),
 useState(initial){const i=pointer++;if(!(i in stack))stack[i]=typeof initial==='function'?initial():initial;return [stack[i],v=>{stack[i]=typeof v==='function'?v(stack[i]):v;}];},
 useCallback(fn,deps){const i=pointer++,prev=stack[i];if(!prev||deps.some((d,j)=>d!==prev[1][j]))stack[i]=[fn,deps];return stack[i][0];},
 useEffect(fn,deps){const i=pointer++,prev=stack[i];if(!prev||deps.some((d,j)=>d!==prev[0][j]))effects.push(()=>{prev?.[1]?.();stack[i]=[deps,fn()];});},
 useRef(initial){const i=pointer++;return stack[i]??(stack[i]={current:initial});}
};
const rn=Object.fromEntries(['ActivityIndicator','ScrollView','Switch','Text','TextInput','View'].map(x=>[x,x]));
Object.assign(rn,{StyleSheet:{create:x=>x,hairlineWidth:1},Alert:{alert:(...args)=>alerts.push(args)}});
const modules={react:{...React,default:React,__esModule:true},'react-native':rn,'lucide-react-native':icons,
 './Motion':{MotionPressable:'MotionPressable'},'./lib/supabase':{supabase:client},'./lib/confirmedWrite.mjs':confirmed,
 './lib/requestDeadline.mjs':{withRequestDeadline:(work,ms,message)=>deadline.withRequestDeadline(work,ms===15000?20:100,message)},
 './lib/weeklyHours.mjs':weekly,'./SwipeNavigation':{useSwipeActions(actions){swipe=actions;}},
 './PhoneLayout':{usePhoneViewport:()=>({width:320,fontScale:1.3})},'./theme':{theme:{colors:icons}}};
modules['./ToolInterface']=loadToolInterface(modules,root);
const js=ts.transpileModule(fs.readFileSync(resolve(root,'TradeWorkingHoursScreen.tsx'),'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}
}).outputText;
const exports={};new Function('exports','require',js)(exports,name=>{assert.ok(name in modules,name);return modules[name];});
const leaveGuard={current:null};let left=0;
const flat=n=>n?.children?[n,...n.children.flatMap(flat)]:[];
const ui=()=>{pointer=0;const tree=exports.default({goBack:()=>left++,leaveGuard});effects.splice(0).forEach(fn=>fn());return flat(tree);};
const at=label=>ui().find(x=>x.props.accessibilityLabel===label)?.props;
const press=label=>{const p=at(label);assert.ok(p?.onPress,label);p.onPress();};
const update=(label,value)=>at(label).onChangeText(value);
const toggle=(label,value)=>at(label+' availability').onValueChange(value);
const text=()=>ui().flatMap(x=>x.children.filter(c=>typeof c==='string'||typeof c==='number')).join(' ');
const wait=(ms=0)=>new Promise(ok=>setTimeout(ok,ms));

ui();await wait();
assert.match(text(),/Editing stays locked/);assert.equal(at('Save working hours'),undefined);
assert.equal(at('Monday availability'),undefined);assert.equal(reads,1);
failRead=false;press('Retry loading working hours');await wait();
assert.equal(at('Monday availability').value,true);
assert.equal(at('Wednesday availability').value,true);
for(const day of ['Tuesday','Thursday','Friday','Saturday','Sunday'])assert.equal(at(day+' availability').value,false);
assert.equal(at('Save working hours').disabled,true,'a clean persisted sheet is not saveable');
press('Edit Monday hours');update('Monday opening time','09:15');update('Monday closing time','16:30');
press('Copy Monday hours to other open days');assert.match(text(),/Copied 09:15–16:30/);
press('Edit Wednesday hours');assert.equal(at('Wednesday closing time').value,'16:30');
update('Wednesday closing time','25:00');assert.equal(at('Save working hours').disabled,true);
toggle('Wednesday',false);assert.equal(at('Save working hours').disabled,false);
assert.equal(at('Tuesday availability').value,false,'copy must not open closed days');
swipe.back();assert.equal(left,0);assert.equal(alerts.at(-1)[0],'Discard working hours changes?');
assert.equal(alerts.at(-1)[2][0].text,'Keep editing');
leaveGuard.current(()=>left++);assert.equal(left,0);assert.equal(alerts.at(-1)[0],'Discard working hours changes?');
persisted.push({weekday:5,enabled:true,start_local:'12:00:00',end_local:'15:00:00'});
const action=at('Save working hours').onPress;action();action();
assert.equal(at('Save working hours').accessibilityState.busy,true);
leaveGuard.current(()=>left++);assert.equal(left,0);assert.equal(alerts.at(-1)[0],'Saving working hours');
await wait(40);
assert.equal(writes,1);assert.equal(reads,4);assert.equal(acknowledged,true);
const row=day=>captured[0].find(r=>r.weekday===day);
assert.deepEqual([row(1).start_local,row(1).end_local,row(1).enabled],['09:15','16:30',true]);
assert.deepEqual([row(3).start_local,row(3).end_local,row(3).enabled],['10:00','14:30',false],'closed invalid draft restores its own valid baseline');
assert.equal(row(2),undefined);assert.equal(row(5),undefined);assert.equal(at('Friday availability').value,true,'concurrent unrelated day preserved');
assert.match(text(),/Working hours saved/);assert.equal(at('Save working hours').disabled,true);
leaveGuard.current(()=>left++);assert.equal(left,1);
console.log('PASS actual Working Hours controls load/retry lock, partial schedule, copy, validation, closed baseline, timed-out commit reconciliation, duplicate lock and leave guard');

press('Edit Monday hours');update('Monday opening time','10:00');persisted=persisted.map(r=>r.weekday===1?{...r,start_local:'11:00:00'}:r);at('Save working hours').onPress();await wait(40);assert.equal(writes,1);assert.match(text(),/Hours changed on another device for Monday/);console.log('PASS same-day conflict blocks stale overwrite; unrelated Friday preserved');
