import {confirmedWrite,makeClientWriteId} from './confirmedWrite.mjs';
import {cleanPayload,evaluate,recordTitle,uuidLike,innovationById,materialDraft} from './innovation.mjs';
const RECORDS='tradar_innovation_records',INVITES='tradar_innovation_invites',SURPLUS='tradar_innovation_surplus';
const recordSummary='id,owner_id,workspace,kind,title,revision,created_at,updated_at';
const inviteCols='id,record_id,owner_id,expires_at,revoked,claimed_by,response,decision,owner_decision,created_at';
function unpack(result){if(result.error)throw result.error;return result.data;}
export async function listInnovation(db,uid,role){
 const records=unpack(await db.from(RECORDS).select(recordSummary).or('owner_id.neq.'+uid+',workspace.eq.'+role).order('updated_at',{ascending:false}).limit(100));
 const invites=unpack(await db.from(INVITES).select(inviteCols).order('created_at',{ascending:false}).limit(100));
 return {records:records||[],invites:invites||[]};
}
export async function getInnovation(db,uid,role,id){if(!uuidLike(id))throw Error('Invalid record ID.');const r=unpack(await db.from(RECORDS).select('*').eq('id',id).maybeSingle());if(!r||r.owner_id===uid&&r.workspace!==role)throw Error('Record is unavailable.');return r;}
export async function saveInnovation(db,uid,role,id,draft,existing,writeId){
 const cfg=innovationById[id];if(!cfg||cfg.tradeOnly&&role!=='tradesperson')throw Error('Tool unavailable for this account role.');
 const payload=cleanPayload(id,draft);evaluate(id,payload);
 const row={id:existing?.id||writeId||makeClientWriteId(),owner_id:uid,workspace:role,kind:id,title:recordTitle(id,payload),payload};
 const query=()=>db.from(RECORDS).select('*').eq('id',row.id).eq('owner_id',uid).eq('workspace',role).maybeSingle();
 if(existing&&(existing.owner_id!==uid||existing.workspace!==role||existing.kind!==id))throw Error('Shared records are read-only.');
 // Exact revision compare. Lost acknowledgement is resolved against the saved payload.
 const same=(x)=>x?.id===row.id&&x?.owner_id===uid&&x?.workspace===role&&x?.kind===id&&Object.keys(payload).every(k=>x.payload?.[k]===payload[k])&&(!existing||x.revision===existing.revision+1);
 return confirmedWrite({write:()=>existing?db.from(RECORDS).update({title:row.title,payload}).eq('id',row.id).eq('owner_id',uid).eq('workspace',role).eq('revision',existing.revision).select('*').maybeSingle():db.from(RECORDS).insert(row).select('*').single(),verify:query,matches:same});
}
export async function deleteInnovation(db,uid,role,record){if(record.owner_id!==uid||record.workspace!==role)throw Error('Cannot delete a shared record.');return unpack(await db.from(RECORDS).delete().eq('id',record.id).eq('owner_id',uid).eq('workspace',role).eq('revision',record.revision).select('id').single());}
export async function innovationRpc(db,name,args){const names=['invite','claim','respond','revoke','owner_decide','publish','unpublish','request_surplus','invite_target'];if(!names.includes(name))throw Error('Unknown operation.');return unpack(await db.rpc('tradar_innovation_'+name,args));}
export async function listSurplus(db){return unpack(await db.from(SURPLUS).select('record_id,seller_id,product,quantity,condition,area,price,expires_at,active').eq('active',true).gt('expires_at',new Date().toISOString()).order('expires_at',{ascending:true}).limit(100))||[];}

export async function listInnovationJobs(db,uid,role){
 const column=role==='tradesperson'?'accepted_tradesperson_id':'customer_id';const [job,urgent]=await Promise.all([db.from('jobs').select('id,trade,issue,status,updated_at').eq(column,uid).order('updated_at',{ascending:false}).limit(30),db.from('urgent_requests').select('id,trade,issue,status,updated_at').eq(column,uid).order('updated_at',{ascending:false}).limit(30)]);return [...(unpack(job)||[]).map(x=>({...x,source:'job'})),...(unpack(urgent)||[]).map(x=>({...x,source:'urgent'}))].sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at))).slice(0,30);
}
export async function listInnovationMerchants(db,uid){
 return unpack(await db.from('saved_merchants').select('id,name,address').eq('user_id',uid).order('created_at',{ascending:false}).limit(30))||[];
}
export async function makeInnovationMaterialKit(db,uid,record){
 if(record.owner_id!==uid||record.workspace!=='tradesperson')throw Error('Only your own trade record can make a materials draft.');
 const item=materialDraft(record.kind,record.payload);
 if(!Number.isFinite(item.qty)||item.qty<=0||item.qty>10000)throw Error('Split this quantity into smaller materials lists (maximum 10,000 per line).');
 item.name=String(item.name).trim().slice(0,300);item.merchant=String(item.merchant||'').slice(0,150);
 const row={id:record.id,tradesperson_id:uid,name:(record.title+' · Smart workspace').slice(0,150),job_address:null,items:[{...item,id:record.id}]};
 const query=()=>db.from('trade_material_kits').select('id,tradesperson_id,name,items').eq('id',row.id).eq('tradesperson_id',uid).maybeSingle();
 const existing=unpack(await query());
 if(existing)return {record:existing,created:false};
 const saved=await confirmedWrite({write:()=>db.from('trade_material_kits').insert(row).select('id,tradesperson_id,name,items').single(),verify:query,matches:x=>x?.id===row.id&&x?.tradesperson_id===uid});
 return {record:saved,created:true};
}

export async function searchRecallAlerts(brand,model,fetcher=fetch){
 const q=[brand,model].map(x=>String(x||'').trim()).join(' ').trim();if(q.length<3||q.length>150||!String(model||'').trim())throw Error('Enter brand and exact model before searching.');
 const url='https://www.gov.uk/api/search.json?q='+encodeURIComponent(q)+'&filter_format=product_safety_alert_report_recall&count=20&fields=title,link,description,public_timestamp';
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{const res=await fetcher(url,{signal:controller.signal,headers:{Accept:'application/json'}});if(!res.ok)throw Error('Official alerts are temporarily unavailable.');const data=await res.json();if(!Array.isArray(data.results))throw Error('Unexpected response from official alerts.');return data.results.filter(x=>typeof x.link==='string'&&/^\/product-safety-alerts-reports-recalls\/[a-z0-9-]+$/.test(x.link)).map(x=>({title:String(x.title||'Official alert').slice(0,250),url:'https://www.gov.uk'+x.link,description:String(x.description||'').slice(0,300),date:String(x.public_timestamp||'').slice(0,10)}));}finally{clearTimeout(timer);}
}
export async function searchInnovationSpecialists(db,outward,trade,fetcher=fetch){
 const p=String(outward||'').trim().toUpperCase();if(!/^[A-Z]{1,2}\d[A-Z0-9]?$/.test(p))throw Error('Enter only the outward part of a UK postcode, e.g. LE5.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{const res=await fetcher('https://api.postcodes.io/outcodes/'+encodeURIComponent(p),{signal:controller.signal});if(!res.ok)throw Error('Postcode area not found.');const x=(await res.json()).result;if(!Number.isFinite(x?.latitude)||!Number.isFinite(x?.longitude))throw Error('No approximate location found.');const lat=Math.round(x.latitude*100)/100,lng=Math.round(x.longitude*100)/100;
 const rows=unpack(await db.rpc('tradarr_public_find_trades',{p_lat:lat,p_lng:lng,p_trade:trade||null,p_radius:25,p_limit:20}));return {lat,lng,rows:rows||[]};}finally{clearTimeout(timer);}
}

export async function listInnovationMaterialNeeds(db,uid){
 const kits=unpack(await db.from('trade_material_kits').select('name,items').eq('tradesperson_id',uid).order('updated_at',{ascending:false}).limit(30))||[];
 return kits.flatMap(k=>Array.isArray(k.items)?k.items.filter(i=>!i.done&&typeof i.name==='string').map(i=>({kit:k.name,product:i.name,qty:i.qty,unit:i.unit})):[]).slice(0,200);
}
export function matchSurplusOffers(offers,needs,{area='',product=''}={}){
 const lower=s=>String(s||'').trim().toLowerCase();
 const norm=s=>lower(s).replace(/[^a-z0-9]/g,'');
 const areaQuery=lower(area),productQuery=lower(product),skuQuery=norm(product);
 return offers.filter(o=>(!areaQuery||lower(o.area).includes(areaQuery))&&(!productQuery||lower(o.product).includes(productQuery)||(skuQuery.length>0&&norm(o.product).includes(skuQuery)))).map(o=>({...o,matchingNeeds:needs.filter(n=>norm(n.product)===norm(o.product)&&norm(o.product).length>=3)})).sort((a,b)=>b.matchingNeeds.length-a.matchingNeeds.length);
}

export async function recallWatchOnOpen(db,uid,role,storage,fetcher=fetch){
 // Opt-in only. Keep model and results local; never send serials, photos or account identifiers.
 const selected=unpack(await db.from(RECORDS).select('id,brand:payload->>brand,model:payload->>model,watch:payload->>watch').eq('owner_id',uid).eq('workspace',role).eq('kind','recall').order('updated_at',{ascending:false}).limit(50))||[];
 const watched=selected.filter(x=>x.watch==='On'&&x.brand&&x.model).slice(0,5);
 const key='tradar-innovation-recall-watch-v1:'+uid+':'+role;let cache={};
 try{cache=JSON.parse(storage?.getItem(key)||'{}');if(!cache||typeof cache!=='object'||Array.isArray(cache))cache={};}catch{cache={};}
 const out=[],next={};
 for(const item of watched){
  const prior=cache[item.id],signature=item.brand+' '+item.model;
  if(prior?.signature===signature&&Date.now()-Number(prior.checked)<86400000&&Array.isArray(prior.alerts)){next[item.id]=prior;out.push({...item,alerts:prior.alerts,checked:prior.checked});continue;}
  try{const alerts=await searchRecallAlerts(item.brand,item.model,fetcher);const now=Date.now();next[item.id]={signature,checked:now,alerts};out.push({...item,alerts,checked:now});}catch{out.push({...item,alerts:[],unavailable:true});}
 }
 try{storage?.setItem(key,JSON.stringify(next));}catch{/* local cache is optional */}
 return out;
}
