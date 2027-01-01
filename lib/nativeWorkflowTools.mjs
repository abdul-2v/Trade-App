import {documentPricePence,documentQuantity,linePence} from './documentMoney.mjs';
import {recordPence} from './invoiceLedger.mjs';
// Native tool helpers. Device-only records are namespaced to the authenticated
// account and contain no job addresses, recipients, or customer messages.
import {accountingCSV,accountingIdentityRows, invoiceFromDictation, ukDate} from './nextWorkflows.mjs';
const list=value=>Array.isArray(value)?value:[];
const string=value=>typeof value==='string'?value.trim():'';
const norm=value=>string(value).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const clampText=(value,max)=>string(value).slice(0,max);
const MAX_PRICE=1000000;
const date=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&ukDate(value+'T12:00:00Z')===value?value:'';
const cents=value=>{
 if((typeof value!=='number'&&typeof value!=='string')||String(value).trim()==='')return null;
 const result=Number(value);
 return Number.isFinite(result)&&result>=0&&result<=10000000?Math.round(result*100):null;
};
const identity=value=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(value)?value:'';
const merchantKey=name=>string(name).toLowerCase().replace(/\s+/g,' ');
export function parseSupplierPrice(raw){
 const text=string(raw).replace(/^£\s*/,'').replace(/\u00a0/g,' ');
 if(!/^(?:\d+(?:\.\d{1,2})?|\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+,\d{1,2})$/.test(text))return null;
 const numeric=/^\d+,\d{1,2}$/.test(text)?text.replace(',','.'):text.replace(/,/g,'');
 const pence=cents(numeric);
 return pence!==null&&pence<=MAX_PRICE*100?pence/100:null;
}
const compareBasis=item=>JSON.stringify([clampText(item?.name,300).replace(/\s+/g,' ').toLowerCase(),clampText(item?.unit||'unit',30).toLowerCase()]);
const availableItem=item=>identity(item?.id)&&clampText(item?.name,300)&&item.done!==true
 &&item.quantity_confirmed!==false&&Number.isFinite(Number(item.qty))&&Number(item.qty)>0;
const ageLimit=365*24*60*60*1000;
function cleanPrices(observations,items,now){
 const byId=new Map(list(items).filter(availableItem).map(i=>[i.id,i]));
 const seen=new Set(),out=[];
 for(const obs of list(observations).slice(-2000).reverse()){
  const name=string(obs?.merchant).replace(/\s+/g,' ');
  const id=identity(obs?.itemId),line=byId.get(id),basis=string(obs?.basis);
  const price=cents(obs?.unitPrice);
  const observed=Date.parse(obs?.observedAt);
  if(!name||name.length>100||!line||basis!==compareBasis(line)||price===null||price>MAX_PRICE*100
    ||!Number.isFinite(observed)||observed>now+60000||observed<now-ageLimit)continue;
  const key=JSON.stringify([merchantKey(name),id]);if(seen.has(key))continue;seen.add(key);
  out.push({merchant:name,itemId:id,unitPrice:price/100,basis,observedAt:new Date(observed).toISOString()});
 }
 return out.reverse();
}
export function mergeSupplierPrices(items,old,name,inputs,now=Date.now()){
 const merchant=string(name).replace(/\s+/g,' ');
 if(!merchant||merchant.length>100)throw Error('Enter a supplier name of up to 100 characters.');
 const observations=cleanPrices(old,items,now);
 const canonical=observations.find(o=>merchantKey(o.merchant)===merchantKey(merchant))?.merchant||merchant;
 const active=observations.filter(o=>merchantKey(o.merchant)!==merchantKey(merchant));
 if(!observations.some(o=>merchantKey(o.merchant)===merchantKey(merchant))
   &&new Set(active.map(o=>merchantKey(o.merchant))).size>=12)throw Error('Remove a supplier before adding another. This comparison supports 12 suppliers.');
 const changes=[];
 for(const i of list(items)){
  const value=inputs?.[i?.id];
  if(typeof value!=='string'||!value.trim())continue;
  if(!availableItem(i))throw Error('Confirm the quantity of '+clampText(i?.name,100)+' in Materials Planner before comparing.');
  const parsed=parseSupplierPrice(value);
  if(parsed===null)throw Error('Enter a valid GBP price for '+clampText(i?.name,100)+'.');
  changes.push({merchant:canonical,itemId:i.id,unitPrice:parsed,basis:compareBasis(i),observedAt:new Date(now).toISOString()});
 }
 if(!changes.length)throw Error('Add at least one confirmed unit price.');
 const replaced=new Set(changes.map(o=>o.itemId));
 const candidates=[...observations.filter(o=>merchantKey(o.merchant)!==merchantKey(merchant)||!replaced.has(o.itemId)),...changes];
 if(candidates.length>2000)throw Error('This comparison is full. Remove a supplier before adding more prices.');
 return cleanPrices(candidates,items,now);
}
export function supplierCompareStorageKey(owner,kit){
 if(!identity(owner)||!identity(kit))throw Error('Sign in and choose a saved material list first.');
 return 'tradarr.native-tools.supplier-prices.v1:'+owner+':'+kit;
}
export function supplierPricesForItems(observations,items,now=Date.now()){
 return cleanPrices(observations,items,now);
}
export function savedSupplierComparison(storage,owner,kit,items,now=Date.now()){
 const raw=storage.getItem(supplierCompareStorageKey(owner,kit))||'';
 if(!raw||raw.length>600000)return [];
 try{return cleanPrices(JSON.parse(raw),items,now);}catch{return [];}
}
export function saveSupplierComparison(storage,owner,kit,items,observations,now=Date.now()){
 const clean=cleanPrices(observations,items,now);
 const id=supplierCompareStorageKey(owner,kit);
 if(!clean.length)storage.removeItem(id);
 else {const encoded=JSON.stringify(clean);if(encoded.length>600000)throw Error('This comparison is too large to save on this device. Remove a supplier and try again.');storage.setItem(id,encoded);}
 return clean;
}
const reviewsKey=owner=>{
 if(!identity(owner))throw Error('Sign in to save review status.');
 return 'tradarr.native-tools.follow-up-review.v1:'+owner;
};
// A review expires when the source date or source state changes. Keep only a
// compact deterministic signature, never the invoice balance/detail itself.
export function followUpSignature(row){
 let hash=2166136261;
 const input=JSON.stringify([row.id,row.date,row.kind,row.title,row.detail]);
 for(let n=0;n<input.length;n++){hash^=input.charCodeAt(n);hash=Math.imul(hash,16777619);}
 return (hash>>>0).toString(36);
}
export function readFollowUpReviews(storage,owner,now=Date.now()){
 const raw=storage.getItem(reviewsKey(owner))||'';
 if(!raw||raw.length>170000)return {};
 try{
  const parsed=JSON.parse(raw),result={};
  for(const [id,r] of Object.entries(parsed||{}))if(/^[iqrca]:[a-zA-Z0-9_-]{1,120}$/.test(id)&&r&&typeof r.signature==='string'
    &&/^[a-z0-9]{1,10}$/.test(r.signature)&&Number.isFinite(r.at)&&r.at>=now-ageLimit&&r.at<=now+60000)result[id]=r;
  return result;
 }catch{return {};}
}
export function updateFollowUpReview(storage,owner,row,wasReviewed,now=Date.now()){
 const next=readFollowUpReviews(storage,owner,now);
 if(!row||!/^[iqrca]:[a-zA-Z0-9_-]{1,120}$/.test(row.id))throw Error('This record cannot be reviewed on this device.');
 if(wasReviewed)delete next[row.id];
 else next[row.id]={signature:followUpSignature(row),at:now};
 const bounded=Object.fromEntries(Object.entries(next).sort((a,b)=>b[1].at-a[1].at).slice(0,500));
 if(Object.keys(bounded).length)storage.setItem(reviewsKey(owner),JSON.stringify(bounded));
 else storage.removeItem(reviewsKey(owner));
 return bounded;
}
export const hasFollowUpReview=(row,reviews)=>reviews?.[row.id]?.signature===followUpSignature(row);

const searchKinds=[
 ['jobs','Job','jobs',x=>x.issue||x.title,x=>[x.trade,x.status,x.location_label]],
 ['urgent','Urgent job','jobs',x=>x.issue||x.title,x=>[x.trade,x.status,x.location_label]],
 ['customers','Customer','customers',x=>x.name,x=>[x.email,x.phone,x.address]],
 ['invoices','Invoice','invoices',x=>'Invoice '+(x.invoice_no??x.invoiceNo??''),x=>[x.customer_name,x.description,x.status,x.invoice_date,x.due_date,x.invoice_no!=null?'INV-'+String(x.invoice_no).padStart(5,'0'):'']],
 ['quotes','Quote','quotes',x=>x.title||'Quotation',x=>[x.quote_no,x.customer_name,x.description,x.status,x.valid_until,x.quote_no!=null?'QUO-'+String(x.quote_no).padStart(5,'0'):'',x.quote_no!=null?'Q'+x.quote_no:'']],
 ['documents','Document','documents',x=>x.label,x=>[x.category]],
 ['appointments','Appointment','bookings',x=>x.title,x=>[x.address,x.status,x.starts_at]],
 ['kits','Material list','materials',x=>x.name,x=>[x.job_address,...list(x.items).map(i=>i?.name).slice(0,100)]],
];
export const searchKindsForTools=searchKinds.map(([id,title])=>({id,title}));
export function searchToolRecords(data,query,source='all'){
 const value=norm(query);if(value.length<2)return [];
 const words=value.split(' ').filter(Boolean),results=[];
 for(const [key,kind,route,title,details] of searchKinds){
  if(source!=='all'&&key!==source)continue;
  for(const item of list(data?.[key]).slice(0,500)){
   if(!item?.id)continue;
   const heading=clampText(title(item),300)||kind;
   const parts=details(item).map(x=>clampText(typeof x==='number'&&Number.isFinite(x)?String(x):x,300)).filter(Boolean);
   const headingKey=norm(heading),matched=norm(heading+' '+parts.join(' ')+' '+kind);
   const compact=value.replace(/ /g,''),phoneQuery=/^\d{6,}$/.test(compact)&&typeof item.phone==='string'&&item.phone.replace(/\D/g,'').includes(compact);
   const refQuery=/^(?:inv|quo|q)0*\d+$/i.test(compact)&&['invoices','quotes'].includes(key)&&Number(compact.replace(/[^0-9]/g,''))===Number(item.invoice_no??item.quote_no);
   if(!phoneQuery&&!refQuery&&!words.every(w=>matched.includes(w)))continue;
   const score=phoneQuery||refQuery?8:headingKey===value?6:headingKey.startsWith(value)?5:headingKey.includes(value)?4:words.every(w=>headingKey.includes(w))?3:matched.includes(value)?2:1;
   results.push({id:key+':'+item.id,kind,route,title:heading,detail:parts.slice(0,3).join(' · '),score});
  }
 }
 return results.sort((a,b)=>b.score-a.score||a.title.localeCompare(b.title,'en-GB')||a.id.localeCompare(b.id)).slice(0,60);
}
export function validAccountingRange(from,to){
 if(!date(from)||!date(to)||from>to)throw Error('Use valid dates in YYYY-MM-DD format, earliest date first.');
 return {from,to};
}
export function accountingOverview(data,from,to){
 validAccountingRange(from,to);
 const invoiceSet=accountingIdentityRows(data?.invoices,'issued',from,to),costSet=accountingIdentityRows(data?.costs,'costs',from,to),paymentSet=accountingIdentityRows(data?.payments,'recordedPayments',from,to);
 const invoices=invoiceSet.records,costs=costSet.records,payments=paymentSet.records;
 const groups=[['issued',invoices,'total','invoice_date'],['costs',costs,'amount','spent_on'],['recordedPayments',payments,'amount','paid_on']];
 const result={},monthly=new Map(),invalid=[...invoiceSet.invalid,...costSet.invalid,...paymentSet.invalid];
 for(const [kind,records,field,dateKey] of groups){
  let total=0;const seen=new Map(),conflicted=new Set();
  for(const row of records){
   const amount=recordPence(row?.[field]),id=string(row?.id);
   if(kind==='issued'&&amount!==null){const subtotal=recordPence(row.subtotal),vat=recordPence(row.vat_amount),discount=row.discount_amount==null?0:recordPence(row.discount_amount);if(subtotal===null||vat===null||discount===null||discount>subtotal||subtotal-discount+vat!==amount){invalid.push({kind,id,reason:'Invoice net, VAT or gross need reconciliation'});if(id)conflicted.add(id);continue;}}
   if(amount===null||!id||kind==='recordedPayments'&&amount<=0){invalid.push({kind,id,reason:'Missing or invalid recorded amount or ID'});if(id)conflicted.add(id);continue;}
   if(seen.has(id)){const earlier=seen.get(id);if(earlier.amount!==amount||earlier.row[dateKey]!==row[dateKey]){invalid.push({kind,id,reason:'Conflicting duplicate record'});conflicted.add(id);}continue;}
   seen.set(id,{amount,row});
  }
  for(const [id,{amount,row}] of seen){if(conflicted.has(id))continue;if(!Number.isSafeInteger(total+amount)){invalid.push({kind,id,reason:'Accounting total out of range'});continue;}total+=amount;
   const month=row[dateKey].slice(0,7),bucket=monthly.get(month)||{month,issued:0,costs:0,recordedPayments:0};bucket[kind]+=amount;monthly.set(month,bucket);
  }
  result[kind]=total/100;
 }
 return {...result,invoiceCount:invoices.length,paymentCount:payments.length,costCount:costs.length,invalid,monthly:[...monthly.values()].sort((a,b)=>a.month.localeCompare(b.month)).map(m=>({month:m.month,issued:m.issued/100,costs:m.costs/100,recordedPayments:m.recordedPayments/100,netRecorded:(m.recordedPayments-m.costs)/100})),netRecorded:(Math.round(result.recordedPayments*100)-Math.round(result.costs*100))/100};
}
const csvValue=raw=>{
 let value=String(raw??'');if(/^[\s]*[=+\-@\uff1d\uff0b\uff0d\uff20\x09\x0d]/.test(value))value="'"+value;
 return '"'+value.replace(/"/g,'""')+'"';
};
export function accountingLedgerCSV(payments,from,to){
 validAccountingRange(from,to);
 const header=['Payment date','Ledger ID','Invoice ID','Method','Reference','Amount GBP','Review'];
 const set=accountingIdentityRows(payments,'recordedPayments',from,to);
 const rows=set.records
   .sort((a,b)=>a.paid_on.localeCompare(b.paid_on)||String(a.id).localeCompare(String(b.id)))
   .map(p=>[p.paid_on,p.id,p.invoice_id,p.method,p.reference,recordPence(p.amount)===null?'':(recordPence(p.amount)/100).toFixed(2),recordPence(p.amount)===null||recordPence(p.amount)<=0?'Check amount':'']);
 return [header,...rows,...set.invalid.map(issue=>['',issue.id,'','','','',issue.reason])].map(row=>row.map(csvValue).join(',')).join('\r\n');
}
export const accountingDocumentsCSV=accountingCSV;
const explicitCategory=word=>/labou?r/i.test(word)?'labour':/other charges/i.test(word)?'other':'material';
const unitKey=word=>({hours:'hour',days:'day',items:'item',metres:'metre',meters:'metre',visits:'visit',radiators:'radiator',valves:'valve',packs:'pack',boxes:'box',rolls:'roll',each:'each'})[word.toLowerCase()]||word.toLowerCase();
export function reviewedDictation(raw){
 const source=clampText(raw,4000);
 const converted=source
  .replace(/\bGBP\s?(\d+(?:,\d{3})*(?:\.\d{1,2})?)(?![\d.,])/gi,'£$1')
  .replace(/(^|[^\d.,])(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s+pounds?\b/gi,'$1£$2');
 if(/(?:[−-]\s*£|\b(?:minus|negative)\s*£|£\s*[−-]|\b(?:refund|credit note|credit amount)\b)/i.test(converted)){
  return {description:source,lines:[],warnings:['This note may include a negative amount, refund or credit. Enter those separately in the correct editor.']};
 }
 if(/\b(?:pence|pennies)\b/i.test(converted))return {description:source,lines:[],warnings:['Use a decimal amount, such as £25.50, instead of spelling out pence.']};
 const lines=[],warnings=[];
 const category='(labour|labor|materials?|parts|other charges)',quantity='(\\d+(?:[.,]\\d{1,4})?)',unit='(hours?|days?|items?|metres?|meters?|visits?|radiators?|valves?|packs?|box(?:es)?|rolls?|each)',price='£\\s*(\\d+(?:,\\d{3})*(?:\\.\\d{1,2})?)(?![\\d.]|,\\d)';
 const patterns=[
  {pattern:new RegExp('\\b'+category+'\\s*[:=]?\\s*'+quantity+'\\s*'+unit+'\\s*(?:at|x|×|@)\\s*'+price,'gi'),order:[1,2,3,4]},
  {pattern:new RegExp('\\b'+quantity+'\\s*'+unit+'\\s*'+category+'\\s*(?:at|x|×|@)\\s*'+price,'gi'),order:[3,1,2,4]},
  {pattern:new RegExp('\\b'+category+'\\s*[:=]?\\s*'+price+'\\s+per\\s+'+unit+'\\s+(?:for|x|×)\\s*'+quantity,'gi'),order:[1,4,3,2]},
 ];
 let rest=converted;
 for(const {pattern,order} of patterns)rest=rest.replace(pattern,(...m)=>{
  const [category,qtyRaw,unitRaw,amountRaw]=order.map(i=>m[i]);
  const qty=documentQuantity(qtyRaw),amount=documentPricePence(amountRaw),unit=unitKey(unitRaw);
  if(qty===null||amount===null||qty>10000){warnings.push('A quantity or rate could not be verified. Enter it manually.');return ' ';}
  const kind=explicitCategory(category);lines.push({kind,description:kind==='labour'?'Labour — review work description':kind==='material'?'Materials — review itemisation':'Other charges — review',quantity:qty,unit,unit_price:amount/100});return ' ';
 });
 // Ambiguous per-unit expressions must not become a single lump-sum charge.
 const ambiguous=/\b(?:per\s+(?:hour|day|item|metre|meter|visit|pack)|each|hourly|unit price)\b/i.test(rest);
 if(ambiguous){warnings.push('An unpaired per-unit price needs an explicit quantity. Review that line manually.');}
 const result=invoiceFromDictation(rest);
 if(!ambiguous)lines.push(...result.lines);
 for(const warning of result.warnings)if(!(lines.length&&(warning.startsWith('No explicit')||warning.startsWith('Enter or dictate'))))warnings.push(warning);
 if(lines.some(l=>l.quantity!==1||l.unit!=='job'))warnings.push('Review the extracted quantity and unit rate before transferring.');
 const gross=lines.reduce((sum,l)=>sum+linePence(l),0);
 const declared=converted.match(/\b(?:grand total|invoice total|total)\s*[:=]?\s*£\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)(?![\d.,])/i);
 if(declared&&documentPricePence(declared[1])!==gross)warnings.push('The stated total differs from the extracted subtotal. Review the note.');
 return {description:result.description||source,lines,warnings:[...new Set(warnings)]};
}
