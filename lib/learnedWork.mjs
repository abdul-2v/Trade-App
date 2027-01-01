import {documentPricePence,documentQuantity,linePence} from './documentMoney.mjs';
// Private, bounded history; never copy customer details or infer a market
// rate. An issued invoice is not the same evidence as an offered quote.
const keyFor=line=>JSON.stringify([line.kind,line.description.toLowerCase().replace(/\s+/g,' '),line.unit]);
const sourceLabel={invoiced:'issued invoice',accepted:'accepted quote',quoted:'offered quote'};
const priority={invoiced:3,accepted:2,quoted:1};
function cleanLine(raw){
 if(!raw||typeof raw.description!=='string'||!raw.description.trim()||typeof raw.unit!=='string'||!raw.unit.trim())return null;
 const cents=documentPricePence(raw.unit_price),qty=documentQuantity(raw.quantity);
 if(cents===null||qty===null)return null;
 return {kind:['labour','material','other'].includes(raw.kind)?raw.kind:'other',description:raw.description.trim().slice(0,300),quantity:qty,unit_price:cents/100,unit:raw.unit.trim().toLowerCase().slice(0,30)};
}
const timeOf=doc=>{const n=Date.parse(doc?.created_at||doc?.createdAt||doc?.invoice_date||doc?.invoiceDate||doc?.quote_date||doc?.quoteDate||'');return Number.isFinite(n)?n:0;};
const docKind=d=>d._kind||((d.invoice_no!=null||d.invoiceNo!=null||d.quote_id||d.quoteId||d.status==='paid')?'invoice':(d.quote_no!=null||d.quoteNo!=null||d.status==='converted'||d.status==='accepted')?'quote':null);
const basisOf=d=>docKind(d)==='invoice'&&['sent','paid'].includes(d.status)?'invoiced':docKind(d)==='quote'&&['accepted','converted'].includes(d.status)?'accepted':docKind(d)==='quote'&&d.status==='sent'?'quoted':null;
const quoteLink=d=>String(d.quote_id||d.quoteId||'');
function validDocs(history){
 const entries=new Map(),conflicts=new Set();
 for(const d of Array.isArray(history)?history:[]){
  if(!d||typeof d!=='object'||!d.id||!docKind(d))continue;
  const id=docKind(d)+':'+String(d.id);
  const raw=d.items||d.lines;
  // Duplicate identities must agree on status, link, date and all visible
  // work fields; conflicting copies are not independent evidence.
  const sig=JSON.stringify([d.status,quoteLink(d),timeOf(d),Array.isArray(raw)?raw.map(x=>cleanLine(x)):null]);
  if(entries.has(id)){if(entries.get(id).sig!==sig)conflicts.add(id);continue;}
  entries.set(id,{sig,d});
 }
 const docs=[...entries].filter(([id])=>!conflicts.has(id)).map(([,p])=>p.d).filter(d=>basisOf(d)&&Array.isArray(d.items||d.lines)).sort((a,b)=>timeOf(b)-timeOf(a)||String(a.id).localeCompare(String(b.id)));
 // Consider all loaded invoice links before the 500-record sample cap so
 // an older invoice doesn't leave its corresponding quote in the sample.
 const issuedQuoteIds=new Set(docs.filter(d=>basisOf(d)==='invoiced'&&quoteLink(d)).map(quoteLink));
 return docs.filter(d=>docKind(d)!=='quote'||!issuedQuoteIds.has(String(d.id))).slice(0,500);
}
function distinctDocumentLines(doc){
 const lines=new Map(),ambiguous=new Set();
 for(const raw of (doc.items||doc.lines).slice(0,200)){
  const line=cleanLine(raw);if(!line)continue;
  const key=keyFor(line),p=documentPricePence(line.unit_price),previous=lines.get(key);
  if(previous&&previous.p!==p){ambiguous.add(key);continue;}
  if(!previous)lines.set(key,{line,p});
 }
 return [...lines].filter(([key])=>!ambiguous.has(key)).map(([key,x])=>({key,...x}));
}
export function learnedWork(history=[]){
 const grouped=new Map();
 for(const doc of validDocs(history)){
  const basis=basisOf(doc);
  for(const {key,line,p} of distinctDocumentLines(doc)){
   const groupKey=JSON.stringify([key,basis]),previous=grouped.get(groupKey);
   if(previous){previous.count++;previous.pence.push(p);}
   else grouped.set(groupKey,{id:groupKey,line,basis,sourceLabel:sourceLabel[basis],count:1,pence:[p],lastRecorded:timeOf(doc)?new Date(timeOf(doc)).toISOString():null});
  }
 }
 return [...grouped.values()].sort((a,b)=>priority[b.basis]-priority[a.basis]||b.count-a.count||a.id.localeCompare(b.id)).slice(0,70).map(({pence,...r})=>{
  pence.sort((a,b)=>a-b);const m=Math.floor(pence.length/2);
  const median=pence.length%2?pence[m]:Math.floor((pence[m-1]+pence[m]+1)/2);
  return {...r,typicalPrice:median/100,minPrice:pence[0]/100,maxPrice:pence.at(-1)/100};
 });
}
/** Reuse recurring complete line sets from independent records of the same
 * source. Quantity and price always come from one latest document. */
export function learnedBundles(history=[]){
 const groups=new Map();
 for(const doc of validDocs(history)){
  const raws=doc.items||doc.lines;if(raws.length<2||raws.length>12)continue;
  const lines=raws.map(cleanLine);if(lines.some(x=>!x))continue;
  const keys=lines.map(keyFor);if(new Set(keys).size!==keys.length)continue;
  const basis=basisOf(doc),signature=JSON.stringify([basis,[...keys].sort()]);
  const previous=groups.get(signature);if(previous){previous.count++;continue;}
  const subtotal=lines.reduce((sum,x)=>sum+linePence(x),0)/100;
  if(!Number.isFinite(subtotal)||subtotal>10000000)continue;
  groups.set(signature,{id:signature,label:(lines.find(x=>x.kind==='labour')||lines[0]).description,lines,basis,sourceLabel:sourceLabel[basis],count:1,subtotal,lastRecorded:timeOf(doc)?new Date(timeOf(doc)).toISOString():null});
 }
 return [...groups.values()].filter(x=>x.count>=2).sort((a,b)=>priority[b.basis]-priority[a.basis]||b.count-a.count||a.id.localeCompare(b.id)).slice(0,20);
}
