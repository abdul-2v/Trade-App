type WorkLine={kind:'labour'|'material'|'other';description:string;quantity:number;unit_price:number;unit:string};
export function learnedWork(history?:unknown[]):Array<{line:WorkLine;count:number;typicalPrice:number}>;
export function learnedBundles(history?:unknown[]):Array<{id:string;label:string;lines:WorkLine[];count:number;subtotal:number}>;
