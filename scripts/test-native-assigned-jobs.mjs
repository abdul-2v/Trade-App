import {urgentRemaining} from '../lib/homeRequestMatch.mjs';
import {withRequestDeadline} from '../lib/requestDeadline.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const compile=src=>ts.transpileModule(src,{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS},
}).outputText;
const helpers={};
new Function('exports',compile(read('lib/assignedJobRows.ts')))(helpers);
const source=read('App.tsx');
const start=source.indexOf('  const loadJobs = async (knownUserId?: string, passive=false) => {');
const end=source.indexOf('  // Reconcile assigned jobs across both clients.',start);
assert.ok(start>0&&end>start,'Missing native Trade Jobs loaders');
const loaders=compile(source.slice(start,end));
const owner='fixture-trader';
const assignment=(id,status,accepted_tradesperson_id=owner,other={})=>({id,status,accepted_tradesperson_id,...other});
const once=()=>{
  let resolve;
  const promise=new Promise(done=>{resolve=done;});
  return {promise,resolve};
};
const flush=()=>new Promise(resolve=>setImmediate(resolve));

function prepare(kind,config={}){
  const market=kind==='market';
  const jobs=market?'jobs':'urgent_requests',offers=market?'job_offers':'urgent_request_offers';
  const locations=market?'job_locations':'urgent_request_locations',reference=market?'job_id':'request_id';
  const calls=[],states={jobs:[],errors:[],loading:[],ids:[]};
  const flow={offers:[],assigned:[],parents:[],locations:[],...config};
  const supabase={
    auth:{getUser:async()=>({data:{user:{id:owner}}})},
    from(table){
      assert.ok([jobs,offers,locations].includes(table));
      const call={table,filters:[],order:[],limit:null};
      calls.push(call);
      return {
        select(columns){call.columns=columns;return this},
        eq(field,value){call.filters.push(['eq',field,value]);return this},
        in(field,value){call.filters.push(['in',field,value]);return this},
        order(field,options){call.order.push([field,options]);return this},
        limit(value){call.limit=value;return this},
        then(resolve,reject){
          const key=table===offers?'offers':table===locations?'locations':call.filters.some(([,f])=>f==='accepted_tradesperson_id')?'assigned':'parents';
          const result=flow[key];
          return Promise.resolve(typeof result==='function'?result():{data:result,error:null}).then(resolve,reject);
        },
      };
    },
  };
  const ref={current:0},mounted={current:true};
  const note={
    setJobs:value=>{states.jobs=value},
    setMarketJobs:value=>{states.jobs=value},
    setUrgentLoadError:value=>states.errors.push(value),
    setMarketLoadError:value=>states.errors.push(value),
    setLoading:value=>states.loading.push(value),
    setLoadingMarket:value=>states.loading.push(value),
    setCurrentUserId:value=>states.ids.push(value),
  };
  const bindings={...helpers,...note,urgentRemaining,withRequestDeadline:(work,_ms,reason)=>withRequestDeadline(work,75,reason),supabase,urgentRequest:ref,marketRequest:ref,availabilityMounted:mounted};
  const load=new Function(...Object.keys(bindings),loaders+'\nreturn '+(market?'loadMarketJobs':'loadJobs')+';')(...Object.values(bindings));
  return {load,flow,calls,states,mounted,jobs,offers,locations,reference,market};
}

for(const kind of ['urgent','market']){
  const market=kind==='market',active=market?'accepted':'matched',open=market?'posted':'searching';
  const expectedStatuses=market?['accepted','en_route','arrived','in_progress']:['matched','en_route','arrived'];
  const f=prepare(kind,{
    assigned:[
      assignment('legacy',active,owner,{estimated_arrival_minutes:17,standard_price:125}),
      assignment('other',active,'someone-else'),
      assignment('closed','completed'),
      assignment('bad-status',open),
    ],
  });
  f.flow.locations=[
    {[f.reference]:'legacy',latitude:52.5,longitude:-1.1,address_label:'Fixture address'},
    {[f.reference]:'other',latitude:52.2,longitude:-1},
  ];
  await f.load();
  assert.deepEqual(f.states.jobs.map(row=>row.request.id),['legacy'],'An owned active assignment survives the missing-offer case.');
  assert.equal(f.states.jobs[0].offerId,'assignment:legacy');
  assert.equal(f.states.jobs[0].offerStatus,'accepted');
  assert.ok(Number.isNaN(f.states.jobs[0].distance));
  assert.equal(f.states.jobs[0].eta,17);
  assert.equal(f.states.jobs[0].request.exactLocation.latitude,52.5);
  assert.equal(f.states.jobs[0].request.standard_price,125);
  const ownerQuery=f.calls.find(call=>call.table===f.jobs);
  assert.deepEqual(ownerQuery.filters,[['eq','accepted_tradesperson_id',owner],['in','status',expectedStatuses]]);
  assert.equal(ownerQuery.limit,100);
  assert.deepEqual(ownerQuery.order,[['created_at',{ascending:false}],['id',undefined]]);
  assert.deepEqual(f.calls.find(call=>call.table===f.locations).filters,[['in',f.reference,['legacy']]]);
  assert.deepEqual(f.states.errors,[false]);
  assert.deepEqual(f.states.loading,[true,false]);

  const offer=(id,ref,status='offered',other={})=>({id,[f.reference]:ref,status,...other});
  f.flow.offers=[
    offer('old-overlap','overlap'),
    offer('real-overlap','overlap','accepted',{distance_miles:3.2,eta_minutes:12,quoted_price:165}),
    offer('stale-offer','actual-owner'),
    offer('real-pending','open'),
    offer('expired-offer','expired'),
    offer('accepted-then-completed','finished','accepted'),
    offer('competing-offer','competing'),
    offer('unassigned-active-pending','unassigned'),
    offer('owner-changed','reassigned','accepted'),
    offer('between-reads','between','accepted'),
  ];
  f.flow.assigned=[
    assignment('overlap',active),assignment('actual-owner',active),
    assignment('legacy',active),assignment('between',active),
  ];
  f.flow.parents=[
    assignment('overlap','en_route'),assignment('actual-owner',active),
    assignment('open',open,null),assignment('expired','expired',null),
    assignment('finished','completed'),assignment('competing',active,'different-trader'),
    assignment('unassigned',active,null),assignment('reassigned',active,'different-trader'),
    assignment('between','cancelled'),
  ];
  f.flow.locations=[
    {[f.reference]:'open',latitude:52.1,longitude:-1.2}, // deny client visibility even if a query ever returns it
    {[f.reference]:'overlap',latitude:null,longitude:-1.2},
  ];
  await f.load(owner,true);
  const rows=new Map(f.states.jobs.map(row=>[row.request.id,row]));
  assert.deepEqual(f.calls.findLast(call=>call.table===f.locations).filters,[['in',f.reference,['overlap','actual-owner','legacy']]],'Ask only for active locations assigned to the current user.');
  assert.deepEqual([...rows.keys()],['overlap','actual-owner','open','expired','finished','between','legacy']);
  assert.equal(rows.get('overlap').request.status,'en_route','Use the fresher offer-linked parent read.');
  assert.equal(rows.get('overlap').offerId,'real-overlap');
  assert.equal(rows.get('overlap').distance,3.2);
  assert.equal(rows.get('overlap').eta,12);
  assert.equal(rows.get('overlap').request.exactLocation,null);
  if(market)assert.equal(rows.get('overlap').quotedPrice,165);
  assert.equal(rows.get('actual-owner').offerStatus,'accepted','Stale client offer cannot make an existing assignment actionable.');
  assert.equal(rows.get('open').offerStatus,'offered');
  assert.equal(rows.get('open').request.exactLocation,null);
  assert.equal(rows.get('expired').request.status,'expired');
  assert.equal(rows.get('finished').offerStatus,'accepted');
  assert.equal(rows.get('between').request.status,'cancelled');
  assert.ok(Number.isNaN(rows.get('legacy').eta));
  assert.ok(Number.isNaN(rows.get('legacy').distance));

  if(!market){
    f.flow.offers.push(offer('old-urgent','old-urgent'));
    f.flow.parents.push(assignment('old-urgent','searching',null,{created_at:new Date(Date.now()-61*60000).toISOString()}));
    await f.load(owner,true);
    assert.equal(f.states.jobs.some(row=>row.request.id==='old-urgent'),false,'Urgent offers beyond the actual hour are hidden');
  }
  const locationReply=f.flow.locations;
  f.flow.locations=()=>new Promise(()=>{});
  await f.load(owner,true);
  assert.equal(f.states.jobs.length,7,'A stalled map lookup must not suppress the job list.');
  assert.ok(f.states.jobs.every(item=>item.request.exactLocation===null));
  f.flow.locations=locationReply;
  await f.load(owner,true);
  const lastGood=f.states.jobs;
  for(const read of ['offers','assigned','parents']){
    const actual=f.flow[read];
    f.flow[read]=()=>({data:null,error:new Error('transport unavailable')});
    await f.load(owner,true);
    assert.equal(f.states.jobs,lastGood,'Preserve last confirmed rows when '+read+' fails.');
    assert.equal(f.states.errors.at(-1),true);
    f.flow[read]=actual;
  }
  const stale=once();
  f.flow.assigned=()=>stale.promise;
  const before=f.load(owner,true);
  await flush();
  f.flow.assigned=[assignment('newer','en_route')];
  f.flow.offers=[];
  await f.load(owner,true);
  stale.resolve({data:[assignment('stale',active)],error:null});
  await before;
  assert.deepEqual(f.states.jobs.map(row=>row.request.id),['newer'],'A late reconciliation cannot replace the latest snapshot.');
  assert.equal(f.states.errors.at(-1),false);
}

console.log('PASS actual native assigned Jobs loaders: no-offer recovery, status/ownership filtering, deduplication, exact-location privacy, honest metrics, read errors and stale responses.');

const batches=[];
const ids=Array.from({length:157},(_,index)=>'job-'+index);
const pages=await helpers.readJobIdPages(ids,async chunk=>{
 batches.push(chunk);
 return {data:chunk.map(id=>({id})),error:null};
});
assert.deepEqual(batches.map(chunk=>chunk.length),[75,75,7]);
assert.deepEqual(pages.data.map(row=>row.id),ids);
assert.deepEqual(await helpers.readJobIdPages([],()=>assert.fail('empty page must not be sent')),{data:[],error:null});
