import {documentPricePence} from './documentMoney.mjs';
import {collectivePence} from './nativeCollectiveTools.mjs';
const present=v=>typeof v==='number'||typeof v==='string'&&v.trim()!=='';
const households=v=>/^\d{1,3}$/.test(String(v).trim())&&Number(v)>=1&&Number(v)<=250?Number(v):null;
// Private planning only. All amounts are manually entered on the same tax basis.
export function collectiveCostScenario({revenue,variable,fixed,count,advertised,target,interested}){
 const fields=[revenue,variable,fixed],values=fields.map(v=>documentPricePence(v));
 const n=households(count),isMissing=fields.some(v=>!present(v))||!present(count);
 if(fields.some((v,i)=>present(v)&&values[i]===null)||present(count)&&n===null)return {state:'invalid'};
 if(isMissing)return {state:'incomplete'};
 const [r,v,f]=values,contribution=r-v;
 const breakEven=contribution>0?Math.max(1,Math.ceil(f/contribution)):contribution===0&&f===0?1:null;
 const result=(size)=>({count:size,revenuePence:r*size,costPence:v*size+f,balancePence:contribution*size-f,neededPence:v+Math.ceil(f/size)});
 const sizes=[1,n,households(target),households(interested)].filter(x=>x!==null);
 const advertisedPence=collectivePence(advertised);
 return {state:'ready',contributionPence:contribution,breakEven,scenario:result(n),options:[...new Set(sizes)].sort((a,b)=>a-b).map(result),netExceedsAdvertised:advertisedPence!==null&&r>advertisedPence};
}
// Observed advertised per-home numbers only; does not compare actual scope or quote guarantees.
export function collectiveOfferPriceReview(offers,{complete=true}={}){
 const byId=new Map(),conflicts=new Set();
 for(const o of offers||[]){
  if(!o?.id||o.status!=='active')continue;
  const key=JSON.stringify([o.price_per_home,o.includes_vat,o.terms,o.earliest_date,o.tradesperson_id,o.collective_id]);
  if(byId.has(o.id)&&byId.get(o.id).key!==key)conflicts.add(o.id);
  else if(!byId.has(o.id))byId.set(o.id,{key,offer:o});
 }
 const rows=[...byId].filter(([id])=>!conflicts.has(id)).map(([,x])=>x.offer);
 const prices=rows.filter(o=>o.includes_vat===true).map(o=>collectivePence(o.price_per_home)).filter(x=>x!==null).sort((a,b)=>a-b);
 const unavailable=rows.filter(o=>collectivePence(o.price_per_home)===null).length;
 const unconfirmed=rows.filter(o=>collectivePence(o.price_per_home)!==null&&o.includes_vat!==true).length;
 return {includedCount:prices.length,unavailable,unconfirmed,conflicts:conflicts.size,complete:complete&&conflicts.size===0,lowest:prices[0]??null,highest:prices.at(-1)??null};
}
