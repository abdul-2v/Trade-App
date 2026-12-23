// Conservative UK document extraction. Missing or conflicting fields stay blank;
// nothing is booked or marked paid until a person reviews the result.
import {parseProfitPence} from './nativeProfitTools.mjs';
const moneyPattern=/(?:£|GBP\s*|€|EUR\s*|\$|USD\s*)?\s*\d{1,3}(?:,\d{3})+\.\d{2}|(?:£|GBP\s*|€|EUR\s*|\$|USD\s*)?\s*\d+\.\d{2}/gi;
const clean=s=>String(s??'').trim().replace(/\s+/g,' ');
const moneyAtEnd=line=>{
 const matches=[...line.matchAll(moneyPattern)];
 const last=matches.at(-1);
 if(!last||line.slice(last.index+last[0].length).trim())return '';
 const pence=parseProfitPence(last[0].replace(/£|GBP|€|EUR|\$|USD/gi,'').trim());
 return pence===null?'':(pence/100).toFixed(2);
};
export function receiptLines(observations){
 const rows=[];
 const valid=observations.filter(o=>clean(o.text)).slice(0,1000);
 if(valid.every(o=>typeof o.y==='number'&&o.height>0)){
  const sorted=[...valid].sort((a,b)=>(a.page??0)-(b.page??0)||(a.y+a.height/2)-(b.y+b.height/2)||a.x-b.x);
  for(const o of sorted){
   const center=o.y+o.height/2;
   const row=rows.at(-1);
   if(row&&row.page===(o.page??0)&&Math.abs(center-row.center)<=Math.min(o.height,row.height)*.55){
    row.parts.push(o);
   }else rows.push({page:o.page??0,center,height:o.height,parts:[o]});
  }
  return rows.map(r=>r.parts.sort((a,b)=>a.x-b.x).map(o=>clean(o.text)).join(' '));
 }
 return valid.map(o=>clean(o.text));
}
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
 if(/\b(sub\s*total|net\s+total|tax|vat|saving|discount|change|tendered)\b/.test(l)&&!/\b(?:incl(?:uding)?\.?\s+(?:vat|tax)|total\s+(?:inc|incl))\b/.test(l))return 0;
 if(/^\s*(?:grand\s+total|invoice\s+total|total\s+(?:incl(?:uding)?\.?\s*(?:vat|tax)|due|paid|amount))\b/.test(l))return 4;
 if(/^\s*(?:total|amount\s+paid)\b/.test(l))return 3;
 if(/^\s*(?:amount|balance)\s+due\b/.test(l))return 2;
 return 0;
};
function getAmount(lines,matcher){
 const choices=[];
 for(let i=0;i<lines.length;i++){
  const score=matcher(lines[i]);
  if(!score)continue;
  const value=moneyAtEnd(lines[i])||(/^\s*(?:£|GBP|€|EUR|\$|USD)?\s*[\d,.]+\s*$/i.test(lines[i+1]||'')?moneyAtEnd(lines[i+1]):'');
  if(value)choices.push({score,value});
 }
 choices.sort((a,b)=>b.score-a.score);
 const best=choices[0];
 if(!best)return '';
 return choices.some(c=>c.score===best.score&&c.value!==best.value)?'':best.value;
}
export function parseReceipt(observations){
 const lines=receiptLines(observations);
 const full=lines.join('\n');
 const currencySet=[/£|\bGBP\b/i.test(full)?'GBP':'',/€|\bEUR\b/i.test(full)?'EUR':'',/\$|\bUSD\b/i.test(full)?'USD':''].filter(Boolean);
 const currency=currencySet.length===1?currencySet[0]:'';
 const kind=/\b(?:tax invoice|invoice|invoice no|invoice number)\b/i.test(full)?'invoice':'receipt';
 const supplier=lines.slice(0,7).find(l=>/[a-z]{2}/i.test(l)&&!dateIn(l)&&!moneyAtEnd(l)&&!/^\s*(?:invoice|tax invoice|receipt|vat|order|date|www\.|https?:|tel\b|phone\b|email\b|bill to|ship to|customer|page\s+\d|thank you)(?:\s|$|:)/i.test(l))||'';
 const dated=lines.filter(l=>!/(?:due date|payment due|delivery date|expiry|valid until)/i.test(l));
 const date=dated.filter(l=>/\b(?:invoice date|receipt date|transaction date|date:)\b/i.test(l)).map(dateIn).find(Boolean)||dated.map(dateIn).find(Boolean)||'';
 const reference=lines.map(l=>l.match(/\b(?:invoice|receipt|order)\s*(?:no\.?|number|ref(?:erence)?|#)\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{1,39})\b/i)?.[1]).find(Boolean)||'';
 const total=getAmount(lines,totalScore);
 const vat=getAmount(lines,l=>/^\s*(?:vat|tax)(?:\s|:|$)/i.test(l)&&!/\b(?:reg(?:istration)?|no\.?|number|id)\b/i.test(l)?1:0);
 const subtotal=getAmount(lines,l=>/^\s*(?:sub\s*total|net total|net amount)\b/i.test(l)?1:0);
 const items=lines.flatMap(l=>{
  const amount=moneyAtEnd(l);
  if(!amount||!/[a-z]/i.test(l)||dateIn(l)||totalScore(l)||/^(?:tax|vat|sub\s*total|net|discount|change|cash|card|payment|balance|amount|invoice|receipt|order|delivery|shipping|saving|tender|rounding)\b/i.test(l))return [];
  const name=l.replace(/(?:£|GBP|€|EUR|\$|USD)?\s*[\d,.]+\s*$/i,'').trim();
  return name&&name!==supplier?[{name:name.slice(0,120),amount}]:[];
 }).slice(0,80);
 const category=/\b(?:fuel|diesel|petrol|parking|toll|shell|bp)\b/i.test(full)?'travel':/\b(?:screwfix|toolstation|plumb|timber|materials|fixings|builders? merchant|electrical|hardware)\b/i.test(full)?'materials':/\bsubcontract(?:or)?\b/i.test(full)?'subcontractor':'other';
 return {kind,supplier:supplier.slice(0,160),date,reference,total,vat,subtotal,currency,category,items,text:full};
}
export function scanExpenseDescription(draft){
 return [draft.supplier,draft.kind==='invoice'?'Supplier invoice':'Receipt',draft.reference&&'Ref '+draft.reference,draft.vat&&'VAT £'+draft.vat,draft.items.length?draft.items.slice(0,3).map(i=>i.name+' '+i.amount).join('; '):''].filter(Boolean).join(' · ').slice(0,300);
}
