// Exact micro-unit geometry for stock supplied in one orientation. No motif
// identification, reverse-hanging assumption, alternate A/B rolls or fit claim.
const S=1e6;
function units(value,positive=false){
 if(!Number.isFinite(value)||value<0||value>1e8||(positive&&!value))throw Error('Enter a realistic positive length or non-negative allowance.');
 const v=value*S,n=Math.round(v),tol=Math.min(.125,Number.EPSILON*8*Math.max(1,Math.abs(v)));
 if(!Number.isSafeInteger(n)||Math.abs(v-n)>tol||(positive&&n===0))throw Error('Lengths support up to six decimal places in the stated unit.');
 return n;
}
const mod=(a,b)=>(a%b+b)%b;
const phase=(i,offset,repeat)=>repeat?Number((BigInt(i)*BigInt(offset))%BigInt(repeat)):0;
const aligned=(cursor,p,repeat)=>repeat?cursor+mod(p-(cursor%repeat),repeat):cursor;
const count=(n,d)=>Math.floor(n/d)+(n%d===0?0:1);
function parameters(height,repeat,offset,trim){
 const h=units(height,true),r=units(repeat),o=units(offset),t=units(trim);
 if(o&&(r===0||o>=r))throw Error('Pattern offset must be less than a positive pattern repeat.');
 return {h,r,o,t};
}
export function planPatternRolls({width,rollWidth,height,rollLength,repeat=0,offset=0,trim=0}){
 const W=units(width,true),rw=units(rollWidth,true),L=units(rollLength,true),{h,r,o,t}=parameters(height,repeat,offset,trim);
 const drops=count(W,rw);
 if(drops>10000||t>=L||h>L-t)throw Error('Check roll length, initial trim, and number of drops (maximum 10,000).');
 const items=Array.from({length:drops},(_,i)=>({drop:i+1,phase:phase(i,o,r)}));
 if(items.some(x=>aligned(t,x.phase,r)+h>L))throw Error('At least one required pattern phase cannot fit a fresh roll under these assumptions.');
 function pack(order,bestFit){
  const bins=[];for(const item of order){
   let chosen=-1,pos=0;
   if(bestFit){for(let j=0;j<bins.length;j++){const a=aligned(bins[j].cursor,item.phase,r);if(a+h<=L&&(chosen<0||a>pos)){chosen=j;pos=a;}}}
   else if(bins.length){const j=bins.length-1,a=aligned(bins[j].cursor,item.phase,r);if(a+h<=L){chosen=j;pos=a;}}
   if(chosen<0){chosen=bins.length;pos=aligned(t,item.phase,r);bins.push({cursor:t,cuts:[]});}
   bins[chosen].cuts.push({drop:item.drop,start:pos,end:pos+h});bins[chosen].cursor=pos+h;
  }
  return bins;
 }
 const baseline=pack(items,false);
 const totalUsed=bins=>bins.reduce((a,b)=>a+BigInt(b.cursor),0n);
 let bins=baseline;
 // Try both installed order and phase-grouped cutting order. This does not
 // change installation order; every strip is identified by its original number.
 // Bound quadratic work; large measurements keep a valid sequential plan.
 if(o&&drops<=800){
  const ordered=[...items].sort((a,b)=>a.phase-b.phase||a.drop-b.drop),reverse=[...ordered].sort((a,b)=>b.phase-a.phase||a.drop-b.drop);
  for(const candidate of [pack(items,true),pack(ordered,true),pack(reverse,true),pack(ordered,false),pack(reverse,false)])
   if(candidate.length<bins.length||candidate.length===bins.length&&totalUsed(candidate)<totalUsed(bins))bins=candidate;
 }
 const used=totalUsed(bins),purchased=BigInt(bins.length)*BigInt(L);if(purchased>BigInt(Number.MAX_SAFE_INTEGER)||used>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Total length is out of range for exact reporting.');
 const capacity=Math.floor((L-t)/h),lower=Math.ceil(drops/capacity);
 return {drops,rolls:bins.length,baselineRolls:baseline.length,lowerBound:lower,provenOptimal:bins.length===lower,used:Number(used)/S,purchased:Number(purchased)/S,pitch:(r?count(h,r)*r:h)/S,bins:bins.map(b=>({used:b.cursor/S,cuts:b.cuts.map(c=>({drop:c.drop,start:c.start/S,end:c.end/S}))}))};
}
export function planPatternFabric({height,hems,repeat=0,offset=0,trim=0,drops,saleIncrement=0}){
 const {h,r,o,t}=parameters(height,repeat,offset,trim),hem=units(hems),increment=units(saleIncrement),cut=h+hem;
 if(!Number.isInteger(drops)||drops<1||drops>10000)throw Error('Enter 1–10,000 whole fabric drops.');
 // Use BigInt accumulated coordinate so even the largest accepted dimensions
 // are never rounded across a phase or supplier purchase boundary.
 const R=BigInt(r),O=BigInt(o),C=BigInt(cut),T=BigInt(t);let cursor=T;
 for(let i=0;i<drops;i++){const p=R?BigInt(i)*O%R:0n;const gap=R?(p-cursor%R+R)%R:0n;cursor+=gap+C;}
 const rounded=increment?(cursor+BigInt(increment)-1n)/BigInt(increment)*BigInt(increment):cursor;
 if(rounded>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Total fabric length is out of range for exact reporting.');
 const pitch=r?count(cut,r)*r:cut;
 return {cutLength:cut/S,straightPitch:pitch/S,minimum:Number(cursor)/S,purchase:Number(rounded)/S,matchingLoss:Number(cursor-C*BigInt(drops)-T)/S,initialTrim:t/S,extraPurchase:Number(rounded-cursor)/S};
}
