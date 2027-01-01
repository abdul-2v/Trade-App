// Conservative UK document extraction. Missing/conflicting fields stay blank.
// A supplier invoice is not evidence that a cost was paid.
import {parseProfitPence} from './nativeProfitTools.mjs';
const clean=s=>String(s??'').trim().replace(/\s+/g,' ');
const currencies=/(?:£|GBP|€|EUR|\$|USD)/gi;
const numberToken='(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d{2})?';
function moneyAtEnd(line,{item=false}={}){
 const raw=clean(line);const tail=item?raw.replace(/\s+[A-Z]$/,''):raw;
 const expr=new RegExp('(?:^|\\s|:)('+ '(?:£|GBP\\s*|€|EUR\\s*|\\$|USD\\s*)?\\s*'+numberToken+')$','i');
 const match=tail.match(expr);if(!match)return '';
 const token=match[1].trim(),before=tail.slice(0,match.index).trim();
 // Reject negative/refund/decimal fragments rather than turn them positive.
 if(!/(?:\.\d{2})$/.test(token)&&!/(?:£|GBP|€|EUR|\$|USD)/i.test(token))return '';
 if(/[-−(]$/.test(before)||/\d[,.]$/.test(before)||/\b(?:CR|credit)\s*$/i.test(before))return '';
 const amount=parseProfitPence(token.replace(currencies,'').trim());
 return amount===null?'':(amount/100).toFixed(2);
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
 if(m)return safeDate(+m[3],+m[2],+m[1]);
 m=line.match(/\b(\d{1,2})(?:st|nd|rd|th)?[\s-]+([A-Za-z]{3,9})[\s,-]+(\d{4}|\d{2})\b/i);
 if(m)return safeDate(+m[3],months.indexOf(m[2].slice(0,3).toLowerCase())+1,+m[1]);
 return '';
}
const totalScore=line=>{
 const l=line.toLowerCase();
 if(/\b(sub\s*total|net(?:\s+total|\s+amount)?|tax|vat|saving|discount|change|tendered|paid|balance)\b/.test(l)&&!/\b(?:incl(?:uding)?\.?\s+(?:vat|tax)|total\s+(?:inc|incl))\b/.test(l))return 0;
 if(/^\s*(?:grand\s+total|invoice\s+total|total\s+(?:incl(?:uding)?\.?\s*(?:vat|tax)|amount))\b/.test(l))return 4;
 if(/^\s*total\b/.test(l))return 3;
 return 0;
};
const paidScore=l=>/^\s*(?:amount\s+paid|total\s+paid|payment\s+received)\b/i.test(l)?2:0;
const dueScore=l=>/^\s*(?:balance\s+due|amount\s+outstanding|amount\s+due)\b/i.test(l)?2:0;
const subtotalScore=l=>/^\s*(?:sub\s*total|net total|net amount|total\s+excl(?:uding)?\.?\s+vat)\b/i.test(l)?2:0;
const vatScore=l=>/^\s*(?:total\s+vat|vat\s+total|total\s+tax)\b/i.test(l)?3:/^\s*(?:vat|tax)(?:\s|:|$)/i.test(l)&&!/\b(?:reg(?:istration)?|no\.?|number|id)\b/i.test(l)&&!/%/.test(l)?1:0;
function getAmount(rows,matcher){
 const choices=[];
 for(let i=0;i<rows.length;i++){
  const line=rows[i].text,score=matcher(line);if(!score)continue;
  const next=rows[i+1];
  const value=moneyAtEnd(line)||((next&&next.page===rows[i].page&&/^\s*(?:£|GBP|€|EUR|\$|USD)?\s*[\d,.]+\s*$/i.test(next.text))?moneyAtEnd(next.text):'');
  if(value)choices.push({score,value,source:line+(moneyAtEnd(line)?'':' / '+next.text)});
 }
 choices.sort((a,b)=>b.score-a.score);const best=choices[0];
 if(!best)return {value:'',sources:[],conflict:false};
 const peers=choices.filter(c=>c.score===best.score),conflict=new Set(peers.map(c=>c.value)).size>1;
 return {value:conflict?'':best.value,sources:peers.slice(0,5).map(c=>c.source),conflict};
}
const uniqueDate=lines=>{const values=[...new Set(lines.map(dateIn).filter(Boolean))];return {value:values.length===1?values[0]:'',conflict:values.length>1};};
export function receiptReview(draft){
 const issues=[],total=parseProfitPence(draft.total),vat=parseProfitPence(draft.vat),subtotal=parseProfitPence(draft.subtotal),paid=parseProfitPence(draft.paidAmount),due=parseProfitPence(draft.balanceDue);
 if(total===null)issues.push('Confirm the printed gross total.');
 if(draft.vat&&vat===null)issues.push('VAT is not a valid amount.');
 if(vat!==null&&total!==null&&vat>total)issues.push('VAT exceeds the gross total.');
 if(subtotal!==null&&vat!==null&&total!==null&&Math.abs(subtotal+vat-total)>1)issues.push('Printed net amount + VAT does not reconcile to gross total. Check any discount or adjustment.');
 if(paid!==null&&total!==null&&paid>total)issues.push('Recorded amount paid exceeds gross total.');
 if(paid!==null&&due!==null&&total!==null&&Math.abs(paid+due-total)>1)issues.push('Paid and outstanding amounts do not reconcile to gross total.');
 if(draft.currency!=='GBP')issues.push('Confirm GBP currency before recording a sterling expense.');
 return issues;
}
export function parseReceipt(observations){
 const rows=lineRows(observations),lines=rows.map(r=>r.text),full=lines.join('\n');
 const currencySet=[/£|\bGBP\b/i.test(full)?'GBP':'',/€|\bEUR\b/i.test(full)?'EUR':'',/\$|\bUSD\b/i.test(full)?'USD':''].filter(Boolean);
 const currency=currencySet.length===1?currencySet[0]:'';
 const unsupported=lines.slice(0,12).some(l=>/^\s*(?:credit note|refund receipt|pro[ -]?forma invoice|quotation(?:\s*$|\s+(?:no|number))|estimate only)\b/i.test(l));
 const kind=/\b(?:tax invoice|invoice|invoice no|invoice number)\b/i.test(full)?'invoice':'receipt';
 const supplier=lines.slice(0,9).find(l=>/[a-z]{2}/i.test(l)&&!dateIn(l)&&!moneyAtEnd(l)&&!/^\s*(?:invoice|tax invoice|receipt|vat|order|date|www\.|https?:|tel\b|phone\b|email\b|bill to|ship to|customer|page\s+\d|thank you|credit note|pro[ -]?forma)(?:\s|$|:)/i.test(l))||'';
 const dated=lines.filter(l=>!/(?:due date|payment due|delivery date|expiry|valid until|paid on|payment date|statement date)/i.test(l));
 const primary=dated.filter(l=>/\b(?:invoice date|receipt date|transaction date|date\s*:)/i.test(l));
 const dateResult=primary.length?uniqueDate(primary):uniqueDate(dated);
 const paymentDate=uniqueDate(lines.filter(l=>/\b(?:paid on|payment date|transaction date)\b/i.test(l)));
 const refs=[...new Set(lines.map(l=>l.match(/\b(?:invoice|receipt|order)\s*(?:no\.?|number|ref(?:erence)?|#)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{1,39})\b/i)?.[1]).filter(Boolean))];
 const total=getAmount(rows,totalScore),vat=getAmount(rows,vatScore),subtotal=getAmount(rows,subtotalScore),paid=getAmount(rows,paidScore),due=getAmount(rows,dueScore);
 // For receipts an explicitly labelled amount paid can corroborate the gross;
 // an invoice's balance due is never silently taken as its original total.
 if(!total.value&&!total.conflict&&kind==='receipt'&&paid.value){total.value=paid.value;total.sources=paid.sources;}
 const items=lines.flatMap(l=>{
  const amount=moneyAtEnd(l,{item:true});
  if(!amount||!/[a-z]/i.test(l)||dateIn(l)||totalScore(l)||paidScore(l)||dueScore(l)||subtotalScore(l)||vatScore(l)||/^(?:tax|vat|sub\s*total|net|discount|change|cash|card|payment|balance|amount|invoice|receipt|order|delivery|shipping|saving|tender|rounding)\b/i.test(l))return [];
  const name=l.replace(/(?:£|GBP|€|EUR|\$|USD)?\s*[\d,.]+(?:\s+[A-Z])?\s*$/i,'').trim();
  return name&&name!==supplier?[{name:name.slice(0,120),amount}]:[];
 }).slice(0,80);
 const category=/\b(?:fuel|diesel|petrol|parking|toll|shell|bp)\b/i.test(full)?'travel':/\b(?:screwfix|toolstation|plumb|timber|materials|fixings|builders? merchant|electrical|hardware)\b/i.test(full)?'materials':/\bsubcontract(?:or)?\b/i.test(full)?'subcontractor':'other';
 const warnings=[];
 if(Array.isArray(observations)&&observations.some(o=>o?.reviewWarning==='total-conflict')){total.value='';warnings.push('Two photo-reading passes disagreed on the total. Check the original.');}
 if(unsupported)warnings.push('This looks like a credit, refund, pro-forma or estimate, not a new paid expense.');
 if(dateResult.conflict)warnings.push('Multiple document dates detected. Confirm the document date.');
 if(paymentDate.conflict)warnings.push('Multiple payment dates detected. Confirm the actual paid date.');
 if(refs.length>1)warnings.push('Multiple references detected. Confirm the correct reference.');
 if(currencySet.length>1)warnings.push('Multiple currencies detected.');
 for(const [label,field] of [['total',total],['VAT',vat],['subtotal',subtotal],['payment amount',paid],['outstanding amount',due]])if(field.conflict)warnings.push('Conflicting '+label+' readings. Review the original.');
 return {kind,supplier:supplier.slice(0,160),date:dateResult.value,reference:refs.length===1?refs[0]:'',total:total.value,vat:vat.value,subtotal:subtotal.value,paidAmount:paid.value,balanceDue:due.value,paymentDate:paymentDate.value,currency,category,items,text:full,unsupported,warnings,evidence:{total:total.sources,vat:vat.sources,subtotal:subtotal.sources,paidAmount:paid.sources,balanceDue:due.sources}};
}
export function scanExpenseDescription(draft){
 return [draft.supplier,draft.kind==='invoice'?'Supplier invoice':'Receipt',draft.reference&&'Ref '+draft.reference,draft.vat&&'Printed VAT £'+draft.vat,draft.items.length?draft.items.slice(0,3).map(i=>i.name+' '+i.amount).join('; '):''].filter(Boolean).join(' · ').slice(0,300);
}
