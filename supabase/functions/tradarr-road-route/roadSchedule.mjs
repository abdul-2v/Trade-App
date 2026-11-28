// Pure schedule arithmetic; provider injected for deterministic regression tests.
const minute=60000;
export function isFullAddress(value){
 if(typeof value!=='string')return false;
 const address=value.trim().replace(/\s+/g,' ');
 if(address.length<14||address.length>300||/\b(?:postcode approximation|approximate area|confirm property address|unknown address)\b/i.test(address))return false;
 const match=/\b(?:GIR\s?0AA|[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/i.exec(address);
 if(!match)return false;
 const before=address.slice(0,match.index).replace(/[,.;]+/g,' ').trim();
 return before.length>=7&&before.split(/\s+/).filter(Boolean).length>=2;
}
export function providerLeg(data,origin,destination){
 const route=data?.routes?.[0];
 if(!route||!Number.isFinite(route.distanceMeters)||route.distanceMeters<0||typeof route.duration!=='string'||!/^\d+(?:\.\d+)?s$/.test(route.duration))throw Error('No usable road route');
 const seconds=Number(route.duration.slice(0,-1));
 if(!Number.isFinite(seconds)||seconds>86400)throw Error('Invalid road duration');
 if(data.fallbackInfo&&data.fallbackInfo.routingMode!=='FALLBACK_TRAFFIC_AWARE')throw Error('Traffic-aware calculation unavailable');
 const validAddressMatch=g=>!!g?.placeId&&!g.partialMatch&&(!g.geocoderStatus?.code||g.geocoderStatus.code===0)&&Array.isArray(g.type)&&g.type.some(t=>['street_address','premise','subpremise','establishment','point_of_interest'].includes(t));
 if(origin.address&&!validAddressMatch(data.geocodingResults?.origin))throw Error('Origin needs an exact property address');
 if(destination.address&&!validAddressMatch(data.geocodingResults?.destination))throw Error('Destination needs an exact property address');
 return {meters:route.distanceMeters,seconds};
}
export async function scheduleLegs({origin,stops,departure,deadline=null,returnToOrigin=false},compute){
 if(!Number.isFinite(departure)||!Array.isArray(stops)||!stops.length||stops.length>5)throw Error('Invalid itinerary');
 let current=origin,at=departure,meters=0,seconds=0,feasible=true;
 const legs=[];
 for(const [i,stop] of stops.entries()){
  if(!Number.isFinite(stop.start)||!Number.isFinite(stop.end)||stop.end<stop.start||!stop.waypoint)throw Error('Invalid visit window');
  const leg=await compute(current,stop.waypoint,at);
  if(!Number.isFinite(leg.meters)||!Number.isFinite(leg.seconds)||leg.meters<0||leg.seconds<0)throw Error('Invalid road result');
  meters+=leg.meters;seconds+=leg.seconds;
  const arrival=at+leg.seconds*1000,serviceStart=Math.max(arrival,stop.start),finish=serviceStart+(stop.end-stop.start);
  const slack=Math.floor((stop.start-arrival)/minute);
  if(arrival>stop.start)feasible=false;
  legs.push({id:stop.id,anchor:!!stop.anchor,arrivalAt:new Date(arrival).toISOString(),drivingMinutes:Math.ceil(leg.seconds/60),slackMinutes:slack});
  at=finish;current=stop.waypoint;
  if(i<stops.length-1){
   at+=15*minute;
   if(returnToOrigin){
    const back=await compute(current,origin,at);
    if(!Number.isFinite(back.meters)||!Number.isFinite(back.seconds)||back.meters<0||back.seconds<0)throw Error('Invalid return leg');
    meters+=back.meters;seconds+=back.seconds;at+=back.seconds*1000;current=origin;
   }
  }
 }
 if(deadline!==null&&(!Number.isFinite(deadline)||at>deadline))feasible=false;
 return {meters,seconds,feasible,legs,finishAt:new Date(at).toISOString()};
}
