type Row=Record<string,any>;
export function recordPence(value:unknown):number|null;
export function invoiceLedger<I extends {id:string;status:string;total?:unknown}>(invoices:I[],payments:Row[]):Array<{invoice:I;id:string;totalPence:number|null;recordedPence:number;remainingPence:number|null;paidStatusGapPence:number;review:string}>;
export function sumRecordedPayments(payments:Row[]):number|null;
