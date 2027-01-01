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
export function vatLabel(q:LensQuote){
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
const normalize=(str:string)=>str?.trim().toLowerCase().replace(/\s+/g,' ')||'';
// Only a trader-confirmed amount may make an excluded/unknown quote comparable.
// No assumed VAT rate, or ambiguous legacy flag, is used to invent a total.
export function payablePence(q:LensQuote):number|null{
 if(!hasAmount(q.amount))return null;
 const quoted=Math.round(q.amount*100);
 const confirmed=hasAmount(q.confirmed_total)?Math.round(q.confirmed_total*100):null;
 if(confirmed!=null&&confirmed<quoted)return null;
 if(q.vat_status==='included'||q.vat_status==='not_applicable')return confirmed??quoted;
 return q.vat_status==='excluded'&&confirmed!=null?confirmed:null;
}
export function quoteReview(q:LensQuote){
 const payable=payablePence(q),deposit=q.deposit_percent;
 const depositKnown=typeof deposit==='number'&&Number.isFinite(deposit)&&deposit>=0&&deposit<=100;
 const missing:string[]=[];
 if(payable==null)missing.push('Ask for the full payable price including VAT and mandatory charges.');
 if(!normalize(q.included)||/^(?:none|n\/?a|unknown|not stated|tbc|to be confirmed)$/.test(normalize(q.included)))missing.push('Ask exactly which labour, materials and quantities are included.');
 if(!normalize(q.excluded)||/^(?:unknown|not stated|tbc|to be confirmed)$/.test(normalize(q.excluded)))missing.push('Ask what is excluded, or confirm there are no exclusions.');
 if(!depositKnown)missing.push('Confirm whether a deposit is needed and when the balance is payable.');
 return {payable,depositKnown,missing,illustrativeDeposit:payable!=null&&depositKnown?Math.round(payable*Math.round(deposit!*100)/10000):null};
}
export function comparablePrices(rows:LensQuote[]){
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
