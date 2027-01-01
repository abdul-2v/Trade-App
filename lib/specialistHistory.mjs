import {specialistTools,calculateSpecialist} from './specialistTools.mjs';
import {makeClientWriteId} from './confirmedWrite.mjs';
const key=owner=>{if(typeof owner!=='string'||!owner.trim())throw Error('Sign in to save a calculation.');return 'tradar.specialistCalculations.v1:'+owner;};
const valid=r=>r&&typeof r.id==='string'&&typeof r.toolId==='string'&&typeof r.name==='string'&&typeof r.createdAt==='string'&&Number.isFinite(Date.parse(r.createdAt))&&typeof r.example==='boolean'&&r.values&&typeof r.values==='object'&&!Array.isArray(r.values)&&Object.entries(r.values).every(([k,v])=>/^\d{1,2}$/.test(k)&&typeof v==='string'&&v.length<=2000)&&Array.isArray(r.results)&&r.results.every(x=>x&&typeof x.label==='string'&&typeof x.value==='string');
export function readSpecialistHistory(storage,owner){
 const raw=storage.getItem(key(owner));if(raw==null)return [];
 const r=JSON.parse(raw);if(!Array.isArray(r)||!r.every(valid)||new Set(r.map(x=>x.id)).size!==r.length)throw Error('Saved calculations could not be read securely. Nothing was overwritten.');
 return r;
}
export function saveSpecialistCalculation(storage,owner,{toolId,values,name,example},now=new Date()){
 const tool=specialistTools.find(t=>t.id===toolId);if(!tool)throw Error('This calculator is unavailable.');
 const inputs=Object.fromEntries(tool.fields.map((_,i)=>[String(i),String(values[i]??'').trim()]));
 const result=calculateSpecialist(tool,inputs);
 if(result.error||!result.results.length)throw Error(result.error||'Complete the calculation first.');
 const clean=String(name??'').trim();if(clean.length>80)throw Error('Use a shorter name (up to 80 characters).');
 const old=readSpecialistHistory(storage,owner),label=clean||tool.name,stamp=now.toISOString();
 const same=old.find(r=>r.toolId===toolId&&r.name===label&&r.example===!!example&&JSON.stringify(r.values)===JSON.stringify(inputs)&&JSON.stringify(r.results)===JSON.stringify(result.results));
 // Same snapshot is already available. No accidental duplicate from rapid taps.
 if(same)return {records:old,entry:same,duplicate:true};
 if(old.length>=250)throw Error('You have 250 saved calculations. Share or remove some before saving more.');
 const entry={id:makeClientWriteId(),toolId,name:label,example:!!example,values:inputs,results:result.results,createdAt:stamp,toolName:tool.name,categoryName:tool.categoryName};
 const records=[entry,...old];
 storage.setItem(key(owner),JSON.stringify(records));
 return {records,entry,duplicate:false};
}
export function deleteSpecialistCalculation(storage,owner,id){
 const old=readSpecialistHistory(storage,owner),records=old.filter(r=>r.id!==id);if(records.length===old.length)throw Error('This saved calculation is no longer available.');
 storage.setItem(key(owner),JSON.stringify(records));return records;
}
export function savedSpecialistCalculationReport(record){
 if(!valid(record))throw Error('Invalid saved calculation.');
 const tool=specialistTools.find(t=>t.id===record.toolId);
 return [
 'Tradar · '+record.name,'Saved '+new Date(record.createdAt).toLocaleString('en-GB'),
 record.example?'EXAMPLE / DEMONSTRATION – not a real job record.':'Saved calculation snapshot – verify inputs and current specifications.',
 tool?tool.categoryName+' · '+tool.name:record.toolName||'Archived calculation',
 ...Object.entries(record.values).map(([key,value])=>(tool?.fields[Number(key)]?.label??('Input '+(Number(key)+1)))+': '+(value||'Not entered')),
 ...record.results.map(r=>r.label+': '+r.value),
 'Saved result may use an earlier calculator version. Reopen and recalculate before relying on it.'
 ].join('\n');
}
export function specialistSnapshotChanged(record){
 const tool=specialistTools.find(t=>t.id===record.toolId);if(!tool)return true;
 const current=calculateSpecialist(tool,record.values);return !!current.error||JSON.stringify(current.results)!==JSON.stringify(record.results);
}
