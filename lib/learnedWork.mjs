// Bounded, deterministic learning from the signed-in trader's own document lines.
export function learnedWork(history=[]){
 const grouped=new Map();
 const docs=(Array.isArray(history)?history:[]).slice(0,500).sort((a,b)=>String(b?.created_at||b?.createdAt||'').localeCompare(String(a?.created_at||a?.createdAt||'')));
 for(const doc of docs){
  if(!doc||['void','cancelled','declined','draft'].includes(doc.status))continue;
  const rawLines=doc.items||doc.lines;
  if(!Array.isArray(rawLines))continue;
  const seen=new Set();
  for(const raw of rawLines.slice(0,200)){
   if(!raw||typeof raw.description!=='string'||!raw.description.trim()||raw.unit_price==null||raw.unit_price==='')continue;
   const price=Number(raw.unit_price),qty=Number(raw.quantity);
   if(!Number.isFinite(price)||price<0||price>10000000||!Number.isFinite(qty)||qty<=0)continue;
   const line={kind:['labour','material','other'].includes(raw.kind)?raw.kind:'other',description:raw.description.trim().slice(0,300),quantity:qty,unit_price:price,unit:String(raw.unit||'item').trim().toLowerCase().slice(0,30)||'item'};
   const key=[line.kind,line.description.toLowerCase().replace(/\s+/g,' '),line.unit].join('|');
   if(seen.has(key))continue;
   seen.add(key);
   const previous=grouped.get(key);
   if(previous){previous.count++;previous.prices.push(price);}
   else grouped.set(key,{line,count:1,prices:[price]});
  }
 }
 return [...grouped.values()].sort((a,b)=>b.count-a.count).slice(0,70).map(({line,count,prices})=>{
  prices.sort((a,b)=>a-b);const m=Math.floor(prices.length/2);
  const median=prices.length%2?prices[m]:(prices[m-1]+prices[m])/2;
  return {line,count,typicalPrice:Math.round(median*100)/100};
 });
}
