import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const source=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const effectStart=source.indexOf('  useEffect(() => {',source.indexOf('  // Reconcile assigned jobs across both clients.'));
const effectEnd=source.indexOf('  useEffect(() => {\n    const hasActiveTrackingJob',effectStart);
assert.ok(effectStart>0&&effectEnd>effectStart);
const js=ts.transpileModule(source.slice(effectStart,effectEnd),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(auth){
  const events=[],updates=[],subscriptions=[],displayed={},backend={urgent:'offered',standard:'offered'};
  let cleanup,foreground,sequence=0;
  const timers=new Map(),intervals=new Map();
  const app={currentState:'active',addEventListener(event,fn){assert.equal(event,'change');foreground=fn;return{remove(){events.push('remove-app-state')}}}};
  const channel={on(event,filter,fn){assert.equal(event,'postgres_changes');subscriptions.push({filter,fn});return this;},
    subscribe(onStatus){this.status=onStatus;events.push('subscribe');return this;}};
  const db={auth:{getUser:auth??(async()=>({data:{user:{id:'trader-1'}}}))},
    channel(name){assert.equal(name,'assigned-jobs-trader-1');events.push('channel');return channel;},
    removeChannel(ch){assert.equal(ch,channel);events.push('remove-channel');}};
  const state=(kind,value)=>{displayed[kind]=value;};
  const requests=[{current:0},{current:0}];
  const load=(kind)=>(uid,passive)=>{assert.equal(uid,'trader-1');events.push('read:'+kind);updates.push({kind,passive,value:backend[kind]});displayed[kind]=backend[kind];};
  const setTimer=(target)=>(fn,ms)=>{const key=++sequence;target.set(key,{fn,ms});return key;};
  const clearTimer=target=>key=>target.delete(key);
  new Function('useEffect','AppState','supabase','loadJobs','loadMarketJobs','urgentRequest','marketRequest',
    'setUrgentLoadError','setMarketLoadError','setLoading','setLoadingMarket','setTimeout','clearTimeout','setInterval','clearInterval',js)(
    fn=>cleanup=fn(),app,db,load('urgent'),load('standard'),...requests,
    value=>state('urgentError',value),value=>state('marketError',value),()=>{},()=>{},
    setTimer(timers),clearTimer(timers),setTimer(intervals),clearTimer(intervals));
  return {events,updates,subscriptions,channel,displayed,backend,requests,timers,intervals,
    dispose:()=>cleanup(), appState(state){app.currentState=state;foreground(state);},
    flushTimers(){for(const [id,t] of timers){timers.delete(id);t.fn();}}};
}
const f=fixture();
await flush();
assert.deepEqual(f.events.slice(0,4),['channel','subscribe','read:urgent','read:standard']);
assert.deepEqual(f.subscriptions.map(x=>[x.filter.table,x.filter.filter]),[
  ['urgent_request_offers','tradesperson_id=eq.trader-1'],['job_offers','tradesperson_id=eq.trader-1'],
  ['urgent_requests','accepted_tradesperson_id=eq.trader-1'],['jobs','accepted_tradesperson_id=eq.trader-1'],
]);
f.backend.standard='accepted'; // website write in the first REST/WS gap
f.channel.status('SUBSCRIBED');
f.subscriptions.forEach(x=>x.fn());
assert.equal(f.timers.size,1,'Coalesce a burst of realtime invalidations');
f.flushTimers();
assert.equal(f.displayed.standard,'accepted');
assert.ok(f.updates.at(-1).passive);
f.appState('background');
f.backend.urgent='accepted'; // web acceptance while suspended, no realtime delivered
const tick=[...f.intervals.values()][0];
assert.equal(tick.ms,30000);
tick.fn();
assert.equal(f.displayed.urgent,'offered','Do not poll while backgrounded');
f.appState('active');
assert.equal(f.displayed.urgent,'accepted','Restore latest jobs and offers on foreground even without events');
f.backend.standard='arrived'; // disconnected WS while app is already active
tick.fn();
assert.equal(f.displayed.standard,'arrived','Foreground polling repairs another missed event');
const currentUpdates=f.updates.length;
f.channel.status('SUBSCRIBED');
f.dispose();
f.flushTimers();
f.channel.status('SUBSCRIBED');
assert.equal(f.updates.length,currentUpdates);
assert.equal(f.timers.size,0);
assert.equal(f.intervals.size,0);
assert.deepEqual(f.requests.map(r=>r.current),[1,1]);
assert.ok(f.events.includes('remove-channel'));
assert.ok(f.events.includes('remove-app-state'));

let release;
const pending=fixture(()=>new Promise(resolve=>release=resolve));
pending.dispose();
release({data:{user:{id:'trader-1'}}});
await flush();
assert.equal(pending.events.includes('subscribe'),false,'No channel after unmount while auth is pending');
assert.deepEqual(pending.updates,[]);

let calls=0;
const authRetry=fixture(async()=>({data:{user:++calls===1?null:{id:'trader-1'}}}));
await flush();
assert.equal(authRetry.displayed.urgentError,true);
authRetry.appState('active');
await flush();
assert.equal(authRetry.events.includes('subscribe'),true,'Transient sign-in lookup retries on foreground');
authRetry.dispose();

console.log('PASS actual Jobs subscription, gap reconciliation, foreground and polling recovery after simulated website update, and cleanup');
