// Exact linear-stock packing at six decimal places of the entered unit.
// Normalise tiny binary arithmetic noise, reject unsupported finer values,
// and never permit an epsilon to consume extra physical stock.
const SCALE=1_000_000;
function units(value,positive=false){
 if(!Number.isFinite(value)||value<0||value>1e8||(positive&&value===0))throw Error('Enter a realistic positive stock dimension or non-negative allowance.');
 const scaled=value*SCALE,rounded=Math.round(scaled);
 const tolerance=Math.min(.125,Number.EPSILON*8*Math.max(1,Math.abs(scaled)));
 if(!Number.isSafeInteger(rounded)||Math.abs(scaled-rounded)>tolerance||(positive&&rounded===0))throw Error('Stock dimensions support up to six decimal places in the entered unit.');
 return rounded;
}
export function optimizeStock(cuts,stock,kerf=0,{maxNodes=25000,maxExactItems=30}={}){
 if(!Array.isArray(cuts)||!cuts.length||cuts.length>150)throw Error('Enter 1–150 valid stock cuts.');
 const capacity=units(stock,true),loss=units(kerf);
 const items=cuts.map(c=>{const length=units(c,true),size=length+loss;if(size>capacity)throw Error('A cut plus kerf is longer than stock.');return {cut:c,size};}).sort((a,b)=>b.size-a.size);
 // Individual free capacities remain safe exact integers. BigInt is needed
 // only when adding all large items; search never performs float comparisons.
 const total=items.reduce((s,x)=>s+BigInt(x.size),0n),cap=BigInt(capacity);
 let lower=Math.max(1,Number((total+cap-1n)/cap));
 for(let k=1;k<=8;k++)lower=Math.max(lower,Math.ceil(items.filter(x=>x.size*(k+1)>capacity).length/k));
 const pack=(bestFit)=>{const bins=[];for(const x of items){let target=-1;for(let i=0;i<bins.length;i++)if(bins[i].left>=x.size&&(target<0||(bestFit&&bins[i].left<bins[target].left))){target=i;if(!bestFit)break;}if(target<0){target=bins.length;bins.push({left:capacity,cuts:[]});}bins[target].left-=x.size;bins[target].cuts.push(x.cut);}return bins;};
 // A complementary bounded pattern heuristic: start with the longest cut,
 // then choose the largest fitting single item or pair. Keep it only if it
 // actually reduces the number of valid stock lengths.
 const pairPack=()=>{const rest=[...items],bins=[];while(rest.length){
  const first=rest.shift(),bin={left:capacity-first.size,cuts:[first.cut]};
  while(rest.length&&bin.left>=rest.at(-1).size){
   let a=rest.findIndex(x=>x.size<=bin.left),b=-1,best=a>=0?rest[a].size:0;
   let lo=a,hi=rest.length-1;
   while(lo>=0&&lo<hi){const combined=rest[lo].size+rest[hi].size;if(combined>bin.left)lo++;else{if(combined>best){a=lo;b=hi;best=combined;}hi--;if(combined===bin.left)break;}}
   if(a<0)break;
   if(b>=0){const second=rest.splice(b,1)[0];bin.cuts.push(second.cut);bin.left-=second.size;}
   const chosen=rest.splice(a,1)[0];bin.cuts.push(chosen.cut);bin.left-=chosen.size;
  }
  bins.push(bin);
 }return bins;};
 const first=pack(false),best=pack(true),pairs=pairPack();
 let bins=[first,best,pairs].reduce((a,b)=>b.length<a.length?b:a),proven=bins.length===lower,checked=lower,visited=0;
 const budget=Number.isFinite(maxNodes)?Math.max(0,Math.min(25000,Math.floor(maxNodes))):25000;
 if(!proven&&items.length<=Math.min(30,Math.max(0,maxExactItems))){
  // Test each smaller count with exact remaining capacities. Equivalent
  // sorted capacity states are memoised; aborting never proves infeasibility.
  for(let k=lower;k<bins.length;k++){
   const free=Array(k).fill(capacity),groups=Array.from({length:k},()=>[]),failed=new Set();let aborted=false;
   const search=i=>{
    if(i===items.length)return true;
    if(++visited>budget){aborted=true;return false;}
    const key=i+':'+[...free].sort((a,b)=>a-b).join(',');if(failed.has(key))return false;
    const x=items[i],seen=new Set(),order=free.map((_,j)=>j).sort((a,b)=>free[a]-free[b]);
    for(const j of order){
     if(free[j]<x.size||seen.has(free[j]))continue;
     seen.add(free[j]);const prior=free[j];free[j]-=x.size;groups[j].push(x.cut);
     if(search(i+1))return true;
     groups[j].pop();free[j]=prior;
     if(aborted)return false;
    }
    failed.add(key);return false;
   };
   if(search(0)){bins=groups.map((cuts,i)=>({cuts,left:free[i]})).filter(b=>b.cuts.length);proven=true;checked=bins.length;break;}
   if(aborted)break;
   checked=k+1;
  }
  if(checked===bins.length)proven=true;
 }
 return {bins:bins.map(b=>({cuts:b.cuts,left:b.left/SCALE})),lowerBound:checked,provenOptimal:proven,firstFitCount:first.length,bestFitCount:best.length,pairFitCount:pairs.length,visited,kerfTotal:Number(BigInt(loss)*BigInt(items.length))/SCALE};
}
// The row/column index and local coordinate use the same exact pitch,
// avoiding a rounded index with a floating-point remainder from another tile.
export function exactGridCoordinate(distance,piece,gap){
 const d=units(distance),p=units(piece,true),g=units(gap);
 if(g>=p)throw Error('Joint must be smaller than the piece.');
 const pitch=p+g,local=d%pitch;
 return {index:Math.floor(d/pitch)+1,local:local/SCALE,inJoint:local>=p,edgeDistance:local<p?Math.min(local,p-local)/SCALE:null};
}
// Correct only representation noise close to a whole count; do not round a
// genuine fractional remainder down or silently erase actual cutting loss.
export function ceilCount(n){if(!Number.isFinite(n))throw Error('Quantity is out of range.');const k=Math.round(n);return !(n>0&&k===0)&&Math.abs(n-k)<=Number.EPSILON*8*Math.max(1,Math.abs(n))?k:Math.ceil(n);}
export function floorCount(n){if(!Number.isFinite(n))throw Error('Quantity is out of range.');const k=Math.round(n);return Math.abs(n-k)<=Number.EPSILON*8*Math.max(1,Math.abs(n))?k:Math.floor(n);}
