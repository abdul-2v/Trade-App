import './test-camera-stereo-plane.mjs';
import './test-camera-plane-cache.mjs';
import './test-camera-lens-series.mjs';
import './test-camera-robustness.mjs';
import './test-camera-heldout-board.mjs';
import assert from 'node:assert/strict';
import {calibratedRectangleMeasurement,calibratedPlaneSensitivity} from '../lib/cameraMetricPose.mjs';
import {estimateRectangleMillimetres,estimateSensitivity,recommendedReferenceSizeMm,averageTargetScaleMm} from '../lib/cameraMeasure.mjs';
// Deterministic projection of a real-size flat A4 rectangle and 920 mm span.
// Simulates ordinary marking jitter on a 600×450 preview, NOT actual devices,
// unknown lens distortion, cropped photos, or uneven surfaces.
const frame={x:0,y:0,w:600,h:450},f=Math.hypot(frame.w,frame.h)*26/Math.hypot(36,24),W=210,H=297;
let seed=37;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/2**32);
const noise=()=>((random()+random()+random()+random()-2)*1.1);
const corners=[[-W/2,-H/2],[W/2,-H/2],[W/2,H/2],[-W/2,H/2]],target=[[-460,280],[460,280]],a=[...corners,...target];
const results=[];
const median=v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)];
for(const range of [1000,2000,3000,4000]){
 let paired=[],declined=0;
 for(let n=0;n<100;n++){
  const yaw=(random()-.5)*.9,pitch=(random()-.5)*.7,roll=(random()-.5)*.2;
  const u=[Math.cos(yaw),0,-Math.sin(yaw)],v=[Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),Math.cos(yaw)*Math.sin(pitch)];
  const rot=p=>[Math.cos(roll)*p[0]-Math.sin(roll)*p[1],Math.sin(roll)*p[0]+Math.cos(roll)*p[1],p[2]];
  const U=rot(u),V=rot(v);
  const project=([x,y])=>{const z=range+x*U[2]+y*V[2];return {x:.5+f*(x*U[0]+y*V[0])/z/frame.w,y:.5+f*(x*U[1]+y*V[1])/z/frame.h};};
  const p=a.map(project);
  assert.ok(p.every(v=>v.x>=0&&v.x<=1&&v.y>=0&&v.y<=1));
  const exact=calibratedRectangleMeasurement(p,W,H,frame,26);
  if(exact)assert.ok(Math.abs(exact.mm-920)<1e-5,'ideal calibrated geometry');
  const noisy=p.map(q=>({x:q.x+noise()/frame.w,y:q.y+noise()/frame.h}));
  const base=estimateRectangleMillimetres(noisy,W,H,frame),pose=calibratedRectangleMeasurement(noisy,W,H,frame,26);
  assert.ok(base);
  if(!pose)declined++;else paired.push([Math.abs(base/920-1)*100,Math.abs(pose.mm/920-1)*100]);
  if(n===0){
   const precision=[...corners,[0,-H/2],[W/2,0],[0,H/2],[-W/2,0],...target].map(project);
   const solved=calibratedRectangleMeasurement(precision,W,H,frame,26);
   assert.ok(solved&&Math.abs(solved.mm-920)<1e-5);
   assert.equal(calibratedRectangleMeasurement(p, W,H,null,26),null);
   assert.equal(calibratedRectangleMeasurement([p[0],p[2],p[1],p[3],...p.slice(4)],W,H,frame,26),null);
  }
 }
 assert.ok(paired.length>=80,'reject only ambiguous cases');
 const before=median(paired.map(v=>v[0])),after=median(paired.map(v=>v[1]));
 assert.ok(after<before,'paired median improvement at '+range);
 results.push({rangeMm:range,accepted:paired.length,declined,beforePercent:before,afterPercent:after});
}
const q=[{x:.28,y:.5},{x:.72,y:.5}];
const config={mode:'quick',focal35:26,distanceMm:4000,distanceMode:'axis',yaw:0,pitch:0,roll:0,lensFromPhoto:true};
const rough=estimateSensitivity(q,frame,config),measured=estimateSensitivity(q,frame,{...config,rangeToleranceMm:20});
assert.ok(rough&&!rough.unstable&&measured&&!measured.unstable&&measured.relative<rough.relative);
assert.equal(estimateSensitivity(q,frame,{...config,rangeToleranceMm:2500}),null);
const planar=a.map(([x,y])=>({x:.5+f*x/2000/frame.w,y:.5+f*y/2000/frame.h}));
const sensitivity=calibratedPlaneSensitivity(planar,W,H,frame,26,1);
assert.ok(sensitivity&& (sensitivity.unstable||sensitivity.lowMm<=920&&sensitivity.highMm>=920));
console.log('Long-range calibrated-plane benchmark (synthetic, pairwise accepted estimates):',JSON.stringify(results));

assert.equal(recommendedReferenceSizeMm(frame,26,4000),600);
assert.ok(recommendedReferenceSizeMm(frame,26,1000)<recommendedReferenceSizeMm(frame,26,4000));
assert.equal(recommendedReferenceSizeMm(null,26,4000),null);
assert.equal(averageTargetScaleMm([{x:.1,y:.5},{x:.6,y:.5}],frame,900),3);

// Moving only one distant endpoint can change the reading even if a
// correlated movement of all reference and target points cancels. Every
// explicit axis scenario must lie within the reported range or be unstable.
const farW=1300,farH=1430,farYaw=.3,farPitch=.2;
const farU=[Math.cos(farYaw),0,-Math.sin(farYaw)],farV=[Math.sin(farYaw)*Math.sin(farPitch),Math.cos(farPitch),Math.cos(farYaw)*Math.sin(farPitch)];
const farPlanar=[[-farW/2,-farH/2],[farW/2,-farH/2],[farW/2,farH/2],[-farW/2,farH/2],[-farW*.35,farH*.65],[farW*.35,farH*.65]].map(([x,y])=>{const z=4000+x*farU[2]+y*farV[2];return {x:.5+f*(x*farU[0]+y*farV[0])/z/frame.w,y:.5+f*(x*farU[1]+y*farV[1])/z/frame.h};});
const farSensitivity=calibratedPlaneSensitivity(farPlanar,farW,farH,frame,26,1);
assert.ok(farSensitivity&&!farSensitivity.unstable);
for(const i of [4,5])for(const axis of ['x','y'])for(const sign of [-1,1]){
 const marks=farPlanar.map((p,j)=>j===i?{...p,[axis]:p[axis]+sign*2/(axis==='x'?frame.w:frame.h)}:p);
 const reading=calibratedRectangleMeasurement(marks,farW,farH,frame,26);
 assert.ok(reading&&reading.mm>=farSensitivity.lowMm-1e-8&&reading.mm<=farSensitivity.highMm+1e-8);
}
