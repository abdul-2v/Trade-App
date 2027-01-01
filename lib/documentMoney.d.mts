type DocumentLine={quantity:number|string;unit_price:number|string};
export function linePence(line:DocumentLine):number;
export function lineAmount(line:DocumentLine):number;
export function documentPricePence(value:unknown,max?:number):number|null;
export function documentQuantity(value:unknown):number|null;
export function quoteMarginCoach(subtotal:unknown,cost:unknown,percentage:unknown):{cost:number;contribution:number;margin:number|null;target:number|null;change:number|null}|null;
export function civilDocumentDate(value:unknown):boolean;
export function ukDocumentToday(now?:Date):string;
export function offsetDocumentDate(value:string,days:number):string;
