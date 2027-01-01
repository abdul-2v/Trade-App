export type InvoicePayment={id:string;invoice_id:string;tradesperson_id:string;amount:number;paid_on:string;method:'other';reference:string};
type StoragePort=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
type Reply={data?:unknown;error?:{code?:string}|null};
export const PAYMENT_FIELDS:string;
export function newInvoicePayment(ownerId:string,invoiceId:string,amount:number,paidOn:string):InvoicePayment;
export function readPendingInvoicePayment(storage:StoragePort,ownerId:string,invoiceId:string):InvoicePayment|null;
export function persistInvoicePayment(storage:StoragePort,attempt:InvoicePayment):boolean;
export function clearInvoicePayment(storage:StoragePort,attempt:InvoicePayment):void;
export function sameInvoicePayment(row:unknown,attempt:InvoicePayment):boolean;
export function confirmInvoicePayment(input:{
 attempt:InvoicePayment;recoverFirst:boolean;write:()=>PromiseLike<Reply>;read:()=>PromiseLike<Reply>;
}):Promise<'confirmed'|'conflict'|'rejected'|'unknown'>;

export function parsePaymentAmount(raw:unknown,remaining:number):number|null;
