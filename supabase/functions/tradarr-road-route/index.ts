// Private traffic-aware journey preview. No persisted provider response, GPS or address logs.
import {createClient} from 'npm:@supabase/supabase-js@2.118.0';
import {isFullAddress,providerLeg,scheduleLegs} from './roadSchedule.mjs';
type Coords={latitude:number;longitude:number};
type Waypoint={address:string}|{location:{latLng:Coords}};
type Stop={id:string;start:number;end:number;waypoint:Waypoint;anchor?:boolean};
const headers={'content-type':'application/json','cache-control':'no-store','access-control-allow-origin':'*','access-control-allow-headers':'authorization, x-client-info, apikey, content-type','access-control-allow-methods':'POST, OPTIONS'};
const respond=(status:number,payload:Record<string,unknown>)=>new Response(JSON.stringify(payload),{status,headers});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function validUK(value:unknown):value is Coords{
 const p=value as Coords|undefined;
 return !!p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&p.latitude>=49&&p.latitude<=61&&p.longitude>=-9&&p.longitude<=3;
}
const addressPoint=(address:string):Waypoint=>({address:address.trim()+', United Kingdom'});
const coordPoint=(p:Coords):Waypoint=>({location:{latLng:{latitude:p.latitude,longitude:p.longitude}}});
const mile=(meters:number)=>Number((meters/1609.344).toFixed(1));
const planFields='id,mode,status,tradesperson_id,anchor_appointment_id,starts_at,ends_at,start_latitude,start_longitude,max_extra_visits,updated_at';
const planSignature=(p:any)=>JSON.stringify([p.id,p.mode,p.status,p.tradesperson_id,p.anchor_appointment_id,p.starts_at,p.ends_at,p.start_latitude,p.start_longitude,p.max_extra_visits,p.updated_at]);
const appointmentSignature=(a:any)=>JSON.stringify([a.id,a.status,a.starts_at,a.ends_at,a.address,a.job_id||null]);
Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST')return respond(405,{error:'POST required'});
 if(Number(req.headers.get('content-length')||0)>4096)return respond(413,{error:'Request too large'});
 const bearer=req.headers.get('Authorization')||'';
 if(!/^Bearer\s+\S+$/i.test(bearer))return respond(401,{error:'Sign in to calculate a route'});
 const url=Deno.env.get('SUPABASE_URL')||'',anon=Deno.env.get('SUPABASE_ANON_KEY')||Deno.env.get('SUPABASE_PUBLISHABLE_KEY')||'';
 if(!url||!anon)return respond(503,{error:'Route service is not configured'});
 const client=createClient(url,anon,{global:{headers:{Authorization:bearer}},auth:{autoRefreshToken:false,persistSession:false}});
 const {data:{user},error:authError}=await client.auth.getUser(bearer.replace(/^Bearer\s+/i,''));
 if(authError||!user)return respond(401,{error:'Your session expired. Sign in again'});
 let body:any;
 try{const raw=await req.text();if(raw.length>4096)return respond(413,{error:'Request too large'});body=JSON.parse(raw);}catch{return respond(400,{error:'Invalid route request'});}
 if(!body||typeof body!=='object'||Array.isArray(body)||typeof body.planId!=='string'||!uuid.test(body.planId))return respond(400,{error:'Invalid journey'});
 if(body.origin!=null&&!validUK(body.origin))return respond(400,{error:'Invalid UK starting position'});
 const {data:plan,error:planError}=await client.from('trade_route_plans').select(planFields).eq('id',body.planId).eq('tradesperson_id',user.id).maybeSingle();
 if(planError)return respond(503,{error:'Could not check your journey'});
 if(!plan||plan.status==='closed'||!['on_my_way','street_run'].includes(plan.mode))return respond(404,{error:'Journey not available'});
 const start=Date.parse(plan.starts_at),end=Date.parse(plan.ends_at),now=Date.now();
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end<=now)return respond(409,{error:'This journey window has ended'});
 const appointmentFields='id,address,starts_at,ends_at,status,tradesperson_id,job_id';
 const {data:anchor,error:anchorError}=await client.from('trade_appointments').select(appointmentFields).eq('id',plan.anchor_appointment_id).eq('tradesperson_id',user.id).maybeSingle();
 if(anchorError||!anchor||!(plan.mode==='street_run'?['scheduled','completed']:['scheduled']).includes(anchor.status))return respond(409,{error:'The anchor appointment is no longer available'});
 if(!isFullAddress(anchor.address))return respond(409,{error:'Save the full original diary appointment address first'});
 const anchorStart=Date.parse(anchor.starts_at),anchorEnd=Date.parse(anchor.ends_at);
 if(!Number.isFinite(anchorStart)||!Number.isFinite(anchorEnd)||anchorEnd<=anchorStart)return respond(409,{error:'Invalid anchor appointment'});
 const {data:offers,error:offerError}=await client.from('job_offers').select('job_id').eq('route_plan_id',plan.id).eq('tradesperson_id',user.id).eq('status','accepted').limit(6);
 if(offerError)return respond(503,{error:'Could not check accepted visits'});
 const ids=[...new Set((offers||[]).map(o=>o.job_id))];
 if(!ids.length||ids.length>4||ids.length>Number(plan.max_extra_visits))return respond(409,{error:'No valid accepted visits for this journey'});
 const jobFields='id,status,accepted_tradesperson_id,appointment_id,updated_at';
 const {data:jobs,error:jobError}=await client.from('jobs').select(jobFields).in('id',ids).eq('accepted_tradesperson_id',user.id);
 if(jobError||!jobs||jobs.length!==ids.length)return respond(409,{error:'Accepted visits have changed'});
 if(jobs.some(j=>['arrived','in_progress'].includes(j.status)))return respond(409,{error:'Finish the visit in progress before calculating remaining travel'});
 const pending=jobs.filter(j=>['accepted','en_route'].includes(j.status));
 if(!pending.length||pending.some(j=>!j.appointment_id)||plan.mode==='on_my_way'&&pending.length!==1)return respond(409,{error:'Confirm the remaining appointment times first'});
 const visitIds=pending.map(j=>j.appointment_id);
 const {data:visits,error:visitError}=await client.from('trade_appointments').select(appointmentFields).in('id',visitIds).eq('tradesperson_id',user.id);
 if(visitError||!visits||visits.length!==pending.length)return respond(409,{error:'Confirmed diary visits are unavailable'});
 const byId=new Map(visits.map(v=>[v.id,v]));
 const stops:Stop[]=[];
 for(const job of pending){
  const visit=byId.get(job.appointment_id);
  if(!visit||visit.job_id!==job.id||visit.status!=='scheduled'||!isFullAddress(visit.address))return respond(409,{error:'Agree every visit time and full property address before calculating road travel'});
  const s=Date.parse(visit.starts_at),e=Date.parse(visit.ends_at);
  if(!Number.isFinite(s)||!Number.isFinite(e)||e<=s||s<start||e>end)return respond(409,{error:'A confirmed visit is outside the published journey window'});
  stops.push({id:job.id,start:s,end:e,waypoint:addressPoint(visit.address)});
 }
 stops.sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id));
 const departure=Math.max(now+120000,start,plan.mode==='street_run'?anchorEnd:0);
 if(departure>=end)return respond(409,{error:'The journey window is no longer available'});
 // Current GPS is appropriate only for a journey beginning soon, not a future plan.
 const gps=validUK(body.origin)&&start<=now+15*60000?body.origin:null;
 const area={latitude:plan.start_latitude,longitude:plan.start_longitude};
 const originType=gps?'current_device':plan.mode==='street_run'?'anchor_address':'postcode_area';
 if(!gps&&plan.mode==='on_my_way'&&!validUK(area))return respond(409,{error:'Journey starting area is unavailable'});
 const origin=gps?coordPoint(gps):plan.mode==='street_run'?addressPoint(anchor.address):coordPoint(area);
 const itinerary=plan.mode==='on_my_way'?[...stops,{id:anchor.id,start:anchorStart,end:anchorStart,waypoint:addressPoint(anchor.address),anchor:true}]:stops;
 const key=Deno.env.get('GOOGLE_ROUTES_API_KEY'),serviceKey=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!key||!serviceKey)return respond(503,{error:'Live road routing is not configured. Use Maps directions for now'});
 const service=createClient(url,serviceKey,{auth:{autoRefreshToken:false,persistSession:false}});
 const {data:admitted,error:quotaError}=await service.rpc('tradarr_consume_road_route_quota',{p_user_id:user.id});
 if(quotaError)return respond(503,{error:'Could not verify road-routing limits'});
 if(admitted!==true)return respond(429,{error:'Route previews are limited to one per minute and 20 per day. Try again later'});
 // Every external call consumes a separate global quota. Reuse identical legs only in this request.
 const endBudget=Date.now()+35000,cache=new Map<string,{meters:number;seconds:number}>();
 let calls=0;
 const compute=async(from:Waypoint,to:Waypoint,at:number)=>{
  const cacheKey=JSON.stringify([from,to,at]);
  const prior=cache.get(cacheKey);if(prior)return prior;
  if(endBudget-Date.now()<1000||calls>=10)throw Error('Road comparison budget exhausted');
  const {data:allow,error}=await service.rpc('tradarr_consume_route_provider_call');
  if(error||allow!==true)throw Error('Road provider daily budget reached');
  // The asynchronous quota check also spends time from the request budget.
  const remaining=endBudget-Date.now();
  if(remaining<1000)throw Error('Road comparison budget exhausted');
  calls++;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),Math.min(6500,remaining));
  try{
   const response=await fetch('https://routes.googleapis.com/directions/v2:computeRoutes',{
    method:'POST',signal:controller.signal,
    headers:{'content-type':'application/json','X-Goog-Api-Key':key,'X-Goog-FieldMask':'routes.duration,routes.distanceMeters,fallbackInfo.routingMode,geocodingResults.origin,geocodingResults.destination'},
    body:JSON.stringify({origin:from,destination:to,travelMode:'DRIVE',routingPreference:'TRAFFIC_AWARE',departureTime:new Date(Math.max(at,Date.now()+30000)).toISOString()})
   });
   if(!response.ok)throw Error('Road provider unavailable');
   const leg=providerLeg(await response.json(),from,to);
   cache.set(cacheKey,leg);return leg;
  }finally{clearTimeout(timer);}
 };
 try{
  const actual=await scheduleLegs({origin,stops:itinerary,departure,deadline:plan.mode==='street_run'?end:null},compute);
  let extraDrivingMinutes:number|null=null,extraRoadMiles:number|null=null,savedDrivingMinutes:number|null=null,savedRoadMiles:number|null=null,baselineScheduleFeasible:boolean|null=null;
  let comparisonType:string|null=null;
  if(plan.mode==='on_my_way'){
   try{const direct=await compute(origin,addressPoint(anchor.address),departure);
    extraDrivingMinutes=Math.round((actual.seconds-direct.seconds)/60);extraRoadMiles=mile(actual.meters-direct.meters);comparisonType='direct_anchor';
   }catch{/* unavailable comparison: no claim */}
  }else if(stops.length>1&&actual.feasible){
   try{const baseline=await scheduleLegs({origin,stops,departure,deadline:end,returnToOrigin:true},compute);
    savedDrivingMinutes=Math.round((baseline.seconds-actual.seconds)/60);savedRoadMiles=mile(baseline.meters-actual.meters);baselineScheduleFeasible=baseline.feasible;comparisonType='return_to_start_between_visits';
   }catch{/* unavailable comparison: no claim */}
  }
  // Fail closed if the actual booked route changed while provider requests were in flight.
  const [freshPlan,freshVisits,freshJobs,freshOffers]=await Promise.all([
   client.from('trade_route_plans').select(planFields).eq('id',plan.id).eq('tradesperson_id',user.id).maybeSingle(),
   client.from('trade_appointments').select(appointmentFields).in('id',[anchor.id,...visitIds]).eq('tradesperson_id',user.id),
   client.from('jobs').select(jobFields).in('id',ids).eq('accepted_tradesperson_id',user.id),
   client.from('job_offers').select('job_id').eq('route_plan_id',plan.id).eq('tradesperson_id',user.id).eq('status','accepted').limit(6)
  ]);
  const expected=new Map([anchor,...visits].map(a=>[a.id,appointmentSignature(a)]));
  const jobSig=(j:any)=>JSON.stringify([j.id,j.status,j.appointment_id,j.updated_at]);
  const expectedJobs=new Map(jobs.map(j=>[j.id,jobSig(j)]));
  const freshIds=new Set((freshOffers.data||[]).map(o=>o.job_id));
  if(freshPlan.error||freshVisits.error||freshJobs.error||freshOffers.error||!freshPlan.data||planSignature(freshPlan.data)!==planSignature(plan)||
   freshIds.size!==ids.length||ids.some(id=>!freshIds.has(id))||
   freshVisits.data?.length!==expected.size||freshVisits.data?.some(a=>expected.get(a.id)!==appointmentSignature(a))||
   freshJobs.data?.length!==expectedJobs.size||freshJobs.data?.some(j=>expectedJobs.get(j.id)!==jobSig(j)))return respond(409,{error:'Your itinerary changed. Refresh and recalculate'});
  return respond(200,{trafficAware:true,roadDistanceMiles:mile(actual.meters),drivingMinutes:Math.ceil(actual.seconds/60),extraDrivingMinutes,extraRoadMiles,savedDrivingMinutes,savedRoadMiles,
   comparisonType,baselineScheduleFeasible,scheduleFeasible:actual.feasible,scheduleFeasibleOptimization:false,stopOrder:stops.map(s=>s.id),legs:actual.legs,
   originType,estimateOnly:true,pricingSavingsGBP:null,calculatedAt:new Date().toISOString(),addressBased:true});
 }catch{return respond(503,{error:'Road estimate unavailable. Check the full addresses, service limits and Google Routes setup. Maps directions are still available'});}
});
