const nonnegativeNumber=value=>{
 if(typeof value!=='number'&&typeof value!=='string')return 0;
 const number=Number(String(value).replace(',','.'));
 return Number.isFinite(number)&&number>=0?number:0;
};

// Match the editable composer and website: first round the unit price to
// integer pence, then extend and round each line. Never round a currency
// product as binary floating pounds (1.5 × 19.95 is the canonical half-penny).
export function linePence({quantity,unit_price}){
 return Math.round(nonnegativeNumber(quantity)*Math.round(nonnegativeNumber(unit_price)*100));
}

export function lineAmount(line){return linePence(line)/100;}
