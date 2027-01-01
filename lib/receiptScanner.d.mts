export type ReceiptObservation={text:string;page?:number;x?:number;y?:number;width?:number;height?:number;reviewWarning?:'total-conflict';reviewWarnings?:('total-conflict'|'vat-conflict'|'subtotal-conflict'|'paid-conflict'|'due-conflict'|'discount-conflict'|'date-conflict'|'paymentDate-conflict'|'currency-conflict'|'supplier-conflict'|'reference-conflict'|'unsupported-document'|'ocr-tax-mismatch'|'ocr-payment-mismatch')[]};
export type ReceiptCategory='materials'|'labour'|'travel'|'subcontractor'|'other';
export type ReceiptLineItem={name:string;amount:string;basis?:'net'|'gross'|'unknown';quantity?:string;unitPrice?:string;sku?:string;unitOfMeasure?:string;netAmount?:string;vatRate?:string;vatAmount?:string;grossAmount?:string;discount?:string;arithmetic?:'matches'|'check'|'unverified';source?:string};
export type ReceiptDraft={kind:'receipt'|'invoice';supplier:string;date:string;reference:string;total:string;vat:string;subtotal:string;discount?:string;rounding?:string;grossBeforeRounding?:string;paidAmount:string;balanceDue:string;paymentDate:string;paymentUncertain?:boolean;paymentDateUncertain?:boolean;currency:string;category:ReceiptCategory;items:ReceiptLineItem[];text:string;unsupported:boolean;warnings:string[];evidence:Record<string,string[]>};
export function receiptLines(observations:ReceiptObservation[]):string[];
export function parseReceipt(observations:ReceiptObservation[]):ReceiptDraft;
export function receiptReview(draft:ReceiptDraft):string[];
export function scanExpenseDescription(draft:ReceiptDraft):string;

export function receiptItemReconciliation(items:ReceiptLineItem[],subtotal:string,total:string):{status:'unavailable'|'net'|'gross'|'check';sum:string};
