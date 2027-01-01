type WorkLine={kind:'labour'|'material'|'other';description:string;quantity:number;unit_price:number;unit:string};
type Source={basis:'invoiced'|'accepted'|'quoted';sourceLabel:string;count:number;lastRecorded:string|null};
export function learnedWork(history?:unknown[]):Array<Source&{id:string;line:WorkLine;typicalPrice:number;minPrice:number;maxPrice:number}>;
export function learnedBundles(history?:unknown[]):Array<Source&{id:string;label:string;lines:WorkLine[];subtotal:number}>;
