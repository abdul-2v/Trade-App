const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const source=fs.readFileSync('lib/postcodeLookup.ts','utf8');
const js=ts.transpileModule(source,{compilerOptions:{
 module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const mod={exports:{}};
new Function('module','exports','require',js)(mod,mod.exports,require);
const {lookupUkPostcode}=mod.exports;

async function test(){
 const {withBudgetRange}=await import('../lib/jobBudget.mjs');
 const previous=global.fetch,urls=[];
 try{
  global.fetch=async(url)=>{urls.push(String(url));return {ok:true,
   json:async()=>({result:{latitude:52.6369,longitude:-1.1398,outcode:'LE1'}})};};
  assert.deepEqual(await lookupUkPostcode(' le1 '),{
   latitude:52.6369,longitude:-1.1398,outcode:'LE1'});
  assert.deepEqual(await lookupUkPostcode('LE1 5AA'),{
   latitude:52.6369,longitude:-1.1398,outcode:'LE1',postcode:'LE15AA'});
  assert(urls[0].includes('/outcodes/LE1'));
  assert(urls[1].includes('/postcodes/LE15AA'));
  await assert.rejects(lookupUkPostcode('invalid'),/postcode or district/);
  assert.equal(urls.length,2,'Bad postcodes must not hit the network');
  global.fetch=async(_url,opts)=>new Promise((resolve,reject)=>{
   opts.signal.addEventListener('abort',()=>{const e=new Error('aborted');e.name='AbortError';reject(e)});
  });
  await assert.rejects(lookupUkPostcode('LE1',5),/timed out/);
  global.fetch=async()=>{throw new TypeError('network failed')};
  await assert.rejects(lookupUkPostcode('LE1'),/connection/);
  global.fetch=async()=>({ok:true,json:async()=>({result:{latitude:NaN,longitude:11}})});
  await assert.rejects(lookupUkPostcode('LE1'),/coordinates/);
 }finally{global.fetch=previous}
 const app=fs.readFileSync('App.tsx','utf8');
 // Exercise the actual screen's postcode resolver and submit callback, not just the helper.
 const route=app.slice(app.indexOf('function RouteSaverScreen('),app.indexOf('\nfunction ',app.indexOf('function RouteSaverScreen(')+20));
 const pointSource=route.slice(route.indexOf('const getJobPoint=async()=>'),route.indexOf('  const findPlans='));
 const reserveSource=route.slice(route.indexOf('const reserve=async()=>'),route.indexOf('  return (',route.indexOf('const reserve=async()=>')));
 const compile=(body)=>ts.transpileModule(body,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
 const realFetch=global.fetch,lookups=[],writes=[],added=[],alerts=[],navigation=[];
 try{
  global.fetch=async(url)=>{lookups.push(String(url));return {ok:true,json:async()=>({result:{latitude:52.6369,longitude:-1.1398,outcode:'LE5'}})}};
  const location={requestForegroundPermissionsAsync:async()=>{throw Error('Postcode input must not request GPS')}};
  const resolvePoint=new Function('areaPostcode','lookupUkPostcode','Location',compile(pointSource)+'\nreturn getJobPoint;');
  const point=resolvePoint(' le5 2be ',lookupUkPostcode,location);
  assert.equal((await point()).source,'postcode');
  assert.equal((await resolvePoint('LE5',lookupUkPostcode,location)()).source,'postcode');
  assert(lookups[0].endsWith('/postcodes/LE52BE'));
  assert(lookups[1].endsWith('/outcodes/LE5'));
  const auth={auth:{getUser:async()=>({data:{user:{id:'test-customer'}}})},rpc:async(name,payload)=>{writes.push({name,payload});return {data:{id:'test-job',candidate_count:0},error:null}}};
  const lock={current:false},noop=()=>{};
  const reserve=new Function('reserveLock','service','previewVersion','setChecking','setPreviewError','setReserving','supabase','getJobPoint','streetRun','deadline','deadlineISO','trade','withBudgetRange','budget','nearbyFallback','addRequest','Alert','navigate',compile(reserveSource)+'\nreturn reserve;')(lock,'Emergency leak',{current:0},noop,noop,noop,auth,point,false,'48 hours',()=> '2026-12-08T19:00:00Z','Plumber',withBudgetRange,'£100–£250',false,r=>added.push(r),{alert:(...args)=>alerts.push(args)},v=>navigation.push(v));
  await Promise.all([reserve(),reserve()]);
  assert.equal(writes.length,1,'Rapid repeated taps must not create duplicate requests');
  assert.equal(writes[0].name,'tradarr_post_flexible_job_priced');
  assert.equal(writes[0].payload.p_budget,null,'A budget range is not an agreed price');
  assert.equal(writes[0].payload.p_issue,"Emergency leak — Customer's budget, not an agreed price: £100–£250");
  assert.equal(writes[0].payload.p_area_source,'postcode');
  assert.equal(added[0].id,'test-job');
  assert.match(added[0].status,/Posted/);
  assert.deepEqual(navigation,['requests'],'Zero matching journeys must still post and open Activity');
  assert.equal(lock.current,false);
  assert.match(alerts[0][0],/posted/i);
 }finally{global.fetch=realFetch}
 const inbox=fs.readFileSync('UnifiedMessagesScreen.tsx','utf8');
 assert(app.includes("import {lookupUkPostcode} from './lib/postcodeLookup'"));
 assert(!app.includes("fetch('https://api.postcodes.io"));
 assert(!app.includes("fetch('https://api.postcodes.io/"));
 assert(inbox.includes('threadLoadVersion.current'));
 assert(inbox.includes('inboxLoadVersion.current'));
 assert(inbox.includes('m.conversation_id===id'));
 assert(inbox.includes('selectedRef.current!==requestId'));
 assert(inbox.includes('matches:row=>messageMatchesRetry(row,payload)'));
 assert(inbox.includes(".eq('conversation_id',targetConversationId).eq('client_token',token)"));
 assert(inbox.includes("setDraft('');setPhoto(null);setDocument(null)"));
 console.log('Tradarr native messaging and postcode resilience checks passed');
}
test().catch(err=>{console.error(err);process.exitCode=1});
