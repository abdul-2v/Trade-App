import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import * as geometry from '../lib/liveCameraMeasure.mjs';
const {measuredPlanePoint,stablePlanePoint,measuredSurfaceSample,stableSurfaceSamples,distanceMetres}=geometry;
const plane=position=>({type:'ExistingPlaneUsingExtent',transform:{position}});
const depth=(position,source='lidar',confidence=.95)=>({type:'DepthPoint',hasDepthData:true,depthValue:1,depthConfidence:confidence,depthSource:source,transform:{position}});
assert.deepEqual(measuredSurfaceSample([depth([0,1,2])]).point,[0,1,2]);
assert.equal(measuredSurfaceSample([depth([0,1,2],'monocular')]).point,null);
assert.equal(measuredSurfaceSample([depth([0,1,2],'lidar',.4)]).point,null);
assert.equal(measuredSurfaceSample([{...depth([0,1,2]),depthConfidence:undefined}]).point,null);
assert.equal(measuredSurfaceSample([{...depth([0,1,2]),depthValue:8}]).point,null);
assert.equal(measuredSurfaceSample([plane([0,1,2]),depth([0,1,2.2])]).conflict,true);
assert.equal(measuredSurfaceSample([plane([0,1,2]),depth([0,1,2.01])]).source,'plane+depth');
assert.equal(measuredSurfaceSample([plane([0,1,2]),depth([0,1,2.2],'monocular')]).source,'plane');
assert.equal(stableSurfaceSamples([measuredSurfaceSample([depth([0,1,2])]),measuredSurfaceSample([plane([0,1,2])]),measuredSurfaceSample([depth([0,1,2])])]),null);
assert.equal(stableSurfaceSamples([0,.005,.01].map(x=>measuredSurfaceSample([depth([x,1,2])]))).source,'lidar');
assert.equal(measuredPlanePoint([{type:'FeaturePoint',transform:{position:[0,0,0]}}]),null);
assert.equal(measuredPlanePoint([plane([0,Infinity,0])]),null);
assert.deepEqual(measuredPlanePoint([plane([0,1,2])]),[0,1,2]);
assert.equal(distanceMetres([0,0,0],[0,0,.01]),null);
assert.equal(distanceMetres([0,0,0],[.3,.4,0]),.5);
assert.deepEqual(stablePlanePoint([[0,0,0],[.005,0,0],[.003,0,0]]),[.003,0,0]);
assert.equal(stablePlanePoint([[0,0,0],[.03,0,0],[.1,0,0]]),null);
assert.equal(stablePlanePoint([[0,0,0],null,[0,0,0]]),null);

let sceneContext;
let persisted=[];
let hook=0,listener,marksHit=[],effects=[],unavailable=0,close=0,hitCalls=[];
const stack=[];
const React={
 createContext(){return {Provider:'Provider'};},
 useContext(){return sceneContext;},
 Fragment:'Fragment',
 useCallback(fn){return fn;},
 createElement:(type,props,...children)=>({type,props:props??{},children:children.flat(Infinity)}),
 useState(initial){const i=hook++;if(!(i in stack))stack[i]=initial;return [stack[i],v=>{stack[i]=v}];},
 useRef(initial){const i=hook++;return stack[i]??(stack[i]={current:initial});},
 useEffect(fn){const i=hook++;if(!(i in stack)){stack[i]=true;effects.push(fn);}},
};
const rn=Object.fromEntries(['Modal','Pressable','Text','View','ScrollView'].map(x=>[x,x]));
Object.assign(rn,{AppState:{currentState:'active',addEventListener(_,fn){listener=fn;return{remove(){}};}},
 PixelRatio:{getPixelSizeForLayoutSize:x=>Math.round(x*3)},StyleSheet:{create:x=>x,absoluteFill:{position:'absolute'}}});
const viro={ViroARScene:'Scene',ViroARSceneNavigator:'Navigator',ViroPolyline:'Polyline',ViroSphere:'Sphere',ViroText:'WorldText',ViroMaterials:{createMaterials(){}},
 ViroTelemetry:{setEnabled(v){assert.equal(v,false)}},ViroTrackingStateConstants:{TRACKING_NORMAL:3},async isARSupportedOnDevice(){return {isARSupported:true}}};
const modules={react:{__esModule:true,default:React,...React},'react-native':rn,'react-native-safe-area-context':{SafeAreaView:'SafeAreaView'},
 '@reactvision/react-viro':viro,'./lib/liveCameraMeasure.mjs':geometry,'lucide-react-native':{Crosshair:'Crosshair',Undo2:'Undo2',X:'X',Plus:'Plus',Check:'Check'}};
const {outputText}=ts.transpileModule(fs.readFileSync(new URL('../LiveCameraMeasureScene.tsx',import.meta.url),'utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true}});
const exp={};new Function('exports','require',outputText)(exp,name=>{assert.ok(modules[name],name);return modules[name]});
assert.equal(await exp.checkLiveMeasure(),true);
const all=x=>x?.children?[x,...x.children.flatMap(all)]:[];
const ui=()=>{hook=0;const tree=all(exp.default({onClose:()=>close++,onUnavailable:()=>unavailable++,onSave:async(values,unit,calibration)=>{persisted.push({values,unit,calibration});return true;}}));effects.splice(0).forEach(e=>e());return tree;};
const nav=()=>ui().find(x=>x.type==='Navigator');
const provider=()=>ui().find(x=>x.type==='Provider');
const label=(x,label)=>x.children.some(c=>c===label||c?.children?.includes(label));
const btn=labelText=>ui().find(x=>x.type==='Pressable'&&(x.props.accessibilityLabel===labelText||label(x,labelText)));
const text=pattern=>ui().some(n=>n.type==='Text'&&n.children.some(c=>typeof c==='string'&&pattern.test(c)));
const tick=()=>new Promise(r=>setTimeout(r,160));
const repeat=p=>[plane(p),plane(p),plane(p)].map(v=>[v]);
ui().find(x=>x.props.onLayout).props.onLayout({nativeEvent:{layout:{width:300,height:400}}});
provider().props.value.sceneRef.current={performARHitTestWithPoint:(x,y)=>{hitCalls.push([x,y]);return Promise.resolve(marksHit.shift());}};
assert.equal(btn('Mark point').props.disabled,true);
assert.equal(nav().props.depthCaptureEnabled,true);
nav().props.onTrackingUpdated(3);
assert.ok(!text(/Surface found/),'tracking alone is not plane detection');
provider().props.value.onPlane({type:'plane',anchorId:'fixture-floor'});
assert.ok(text(/Surface found/));
provider().props.value.onPlaneRemoved({anchorId:'fixture-floor'});
assert.ok(!text(/Surface found/));
marksHit.push(...repeat([0,0,0]),...repeat([.3,.4,0]));
const mark=btn('Mark point').props.onPress;mark();mark();await tick();
assert.deepEqual(hitCalls,[[450,600],[450,600],[450,600]],'center scaled exactly; double press is single three-sample operation');
const tap=ui().find(x=>x.type==='Pressable'&&x.props.accessible===false);
tap.props.onPress({nativeEvent:{locationX:21,locationY:34}});await tick();
assert.deepEqual(hitCalls.at(-1),[63,102]);
assert.ok(text(/≈ 50 cm/));
marksHit.push(...repeat([1,0,0]),...repeat([1,.6,0]));
btn('Mark point').props.onPress();await tick();
btn('Mark point').props.onPress();await tick();
assert.ok(text(/≈ 60 cm/));
sceneContext=provider().props.value;
const world=all(nav().props.initialScene.scene());
assert.deepEqual(world.filter(x=>x.type==='WorldText').map(x=>x.props.text),['≈ 50 cm','≈ 60 cm']);
assert.equal(world.filter(x=>x.type==='Polyline').length,2);
btn('Inches').props.onPress();assert.ok(text(/≈ 19.7 in/));
btn('Done').props.onPress();assert.ok(text(/Review measurements/));
btn('Save measurements').props.onPress();await tick();assert.equal(persisted.length,1);assert.equal(persisted[0].unit,'in');assert.match(persisted[0].calibration,/Plane tracking/);assert.ok(Math.abs(persisted[0].values[0]-500)<1e-8);assert.equal(btn('Saved').props.disabled,true);
btn('Measure more').props.onPress();btn('Undo point').props.onPress();assert.equal(provider().props.value.points.length,3);

nav().props.onTrackingUpdated(2);assert.ok(!text(/19.7 in/));assert.equal(provider().props.value.points.length,0);
nav().props.onTrackingUpdated(3);
marksHit.push([plane([0,0,0])],[plane([.1,0,0])],[plane([0,0,0])]);
btn('Mark point').props.onPress();await tick();
assert.equal(provider().props.value.points.length,0);
assert.ok(text(/surface moved between readings/));
marksHit.push([plane([0,0,0]),depth([0,0,.2])]);
btn('Mark point').props.onPress();await tick();assert.ok(text(/Depth and the detected plane disagree/));assert.equal(provider().props.value.points.length,0);
marksHit.push(...[0,.002,.004].map(x=>[depth([x,0,0])]));
btn('Mark point').props.onPress();await tick();assert.equal(provider().props.value.points.length,1);assert.ok(text(/LiDAR depth/));
btn('Undo point').props.onPress();
let finishHit;
provider().props.value.sceneRef.current={performARHitTestWithPoint:()=>new Promise(r=>{finishHit=r})};
btn('Mark point').props.onPress();
nav().props.onTrackingUpdated(1);
finishHit([plane([1,1,1])]);await tick();
assert.equal(provider().props.value.points.length,0,'discard result from before tracking loss');
listener('background');assert.equal(nav(),undefined);
listener('active');assert.ok(nav());assert.equal(btn('Mark point').props.disabled,true);
nav().props.onARSessionError();assert.equal(unavailable,1);
btn('PHOTO').props.onPress();assert.equal(close,1);
console.log('Live Camera Measure: real screen tested with simulated plane hits, pixel mapping, duplicate taps, tracking recovery and fallback.');

