import {ukDate} from './nextWorkflows.mjs';

export function collectivePence(value){
 if((typeof value!=='number'&&typeof value!=='string')||String(value).length>24)return null;
 const text=String(value).trim();
 if(!/^\d{1,6}(?:[.,]\d{1,2})?$/.test(text))return null;
 const [whole,fraction='']=text.split(/[.,]/);
 const result=Number(whole)*100+Number(fraction.padEnd(2,'0'));
 return result>0&&result<100_000_000?result:null;
}
export function collectiveOpen(group,now=Date.now()){
 return group?.status==='open'&&typeof group.closes_at==='string'&&Date.parse(group.closes_at)>now;
}
export function reviewCollectiveTerms({price,terms,earliest,vat},today=ukDate()){
 const cents=collectivePence(price);
 if(cents===null)return {error:'Enter a per-home price from £0.01 to £999,999.99, using at most two decimal places.'};
 const cleanTerms=terms.trim(),length=Array.from(cleanTerms).length;
 if(length<15||length>750)return {error:'Explain what the offer includes in 15 to 750 characters.'};
 const date=earliest.trim();
 if(date&&(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<today||ukDate(date+'T12:00:00Z')!==date)){
  return {error:'Use a real earliest date in YYYY-MM-DD, no earlier than today, or leave it blank.'};
 }
 return {draft:{price_per_home:cents/100,includes_vat:vat,terms:cleanTerms,earliest_date:date||null}};
}
export function collectiveOfferExact(row,offer){
 const cents=collectivePence(offer?.price_per_home);
 return !!row&&cents!==null&&collectivePence(row.price_per_home)===cents
 &&['id','collective_id','tradesperson_id','includes_vat','terms','earliest_date','status'].every(key=>row[key]===offer[key]);
}
export async function verifyCollectiveWrite(write,read,expected){
 try{
  const result=await write();
  if(!result.error&&collectiveOfferExact(result.data,expected))return result.data;
 }catch{/* Transport may have lost the acknowledgement after commit. */}
 try{
  const result=await read();
  if(!result.error&&collectiveOfferExact(result.data,expected))return result.data;
 }catch{/* An inaccessible receipt is not a verified success. */}
 return null;
}
