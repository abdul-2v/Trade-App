export function safeMerchantWebsite(value:unknown):string;
export function merchantPhone(value:unknown):{label:string;href:string}|null;
export function merchantEmail(value:unknown):string;
export function merchantFields(tags?:Record<string,string>):{phone?:string;email?:string;website?:string;openingHours?:string;description?:string;delivery?:'yes'|'no'};
export function merchantCategories(kinds?:string[],general?:boolean):string[];
export function merchantDelivery(value:unknown):string;
export function merchantOsmId(value:unknown):string;
