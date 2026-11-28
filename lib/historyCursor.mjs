// Full PostgreSQL timestamp precision and unique ID prevent gaps at page boundaries.
const stampPattern=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/i;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const decimal=/^(?:0|[1-9]\d{0,18})$/;
function idString(id){
 const value=String(id);
 if(typeof id==='number'&&!Number.isSafeInteger(id))throw Error('Invalid history ID');
 if(!uuid.test(value)&&(!decimal.test(value)||value.length===19&&value>'9223372036854775807'))throw Error('Invalid history ID');
 return value.toLowerCase();
}
export function historyBefore(row){
 const stamp=row?.created_at,id=idString(row?.id);
 if(typeof stamp!=='string'||!stampPattern.test(stamp)||!Number.isFinite(Date.parse(stamp)))throw Error('Invalid history timestamp');
 return 'created_at.lt.'+stamp+',and(created_at.eq.'+stamp+',id.lt.'+id+')';
}
export function compareHistory(a,b){
 const ms=Date.parse(a.created_at)-Date.parse(b.created_at);
 if(ms)return ms;
 const micro=s=>Number((s.match(/\.(\d+)/)?.[1]||'').padEnd(6,'0').slice(3));
 const delta=micro(a.created_at)-micro(b.created_at);
 if(delta)return delta;
 const x=idString(a.id),y=idString(b.id);
 if(decimal.test(x)&&decimal.test(y)&&x.length!==y.length)return x.length-y.length;
 return x<y?-1:x>y?1:0;
}
// If a latest page overlaps existing history, preserve earlier loaded rows.
// Otherwise the gap might be larger than a page: reset rather than silently skip it.
export function mergeHistory(previous,latest,limit=50,maxRows=500){
 const fresh=[...latest].sort(compareHistory),old=[...previous].sort(compareHistory);
 if(!fresh.length)return {rows:[],preserved:false};
 const freshIds=new Set(fresh.map(x=>String(x.id)));
 const overlap=old.some(x=>freshIds.has(String(x.id)));
 const preserved=fresh.length>=limit&&overlap;
 const merged=new Map();
 if(preserved)for(const row of old)if(compareHistory(row,fresh[0])<0)merged.set(String(row.id),row);
 for(const row of fresh)merged.set(String(row.id),row);
 // Realtime inserts may arrive during the read.
 if(overlap||!old.length)for(const row of old)if(compareHistory(row,fresh[fresh.length-1])>0)merged.set(String(row.id),row);
 const all=[...merged.values()].sort(compareHistory);
 return {rows:all.slice(-maxRows),preserved,trimmed:all.length>maxRows};
}
