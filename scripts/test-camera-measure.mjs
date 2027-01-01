import loadToolInterface from './load-tool-interface.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import * as records from '../lib/cameraMeasureRecords.mjs';
import './test-camera-geometry.mjs';
import * as measure from '../lib/cameraMeasure.mjs';
const {fitPhoto,photoPoint,referenceMillimetres,estimateMillimetres}=measure;
const wide=fitPhoto(320,320,4000,2000);
assert.deepEqual(wide,{x:0,y:80,w:320,h:160});
assert.equal(photoPoint(20,79,wide),null,'letterbox is not part of the photo');
assert.deepEqual(photoPoint(160,160,wide),{x:.5,y:.5});
assert.deepEqual(fitPhoto(320,320,1000,2000),{x:80,y:0,w:160,h:320});
assert.equal(fitPhoto(0,320,2000,2000),null);
assert.equal(referenceMillimetres('1,5','m'),1500);
assert.ok(Math.abs(referenceMillimetres('12','in')-304.8)<1e-9);
for (const raw of ['', '0','-1','1e3','invalid','1.2.3','200']) {
 assert.equal(referenceMillimetres(raw,'m'),null,raw);
}
const marks=[{x:.1,y:.5},{x:.35,y:.5},{x:.5,y:.25},{x:.5,y:.75}];
assert.equal(Math.round(estimateMillimetres(marks,300,wide)),300,'width and height use the photo aspect ratio');
assert.equal(estimateMillimetres(marks.slice(0,3),300,wide),null);
assert.equal(estimateMillimetres([marks[0],marks[0],...marks.slice(2)],300,wide),null);
assert.equal(Math.round(estimateMillimetres(marks,300,fitPhoto(760,500,4000,2000))),300,'changing viewport does not change measurement');

const stack=[];let index=0,effects=[],permission={granted:false,canAskAgain:false},cameraCalls=0,pickerResult={canceled:false,assets:[{uri:'file://fixture.jpg',width:4000,height:2000}]},openedSettings=0;
const React={
 Fragment:'Fragment',createElement:(type,props,...children)=>({type,props:props??{},children:children.flat(Infinity)}),
 useState(initial){const i=index++;if(!(i in stack))stack[i]=typeof initial==='function'?initial():initial;return [stack[i],value=>{stack[i]=typeof value==='function'?value(stack[i]):value}];},
 useRef(value){const i=index++;return stack[i]??(stack[i]={current:value});},
 useMemo(fn,deps){const i=index++;const prior=stack[i];if(!prior||deps.length!==prior.deps.length||deps.some((v,j)=>!Object.is(v,prior.deps[j])))stack[i]={deps,value:fn()};return stack[i].value;},
 useEffect(fn){const i=index++;if(!(i in stack)){stack[i]=true;effects.push(fn);}}
};
const rn=Object.fromEntries(['Image','Pressable','ScrollView','Text','TextInput','View'].map(x=>[x,x]));
Object.assign(rn,{Platform:{OS:'android'},Linking:{async openSettings(){openedSettings++}},Keyboard:{dismiss(){}},StyleSheet:{create:x=>x,absoluteFill:{position:'absolute'}}});
const icons=new Proxy({}, {get:(_,x)=>String(x)});
const storage=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
const session={user:{id:'camera-fixture'}};
let sensitivityCalls=0;
let changeAuth,readSession=async()=>({data:{session},error:null}),liveAvailable=false,loadLive=async()=>null;
const mods={react:{...React,default:React,__esModule:true},'react-native':rn,'expo-image-picker':{
 async requestCameraPermissionsAsync(){return permission;},
 async launchCameraAsync(){cameraCalls++;return pickerResult;},
 async launchImageLibraryAsync(){return pickerResult;}
},'lucide-react-native':icons,'react-native-svg':{__esModule:true,default:'Svg',Line:'Line',Circle:'Circle',Text:'SvgText'},'./theme':{theme:{colors:{},font:{}}},'./lib/cameraMeasure.mjs':{...measure,estimateSensitivity(...args){sensitivityCalls++;return measure.estimateSensitivity(...args);}},'./lib/cameraMeasureRecords.mjs':records,'./lib/supabase':{supabase:{auth:{async getSession(){return readSession()},onAuthStateChange(fn){changeAuth=fn;return {data:{subscription:{unsubscribe(){}}}};}}}},'./LiveCameraMeasure':{hasLiveMeasureBuild:()=>liveAvailable,loadLiveMeasure:()=>loadLive()}};
mods['./ToolInterface']=loadToolInterface(mods);
const {outputText}=ts.transpileModule(fs.readFileSync(new URL('../CameraMeasureScreen.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React,esModuleInterop:true}});
const exp={};new Function('exports','require',outputText)(exp,name=>{assert.ok(mods[name],name);return mods[name];});
const all=x=>x?.children?[x,...x.children.flatMap(all)]:[];
let back=0;
const ui=()=>{index=0;const t=all(exp.default({goBack:()=>back++}));effects.splice(0).forEach(fn=>fn());return t;};
const text=x=>all(x).flatMap(n=>n.children.filter(c=>typeof c==='string'||typeof c==='number')).join(' ');
const button=label=>{const a=ui().find(n=>n.type==='Pressable'&&(n.props.accessibilityLabel===label||text(n)===label));assert.ok(a,label);return a;};
const press=async label=>{button(label).props.onPress();await new Promise(resolve=>setImmediate(resolve));};
const has=pattern=>assert.ok(ui().some(n=>n.type==='Text'&&pattern.test(text(n))),String(pattern));
const canvas=()=>ui().find(n=>n.type==='Pressable'&&n.props.onLayout);
const tap=(x,y)=>canvas().props.onPress({nativeEvent:{locationX:x,locationY:y}});
await press('Take photo');has(/Camera access is off/);assert.equal(cameraCalls,0);await press('Open camera settings');assert.equal(openedSettings,1);
permission={granted:true};await press('Take photo');assert.equal(cameraCalls,1);has(/Tap the start of the length/);
canvas().props.onLayout({nativeEvent:{layout:{width:320,height:320}}});
tap(30,70);has(/Tap the start of the length/);
tap(40,160);tap(41,160);has(/Place the second point farther/);
tap(120,160);has(/Two points marked/);
const input=label=>ui().find(n=>n.type==='TextInput'&&n.props.accessibilityLabel===label);
input('Distance to centre of surface (m)').props.onChangeText('2');
const mm=measure.estimateCameraMillimetres([{x:.125,y:.5},{x:.375,y:.5}],wide,{mode:'quick',focal35:26,distanceMm:2000,yaw:0,pitch:0});
const expected=measure.formatMeasurement(mm,'cm');
has(new RegExp(expected));
input('Measurement name').props.onChangeText('TV width');
await press('Save measurement');has(/Measurement saved on this device/);
assert.equal(records.readMeasurements(localStorage,session.user.id)[0].name,'TV width');
assert.ok(Math.abs(records.readMeasurements(localStorage,session.user.id)[0].mm-mm)<1e-6);
assert.equal(button('Saved').props.disabled,true);
await press('Choose distance basis');await press('First mark');
assert.equal(input('Camera to first mark (m)').props.value,'');
input('Camera to first mark (m)').props.onChangeText('2');
const firstBasis=measure.estimateCameraMillimetres([{x:.125,y:.5},{x:.375,y:.5}],wide,{mode:'quick',focal35:26,distanceMm:2000,distanceMode:'first',yaw:0,pitch:0});
has(new RegExp(measure.formatMeasurement(firstBasis,'cm')));
await press('Middle of length');assert.equal(input('Camera to middle of length (m)').props.value,'');
input('Camera to middle of length (m)').props.onChangeText('2');
const midpointBasis=measure.estimateCameraMillimetres([{x:.125,y:.5},{x:.375,y:.5}],wide,{mode:'quick',focal35:26,distanceMm:2000,distanceMode:'midpoint',yaw:0,pitch:0});
has(new RegExp(measure.formatMeasurement(midpointBasis,'cm')));
await press('Both endpoints (3D)');assert.equal(input('Camera to first mark (m)').props.value,'');
input('Camera to first mark (m)').props.onChangeText('2');has(/Enter the straight-line range from the camera lens to both marks/);
input('Camera to second mark (m)').props.onChangeText('3');
const bothBasis=measure.estimateCameraMillimetres([{x:.125,y:.5},{x:.375,y:.5}],wide,{mode:'quick',focal35:26,distanceMm:2000,secondDistanceMm:3000,distanceMode:'both'});
has(new RegExp(measure.formatMeasurement(bothBasis,'cm')));
assert.ok(!ui().some(n=>n.type==='TextInput'&&n.props.accessibilityLabel==='Side angle (°)'));
await press('Centre of photo');assert.equal(input('Distance to centre of surface (m)').props.value,'');input('Distance to centre of surface (m)').props.onChangeText('2');
await press('Choose distance basis');
await press('Undo point');assert.ok(!ui().some(n=>n.type==='Text'&&text(n)===expected));
tap(120,160);has(new RegExp(expected));
pickerResult={canceled:true};await press('Replace photo');has(new RegExp(expected));
await press('Known reference');has(/Tap one end of the known length/);
tap(40,160);tap(41,160);has(/Reference marks are too close/);
tap(120,160);tap(180,120);tap(180,200);
input('Known reference length in cm').props.onChangeText('30');has(/≈ 30 cm/);
await press('Undo point');assert.ok(!ui().some(n=>n.type==='Text'&&text(n)==='≈ 30 cm'));
tap(180,200);has(/≈ 30 cm/);
await press('4-corner reference');has(/Tap the top-left corner/);
await press('A4 landscape');
tap(45,105);tap(134.1,105);tap(134.1,168);tap(45,168);
tap(180,160);tap(210,160);has(/≈ 10 cm/);has(/Input sensitivity/);
await press('Refine points');await press('Select point 6');await press('Move point right');has(/≈ 10.3 cm/);
await press('Move point left');has(/≈ 10 cm/);
button('Magnified point 6').props.onPress({nativeEvent:{locationX:73,locationY:56}});has(/≈ 10.3 cm/);
button('Magnified point 6').props.onPress({nativeEvent:{locationX:67,locationY:56}});has(/≈ 10 cm/);
await press('Refinement zoom 9x');
await press('Move point right');has(/≈ 10.1 cm/);
await press('Move point left');has(/≈ 10 cm/);
await press('Refinement zoom 3x');
await press('Calibrate lens from reference');
input('Measured perpendicular reference distance (m)').props.onChangeText('0.8');
has(/Estimated lens: /);await press('Keep lens calibration');has(/Calibration kept:/);
const priorSensitivityCalls=sensitivityCalls;
input('Measurement name').props.onChangeText('Perspective test');ui();
assert.equal(sensitivityCalls,priorSensitivityCalls,'typing a label does not recalculate geometry sensitivity');
await press('Save measurement');
assert.equal(records.readMeasurements(localStorage,session.user.id)[0].method,'rectangle');
assert.ok(Math.abs(records.readMeasurements(localStorage,session.user.id)[0].mm-100)<1e-8);
await press('New distance, same reference');has(/Tap the first point you want to measure/);
tap(180,160);tap(210,160);has(/≈ 10 cm/);
input('Reference dimension tolerance (mm, optional)').props.onChangeText('1');has(/entered ±1 mm reference dimension tolerance/);
input('Reference dimension tolerance (mm, optional)').props.onChangeText('999');assert.equal(button('Save measurement').props.disabled,true);
input('Reference dimension tolerance (mm, optional)').props.onChangeText('1');input('Measurement name').props.onChangeText('Perspective repeat');await press('Save measurement');has(/Measurement saved on this device/);
await press('Precision reference');has(/physically marked halfway point on the top edge/);
tap(89.55,105);tap(134.1,136.5);tap(89.55,168);tap(45,136.5);
tap(180,160);tap(210,160);has(/≈ 10 cm/);has(/eight marked reference points/);
await press('Precision reference');has(/Tap the first point you want to measure/);
tap(180,160);tap(210,160);has(/≈ 10 cm/);
await press('Quick estimate');
// Session-only calibration is not applied automatically and requires a matching image aspect.
ui().find(n=>n.type==='Pressable'&&text(n).startsWith('Lens & angle settings')).props.onPress();
await press('Use calibrated lens');has(/reference-calibrated estimate/);
pickerResult={canceled:false,assets:[{uri:'file://other-lens.jpg',width:4000,height:2000,exif:{FocalLengthIn35mmFilm:52}}]};await press('Replace photo');
assert.equal(button('Use calibrated lens').props.disabled,true,'unrelated photo lens must not reuse calibration');
// Matching photo dimensions but a different crop/zoom must also be rejected.
pickerResult={canceled:false,assets:[{uri:'file://zoomed.jpg',width:4000,height:2000,exif:{DigitalZoomRatio:2}}]};await press('Replace photo');
assert.equal(button('Use calibrated lens').props.disabled,true);
await press('Known reference');
pickerResult={canceled:false,assets:[{uri:'file://different.jpg',width:2000,height:4000}]};await press('Replace photo');has(/Tap one end of the known length/);
assert.equal(input('Known reference length in cm').props.value,'');
const actualPhoto=()=>ui().find(n=>n.type==='Image'&&n.props.onLoad);
const oldLoad=actualPhoto().props.onLoad;
actualPhoto().props.onLoad({nativeEvent:{source:{width:4000,height:2000}}});
canvas().props.onLayout({nativeEvent:{layout:{width:320,height:320}}});
tap(40,160);has(/Tap the other end/);
pickerResult={canceled:false,assets:[{uri:'file://newer.jpg',width:4000,height:2000}]};
await press('Replace photo');tap(40,160);has(/Tap the other end/);
oldLoad({nativeEvent:{source:{width:4000,height:2000}}});has(/Tap the other end/);
await press('Saved measurements');has(/TV width/);
await press('Compare Perspective test');await press('Compare Perspective repeat');has(/Repeat check · *2 *readings/);has(/spread *0.0 *mm/);await press('Save repeat median');assert.equal(records.readMeasurements(localStorage,session.user.id)[0].method,'repeat');
await press('Delete Repeat check');await press('Delete Perspective repeat');await press('Delete TV width');await press('Delete Perspective test');assert.equal(records.readMeasurements(localStorage,session.user.id).length,0);
// Account may change while the asynchronous session check is pending.
await press('Quick estimate');
tap(40,160);tap(120,160);input('Distance to centre of surface (m)').props.onChangeText('2');
let resolveSession;
readSession=()=>new Promise(resolve=>{resolveSession=resolve;});
button('Save measurement').props.onPress();
const newOwner={user:{id:'different-owner'}};
changeAuth('SIGNED_IN',newOwner);
resolveSession({data:{session:newOwner},error:null});
await new Promise(resolve=>setImmediate(resolve));
assert.equal(records.readMeasurements(localStorage,newOwner.user.id).length,0,'in-flight old measurement cannot leak to a new signed-in account');
pickerResult={canceled:false,assets:[{uri:'file://new-account.jpg',width:4000,height:2000}]};await press('Take photo');
assert.ok(!ui().some(n=>n.type==='Pressable'&&n.props.accessibilityLabel==='Use calibrated lens'),'reference lens calibration is cleared when account changes');
// Opening live camera can also be asynchronous. An old account's camera
// request must not re-open a modal after switching to a different user.
liveAvailable=true;
const mockLive=()=>null;
let resolveLive;
loadLive=()=>new Promise(resolve=>{resolveLive=resolve;});
button('Open live camera').props.onPress();
await new Promise(resolve=>setImmediate(resolve));
changeAuth('SIGNED_IN',session);
resolveLive(mockLive);
await new Promise(resolve=>setImmediate(resolve));
assert.ok(!ui().some(n=>n.type===mockLive),'old-account live modal discarded');
loadLive=async()=>mockLive;
await press('Open live camera');
assert.ok(ui().some(n=>n.type===mockLive),'current-account live modal opens');
changeAuth('SIGNED_OUT',null);
assert.ok(!ui().some(n=>n.type===mockLive),'live modal closes on sign-out');
has(/Saved measurements \(\s*0\s*\)/);
await press('Back to tools');assert.equal(back,1);
const app=fs.readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const catalog=fs.readFileSync(new URL('../lib/tradeToolsCatalog.ts',import.meta.url),'utf8');
assert.match(app,/tradeScreen === 'tradeCameraMeasure'.*CameraMeasureScreen/);
assert.match(app,/customerScreen === 'cameraMeasure'.*CameraMeasureScreen/);
assert.match(app,/ids:\['cameraMeasure'/);
assert.match(catalog,/tool\('camera-measure'.*route:'tradeCameraMeasure'/);
console.log('Camera Measure: geometry, permissions, mark/undo, cancel/replace, and both app entry points passed.');

