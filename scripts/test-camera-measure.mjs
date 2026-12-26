import loadToolInterface from './load-tool-interface.cjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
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
 useEffect(fn){const i=index++;if(!(i in stack)){stack[i]=true;effects.push(fn);}}
};
const rn=Object.fromEntries(['Image','Pressable','ScrollView','Text','TextInput','View'].map(x=>[x,x]));
Object.assign(rn,{Platform:{OS:'android'},Linking:{async openSettings(){openedSettings++}},Keyboard:{dismiss(){}},StyleSheet:{create:x=>x,absoluteFill:{position:'absolute'}}});
const icons=new Proxy({}, {get:(_,x)=>String(x)});
const mods={react:{...React,default:React,__esModule:true},'react-native':rn,'expo-image-picker':{
 async requestCameraPermissionsAsync(){return permission;},
 async launchCameraAsync(){cameraCalls++;return pickerResult;},
 async launchImageLibraryAsync(){return pickerResult;}
},'lucide-react-native':icons,'react-native-svg':{__esModule:true,default:'Svg',Line:'Line',Circle:'Circle',Text:'SvgText'},'./theme':{theme:{colors:{},font:{}}},'./lib/cameraMeasure.mjs':measure,'./LiveCameraMeasure':{hasLiveMeasureBuild:()=>false}};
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
permission={granted:true};await press('Take photo');assert.equal(cameraCalls,1);has(/Tap one end of the known length/);
canvas().props.onLayout({nativeEvent:{layout:{width:320,height:320}}});
tap(30,70);has(/Tap one end of the known length/);
tap(40,160);tap(41,160);has(/Reference marks are too close/);
tap(120,160);tap(180,120);tap(180,200);
ui().find(n=>n.type==='TextInput').props.onChangeText('30');has(/≈ 30 cm/);
await press('Undo point');assert.ok(!ui().some(n=>n.type==='Text'&&text(n).includes('ESTIMATED DISTANCE')));
tap(180,200);has(/≈ 30 cm/);
pickerResult={canceled:true};await press('Replace photo');has(/≈ 30 cm/);
pickerResult={canceled:false,assets:[{uri:'file://different.jpg',width:2000,height:4000}]};await press('Replace photo');has(/Tap one end of the known length/);
assert.equal(ui().find(n=>n.type==='TextInput').props.value,'');
await press('Back to tools');assert.equal(back,1);
const app=fs.readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const catalog=fs.readFileSync(new URL('../lib/tradeToolsCatalog.ts',import.meta.url),'utf8');
assert.match(app,/tradeScreen === 'tradeCameraMeasure'.*CameraMeasureScreen/);
assert.match(app,/customerScreen === 'cameraMeasure'.*CameraMeasureScreen/);
assert.match(app,/ids:\['cameraMeasure'/);
assert.match(catalog,/tool\('camera-measure'.*route:'tradeCameraMeasure'/);
console.log('Camera Measure: geometry, permissions, mark/undo, cancel/replace, and both app entry points passed.');
