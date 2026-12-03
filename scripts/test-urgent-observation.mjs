import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createUrgentObservation,freshUrgentLocation,urgentLiveMaxAge,urgentStatusCanTrack} from '../lib/urgentObservation.mjs';

const id='test-urgent-1',trade='test-trader-a';
const now=Date.UTC(2027,0,8,10,0,0);
const clock=delta=>new Date(now+delta).toISOString();
const observation=(status,delta=0)=>({id,status,updated_at:clock(delta)});
const watch=createUrgentObservation(id);
assert.equal(watch.accept({...observation('matched'),id:'different'}),null);
const searching=watch.accept(observation('searching',-2000));
const matched=watch.accept(observation('matched',-1000));
assert.equal(searching(),false);
assert.equal(matched(),true);
assert.equal(watch.accept(observation('searching',-2000)),null,'Do not regress from a fresh Realtime accept to an older poll');
assert.equal(watch.accept(observation('searching',0)),null,'Even equal-time updates cannot reverse lifecycle progression');
const cancelled=watch.accept(observation('cancelled',0));
assert.equal(matched(),false,'A pending acceptance/profile callback becomes stale on cancellation');
assert.equal(cancelled(),true);
assert.equal(watch.accept(observation('matched',500)),null);
assert.equal(watch.accept(observation('completed',500)),null);
watch.dispose();
assert.equal(cancelled(),false);
assert.equal(watch.accept(observation('cancelled',600)),null);
assert.deepEqual(['searching','matched','en_route','arrived','completed','cancelled','expired'].filter(urgentStatusCanTrack),
 ['matched','en_route','arrived']);

const fix={user_id:trade,latitude:52.63,longitude:-1.13,updated_at:clock(-100)};
assert.deepEqual(freshUrgentLocation(fix,trade,now),{latitude:52.63,longitude:-1.13,updatedAt:now-100});
for(const row of [
 null,{...fix,user_id:'other'},{...fix,latitude:null},{...fix,latitude:NaN},{...fix,longitude:-182},
 {...fix,updated_at:'not a timestamp'},{...fix,updated_at:clock(-urgentLiveMaxAge)},{...fix,updated_at:clock(60000)}
]){
 assert.equal(freshUrgentLocation(row,trade,now),null,'Do not display invalid/stale/unassociated private tracking data');
}
const app=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const screen=app.slice(app.indexOf('function UrgentScreen('),app.indexOf('function BookingScreen('));
assert.ok(screen.includes('reads.invalidate();observe(payload.new'));
assert.ok(screen.includes('if(!isOpen()||latestTrader!==trader)return;'));
assert.ok(screen.includes('activeRequest.current=null;activeMatch.current=null;'));
assert.ok(screen.includes(".eq('customer_id',viewerUserId).in('status',['searching','matched','en_route'])"));
assert.ok(screen.includes("row.status==='cancelled'"));
assert.ok(screen.includes('trackedTrade?<MapMock trades={[trackedTrade]}'));
assert.ok(screen.includes('Live location unavailable'));
assert.ok(screen.includes('point.updatedAt+urgentLiveMaxAge-Date.now()'));
console.log('PASS urgent status order, cancellation reconciliation, stale/profile race guards and fresh-only live tracking');
