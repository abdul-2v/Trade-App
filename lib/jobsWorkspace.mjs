// Shared jobs workspace presentation. All dates are UK local calendar days.
// Round match coordinates to broad grid cells; never map assigned exact locations.
const zone='Europe/London';
export function coarseJobArea(lat,lng){
 if(lat==null||lng==null||lat===''||lng==='')return null;
 const y=Number(lat),x=Number(lng);
 if(!Number.isFinite(y)||!Number.isFinite(x)||Math.abs(y)>90||Math.abs(x)>180)return null;
 return {lat:Math.round(y*20)/20,lng:Math.round(x*20)/20};
}
export function groupJobAreas(rows){
 const groups=new Map();
 for(const {key,area,urgent} of rows){
  if(!area)continue;
  const id=area.lat+':'+area.lng;
  const old=groups.get(id)||{id,lat:area.lat,lng:area.lng,keys:[],urgent:false};
  old.keys.push(key);old.urgent=old.urgent||urgent;groups.set(id,old);
 }
 return [...groups.values()].map(g=>({...g,count:g.keys.length,name:g.keys.length===1?'1 request':g.keys.length+' requests'}));
}
export function jobAreaLabel(raw){
 const s=String(raw||'').trim();
 const district=s.toUpperCase().match(/\b[A-Z]{1,2}\d[A-Z\d]?\b/)?.[0];
 return district||(/^[a-z][a-z ]{1,28}$/i.test(s)&&!/(street|road|lane|drive|close|avenue|house|flat|court|crescent|way|walk|place|terrace)/i.test(s)?s:'');
}
export function ukDayKey(value){
 if(value==null||value==='')return null;
 const date=new Date(value);
 if(!Number.isFinite(date.getTime()))return null;
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day;
}
export function offsetDay(key,amount){
 const date=new Date(key+'T12:00:00Z');
 date.setUTCDate(date.getUTCDate()+amount);
 return date.toISOString().slice(0,10);
}
export function dayStrip(start,count=5){
 return Array.from({length:count},(_,i)=>{
  const key=offsetDay(start,i),date=new Date(key+'T12:00:00Z');
  return {key,weekday:date.toLocaleDateString('en-GB',{timeZone:zone,weekday:'short'}),day:date.getUTCDate()};
 });
}
export function dateHeading(key,today){
 const date=new Date(key+'T12:00:00Z');
 return {title:key===today?'Today':date.toLocaleDateString('en-GB',{timeZone:zone,weekday:'long'}),subtitle:date.toLocaleDateString('en-GB',{timeZone:zone,day:'numeric',month:'long'})};
}
export function jobTime(start){
 return new Date(start).toLocaleTimeString('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
}
export function orderAgenda(rows,key){
 return rows.filter(x=>x.start&&ukDayKey(x.start)===key).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
}
