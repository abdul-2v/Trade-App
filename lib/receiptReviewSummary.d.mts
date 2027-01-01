import type {ReceiptDraft} from './receiptScanner.mjs';
export function receiptReviewSummary(draft:ReceiptDraft,role?:'trade'|'customer'):{present:number;total:number;issues:string[];arithmetic:string;items:string;payment:string};
