import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const extract=(name,next)=>app.slice(app.indexOf('  const '+name+' = async'),app.indexOf('  const '+next+' = async'));
const job={offerId:'offer-1',request:{id:'job-1',created_at:new Date().toISOString()}};
for(const [handler,next,source] of [['respondToOffer','advanceJob','urgent'],['respondToMarketOffer','advanceMarketJob','market']]){
 const code=extract(handler,next).replace(/job: (OfferJob|MarketOfferJob), response: 'accepted' \| 'declined'/,'job, response');
 assert(code.includes("openAcceptedJob(job,'"+source+"')"));
 for(const scenario of ['test-accept','test-decline','accepted','declined','failed','missing','expired']){
  const calls=[];
  const query={update:()=>query,eq:()=>query,select:()=>query,maybeSingle:async()=>({data:scenario==='failed'||scenario==='missing'?null:{id:'offer-1'},error:scenario==='failed'?{message:'Rejected'}:null})};
  const supabase={from:()=>query,auth:{getUser:async()=>({data:{user:{id:'trader'}}})}};
  const fn=new Function('testId','inlinePreview','openAcceptedJob','closeJobDetail','urgentRemaining','Alert','setBusyId','supabase','currentUserId','loadJobs','loadMarketJobs','navigate',code+';return '+handler)(
    ()=>scenario.startsWith('test'),{enabled:true,advance:(id,stage)=>calls.push(['advance',id,stage]),decline:id=>calls.push(['decline',id])},
    (j,s)=>calls.push(['open',j.request.id,s]),()=>calls.push(['close']),()=>scenario==='expired'&&source==='urgent'?0:1000,
    {alert:()=>calls.push(['alert'])},()=>{},supabase,'trader',async()=>{},async()=>{},()=>{});
  await fn(job,scenario.endsWith('decline')||scenario==='declined'?'declined':'accepted');
  const shouldOpen=['test-accept','accepted'].includes(scenario)||scenario==='expired'&&source==='market';
  assert.deepEqual(calls.filter(c=>c[0]==='open'),shouldOpen?[['open','job-1',source]]:[],handler+' '+scenario);
  if(scenario==='test-accept')assert.deepEqual(calls[0],['advance','offer-1','booked']);
 }
}
const match=app.match(/  const acceptedRow=(.*);/)[1];
const resolve=new Function('acceptedTarget','allRows','jobBucket','return '+match);
const target={source:'urgent',requestId:'job-1'};
const row=(key,source,id,offerStatus,bucket)=>({key,source,job:{offerStatus,request:{id},bucket}});
const pending=row('urgent:offer-1','urgent','job-1','offered','offers');
const other=row('market:offer-1','market','job-1','accepted','active');
const accepted=row('urgent:assignment:job-1','urgent','job-1','accepted','active');
assert.equal(resolve(target,[pending,other],j=>j.bucket),undefined);
assert.equal(resolve(target,[pending,other,accepted],j=>j.bucket),accepted);
assert(app.includes("setJobsView('active');setOfferFilter('all');setFlexibleMode('all');setJobQuery('');setSavedJobsOnly(false)"));
assert(app.includes('setDetailKey(acceptedRow.key);setAcceptedTarget(null)'));
assert(app.includes('visible={Boolean(selectedJob||acceptedTarget)}'));
console.log('Native acceptance: urgent/market test and live success, failures, exact assignment rehydration and active detail navigation passed.');
