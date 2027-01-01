import {normalizeReceiptFinancialText} from './receiptFinancialText.mjs';
// Private PDF fallback for existing Expo binaries. Uses pinned, hash-checked
// PDF.js and the existing local OCR engine. The selected PDF is not uploaded.
import {PHOTO_OCR_BASE,PHOTO_OCR_MAX_BASE64,candidateQuality,candidateWarnings,normalizeReceiptLighting,stretchReceiptContrast} from './receiptPhotoOcr.mjs';
export const PDF_JS_BASE='https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/legacy/build/';
export const PDF_JS_HASH='0d29c4871eff0b72f3896825f2673ddf7dfbccf815a7095a5d14f5aa68fab0e5';
export const PDF_WORKER_HASH='7fc442c268d107d656755252cf38c422a88e825b7f0caaac6a5f58364dff4179';
const library='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/';
const core='https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/';
const language='https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/';
// PDF text geometry (PDF coordinates are bottom-up; the viewport is top-down).
// Keep each text item separate so the main reader can reconstruct rows.
export function pdfTextObservations(content,viewport,page){
 const clamp=n=>Math.max(0,Math.min(1,n));
 if(!Array.isArray(content?.items)||!viewport||!Number.isFinite(viewport.width)||!Number.isFinite(viewport.height)||viewport.width<=0||viewport.height<=0||!Array.isArray(viewport.transform))return [];
 const a=viewport.transform,observations=[];
 for(const item of content.items){
  if(typeof item?.str!=='string'||!item.str.trim()||!Array.isArray(item.transform)||item.transform.length!==6)continue;
  const b=item.transform;const [x,y]=[a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]];
  const xx=a[0]*b[0]+a[2]*b[1],xy=a[1]*b[0]+a[3]*b[1],yx=a[0]*b[2]+a[2]*b[3],yy=a[1]*b[2]+a[3]*b[3];
  const h=Math.hypot(yx,yy),w=item.width*viewport.scale;
  // Mixed orthogonal text and rotation can make rows unreliable. Render
  // and OCR rather than pretending we have normal horizontal geometry.
  if(![x,y,xx,xy,h,w].every(Number.isFinite)||h<=0||w<=0||Math.abs(xy)>Math.abs(xx)*.25||xx<0)continue;
  const left=clamp(x/viewport.width),top=clamp((y-h)/viewport.height),right=clamp((x+w)/viewport.width),bottom=clamp(y/viewport.height);
  if(right<=left||bottom<=top)continue;
  observations.push({text:item.str.trim().slice(0,500),page,x:left,y:top,width:right-left,height:bottom-top});
  if(observations.length>1000)break;
 }
 return observations;
}
export function usablePdfText(lines){
 if(!Array.isArray(lines)||lines.length<4)return false;
 const text=lines.map(l=>l.text).join(' '),chars=text.replace(/\s/g,'');
 if(chars.length<45||(/[\uFFFD\u0000-\u0008]/.test(chars))||!/[a-z]{3}/i.test(text))return false;
 const readable=chars.match(/[\p{L}\p{N}£€$.,:/#@%&()\-+]/gu)?.length??0;
 return readable/chars.length>=.85&&(/\d/.test(text));
}
export const PDF_OCR_HTML=`<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob: ${library} ${core}; worker-src blob:; connect-src ${PDF_JS_BASE} ${library} ${core} ${language}; img-src data: blob:; font-src data: blob:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; object-src 'none'">
<meta name="referrer" content="no-referrer"></head><body><script>
(function(){
 const send=p=>window.ReactNativeWebView.postMessage(JSON.stringify(p));
 const pdfTextObservations=${pdfTextObservations.toString()};
 const usablePdfText=${usablePdfText.toString()};
 const normalizeReceiptFinancialText=${normalizeReceiptFinancialText.toString()};
 const candidateQuality=${candidateQuality.toString()};
 const candidateWarnings=${candidateWarnings.toString()};
 const normalizeReceiptLighting=${normalizeReceiptLighting.toString()};
 const stretchReceiptContrast=${stretchReceiptContrast.toString()};
 const clamp=n=>Math.max(0,Math.min(1,n));
 let busy=false;
 async function checkedModule(url,expected){
  const response=await fetch(url,{credentials:'omit',mode:'cors',redirect:'error',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('The PDF reader could not download.');
  const data=await response.arrayBuffer();if(data.byteLength>3*1024*1024)throw Error('Unexpected PDF reader package.');
  if(!window.crypto||!crypto.subtle)throw Error('PDF reader integrity checks are unavailable on this build.');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
  if(hash!==expected)throw Error('The PDF reader failed its integrity check.');
  return URL.createObjectURL(new Blob([data],{type:'text/javascript'}));
 }
 async function loadTesseract(){
  if(window.Tesseract)return;
  await new Promise((resolve,reject)=>{const element=document.createElement('script');element.src='${library}tesseract.min.js';element.integrity='sha384-GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F';element.crossOrigin='anonymous';element.onload=resolve;element.onerror=()=>reject(Error('The scanned PDF reader could not download.'));document.head.appendChild(element);});
 }
 function observationsFromOcr(data,canvas,page){
  let observations=(Array.isArray(data.lines)?data.lines:[]).slice(0,1001).map(line=>{
   const text=String(line.text||'').trim(),b=line.bbox;if(!b||![b.x0,b.y0,b.x1,b.y1].every(Number.isFinite))return {text,page};
   const x=clamp(b.x0/canvas.width),y=clamp(b.y0/canvas.height);return {text,page,x,y,width:Math.max(0,clamp(b.x1/canvas.width)-x),height:Math.max(0,clamp(b.y1/canvas.height)-y)};
  }).filter(l=>l.text);
  if(!observations.length)observations=String(data.text||'').split(/\\r?\\n/).map(text=>({text:text.trim(),page})).filter(l=>l.text).slice(0,1001);
  return observations.map(l=>({...l,text:l.text.slice(0,500)}));
 }
 window.readReceiptPdf=async function(base64){
  if(busy)return;busy=true;let pdf,task,worker,mainUrl,workerUrl,currentPage=0,pageCount=1,locked=false;
  try{
   if(typeof base64!=='string'||base64.length>${PHOTO_OCR_MAX_BASE64}||!base64.startsWith('JVBERi0'))throw Error('Choose a readable PDF up to 15 MB.');
   const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));base64='';
   if(bytes.length<5||bytes.length>15*1024*1024)throw Error('Choose a PDF up to 15 MB.');
   mainUrl=await checkedModule('${PDF_JS_BASE}pdf.min.mjs','${PDF_JS_HASH}');workerUrl=await checkedModule('${PDF_JS_BASE}pdf.worker.min.mjs','${PDF_WORKER_HASH}');
   const pdfjs=await import(mainUrl);pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
   task=pdfjs.getDocument({data:bytes,isEvalSupported:false,useWasm:false,disableFontFace:true,useSystemFonts:true,stopAtErrors:true,disableAutoFetch:true,disableRange:true,disableStream:true,maxImageSize:12000000,canvasMaxAreaInBytes:48000000});
   task.onPassword=()=>{locked=true;task.destroy();};pdf=await task.promise;
   if(pdf.numPages<1||pdf.numPages>5)throw Error('Choose a PDF with at most five pages.');pageCount=pdf.numPages;
   const all=[];
   for(let i=1;i<=pdf.numPages;i++){
    currentPage=i-1;send({type:'progress',progress:currentPage/pageCount});
    const page=await pdf.getPage(i);
    try{
     const viewport=page.getViewport({scale:1});let textLayer=[];
     try{textLayer=pdfTextObservations(await page.getTextContent(),viewport,currentPage);}catch{}
     let observations=textLayer;
     const textLength=textLayer.map(l=>l.text).join(' ').length;
     // A digital heading over a scanned receipt can masquerade as a text PDF.
     // Inspect the page for substantial raster content when the text is sparse
     // or doesn't include money. This does not fetch any external document data.
     let largeRaster=false;
     if(usablePdfText(textLayer)&&(textLength<150||!/[£€$]|\\d+\\.\\d{2}/.test(textLayer.map(l=>l.text).join(' ')))){
      try{const ops=await page.getOperatorList();largeRaster=ops.fnArray.some((op,j)=>op===pdfjs.OPS.paintImageXObject&&Number(ops.argsArray[j]?.[1])*Number(ops.argsArray[j]?.[2])>400000);}catch{}
     }
     if(!usablePdfText(textLayer)||largeRaster){
      // Raster-only or untrustworthy text layer: use actual page pixels.
      await loadTesseract();
      if(!worker)worker=await Tesseract.createWorker('eng',1,{workerPath:'${library}worker.min.js',corePath:'${core}',langPath:'${language.slice(0,-1)}',workerBlobURL:true,cacheMethod:'none',logger:m=>{if(m.status==='recognizing text')send({type:'progress',progress:clamp((currentPage+clamp(Number(m.progress)||0)*.85)/pageCount)});}});
      const scale=Math.min(3,2600/Math.max(viewport.width,viewport.height),Math.sqrt(6000000/(viewport.width*viewport.height)));
      const renderViewport=page.getViewport({scale});const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(renderViewport.width));canvas.height=Math.max(1,Math.ceil(renderViewport.height));const ctx=canvas.getContext('2d');if(!ctx)throw Error('A PDF page could not be rendered.');
      try{
       await page.render({canvasContext:ctx,canvas,viewport:renderViewport,background:'#fff'}).promise;
       if(typeof worker.setParameters==='function')await worker.setParameters({tessedit_pageseg_mode:'6'});
       let data=(await worker.recognize(canvas)).data||{};let first=candidateQuality(data),warnings=candidateWarnings(first);
       if(first.confidence<82||first.mismatch||first.conflicting){try{const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);if(normalizeReceiptLighting(pixels.data,canvas.width,canvas.height)||stretchReceiptContrast(pixels.data))ctx.putImageData(pixels,0,0);await worker.setParameters({tessedit_pageseg_mode:'11'});const next=(await worker.recognize(canvas)).data||{},second=candidateQuality(next);warnings=candidateWarnings(first,second);if(!warnings.includes('total-conflict')&&second.score>first.score+3)data=next;}catch{}}
       const chosen=candidateQuality(data);if(chosen.taxMismatch)warnings.push('ocr-tax-mismatch');if(chosen.paymentMismatch)warnings.push('ocr-payment-mismatch');
       observations=observationsFromOcr(data,canvas,currentPage);if(warnings.length&&observations.length)observations[0].reviewWarnings=[...new Set(warnings)];
      }finally{canvas.width=1;canvas.height=1;}
     }
     if(!observations.length)throw Error('Page '+i+' could not be read. Try a clearer PDF or enter its details manually.');
     all.push(...observations);if(all.length>1000)throw Error('This PDF contains too much text. Scan fewer pages at a time.');
    }finally{page.cleanup();}
   }
   send({type:'progress',progress:1});send({type:'result',lines:all});
  }catch(e){send({type:'error',message:locked?'This PDF is password protected. Choose an unlocked copy or enter the details manually.':String(e?.message||'Unable to read this PDF.').slice(0,200)});}
  finally{if(worker)try{await worker.terminate();}catch{}if(pdf)try{await pdf.destroy();}catch{}else if(task)try{await task.destroy();}catch{}if(mainUrl)URL.revokeObjectURL(mainUrl);if(workerUrl)URL.revokeObjectURL(workerUrl);}
 };
 send({type:'ready'});
})();</script></body></html>`;
export function pdfOcrInjection(base64){
 if(typeof base64!=='string'||base64.length>PHOTO_OCR_MAX_BASE64||!/^JVBERi0[A-Za-z0-9+/]*={0,2}$/.test(base64))throw Error('Choose a readable PDF up to 15 MB.');
 return 'window.readReceiptPdf('+JSON.stringify(base64)+');true;';
}
