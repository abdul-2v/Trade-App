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
export const knownPrice=i=>i?.price_known!==false&&valid(i?.unit_cost,1000000)&&(i.price_known===true||Number(i.unit_cost)>0);
export function cleanItems(items){
 if(!Array.isArray(items)||items.length>150)throw Error('Maximum 150 materials per list');
 const ids=new Set();return items.map(i=>{const id=str(i.id,100),name=str(i.name,300);
 if(!id||ids.has(id)||!name||!valid(i.qty,10000)||Number(i.qty)<=0||!valid(i.unit_cost,1000000))throw Error('Check material names, quantities and prices');
 ids.add(id);return {id,name,qty:Number(i.qty),unit:str(i.unit,30)||'each',unit_cost:Math.round(Number(i.unit_cost)*100)/100,merchant:str(i.merchant,150),done:!!i.done,price_known:knownPrice(i),quantity_confirmed:i.quantity_confirmed!==false};});
}
const starter=(name,unit,qty,id)=>({id,name,qty,unit,unit_cost:0,merchant:'',done:false,price_known:false,quantity_confirmed:false});
export function starterFor(id,makeId){return (jobTypes.find(t=>t.id===id)?.items||[]).map(([name,unit])=>starter(name,unit,1,makeId()));}
export function quoteItems(q,makeId){return cleanItems((Array.isArray(q?.items)?q.items:Array.isArray(q?.lines)?q.lines:[]).filter(i=>i.kind==='material'&&str(i.description,300)&&valid(i.quantity,10000)&&Number(i.quantity)>0).slice(0,150).map(i=>starter(i.description,i.unit||'each',Number(i.quantity),makeId())));}
export function summarize(items=[]){let total=0,remaining=0,unknown=0,unconfirmed=0,ready=0;for(const i of items){if(i.done)ready++;if(i.quantity_confirmed===false)unconfirmed++;if(!knownPrice(i)){unknown++;continue;}const cost=Math.round(Number(i.qty)*Number(i.unit_cost)*100);if(Number.isFinite(cost)){total+=cost;if(!i.done)remaining+=cost;}}return {total:total/100,remaining:remaining/100,unknown,unconfirmed,ready,count:items.length,percent:items.length?Math.round(ready/items.length*100):0};}
export function materialGroups(items=[]){const groups=new Map();for(const i of items){const name=str(i.merchant,150)||'Supplier not assigned';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(i);}return [...groups].map(([name,items])=>({name,items,...summarize(items)}));}
export function priorMaterials(kits=[],query=''){const map=new Map(),q=query.trim().toLowerCase();for(const k of kits.slice(0,100))for(const i of k.items||[]){const name=str(i.name,300),unit=str(i.unit,30)||'each',key=name.toLowerCase()+'|'+unit;if(!name||!name.toLowerCase().includes(q)||map.has(key)||!knownPrice(i)||i.quantity_confirmed===false)continue;map.set(key,{name,unit,unit_cost:Number(i.unit_cost),merchant:str(i.merchant,150),source:k.name});}return [...map.values()].slice(0,6);}
