export type ReceiptObservation={text:string;page?:number;x?:number;y?:number;width?:number;height?:number;reviewWarning?:'total-conflict';reviewWarnings?:('total-conflict'|'vat-conflict'|'subtotal-conflict'|'paid-conflict'|'due-conflict'|'discount-conflict'|'date-conflict'|'paymentDate-conflict'|'currency-conflict'|'supplier-conflict'|'reference-conflict'|'unsupported-document')[]};
export type ReceiptCategory='materials'|'labour'|'travel'|'subcontractor'|'other';
export type ReceiptDraft={kind:'receipt'|'invoice';supplier:string;date:string;reference:string;total:string;vat:string;subtotal:string;discount?:string;paidAmount:string;balanceDue:string;paymentDate:string;paymentUncertain?:boolean;paymentDateUncertain?:boolean;currency:string;category:ReceiptCategory;items:{name:string;amount:string}[];text:string;unsupported:boolean;warnings:string[];evidence:Record<string,string[]>};
export function receiptLines(observations:ReceiptObservation[]):string[];
export function parseReceipt(observations:ReceiptObservation[]):ReceiptDraft;
export function receiptReview(draft:ReceiptDraft):string[];
export function scanExpenseDescription(draft:ReceiptDraft):string;
