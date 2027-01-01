const nonnegativeNumber=value=>{
 if(typeof value!=='number'&&typeof value!=='string')return 0;
 const number=Number(String(value).replace(',','.'));
 return Number.isFinite(number)&&number>=0?number:0;
};

// Match the editable composer and website: first round the unit price to
// integer pence, then extend and round each line. Never round a currency
// product as binary floating pounds (1.5 × 19.95 is the canonical half-penny).
export function linePence({quantity,unit_price}){
 const q=documentQuantity(quantity),p=documentPricePence(unit_price,Number.MAX_SAFE_INTEGER);
 if(q!==null&&p!==null){const scaled=Math.round(q*10000);return Math.floor(scaled/10000)*p+Math.floor(((scaled%10000)*p+5000)/10000);}
 return Math.round(nonnegativeNumber(quantity)*Math.round(nonnegativeNumber(unit_price)*100));
}

export function lineAmount(line){return linePence(line)/100;}

// Strict editor inputs. Legacy PDF rendering above remains tolerant of old
// records; new drafts never save a blank price or scientific notation as zero.
export function documentPricePence(value,max=100000000){
 if(typeof value!=='string'&&typeof value!=='number')return null;
 const raw=String(value).trim().replace(/^£\s*/,'');
 if(!/^(?:\d+(?:[.,]\d{1,2})?|\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?)$/.test(raw))return null;
 const normalized=/^\d+,\d{1,2}$/.test(raw)?raw.replace(',','.'):raw.replace(/,/g,'');
 const [whole,fraction='']=normalized.split('.');
 const amount=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 return Number.isSafeInteger(amount)&&amount>=0&&amount<=max?amount:null;
}
export function documentQuantity(value){
 if(typeof value!=='string'&&typeof value!=='number')return null;
 const raw=String(value).trim().replace(',','.');
 if(!/^\d+(?:\.\d{1,4})?$/.test(raw))return null;
 const number=Number(raw);return Number.isFinite(number)&&number>0&&number<=100000?number:null;
}
export function quoteMarginCoach(subtotal,cost,percentage){
 const revenue=documentPricePence(subtotal,Number.MAX_SAFE_INTEGER),costPence=documentPricePence(cost),basis=documentPricePence(percentage,9000);
 if(revenue===null||costPence===null)return null;
 const target=basis===null?null:Math.ceil(costPence*10000/(10000-basis));
 return {cost:costPence/100,contribution:(revenue-costPence)/100,margin:revenue>0?(revenue-costPence)/revenue*100:null,target:target===null?null:target/100,change:target===null?null:(target-revenue)/100};
}
export function civilDocumentDate(value){
 return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;
}
export function ukDocumentToday(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 return ['year','month','day'].map(key=>parts.find(p=>p.type===key)?.value).join('-');
}
export function offsetDocumentDate(value,days){
 if(!civilDocumentDate(value)||!Number.isInteger(days))return '';
 const d=new Date(value+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);
}

// All supported invoice and quote totals are numeric(12,2) on the shared DB.
// Percentages use basis points (100% = 10,000), never binary pounds.
export function documentPercentPence(amountPence,basisPoints){
 if(!Number.isSafeInteger(amountPence)||amountPence<0||!Number.isSafeInteger(basisPoints)||basisPoints<0||basisPoints>10000)return null;
 const result=Math.floor(amountPence/10000)*basisPoints+Math.floor(((amountPence%10000)*basisPoints+5000)/10000);
 return Number.isSafeInteger(result)?result:null;
}
export function documentTotalsFit(...amounts){
 return amounts.every(value=>{const p=documentPricePence(value,999999999999);return p!==null;});
}
