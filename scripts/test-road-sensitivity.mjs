import assert from 'node:assert/strict';
import {roadDelayScenario,roadCostBreakdown,roadCostScenario} from '../lib/routeFuel.mjs';
const now=Date.parse('2027-01-12T08:00:00Z'),stamp=new Date(now-60000).toISOString();
function independentTimeline(stops,drives){let clock=0;const slack=[];for(let j=0;j<stops.length;j++){const arrival=clock+drives[j];slack.push(stops[j].start-arrival);clock=Math.max(arrival,stops[j].start)+stops[j].duration+15;}return slack;}
for(let i=1;i<=600;i++){
 const n=1+i%5,percent=[0,10,20,30,50][i%5],buffer=[0,15,30][i%3],stops=[],drives=[];let slot=0;
 for(let j=0;j<n;j++){slot+=20+(i*19+j*29)%65;stops.push({start:slot,duration:10+(i+j)%35});drives.push(5+(i*7+j*17)%65);slot+=stops[j].duration;}
 const baseline=independentTimeline(stops,drives),scaled=drives.map(x=>x+Math.ceil(x*percent/100)),expected=independentTimeline(stops,scaled);
 const legs=baseline.map((slackMinutes,j)=>({id:'stop-'+j,slackMinutes,drivingMinutes:drives[j]})),actual=roadDelayScenario(legs,stamp,percent,buffer,now);
 assert.deepEqual(actual.visits.map(v=>v.slackMinutes),expected);
 assert.equal(actual.late,expected.filter(x=>x<0).length);assert.equal(actual.tight,expected.filter(x=>x>=0&&x<buffer).length);
 assert.equal(actual.extraDrivingMinutes,scaled.reduce((n,x,j)=>n+x-drives[j],0));
}
const legs=[{id:'a',drivingMinutes:30,slackMinutes:5},{id:'b',drivingMinutes:30,slackMinutes:20}];
assert.equal(roadDelayScenario(legs,stamp,20,15,now).visits[0].slackMinutes,-1);
for(const bad of [[...legs,{...legs[0]}],[{id:'a',drivingMinutes:NaN,slackMinutes:0}],[],[{id:'a',slackMinutes:1}]])assert.equal(roadDelayScenario(bad,stamp,20,15,now),null);
assert.equal(roadDelayScenario(legs,new Date(now-600000).toISOString(),20,15,now),null);
assert.equal(roadDelayScenario(legs,stamp,-1,15,now),null);
const cost=roadCostBreakdown({miles:30,minutes:60,mpg:'30',fuelPrice:'1.50',hourlyValue:'20',wearPerMile:'0.15',fixedCharges:'3'});
assert.equal(cost.wear,4.50);assert.equal(cost.fixed,3);assert.equal(cost.vehicle,11.32);assert.equal(cost.vehicleAndCharges,14.32);assert.equal(cost.vehicleAndTime,31.32);
const missing=roadCostBreakdown({miles:30,minutes:60,mpg:'30',fuelPrice:'1.50',hourlyValue:'20',wearPerMile:'',fixedCharges:'3'});assert.equal(missing.vehicleAndCharges,null);assert.equal(missing.fixed,3);
const zero=roadCostBreakdown({miles:30,minutes:60,mpg:'30',fuelPrice:'1.50',hourlyValue:'0',wearPerMile:'0',fixedCharges:'0'});assert.equal(zero.vehicleAndCharges,6.82);assert.equal(zero.time,0);
for(let i=1;i<=100;i++){const a=roadCostScenario({miles:i/10,minutes:i,mpg:'30',fuelPrice:'1.34',hourlyValue:'0.30'}),b=roadCostScenario({miles:-i/10,minutes:-i,mpg:'30',fuelPrice:'1.34',hourlyValue:'0.30'});assert.equal(a.combined+b.combined,0);}
console.log('600 independently resimulated route-delay scenarios and 100 signed-cost comparisons passed; stale/missing/duplicate legs and unentered costs fail closed.');
