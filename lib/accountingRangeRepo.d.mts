export function verifyAccountingOwner(db:any,expected?:string|null):Promise<string>;
export function loadAccountingRange(db:any,from:string,to:string,expectedOwner?:string|null,limit?:number):Promise<{owner:string;from:string;to:string;limited:string[];data:{invoices:any[];payments:any[];costs:any[]}}>;
