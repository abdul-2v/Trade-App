export const VAT_OPTIONS={
 unknown:'VAT not confirmed',
 included:'VAT included in quoted total',
 excluded:'VAT will be added',
 not_applicable:'No VAT charged'
} as const;
export type VatStatus=keyof typeof VAT_OPTIONS;
export type LensQuote={
 id:string;name:string;amount:number;vat_included:boolean;vat_status?:VatStatus;
 included:string;excluded:string;deposit_percent:number|null;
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
export function comparablePrices(rows:LensQuote[]){
 if(rows.length<2)return {message:'Add at least two quotes to compare the recorded terms.'};
 if(rows.some(r=>r.vat_status!=='included'&&r.vat_status!=='not_applicable'||!hasAmount(r.amount))){
  return {message:'Confirm the final VAT treatment and a payable total for each quote before comparing prices.'};
 }
 if(rows.some(r=>!normalize(r.included)||!normalize(r.excluded))){
  return {message:'Confirm the included work and exclusions for each quote. If there are no exclusions, record that explicitly.'};
 }
 const head=rows[0];
 if(rows.some(r=>normalize(r.included)!==normalize(head.included)||normalize(r.excluded)!==normalize(head.excluded))){
  return {message:'The recorded scope or exclusions differ. Ask for matching written scope before comparing totals.'};
 }
 const amounts=rows.map(r=>Math.round(r.amount*100)).sort((a,b)=>a-b);
 return {difference:(amounts[amounts.length-1]-amounts[0])/100,
  message:'The recorded scope text matches and final VAT treatment is stated. Confirm specifications and quantities with each trade before agreeing.'};
}
