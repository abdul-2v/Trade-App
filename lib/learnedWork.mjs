import {documentPricePence,documentQuantity,linePence} from './documentMoney.mjs';
// Deterministic private learning. Only the current account's bounded history
// is supplied. Never copy customers, addresses, invoice identifiers or notes.
const invalidStatus=new Set(['void','cancelled','declined','draft']);
const keyFor=line=>JSON.stringify([line.kind,line.description.toLowerCase().replace(/\s+/g,' '),line.unit]);
function cleanLine(raw){
 if(!raw||typeof raw.description!=='string'||!raw.description.trim()||raw.unit_price==null||String(raw.unit_price).trim()===''||typeof raw.unit_price==='boolean'||raw.quantity==null||typeof raw.quantity==='boolean')return null;
 const cents=documentPricePence(raw.unit_price),qty=documentQuantity(raw.quantity);const price=cents===null?NaN:cents/100;
 if(!Number.isFinite(price)||price<0||price>1000000||qty===null)return null;
 return {kind:['labour','material','other'].includes(raw.kind)?raw.kind:'other',description:raw.description.trim().slice(0,300),quantity:qty,unit_price:price,unit:String(raw.unit||'item').trim().toLowerCase().slice(0,30)||'item'};
}
const timeOf=doc=>{const n=Date.parse(doc?.created_at||doc?.createdAt||'');return Number.isFinite(n)?n:0;};
const docKind=d=>d._kind||((d.invoice_no!=null||d.quote_id||d.status==='paid')?'invoice':(d.quote_no!=null||d.status==='converted'||d.status==='accepted')?'quote':'record');
function validDocs(history){
 const docs=(Array.isArray(history)?history:[]).filter(x=>x&&typeof x==='object'&&!invalidStatus.has(x.status)).sort((a,b)=>timeOf(b)-timeOf(a)).slice(0,500);
 const issuedQuoteIds=new Set(docs.filter(d=>docKind(d)==='invoice'&&['sent','paid'].includes(d.status)&&d.quote_id).map(d=>String(d.quote_id)));
 const seen=new Set();
 return docs.filter(d=>{
  if(d.id!=null&&docKind(d)==='quote'&&issuedQuoteIds.has(String(d.id)))return false;
  const id=docKind(d)+':'+String(d.id);
  if(d.id!=null&&seen.has(id))return false;
  if(d.id!=null)seen.add(id);
  return Array.isArray(d.items||d.lines);
 });
}
export function learnedWork(history=[]){
 const grouped=new Map();
 for(const doc of validDocs(history)){
  const seen=new Set();
  for(const raw of (doc.items||doc.lines).slice(0,200)){
   const line=cleanLine(raw);if(!line)continue;
   const key=keyFor(line);if(seen.has(key))continue;seen.add(key);
   const previous=grouped.get(key);
   if(previous){previous.count++;previous.prices.push(line.unit_price);}
   else grouped.set(key,{line,count:1,prices:[line.unit_price],lastRecorded:timeOf(doc)?new Date(timeOf(doc)).toISOString():null});
  }
 }
 return [...grouped.values()].sort((a,b)=>b.count-a.count).slice(0,70).map(({line,count,prices,lastRecorded})=>{
  prices.sort((a,b)=>a-b);const m=Math.floor(prices.length/2);
  const median=prices.length%2?prices[m]:(prices[m-1]+prices[m])/2;
  return {line,count,typicalPrice:Math.round(median*100)/100,minPrice:prices[0],maxPrice:prices.at(-1),lastRecorded};
 });
}
/** Reuse recurring, complete line sets from at least two independent records.
 * Quantity and price always come from a single latest document, never an
 * invented average quote. Mixed labour/materials remain separate.
 */
export function learnedBundles(history=[]){
 const groups=new Map();
 for(const doc of validDocs(history)){
  const raws=doc.items||doc.lines;
  if(raws.length<2||raws.length>12)continue;
  const lines=raws.map(cleanLine);
  if(lines.some(x=>!x))continue;
  const keys=lines.map(keyFor);
  if(new Set(keys).size!==keys.length)continue; // ambiguous duplicate line, no inferred bundle
  const signature=JSON.stringify([...keys].sort());
  const previous=groups.get(signature);
  if(previous){previous.count++;continue;}
  const subtotal=lines.reduce((sum,x)=>sum+linePence(x),0)/100;
  if(!Number.isFinite(subtotal)||subtotal>10000000)continue;
  groups.set(signature,{id:signature,label:(lines.find(x=>x.kind==='labour')||lines[0]).description,lines,count:1,subtotal,lastRecorded:timeOf(doc)?new Date(timeOf(doc)).toISOString():null});
 }
 return [...groups.values()].filter(x=>x.count>=2).sort((a,b)=>b.count-a.count).slice(0,20);
}
