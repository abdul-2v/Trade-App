import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import * as geometry from '../lib/liveCameraMeasure.mjs';
const {measuredPlanePoint,distanceMetres}=geometry;
const plane=position=>({type:'ExistingPlaneUsingExtent',transform:{position}});
assert.equal(measuredPlanePoint([{type:'FeaturePoint',transform:{position:[0,0,0]}}]),null);
assert.equal(measuredPlanePoint([plane([0,Infinity,0])]),null);
assert.deepEqual(measuredPlanePoint([plane([0,1,2])]),[0,1,2]);
assert.equal(distanceMetres([0,0,0],[0,0,.01]),null);
assert.equal(distanceMetres([0,0,0],[.3,.4,0]),.5);

let hook=0,listener,marksHit=[],effects=[],unavailable=0,close=0,hitCalls=[];
const stack=[];
const React={
 createContext(){return {Provider:'Provider'};},
 useCallback(fn){return fn;},
 createElement:(type,props,...children)=>({type,props:props??{},children:children.flat(Infinity)}),
 useState(initial){const i=hook++;if(!(i in stack))stack[i]=initial;return [stack[i],v=>{stack[i]=v}];},
 useRef(initial){const i=hook++;return stack[i]??(stack[i]={current:initial});},
 useEffect(fn){const i=hook++;if(!(i in stack)){stack[i]=true;effects.push(fn);}},
};
const rn=Object.fromEntries(['Modal','Pressable','Text','View'].map(x=>[x,x]));
Object.assign(rn,{AppState:{currentState:'active',addEventListener(_,fn){listener=fn;return{remove(){}};}},
 PixelRatio:{getPixelSizeForLayoutSize:x=>Math.round(x*3)},StyleSheet:{create:x=>x,absoluteFill:{position:'absolute'}}});
const viro={ViroARScene:'Scene',ViroARSceneNavigator:'Navigator',ViroPolyline:'Polyline',ViroSphere:'Sphere',ViroMaterials:{createMaterials(){}},
 ViroTelemetry:{setEnabled(v){assert.equal(v,false)}},ViroTrackingStateConstants:{TRACKING_NORMAL:3},async isARSupportedOnDevice(){return {isARSupported:true}}};
const modules={react:{__esModule:true,default:React,...React},'react-native':rn,'react-native-safe-area-context':{SafeAreaView:'SafeAreaView'},
 '@reactvision/react-viro':viro,'./lib/liveCameraMeasure.mjs':geometry,'lucide-react-native':{Crosshair:'Crosshair',RotateCw:'RotateCw',X:'X'}};
const {outputText}=ts.transpileModule(fs.readFileSync(new URL('../LiveCameraMeasureScene.tsx',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}});
const exp={};new Function('exports','require',outputText)(exp,name=>{assert.ok(modules[name],name);return modules[name]});
assert.equal(await exp.checkLiveMeasure(),true);
const all=x=>x?.children?[x,...x.children.flatMap(all)]:[];
const ui=()=>{hook=0;const tree=all(exp.default({onClose:()=>close++,onUnavailable:()=>unavailable++}));effects.splice(0).forEach(e=>e());return tree;};
const nav=()=>ui().find(x=>x.type==='Navigator');
const provider=()=>ui().find(x=>x.type==='Provider');
const label=(x,label)=>x.children.some(c=>c===label||c?.children?.includes(label));
const btn=labelText=>ui().find(x=>x.type==='Pressable'&&label(x,labelText));
const text=pattern=>ui().some(n=>n.type==='Text'&&n.children.some(c=>typeof c==='string'&&pattern.test(c)));
const tick=()=>new Promise(r=>setImmediate(r));
ui().find(x=>x.props.onLayout).props.onLayout({nativeEvent:{layout:{width:300,height:400}}});
provider().props.value.sceneRef.current={performARHitTestWithPoint:(x,y)=>{hitCalls.push([x,y]);return Promise.resolve(marksHit.shift());}};
assert.equal(btn('Mark point').props.disabled,true);
nav().props.onTrackingUpdated(3);
marksHit.push([plane([0,0,0])],[plane([.3,.4,0])]);
const mark=btn('Mark point').props.onPress;mark();mark();await tick();
assert.deepEqual(hitCalls,[[450,600]],'center scaled exactly; double press is single-flight');
const tap=ui().find(x=>x.type==='Pressable'&&x.props.accessible===false);
tap.props.onPress({nativeEvent:{locationX:21,locationY:34}});await tick();
assert.deepEqual(hitCalls.at(-1),[63,102]);
assert.ok(text(/≈ 50 cm/));
nav().props.onTrackingUpdated(2);assert.ok(!text(/50 cm/));assert.equal(provider().props.value.points.length,0);
nav().props.onTrackingUpdated(3);
let finishHit;
provider().props.value.sceneRef.current={performARHitTestWithPoint:()=>new Promise(r=>{finishHit=r})};
btn('Mark point').props.onPress();
nav().props.onTrackingUpdated(1);
finishHit([plane([1,1,1])]);await tick();
assert.equal(provider().props.value.points.length,0,'discard result from before tracking loss');
listener('background');assert.equal(nav(),undefined);
listener('active');assert.ok(nav());assert.equal(btn('Mark point').props.disabled,true);
nav().props.onARSessionError();assert.equal(unavailable,1);
btn('Use photo instead').props.onPress();assert.equal(close,1);
console.log('Live Camera Measure: real screen tested with simulated plane hits, pixel mapping, duplicate taps, tracking recovery and fallback.');
