import assert from 'node:assert/strict';
import {scheduleLegs,providerLeg,isFullAddress} from '../supabase/functions/tradarr-road-route/roadSchedule.mjs';
import {fuelDifferenceLitres,roadCostScenario,roadScheduleReview} from '../lib/routeFuel.mjs';
const start=Date.parse('2027-01-01T09:00:00Z'),m=60000;
const stops=[{id:'a',start:start+30*m,end:start+60*m,waypoint:'A'},{id:'b',start:start+90*m,end:start+120*m,waypoint:'B'}];
const depart=[];
const result=await scheduleLegs({origin:'O',stops,departure:start,deadline:start+130*m},async(a,b,at)=>{depart.push(at);return {meters:1000,seconds:600}});
assert.equal(result.feasible,true);assert.deepEqual(depart,[start,start+75*m]);assert.equal(result.seconds,1200);assert.equal(result.legs[1].slackMinutes,5);
const late=await scheduleLegs({origin:'O',stops,departure:start,deadline:start+130*m},async()=>({meters:2000,seconds:2400}));assert.equal(late.feasible,false);
const baseline=await scheduleLegs({origin:'O',stops,departure:start,deadline:start+130*m,returnToOrigin:true},async()=>({meters:1000,seconds:600}));assert.equal(baseline.meters,3000);assert.equal(baseline.feasible,false);
assert.equal(isFullAddress('Leicester LE1 5AA'),false);assert.equal(isFullAddress('10 Example Street, Leicester LE1 5AA'),true);
const address={address:'10 Example Street, Leicester LE1 5AA'},origin={location:{latLng:{latitude:52.6,longitude:-1.1}}};
const payload={routes:[{distanceMeters:1500,duration:'123.4s'}],geocodingResults:{destination:{placeId:'fake',type:['street_address']}}};
assert.deepEqual(providerLeg(payload,origin,address),{meters:1500,seconds:123.4});
assert.throws(()=>providerLeg({...payload,geocodingResults:{destination:{placeId:'fake',type:['postal_code'],partialMatch:true}}},origin,address));
assert.throws(()=>providerLeg({...payload,fallbackInfo:{routingMode:'FALLBACK_TRAFFIC_UNAWARE'}},origin,address));
assert.throws(()=>providerLeg({routes:[{distanceMeters:1500,duration:'abc'}]},origin,origin));
assert.equal(fuelDifferenceLitres(30,'30'),4.55);assert.equal(fuelDifferenceLitres(-30,30),-4.55);assert.equal(fuelDifferenceLitres(30,''),null);assert.equal(fuelDifferenceLitres(30,0),null);
console.log('Road leg timing, appointment buffer, lateness, baseline, provider validation and fuel estimates passed');

const scenario=roadCostScenario({miles:30,minutes:60,mpg:'30',fuelPrice:'1.50',hourlyValue:'20'});assert.deepEqual(scenario,{litres:4.55,fuel:6.82,time:20,combined:26.82});
assert.equal(roadCostScenario({miles:-30,minutes:-60,mpg:'30',fuelPrice:'1.50',hourlyValue:'20'}).combined,-26.82);
assert.equal(roadCostScenario({miles:30,minutes:60,mpg:'1e2',fuelPrice:'1.50',hourlyValue:''}).fuel,null);
const clock=Date.parse('2027-01-01T12:00:00Z');
assert.deepEqual(roadScheduleReview([{slackMinutes:-2},{slackMinutes:5},{slackMinutes:20}],'2027-01-01T11:58:00Z',15,clock),{stale:false,missing:false,late:1,tight:1,minSlack:-2});
assert.equal(roadScheduleReview([], '2027-01-01T11:40:00Z',15,clock).stale,true);

await import('./test-road-sensitivity.mjs');
