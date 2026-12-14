export function classifyMerchant(tags:Record<string,string>):{trades:string[];general:boolean}|null;
export function merchantMatches(trades:readonly string[],general:boolean,filter:string,primary:string|null,secondary?:readonly string[]):boolean;
export const merchantShopTypes:string[];
export const merchantBrandPattern:string;
export function refreshLegacyMerchant<T extends {name:string;kind:string;trade?:string[]}>(item:T):T;
