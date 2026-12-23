import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {PHOTO_OCR_HTML,photoOcrInjection,readPhotoOcrMessage} from '../lib/receiptPhotoOcr.mjs';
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
  return {recognize:async actual=>{assert.equal(actual,canvas);opts.logger({status:'recognizing text',progress:.6});return {data:{lines:fixture}};},terminate:async()=>{terminated=true;}};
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
