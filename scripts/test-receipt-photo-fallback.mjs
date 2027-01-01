import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {PHOTO_OCR_HTML,photoOcrInjection,readPhotoOcrMessage,stretchReceiptContrast} from '../lib/receiptPhotoOcr.mjs';
import {parseReceipt} from '../lib/receiptScanner.mjs';
const screen=readFileSync(new URL('../ReceiptScannerScreen.tsx',import.meta.url),'utf8');
const select=screen.slice(screen.indexOf('const select=async'),screen.indexOf('const change='));
assert.match(select,/launchImageLibraryAsync\(options\)/);
assert.match(select,/base64:!scanner/);
assert.doesNotMatch(select,/if\s*\(\s*!scanner\s*\)/,'Must not block the native photo picker when recognition is missing');
assert.match(screen,/readPhoto\(token,photoBase64\)/);
assert.match(screen,/manualReview\(message/);
assert.match(screen,/onPress=\{enterManually\}/);
assert.match(PHOTO_OCR_HTML,/integrity="sha384-/);
assert.match(PHOTO_OCR_HTML,/default-src 'none'/);
assert.throws(()=>photoOcrInjection('";alert(1)'));
assert.equal(readPhotoOcrMessage('bad json'),null);
assert.equal(readPhotoOcrMessage(JSON.stringify({type:'result',lines:Array.from({length:1001},()=>({text:'x'}))})),null);
const script=PHOTO_OCR_HTML.match(/<script>\s*([\s\S]*?)<\/script>/)[1];
const messages=[];
let terminated=false;
const fixture=[
 {text:'TOOLSTATION',bbox:{x0:10,y0:10,x1:600,y1:60}},
 {text:'23/12/2026',bbox:{x0:10,y0:100,x1:600,y1:150}},
 {text:'TOTAL £30.60',bbox:{x0:10,y0:200,x1:600,y1:250}}
];
class ImageFixture {
 naturalWidth=1000;naturalHeight=1000;
 set src(value){assert.equal(value,'data:image/jpeg;base64,YWJj');queueMicrotask(()=>this.onload());}
}
const canvas={width:0,height:0,getContext:()=>({fillRect(){},drawImage(){}})};
const context=vm.createContext({
 Image:ImageFixture,document:{createElement:()=>canvas},
 ReactNativeWebView:{postMessage:raw=>messages.push(raw)},
 Tesseract:{createWorker:async(lang,mode,opts)=>{
  assert.equal(lang,'eng');assert.equal(mode,1);assert.match(opts.workerPath,/5\.1\.1/);
  return {recognize:async actual=>{assert.equal(actual,canvas);opts.logger({status:'recognizing text',progress:.6});return {data:{lines:fixture.map(l=>({...l,bbox:Object.fromEntries(Object.entries(l.bbox).map(([k,v])=>[k,v*actual.width/1000]))})),confidence:95}};},terminate:async()=>{terminated=true;}};
 }}
});
context.window=context;vm.runInContext(script,context);
assert.deepEqual(readPhotoOcrMessage(messages[0]),{type:'ready'});
await vm.runInContext(photoOcrInjection('YWJj').replace(/;true;$/,''),context);
const result=messages.map(readPhotoOcrMessage).find(m=>m?.type==='result');
assert.equal(result.lines.length,3);
assert.equal(result.lines[0].width,.59);
assert.equal(parseReceipt(result.lines).total,'30.60');
assert.ok(terminated);
console.log('PASS photo picker is independent of native OCR, secure bridge, font-independent receipt extraction, and manual fallback');

const rgba=new Uint8ClampedArray(Array.from({length:40},(_,i)=>[i%2?170:100,i%2?170:100,i%2?170:100,255]).flat());
assert.equal(stretchReceiptContrast(rgba),true);assert.equal(rgba[0],0);assert.equal(rgba[4],255);assert.equal(rgba[3],255);
const blank=new Uint8ClampedArray(64).fill(200);assert.equal(stretchReceiptContrast(blank),false);
async function twoPass(first,second){
 const messages=[];let passes=0,parameters=0;
 const canvas={width:0,height:0,getContext:()=>({fillRect(){},drawImage(){},getImageData(){return {data:new Uint8ClampedArray(rgba)}},putImageData(){}})};
 const context=vm.createContext({Image:ImageFixture,document:{createElement:()=>canvas},ReactNativeWebView:{postMessage:raw=>messages.push(raw)},Tesseract:{createWorker:async()=>({recognize:async()=>({data:{text:passes++===0?first:second,confidence:passes===1?40:90}}),setParameters:async()=>{parameters++},terminate:async()=>{}})}});
 context.window=context;vm.runInContext(script,context);await vm.runInContext(photoOcrInjection('YWJj').replace(/;true;$/,''),context);
 return {result:messages.map(readPhotoOcrMessage).find(m=>m?.type==='result'),passes,parameters};
}
const improvement=await twoPass('TOOLSTATION\n23/12/2026','TOOLSTATION\n23/12/2026\nTOTAL £30.60');assert.equal(improvement.passes,2);assert.equal(improvement.parameters,1);assert.equal(parseReceipt(improvement.result.lines).total,'30.60');
const conflict=await twoPass('TOOLSTATION\nTOTAL £30.60','TOOLSTATION\nTOTAL £38.60');assert.equal(conflict.result.lines[0].reviewWarning,'total-conflict');assert.equal(parseReceipt(conflict.result.lines).total,'');
