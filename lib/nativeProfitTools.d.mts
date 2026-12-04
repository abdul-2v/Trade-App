type Result<T>={data:T|null;error:unknown};
export function parseProfitPence(value:unknown,options?:{max?:number;positive?:boolean}):number|null;
export function validProfitDate(value:unknown,today?:string):boolean;
export function targetMarginPrice(costPence:number,percent:unknown):number|null;
export function sumProfitPence<T extends object>(rows:T[],field:keyof T):number|null;
export function profitSpendFor<T extends {invoice_id:string|null;quote_id:string|null}>(focus:{invoiceId:string|null;quoteId:string|null;carryQuote:boolean}|null,costs:T[]):T[];
export function sameProfitExpense(actual:unknown,expected:unknown):boolean;
export function saveProfitExpense<T>(write:()=>PromiseLike<Result<T>>,verify:()=>PromiseLike<Result<T>>,expected:T):Promise<T>;
