// Legacy-binary photo reader. The only network requests are version-pinned
// OCR library/model downloads. The user's image is passed as local JPEG data,
// never a URL or request body. The native module remains the preferred reader.
export const PHOTO_OCR_BASE='https://receipt-ocr.tradar.invalid/';
export const PHOTO_OCR_MAX_BASE64=20*1024*1024;
const library='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/';
const core='https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/';
const language='https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int/';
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
 window.readReceiptPhoto=async function(base64){
   if(busy)return;busy=true;
   let worker;
   try{
     if(!window.Tesseract||typeof Tesseract.createWorker!=='function')throw new Error('The photo reader could not download. Connect to the internet and try again.');
     if(typeof base64!=='string'||!base64.length||base64.length>${PHOTO_OCR_MAX_BASE64})throw new Error('The image is too large or could not be read.');
     const image=await imageFromData(base64);
     const scale=Math.min(1,3000/Math.max(image.naturalWidth,image.naturalHeight));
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
     const data=result.data||{};
     let lines=(Array.isArray(data.lines)?data.lines:[]).slice(0,1001).map(line=>{
       const text=String(line.text||'').trim().slice(0,500);
       const b=line.bbox;
       if(!b||![b.x0,b.y0,b.x1,b.y1].every(Number.isFinite))return {text};
       const left=clamp(b.x0/canvas.width),top=clamp(b.y0/canvas.height);
       return {text,page:0,x:left,y:top,width:Math.max(0,clamp(b.x1/canvas.width)-left),height:Math.max(0,clamp(b.y1/canvas.height)-top)};
     }).filter(line=>line.text);
     if(!lines.length)lines=String(data.text||'').split(/\\r?\\n/).map(text=>({text:text.trim().slice(0,500)})).filter(line=>line.text).slice(0,1001);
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
   if(![o.x,o.y,o.width,o.height].every(v=>Number.isFinite(v)&&v>=0&&v<=1)||!o.width||!o.height)return [{text}];
   return [{text,page:0,x:o.x,y:o.y,width:Math.min(o.width,1-o.x),height:Math.min(o.height,1-o.y)}];
  })};
 }catch{return null;}
}
