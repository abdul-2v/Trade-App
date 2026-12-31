type Contact = {id:string;name:string;brand?:string;address?:string;phone?:string;email?:string;website?:string;openingHours?:string;description?:string;delivery?:'yes'|'no'};
type Research = {researchedProducts:string[];productScope?:'branch'|'brand'|'mixed';deliveryScope?:'branch'|'brand';deliveryNote?:string;branchSource?:string;brandSource?:string;researchDate?:string;websiteScope?:string;statusNotice?:string;statusSource?:string;isClosed?:boolean};
export function mergeMerchantMissing<T extends Contact>(primary:T,fallback:T):T;
export function createMerchantResearch(data:unknown):<T extends Contact>(supplier:T)=>T & Research;
