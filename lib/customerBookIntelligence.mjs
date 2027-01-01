import {documentPricePence} from './documentMoney.mjs';
const clean=v=>String(v??'').trim().toLowerCase().replace(/\s+/g,' ');
const compact=v=>clean(v).replace(/[^a-z0-9]/g,'');
export function canonicalContactPhone(value){
 const text=String(value??'').trim();
 if(!/^\+?[\d ().-]+$/.test(text))return null;
 let digits=text.replace(/\D/g,'');
 if(text.startsWith('+44')&&digits.length>=11)digits='0'+digits.slice(2).replace(/^0/,'');
 else if(digits.startsWith('0044')&&digits.length>=13)digits='0'+digits.slice(4).replace(/^0/,'');
 return /^\d{7,15}$/.test(digits)?digits:null;
}
export function customerSearch(contacts,query,filter='all',sort='name'){
 const q=clean(query),digits=canonicalContactPhone(query),qcompact=compact(query);
 return contacts.filter(c=>{
  if(filter==='noContact'&&(c.phone||c.email))return false;
  if(filter==='noAddress'&&c.address)return false;
  if(!q)return true;
  return [c.name,c.phone,c.email,c.address].some(v=>clean(v).includes(q))||
   (digits&&canonicalContactPhone(c.phone)?.includes(digits))||
   (/\d/.test(q)&&qcompact.length>=4&&compact(c.address).includes(qcompact));
 }).sort((a,b)=>sort==='recent'?String(b.updated_at??'').localeCompare(String(a.updated_at??''))||clean(a.name).localeCompare(clean(b.name)):clean(a.name).localeCompare(clean(b.name)));
}
export function duplicateCustomerHints(contacts,draft,excludeId=null){
 const email=clean(draft.email),phone=canonicalContactPhone(draft.phone),name=clean(draft.name),address=compact(draft.address);
 return contacts.filter(c=>c.id!==excludeId).map(c=>{
  const reasons=[];
  if(email&&clean(c.email)===email)reasons.push('same email');
  if(phone&&canonicalContactPhone(c.phone)===phone)reasons.push('same phone');
  if(name&&name===clean(c.name)&&address&&address===compact(c.address))reasons.push('same name and address');
  return {id:c.id,name:c.name,reasons};
 }).filter(x=>x.reasons.length);
}
export function validateCustomerDraft(draft){
 const name=String(draft.name??'').trim(),phone=String(draft.phone??'').trim(),email=String(draft.email??'').trim().toLowerCase(),address=String(draft.address??'').trim(),notes=String(draft.notes??'').trim();
 if(!name||name.length>120)throw Error('Enter a customer name up to 120 characters.');
 if(phone&&!canonicalContactPhone(phone))throw Error('Enter a valid phone number or leave it blank.');
 if(email&&(email.length>254||!/^([^\s@]+)@([^\s@.]+\.)+[^\s@.]+$/.test(email)))throw Error('Enter a valid customer email or leave it blank.');
 if(address.length>1000||notes.length>2000)throw Error('Keep addresses to 1,000 characters and private notes to 2,000.');
 return {name,phone:phone||null,email:email||null,address:address||null,notes:notes||null};
}
export function contactChangedFields(baseline,current,desired){
 const keys=['name','phone','email','address','notes'];
 const changed=keys.filter(k=>(baseline[k]??null)!==(desired[k]??null));
 const conflicts=changed.filter(k=>(current[k]??null)!==(baseline[k]??null)&&(current[k]??null)!==(desired[k]??null));
 return {conflicts,patch:Object.fromEntries(changed.filter(k=>(current[k]??null)!==(desired[k]??null)).map(k=>[k,desired[k]]))};
}
export function historyValue(value){
 const pence=documentPricePence(value,Number.MAX_SAFE_INTEGER);
 return pence===null?null:pence/100;
}

// Retry pairing only; deliberately never keep a second copy of contact or note text.
export function contactReceiptFingerprint(draft){
 const text=JSON.stringify([draft.name,draft.phone,draft.email,draft.address,draft.notes]);
 let a=2166136261,b=1597334677;
 for(let i=0;i<text.length;i++){const code=text.charCodeAt(i);a=Math.imul(a^code,16777619);b=Math.imul(b+code,1597334677)^a;}
 return text.length+':'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}
