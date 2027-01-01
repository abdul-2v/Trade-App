export const VAT_OPTIONS={
 unknown:'VAT not confirmed',
 included:'VAT included in quoted total',
 excluded:'VAT will be added',
 not_applicable:'No VAT charged'
} as const;
export type VatStatus=keyof typeof VAT_OPTIONS;
export type LensQuote={
 id:string;name:string;amount:number;vat_included:boolean;vat_status?:VatStatus;
 included:string;excluded:string;deposit_percent:number|null;confirmed_total?:number;
 company?:string;vat?:VatStatus;timeframe?:string;notes?:string;
};
export function hasAmount(value:unknown):value is number{
 return typeof value==='number'&&Number.isFinite(value)&&value>0;
}
export function readAmount(text:string){
 const t=text.trim();
 if(!/^\d{1,7}(?:[.,]\d{1,2})?$/.test(t))return null;
 const [p,d='']=t.split(/[.,]/);
 const pennies=Number(p)*100+Number(d.padEnd(2,'0'));
 return pennies>0&&pennies<=100000000?pennies/100:null;
}
export function readDeposit(text:string):number|null|'invalid'{
 const t=text.trim();
 if(!t)return null;
 if(!/^\d{1,3}(?:[.,]\d{1,2})?$/.test(t))return 'invalid';
 const percent=+t.replace(',','.');
 return percent<=100?percent:'invalid';
}
const clean=(v:unknown)=>typeof v==='string'?v.trim():'';
const vatCode=(v:unknown):VatStatus|undefined=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(VAT_OPTIONS,v)?v as VatStatus:undefined;
const object=(raw:unknown):Record<string,unknown>=>raw!==null&&typeof raw==='object'&&!Array.isArray(raw)?raw as Record<string,unknown>:{};
const storedAmount=(value:unknown)=>typeof value==='number'||typeof value==='string'?readAmount(String(value)):null;
const storedDeposit=(value:unknown)=>{
 if(value==null||value==='')return null;
 if(typeof value!=='number'&&typeof value!=='string')return null;
 const parsed=readDeposit(String(value));return parsed==='invalid'?null:parsed;
};
// Canonical display adapter: old web entries used company/vat, while native
// used name/vat_status. Keep legacy boolean-only VAT unconfirmed and never
// manufacture an amount, deposit, scope or confirmed total from missing data.
export function priceLensView(raw:unknown):LensQuote{
 const r=object(raw);
 const current=vatCode(r.vat_status),legacy=vatCode(r.vat);
 const vat_status=current&&legacy&&current!==legacy?'unknown':current??legacy;
 const name=clean(r.name)||clean(r.company);
 const confirmed= r.confirmed_total==null||r.confirmed_total===''?undefined:storedAmount(r.confirmed_total)??NaN;
 return {id:clean(r.id),name,company:name,amount:storedAmount(r.amount)??NaN,vat_included:r.vat_included===true,vat_status,vat:vat_status,
  included:clean(r.included),excluded:clean(r.excluded),deposit_percent:storedDeposit(r.deposit_percent),confirmed_total:confirmed,
  timeframe:clean(r.timeframe),notes:clean(r.notes)};
}
// New writes intentionally use both aliases so either installed client can
// display them. Keep unrelated JSON fields when explicitly editing an entry.
export function buildLensQuote(input:unknown,base?:unknown):LensQuote{
 const r=object(input),previous=object(base),id=clean(r.id),name=clean(r.name)||clean(r.company),vat=vatCode(r.vat_status)??vatCode(r.vat)??'unknown';
 const amount=storedAmount(r.amount);
 const dep=r.deposit_percent==null||r.deposit_percent===''?null:storedDeposit(r.deposit_percent);
 const confirmed=r.confirmed_total==null||r.confirmed_total===''?undefined:storedAmount(r.confirmed_total);
 if(!id||name.length<2||name.length>140||amount===null)throw Error('Enter a business name and a positive quoted amount up to £1,000,000, using at most two decimals.');
 if(r.deposit_percent!=null&&r.deposit_percent!==''&&dep===null)throw Error('Enter a deposit from 0% to 100% or leave it blank.');
 if(confirmed!==undefined&&(confirmed===null||confirmed<amount))throw Error('The trader-confirmed payable total must be at least the quoted amount.');
 const included=clean(r.included),excluded=clean(r.excluded),timeframe=clean(r.timeframe),notes=clean(r.notes);
 if(included.length>500||excluded.length>500||timeframe.length>120||notes.length>500)throw Error('Shorten the quote scope or notes before saving.');
 const {confirmed_total:_old,...rest}=previous;
 return {...rest,id,name,company:name,amount,vat_status:vat,vat:vat,vat_included:vat==='included'||vat==='not_applicable',included,excluded,deposit_percent:dep,timeframe,notes,...(confirmed!=null&&vat!=='unknown'?{confirmed_total:confirmed}:{})};
}
export function sameLensQuote(a:unknown,b:unknown){
 const x=priceLensView(a),y=priceLensView(b);
 return !!x.id&&x.id===y.id&&x.name===y.name&&Number.isFinite(x.amount)&&x.amount===y.amount&&x.vat_status===y.vat_status&&x.vat_included===y.vat_included&&x.included===y.included&&x.excluded===y.excluded&&x.deposit_percent===y.deposit_percent&&x.confirmed_total===y.confirmed_total&&x.timeframe===y.timeframe&&x.notes===y.notes;
}
export function vatLabel(row:LensQuote){
 const q=priceLensView(row);
 if(q.vat_status&&q.vat_status in VAT_OPTIONS)return VAT_OPTIONS[q.vat_status];
 return q.vat_included?'VAT included or not applicable (legacy entry; confirm)':'VAT excluded or unknown (legacy entry; confirm)';
}
export function depositLabel(value:number|null|undefined,legacy=false){
 if(!Number.isFinite(value)||value==null||value<0||value>100)return 'Not stated';
 return value+'%'+(legacy&&value===0?' recorded (confirm)':'');
}
export function poundText(amount:unknown){
 return hasAmount(amount)||amount===0?'£'+amount.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}):'Not stated';
}
const normalize=(str:unknown)=>clean(str).toLowerCase().replace(/\s+/g,' ');
// Only a trader-confirmed amount may make an excluded/unknown quote comparable.
// No assumed VAT rate, or ambiguous legacy flag, is used to invent a total.
export function payablePence(row:LensQuote):number|null{
 const q=priceLensView(row);
 if(!hasAmount(q.amount)||q.confirmed_total!==undefined&&!hasAmount(q.confirmed_total))return null;
 const quoted=Math.round(q.amount*100);
 const confirmed=hasAmount(q.confirmed_total)?Math.round(q.confirmed_total*100):null;
 if(confirmed!=null&&confirmed<quoted)return null;
 if(q.vat_status==='included'||q.vat_status==='not_applicable')return confirmed??quoted;
 return q.vat_status==='excluded'&&confirmed!=null?confirmed:null;
}
export function quoteReview(row:LensQuote){
 const q=priceLensView(row);
 const payable=payablePence(q),deposit=q.deposit_percent;
 const depositKnown=typeof deposit==='number'&&Number.isFinite(deposit)&&deposit>=0&&deposit<=100;
 const missing:string[]=[];
 if(payable==null)missing.push('Ask for the full payable price including VAT and mandatory charges.');
 if(!normalize(q.included)||/^(?:none|n\/?a|unknown|not stated|tbc|to be confirmed)$/.test(normalize(q.included)))missing.push('Ask exactly which labour, materials and quantities are included.');
 if(!normalize(q.excluded)||/^(?:unknown|not stated|tbc|to be confirmed)$/.test(normalize(q.excluded)))missing.push('Ask what is excluded, or confirm there are no exclusions.');
 if(!depositKnown)missing.push('Confirm whether a deposit is needed and when the balance is payable.');
 return {payable,depositKnown,missing,illustrativeDeposit:payable!=null&&depositKnown?Math.round(payable*Math.round(deposit!*100)/10000):null};
}
export function comparablePrices(input:LensQuote[]){
 const rows=(Array.isArray(input)?input:[]).map(priceLensView);
 if(rows.some(r=>!r.id||!r.name)||new Set(rows.map(r=>r.id)).size!==rows.length)return {message:'Review the saved quote names and records before comparing prices.'};
 if(rows.length<2)return {message:'Add at least two quotes to compare the recorded terms.'};
 if(rows.some(r=>payablePence(r)===null)){
  return {message:'Confirm the final VAT treatment and a payable total for each quote before comparing prices.'};
 }
 if(rows.some(r=>quoteReview(r).missing.some(m=>m.startsWith('Ask exactly')||m.startsWith('Ask what')))){
  return {message:'Confirm the included work and exclusions for each quote. If there are no exclusions, record that explicitly.'};
 }
 const head=rows[0];
 if(rows.some(r=>normalize(r.included)!==normalize(head.included)||normalize(r.excluded)!==normalize(head.excluded))){
  return {message:'The recorded scope or exclusions differ. Ask for matching written scope before comparing totals.'};
 }
 const amounts=rows.map(r=>({id:r.id,name:r.name,pence:payablePence(r)!})).sort((a,b)=>a.pence-b.pence);
 const cheapest=amounts.filter(r=>r.pence===amounts[0].pence).map(r=>r.name);
 return {difference:(amounts[amounts.length-1].pence-amounts[0].pence)/100,cheapest,lowest:amounts[0].pence/100,highest:amounts[amounts.length-1].pence/100,
  message:'The recorded scope text matches and final VAT treatment is stated. Confirm specifications, quantities and all mandatory charges with each trade before agreeing.'};
}
