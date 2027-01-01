// Records contain only photo identifiers and normalized marks; photo bytes
// live in separately scoped private storage. Never retain original URI/EXIF.
const prefix='tradar.cameraMeasures.v1:';
const key=owner=>{
  if(typeof owner!=='string'||!owner)throw new Error('Sign in to save measurements.');
  return prefix+owner;
};
const validPhoto=p=>p&&(p.kind==null||p.kind==='ar-rendered')&&typeof p.id==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(p.id)&&Number.isInteger(p.width)&&Number.isInteger(p.height)&&p.width>0&&p.height>0&&p.width*p.height<=60000000&&Array.isArray(p.points)&&(p.kind==='ar-rendered'?p.points.length===0:p.points.length>=2&&p.points.length<=10)&&p.points.every(v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&v.x>=0&&v.x<=1&&v.y>=0&&v.y<=1)&&Number.isInteger(p.referenceCount)&&p.referenceCount>=0&&(p.kind==='ar-rendered'?p.referenceCount===0:p.referenceCount<=p.points.length-2)&&Array.isArray(p.lines)&&(p.kind==='ar-rendered'?p.lines.length===0:p.lines.length<=10)&&p.lines.every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(i=>Number.isInteger(i)&&i>=0&&i<p.points.length));
const valid=r=>r&&typeof r.id==='string'&&typeof r.name==='string'&&typeof r.createdAt==='string'&&Number.isFinite(r.mm)&&r.mm>0&&['mm','cm','m','in'].includes(r.unit)&&['quick','floor','reference','rectangle','live','repeat'].includes(r.method)&&(r.captureGroup==null||typeof r.captureGroup==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(r.captureGroup))&&(r.photo==null||validPhoto(r.photo)&&r.method!=='repeat'&&(r.method==='live'?r.photo.kind==='ar-rendered':r.photo.kind!=='ar-rendered'));
export function readMeasurements(storage,owner){
  const raw=storage.getItem(key(owner));
  if(raw==null)return [];
  const records=JSON.parse(raw);
  if(!Array.isArray(records)||!records.every(valid))throw new Error('Saved measurements could not be read.');
  return records;
}
export function appendMeasurements(storage,owner,entries){
  if(!Array.isArray(entries)||!entries.length||!entries.every(valid))throw new Error('Invalid measurement.');
  if(entries.some(r=>r.mm>100000||r.name.length>100||!Number.isFinite(Date.parse(r.createdAt))||r.calibration!=null&&(typeof r.calibration!=='string'||r.calibration.length>4000)))throw new Error('Measurement or its notes are out of range.');
  const old=readMeasurements(storage,owner),known=new Set(old.map(r=>r.id));
  if(entries.some(r=>known.has(r.id))||new Set(entries.map(r=>r.id)).size!==entries.length)throw new Error('This measurement was already saved.');
  if(old.length+entries.length>1000)throw new Error('You have 1,000 saved measurements. Share or remove some before saving more.');
  const next=[...entries,...old];
  storage.setItem(key(owner),JSON.stringify(next));
  return next;
}
export function deleteMeasurement(storage,owner,id){
  const next=readMeasurements(storage,owner).filter(r=>r.id!==id);
  storage.setItem(key(owner),JSON.stringify(next));
  return next;
}

// The person must explicitly choose independent readings of the same physical
// span. Median is a descriptive summary; correlated bias remains unknown.
export function repeatMeasurementSummary(entries){
 if(!Array.isArray(entries)||entries.length<2||entries.length>12||entries.some(r=>!valid(r)||r.method==='repeat'||r.mm>100000)||new Set(entries.map(r=>r.id)).size!==entries.length)return null;
 const values=entries.map(r=>r.mm).sort((a,b)=>a-b),n=values.length,m=n%2?values[(n-1)/2]:(values[n/2-1]+values[n/2])/2;
 const groups=new Map(),unknownCaptureCount=entries.filter(r=>!r.captureGroup).length;for(const r of entries)if(r.captureGroup)groups.set(r.captureGroup,(groups.get(r.captureGroup)||0)+1);
 const samePhotoReadings=[...groups.values()].reduce((n,count)=>n+Math.max(0,count-1),0);
 return {samePhotoReadings,unknownCaptureCount,medianMm:m,minMm:values[0],maxMm:values[n-1],spreadMm:values[n-1]-values[0],spreadPercent:(values[n-1]-values[0])/m*100,count:n,methods:[...new Set(entries.map(r=>r.method))]};
}


