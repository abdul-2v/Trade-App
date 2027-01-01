// Bounded, deterministic linear stock packing. Dimensions are supplied in a
// single consistent unit; each requested cut consumes its length plus allowance.
// A lower bound is a mathematical guarantee, not a guessed confidence score.
export function optimizeStock(cuts,stock,kerf=0,{maxNodes=25000,maxExactItems=30}={}){
 if(!Array.isArray(cuts)||!cuts.length||cuts.length>150||!Number.isFinite(stock)||stock<=0||!Number.isFinite(kerf)||kerf<0)throw Error('Enter valid stock and cutting allowance.');
 const eps=Number.EPSILON*16*stock;
 const items=cuts.map(c=>{if(!Number.isFinite(c)||c<=0||c+kerf>stock+eps)throw Error('A cut plus kerf is longer than stock, or a cut is not positive.');return {cut:c,size:c+kerf};}).sort((a,b)=>b.size-a.size);
 const total=items.reduce((s,x)=>s+x.size,0);
 const lower=Math.max(1,Math.ceil((total-eps*items.length)/stock),items.filter(x=>x.size>stock/2+eps).length);
 const pack=(bestFit)=>{const bins=[];for(const x of items){let target=-1;for(let i=0;i<bins.length;i++)if(bins[i].left+eps>=x.size&&(target<0||(bestFit&&bins[i].left<bins[target].left))){target=i;if(!bestFit)break;}if(target<0){target=bins.length;bins.push({left:stock,cuts:[]});}bins[target].left-=x.size;bins[target].cuts.push(x.cut);}return bins;};
 const first=pack(false),best=pack(true);let bins=best.length<first.length?best:first,proven=bins.length===lower,checked=lower,visited=0;
 if(!proven&&items.length<=maxExactItems){
  // Try each smaller bin count. Equal remaining capacities are symmetric;
  // a fixed node cap avoids blocking even unusually hard phone-side inputs.
  for(let k=lower;k<bins.length;k++){
   const free=Array(k).fill(stock),groups=Array.from({length:k},()=>[]);let aborted=false;
   const search=(i)=>{
    if(i===items.length)return true;
    if(++visited>maxNodes){aborted=true;return false;}
    const x=items[i],seen=[];
    for(let j=0;j<k;j++){
     if(free[j]+eps<x.size||seen.some(v=>Math.abs(v-free[j])<=eps))continue;
     seen.push(free[j]);const prior=free[j];free[j]-=x.size;groups[j].push(x.cut);
     if(search(i+1))return true;
     groups[j].pop();free[j]=prior;
     if(aborted)return false;
    }return false;
   };
   if(search(0)){bins=groups.map((cuts,i)=>({cuts,left:Math.max(0,free[i])})).filter(b=>b.cuts.length);proven=true;checked=bins.length;break;}
   if(aborted)break;
   checked=k+1;
  }
  if(checked===bins.length)proven=true;
 }
 return {bins:bins.map(b=>({...b,left:Math.max(0,b.left)})),lowerBound:checked,provenOptimal:proven,firstFitCount:first.length,visited,kerfTotal:kerf*items.length};
}
// Correct only representation noise close to a whole count; do not round a
// genuine fractional remainder down or silently erase actual cutting loss.
export function ceilCount(n){if(!Number.isFinite(n))throw Error('Quantity is out of range.');const k=Math.round(n);return !(n>0&&k===0)&&Math.abs(n-k)<=Number.EPSILON*8*Math.max(1,Math.abs(n))?k:Math.ceil(n);}
export function floorCount(n){if(!Number.isFinite(n))throw Error('Quantity is out of range.');const k=Math.round(n);return Math.abs(n-k)<=Number.EPSILON*8*Math.max(1,Math.abs(n))?k:Math.floor(n);}
