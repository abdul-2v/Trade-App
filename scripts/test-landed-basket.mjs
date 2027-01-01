import assert from 'node:assert/strict';
import {landedBasketPlan} from '../lib/nextWorkflows.mjs';
const now=Date.parse('2027-01-01T08:59:00Z'),observedAt=new Date(now).toISOString();
const items=['a','b'].map(id=>({id,name:id,qty:1,unit:'each',quantity_confirmed:true}));
const observations=[{merchant:'A',itemId:'a',unitPrice:5},{merchant:'A',itemId:'b',unitPrice:10},{merchant:'B',itemId:'a',unitPrice:10},{merchant:'B',itemId:'b',unitPrice:5}].map(o=>({...o,observedAt}));
assert.equal(landedBasketPlan(items,observations,{},now+8*86400000).status,'missing-prices','fresh prices use supplied clock, not wall time');
assert.equal(landedBasketPlan(items,observations,{},now).status,'missing-fees');
assert.equal(landedBasketPlan(items,observations,{A:'6',B:'6'},now).total,21);
assert.equal(landedBasketPlan(items,observations,{A:'6',B:'6'},now).groups.length,1);
assert.equal(landedBasketPlan(items,observations,{A:'0',B:'0'},now).total,10);
assert.equal(landedBasketPlan(items,observations,{A:'',B:'0'},now).status,'missing-fees');
let seed=20270101;const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%n;};
let checked=0;
for(let n=0;n<400;n++){
 const nItems=1+rand(5),nMerchants=1+rand(4),names=Array.from({length:nMerchants},(_,i)=>'S'+i),goods=Array.from({length:nItems},(_,i)=>({id:'item'+i,name:'item'+i,qty:1,unit:'each'}));
 const matrix=goods.map(()=>names.map(()=>rand(4)?rand(1000):null));if(matrix.some(r=>r.every(x=>x===null)))continue;
 const f=names.map(()=>rand(1000)),prices=matrix.flatMap((r,i)=>r.flatMap((x,j)=>x===null?[]:[{merchant:names[j],itemId:goods[i].id,unitPrice:x/100,observedAt}]));
 const fees=Object.fromEntries(names.map((name,j)=>[name,(f[j]/100).toFixed(2)]));
 let best=Infinity;const visit=(i,chosen,cost)=>{if(i===nItems){best=Math.min(best,cost+[...chosen].reduce((a,j)=>a+f[j],0));return;}for(let j=0;j<nMerchants;j++)if(matrix[i][j]!==null)visit(i+1,new Set([...chosen,j]),cost+matrix[i][j]);};visit(0,new Set(),0);
 const got=landedBasketPlan(goods,prices,fees,now);assert.equal(got.status,'ready');assert.equal(Math.round(got.total*100),best);checked++;
}
assert(checked>250);console.log('Fixed per-order fee comparison: '+checked+' independently enumerated valid assignments plus known split/single counterexample.');
