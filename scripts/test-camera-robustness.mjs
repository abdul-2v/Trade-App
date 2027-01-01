import assert from 'node:assert/strict';
import {calibratedRectangleMeasurement} from '../lib/cameraMetricPose.mjs';import {estimateRectangleMillimetres} from '../lib/cameraMeasure.mjs';
const frame={w:600,h:450},nominal=26,f=Math.hypot(frame.w,frame.h)*nominal/Math.hypot(36,24);const W=210,H=297,physical=[[-W/2,-H/2],[W/2,-H/2],[W/2,H/2],[-W/2,H/2],[-460,280],[460,280]];
let seed=17;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);const noise=()=>((random()+random()+random()+random()-2)*.9);
for(const range of [1000,2000,3000,4000])for(const mode of ['nominal','lens3pct','radial']){
 let b=[],c=[],declined=0,paired=0,disagree=0;
 for(let n=0;n<80;n++){
  const yaw=(random()-.5)*.9,pitch=(random()-.5)*.7,roll=(random()-.5)*.2,offsetX=(random()-.5)*range*.16,offsetY=(random()-.5)*range*.10;
  const u=[Math.cos(yaw),0,-Math.sin(yaw)],v=[Math.sin(yaw)*Math.sin(pitch),Math.cos(pitch),Math.cos(yaw)*Math.sin(pitch)];
  const rot=p=>[Math.cos(roll)*p[0]-Math.sin(roll)*p[1],Math.sin(roll)*p[0]+Math.cos(roll)*p[1],p[2]];
  const U=rot(u),V=rot(v),lensError=mode==='lens3pct'?(random()-.5)*.06:0;
  const project=([x,y])=>{const z=range+x*U[2]+y*V[2];const dx=(offsetX+x*U[0]+y*V[0])/z,dy=(offsetY+x*U[1]+y*V[1])/z;const radial=mode==='radial'?1-.09*(dx*dx+dy*dy):1;return {x:.5+f*(1+lensError)*dx*radial/frame.w+noise()/frame.w,y:.5+f*(1+lensError)*dy*radial/frame.h+noise()/frame.h}};
  const p=physical.map(project);if(p.some(v=>v.x<0||v.x>1||v.y<0||v.y>1))continue;
  const old=estimateRectangleMillimetres(p,W,H,frame),neu=calibratedRectangleMeasurement(p,W,H,frame,26);
  if(!neu){declined++;continue;}if(old){paired++;b.push(Math.abs(old/920-1)*100);c.push(Math.abs(neu.mm/920-1)*100);if(Math.abs(old/neu.mm-1)>.05)disagree++;}
 }
 const med=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
 const oldMedian=med(b),newMedian=med(c);
 assert.ok(paired>=60&&Number.isFinite(oldMedian)&&Number.isFinite(newMedian));
 if(range===4000&&mode==='lens3pct')assert.ok(newMedian<oldMedian,'distance robustness under illustrative focal mismatch');
 console.log({range,mode,paired,declined,disagree,oldMedian,newMedian});
}
