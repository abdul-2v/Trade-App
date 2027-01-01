import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createCalibratedPlaneCache,calibratedRectangleMeasurement,calibratedPlaneSensitivity} from '../lib/cameraMetricPose.mjs';
const frame={w:600,h:450},W=600,H=840,lens=26,range=4000,f=Math.hypot(frame.w,frame.h)*lens/Math.hypot(36,24);
const project=([x,y])=>({x:.5+f*x/(range+.15*x)/frame.w,y:.5+f*y/(range+.15*x)/frame.h});
const ref=[[-W/2,-H/2],[W/2,-H/2],[W/2,H/2],[-W/2,H/2]].map(project);
const cases=Array.from({length:24},(_,i)=>[...ref,project([-500+i*3,500]),project([500-i*2,500])]);
function run(cache){
 const t=performance.now();
 const out=cases.map(p=>[calibratedRectangleMeasurement(p,W,H,frame,lens,cache),calibratedPlaneSensitivity(p,W,H,frame,lens,1,.03,cache)]);
 return {out,ms:performance.now()-t};
}
const baseline=run(null),cache=createCalibratedPlaneCache(),cached=run(cache);
assert.deepEqual(cached.out,baseline.out);
assert.ok(cached.out.every(v=>v[0]?.mm>0));
const p=cases[0];
for(const [width,height,fr,fo] of [[W+1,H,frame,lens],[W,H+1,frame,lens],[W,H,{w:700,h:525},lens],[W,H,frame,lens+1]])assert.deepEqual(calibratedRectangleMeasurement(p,width,height,fr,fo,cache),calibratedRectangleMeasurement(p,width,height,fr,fo));
const bad=[ref[0],ref[2],ref[1],ref[3],...p.slice(-2)];
assert.equal(calibratedRectangleMeasurement(bad,W,H,frame,lens,cache),null);
assert.equal(calibratedRectangleMeasurement(bad,W,H,frame,lens,cache),null);
assert.deepEqual(calibratedRectangleMeasurement(p,W,H,frame,lens,cache),baseline.out[0][0]);
console.log('4m sequential target benchmark, identical readings and sensitivity:', JSON.stringify({iterations:cases.length,uncachedMs:baseline.ms,cachedMs:cached.ms}));
