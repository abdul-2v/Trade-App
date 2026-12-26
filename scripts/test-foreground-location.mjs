import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createForegroundLocationController} from '../lib/foregroundLocation.mjs';

const tick=()=>new Promise(resolve=>setImmediate(resolve));
const deferred=()=>{let resolve;const promise=new Promise(fn=>{resolve=fn});return {promise,resolve};};
const live={is_available:true,location_mode:'live',available_until:null};
let settings=live,permission=true,reads=0,starts=0,stops=0,clock=0;
let callback,lateWatch,lateSettings;
const published=[];
const controller=createForegroundLocationController({
 now:()=>clock,
 readSettings:async()=>{reads++;if(settings instanceof Error)throw settings;return lateSettings?lateSettings.promise:settings;},
 checkPermission:async()=>permission,
 watch:async onPosition=>{
  callback=onPosition;starts++;
  if(lateWatch)await lateWatch.promise;
  return {remove:()=>{stops++;}};
 },
 publish:async position=>{published.push(position);},
});
await controller.refresh();
assert.equal(reads,0,'No location work before the app is active');
await controller.setForeground(true);
assert.equal(starts,1);
callback(1);await tick();assert.deepEqual(published,[1]);
await Promise.all([controller.refresh(),controller.refresh()]);
assert.equal(starts,1,'Online polling keeps the original watcher');

await controller.setForeground(false);
assert.equal(stops,1,'Backgrounding removes the watcher immediately');
callback(2);await tick();assert.deepEqual(published,[1],'Old callbacks cannot publish');

lateWatch=deferred();
const foreground=controller.setForeground(true);
await tick();assert.equal(starts,2);
const sleeping=controller.setForeground(false);
callback(3);
lateWatch.resolve();await Promise.all([foreground,sleeping]);
assert.equal(stops,2,'A watcher that finishes opening in background is removed');
assert.deepEqual(published,[1]);

lateWatch=null;
await controller.setForeground(true);
assert.equal(starts,3);
lateSettings=deferred();
const refresh=controller.refresh(true);
callback(4);await tick();assert.deepEqual(published,[1],'Settings changes suspend publishing until confirmed');
lateSettings.resolve({...live,location_mode:'work_area'});
await refresh;assert.equal(stops,3);
lateSettings=null;

settings={...live,available_until:new Date(100).toISOString()};
await controller.refresh(true);assert.equal(starts,4);
clock=100;callback(5);await tick();
assert.deepEqual(published,[1],'Do not publish expired availability between polls');
await controller.refresh();assert.equal(stops,4);

settings=live;await controller.refresh();assert.equal(starts,5);
permission=false;await controller.refresh();assert.equal(stops,5,'Revoked permission stops an existing watch');
permission=true;await controller.refresh();assert.equal(starts,6);
settings=new Error('offline');await controller.refresh();
assert.equal(stops,6,'Unable to confirm settings is fail-closed');
settings=live;await controller.refresh();assert.equal(starts,7,'Foreground connectivity can recover');
controller.dispose();
callback(6);await tick();
assert.equal(stops,7);
assert.deepEqual(published,[1]);
console.log('PASS foreground location, stale watch cleanup, revoked permission, offline recovery and expiry');

const app=readFileSync(new URL('../App.tsx',import.meta.url),'utf8');
const inbox=readFileSync(new URL('../InboxEmptyMotion.tsx',import.meta.url),'utf8');
const expoConfig=JSON.parse(readFileSync(new URL('../app.json',import.meta.url),'utf8'));
assert.ok(app.includes("location.setForeground(state==='active')")&&app.includes('location.dispose()'));
assert.equal(expoConfig.expo.updates.checkAutomatically??'ON_LOAD','ON_LOAD');
assert.equal(expoConfig.expo.updates.fallbackToCacheTimeout??0,0);
assert.ok(!app.includes('Updates.reloadAsync('),'An asynchronous download cannot reset an in-progress workflow');
const home=app.slice(app.indexOf('function TradeHomeScreen'),app.indexOf('function TradeJobsEmptyMotion'));
const read=home.slice(home.indexOf('const refreshHomeAvailability'),home.indexOf('// Location presets'));
const save=home.slice(home.indexOf('const saveAvailability'),home.indexOf('const hour = new Date'));
assert.ok(read.includes('request===homeAvailabilityRequest.current')&&read.includes('setAvailable(null)'));
assert.ok(save.indexOf('homeAvailabilityWrite.current=true')<save.indexOf('await supabase.auth.getUser()'));
assert.ok(save.indexOf('if(error||!saved)')<save.indexOf('setAvailable(confirmed)'));
assert.match(home,/saveAvailability\(\{radius_miles:value\}\)/);
assert.match(home,/saveAvailability\(\{available_until:durationToUntil\(value\)\},\{duration:value\}\)/);
assert.ok(!home.slice(home.indexOf('const workDemandArea='),home.indexOf('const hour = new Date')).includes('is_available'));
assert.ok(inbox.includes('const receiveScale = flight.interpolate(')&&inbox.includes('isInteraction: false'));
console.log('PASS Home availability confirmation and non-blocking animation/update contracts');

// Home preview must use the same fresh-live contract as the marketplace map;
// a work-area pin or future timestamp never represents a live position.
const presenceBlock=app.match(/const presenceAge=Date\.now\(\)-Date\.parse\(mapPresence\?\.updated_at\|\|''\);[\s\S]*?const recentPresence\s*=[\s\S]*?;/)?.[0];
assert.ok(presenceBlock);
const isFresh=new Function('mapPresence','validCoordinates','Date',presenceBlock+'return recentPresence;');
const now=Date.parse('2027-01-01T00:00:00Z'),clockDate={parse:Date.parse,now:()=>now};
const position={source_mode:'live',latitude:52.6,longitude:-1.1,updated_at:new Date(now-60000).toISOString()};
const valid=(lat,lon)=>Number.isFinite(lat)&&Number.isFinite(lon);
assert.equal(isFresh(position,valid,clockDate),true);
assert.equal(isFresh({...position,source_mode:'work_area'},valid,clockDate),false);
assert.equal(isFresh({...position,updated_at:new Date(now+1000).toISOString()},valid,clockDate),false);
assert.equal(isFresh({...position,updated_at:new Date(now-600001).toISOString()},valid,clockDate),false);
console.log('PASS Home location preview rejects work-area, expired and future live pins');
