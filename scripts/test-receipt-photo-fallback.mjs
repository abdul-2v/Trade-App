import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {PHOTO_OCR_HTML,photoOcrInjection,readPhotoOcrMessage,stretchReceiptContrast,normalizeReceiptLighting,candidateQuality} from '../lib/receiptPhotoOcr.mjs';
import {parseReceipt} from '../lib/receiptScanner.mjs';
const screen=readFileSync(new URL('../ReceiptScannerScreen.tsx',import.meta.url),'utf8');
const select=screen.slice(screen.indexOf('const select=async'),screen.indexOf('const change='));
assert.match(select,/launchImageLibraryAsync\(options\)/);
assert.match(select,/base64:!scanner/);
assert.doesNotMatch(select.slice(select.indexOf("if(kind==='camera')")),/if\s*\(\s*!scanner\s*\)/,'Must not block the native photo picker when recognition is missing');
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
const numbersConflict=await twoPass('SUPPLIER\nTAX INVOICE\nInvoice date: 01/01/2027\nPayment date: 02/01/2027\nSubtotal £100.00\nVAT £20.00\nTOTAL £120.00\nAmount paid £50.00\nBalance due £70.00','SUPPLIER\nTAX INVOICE\nInvoice date: 03/01/2027\nPayment date: 04/01/2027\nSubtotal £101.00\nVAT £19.00\nTOTAL £120.00\nAmount paid £55.00\nBalance due £65.00');
const flagged=parseReceipt(numbersConflict.result.lines);
assert.equal(flagged.total,'120.00');
assert.equal(flagged.subtotal,'');assert.equal(flagged.vat,'');assert.equal(flagged.paidAmount,'');assert.equal(flagged.balanceDue,'');assert.equal(flagged.date,'');assert.equal(flagged.paymentDate,'');
assert.match(flagged.warnings.join(' '),/Photo readings disagreed on VAT/);
const sameDate=await twoPass('DATE: 1/1/2027\nTOTAL £42.00','DATE: 01/01/2027\nTOTAL £42.00');assert.equal(parseReceipt(sameDate.result.lines).date,'2027-01-01');
const currencies=await twoPass('TOTAL £25.00','TOTAL €25.00');assert.equal(parseReceipt(currencies.result.lines).currency,'');
const credit=await twoPass('VAT CREDIT NOTE\nTOTAL £45.00','SUPPLIER\nTOTAL £45.00');assert.equal(parseReceipt(credit.result.lines).unsupported,true);
const combined=await twoPass('TOTAL £120.00\nVAT £20.00','TOTAL £120.00\nVAT £21.00\nRATE NET VAT GROSS\n20% 100.00 20.00 120.00');assert.equal(parseReceipt(combined.result.lines).vat,'','A conflicting OCR field cannot be inferred from one pass');
console.log('Independent photo-reading passes with conflicting VAT, subtotal, dates, actual payment, currencies or credit note indicators withhold those fields or block the document.');
const identity=await twoPass('Supplier: ABC Timber\nTAX INVOICE\nInvoice no: A-100\nOrder no: PO-1\nTotal £150.00\nTotal due £100.00','Supplier: A8C Timber\nTAX INVOICE\nInvoice no: A-700\nOrder no: PO-2\nTotal £150.00\nTotal amount due £90.00');
const reviewedIdentity=parseReceipt(identity.result.lines);
assert.equal(reviewedIdentity.total,'150.00');assert.equal(reviewedIdentity.reference,'');assert.equal(reviewedIdentity.supplier,'');assert.equal(reviewedIdentity.balanceDue,'');
assert.match(reviewedIdentity.warnings.join(' '),/document reference/);

// Local shadow normalization must preserve alpha and coordinates, reduce
// background disparity, and leave flat/invalid rasters unchanged.
const width=128,height=96,pixels=new Uint8ClampedArray(width*height*4);
for(let y=0;y<height;y++)for(let x=0;x<width;x++){let p=(y*width+x)*4;pixels[p]=pixels[p+1]=pixels[p+2]=x<width/2?100:220;pixels[p+3]=255;if(x===20||x===100)pixels[p]=pixels[p+1]=pixels[p+2]=x<width/2?30:65;}
assert.equal(normalizeReceiptLighting(pixels,width,height),true);assert.equal(pixels[3],255);assert.ok(Math.abs(pixels[(48*width+10)*4]-pixels[(48*width+118)*4])<25);assert.ok(pixels[(48*width+20)*4]<pixels[(48*width+10)*4]);
assert.equal(normalizeReceiptLighting(new Uint8ClampedArray(64),width,height),false);
const visual=candidateQuality({confidence:95,lines:[{text:'£120.00',bbox:{x0:600,x1:700,y0:40,y1:50}},{text:'TOTAL',bbox:{x0:20,x1:100,y0:40,y1:50}}]});assert.equal(visual.total,'120.00');
const wrongPunctuation=await twoPass('Subtotal £23213\nVAT £4.63\nTOTAL £27.76','Subtotal £23.13\nVAT £4.63\nTOTAL £27.76');assert.equal(parseReceipt(wrongPunctuation.result.lines).subtotal,'');assert.equal(parseReceipt(wrongPunctuation.result.lines).total,'27.76');
const wrongBoth=await twoPass('Subtotal £23213\nVAT £4.63\nTOTAL £27.76','Subtotal £23213\nVAT £4.63\nTOTAL £27.76');const wrongDraft=parseReceipt(wrongBoth.result.lines);assert.equal(wrongDraft.subtotal,'');assert.equal(wrongDraft.vat,'');assert.match(wrongDraft.warnings.join(' '),/do not reconcile/);
console.log('PASS local shadow normalization and geometry-aware OCR comparison, lost decimal safeguards.');
