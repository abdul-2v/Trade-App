export function pendingJobQuotes(rows,role,owner){
 const counts=new Map(),seen=new Set();
 if(!owner)return counts;
 const ownerField=role==='tradesperson'?'tradesperson_id':'customer_id';
 for(const row of rows||[]){
  if(!row?.id||seen.has(row.id)||row[ownerField]!==owner||row.decision!=='pending')continue;
  // The tables can contain the same ID in both namespaces; keep them separate.
  if(Boolean(row.job_id)===Boolean(row.urgent_request_id))continue;
  const key=row.job_id?'job:'+row.job_id:'urgent:'+row.urgent_request_id;
  seen.add(row.id);counts.set(key,(counts.get(key)||0)+1);
 }
 return counts;
}
export function jobQuoteCopy(count,role){
 if(!Number.isInteger(count)||count<1)return '';
 if(role==='tradesperson')return count===1?'Quote awaiting reply':count+' quotes awaiting replies';
 return count===1?'Review your quote':'Review '+count+' pending quotes';
}
export function canShowJobQuote(status){
 return !['cancelled','canceled','expired','declined','paid','paid / aftercare'].includes(String(status||'').trim().toLowerCase());
}
