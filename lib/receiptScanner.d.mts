export type ReceiptObservation={text:string;page?:number;x?:number;y?:number;width?:number;height?:number};
export type ReceiptCategory='materials'|'labour'|'travel'|'subcontractor'|'other';
export type ReceiptDraft={kind:'receipt'|'invoice';supplier:string;date:string;reference:string;total:string;vat:string;subtotal:string;currency:string;category:ReceiptCategory;items:{name:string;amount:string}[];text:string};
export function receiptLines(observations:ReceiptObservation[]):string[];
export function parseReceipt(observations:ReceiptObservation[]):ReceiptDraft;
export function scanExpenseDescription(draft:ReceiptDraft):string;
