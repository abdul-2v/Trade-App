type Result<T>={data:T|null;error:unknown};
export function confirmedWrite<T>(options:{
 write:()=>PromiseLike<Result<T>>;
 verify:()=>PromiseLike<Result<T>>;
 matches:(row:T|null)=>boolean;
}):Promise<T>;
export function makeClientWriteId():string;
export function sameInstant(a?:string|null,b?:string|null):boolean;
export function createLatestRequest():{start:()=>()=>boolean;invalidate:()=>void};
export function createSingleFlight():{busy:()=>boolean;start:()=>null|(()=>void)};
export function runOptionalWrite(query:PromiseLike<unknown>):Promise<void>;
