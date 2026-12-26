// Native and website edit the same public profile. Derive a small patch from
// the original draft, rejecting conflicting edits to the same field while
// preserving unrelated changes from the other client.
const trim=x=>String(x??'').trim();
const phone=x=>trim(x).replace(/\s/g,'');
export function publicTradeDraft(row){
 return {name:trim(row?.business_name)||trim(row?.display_name),
  primaryTrade:trim(row?.primary_trade),
  secondaryTrades:Array.isArray(row?.secondary_trades)?row.secondary_trades.map(String):[],
  phone:phone(row?.public_phone),bio:trim(row?.bio)};
}
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function tradeProfilePatch(baseline,current,desired){
 if(Boolean(baseline)!==Boolean(current))throw Error('Your profile changed on another device. Reopen it before saving.');
 const old=publicTradeDraft(baseline),now=publicTradeDraft(current),out={};
 const change=(field,columns)=>{
  if(current&&eq(old[field],desired[field]))return;
  if(current&&!eq(old[field],now[field])&&!eq(now[field],desired[field]))throw Error('A profile field changed on another device. Reopen your profile before retrying.');
  Object.assign(out,columns);
 };
 change('name',{display_name:desired.name,business_name:desired.name});
 // The trade and secondary trade tags are one dependent group, not separate
 // writes that could publish an inconsistent Multi-trade classification.
 if(!current||!eq([old.primaryTrade,old.secondaryTrades],[desired.primaryTrade,desired.secondaryTrades])){
  if(current&&!eq([old.primaryTrade,old.secondaryTrades],[now.primaryTrade,now.secondaryTrades])&&
   !eq([now.primaryTrade,now.secondaryTrades],[desired.primaryTrade,desired.secondaryTrades]))throw Error('Your trade selection changed on another device. Reopen before saving.');
  Object.assign(out,{primary_trade:desired.primaryTrade,secondary_trades:desired.secondaryTrades});
 }
 change('phone',{public_phone:desired.phone||null});
 change('bio',{bio:desired.bio||null});
 return out;
}
