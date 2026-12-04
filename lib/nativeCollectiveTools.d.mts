type Draft={price_per_home:number;includes_vat:boolean;terms:string;earliest_date:string|null};
type Result<T>={data:T|null;error:unknown};
export function collectivePence(value:unknown):number|null;
export function collectiveOpen(group?:{status:string;closes_at:string}|null,now?:number):boolean;
export function reviewCollectiveTerms(input:{price:string;terms:string;earliest:string;vat:boolean},today?:string):{error:string;draft?:never}|{error?:never;draft:Draft};
export function collectiveOfferExact(row:unknown,offer:unknown):boolean;
export function verifyCollectiveWrite<T>(write:()=>PromiseLike<Result<T>>,read:()=>PromiseLike<Result<T>>,expected:T):Promise<T|null>;
