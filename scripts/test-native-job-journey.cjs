const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const React=require('react');
const {act,create}=require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT=true;
const compiled=new Map();
const callbacks=[];
const platform={OS:process.env.TRADARR_TEST_PLATFORM||'ios'};
let dimensions={width:320,height:568,fontScale:1.4};
const jsxFile=path=>{
 if(compiled.has(path))return compiled.get(path);
 const {outputText}=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}});
 const exports={};compiled.set(path,exports);
 const mocks={
  react:React,
  'react-native':new Proxy({StyleSheet:{create:s=>s},useWindowDimensions:()=>dimensions,Platform:platform,BackHandler:{addEventListener:()=>({remove(){}})}},{get:(item,key)=>item[key]??String(key)}),
  'react-native-safe-area-context':{SafeAreaProvider:'SafeAreaProvider',SafeAreaView:'SafeAreaView',initialWindowMetrics:{}},
  'lucide-react-native':new Proxy({},{get:(_,key)=>String(key)}),
 };
 new Function('exports','require',outputText)(exports,name=>{
  if(name in mocks)return mocks[name];
  assert.match(name,/^\.\/(NativeJobJourneyDemo|JobStageActions|lib\/jobStageTools|theme|App)$/);
  if(name==='./App'){callbacks.push('live');return {default:()=>null};}
  if(name==='./NativeJobJourneyDemo')callbacks.push('preview');
  return jsxFile(name+'.'+(/(Demo|Actions)$/.test(name)?'tsx':'ts'));
 });
 return exports;
};
const {stages,stageActions,gbp,total,balance}=jsxFile('./lib/jobStageTools.ts');
const runEntry=(enabled)=>{
 const source=fs.readFileSync('./index.js','utf8');
 assert.match(source,/^import \{registerRootComponent\} from 'expo';/);
 const registered=[],ctx=[];
 new Function('process','require','registerRootComponent',source.replace(/^import[^\n]+\n/,''))(
  {env:{EXPO_PUBLIC_TRADARR_JOB_PREVIEW:enabled}},name=>{
   ctx.push(name);return name==='./NativeJobJourneyDemo'?jsxFile('./NativeJobJourneyDemo.tsx'):{default:()=>null};
  },value=>registered.push(value)
 );
 assert.equal(registered.length,1);
 assert.deepEqual(ctx,[enabled==='1'?'./NativeJobJourneyDemo':'./App']);
 return registered[0];
};
const Demo=runEntry('1');runEntry(undefined);
const finder=(tree,label)=>tree.root.findAll(n=>n.type==='Pressable')
 .find(n=>n.props.accessibilityLabel===label||n.findAllByType('Text').some(text=>text.children.join('')===label));
const content=tree=>tree.root.findAllByType('Text').flatMap(t=>t.children).filter(t=>typeof t==='string'||typeof t==='number').join(' ');
const press=(tree,label)=>{const item=finder(tree,label);assert.ok(item,'Missing actual button: '+label);act(()=>item.props.onPress());};
const has=(tree,expected)=>assert.ok(content(tree).includes(expected),expected);
assert.equal(gbp(total),'£227.88');assert.equal(gbp(balance),'£177.88');
for(const viewport of [{width:320,height:568,fontScale:1.4},{width:390,height:844,fontScale:1},{width:480,height:920,fontScale:1.05}]){
 dimensions=viewport;
 let tree;act(()=>{tree=create(React.createElement(Demo))});
 has(tree,'No messages, marketplace updates or payments.');
 for(const [stage,title] of stages){
  press(tree,'Preview '+title);has(tree,'DEMO-1042');
  for(const role of ['customer','tradesperson']){
   press(tree,role==='customer'?'Customer':'Tradesperson');
   has(tree,title.toUpperCase());
   for(const action of stageActions(role,stage)){
    press(tree,action.label);has(tree,'DEMO-1042');has(tree,'Return to DEMO-1042');
    if(action.key==='invoice'||action.key==='quotes')has(tree,'£227.88');
    if(action.key==='invoice'&&stage==='paid'){has(tree,'£0.00');has(tree,'£177.88');}
    if(action.key==='invoice'&&stage==='invoice')has(tree,'£177.88');
    if(stage==='visit'&&['appointment','diary'].includes(action.key))has(tree,'Proposed · not confirmed');
    if((stage==='visit'||stage==='booked')&&action.key==='quotes')has(tree,'Quote accepted · scope and price agreed');
    press(tree,'Return to DEMO-1042');has(tree,title.toUpperCase());
   }
  }
  if(stage==='cancelled'||stage==='expired')has(tree,'No further stages');
  press(tree,'Back to example stages');
 }
 act(()=>tree.unmount());
}
assert.ok(!callbacks.includes('live'),'fixture component graph never loads the live App or external APIs');
console.log('PASS isolated native entry, 13 stages × both roles × 3 layout profiles, stage tools, exact prices and Back.');
