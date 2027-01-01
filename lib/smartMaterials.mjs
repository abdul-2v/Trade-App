import {parseProfitPence} from './nativeProfitTools.mjs';
import {confirmedWrite,makeClientWriteId} from './confirmedWrite.mjs';

// Starter lists are prompts, not verified specifications or supplier prices.
export const jobTypes=[
 ['radiator','Radiator installation',[['Radiator — verify size and output','each'],['Compatible radiator valves','each'],['Pipe and compatible fittings','metre'],['Suitable brackets and fixings','pack'],['System treatment if required','each']]],
 ['bathroom','Bathroom refurbishment',[['Agreed sanitaryware','each'],['Compatible taps and wastes','each'],['Supply and waste pipework','metre'],['Wall and floor finishes','m²'],['Specified waterproofing','pack'],['Sealant and fixings','pack']]],
 ['kitchen','Kitchen fitting',[['Units and doors — approved schedule','each'],['Worktops and edging','metre'],['Handles and hinges','each'],['Sink and waste fittings','each'],['Suitable fixings and sealant','pack']]],
 ['decorating','Painting and decorating',[['Agreed paint — confirm coverage','litre'],['Primer as required','litre'],['Filler and abrasives','pack'],['Masking and surface protection','roll']]],
 ['electrical','Electrical installation',[['Specified accessories','each'],['Cable — verify design and length','metre'],['Specified containment','metre'],['Compatible fixings and labels','pack']]],
 ['roofing','Roof repair',[['Matching roof covering','each'],['Compatible flashing','metre'],['Suitable fixings','pack'],['Temporary protection','roll']]],
 ['landscaping','Paving and landscaping',[['Agreed paving finish','m²'],['Specified sub-base','kg'],['Bedding and jointing materials','kg'],['Edge restraints','metre'],['Drainage materials as specified','each']]]
].map(([id,label,items])=>({id,label,items}));
const str=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const valid=(v,max)=>v!=null&&typeof v!=='boolean'&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<=max;
export const knownPrice=i=>i?.price_known!==false&&parseProfitPence(i?.unit_cost)!==null&&(i.price_known===true||Number(i.unit_cost)>0);
export function cleanItems(items){
 if(!Array.isArray(items)||items.length>150)throw Error('Maximum 150 materials per list');
 const ids=new Set();return items.map(i=>{const id=str(i.id,100),name=str(i.name,300);
 if(!id||ids.has(id)||!name||!valid(i.qty,10000)||Number(i.qty)<=0||!valid(i.unit_cost,1000000))throw Error('Check material names, quantities and prices');
 ids.add(id);return {id,name,qty:Number(i.qty),unit:str(i.unit,30)||'each',unit_cost:Math.round(Number(i.unit_cost)*100)/100,merchant:str(i.merchant,150),done:!!i.done,price_known:knownPrice(i),quantity_confirmed:i.quantity_confirmed!==false};});
}
const starter=(name,unit,qty,id)=>({id,name,qty,unit,unit_cost:0,merchant:'',done:false,price_known:false,quantity_confirmed:false});
export function starterFor(id,makeId){return (jobTypes.find(t=>t.id===id)?.items||[]).map(([name,unit])=>starter(name,unit,1,makeId()));}
export function quoteItems(q,makeId){return cleanItems((Array.isArray(q?.items)?q.items:Array.isArray(q?.lines)?q.lines:[]).filter(i=>i.kind==='material'&&str(i.description,300)&&valid(i.quantity,10000)&&Number(i.quantity)>0).slice(0,150).map(i=>starter(i.description,i.unit||'each',Number(i.quantity),makeId())));}
export function parseMaterialQuantity(value){
 if(typeof value!=='number'&&typeof value!=='string')return null;
 const raw=String(value).trim().replace(',','.');
 if(!/^\d+(?:\.\d{1,4})?$/.test(raw))return null;
 const qty=Number(raw);return Number.isFinite(qty)&&qty>0&&qty<=10000?qty:null;
}
const scaledQty=value=>{const n=parseMaterialQuantity(value);return n===null?null:Math.round(n*10000);};
export function materialLinePence(item){
 const qty=scaledQty(item?.qty),price=knownPrice(item)?parseProfitPence(item.unit_cost):null;
 if(qty===null||price===null||item.quantity_confirmed===false)return null;
 const whole=Math.floor(qty/10000)*price,partial=Math.floor(((qty%10000)*price+5000)/10000);
 return Number.isSafeInteger(whole+partial)?whole+partial:null;
}
export function packPurchasePlan(need,coverage,wastePercent,packPrice){
 const needed=scaledQty(need),pack=scaledQty(coverage),waste=parseProfitPence(wastePercent,{max:10000}),price=String(packPrice??'').trim()===''?null:parseProfitPence(packPrice);
 if(needed===null||pack===null||waste===null||(String(packPrice??'').trim()!==''&&price===null))return null;
 const requiredNumerator=needed*(10000+waste),packDenominator=pack*10000;
 const count=Math.ceil(requiredNumerator/packDenominator);
 if(!Number.isSafeInteger(count)||count<1||count>10000||!Number.isSafeInteger(count*(price??0)))return null;
 const required=requiredNumerator/100000000,purchased=count*pack/10000;
 return {count,required,purchased,surplus:(count*packDenominator-requiredNumerator)/100000000,unitPrice:price===null?null:price/100,total:price===null?null:count*price/100};
}
export function summarize(items=[]){
 let total=0,remaining=0,unknown=0,unconfirmed=0,ready=0,unpricedRemaining=0;
 for(const i of items){if(i.done)ready++;if(i.quantity_confirmed===false||parseMaterialQuantity(i.qty)===null){unconfirmed++;if(!i.done)unpricedRemaining++;}
  if(!knownPrice(i)){unknown++;if(!i.done&&i.quantity_confirmed!==false&&parseMaterialQuantity(i.qty)!==null)unpricedRemaining++;continue;}
  const cost=materialLinePence(i);if(cost!==null){total+=cost;if(!i.done)remaining+=cost;}
 }
 return {total:total/100,remaining:remaining/100,unknown,unconfirmed,unpricedRemaining,ready,count:items.length,percent:items.length?Math.round(ready/items.length*100):0};
}
export function materialGroups(items=[]){const groups=new Map();for(const i of items){const name=str(i.merchant,150).replace(/\s+/g,' ')||'Supplier not assigned',key=name.toLowerCase();if(!groups.has(key))groups.set(key,{name,items:[]});groups.get(key).items.push(i);}return [...groups.values()].map(({name,items})=>({name,items,...summarize(items)}));}
export function priorMaterials(kits=[],query=''){const map=new Map(),q=query.trim().toLowerCase();for(const k of kits.slice(0,100))for(const i of k.items||[]){const name=str(i.name,300),unit=str(i.unit,30)||'each',key=name.toLowerCase()+'|'+unit;if(!name||!name.toLowerCase().includes(q)||map.has(key)||materialLinePence(i)===null)continue;map.set(key,{name,unit,unit_cost:Number(i.unit_cost),merchant:str(i.merchant,150),source:k.name});}return [...map.values()].slice(0,6);}

/** Re-entrancy guard for a screen's material mutations, independent of React render timing. */
export function createMaterialMutationGate(){
 let busy=false,revision=0;
 return {
  async run(task){
   if(busy)return false;
   busy=true;revision++;
   try{return await task();}finally{busy=false;revision++;}
  },
  snapshot:()=>revision,
  canRefresh:token=>!busy&&token===revision,
  isBusy:()=>busy,
 };
}
export function nextMaterialRevision(previous,now=Date.now()){
 const before=Date.parse(previous);
 return new Date(Number.isFinite(before)?Math.max(now,before+1):now).toISOString();
}
export function shoppingChecklist(items,merchantName){
 const groups=materialGroups(items).filter(group=>merchantName===undefined||group.name===merchantName)
  .map(group=>({...group,items:group.items.filter(item=>!item.done)})).filter(group=>group.items.length);
 if(!groups.length)return '';
 return ['MATERIALS TO BUY',...groups.flatMap(group=>[
  '',group.name,...group.items.map(item=>'□ '+item.qty+' '+item.unit+' '+item.name+
   (item.quantity_confirmed===false?' (confirm quantity)':'')),
 ])].join('\n');
}

// Postgres jsonb can return object keys in a different order. Preserve array
// order and values; a changed item, name, address or quote is not our write.
const stableJson=(value)=>JSON.stringify(value,(_key,item)=>
 item&&typeof item==='object'&&!Array.isArray(item)
  ?Object.fromEntries(Object.keys(item).sort().map(key=>[key,item[key]])):item);
const materialDraft=(row)=>({tradesperson_id:row.tradesperson_id,name:row.name,
 job_address:row.job_address??null,items:row.items,source_quote_id:row.source_quote_id??null});
export function makeMaterialCreateAttempts(){
 const ids=new Map();
 return {
  prepare(draft){
   const key=stableJson(materialDraft(draft));
   const existing=ids.get(key);
   const id=existing??makeClientWriteId();
   ids.set(key,id);
   return {attempt:{id,...draft},checkFirst:existing!==undefined};
  },
  forget(attempt){
   const key=stableJson(materialDraft(attempt));
   if(ids.get(key)===attempt.id)ids.delete(key);
  },
 };
}
export function sameMaterialCreate(row,attempt){
 return !!row&&row.id===attempt.id&&stableJson(materialDraft(row))===stableJson(materialDraft(attempt));
}
export async function confirmMaterialCreate({attempt,checkFirst,write,verify}){
 const matches=row=>sameMaterialCreate(row,attempt);
 if(checkFirst){
  // Check before replay. If the read is also interrupted, we can safely
  // replay the exact same owner-scoped UUID, but never allocate a new UUID.
  const existing=await Promise.resolve().then(verify).catch(()=>null);
  if(existing&&!existing.error&&matches(existing.data))return existing.data;
 }
 return confirmedWrite({write,verify,matches});
}
