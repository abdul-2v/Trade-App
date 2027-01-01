const S=1e6;
const u=value=>{
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1e8)throw Error('Use realistic non-negative millimetre dimensions.');
 const n=value*S,i=Math.round(n),tol=Math.min(.125,Number.EPSILON*8*Math.max(1,Math.abs(n)));
 if(!Number.isSafeInteger(i)||Math.abs(n-i)>tol)throw Error('Dimensions support up to six decimal places.');
 return i;
};
// User-entered bounds only; no instrument accuracy or statistical independence
// is inferred. Positive margin does not establish installation or safety.
export function dimensionalBounds(available,required,allowance=null){
 if(!Array.isArray(available)||!Array.isArray(required)||!available.length||available.length!==required.length||available.length>6)throw Error('Enter corresponding available and required dimensions.');
 const a=available.map(u),r=required.map(u),nominal=a.map((x,i)=>x-r[i]);
 const nominalState=nominal.some(x=>x<0)?'short':nominal.some(x=>x===0)?'boundary':'positive';
 if(allowance===null||allowance===undefined)return {nominal:nominal.map(x=>x/S),nominalState,state:'unknown',lower:null,upper:null};
 const m=u(allowance),lower=nominal.map(x=>x-m),upper=nominal.map(x=>x+m);
 const state=upper.some(x=>x<0)?'short':lower.every(x=>x>0)?'positive':lower.every(x=>x>=0)?'boundary':'uncertain';
 return {nominal:nominal.map(x=>x/S),nominalState,state,lower:lower.map(x=>x/S),upper:upper.map(x=>x/S)};
}
