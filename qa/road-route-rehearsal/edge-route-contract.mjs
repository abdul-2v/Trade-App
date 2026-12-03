import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';

const root=new URL('../../',import.meta.url);
const directory=new URL('supabase/functions/tradarr-road-route/',root);
const fetchImpl=globalThis.fetch;
const nowImpl=Date.now;
const id=n=>'cd330000-0000-4000-8000-'+String(n).padStart(12,'0');
const fakeNow=Date.UTC(2027,0,5,9,0);
let clock=fakeNow, fixture, handler;
const mins=n=>new Date(fakeNow+n*60000).toISOString();
const routeAddress=n=>n+' Example Street, Leicester, LE1 7RH';
const leg=(meters=1609.344,seconds=300)=>({routes:[{distanceMeters:meters,duration:seconds+'s'}],geocodingResults:{
 origin:{placeId:'mock-origin',type:['street_address']},
 destination:{placeId:'mock-dest',type:['street_address']},
}});

function variant(mode='street_run'){
 const data={
  mode, user:true, key:true, paid:false, accountQuota:true, globalQuota:true, providerCalls:[], quotas:[],
  offerLookups:0, planLookups:0, dbReads:[], slowQuota:false, providerStatus:200,
  plan:{id:id(1),mode,status:'open',tradesperson_id:id(2),anchor_appointment_id:id(3),starts_at:mins(20),ends_at:mins(210),
   start_latitude:52.63,start_longitude:-1.13,max_extra_visits:4,updated_at:mins(0)},
  anchor:{id:id(3),tradesperson_id:id(2),status:'scheduled',address:routeAddress(33),
   starts_at:mins(mode==='street_run'?0:160),ends_at:mins(mode==='street_run'?15:190),job_id:null},
  jobs:[{id:id(10),status:'accepted',accepted_tradesperson_id:id(2),appointment_id:id(20),updated_at:mins(0)}],
  visits:[{id:id(20),job_id:id(10),tradesperson_id:id(2),status:'scheduled',address:routeAddress(11),starts_at:mins(40),ends_at:mins(60)}],
 };
 if(mode==='street_run'){
  data.jobs.push({id:id(11),status:'accepted',accepted_tradesperson_id:id(2),appointment_id:id(21),updated_at:mins(0)});
  data.visits.push({id:id(21),job_id:id(11),tradesperson_id:id(2),status:'scheduled',address:routeAddress(22),starts_at:mins(110),ends_at:mins(145)});
 }
 return data;
}
function from(table){
 const filters={};
 const match=row=>Object.entries(filters).every(([key,value])=>Array.isArray(value)?value.includes(row[key]):row[key]===value);
 const read=async(single=false)=>{
  fixture.dbReads.push([table,{...filters}]);
  let rows;
  if(table==='trade_route_plans'){
   const fresh=++fixture.planLookups===2&&fixture.freshPlan||{};
   rows=[{...fixture.plan,...fresh}];
  }else if(table==='trade_appointments')rows=[fixture.anchor,...fixture.visits];
  else if(table==='job_offers'){
   const jobs=++fixture.offerLookups===2&&fixture.freshOffers||fixture.jobs;
   rows=jobs.map(j=>({job_id:j.id,route_plan_id:id(1),tradesperson_id:id(2),status:'accepted'}));
  }else if(table==='jobs')rows=fixture.jobs;
  else throw Error('Unexpected table '+table);
  const results=rows.filter(match);
  return {data:single?results[0]??null:results,error:null};
 };
 return {select(){return this},eq(k,v){filters[k]=v;return this},in(k,v){filters[k]=v;return this},limit(){return this},maybeSingle(){return read(true)},then(ok,fail){return read().then(ok,fail)}};
}
function fakeClient(url,key){
 assert.equal(url,'https://db.test.invalid');
 if(key==='mock-service'){
  return {rpc:async (name,payload)=>{
   fixture.quotas.push(name);
   if(name==='tradarr_consume_road_route_quota'){
    assert.deepEqual(payload,{p_user_id:id(2)});
    return {data:fixture.accountQuota,error:null};
   }
   assert.equal(name,'tradarr_consume_route_provider_call');
   if(fixture.slowQuota)clock+=40000;
   return {data:fixture.globalQuota,error:null};
  }};
 }
 assert.equal(key,'mock-public');
 return {auth:{getUser:async()=>({data:{user:fixture.user?{id:id(2)}:null},error:null})},from};
}
async function stubProvider(url,options){
 assert.equal(url,'https://routes.googleapis.com/directions/v2:computeRoutes');
 assert.equal(options.headers['X-Goog-Api-Key'],'mock-provider-secret');
 const request=JSON.parse(options.body);
 assert.equal(request.routingPreference,'TRAFFIC_AWARE');
 assert.equal(request.travelMode,'DRIVE');
 assert(options.signal instanceof AbortSignal);
 assert(Date.parse(request.departureTime)>=clock+30000);
 fixture.providerCalls.push(request);
 return Response.json(fixture.providerFixture??leg(),{status:fixture.failComparison&&fixture.providerCalls.length===3?503:fixture.providerStatus});
}
const env=name=>({SUPABASE_URL:'https://db.test.invalid',SUPABASE_ANON_KEY:'mock-public',SUPABASE_SERVICE_ROLE_KEY:'mock-service',
 GOOGLE_ROUTES_API_KEY:fixture.key?'mock-provider-secret':undefined})[name];
globalThis.Deno={env:{get:env},serve(fn){handler=fn}};
globalThis.fakeClient=fakeClient;
globalThis.fetch=stubProvider;
Date.now=()=>clock;
const check=process.env.ROAD_FIXTURE_BASELINE==='1';
try{
 const typeScript=await readFile(new URL('index.ts',directory),'utf8');
 const source=stripTypeScriptTypes(typeScript.replace(/^import \{createClient\} from 'npm:[^']+';/m,'const createClient = globalThis.fakeClient;')
  .replace("'./roadSchedule.mjs'",JSON.stringify(new URL('roadSchedule.mjs',directory).href)));
 await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
 const send=async (body={planId:id(1)},opts={})=>{
  const method=opts.method??'POST';
  const response=await handler(new Request('https://function.test.invalid',{method,headers:opts.unsigned?{}:{authorization:'Bearer synthetic-user-token'},body:method==='POST'?JSON.stringify(body):undefined}));
  assert.equal(response.headers.get('cache-control'),'no-store');
  return [response.status,response.status===204?null:await response.json()];
 };
 const reset=(mode)=>{fixture=variant(mode);clock=fakeNow};

 reset(); assert.equal((await send(undefined,{method:'OPTIONS'}))[0],204);
 assert.equal((await send(undefined,{method:'GET'}))[0],405);
 assert.equal((await send(undefined,{unsigned:true}))[0],401);
 fixture.user=false;
 assert.equal((await send())[0],401);
 reset();
 assert.equal((await send({planId:'bad'}))[0],400);
 assert.equal((await send({planId:id(1),origin:{latitude:0,longitude:0}}))[0],400);
 fixture.plan.tradesperson_id=id(900);
 assert.equal((await send())[0],404);
 assert.equal(fixture.providerCalls.length,0);
 console.log('PASS real handler: preflight, methods, token, input, cross-owner journey denied without provider calls');

 reset('on_my_way'); const [firstStatus,first]=await send();
 assert.equal(firstStatus,200); assert.deepEqual(first.stopOrder,[id(10)]);
 assert.equal(first.originType,'postcode_area');
 assert.equal(first.scheduleFeasible,true); assert.equal(first.extraDrivingMinutes,5);
 assert.equal(first.legs.length,2); assert.equal(first.legs[1].anchor,true);
 assert.equal(fixture.providerCalls.length,3);
 assert.equal(first.estimateOnly,true); assert.equal(first.scheduleFeasibleOptimization,false);
 reset(); const [streetStatus,street]=await send();
 assert.equal(streetStatus,200); assert.deepEqual(street.stopOrder,[id(10),id(11)]);
 assert.equal(street.originType,'anchor_address'); assert.equal(street.savedDrivingMinutes,5);
 assert.equal(street.baselineScheduleFeasible,true);
 assert.equal(fixture.providerCalls.length,4,'shared first leg is reused in comparison');
 assert.doesNotMatch(JSON.stringify(street),/Example Street|mock-provider-secret/);
 reset('on_my_way'); fixture.plan.starts_at=mins(10); fixture.failComparison=true;
 const [partialCode,partial]=await send({planId:id(1),origin:{latitude:52.641,longitude:-1.127}});
 assert.equal(partialCode,200); assert.equal(partial.originType,'current_device');
 assert.deepEqual(fixture.providerCalls[0].origin.location.latLng,{latitude:52.641,longitude:-1.127});
 assert.equal(partial.extraDrivingMinutes,null); assert.equal(partial.comparisonType,null);
 console.log('PASS real handler: On My Way and Street Run, itinerary order, direct/baseline metrics, request-local cache, no address/secret in response');

 reset(); fixture.key=false;
 assert.equal((await send())[0],503);assert.equal(fixture.providerCalls.length,0);assert.equal(fixture.quotas.length,0);
 reset(); fixture.accountQuota=false;
 assert.equal((await send())[0],429);assert.equal(fixture.providerCalls.length,0);
 reset(); fixture.globalQuota=false;
 assert.equal((await send())[0],503);assert.equal(fixture.providerCalls.length,0);
 reset(); fixture.providerStatus=503;
 const [badCode,bad]=await send();
 assert.equal(badCode,503);assert.match(bad.error,/Maps directions/);
 reset(); fixture.providerFixture={...leg(),fallbackInfo:{routingMode:'FALLBACK_TRAFFIC_UNAWARE'}};
 assert.equal((await send())[0],503);
 reset(); fixture.providerFixture={...leg(),geocodingResults:{origin:{placeId:'fake',partialMatch:true,type:['street_address']}}};
 assert.equal((await send())[0],503);
 reset();fixture.anchor.address='Leicester LE1 7RH';
 assert.equal((await send())[0],409);assert.equal(fixture.providerCalls.length,0);
 console.log('PASS real handler: missing credential, per-account/global quota, provider failure, traffic-unaware fallback, approximate address rejection');

 reset(); fixture.freshOffers=[fixture.jobs[0]];
 assert.equal((await send())[0],check?200:409);
 reset(); fixture.freshPlan={anchor_appointment_id:id(900)}; // even without timestamp change
 assert.equal((await send())[0],check?200:409);
 reset(); fixture.slowQuota=true;
 assert.equal((await send())[0],503);
 assert.equal(fixture.providerCalls.length,check?1:0);
 console.log(check?'REPRODUCED three issues on original handler':'PASS real handler: offer-set freshness, all routing plan inputs, expired budget blocks provider call after async quota');
}finally{
 delete globalThis.fakeClient;delete globalThis.Deno;
 globalThis.fetch=fetchImpl;
 Date.now=nowImpl;
}
