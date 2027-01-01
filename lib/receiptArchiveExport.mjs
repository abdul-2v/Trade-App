// A document export is an evidence register, NOT a paid-expense or VAT
// return. Do not include private OCR text, source paths or IDs, and guard
// spreadsheet applications against formulas in OCR/user-provided text.
import {archiveScope} from './receiptArchive.mjs';
import {parseProfitPence,validProfitDate} from './nativeProfitTools.mjs';
import {receiptReview} from './receiptScanner.mjs';
const csvText=value=>{
 let s=String(value??'').replace(/\0/g,'').trim();
 if(/^[\s\u0000-\u001f]*[=+@-]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
};
const decimal=v=>{const p=parseProfitPence(v);return p===null?'':(p/100).toFixed(2);};
const rounded=v=>/^[+-]?0\.\d{2}$/.test(String(v??''))?String(v):'';
const date=v=>validProfitDate(v)?v:'';
export function receiptArchiveCsv(owner,role,records){
 archiveScope(owner,role);
 if(!Array.isArray(records)||records.length>250||records.some(r=>r?.owner!==owner||r?.role!==role))throw Error('Document does not belong to this account.');
 const header=['Document type','Supplier','Document reference','Document date','Currency','Document gross','Printed net','Printed VAT','Printed discount','Printed rounding','Printed paid amount','Printed outstanding','Printed payment date','Category','Line count','Separate expense recorded','Review status'];
 const body=records.map(r=>{
  const d=r.draft,currency=/^[A-Z]{3}$/.test(d.currency)?d.currency:'',review=d.unsupported?'Unsupported as paid expense':d.warnings.length||receiptReview(d).some(s=>!s.includes('sterling expense'))||!d.supplier||!date(d.date)||!currency?'Review original':'Reviewed fields; payment not independently verified';
  return [d.kind,d.supplier,d.reference,date(d.date),currency,decimal(d.total),decimal(d.subtotal),decimal(d.vat),decimal(d.discount),rounded(d.rounding),d.paymentUncertain?'':decimal(d.paidAmount),decimal(d.balanceDue),d.paymentDateUncertain?'':date(d.paymentDate),role==='trade'?d.category:'',String(d.items.length),role==='trade'?(r.expenseId?'Yes':'No'):'Not applicable',review].map(csvText).join(',');
 });
 return '\uFEFF'+[header.map(csvText).join(','),...body].join('\r\n')+'\r\n';
}
