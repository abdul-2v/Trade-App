import {documentPricePence} from './documentMoney.mjs';
import {withRequestDeadline} from './requestDeadline.mjs';
const field=(value,min,max,label)=>{const text=String(value??'').trim();if(Array.from(text).length<min||Array.from(text).length>max)throw Error(label+' must be '+min+'–'+max+' characters.');return text;};
export function scopeDraft(input){
 const raw=String(input.amount??'').trim(),negative=raw.startsWith('-'),amount=documentPricePence(negative?raw.slice(1):raw,100000000);
 if(amount===null)throw Error('Enter the price change in pounds (up to two decimal places). Use a negative amount for a reduction.');
 const minutes=String(input.minutes??'').trim();
 if(!/^\d{1,5}$/.test(minutes)||Number(minutes)>10080)throw Error('Enter 0–10,080 whole additional minutes.');
 return {title:field(input.title,5,140,'Title'),details:field(input.details,12,1600,'Work details'),amount_delta_pence:negative?-amount:amount,extra_minutes:Number(minutes)};
}
export function scopeImpact(rows){
 const result={approvedPence:0,approvedMinutes:0,pendingPence:0,pendingMinutes:0,approved:0,pending:0,declined:0,withdrawn:0,review:0};
 for(const row of rows){
  if(!['approved','pending','declined','withdrawn'].includes(row.status)){result.review++;continue;}
  const p=Number(row.amount_delta_pence),m=Number(row.extra_minutes);
  if(row.amount_delta_pence==null||row.extra_minutes==null||!Number.isSafeInteger(p)||Math.abs(p)>100000000||!Number.isInteger(m)||m<0||m>10080){result.review++;continue;}
  result[row.status]++;
  if(row.status==='approved'){result.approvedPence+=p;result.approvedMinutes+=m;}
  if(row.status==='pending'){result.pendingPence+=p;result.pendingMinutes+=m;}
 }
 return result;
}
export function handoverDraft(input){
 const summary=field(input.summary,12,2400,'Completed work');
 const outstanding=field(input.outstanding,0,1200,'Outstanding items'),aftercare=field(input.aftercare,0,1600,'Aftercare');
 return {work_summary:summary,tested_where_applicable:input.tested===true,site_left_tidy:input.tidy===true,customer_briefed:input.briefed===true,outstanding_items:outstanding,aftercare_notes:aftercare};
}
export function assuranceMatches(row,expected){
 return !!row&&Object.entries(expected).every(([key,value])=>Array.isArray(value)?Array.isArray(row[key])&&value.length===row[key].length&&value.every((v,i)=>v===row[key][i]):row[key]===value);
}
const fingerprint=value=>{const raw=JSON.stringify(value);let a=2166136261,b=1597334677;for(let i=0;i<raw.length;i++){a=Math.imul(a^raw.charCodeAt(i),16777619);b=Math.imul(b+raw.charCodeAt(i),1597334677)^a;}return raw.length+':'+(a>>>0).toString(16)+(b>>>0).toString(16);};
export const assuranceReceiptKey=(owner,operation,payload)=>'tradar.assurance.'+owner+'.'+operation+'.'+fingerprint(payload);
export function isDefiniteRpcError(error){return typeof error?.code==='string'&&/^(22|23|42)\d{3}$/.test(error.code);}

/** These legacy RPCs allocate their own IDs. Capture the exact matching IDs
 * before submission and persist that intent. On an ambiguous transport error,
 * a retry only verifies; it never calls the non-idempotent RPC again. */
export async function serverAllocatedReceipt({storage,key,readMatching,invoke}){
 const raw=storage.getItem(key);
 const clear=()=>{try{storage.removeItem(key);}catch{/* Exact confirmed outcome remains valid. */}};
 let pending=raw?JSON.parse(raw):null;
 if(pending&&(!Array.isArray(pending.before)||pending.before.some(x=>typeof x!=='string')||(pending.returnedId!==null&&typeof pending.returnedId!=='string')))throw Error('The pending submission could not be restored. Review the job history first.');
 const read=()=>withRequestDeadline(readMatching,10000,'Could not check the saved record.');
 const verify=async()=>{
  const rows=await read();
  const candidates=rows.filter(r=>!pending.before.includes(r.id)&&(!pending.returnedId||r.id===pending.returnedId));
  if(candidates.length===1){clear();return candidates[0];}
  if(candidates.length>1)throw Error('More than one matching record appeared. Refresh and review the history before sending anything else.');
  return null;
 };
 if(pending){
  const found=await verify();if(found)return found;
  throw Error('The previous submission is not confirmed. Keep this draft and retry verification after reconnecting; nothing new was sent.');
 }
 const existing=await read();
 pending={before:existing.map(r=>r.id),returnedId:null};
 storage.setItem(key,JSON.stringify(pending));
 let failure;
 try{
  const result=await withRequestDeadline(invoke,12000,'The submission was not confirmed.');
  if(result.error)throw result.error;
  if(typeof result.data==='string'){pending.returnedId=result.data;storage.setItem(key,JSON.stringify(pending));}
 }catch(e){failure=e;}
 let found;
 try{found=await verify();}catch(e){throw Error('The submission is not confirmed. Retry the same draft to verify it; nothing will be resent automatically.');}
 if(found)return found;
 if(failure&&isDefiniteRpcError(failure)){clear();throw failure;}
 throw Error('The submission is not confirmed. Retry the same draft to verify it; nothing will be resent automatically.');
}
