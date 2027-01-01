// Exact, bounded purchasing arithmetic. Six decimals in the entered coverage
// unit and integer pence; no assumed product prices, discounts or stock.
const SCALE=1000000n;
function scaled(value,positive=true){
 if(!Number.isFinite(value)||value<0||value>1e8||positive&&value<=0)throw Error('Enter a realistic quantity.');
 const raw=value*SCALE_NUM,rounded=Math.round(raw);
 if(!Number.isSafeInteger(rounded)||Math.abs(raw-rounded)>Math.min(.125,Number.EPSILON*8*Math.max(1,Math.abs(raw)))||positive&&rounded===0)throw Error('Quantities support up to six decimal places.');
 return BigInt(rounded);
}
const SCALE_NUM=Number(SCALE);
const ceil=(n,d)=>n<=0n?0n:(n+d-1n)/d;
function checkedPence(p){
 if(!Number.isSafeInteger(p)||p<0)throw Error('Price out of range.');
 return BigInt(p);
}
export function poundsFromPence(p){
 // Keep signed amounts exact, including penny differences at high totals.
 const value=BigInt(p),abs=value<0n?-value:value,whole=abs/100n,fraction=String(abs%100n).padStart(2,'0').replace(/0+$/,'');
 return (value<0n?'-':'')+whole+(fraction?'.'+fraction:'');
}
export function optimiseTwoPacks(need,small,large,smallPence,largePence){
 const n=scaled(need),a=scaled(small),b=scaled(large),pa=checkedPence(smallPence),pb=checkedPence(largePence);
 const smallOnly=ceil(n,a),largeOnly=ceil(n,b);
 if(a>b||smallOnly>10000n||largeOnly>10000n)throw Error('Enter sensible quantities and a small pack no larger than the large pack.');
 let best;
 for(let j=0n;j<=largeOnly;j++){
  const i=ceil(n-j*b,a),coverage=i*a+j*b,cost=i*pa+j*pb;
  if(!best||cost<best.cost||cost===best.cost&&(coverage<best.coverage||coverage===best.coverage&&i+j<best.i+best.j))best={i,j,coverage,cost};
 }
 return {smallCount:Number(best.i),largeCount:Number(best.j),coverage:Number(best.coverage)/SCALE_NUM,extra:Number(best.coverage-n)/SCALE_NUM,cost:best.cost,smallOnlyCost:smallOnly*pa,largeOnlyCost:largeOnly*pb,singleSizeSaving:(smallOnly*pa<largeOnly*pb?smallOnly*pa:largeOnly*pb)-best.cost};
}
export function exactMaterialPackCount(factors,subtract,allowance,pack){
 if(!Array.isArray(factors)||factors.length<1||factors.length>3)throw Error('Enter valid measured dimensions.');
 const denominator=SCALE**BigInt(factors.length);
 const gross=factors.reduce((product,value)=>product*scaled(value),1n);
 const net=gross-scaled(subtract,false)*(denominator/SCALE),a=scaled(allowance,false),p=scaled(pack);
 if(net<=0n)throw Error('Openings must be smaller than the overall area.');
 if(a>1000n*SCALE)throw Error('Enter an allowance between 0% and 1,000%.');
 const result=ceil(net*(100n*SCALE+a)*SCALE,denominator*p*100n*SCALE);
 if(result>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Purchase quantity is out of range.');
 return Number(result);
}
export function exactAllowanceCount(net,allowance,pack){return exactMaterialPackCount([net],0,allowance,pack);}
// Rounded positive pence percentage, calculated before conversion to pounds.
export function markupPence(basePence,percent){
 const base=checkedPence(basePence),p=scaled(percent,false);
 if(p>10000n*SCALE)throw Error('Markup exceeds 10,000%.');
 const denominator=100n*SCALE;
 return (base*p*2n+denominator)/(denominator*2n);
}
export function repeatedObservationStats(values){
 const sorted=[...values].sort((a,b)=>a-b),count=sorted.length;
 if(!count||!sorted.every(Number.isFinite))throw Error('Enter at least one finite reading.');
 const middle=Math.floor(count/2),median=count%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;
 // Stable variance of the observed values, not calibrated uncertainty.
 const mean=sorted.reduce((a,b)=>a+b,0)/count;
 const sampleDeviation=count>1?Math.sqrt(sorted.reduce((a,v)=>a+(v-mean)**2,0)/(count-1)):null;
 return {count,median,mean,sampleDeviation};
}
