// Evidence-first invoice line extraction. Never invent a line value from a unit price.
// Header-defined columns support common VAT invoice layouts without assuming a tax rate.
import {parseProfitPence} from './nativeProfitTools.mjs';
const clean=s=>String(s??'').trim().replace(/\s+/g,' ');
const currency='(?:£|€|US\\$|CA\\$|AU\\$|NZ\\$|\\$|GBP|EUR|USD|CAD|AUD|NZD|SGD|HKD|RM|MYR|CHF|INR|JPY)';
const digits='(?:\\d{1,3}(?:,\\d{3})+|\\d+)';
const money='(?:'+currency+'\\s*)?'+digits+'\\.\\d{2}(?:\\s+'+currency+')?';
// A material or fuel rate may have three/four decimals. The printed line
// extension is still currency pence; keep the unit rate's actual precision.
const unitMoney='(?:'+currency+'\\s*)?'+digits+'(?:\\.\\d{1,4})?(?:\\s+'+currency+')?';
const quantity='(?:\\d{1,6})(?:\\.\\d{1,3})?';
const rate='(?:\\d{1,3})(?:\\.\\d{1,2})?\\s*%';
const valueFor={qty:quantity,unit:unitMoney,code:'[A-Z0-9][A-Z0-9._/-]{0,39}',uom:'(?:pcs?|ea|each|units?|m|mm|cm|m²|m2|m³|m3|kg|g|l|litres?|ml|hrs?|hours?|packs?|boxes?|rolls?)',net:money,gross:money,amount:money,vat:money,rate,discount:money};
const labelPatterns=[['code',/^(?:item\s+code|product\s+code|stock\s+code|sku|part\s+no\.?|product\s+id)(?=\s|$)/i],['uom',/^(?:unit\s+of\s+measure|uom)(?=\s|$)/i],['description',/^(?:item\s+description|product\s+description|description|details|product|item|service)(?=\s|$)/i],['qty',/^(?:quantity|qty|units)(?=\s|$)/i],['unit',/^(?:unit\s+(?:price|cost|rate)|price\s+per\s+unit|unitprice|rate|price|each)(?=\s|$)/i],['rate',/^(?:vat\s+(?:rate|%)|tax\s+(?:rate|%)|vat%)(?=\s|$)/i],['vat',/^(?:vat\s+amount|tax\s+amount|vat|tax)(?=\s|$)/i],['net',/^(?:net\s+(?:amount|total)|(?:amount|total)\s+excl?\.?\s+vat|net)(?=\s|$)/i],['gross',/^(?:gross\s+(?:amount|total)|(?:amount|total)\s+inc(?:l)?\.?\s+vat|gross)(?=\s|$)/i],['discount',/^(?:discount\s+amount|discount)(?=\s|$)/i],['amount',/^(?:line\s+(?:amount|total)|extended\s+(?:price|amount)|total|amount)(?=\s|$)/i]];
function header(line){
 let text=clean(line).replace(/\s*[|\t]+\s*/g,' '),fields=[];
 while(text){const match=labelPatterns.map(([key,re])=>[key,text.match(re)]).find(([,m])=>m);if(!match)return null;fields.push(match[0]);text=text.slice(match[1][0].length).trim();}
 return fields.includes('description')&&fields.some(f=>['net','gross','amount'].includes(f))&&fields.some(f=>['qty','unit','rate','vat','net','gross'].includes(f))&&new Set(fields).size===fields.length?fields:null;
}
const strippedMoney=s=>String(s??'').trim().replace(new RegExp('^'+currency+'\\s*','i'),'').replace(new RegExp('\\s+'+currency+'$','i'),'').replace(/,/g,'');
const toPence=s=>parseProfitPence(strippedMoney(s));
function scaledDecimal(value,places,max){
 const raw=String(value??''),m=raw.match(new RegExp('^(\\d{1,7})(?:\\.(\\d{1,'+places+'}))?$'));if(!m)return null;
 const factor=10n**BigInt(places),n=BigInt(m[1])*factor+BigInt((m[2]||'').padEnd(places,'0')||'0');return n<=BigInt(max)*factor?n:null;
}
const unitRate=s=>scaledDecimal(strippedMoney(s),4,1000000);
function unitFormatted(s){
 const raw=strippedMoney(s),m=raw.match(/^(\d+)(?:\.(\d{1,4}))?$/);if(!m||unitRate(s)===null)return '';
 const fraction=(m[2]||'').padEnd(2,'0');return String(Number(m[1]))+'.'+fraction;
}
function roundedExtension(qty,unit){
 const q=scaledDecimal(qty,3,999999),u=unitRate(unit);if(q===null||q<=0n||u===null)return null;
 const p=(q*u+50000n)/100000n;return p<=BigInt(Number.MAX_SAFE_INTEGER)?Number(p):null;
}
const formatted=s=>{const p=toPence(s);return p===null?'':(p/100).toFixed(2);};
function mathStatus(fields){
 const extension=roundedExtension(fields.qty,fields.unit),line=toPence(fields.net??fields.amount??fields.gross),discount=fields.discount?toPence(fields.discount):0;
 const net=toPence(fields.net),vat=toPence(fields.vat),gross=toPence(fields.gross);
 let checked=false,wrong=false;
 if(fields.qty&&fields.unit&&line!==null&&extension!==null&&discount!==null){checked=true; // VAT-inclusive unit rate cannot safely be compared with a net column without the basis printed.
   if(Math.abs(extension-discount-line)>1)wrong=true;}
 if(net!==null&&vat!==null&&gross!==null){checked=true;if(Math.abs(net+vat-gross)>1)wrong=true;}
 if(net!==null&&vat!==null&&fields.rate){const pct=Number(fields.rate.replace('%','').trim());if(pct<=100&&Number.isFinite(pct)){checked=true;if(Math.abs(Math.round(net*pct/100)-vat)>1)wrong=true;}}
 return wrong?'check':checked?'matches':'unverified';
}
function fromColumns(text,fields){
 // Greedy description is bounded by the exact number and order of printed numeric columns.
 const pattern='^'+fields.map(f=>f==='description'?'(.+?)':'('+valueFor[f]+')').join('\\s+')+'$';
 const match=clean(text).replace(/\s*[|\t]+\s*/g,' ').match(new RegExp(pattern,'i'));if(!match)return null;
 const values=Object.fromEntries(fields.map((key,i)=>[key,match[i+1]]));
 if(!/[a-z]/i.test(values.description)||fields.some(f=>!['description','qty','rate','code','uom','unit'].includes(f)&&toPence(values[f])===null)||values.unit&&unitRate(values.unit)===null)return null;
 if(values.qty&&!(Number(values.qty)>0))return null;
 if(values.rate&&Number(values.rate.replace('%',''))>100)return null;
 const amountKey=values.gross?'gross':values.net?'net':'amount';
 return {name:values.description.slice(0,120),amount:formatted(values[amountKey]),basis:amountKey==='amount'?'unknown':amountKey,quantity:values.qty,unitPrice:values.unit?unitFormatted(values.unit):undefined,sku:values.code,unitOfMeasure:values.uom,netAmount:values.net?formatted(values.net):undefined,vatRate:values.rate?.replace(/\s+/g,''),vatAmount:values.vat?formatted(values.vat):undefined,grossAmount:values.gross?formatted(values.gross):undefined,discount:values.discount?formatted(values.discount):undefined,arithmetic:mathStatus(values),source:clean(text).slice(0,500)};
}
const metadata=/^(?:tax|vat|gst|(?:previous|prior|opening|brought\s+forward|carried\s+forward)\s+(?:balance|amount)|deposit|credit\s+applied|sub\s*total|net\s+(?:amount|total)|gross\s+(?:amount|total)|total|discount|change|cash|card|payment|balance|amount|invoice|receipt|order|saving|tender|rounding|page\s+\d|tel\b|phone\b|email\b|www\.|https?:|bank\b|sort\s*code|account\s*(?:number|no\b)|iban|bic|terms\b|thanks|thank you|bill(?:ed)?\s+to|ship\s+to|deliver\s+to|customer\b|date\b|registered\b|company\s+(?:number|no\b)|transaction\b|auth(?:orisation)?\s+code)\b/i;
const footer=/^(?:sub\s*total|net\s+(?:amount|total)|grand\s+total|gross\s+total|total|vat\s+(?:rate|amount|total)|amount\s+(?:paid|due)|balance)\b/i;
// Explicit quantity extensions such as "Pipe 2 x £5.00 £10.00".
function explicitQuantity(text){
 const pattern=new RegExp('^(.+?)\\s+('+quantity+')\\s*(?:[x×@]|at)\\s*('+unitMoney+')\\s*(?:=\\s*)?('+money+')(?:\\s+[A-Z])?$','i');
 const m=clean(text).match(pattern);if(!m||!/[a-z]/i.test(m[1]))return null;
 const row={qty:m[2],unit:m[3],amount:m[4]};if(unitRate(row.unit)===null||toPence(row.amount)===null||!(Number(row.qty)>0))return null;
 return {name:m[1].slice(0,120),amount:formatted(row.amount),quantity:row.qty,unitPrice:unitFormatted(row.unit),basis:'unknown',arithmetic:mathStatus(row),source:clean(text).slice(0,500)};
}
export function extractReceiptItems(rows,{supplier='',excluded=new Set(),isDate=()=>false,isSummary=()=>false,getAmount=()=>''}={}){
 const items=[],warnings=[];let columns=null,previousPage=null,tableStarted=false,tableMisses=0;
 for(let i=0;i<rows.length;i++){
  const {page,text}=rows[i],line=clean(text);if(page!==previousPage){columns=null;tableStarted=false;previousPage=page;}
  if(excluded.has(i))continue;
  const h=header(line);if(h){columns=h;tableStarted=true;continue;}
  if(footer.test(line)||isSummary(line)){columns=null;tableStarted=false;continue;}
  if(!line||line===supplier||metadata.test(line)||isDate(line))continue;
  let item=columns?fromColumns(line,columns):explicitQuantity(line);
  // Common thermal receipt layout: item name on one line, quantity and amounts on the next.
  if(!item&&!columns&&i+1<rows.length&&rows[i+1].page===page&&/^[a-z]/i.test(line)&&!getAmount(line)&&/^[0-9]+(?:\.\d{1,3})?\s*(?:[x×@]|at)\s*/i.test(rows[i+1].text)){
   item=explicitQuantity(line+' '+rows[i+1].text);if(item)i++;
  }
  if(item){items.push(item);if(item.arithmetic==='check')warnings.push('Check the printed quantity, unit price or VAT for '+item.name+'.');continue;}
  const amount=getAmount(line);if(!amount||!/[a-z]/i.test(line))continue;
  // If a table declares columns and they do not parse, retain raw text only. Never
  // silently mistake the final VAT or discount column for the item extension.
  if(tableStarted){tableMisses++;continue;}
  const name=line.replace(new RegExp('(?:'+currency+')?\\s*[\\d,.]+(?:\\s+(?:'+currency+'|[A-Z]))?\\s*$','i'),'').trim();
  if(!name||name===supplier)continue;
  // A second unlabelled amount is not sufficient evidence of which column is total.
  if(new RegExp(money,'i').test(name)){tableMisses++;continue;}
  items.push({name:name.slice(0,120),amount,source:line.slice(0,500),basis:'unknown',arithmetic:'unverified'});
 }
 if(tableMisses)warnings.push(`${tableMisses} possible line item${tableMisses===1?'':'s'} could not be reliably separated. Compare the original.`);
 if(items.length>80)warnings.push('Only the first 80 line items are displayed. Review the remaining document.');
 return {items:items.slice(0,80),warnings};
}
// Match displayed line amounts against net/gross only when the sum has a
// meaningful basis. Unspecified receipt amounts may be either net or gross.
export function receiptItemReconciliation(items,subtotal,total){
 const amounts=items.map(i=>toPence(i.amount));if(!items.length||amounts.some(v=>v===null))return {status:'unavailable',sum:''};
 const pence=amounts.reduce((n,v)=>n+v,0);if(!Number.isSafeInteger(pence))return {status:'unavailable',sum:''};
 const net=toPence(subtotal),gross=toPence(total),sum=(pence/100).toFixed(2);
 const hasNet=items.some(i=>i.basis==='net'),hasGross=items.some(i=>i.basis==='gross');
 if(hasNet&&hasGross)return {status:'check',sum};
 const allNet=items.every(i=>i.basis==='net'),allGross=items.every(i=>i.basis==='gross');
 const close=v=>v!==null&&Math.abs(pence-v)<=1;
 if(!allGross&&close(net))return {status:'net',sum};if(!allNet&&close(gross))return {status:'gross',sum};
 return {status:net===null&&gross===null?'unavailable':'check',sum};
}
