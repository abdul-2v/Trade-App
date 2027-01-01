// These are duplicate warnings, not a statement that two jobs share an address.
// Ignore only case and whitespace: never drop numbers, punctuation or negations.
export const rescueDescriptionKey=value=>typeof value==='string'?value.normalize('NFC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('en-GB'):'';
export function rescueDuplicateSummary(results,original,statuses,limit=100){
 let similar=false,uncertain=false;
 const description=rescueDescriptionKey(original.issue);
 for(const [i,result] of results.entries()){
  if(result.status!=='fulfilled'||!result.value||result.value.error||!Array.isArray(result.value.data)){uncertain=true;continue;}
  const {data,count}=result.value;
  if(data.length>=limit||Number.isFinite(count)&&count>data.length)uncertain=true;
  if(data.some(row=>row&&row.trade===original.trade&&statuses[i].includes(row.status)&&!!description&&rescueDescriptionKey(row.issue)===description))similar=true;
 }
 return {similar,uncertain};
}
export const sameRescueWarning=(a,b)=>!!a&&a.trade===b.trade&&a.issue===b.issue&&a.similar===b.similar&&a.uncertain===b.uncertain;
