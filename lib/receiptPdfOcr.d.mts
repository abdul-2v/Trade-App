import type {ReceiptObservation} from './receiptScanner.mjs';
export const PDF_JS_BASE:string;
export const PDF_JS_HASH:string;
export const PDF_WORKER_HASH:string;
export const PDF_OCR_HTML:string;
export function pdfOcrInjection(base64:string):string;
export function pdfTextObservations(content:unknown,viewport:unknown,page:number):ReceiptObservation[];
export function usablePdfText(lines:ReceiptObservation[]):boolean;
