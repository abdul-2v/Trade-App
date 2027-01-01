const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const React=require('react');
const {act,create}=require('react-test-renderer');
global.IS_REACT_ACT_ENVIRONMENT=true;
const app=fs.readFileSync('App.tsx','utf8');
assert.match(app,/<LaunchTransition \{\.\.\.startup\}><TradarrApp onLaunchStateChange=\{setStartup\}\/>/);
assert.match(app,/onLaunchStateChange\(\{ready:!authLoading,destination:launchDestination\}\)/);
assert.match(app,/authError\|\|recoveringPassword\|\|Boolean\(session&&onboardingOwner===session\.user\.id\)\?'other':session\?'home':'auth'/);
assert.match(app,/<AuthScreen initialMode="signin"/);
const src=fs.readFileSync('LaunchTransition.tsx','utf8');
const {outputText}=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}});
let preference,preferenceChanged,appState,animations=[],timers=new Map(),timerId=0;
const defer=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve}};
class Value{
 constructor(value){this.value=value}
 setValue(value){this.value=value}
 interpolate(config){return {value:this,config}}
}
const native={
 AccessibilityInfo:{addEventListener:(_event,fn)=>{preferenceChanged=fn;return {remove(){preferenceChanged=null}}},isReduceMotionEnabled:()=>preference.promise},
 AppState:{currentState:'active',addEventListener:(_event,fn)=>{appState=fn;return {remove(){appState=null}}}},
 Animated:{Value,View:'AnimatedView',timing:(value,config)=>{
   const item={value,config,callback:null,stopped:false,finish(){if(!this.stopped){value.setValue(config.toValue);this.callback?.({finished:true})}}};
   animations.push(item);
   return {start(cb){item.callback=cb},stop(){item.stopped=true;item.callback?.({finished:false})}};
 }},
 Easing:{bezier:()=>x=>x},StatusBar:'StatusBar',StyleSheet:{absoluteFillObject:{position:'absolute',top:0,bottom:0,right:0,left:0},create:x=>x},
 Text:'Text',View:'View',useWindowDimensions:()=>({width:390,height:844})
};
const mock=name=>{
 if(name==='react')return React;
 if(name==='react-native')return native;
 if(name==='react-native-safe-area-context')return {useSafeAreaInsets:()=>({top:47,bottom:34,left:0,right:0})};
 if(name==='react-native-svg')return {__esModule:true,default:'Svg',ClipPath:'ClipPath',Defs:'Defs',G:'G',Path:'Path'};
 if(name==='./TradarMark')return {__esModule:true,default:'TradarMark'};
 if(name==='./theme')return {theme:{colors:{customerBackground:'#FFFFFF'},font:{heading:'System'}}};
 throw Error('Unexpected module '+name);
};
const exp={};
new Function('exports','require','setTimeout','clearTimeout',outputText)(exp,mock,(fn,ms)=>{timers.set(++timerId,{fn,ms});return timerId},id=>timers.delete(id));
const Launch=exp.default;
let mountCount=0;
function Destination(){React.useEffect(()=>{mountCount++},[]);return React.createElement('Destination')}
const make=(ready,destination)=>React.createElement(Launch,{ready,destination},React.createElement(Destination));
const overlay=tree=>tree.root.findAllByProps({accessibilityLabel:'Opening Tradar'}).length>0;
function reset(){preference=defer();animations=[];timers.clear();mountCount=0;}
async function allow(value){await act(async()=>{preference.resolve(value);await preference.promise})}
(async()=>{
 for(const destination of ['auth','home','other']){
  reset();let tree;
  act(()=>{tree=create(make(false,destination))});
  assert(overlay(tree));assert.equal(mountCount,1);
  await allow(false);
  assert.equal(animations.length,1);assert.equal(animations[0].config.duration,620);
  act(()=>animations[0].finish());
  assert(overlay(tree),'Do not uncover until session verification completes');
  assert.equal(animations.length,1);
  act(()=>tree.update(make(true,destination)));
  assert.equal(animations.length,2);assert.equal(animations[1].config.useNativeDriver,true);
  act(()=>animations[1].finish());
  assert(!overlay(tree));assert.equal(mountCount,1,'Do not remount the destination');
  act(()=>tree.update(make(false,destination)));act(()=>tree.update(make(true,destination)));
  assert.equal(animations.length,2,'Do not replay for token refresh or navigation');
  act(()=>tree.unmount());assert.equal(timers.size,0);
 }
 reset();let tree;
 act(()=>{tree=create(make(true,'home'))});assert(overlay(tree));
 await allow(true);assert(!overlay(tree));assert.equal(animations.length,0,'Respect Reduce Motion');
 act(()=>tree.unmount());
 reset();act(()=>{tree=create(make(true,'auth'))});
 act(()=>preferenceChanged(true));await allow(false);
 assert(!overlay(tree));assert.equal(animations.length,0,'Do not apply a stale accessibility result');
 act(()=>tree.unmount());
 reset();act(()=>{tree=create(make(true,'home'))});
 await allow(false);act(()=>animations[0].finish());assert(overlay(tree));
 const deadline=[...timers.values()].find(t=>t.ms===1100);assert(deadline);
 act(()=>deadline.fn());assert(!overlay(tree),'If native reveal completion is lost, unblock verified destination');
 act(()=>tree.unmount());
 reset();act(()=>{tree=create(make(false,'home'))});await allow(false);
 act(()=>appState('background'));assert(animations[0].stopped);assert(overlay(tree));
 act(()=>appState('active'));assert.equal(animations.length,2);act(()=>animations[1].finish());
 act(()=>tree.update(make(true,'home')));act(()=>animations[2].finish());assert(!overlay(tree));
 act(()=>tree.unmount());
 console.log('PASS Tradar launch: login/home/error, verified readiness, no destination remount or replay, reduced motion, foreground pause, interrupted-animation recovery.');
})().catch(error=>{console.error(error);process.exitCode=1});
