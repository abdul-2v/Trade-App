export function forecastFinish(now:number,remaining:number):string|null;
export function impactedVisits<T extends {job_id?:string|null;starts_at:string;ends_at:string;status:string}>(rows:T[],opts:{jobId?:string|null;from:string;finish:string;buffer?:number}):T[];
export type Variation={base:number;labour:number;materials:number;extra:number;total:number};
export function priceVariation(original:string,labour:string,materials:string):Variation|null;
export function pounds(pence:number):string;
export function variationNote(variation:Variation,reason:string):string|null;
export function combineAgenda<T extends {start:string|null},P extends {starts_at:string}>(platform:T[],privateRows:P[]):({kind:'platform';row:T;start:string|null}|{kind:'private';row:P;start:string})[];

export function parseTimingUpdate(body:unknown):{jobId:string;source:'job'|'urgent';finish:string}|null;
export function forecastAffectsVisit(forecasts:{key:string;finish:string}[],start:string|null,now:number,ownJobKey?:string):boolean;
