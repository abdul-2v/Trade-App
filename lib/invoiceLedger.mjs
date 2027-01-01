// GBP values from persisted invoice/payment records. Never substitute zero for
// malformed data or allow an ambiguous duplicate to affect a collection total.
export function recordPence(value){
 if(typeof value!=='string'&&typeof value!=='number')return null;
 const raw=String(value).trim();
 if(!/^\d+(?:\.\d{1,2})?$/.test(raw))return null;
 const [whole,fraction='']=raw.split('.');
 const pence=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 return Number.isSafeInteger(pence)&&pence>=0?pence:null;
}
export function invoiceLedger(invoices,payments){
 const issued=(Array.isArray(invoices)?invoices:[]).filter(i=>i&&['sent','paid'].includes(i.status)&&typeof i.id==='string'&&i.id);
 const ids=new Set(issued.map(i=>i.id)),invalid=new Map(),seen=new Map(),received=new Map(),invoiceSeen=new Set();
 for(const i of issued){if(invoiceSeen.has(i.id))invalid.set(i.id,'Conflicting or repeated invoice records');invoiceSeen.add(i.id);}
 for(const p of Array.isArray(payments)?payments:[]){
  if(!p||!ids.has(p.invoice_id))continue;
  const amount=recordPence(p.amount);
  if(typeof p.id!=='string'||!p.id||amount===null||amount<=0){invalid.set(p.invoice_id,'Check invalid payment record');continue;}
  const previous=seen.get(p.id);
  if(previous){if(previous.invoice_id!==p.invoice_id||previous.amount!==amount){invalid.set(p.invoice_id,'Conflicting payment record');invalid.set(previous.invoice_id,'Conflicting payment record');}continue;}
  seen.set(p.id,{invoice_id:p.invoice_id,amount});const total=(received.get(p.invoice_id)||0)+amount;
  if(!Number.isSafeInteger(total)){invalid.set(p.invoice_id,'Payment total is out of range');continue;}received.set(p.invoice_id,total);
 }
 const unique=new Map(issued.map(i=>[i.id,i]));
 return [...unique.values()].map(invoice=>{
  const totalPence=recordPence(invoice.total),recordedPence=received.get(invoice.id)||0;
  const review=invalid.get(invoice.id)||(totalPence===null?'Check the invoice total':recordedPence>totalPence?'Recorded payments exceed invoice total':invoice.status==='sent'&&recordedPence===totalPence&&totalPence>0?'Check fully paid invoice status':'');
  return {invoice,id:invoice.id,totalPence,recordedPence,remainingPence:review?null:invoice.status==='sent'?totalPence-recordedPence:0,paidStatusGapPence:!review&&invoice.status==='paid'?totalPence-recordedPence:0,review};
 });
}

// Exact invoice ledger query: no missing or conflicting IDs, verified GBP
// amount and explicit query completeness required by the caller.
export function sumRecordedPayments(payments){
 if(!Array.isArray(payments))return null;
 let sum=0;const ids=new Map();
 for(const p of payments){
  const amount=recordPence(p?.amount),id=p?.id;
  if(typeof id!=='string'||!id||amount===null||amount<=0)return null;
  if(ids.has(id)){if(ids.get(id)!==amount)return null;continue;}
  ids.set(id,amount);sum+=amount;if(!Number.isSafeInteger(sum))return null;
 }
 return sum;
}
