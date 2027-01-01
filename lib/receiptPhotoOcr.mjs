import {normalizeReceiptFinancialText} from './receiptFinancialText.mjs';
// Legacy-binary photo reader. The only network requests are version-pinned
// OCR library/model downloads. The user's image is passed as local JPEG data,
// never a URL or request body. The native module remains the preferred reader.
export const PHOTO_OCR_BASE='https://receipt-ocr.tradar.invalid/';
export const PHOTO_OCR_MAX_BASE64=20*1024*1024;
const library='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/';
const core='https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/';
const language='https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/';
// Bounded, local contrast stretch. Preserve the original pass.
export function stretchReceiptContrast(pixels){
 const histogram=new Uint32Array(256);
 const n=Math.floor(pixels.length/4);if(n<16)return false;
 for(let i=0;i<pixels.length;i+=4){const v=Math.round(.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2]);histogram[v]++;}
 let count=0,low=0,high=255,mid=128;const tail=Math.max(1,Math.floor(n*.005));
 while(low<255&&count+histogram[low]<tail){count+=histogram[low++];}
 count=0;while(high>0&&count+histogram[high]<tail){count+=histogram[high--];}
 count=0;for(let i=0;i<256;i++){count+=histogram[i];if(count>=n/2){mid=i;break;}}
 if(high-low<15)return false;
 const invert=mid<90;
 if(!invert&&high-low>=200)return false;
 const range=high-low;
 for(let i=0;i<pixels.length;i+=4){const v=Math.round(.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2]);const scaled=Math.max(0,Math.min(255,Math.round((v-low)*255/range)));const gray=invert?255-scaled:scaled;pixels[i]=gray;pixels[i+1]=gray;pixels[i+2]=gray;}
 return true;
}
// Correct uneven illumination using a small grid of local bright-paper
// estimates; interpolate instead of creating seams. The user photo is never
// uploaded and geometry stays identical to the original pass.
export function normalizeReceiptLighting(pixels,width,height){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<32||height<32||width*height>12_000_000||pixels.length!==width*height*4)return false;
 const cell=Math.max(48,Math.min(128,Math.round(Math.min(width,height)/12))),cols=Math.ceil(width/cell),rows=Math.ceil(height/cell),grid=new Float32Array(cols*rows);
 const histogram=new Uint32Array(256);let min=255,max=0,avg=0;
 for(let gy=0;gy<rows;gy++)for(let gx=0;gx<cols;gx++){
  histogram.fill(0);let count=0;
  for(let y=gy*cell;y<Math.min(height,(gy+1)*cell);y+=2)for(let x=gx*cell;x<Math.min(width,(gx+1)*cell);x+=2){const p=(y*width+x)*4,v=Math.round(.299*pixels[p]+.587*pixels[p+1]+.114*pixels[p+2]);histogram[v]++;count++;}
  let sum=0,v=0;const target=Math.max(1,Math.ceil(count*.88));while(v<255&&sum+histogram[v]<target)sum+=histogram[v++];
  grid[gy*cols+gx]=v;min=Math.min(min,v);max=Math.max(max,v);avg+=v;
 }
 avg/=grid.length;
 // Do not attempt to turn a dark background or a flat blank image into paper.
 if(avg<70||max-min<24||max<100)return false;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 for(let y=0;y<height;y++){
  const fy=clamp((y+.5)/cell-.5,0,rows-1),y0=Math.floor(fy),y1=Math.min(rows-1,y0+1),ty=fy-y0;
  for(let x=0;x<width;x++){
   const fx=clamp((x+.5)/cell-.5,0,cols-1),x0=Math.floor(fx),x1=Math.min(cols-1,x0+1),tx=fx-x0;
   const a=grid[y0*cols+x0]*(1-tx)+grid[y0*cols+x1]*tx,b=grid[y1*cols+x0]*(1-tx)+grid[y1*cols+x1]*tx,background=Math.max(40,a*(1-ty)+b*ty);
   const p=(y*width+x)*4,v=.299*pixels[p]+.587*pixels[p+1]+.114*pixels[p+2];
   // Normalize relative to local paper. Slight contrast expansion separates faint thermal text.
   const scaled=clamp(Math.round(255-(background-v)*325/background),0,255);pixels[p]=scaled;pixels[p+1]=scaled;pixels[p+2]=scaled;
  }
 }
 return true;
}
// Bridge-side quality is deliberately conservative. It does not infer
// amounts or merge two uncertain documents into a synthetic receipt.
export function candidateQuality(data){
 const lines=Array.isArray(data?.lines)?data.lines.filter(l=>l&&String(l.text||'').trim()):[];
 const boxes=lines.map(l=>({text:String(l.text).trim(),b:l.bbox}));
 let text=lines.length?lines.map(l=>String(l.text||'')).join('\n'):String(data?.text||'');
 // Sparse OCR may emit the left and right cells as separate lines. Join
 // only observations on the same visual baseline, exactly as review does.
 if(boxes.length&&boxes.every(({b})=>b&&[b.x0,b.y0,b.x1,b.y1].every(Number.isFinite)&&b.y1>b.y0)){
  const grouped=[];
  boxes.sort((a,b)=>(a.b.y0+a.b.y1)-(b.b.y0+b.b.y1)||a.b.x0-b.b.x0);
  for(const o of boxes){const center=(o.b.y0+o.b.y1)/2,height=o.b.y1-o.b.y0,row=grouped.at(-1);
   if(row&&Math.abs(center-row.center)<=Math.min(height,row.height)*.55)row.parts.push(o);else grouped.push({center,height,parts:[o]});}
  text=grouped.map(r=>r.parts.sort((a,b)=>a.b.x0-b.b.x0).map(o=>o.text).join(' ')).join('\n');
 }
 const rows=text.split(/\r?\n/).map(normalizeReceiptFinancialText);
 const currency='£|GBP|€|EUR|US\\$|USD|CA\\$|CAD|AU\\$|AUD|NZ\\$|NZD|SGD|HKD|RM|MYR|INR|JPY|CHF|\\$';
 const match=(label,allowNegative=false)=>{
  const expression=new RegExp('^(?:'+label+')\\s*:?\\s*'+(allowNegative?'[-−]?\\s*':'')+'('+currency+')?\\s*((?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\\.[0-9]{2})?)(?:\\s+('+currency+'))?$','i');
  const values=[...new Set(rows.map(line=>{const m=line.match(expression);if(!m||!m[1]&&!m[3]&&!m[2].includes('.'))return '';const n=Number(m[2].replace(/,/g,''));return Number.isFinite(n)&&n<=1000000?n.toFixed(2):'';}).filter(Boolean))];
  return {value:values.length===1?values[0]:'',conflict:values.length>1};
 };
 const fields={
  total:match('grand total|gross (?:total|amount)|invoice total|takeout total|total(?: amount| amt| gross)?|total(?: amount| amt| sales)? ?\\(?inc(?:l(?:uding|usive)?)?\\.? (?:of )?(?:VAT|tax|GST)(?: ?@ ?[0-9]+(?:\\.[0-9]+)?%)?\\)?'),
  vat:match('VAT|VAT total|total VAT|total tax|sales tax'),
  subtotal:match('sub\\s*total|net total|net amount|total excl(?:uding)?\\.? VAT'),
  paid:match('amount paid|total paid|paid amount|paid total|payment received'),
  due:match('balance (?:due|outstanding|payable)|(?:total )?amount (?:outstanding|due|payable|to pay)|total (?:due|outstanding|payable|to pay)|remaining (?:balance|amount)'),
  discount:match('total discount|discount(?:s)?(?: total)?|promotional discount',true),
 };
 const canonDate=raw=>{
  let m=raw.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/),y,mo,d;
  if(m){y=+m[1];mo=+m[2];d=+m[3];}else{m=raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})$/);if(!m)return '';y=+m[3];mo=+m[2];d=+m[1];if(d<=12&&mo>12){const t=d;d=mo;mo=t;}if(y<100)y+=2000;}
  if(y<1900||y>2100)return '';const date=new Date(Date.UTC(y,mo-1,d));return date.getUTCFullYear()===y&&date.getUTCMonth()===mo-1&&date.getUTCDate()===d?date.toISOString().slice(0,10):'';
 };
 const dates=label=>{const pattern=new RegExp('^(?:'+label+')\\s*:?\\s*(\\d{1,4}[-/.]\\d{1,2}[-/.]\\d{1,4})$','i');const values=[...new Set(rows.map(l=>l.match(pattern)?.[1]).filter(Boolean).map(canonDate).filter(Boolean))];return {value:values.length===1?values[0]:'',conflict:values.length>1};};
 fields.date=dates('invoice date|receipt date|transaction date|date');
 fields.paymentDate=dates('paid on|payment date|transaction date');
 const currencies=[['GBP',/£|\bGBP\b/i],['EUR',/€|\bEUR\b/i],['USD',/\bUSD\b|US\$/i],['CAD',/\bCAD\b|CA\$/i],['AUD',/\bAUD\b|AU\$/i],['NZD',/\bNZD\b|NZ\$/i],['SGD',/\bSGD\b/i],['HKD',/\bHKD\b/i],['MYR',/\b(?:MYR|RM)\b|RM(?=\d)/i],['INR',/\bINR\b/i],['JPY',/\bJPY\b/i],['CHF',/\bCHF\b/i]].filter(([,p])=>p.test(text)).map(([c])=>c);
 const ambiguousDollar=/\$/.test(text)&&!currencies.some(c=>['USD','CAD','AUD','NZD','SGD','HKD'].includes(c));
 fields.currency={value:currencies.length===1&&!ambiguousDollar?currencies[0]:'',conflict:currencies.length>1||ambiguousDollar};
 const invoice=/\binvoice\b|\binv\s*(?:no\.?\b|number\b|ref\b|#)/i.test(text),docRefs=new Set();
 for(const row of rows)for(const ref of row.matchAll(/\b(invoice|inv|receipt)\s*(?:number|no\.?|ref(?:erence)?|id|#|:)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{1,39})\b/gi)){
  if(invoice?/^(?:invoice|inv)$/i.test(ref[1]):/^receipt$/i.test(ref[1]))docRefs.add(ref[2].toUpperCase());
 }
 fields.reference={value:docRefs.size===1?[...docRefs][0]:'',conflict:docRefs.size>1};
 const explicitSuppliers=[...new Set(rows.slice(0,9).map(row=>row.match(/^(?:supplier|seller|vendor|sold by|from)\s*:\s*(.+)$/i)?.[1]).filter(Boolean).map(v=>v.trim().replace(/\s+/g,' ').toUpperCase()))];
 fields.supplier={value:explicitSuppliers.length===1?explicitSuppliers[0]:'',conflict:explicitSuppliers.length>1};

 const confidence=Number.isFinite(data?.confidence)?data.confidence:0;
 const unsupported=rows.slice(0,12).some(l=>/^(?:(?:vat\s+)?credit note|refund receipt|return receipt|pro[ -]?forma invoice|quotation(?:\s*$|\s+(?:no|number))|estimate only)\b/i.test(l));
 const pence=v=>v?Math.round(Number(v)*100):null;
 const g=pence(fields.total.value),n=pence(fields.subtotal.value),v=pence(fields.vat.value),p=pence(fields.paid.value),d=pence(fields.due.value),discount=pence(fields.discount.value);
 const sums=[];if(g!==null&&n!==null&&v!==null)sums.push(Math.abs(n+v-g)<=1||discount!==null&&Math.abs(n+v-discount-g)<=1);
 if(g!==null&&p!==null&&d!==null)sums.push(Math.abs(p+d-g)<=1);
 const taxMismatch=g!==null&&((n!==null&&v!==null&&Math.abs(n+v-g)>1&&(discount===null||Math.abs(n+v-discount-g)>1))||(v!==null&&v>g)||(n!==null&&n>g&&(discount===null||n-discount>g+1)));
 const paymentMismatch=g!==null&&((p!==null&&d!==null&&Math.abs(p+d-g)>1)||[p,d].some(x=>x!==null&&x>g));
 const mismatch=taxMismatch||paymentMismatch;
 const conflicting=Object.values(fields).some(f=>f.conflict);
 return {fields,total:fields.total.value,confidence,unsupported,mismatch,taxMismatch,paymentMismatch,conflicting,score:confidence+Math.min(20,rows.filter(x=>x.length>2).length)+(fields.total.value?25:0)+Object.values(fields).filter(f=>f.value).length*2+(sums.includes(true)?12:0)-(mismatch?25:0)-(conflicting?20:0)};
}
export function candidateWarnings(first,second){
 const warnings=[];
 for(const key of Object.keys(first.fields)){
  const a=first.fields[key],b=second?.fields[key];
  if(a.conflict||b?.conflict||(a.value&&b?.value&&a.value!==b.value))warnings.push(key+'-conflict');
 }
 if(first.unsupported||second?.unsupported)warnings.push('unsupported-document');
 return warnings;
}
export const PHOTO_OCR_HTML=`<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: ${library} ${core}; worker-src blob:; connect-src ${library} ${core} ${language}; img-src data: blob:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; object-src 'none'">
<meta name="referrer" content="no-referrer">
<script src="${library}tesseract.min.js" integrity="sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F" crossorigin="anonymous"></script></head><body>
<script>
(function(){
 let busy=false;
 const send=(payload)=>window.ReactNativeWebView.postMessage(JSON.stringify(payload));
 const message=(text)=>send({type:'error',message:text});
 const imageFromData=(base64)=>new Promise((resolve,reject)=>{
   const image=new Image();
   image.onload=()=>resolve(image);
   image.onerror=()=>reject(new Error('Image could not be opened.'));
   image.src='data:image/jpeg;base64,'+base64;
 });
 const clamp=(n)=>Math.max(0,Math.min(1,n));
 const stretchReceiptContrast=${stretchReceiptContrast.toString()};
 const normalizeReceiptLighting=${normalizeReceiptLighting.toString()};
 const normalizeReceiptFinancialText=${normalizeReceiptFinancialText.toString()};
 const candidateQuality=${candidateQuality.toString()};
 const candidateWarnings=${candidateWarnings.toString()};
 window.readReceiptPhoto=async function(base64){
   if(busy)return;busy=true;
   let worker;
   try{
     if(!window.Tesseract||typeof Tesseract.createWorker!=='function')throw new Error('The photo reader could not download. Connect to the internet and try again.');
     if(typeof base64!=='string'||!base64.length||base64.length>${PHOTO_OCR_MAX_BASE64})throw new Error('The image is too large or could not be read.');
     const image=await imageFromData(base64);
     const longest=Math.max(image.naturalWidth,image.naturalHeight);
     const scale=Math.min(3600/longest,Math.max(1,1800/longest),2);
     const canvas=document.createElement('canvas');
     canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
     canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
     const ctx=canvas.getContext('2d');
     if(!ctx)throw new Error('The image could not be prepared.');
     ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
     ctx.drawImage(image,0,0,canvas.width,canvas.height);
     worker=await Tesseract.createWorker('eng',1,{
       workerPath:'${library}worker.min.js',corePath:'${core}',langPath:'${language.slice(0,-1)}',
       workerBlobURL:true,cacheMethod:'none',
       logger:(m)=>{if(m.status==='recognizing text')send({type:'progress',progress:Math.max(0,Math.min(1,Number(m.progress)||0))});},
       errorHandler:()=>{message('The photo reader could not finish. Try another photo or enter the details manually.');}
     });
     const result=await worker.recognize(canvas);
     let data=result.data||{};
     const first=candidateQuality(data);let warnings=candidateWarnings(first);
     // Retry only weak/missing totals, at most once and locally.
     if((first.confidence<82||!first.total||first.mismatch||first.conflicting)&&typeof ctx.getImageData==='function'&&typeof ctx.putImageData==='function'){
       try{
         const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
         const changed=normalizeReceiptLighting(pixels.data,canvas.width,canvas.height)||stretchReceiptContrast(pixels.data);
         if(changed||typeof worker.setParameters==='function'){
           if(changed)ctx.putImageData(pixels,0,0);
           if(typeof worker.setParameters==='function')await worker.setParameters({tessedit_pageseg_mode:'11'});
           const alternate=(await worker.recognize(canvas)).data||{};
           const second=candidateQuality(alternate);
           warnings=candidateWarnings(first,second);
           if(!warnings.includes('total-conflict')&&second.score>first.score+3)data=alternate;
         }
       }catch{/* Preserve successful original read if enhancement failed. */}
     }
     const chosen=candidateQuality(data);
     if(chosen.taxMismatch)warnings.push('ocr-tax-mismatch');
     if(chosen.paymentMismatch)warnings.push('ocr-payment-mismatch');
     warnings=[...new Set(warnings)];
     let lines=(Array.isArray(data.lines)?data.lines:[]).slice(0,1001).map(line=>{
       const text=String(line.text||'').trim().slice(0,500);
       const b=line.bbox;
       if(!b||![b.x0,b.y0,b.x1,b.y1].every(Number.isFinite))return {text};
       const left=clamp(b.x0/canvas.width),top=clamp(b.y0/canvas.height);
       return {text,page:0,x:left,y:top,width:Math.max(0,clamp(b.x1/canvas.width)-left),height:Math.max(0,clamp(b.y1/canvas.height)-top)};
     }).filter(line=>line.text);
     if(!lines.length)lines=String(data.text||'').split(/\\r?\\n/).map(text=>({text:text.trim().slice(0,500)})).filter(line=>line.text).slice(0,1001);
     if(warnings.length&&lines.length){lines[0].reviewWarnings=warnings;if(warnings.includes('total-conflict'))lines[0].reviewWarning='total-conflict';}
     send({type:'result',lines});
   }catch(e){message(e&&e.message?String(e.message).slice(0,200):'Unable to read this photo.');}
   finally{if(worker)try{await worker.terminate();}catch{}}
 };
 send({type:'ready'});
})();
</script></body></html>`;
export function photoOcrInjection(base64){
 if(typeof base64!=='string'||!base64.length||base64.length>PHOTO_OCR_MAX_BASE64||!/^[A-Za-z0-9+/]+={0,2}$/.test(base64))throw new Error('Choose a readable photo up to 15 MB.');
 return 'window.readReceiptPhoto('+JSON.stringify(base64)+');true;';
}
export function readPhotoOcrMessage(raw){
 if(typeof raw!=='string'||raw.length>1024*1024)return null;
 try{
  const data=JSON.parse(raw);
  if(data?.type==='ready')return {type:'ready'};
  if(data?.type==='progress'&&Number.isFinite(data.progress))return {type:'progress',progress:Math.min(1,Math.max(0,data.progress))};
  if(data?.type==='error')return {type:'error',message:typeof data.message==='string'?data.message.slice(0,200):'Unable to read this photo.'};
  if(data?.type!=='result'||!Array.isArray(data.lines)||data.lines.length>1000)return null;
  return {type:'result',lines:data.lines.flatMap(o=>{
   if(!o||typeof o.text!=='string'||!o.text.trim())return [];
   const text=o.text.trim().slice(0,500);
   if(o.page!==undefined&&(!Number.isInteger(o.page)||o.page<0||o.page>=5))return [];
   const page=o.page??0;
   const allowed=['total-conflict','vat-conflict','subtotal-conflict','paid-conflict','due-conflict','discount-conflict','date-conflict','paymentDate-conflict','currency-conflict','supplier-conflict','reference-conflict','unsupported-document','ocr-tax-mismatch','ocr-payment-mismatch'];
   const warnings=Array.isArray(o.reviewWarnings)?[...new Set(o.reviewWarnings.filter(w=>allowed.includes(w)))]:[];
   const warning={...(o.reviewWarning==='total-conflict'?{reviewWarning:'total-conflict'}:{}),...(warnings.length?{reviewWarnings:warnings}:{})};
   if(![o.x,o.y,o.width,o.height].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!o.width||!o.height)return [{text,...warning,page}];
   return [{text,...warning,page,x:o.x,y:o.y,width:Math.min(o.width,1-o.x),height:Math.min(o.height,1-o.y)}];
  })};
 }catch{return null;}
}
