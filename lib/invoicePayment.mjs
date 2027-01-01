import {recordPence} from './invoiceLedger.mjs';
import {makeClientWriteId} from './confirmedWrite.mjs';

export const PAYMENT_FIELDS='id,invoice_id,tradesperson_id,amount,paid_on,method,reference';
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const paymentKey=(ownerId,invoiceId)=>'tradarr.native.invoice-payment.'+ownerId+'.'+invoiceId;
const datePattern=/^\d{4}-\d{2}-\d{2}$/;
const pence=value=>recordPence(value)??NaN;
const validDate=value=>typeof value==='string'&&datePattern.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
export function parsePaymentAmount(raw,remaining){
 const value=typeof raw==='string'?raw.trim().replace(/^£\s*/,'').replace(/^(\d+),(\d{1,2})$/,'$1.$2'):raw;
 const amount=pence(value),limit=pence(remaining);
 return Number.isSafeInteger(amount)&&Number.isSafeInteger(limit)&&amount>0&&amount<=limit?amount/100:null;
}
export function newInvoicePayment(ownerId,invoiceId,amount,paidOn){
 const rounded=pence(amount);
 if(!ownerId||!invoiceId||!Number.isSafeInteger(rounded)||rounded<=0||!validDate(paidOn)){
  throw new Error('No valid balance remains to record.');
 }
 return {id:makeClientWriteId(),invoice_id:invoiceId,tradesperson_id:ownerId,amount:rounded/100,
  paid_on:paidOn,method:'other',reference:'Recorded in Tradarr app'};
}

export function readPendingInvoicePayment(storage,ownerId,invoiceId){
 const raw=storage.getItem(paymentKey(ownerId,invoiceId));
 if(raw===null)return null;
 const parsed=JSON.parse(raw);
 if(!parsed||parsed.invoice_id!==invoiceId||parsed.tradesperson_id!==ownerId||!idPattern.test(parsed.id)||
   !Number.isSafeInteger(pence(parsed.amount))||Number(parsed.amount)<=0||!validDate(parsed.paid_on)||
   parsed.method!=='other'||typeof parsed.reference!=='string')throw new Error('Could not restore a pending payment safely.');
 return parsed;
}

export function persistInvoicePayment(storage,attempt){
 const previous=readPendingInvoicePayment(storage,attempt.tradesperson_id,attempt.invoice_id);
 if(previous){
  if(!sameInvoicePayment(previous,attempt))throw new Error('Another payment needs checking. Close and reopen this invoice.');
  return true;
 }
 storage.setItem(paymentKey(attempt.tradesperson_id,attempt.invoice_id),JSON.stringify(attempt));
 return false;
}

export function clearInvoicePayment(storage,attempt){
 const previous=readPendingInvoicePayment(storage,attempt.tradesperson_id,attempt.invoice_id);
 if(previous&&sameInvoicePayment(previous,attempt))storage.removeItem(paymentKey(attempt.tradesperson_id,attempt.invoice_id));
}

export function sameInvoicePayment(row,attempt){
 return Boolean(row&&row.id===attempt.id&&row.invoice_id===attempt.invoice_id&&
  row.tradesperson_id===attempt.tradesperson_id&&pence(row.amount)===pence(attempt.amount)&&
  row.paid_on===attempt.paid_on&&row.method===attempt.method&&row.reference===attempt.reference);
}

// This action uses an exact readback even after 42501/23505: a committed
// full payment may already have marked the invoice paid before replay checks.
export async function confirmInvoicePayment({attempt,recoverFirst,write,read}){
 const inspect=async()=>{
  try{
   const result=await read();
   if(result.error)return 'unknown';
   if(!result.data)return 'absent';
   return sameInvoicePayment(result.data,attempt)?'confirmed':'conflict';
  }catch{return 'unknown';}
 };
 if(recoverFirst){
  const previous=await inspect();
  if(previous!=='absent')return previous;
 }
 let definitiveError=false;
 try{
  const saved=await write();
  if(!saved.error&&sameInvoicePayment(saved.data,attempt))return 'confirmed';
  // Only a new attempt can be safely retired after a definite rejection.
  // A resumed submission might already have an earlier write in flight.
  definitiveError=!recoverFirst&&['42501','23514','23503','22P02','P0001'].includes(saved.error?.code);
 }catch{/* A lost response is ambiguous. Read back before any retry. */}
 const checked=await inspect();
 if(checked==='absent')return definitiveError?'rejected':'unknown';
 return checked;
}
