// Conservative UK document extraction. Missing/conflicting fields stay blank.
// A supplier invoice is not evidence that a cost was paid.
import {normalizeReceiptFinancialText} from './receiptFinancialText.mjs';
import {parseProfitPence} from './nativeProfitTools.mjs';
import {extractReceiptItems,receiptItemReconciliation} from './receiptLineItems.mjs';
export {receiptItemReconciliation} from './receiptLineItems.mjs';
const clean=s=>String(s??'').trim().replace(/\s+/g,' ');
const currencyPattern='(?:£|GBP|€|EUR|US\\$|USD|CA\\$|CAD|AU\\$|AUD|NZ\\$|NZD|SGD|HKD|RM|MYR|INR|JPY|CHF|\\$)';
const numberToken='(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d{2})?';
function moneyAtEnd(line,{item=false}={}){
 const raw=clean(line).replace(/([A-Za-z])(?=[£€$])/g,'$1 '),tail=item?raw.replace(/\s+[A-Z]$/,''):raw;
 const expr=new RegExp('(?:^|\\s|:)('+currencyPattern+')?\\s*('+numberToken+')(?:\\s+('+currencyPattern+'))?$','i');
 const match=tail.match(expr);if(!match)return '';
 const token=match[2],before=tail.slice(0,match.index).trim();
 // Never guess a decimal point, negative amount or malformed amount fragment.
 if(!/\.\d{2}$/.test(token)&&!match[1]&&!match[3])return '';
 if(/[-−(]$/.test(before)||/\d[,.]$/.test(before)||/\b(?:CR|credit)\s*$/i.test(before))return '';
 const amount=parseProfitPence(token);return amount===null?'':(amount/100).toFixed(2);
}
function currenciesIn(text){
 const values=[];
 for(const [code,pattern] of [['GBP',/£|\bGBP\b/i],['EUR',/€|\bEUR\b/i],['USD',/\bUSD\b|US\$/i],['CAD',/\bCAD\b|CA\$/i],['AUD',/\bAUD\b|AU\$/i],['NZD',/\bNZD\b|NZ\$/i],['SGD',/\bSGD\b/i],['HKD',/\bHKD\b/i],['MYR',/\b(?:MYR|RM)\b|RM(?=\d)/i],['INR',/\bINR\b/i],['JPY',/\bJPY\b/i],['CHF',/\bCHF\b/i]])if(pattern.test(text))values.push(code);
 // A naked dollar symbol is not a uniquely identified currency.
 const ambiguous=/\$/.test(text)&&!values.some(v=>['USD','CAD','AUD','NZD','SGD','HKD'].includes(v));
 return {values,ambiguous};
}
function lineRows(observations){
 const lines=Array.isArray(observations)?observations:[],valid=lines.filter(o=>o&&typeof o.text==='string'&&clean(o.text)).slice(0,1000);
 const rows=[];
 if(valid.length&&valid.every(o=>Number.isFinite(o.x)&&Number.isFinite(o.y)&&Number.isFinite(o.height)&&o.height>0)){
  const sorted=[...valid].sort((a,b)=>(a.page??0)-(b.page??0)||(a.y+a.height/2)-(b.y+b.height/2)||a.x-b.x);
  for(const o of sorted){
   const center=o.y+o.height/2,row=rows.at(-1);
   if(row&&row.page===(o.page??0)&&Math.abs(center-row.center)<=Math.min(o.height,row.height)*.55){
    row.parts.push(o);
   }else rows.push({page:o.page??0,center,height:o.height,parts:[o]});
  }
  return rows.map(r=>({page:r.page,text:r.parts.sort((a,b)=>a.x-b.x).map(o=>clean(o.text)).join(' ')}));
 }
 return valid.map(o=>({page:o.page??0,text:clean(o.text)}));
}
export function receiptLines(observations){return lineRows(observations).map(r=>r.text);}
const months=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
function safeDate(year,month,day){
 if(year<100)year+=2000;
 if(year<1900||year>2100)return '';
 const dt=new Date(Date.UTC(year,month-1,day));
 return dt.getUTCFullYear()===year&&dt.getUTCMonth()===month-1&&dt.getUTCDate()===day?dt.toISOString().slice(0,10):'';
}
function dateIn(line){
 let m=line.match(/\b(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
 if(m)return safeDate(+m[1],+m[2],+m[3]);
 m=line.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})\b/);
 if(m)return +m[1]<=12&&+m[2]>12?safeDate(+m[3],+m[1],+m[2]):safeDate(+m[3],+m[2],+m[1]);
 m=line.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+([A-Za-z]{3,9})[\s,-]+(\d{4}|\d{2})\b/i);
 if(m)return safeDate(+m[3],months.indexOf(m[2].slice(0,3).toLowerCase())+1,+m[1]);
 m=line.match(/\b([A-Za-z]{3,9})[\s-]+(\d{1,2})(?:st|nd|rd|th)?[\s,-]+(\d{4}|\d{2})\b/i);if(m)return safeDate(+m[3],months.indexOf(m[1].slice(0,3).toLowerCase())+1,+m[2]);
 return '';
}
const totalScore=line=>{
 const l=line.toLowerCase();
 // Exclude unit counts, payment/tender rows, tax totals and net/ex-tax totals.
 if(/^\s*total\s+\d+(?:\.\d+)?\s*%|\b(?:supplies|department|category)\b/.test(l))return 0;
 if(/\b(sub\s*total|nett?(?:\s+total|\s+amount)?|saving|discount|change|tender(?:ed)?|paid|balance|outstanding|due|payable|qty|quantity|items?|points|round(?:ed|ing))\b|\bto\s+pay\b|\bex(?:cl(?:uding|usive)?)?\.?\s*(?:of\s+)?(?:vat|tax|gst)\b/.test(l))return 0;
 const inclusive=/\binc(?:l(?:uding|us[iIl]ve)?)?\.?\s*(?:of\s+)?(?:vat|tax|gst)\b|\b(?:vat|tax|gst)\s+incl?\b/i.test(l);
 if(/\b(?:tax|vat|gst)\b/.test(l)&&!inclusive)return 0;
 if(/^\s*(?:grand\s+total|gross\s+(?:total|amount)|invoice\s+total|takeout\s+total)\b/.test(l))return 4;
 if(/^\s*total\s+(?:amount|amt|gross|sales)\b/.test(l)&&(!/\bsales\b/.test(l)||inclusive))return 4;
 if(/^\s*total\b/.test(l)&&inclusive)return 4;
 return /^\s*total(?:\s*(?:[:=]|\(|£|€|\$|\d|GBP\b|EUR\b|USD\b|RM\b|MYR\b|CAD\b|AUD\b)|\s*$)/i.test(l)?3:0;
};
const paidScore=l=>/^\s*(?:amount\s+paid|total\s+paid|paid\s+amount|paid\s+total|payment\s+received)\b/i.test(l)?2:0;
const dueScore=l=>/^\s*(?:balance\s+(?:due|payable|outstanding)|(?:total\s+)?(?:amount|amt)\s+(?:outstanding|due|payable|to\s+(?:be\s+paid|pay))|total\s+(?:due|outstanding|payable|to\s+pay)|remaining\s+(?:balance|amount))\b/i.test(l)?2:0;
const subtotalScore=l=>/^\s*(?:sub\s*total|net total|net amount|total\s+(?:sales\s+)?\(?ex(?:cl(?:uding|usive)?)?\.?\s*(?:of\s+)?(?:vat|tax|gst))\b/i.test(l)?2:0;
const roundedScore=l=>/^\s*(?:total rounded|rounded total|total after rounding|amount after rounding|final total|ttl (?:aft|atf|after) rnd)\b/i.test(l)?3:/^\s*rounding\s*(?:\(|:|RM\b|MYR\b|GBP\b|£|\d)/i.test(l)&&!/^\s*rounding adjustment/i.test(l)?1:0;
const roundingScore=l=>/^\s*(?:rounding(?:\s+adjustment)?|(?:rnd|round)\s+adj(?:ustment)?)\b/i.test(l)?1:0;
function signedRounding(line){
 const m=clean(line).match(/^(?:rounding(?:\s+adjustment)?|(?:rnd|round)\s+adj(?:ustment)?)\s*(?:\((?:RM|MYR|GBP)\))?\s*:?\s*([+−-]?)\s*(?:RM|MYR|GBP|£)?\s*([+−-]?)\s*((?:0?\.\d{1,2})|0)(?:\s*(?:RM|MYR|GBP))?$/i);
 if(!m||m[1]&&m[2])return '';
 const sign=m[1]||m[2],value=Math.round(Number(m[3])*100)*(sign==='-'||sign==='−'?-1:1);return Math.abs(value)<=10?(value/100).toFixed(2):'';
}
// Tax-rate summary totals describe a subset, not the invoice. Only accept a
// separately printed payable as gross if all tax-inclusive groups exactly
// corroborate it, without previous balances, payments or deposits.
function corroboratedRatePayable(rows,due,hasPrior){
 if(hasPrior||!due.value||due.conflict)return null;
 const groups=new Map();let invalid=false;
 for(const row of rows){
  const m=row.text.match(/^total\s+(\d{1,3}(?:\.\d{1,2})?)\s*%\s+(?:supplies|sales)(?:\s*\(inc(?:l(?:uding)?)?\.?\s*(?:gst|vat|tax)\))?\s*:/i);
  if(!m)continue;
  const rate=Number(m[1]);if(rate>100||(rate!==0&&!/\(inc/i.test(m[0])))continue;
  const rest=row.text.slice(m[0].length).trim(),negative=/^[-−]/.test(rest),value=moneyAtEnd(rest.replace(/^[-−]\s*/, ''));
  const amount=parseProfitPence(value);if(amount===null||amountFragments(rest)>1){invalid=true;continue;}
  const signed=negative?-amount:amount;
  if(groups.has(rate)&&groups.get(rate).amount!==signed)invalid=true;
  groups.set(rate,{amount:signed,source:row.text});
 }
 const sum=[...groups.values()].reduce((n,g)=>n+g.amount,0),printed=parseProfitPence(due.value);
 return !invalid&&groups.size&&sum===printed&&sum>0?{value:due.value,sources:[...Array.from(groups.values(),g=>g.source),...due.sources]}:null;
}
const discountScore=l=>/^\s*(?:total\s+discount|discount(?:s)?(?:\s+total)?|promotional\s+discount)\b/i.test(l)?2:0;
const vatScore=l=>/^\s*(?:total\s+vat|vat\s+total|total\s+tax|total\s+gst|gst\s+total|sales tax)\b/i.test(l)?3:/^\s*(?:vat|tax|gst)(?:\s|:|$)/i.test(l)&&!/\b(?:reg(?:istration)?|no\.?|number|id)\b/i.test(l)&&(!/%/.test(l)||/\d+(?:\.\d+)?%\s*:?\s*(?:£|GBP)?\s*\d+\.\d{2}$/i.test(l))?1:0;
// OCR sometimes puts separately labelled summary values in one visual row.
// Split only when every identified segment has its own clear monetary amount.
const summaryLabels=/(^|\s)(grand\s+total|gross\s+(?:total|amount)|invoice\s+total|total\s+amount\s+(?:due|payable|outstanding|to\s+pay)|total\s+(?:due|outstanding|payable|to\s+pay)|balance\s+(?:payable|outstanding)|remaining\s+(?:balance|amount)|paid\s+(?:amount|total)|total\s+(?:incl(?:uding)?\.?\s+(?:vat|tax)|inc\s+vat|excl(?:uding)?\.?\s+vat|vat|tax|paid|discount)|sub\s*total|net\s+(?:total|amount)|vat\s+total|amount\s+paid|payment\s+received|balance\s+due|amount\s+(?:outstanding|due|payable|to\s+(?:be\s+paid|pay))|promotional\s+discount|discount|vat|tax|total)\b/gi;
function amountFragments(line){
 const tokens=line.match(new RegExp(currencyPattern+'\\s*\\d[\\d,]*(?:\\.\\d{2})?|(?:^|\\s|:)\\d[\\d,]*\\.\\d{2}(?=$|\\s)','gi'))||[];
 return tokens.length;
}
function splitSummaryRows(rows){
 return rows.flatMap(row=>{
  const matches=[...row.text.matchAll(summaryLabels)];
  if(matches.length<2||matches[0].index!==0)return [row];
  const parts=matches.map((m,i)=>row.text.slice(m.index,matches[i+1]?.index??row.text.length).trim());
  return parts.every(p=>amountFragments(p)===1&&(discountScore(p)?discountAmount(p):moneyAtEnd(p)))?parts.map(text=>({...row,text})):[row];
 });
}
function getAmount(rows,matcher,extract=moneyAtEnd,allCandidates=false){
 const choices=[];
 for(let i=0;i<rows.length;i++){
  const line=rows[i].text,score=matcher(line);if(!score||amountFragments(line)>1)continue;
  const next=rows[i+1];
  const printed=extract(line);
  // Borrow a separate money row only for a bare label: never salvage a failed
  // signed, malformed or partially recognised amount from an unrelated line.
  const bareLabel=!/[0-9−()]/.test(line)&&!new RegExp('[-−]\\s*(?:'+currencyPattern+'\\s*)?$','i').test(line);
  const value=printed||((bareLabel&&next&&next.page===rows[i].page&&new RegExp('^\\s*(?:'+currencyPattern+')?\\s*[\\d,.]+(?:\\s+'+currencyPattern+')?\\s*$','i').test(next.text))?extract(next.text):'');
  if(value)choices.push({score,value,source:(rows[i].originalText||line)+(printed?'':' / '+(next.originalText||next.text))});
 }
 choices.sort((a,b)=>b.score-a.score);const best=choices[0];
 if(!best)return {value:'',sources:[],conflict:false};
 const peers=allCandidates?choices:choices.filter(c=>c.score===best.score),conflict=new Set(peers.map(c=>c.value)).size>1;
 return {value:conflict?'':best.value,sources:peers.slice(0,5).map(c=>c.source),conflict};
}
// Only a labelled discount may carry a negative sign. Keep its absolute
// printed amount as evidence, never interpret a refund as a paid expense.
const discountAmount=line=>{
 const l=clean(line);const normalized=l.replace(/[-−]\s*(?=(?:£|GBP\s*)?\s*\d)/i,'');
 return moneyAtEnd(normalized);
};
const vatHeader=/^(?:(?:vat|tax)\s+)?(?:code\s+)?(?:rate|%)\s+(?:net(?:\s+amount)?|ex(?:cl)?\.?\s+vat)\s+(?:vat(?:\s+amount)?|tax(?:\s+amount)?)\s+(?:gross(?:\s+amount)?|total|inc(?:l)?\.?\s+vat)$/i;
const tableToken='(?:£|GBP\\s*|€|EUR\\s*|\\$|USD\\s*)?\\s*'+numberToken;
function vatTables(rows){
 const found=[],used=new Set(),invalid=[];
 const amountColumns=new RegExp('^('+tableToken+')\\s+('+tableToken+')\\s+('+tableToken+')$','i');
 for(let i=0;i<rows.length;i++){
  if(!vatHeader.test(rows[i].text))continue;
  const page=rows[i].page,source=[rows[i].text];let net=0,vat=0,gross=0,count=0,bad=false;
  for(let j=i+1;j<rows.length&&j<=i+8&&rows[j].page===page;j++){
   const m=rows[j].text.match(/^(?:[A-Z]\s+)?(\d{1,3}(?:\.\d{1,2})?)\s*%\s+(.+)$/i);
   if(!m)break;
   used.add(j);source.push(rows[j].text);
   const columns=m[2].match(amountColumns),rate=Number(m[1]);
   if(!columns||!Number.isFinite(rate)||rate>100){bad=true;continue;}
   const values=columns.slice(1).map(t=>parseProfitPence(moneyAtEnd(t)));
   if(values.some(v=>v===null)){bad=true;continue;}
   const [n,v,g]=values;
   if(Math.abs(n+v-g)>1||Math.abs(Math.round(n*rate/100)-v)>1){bad=true;continue;}
   net+=n;vat+=v;gross+=g;count++;
  }
  if(count&&!bad&&[net,vat,gross].every(Number.isSafeInteger))found.push({net,vat,gross,source});
  else if(bad)invalid.push(source);
 }
 return {found,used,invalid};
}
const uniqueDate=lines=>{const values=[...new Set(lines.map(dateIn).filter(Boolean))];return {value:values.length===1?values[0]:'',conflict:values.length>1};};
export function receiptReview(draft){
 const issues=[],total=parseProfitPence(draft.total),unrounded=parseProfitPence(draft.grossBeforeRounding)??total,vat=parseProfitPence(draft.vat),subtotal=parseProfitPence(draft.subtotal),paid=parseProfitPence(draft.paidAmount),due=parseProfitPence(draft.balanceDue);
 if(total===null)issues.push('Confirm the printed gross total.');
 if(draft.vat&&vat===null)issues.push('VAT is not a valid amount.');
 if(vat!==null&&total!==null&&vat>total)issues.push('VAT exceeds the gross total.');
 if(subtotal!==null&&total!==null&&subtotal>total){const discount=parseProfitPence(draft.discount);if(discount===null||subtotal-discount>total+1)issues.push('Subtotal exceeds the gross total. Confirm the printed subtotal and adjustments.');}
 if(subtotal!==null&&vat!==null&&total!==null&&Math.abs(subtotal+vat-unrounded)>1){const discount=parseProfitPence(draft.discount);issues.push(discount!==null&&discount>0&&Math.abs(subtotal+vat-discount-unrounded)<=1?'The printed discount could explain the gross total. Confirm how the discount and VAT were applied.':'Printed net amount + VAT does not reconcile to gross total. Check any discount or adjustment.');}
 if(paid!==null&&total!==null&&paid>total)issues.push('Recorded amount paid exceeds gross total.');
 if(due!==null&&total!==null&&due>total)issues.push('Recorded outstanding amount exceeds gross total.');
 if(paid!==null&&due!==null&&total!==null&&Math.abs(paid+due-total)>1)issues.push('Paid and outstanding amounts do not reconcile to gross total.');
 if(draft.currency!=='GBP')issues.push('Confirm GBP currency before recording a sterling expense.');
 return issues;
}
export function parseReceipt(observations){
 const rawRows=lineRows(observations),rows=splitSummaryRows(rawRows.map(r=>({...r,originalText:r.text,text:normalizeReceiptFinancialText(r.text)}))),lines=rows.map(r=>r.text),full=rawRows.map(r=>r.text).join('\n');
 const currencyInfo=currenciesIn(full),currencySet=currencyInfo.values;
 let currency=currencySet.length===1&&!currencyInfo.ambiguous?currencySet[0]:'';
 let unsupported=lines.slice(0,12).some(l=>/^\s*(?:(?:vat\s+)?credit note|refund receipt|return receipt|pro[ -]?forma invoice|quotation(?:\s*$|\s+(?:no|number))|estimate only)\b/i.test(l));
 const kind=/\binvoice\b|\binv\s*(?:no\.?\b|number\b|ref\b|#)/i.test(full)?'invoice':'receipt';
 const recipientAt=lines.findIndex(l=>/^\s*(?:bill(?:ed)?\s+to|ship\s+to|deliver(?:y)?\s+to|sold\s+to|invoice\s+to)\b|^\s*customer(?:\s+name|\s+address)?(?:\s*:|\s*$)/i.test(l));
 const headerLines=lines.slice(0,recipientAt>=0?Math.min(12,recipientAt):12);
 const explicitlyNamed=[...new Set(headerLines.map(l=>l.match(/^(?:supplier|seller|vendor|sold by|from)\s*:\s*(.+)$/i)?.[1]?.trim()).filter(Boolean))];
 let supplier=explicitlyNamed.length===1?explicitlyNamed[0]:explicitlyNamed.length>1?'':(headerLines.slice(0,9).find(l=>/[a-z]{2}/i.test(l)&&!dateIn(l)&&!moneyAtEnd(l)&&!totalScore(l)&&!subtotalScore(l)&&!roundingScore(l)&&!roundedScore(l)&&!paidScore(l)&&!dueScore(l)&&!vatScore(l)&&!/^\s*(?:invoice|tax invoice|receipt|vat|order|date|www\.|https?:|tel\b|phone\b|email\b|bill to|ship to|customer|page\s+\d|thank you|credit note|pro[ -]?forma|company\s+(?:number|no)|registered office|address|payment|bank|sort code|account number)(?:\s|$|:)/i.test(l)&&!/^\d+\s/.test(l))||'');
 // PDF text layers often align the company name and the INVOICE heading
 // on one baseline. Strip a standalone heading only after a legal suffix.
 supplier=supplier.replace(/(\b(?:ltd\.?|limited|llp|inc\.?|corp\.?|plc|gmbh))\s+(?:tax\s+)?(?:invoice|receipt)$/i,'$1');
 const dateFields=/(?:^|\s)(invoice date|receipt date|transaction date|document date|issue date|date issued|due date|payment due|delivery date|tax point|expiry|valid until|paid on|payment date|statement date|date(?=\s*:))\b\s*:?\s*/gi;
 const datesByLabel=lines.flatMap(l=>{const matches=[...l.matchAll(dateFields)];return matches.map((m,i)=>({label:m[1].toLowerCase(),text:l.slice(m.index+m[0].length,matches[i+1]?.index??l.length)}));});
 const dated=lines.filter(l=>!/(?:due date|payment due|delivery date|tax point|expiry|valid until|paid on|payment date|statement date)/i.test(l));
 const primary=datesByLabel.filter(v=>/^(?:invoice date|receipt date|transaction date|document date|issue date|date issued)$/.test(v.label));
 const generic=datesByLabel.filter(v=>v.label==='date');
 const selected=primary.length?primary:generic;
 const dateResult=selected.length?uniqueDate(selected.map(v=>v.text)):uniqueDate(dated);
 const paymentDate=uniqueDate(datesByLabel.filter(v=>/^(?:paid on|payment date|transaction date)$/.test(v.label)).map(v=>v.text));
 // A purchase order and the supplier's invoice number are different
 // identifiers. Choose the type-specific document reference, not the order
 // ID, and withhold it when primary references themselves disagree.
 const refMatches=lines.flatMap(l=>[...l.matchAll(/\b(invoice|inv|receipt|purchase\s+order|order|po)\s*(?:number|no\.?|ref(?:erence)?|id|#|:)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{1,39})\b/gi)]);
 const uniqueRefs=matches=>[...new Map(matches.map(m=>[m[2].toUpperCase(),m[2]])).values()];
 const refs=uniqueRefs(refMatches.filter(m=>kind==='invoice'?/^(?:invoice|inv)$/i.test(m[1]):/^receipt$/i.test(m[1])));
 const orderRefs=uniqueRefs(refMatches.filter(m=>/^(?:purchase\s+order|order|po)$/i.test(m[1])));
 const total=getAmount(rows,totalScore,moneyAtEnd,true),vat=getAmount(rows,vatScore),subtotal=getAmount(rows,subtotalScore),paid=getAmount(rows,paidScore),due=getAmount(rows,dueScore),discount=getAmount(rows,discountScore,discountAmount);
 const table=vatTables(rows),tableWarnings=[];
 const allowed=['total-conflict','vat-conflict','subtotal-conflict','paid-conflict','due-conflict','discount-conflict','date-conflict','paymentDate-conflict','currency-conflict','supplier-conflict','reference-conflict','unsupported-document','ocr-tax-mismatch','ocr-payment-mismatch'];
 const photoFlags=new Set((Array.isArray(observations)?observations:[]).flatMap(o=>[o?.reviewWarning,...(Array.isArray(o?.reviewWarnings)?o.reviewWarnings:[])].filter(x=>allowed.includes(x))));
 const totalReadConflict=photoFlags.has('total-conflict');
 for(const [flag,field] of [['total-conflict',total],['vat-conflict',vat],['subtotal-conflict',subtotal],['paid-conflict',paid],['due-conflict',due],['discount-conflict',discount],['date-conflict',dateResult],['paymentDate-conflict',paymentDate]])if(photoFlags.has(flag)){field.value='';field.conflict=true;}
 if(photoFlags.has('currency-conflict'))currency='';
 if(photoFlags.has('supplier-conflict'))supplier='';
 if(photoFlags.has('unsupported-document'))unsupported=true;
 if(photoFlags.has('ocr-tax-mismatch')){subtotal.value='';vat.value='';subtotal.conflict=true;vat.conflict=true;}
 if(photoFlags.has('ocr-payment-mismatch')){paid.value='';due.value='';paid.conflict=true;due.conflict=true;}
 // For receipts an explicitly labelled amount paid can corroborate the gross;
 // an invoice's balance due is never silently taken as its original total.
 if(!total.value&&!total.conflict&&kind==='receipt'&&paid.value&&!due.value&&!due.conflict&&!lines.some(l=>/\b(?:tender(?:ed)?|change|cash received|total payable|amount payable)\b/i.test(l))){total.value=paid.value;total.sources=paid.sources;}
 const rounded=getAmount(rows,roundedScore,l=>{const n=moneyAtEnd(l);return /^\s*rounding\b/i.test(l)&&Number(n)<=.10?'':n;},true);
 const rounding=getAmount(rows,roundingScore,signedRounding,true);let grossBeforeRounding='',appliedRounding='';
 const priorBalance=lines.some(l=>/^\s*(?:previous|prior|opening|brought forward|outstanding)\s+(?:balance|amount)|^\s*(?:deposit|credit applied|payment received|amount paid)\b/i.test(l));
 if(!total.value&&!total.conflict&&!photoFlags.has('total-conflict')&&!photoFlags.has('due-conflict')){
  const ratePayable=corroboratedRatePayable(rows,due,priorBalance);
  if(ratePayable){total.value=ratePayable.value;total.sources=ratePayable.sources;}
 }
 if(lines.some(l=>dueScore(l)&&/[-−]\s*(?:[A-Z]{2,3}|£|€|\$)?\s*\d[\d,.]*\s*$/i.test(l)))unsupported=true;
 const observedGross=parseProfitPence(total.value),roundValue=parseProfitPence(rounded.value),dueValue=parseProfitPence(due.value);
 const netPayable=getAmount(rows,l=>/^\s*nett?\s+total\b/i.test(l)?1:0,moneyAtEnd,true),netPayableValue=parseProfitPence(netPayable.value);
 const changePence=rounding.value&&!rounding.conflict?Math.round(Number(rounding.value)*100):null;
 if(!total.conflict&&!photoFlags.has('total-conflict')&&!rounded.conflict){
  if(observedGross===null&&rounded.value&&rounded.sources.some(l=>roundedScore(l)===3)){total.value=rounded.value;total.sources=rounded.sources;}
  else if(observedGross!==null){
   const finalCandidates=[roundValue,dueValue].filter(v=>v!==null&&v!==observedGross);
   const final=roundValue??dueValue??(!netPayable.conflict?netPayableValue:null);
   if(!priorBalance&&changePence!==null&&changePence!==0&&final!==null&&Math.abs(changePence)<=10&&observedGross+changePence===final&&finalCandidates.every(v=>v===final)){
    grossBeforeRounding=total.value;appliedRounding=rounding.value;total.value=(final/100).toFixed(2);total.sources=[...total.sources,...rounding.sources,...(roundValue!==null?rounded.sources:dueValue!==null?due.sources:netPayable.sources)];if(roundValue===null&&dueValue===null&&netPayableValue===final&&subtotal.value===netPayable.value){subtotal.value='';subtotal.sources=[];}
   }else if(roundValue!==null&&roundValue!==observedGross&&rounded.sources.some(l=>roundedScore(l)===3)){total.value='';total.conflict=true;total.sources=[...total.sources,...rounded.sources];}
  }
 }
 const possiblePayable=parseProfitPence(due.value),possibleGross=parseProfitPence(total.value);
 const actualPrior=lines.some(l=>/^\s*(?:previous|prior|opening|brought forward|outstanding)\s+(?:balance|amount)|^\s*(?:deposit|credit applied)\b/i.test(l));
 // Two different printed final amounts must not silently become one. Small
 // disparities without the printed rounding/payment evidence are review items.
 if(!actualPrior&&!appliedRounding&&!paid.value&&possiblePayable!==null&&possibleGross!==null&&possiblePayable!==possibleGross&&Math.abs(possiblePayable-possibleGross)<=10){total.value='';total.conflict=true;total.sources=[...total.sources,...due.sources];}
 const printedNet=parseProfitPence(subtotal.value),printedTax=parseProfitPence(vat.value);
 const explicitNett=getAmount(rows,l=>/^\s*nett\s+total\b/i.test(l)?1:0,moneyAtEnd,true),nett=parseProfitPence(explicitNett.value);
 if(!appliedRounding&&total.value&&nett!==null&&possibleGross!==null&&nett!==possibleGross&&(printedTax===null||Math.abs(nett+printedTax-possibleGross)>1)){
  total.value='';total.conflict=true;total.sources=[...total.sources,...explicitNett.sources];
 }
 // A printed tender amount alone does not establish gross. But if a printed
 // net+tax sum exactly matches the tender and contradicts the gross, prompt
 // review instead of choosing an OCR digit from either one.
 const cash=getAmount(rows,l=>/^\s*(?:cash|card|payment)\s*:?\s*(?:[£€$A-Z0-9]|$)/i.test(l)&&!/^\s*(?:cashier|cash sales|cash received|cash change|card type|payment mode|payment details)/i.test(l)?1:0,moneyAtEnd,true);
 const cashPence=parseProfitPence(cash.value);
 if(total.value&&!appliedRounding&&!actualPrior&&printedNet!==null&&printedTax!==null&&possibleGross!==null&&cashPence!==null&&!cash.conflict&&printedNet+printedTax===cashPence&&Math.abs(possibleGross-cashPence)>1){
  total.value='';total.conflict=true;total.sources=[...total.sources,...subtotal.sources,...vat.sources,...cash.sources];
 }
 const finalGross=parseProfitPence(total.value),observedPaid=parseProfitPence(paid.value);
 const tenderExceedsGross=finalGross!==null&&observedPaid!==null&&observedPaid>finalGross;
 if(tenderExceedsGross){paid.value='';paid.conflict=true;}
 const grossPence=parseProfitPence(grossBeforeRounding||total.value),netPence=parseProfitPence(subtotal.value);
 const reconciled=table.found.filter(t=>grossPence!==null&&Math.abs(t.gross-grossPence)<=1&&(netPence===null||Math.abs(t.net-netPence)<=1));
 if(table.invalid.length)tableWarnings.push('A VAT breakdown row did not reconcile. Check the printed table.');
 const distinct=new Set(reconciled.map(t=>t.net+':'+t.vat+':'+t.gross));
 if(distinct.size>1)tableWarnings.push('Multiple conflicting VAT breakdowns. Confirm the original.');
 else if(reconciled.length&&!subtotal.conflict&&!vat.conflict){
  const best=reconciled[0],printedVat=parseProfitPence(vat.value);
  if(printedVat!==null&&Math.abs(printedVat-best.vat)>1){
   vat.value='';vat.conflict=true;vat.sources=[...vat.sources,...best.source];tableWarnings.push('Printed VAT and the VAT table disagree.');
  }else{
   if(!vat.value){vat.value=(best.vat/100).toFixed(2);vat.sources=best.source;}
   if(!subtotal.value){subtotal.value=(best.net/100).toFixed(2);subtotal.sources=best.source;}
  }
 }else if(table.found.length&&grossPence!==null&&!reconciled.length)tableWarnings.push('The VAT breakdown does not reconcile with the printed total or subtotal.');

 const extractedItems=extractReceiptItems(rows,{supplier,excluded:table.used,isDate:dateIn,isSummary:l=>!!(totalScore(l)||paidScore(l)||dueScore(l)||subtotalScore(l)||vatScore(l)||discountScore(l)||roundedScore(l)||roundingScore(l)||/^total\s+\d+(?:\.\d+)?\s*%/i.test(l)||vatHeader.test(l)),getAmount:l=>moneyAtEnd(l,{item:true})});
 const items=extractedItems.items;
 const category=/\b(?:fuel|diesel|petrol|parking|toll|shell|bp)\b/i.test(full)?'travel':/\b(?:screwfix|toolstation|plumb|timber|materials|fixings|builders? merchant|electrical|hardware)\b/i.test(full)?'materials':/\bsubcontract(?:or)?\b/i.test(full)?'subcontractor':'other';
 const warnings=[...tableWarnings,...extractedItems.warnings];
 if(explicitlyNamed.length>1)warnings.push('Multiple supplier names were printed. Confirm the supplier.');
 if(rows.some(r=>amountFragments(r.text)>1&&[totalScore,subtotalScore,vatScore,paidScore,dueScore,discountScore].some(check=>check(r.text)>0)))warnings.push('A combined summary row contains several amounts. Confirm the original labels.');
 if(photoFlags.has('ocr-tax-mismatch'))warnings.push('The recognised net and VAT figures do not reconcile with the gross amount. Check all three on the original.');
 if(photoFlags.has('ocr-payment-mismatch'))warnings.push('The recognised payment figures do not reconcile with the gross amount. Check the original before entering a payment.');
 if(totalReadConflict)warnings.push('Two photo-reading passes disagreed on the total. Check the original.');
 for(const [flag,label] of [['vat-conflict','VAT'],['subtotal-conflict','net amount'],['paid-conflict','payment amount'],['due-conflict','balance due'],['discount-conflict','discount'],['date-conflict','document date'],['paymentDate-conflict','payment date'],['currency-conflict','currency'],['supplier-conflict','supplier'],['reference-conflict','document reference']])if(photoFlags.has(flag))warnings.push('Photo readings disagreed on '+label+'. Confirm the printed document.');
 if(unsupported)warnings.push('This looks like a credit, refund, pro-forma or estimate, not a new paid expense.');
 if(dateResult.conflict&&!photoFlags.has('date-conflict'))warnings.push('Multiple document dates detected. Confirm the document date.');
 if(paymentDate.conflict&&!photoFlags.has('paymentDate-conflict'))warnings.push('Multiple payment dates detected. Confirm the actual paid date.');
 if(refs.length>1)warnings.push('Multiple document references detected. Confirm the correct reference.');
 if(!refs.length&&orderRefs.length)warnings.push('An order reference was printed, but the document reference was not confirmed. Check the original.');
 if((currencySet.length>1||currencyInfo.ambiguous)&&!photoFlags.has('currency-conflict'))warnings.push(currencyInfo.ambiguous?'A dollar symbol does not identify a currency. Confirm the currency.':'Multiple currencies detected.');
 if(tenderExceedsGross)warnings.push('The printed payment exceeds the gross total and may be cash tendered or an earlier balance. Confirm the actual paid amount.');
 if(appliedRounding)warnings.push('Printed rounding adjustment reconciles the original gross and the final amount. Confirm both on the document.');
 for(const [label,field] of [['total',total],['VAT',vat],['subtotal',subtotal],['payment amount',paid],['outstanding amount',due],['discount',discount]])if(field.conflict&&!photoFlags.has(({total:'total-conflict',VAT:'vat-conflict',subtotal:'subtotal-conflict','payment amount':'paid-conflict','outstanding amount':'due-conflict',discount:'discount-conflict'})[label]))warnings.push('Conflicting '+label+' readings. Review the original.');
 return {kind,supplier:supplier.slice(0,160),date:dateResult.value,reference:refs.length===1&&!photoFlags.has('reference-conflict')?refs[0]:'',total:total.value,vat:vat.value,subtotal:subtotal.value,discount:discount.value,rounding:appliedRounding,grossBeforeRounding,paidAmount:paid.value,balanceDue:due.value,paymentDate:paymentDate.value,paymentUncertain:paid.conflict,paymentDateUncertain:paymentDate.conflict,currency,category,items,text:full,unsupported,warnings,evidence:{total:total.sources,vat:vat.sources,subtotal:subtotal.sources,paidAmount:paid.sources,balanceDue:due.sources,discount:discount.sources,rounding:rounding.sources}};
}
export function scanExpenseDescription(draft){
 return [draft.supplier,draft.kind==='invoice'?'Supplier invoice':'Receipt',draft.reference&&'Ref '+draft.reference,draft.vat&&'Printed VAT £'+draft.vat,draft.discount&&'Printed discount £'+draft.discount,draft.rounding&&'Printed rounding £'+draft.rounding,draft.items.length?draft.items.slice(0,3).map(i=>i.name+' '+i.amount).join('; '):''].filter(Boolean).join(' · ').slice(0,300);
}
