import {ukDate} from './nextWorkflows.mjs';

export function parseProfitPence(value,{max=100_000_000,positive=false}={}){
 if((typeof value!=='number'&&typeof value!=='string')||String(value).length>32)return null;
 const raw=String(value).trim().replace(/^£\s*/,'');
 if(!/^(?:\d+(?:[.,]\d{1,2})?|\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?)$/.test(raw))return null;
 const normalized=/^\d+,\d{1,2}$/.test(raw)?raw.replace(',','.'):raw.replace(/,/g,'');
 const [whole,fraction='']=normalized.split('.');
 const pence=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 return Number.isSafeInteger(pence)&&pence<=max&&(!positive||pence>0)?pence:null;
}
export function validProfitDate(value,today=ukDate()){
 return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&value<=today&&ukDate(value+'T12:00:00Z')===value;
}
export function targetMarginPrice(costPence,percent){
 const basis=typeof percent==='string'&&/^\d{1,2}(?:[.,]\d{1,2})?$/.test(percent.trim())?parseProfitPence(percent,{max:9999}):null;
 return Number.isSafeInteger(costPence)&&costPence>0&&basis!==null&&Number.isSafeInteger(costPence*10000)
  ?Math.ceil(costPence*10000/(10000-basis)):null;
}
export function sumProfitPence(rows,field){
 let total=0;
 for(const row of rows){
  const cents=parseProfitPence(row[field],{max:Number.MAX_SAFE_INTEGER});
  if(cents===null||!Number.isSafeInteger(total+cents))return null;
  total+=cents;
 }
 return total;
}
export function profitSpendFor(focus,costs){
 if(!focus)return [];
 return costs.filter(row=>(focus.invoiceId&&row.invoice_id===focus.invoiceId)
   ||(focus.carryQuote&&focus.quoteId&&row.quote_id===focus.quoteId));
}
export function sameProfitExpense(actual,expected){
 return !!actual&&parseProfitPence(expected?.amount)!==null&&['id','tradesperson_id','invoice_id','quote_id','project_label','category','description','spent_on']
   .every(key=>actual[key]===expected[key])&&parseProfitPence(actual.amount)===parseProfitPence(expected.amount);
}
export async function saveProfitExpense(write,verify,expected){
 let reason;
 try{
  const result=await write();
  if(!result.error&&sameProfitExpense(result.data,expected))return result.data;
  reason=result.error;
 }catch(error){reason=error;}
 // Even RLS or uniqueness errors on a replay don't establish that the
 // earlier request failed. Only an exact owner/ID/payload read confirms it.
 try{
  const result=await verify();
  if(!result.error&&sameProfitExpense(result.data,expected))return result.data;
 }catch{/* Preserve the original write result. */}
 throw reason??new Error('Expense not confirmed');
}

// A planning scenario, not a change to recorded expenses or invoice value.
export function profitScenario({revenuePence,recordedPence,extra,marginPercent}){
 const additional=String(extra??'').trim()===''?0:parseProfitPence(extra);
 const basis=typeof marginPercent==='string'&&/^\d{1,2}(?:[.,]\d{1,2})?$/.test(marginPercent.trim())?parseProfitPence(marginPercent,{max:9999}):null;
 if(!Number.isSafeInteger(recordedPence)||recordedPence<0||additional===null||!Number.isSafeInteger(recordedPence+additional))return null;
 const projected=recordedPence+additional;
 const revenue=Number.isSafeInteger(revenuePence)&&revenuePence>=0?revenuePence:null;
 const contribution=revenue===null?null:revenue-projected;
 const maxCost=revenue!==null&&basis!==null&&Number.isSafeInteger(revenue*(10000-basis))?Math.floor(revenue*(10000-basis)/10000):null;
 return {projected,additional,contribution,margin:revenue>0?100*contribution/revenue:null,required:targetMarginPrice(projected,marginPercent),maxCost,headroom:maxCost===null?null:maxCost-projected};
}
