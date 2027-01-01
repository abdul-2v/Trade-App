// Diary and job-variation calculations. Currency is calculated in integer pence.
export function forecastFinish(now,remaining){
 const ms=Number(now),mins=Number(remaining);
 return Number.isFinite(ms)&&Number.isInteger(mins)&&mins>=15&&mins<=720?new Date(ms+mins*60000).toISOString():null;
}
export function impactedVisits(rows,{jobId,from,finish,buffer=15}){
 const a=Date.parse(from),b=Date.parse(finish)+Math.max(0,buffer)*60000;
 if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a)return [];
 return rows.filter(r=>r.status==='scheduled'&&(!jobId||r.job_id!==jobId)&&Date.parse(r.starts_at)<b&&Date.parse(r.ends_at)>a)
  .sort((x,y)=>Date.parse(x.starts_at)-Date.parse(y.starts_at));
}
export function priceVariation(original,labour,materials){
 const pence=(v,optional=false)=>{
  const s=String(v??'').trim();
  if(!s&&optional)return 0;
  if(!/^\d{1,7}(?:\.\d{1,2})?$/.test(s))return null;
  const n=Math.round(Number(s)*100);
  return Number.isSafeInteger(n)&&n<=100000000?n:null;
 };
 const base=pence(original),l=pence(labour,true),m=pence(materials,true);
 if(base===null||l===null||m===null||l+m<=0||base+l+m>100000000)return null;
 return {base,labour:l,materials:m,extra:l+m,total:base+l+m};
}
export function pounds(pence){return '£'+(pence/100).toFixed(2);}
export function variationNote({base,labour,materials,total},reason){
 const note='Revised total (not an extra charge on top): '+pounds(total)+'. Previous agreed total: '+pounds(base)+'. Extra labour: '+pounds(labour)+'; materials: '+pounds(materials)+'. Reason: '+String(reason).trim()+'. Approval required before chargeable extra work.';
 return note.length<=500?note:null;
}
export function combineAgenda(platform,privateRows){
 return [...platform.map(row=>({kind:'platform',row,start:row.start})),...privateRows.map(row=>({kind:'private',row,start:row.starts_at}))]
 .sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
}

export function parseTimingUpdate(body){
 const match=String(body||'').match(/^Job timing update · Ref ([^\n ]+) · (job|urgent) · (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)\n/);
 if(!match||!Number.isFinite(Date.parse(match[3])))return null;
 return {jobId:match[1],source:match[2],finish:match[3]};
}
export function forecastAffectsVisit(forecasts,start,now,ownJobKey){
 const t=Date.parse(start);
 return Number.isFinite(t)&&t>=now&&forecasts.some(f=>f.key!==ownJobKey&&Date.parse(f.finish)>now&&t<Date.parse(f.finish)+15*60000);
}
