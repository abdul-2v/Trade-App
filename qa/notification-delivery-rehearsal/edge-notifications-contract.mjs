import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stripTypeScriptTypes} from 'node:module';

const root=new URL('../../',import.meta.url);
const base=new URL('supabase/functions/',root);
const originalFetch=globalThis.fetch;
const originalError=console.error;
const quietErrors=[];
let state,serve;
const fixtureEmail='controlled-test@example.test';
const fixtureExpo='ExponentPushToken[only_fixtures]';
const fixtureOther='ExpoPushToken[other_fixture]';
const dispatchSecret='fixture-only-secret';
const receiptSecret='whsec_'+Buffer.from('isolated-signature-fixture').toString('base64');
const origin='https://app.example.test';
const mark=(overrides={})=>({
 outbox_id:'fixture-push',notification_id:'fixture-notice',recipient_id:'fixture-user',
 title:'Fixture alert',body:'Fixture push copy',kind:'job_offer',attempts:1,read_at:null,
 payload:{screen:'jobs',conversationId:'fixture-conversation',jobId:'fixture-job',address:'private fixture location',privateMessage:'private-fixture'},
 ...overrides,
});
const email=(overrides={})=>({outbox_id:'fixture-email',claim_token:'fixture-lease',recipient_email:fixtureEmail,event_kind:'message',attempt_number:1,...overrides});
const claimReceipt=(overrides={})=>({outbox_id:'fixture-receipt',recipient_id:'fixture-user',check_attempts:1,
 tickets:[{token:fixtureExpo,ticketId:'fixture-ticket-1',status:'ok'}],...overrides});
const stub=(overrides={})=>({
 enabled:true,env:{},userEnabled:true,devices:[fixtureExpo,fixtureExpo,'not-a-token'],
 sendRows:[],receiptRows:[],emailRows:[],emailResult:{id:'fixture-resend-id'},pushResult:{data:[{status:'ok',id:'fixture-ticket-1'}]},
 receiptResult:{data:{'fixture-ticket-1':{status:'ok'}}},provider:[],rpc:[],updates:[],seenReceipts:new Set(),...overrides,
});
function from(table){
 const filter={};let update;
 const query=async()=>{
  if(table==='profiles')return {data:{notifications_enabled:state.userEnabled},error:null};
  if(table==='tradarr_push_devices'&&!update)return {data:state.devices.map(expo_token=>({expo_token})),error:null};
  assert(update,'unexpected database read');
  state.updates.push({table,filter:{...filter},update});
  if(filter.id==='fixture-push'&&state.staleClaim)return {data:null,error:null};
  if(filter.id==='fixture-push'&&state.settlementError)return {data:null,error:{code:'fixture-settle-error'}};
  return {data:{id:filter.id},error:null};
 };
 return {select(){return this},eq(k,v){filter[k]=v;return this},limit(){return this},update(data){update=data;return this},
  maybeSingle(){return query()},then(ok,fail){return query().then(ok,fail)}};
}
const client=(url,key)=>{
 assert.equal(url,'https://db.example.test');
 assert.equal(key,'service-role-fixture');
 return {from,rpc:async(name,args)=>{
  state.rpc.push({name,args});
  if(name==='tradarr_claim_push_batch')return {data:state.sendRows,error:null};
  if(name==='tradarr_claim_push_receipts')return {data:state.receiptRows,error:null};
  if(name==='tradarr_claim_email_batch')return {data:state.emailRows,error:null};
  if(name==='tradarr_settle_email')return state.emailSettlementError?{data:false,error:null}:{data:true,error:null};
  if(name==='tradarr_record_email_receipt'){
   state.seenReceipts.add(args.p_event_id);
   return state.webhookSettlementError?{data:false,error:null}:{data:true,error:null};
  }
  throw Error('unexpected fixture RPC '+name);
 }};
};
globalThis.notificationFixtureClient=client;
globalThis.Deno={serve(fn){serve=fn},env:{get:name=>({
 SUPABASE_URL:'https://db.example.test',SUPABASE_SERVICE_ROLE_KEY:'service-role-fixture',
 TRADARR_EMAIL_DISPATCH_SECRET:dispatchSecret,TRADARR_RESEND_API_KEY:'resend-fixture',
 TRADARR_EMAIL_FROM:'Test <controlled-test@example.test>',TRADARR_SITE_ORIGIN:origin,
 TRADARR_EMAIL_ENABLED:state.enabled?'true':'false',TRADARR_RESEND_WEBHOOK_SECRET:receiptSecret,...
 state.env})[name]}};
globalThis.fetch=async (url,opts)=>{
 const outgoing={url,headers:opts.headers,body:JSON.parse(opts.body)};
 state.provider.push(outgoing);
 if(url==='https://api.resend.com/emails'){
  if(state.emailNetworkError)throw Error('fixture network unavailable');
  return Response.json(state.emailResult,{status:state.emailStatus??200});
 }
 if(url==='https://exp.host/--/api/v2/push/send')return Response.json(state.pushResult,{status:state.pushStatus??200});
 if(url==='https://exp.host/--/api/v2/push/getReceipts')return Response.json(state.receiptResult,{status:state.receiptStatus??200});
 throw Error('Unexpected provider URL '+url);
};
console.error=(...messages)=>quietErrors.push(messages.join(' '));
const directory=name=>new URL(name+'/',base);
const baseMode=process.env.NOTIFICATION_FIXTURE_BASELINE==='1';
try{
 async function load(name){
  const dir=directory(name);
  const source=stripTypeScriptTypes((await readFile(new URL('index.ts',dir),'utf8'))
   .replace(/^import \{\s*createClient\s*\} from 'npm:[^']+';/m,'const createClient = globalThis.notificationFixtureClient;')
   .replace(/'\.\/([^']+\.mjs)'/g,(_whole,local)=>JSON.stringify(new URL(local,dir).href)));
  await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
  assert.equal(typeof serve,'function');
  return serve;
 }
 const send=async (handler,header={},body='{}',method='POST')=>{
  const res=await handler(new Request('https://edge.example.test',{method,headers:header,body:method==='POST'?body:undefined}));
  assert.equal(res.headers.get('cache-control'),'no-store');
  return [res.status,await res.json()];
 };
 const push=await load('tradarr-push-dispatch');
 const pushAuth={authorization:'Bearer fixture-role'};
 const pushCall=()=>send(push,pushAuth);
 const updates=()=>state.updates.filter(x=>x.table==='tradarr_push_outbox');
 state=stub();assert.equal((await send(push))[0],401);
 assert.equal((await send(push,{},undefined,'GET'))[0],405);
 state=stub({sendRows:[mark({read_at:'2027-01-01T08:30:00Z'})]});
 assert.equal((await pushCall())[1].skipped,1);assert.equal(state.provider.length,0);
 state=stub({sendRows:[mark()],userEnabled:false});
 assert.equal((await pushCall())[1].skipped,1);assert.equal(state.provider.length,0);
 state=stub({sendRows:[mark()],devices:['bad']});
 assert.equal((await pushCall())[1].skipped,1);assert.equal(state.provider.length,0);
 state=stub({sendRows:[mark()]});
 assert.equal((await pushCall())[1].sent,1);
 assert.equal(state.provider[0].body.length,1);
 assert.deepEqual(Object.keys(state.provider[0].body[0].data).sort(),['conversationId','jobId','kind','notificationId','screen']);
 assert.equal(updates()[0].update.ticket_details[0].ticketId,'fixture-ticket-1');
 console.log('PASS push registration/preferences/duplicate token filtering and minimum private payload');
 state=stub({sendRows:[mark()],pushResult:{data:[{status:'error',details:{error:'DeviceNotRegistered'}}]}});
 assert.equal((await pushCall())[1].skipped,1);
 const cleanup=state.updates.find(x=>x.table==='tradarr_push_devices');
 assert.equal(cleanup.filter.expo_token,fixtureExpo);
 if(!baseMode)assert.equal(cleanup.filter.user_id,'fixture-user');
 state=stub({sendRows:[mark()],pushResult:{data:[{status:'ok',id:''}]}});
 const missing=(await pushCall())[1];
 assert.equal(missing.sent,baseMode?1:0);assert.equal(missing.retry,baseMode?0:1);
 state=stub({sendRows:[mark({attempts:5})],pushStatus:429});
 assert.equal((await pushCall())[1].failed,1);
 state=stub({sendRows:[mark({attempts:1})],pushStatus:503});
 assert.equal((await pushCall())[1].retry,1);
 assert(updates()[0].update.next_attempt_at);
 state=stub({sendRows:[mark()],staleClaim:true});
 const [staleCode,stale]=await pushCall();
 assert.equal(staleCode,baseMode?200:503);
 assert.equal(stale.sent,baseMode?1:0);
 if(!baseMode){
  assert.equal(stale.settlementErrors,1);
  assert.equal(updates()[0].filter.attempts,1);
 }
 state=stub({sendRows:[mark()],settlementError:true});
 assert.equal((await pushCall())[0],baseMode?200:503);
 console.log('PASS push malformed ticket, stale token, retry exhaustion and observable fenced settlement');
 state=stub({receiptRows:[claimReceipt()]});
 assert.equal((await pushCall())[1].receiptsChecked,1);
 assert(updates()[0].update.receipt_complete_at);
 assert.equal(updates()[0].update.receipt_details.results[0].status,'ok');
 if(!baseMode)assert.equal(updates()[0].filter.receipt_check_attempts,1);
 state=stub({receiptRows:[claimReceipt()],receiptResult:{data:{'fixture-ticket-1':{status:'error',details:{error:'DeviceNotRegistered'}}}}});
 assert.equal((await pushCall())[1].receiptErrors,1);
 assert.equal(state.updates.find(x=>x.table==='tradarr_push_devices').filter.user_id,'fixture-user');
 state=stub({receiptRows:[claimReceipt()],receiptResult:{data:{}}});
 assert.equal((await pushCall())[1].receiptsPending,1);assert.equal(updates()[0].update.receipt_complete_at,null);
 state=stub({receiptRows:[claimReceipt({check_attempts:4})],receiptStatus:503});
 const [lastCode,last]=await pushCall();
 assert.equal(lastCode,200);
 if(baseMode)assert.equal(updates().length,0);
 else{
  assert.equal(last.receiptPollErrors,1);
  assert(updates()[0].update.receipt_complete_at);
  assert.equal(updates()[0].update.receipt_details.results[0].status,'pending');
 }
 console.log('PASS push receipt success/invalid device/pending/final inconclusive outage classification');
 const dispatch=await load('tradarr-email-dispatch');
 const emailAuth={'x-tradarr-dispatch':dispatchSecret};
 const dispatchCall=()=>send(dispatch,emailAuth);
 const key=()=>state.provider[0].headers['Idempotency-Key'];
 const settlement=()=>state.rpc.find(r=>r.name==='tradarr_settle_email').args;
 state=stub();assert.equal((await send(dispatch))[0],401);assert.equal(state.rpc.length,0);
 state=stub({enabled:false,emailRows:[email()]});assert.equal((await dispatchCall())[0],503);assert.equal(state.provider.length,0);
 state=stub({emailRows:[email({body:'private-fixture'})]});
 assert.equal((await dispatchCall())[1].accepted,1);assert.equal(settlement().p_provider_id,'fixture-resend-id');
 assert.equal(key(),'tradarr-email/fixture-email');
 assert.doesNotMatch(JSON.stringify(state.provider[0].body),/private-fixture/);
 for(const [status,result,want] of [[409,{name:'concurrent_idempotent_requests'},'retry'],[409,{name:'invalid_idempotent_request'},'failed'],[429,{},'retry'],[503,null,'retry'],[422,{},'failed'],[200,{},'retry'],[200,{id:''},baseMode?'accepted':'retry']]){
  state=stub({emailRows:[email({attempt_number:2,claim_token:'new-lease'})],emailStatus:status,emailResult:result});
  assert.equal((await dispatchCall())[1][want],1);
  assert.equal(key(),'tradarr-email/fixture-email');
  assert.equal(settlement().p_token,'new-lease');
 }
 state=stub({emailRows:[email()],emailNetworkError:true});assert.equal((await dispatchCall())[1].retry,1);
 state=stub({emailRows:[email()],emailSettlementError:true});assert.equal((await dispatchCall())[0],503);
 console.log('PASS email disabled/unauthorized, deterministic provider idempotency across retries, mutable lease, HTTP classes, malformed acceptance and privacy');
 const receipt=await load('tradarr-email-receipts');
 const webhookId='evt_test_fixture';
 async function signed(raw,stamp=String(Math.floor(Date.now()/1000))){
  const h=await crypto.subtle.importKey('raw',Buffer.from(receiptSecret.slice(6),'base64'),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const sig=await crypto.subtle.sign('HMAC',h,Buffer.from(webhookId+'.'+stamp+'.'+raw));
  return {'svix-id':webhookId,'svix-timestamp':stamp,'svix-signature':'v1,'+Buffer.from(sig).toString('base64')};
 }
 const webhook=JSON.stringify({type:'email.delivered',created_at:'2027-01-01T09:00:00Z',data:{email_id:'fixture-resend-id',to:[fixtureEmail],ignored:'private-fixture'}});
 state=stub();
 assert.equal((await send(receipt,{},webhook))[0],401);
 const signedHeaders=await signed(webhook);
 assert.equal((await send(receipt,signedHeaders,webhook+' '))[0],401);
 assert.equal((await send(receipt,await signed(webhook,'1'),webhook))[0],401);assert.equal(state.rpc.length,0);
 assert.equal((await send(receipt,signedHeaders,webhook))[0],200);
 assert.equal((await send(receipt,signedHeaders,webhook))[0],200);
 assert.equal(state.seenReceipts.size,1,'duplicate fixture signed event keys are identical; database owns idempotency');
 assert.deepEqual(state.rpc[0].args,{p_event_id:webhookId,p_provider_id:'fixture-resend-id',p_event_type:'email.delivered',p_event_at:'2027-01-01T09:00:00Z'});
 state.webhookSettlementError=true;
 assert.equal((await send(receipt,signedHeaders,webhook))[0],503);
 const ignored=JSON.stringify({type:'email.opened'});
 assert.equal((await send(receipt,await signed(ignored),ignored))[1].ignored,true);
 assert.doesNotMatch(quietErrors.join('\n'),/controlled-test|ExponentPushToken|service-role-fixture|private-fixture/);
 console.log('PASS signed email receipt exact bytes, stale/tamper rejection, retry identity, ignored events, privacy and save failure');
}finally{
 globalThis.fetch=originalFetch;console.error=originalError;
 delete globalThis.Deno;delete globalThis.notificationFixtureClient;
}
