// A review queue, not a model accuracy percentage. A field is only "present"
// when syntactically usable; all extracted data still needs user verification.
import {parseProfitPence,validProfitDate} from './nativeProfitTools.mjs';
import {receiptReview,receiptItemReconciliation} from './receiptScanner.mjs';
export function receiptReviewSummary(draft,role='trade'){
 const has=[['Supplier',!!draft.supplier.trim()],['Document date',validProfitDate(draft.date)],['Document total',parseProfitPence(draft.total)!==null],['Currency',/^[A-Z]{3}$/.test(draft.currency)]];
 const missing=has.filter(([,present])=>!present).map(([name])=>name);
 const checks=receiptReview(draft).filter(message=>role==='trade'||!message.includes('sterling expense'));
 const items=receiptItemReconciliation(draft.items,draft.subtotal,draft.total);
 const arithmetic=draft.items.filter(i=>i.arithmetic==='check').length;
 const issues=[];
 if(missing.length)issues.push('Confirm '+missing.join(', ')+'.');
 if(draft.kind==='invoice'&&!draft.reference)issues.push('Check the supplier invoice reference.');
 if(draft.unsupported)issues.push('This document is not supported as a positive paid expense.');
 if(checks.some(s=>/reconcile|exceeds|not a valid amount/.test(s)))issues.push('Printed amounts disagree. Compare the original.');
 if(items.status==='check'||arithmetic)issues.push('Check the printed line items and quantity extensions.');
 if(draft.paymentUncertain||draft.paymentDateUncertain)issues.push('The printed payment evidence is uncertain.');
 if(role==='trade'&&draft.currency&&draft.currency!=='GBP')issues.push('This is not a confirmed sterling expense.');
 if(draft.warnings.length&&!issues.length)issues.push('Review the extraction notes below.');
 const net=parseProfitPence(draft.subtotal),vat=parseProfitPence(draft.vat),gross=parseProfitPence(draft.grossBeforeRounding||draft.total);
 const reconciled=net!==null&&vat!==null&&gross!==null&&Math.abs(net+vat-gross)<=1;
 return {present:has.length-missing.length,total:has.length,issues,arithmetic:reconciled?'Printed net + tax reconciles':net!==null&&vat!==null&&gross!==null?'Printed net + tax needs checking':'No complete printed net/tax breakdown',items:items.status==='net'||items.status==='gross'?'Line items reconcile':items.status==='check'?'Line items need checking':'Line-item check unavailable',payment:draft.kind==='invoice'&&!draft.paidAmount?'Invoice payment not established':'Printed payment is not independently verified'};
}
