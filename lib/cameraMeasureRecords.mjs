// Numeric records only; never persist the photo, EXIF, or account credentials.
const prefix='tradar.cameraMeasures.v1:';
const key=owner=>{
  if(typeof owner!=='string'||!owner)throw new Error('Sign in to save measurements.');
  return prefix+owner;
};
const valid=r=>r&&typeof r.id==='string'&&typeof r.name==='string'&&typeof r.createdAt==='string'&&Number.isFinite(r.mm)&&r.mm>0&&['mm','cm','m','in'].includes(r.unit)&&['quick','floor','reference','rectangle','live'].includes(r.method);
export function readMeasurements(storage,owner){
  const raw=storage.getItem(key(owner));
  if(raw==null)return [];
  const records=JSON.parse(raw);
  if(!Array.isArray(records)||!records.every(valid))throw new Error('Saved measurements could not be read.');
  return records;
}
export function appendMeasurements(storage,owner,entries){
  if(!Array.isArray(entries)||!entries.length||!entries.every(valid))throw new Error('Invalid measurement.');
  const next=[...entries,...readMeasurements(storage,owner)];
  storage.setItem(key(owner),JSON.stringify(next));
  return next;
}
export function deleteMeasurement(storage,owner,id){
  const next=readMeasurements(storage,owner).filter(r=>r.id!==id);
  storage.setItem(key(owner),JSON.stringify(next));
  return next;
}
