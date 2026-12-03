type DocumentLine={quantity:number|string;unit_price:number|string};
export function linePence(line:DocumentLine):number;
export function lineAmount(line:DocumentLine):number;
