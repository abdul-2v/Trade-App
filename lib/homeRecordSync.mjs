// Property and maintenance records have no server revision column: compare
// every editable persisted field (including explicit SQL NULLs) atomically.
export const propertyFields=['label','address'];
export const maintenanceFields=['property_id','title','category','completed_on','next_due','notes'];
export function sameHomeFields(row,expected,keys){
 return !!row&&!!expected&&keys.every(k=>row[k]===expected[k]);
}
export function applyHomeBaseline(query,baseline,keys){
 if(!baseline||keys.some(k=>!Object.hasOwn(baseline,k)||baseline[k]===undefined))throw Error('Original record is incomplete. Refresh before changing it.');
 for(const field of keys)query=baseline[field]===null?query.is(field,null):query.eq(field,baseline[field]);
 return query;
}
export function homeChangeFields(baseline,desired,keys){
 return Object.fromEntries(keys.filter(k=>baseline[k]!==desired[k]).map(k=>[k,desired[k]]));
}
