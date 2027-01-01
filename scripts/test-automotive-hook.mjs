import assert from 'node:assert/strict';
import React from 'react';
import renderer from 'react-test-renderer';
import {useAutomotive} from '../lib/useAutomotive.mjs';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {act,create}=renderer;let account='a',authEvent,visibility,model='Focus',latest,builds=0;
let stored=[{id:'car',owner_id:'a',workspace:'customer',data:{make:'Ford',model:'Focus'},created_at:'2026-01-01'}];
const client={auth:{getUser:async()=>({data:{user:account?{id:account}:null}}),onAuthStateChange:fn=>{authEvent=fn;return {data:{subscription:{unsubscribe(){}}}}}},from(table){
 let filters={},data;const q={select(){return q},eq(k,v){filters[k]=v;return q},or(){return q},order(){return q},limit(){return q},ilike(){return q},not(){return q},update(v){data=v;return q},maybeSingle:async()=>{const r=stored.find(x=>x.id===filters.id&&x.owner_id===filters.owner_id&&x.workspace===filters.workspace&&(!data||JSON.stringify(x.data)===filters.data));if(!r)return {data:null,error:null};if(data)Object.assign(r,data);return {data:structuredClone(r),error:null}},then(resolve,reject){const rows=table==='tradarr_auto_vehicles'?stored.filter(r=>r.owner_id===filters.owner_id).map(r=>structuredClone(r)):[];return Promise.resolve({data:rows,error:null}).then(resolve,reject)}};return q;
 },channel(){const q={on(){return q},subscribe(fn){fn('SUBSCRIBED');return q}};return q},removeChannel(){return Promise.resolve()}};
const activity={isActive:()=>true,subscribe:fn=>{visibility=fn;return ()=>{}}};
function Probe(){latest=useAutomotive(client,'customer','',activity);builds++;return null}
let app;await act(async()=>{app=create(React.createElement(Probe));await new Promise(r=>setTimeout(r,5));});assert.equal(latest.vehicleData.model,'Focus');
await act(async()=>{latest.editVehicle(latest.vehicle);latest.changeVehicle('model','Fiesta')});assert.equal(latest.vehicleDraft.model,'Fiesta');
stored[0].data.model='Puma';await act(async()=>{visibility();await new Promise(r=>setTimeout(r,5))});assert.equal(latest.vehicleData.model,'Puma');assert.equal(latest.vehicleDraft.model,'Fiesta');
await act(async()=>{await latest.saveVehicle();await new Promise(r=>setTimeout(r,5))});assert.match(latest.error,/changed on another device/);assert.equal(stored[0].data.model,'Puma');
await act(async()=>{latest.openTool('journey');});await act(async()=>{latest.tryExample();});assert.equal(latest.sampleMode,true);assert.equal(latest.reportText(),'');
await act(async()=>{latest.update('distance','120');});assert.equal(latest.sampleMode,true);
await act(async()=>{await latest.save();await new Promise(r=>setTimeout(r,5));});assert.match(latest.error,/Clear example/);
await act(async()=>{latest.reset();latest.update('powerMode','Electric (mi/kWh)');});assert.equal(latest.sampleMode,false);assert.equal(latest.draft.mpg,undefined);
account='b';stored.push({id:'car-b',owner_id:'b',workspace:'customer',data:{make:'VW',model:'Golf'}});
await act(async()=>{authEvent('SIGNED_IN',{user:{id:account}});await new Promise(r=>setTimeout(r,15));});assert.equal(latest.state.uid,'b');assert.equal(latest.vehicleData.model,'Golf');assert.equal(latest.vehicleDraft,null);assert(!latest.state.vehicles.some(v=>v.owner_id==='a'));
account='';await act(async()=>{authEvent('SIGNED_OUT',null);await new Promise(r=>setTimeout(r,5));});assert.equal(latest.state.uid,'');assert.equal(latest.state.vehicles.length,0);
await act(async()=>app.unmount());console.log('PASS actual shared hook: other-device refresh, dirty edit preserved, conflict rejected, account switch clears private records, sign-out clears.');
