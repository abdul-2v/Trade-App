import assert from 'node:assert/strict';
import {fitPhoto,estimateMillimetres,estimateRectangleMillimetres,rectangleMetricTransform,estimateCameraMillimetres,estimateSensitivity,estimateReferencePlaneMillimetres,photoLensCalibration,photoLensEquivalent,photoGeometryAdvice} from '../lib/cameraMeasure.mjs';
const rad=d=>d*Math.PI/180;
const frame=fitPhoto(480,480,4032,3024);
const f=Math.hypot(frame.w,frame.h)*26/Math.hypot(36,24);
const project=([x,y,z])=>({x:.5+x/z*f/frame.w,y:.5+y/z*f/frame.h});
const transform=(x,y,z,yaw,pitch,roll)=>{
 const cy=Math.cos(rad(yaw)),sy=Math.sin(rad(yaw)),cp=Math.cos(rad(pitch)),sp=Math.sin(rad(pitch)),cr=Math.cos(rad(roll)),sr=Math.sin(rad(roll));
 const a=x*cy,b=y*cp+x*sy*sp,c=-x*sy*cp+y*sp+z;
 return [a*cr-b*sr,a*sr+b*cr,c];
};
// Independent projection: rotate a real metric plane by yaw, pitch and roll;
// actual coordinates on that plane, then perspective-project in a pinhole.
const planePoints=(depth,yaw,pitch,roll,x1=-160,y1=-80,x2=330,y2=95)=>{
 const reference=[[-105,-148.5],[105,-148.5],[105,148.5],[-105,148.5]];
 return [...reference,[x1,y1],[x2,y2]].map(([x,y])=>project(transform(x,y,depth,yaw,pitch,roll)));
};
const expected=Math.hypot(490,175);
const relative=(n,actual)=>Math.abs(n-actual)/actual;
for(const yaw of [-40,-15,0,15,40])for(const pitch of [-25,0,25])for(const roll of [-20,0,20]){
 const p=planePoints(1400,yaw,pitch,roll);
 // The rectified planar estimate must account for foreshortening and camera roll.
 const estimate=estimateRectangleMillimetres(p,210,297,frame);
 assert.ok(estimate!==null&&relative(estimate,expected)<1e-8,JSON.stringify({yaw,pitch,roll,estimate,expected}));
 assert.ok(relative(estimateRectangleMillimetres(p,210,297,fitPhoto(320,600,4032,3024)),expected)<1e-8);
}
const p=planePoints(1200,40,-20,9);
const legacy=estimateMillimetres([p[0],p[1],p[4],p[5]],210,frame);
assert.ok(relative(legacy,expected)>.03);
assert.ok(relative(estimateRectangleMillimetres(p,210,297,frame),expected)<1e-8);
const normal=[Math.sin(rad(40)),-Math.cos(rad(40))*Math.sin(rad(-20)),Math.cos(rad(40))*Math.cos(rad(-20))];
const normalYaw=Math.atan2(normal[0],normal[2])*180/Math.PI,normalPitch=Math.asin(normal[1])*180/Math.PI;
const angleCorrected=estimateReferencePlaneMillimetres([p[0],p[1],p[4],p[5]],210,frame,{focal35:26,yaw:normalYaw,pitch:normalPitch,roll:9});
assert.ok(relative(angleCorrected,expected)<1e-8);
assert.ok(relative(estimateReferencePlaneMillimetres([p[0],p[1],p[4],p[5]],210,frame,{focal35:26,yaw:0,pitch:0,roll:0}),legacy)<1e-8);
assert.equal(estimateReferencePlaneMillimetres([p[0],p[1],p[4],p[5]],210,frame,{focal35:NaN,yaw:0,pitch:0}),null);
// Screen rotations: normalized mapping is invariant to flipping orientation.
const rotated=p.map(q=>({x:1-q.y,y:q.x}));
assert.ok(relative(estimateRectangleMillimetres(rotated,210,297,fitPhoto(480,480,3024,4032)),expected)<1e-8);
assert.equal(rectangleMetricTransform([p[0],p[2],p[1],p[3]],frame),null,'reject bow-tie');
assert.equal(rectangleMetricTransform([p[0],p[1],p[2],p[2]],frame),null,'reject duplicate corner');
assert.equal(rectangleMetricTransform([{x:.2,y:.2},{x:.201,y:.2},{x:.201,y:.201},{x:.2,y:.201}],frame),null,'reject tiny reference');
assert.equal(estimateRectangleMillimetres([...p.slice(0,4),p[4],p[4]],210,297,frame),null);
assert.equal(estimateRectangleMillimetres(p,0,297,frame),null);
assert.equal(estimateRectangleMillimetres(p,210,NaN,frame),null);
assert.equal(estimateRectangleMillimetres(p.slice(0,5),210,297,frame),null);
assert.equal(estimateRectangleMillimetres([...p.slice(0,5),{x:-.1,y:.2}],210,297,frame),null);
assert.equal(photoLensEquivalent({'{Exif}':{FocalLenIn35mmFilm:24}}),24);
assert.equal(photoLensCalibration({FocalLength:4.2},4000,3000).focal35,null,'physical focal without sensor geometry is not equivalent');
const exif={FocalLength:'21/5',FocalPlaneXResolution:'20000/1',FocalPlaneYResolution:'20000/1',FocalPlaneResolutionUnit:2,PixelXDimension:4000,PixelYDimension:3000};
const derived=photoLensCalibration(exif,4000,3000);
assert.equal(derived.source,'focal-plane');
assert.ok(Math.abs(derived.focal35-(Math.hypot(36,24)*4.2/Math.hypot(4000*25.4/20000,3000*25.4/20000)))<.01);
assert.equal(photoLensCalibration(exif,3000,4000).focal35,derived.focal35);
assert.equal(photoLensCalibration(exif,4000,2000).focal35,null,'cropped aspect not safe');
assert.equal(photoLensCalibration({...exif,FocalLengthIn35mmFilm:80},4000,3000).focal35,null,'conflicting lens metadata not guessed');
assert.equal(photoLensCalibration({...exif,FocalPlaneResolutionUnit:1},4000,3000).focal35,null,'unknown physical units');
assert.match(photoLensCalibration({FocalLengthIn35mmFilm:50,DigitalZoomRatio:'2/1'},4000,3000).warning,/Digital zoom/);
const nearHorizon=[{x:.2,y:.2},{x:.6,y:.2},{x:.41,y:.201},{x:.39,y:.201}];
assert.equal(rectangleMetricTransform(nearHorizon,frame),null);
const floorNormal=[-Math.sin(rad(20))*Math.cos(rad(45)),Math.cos(rad(20))*Math.cos(rad(45)),Math.sin(rad(45))];
const x1=-250,x2=250;
const floor3d=[x1,x2].map(x=>[x,0,(1500-x*floorNormal[0])/floorNormal[2]]);
const floor=estimateCameraMillimetres(floor3d.map(project),frame,{mode:'floor',focal35:26,heightMm:1500,downAngle:45,roll:20});
assert.ok(relative(floor,Math.hypot(...floor3d[0].map((v,i)=>v-floor3d[1][i])))<1e-8);
const base={mode:'quick',focal35:26,distanceMm:2000,yaw:0,pitch:0,roll:0,lensFromPhoto:true};
const marks=[project([-300,0,2000]),project([300,0,2000])];
const offCentre=[[500,100,2000],[1100,100,2000]];
// Use a wider view for these off-centre endpoints; ground truth remains 600.
const offF= Math.hypot(frame.w,frame.h)*18/Math.hypot(36,24);
const offMarks=offCentre.map(([x,y,z])=>({x:.5+x/z*offF/frame.w,y:.5+y/z*offF/frame.h}));
const offConfig={...base,focal35:18};
assert.ok(relative(estimateCameraMillimetres(offMarks,frame,{...offConfig,distanceMode:'first',distanceMm:Math.hypot(...offCentre[0])}),600)<1e-8);
assert.ok(relative(estimateCameraMillimetres(offMarks,frame,{...offConfig,distanceMode:'second',distanceMm:Math.hypot(...offCentre[1])}),600)<1e-8);
assert.ok(relative(estimateCameraMillimetres(offMarks,frame,{...offConfig,distanceMode:'perpendicular',distanceMm:2000}),600)<1e-8);
assert.equal(estimateCameraMillimetres(offMarks,frame,{...offConfig,distanceMode:'invalid'}),null);

const range=estimateSensitivity(marks,frame,base);
assert.ok(range&&!range.unstable&&range.lowMm<=540&&range.highMm>=660);
assert.ok(estimateSensitivity(marks,frame,{...base,lensFromPhoto:false}).relative>range.relative);
assert.equal(estimateSensitivity(marks.slice(0,1),frame,base),null);
const rectRange=estimateSensitivity(p,frame,{mode:'rectangle',widthMm:210,heightMm:297});
assert.ok(rectRange&&!rectRange.unstable&&rectRange.lowMm<expected&&rectRange.highMm>expected);
// A deterministic noisy simulation; not claims of real camera performance.
// Compare simple reference-line ratio vs perspective-corrected rectangle on
// the same synthetic tilted surface with independent ±1 display-pixel marks.
let seed=20261231;
const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32;};
const between=(a,b)=>a+(b-a)*random();
const oldErrors=[],newErrors=[],rejected=[];
for(let i=0;i<500;i++){
 const depth=between(900,1850),yaw=between(-40,40),pitch=between(-25,25),roll=between(-20,20);
 const x1=between(-350,-150),x2=between(160,350),y1=between(-120,80),y2=between(-80,120);
 const exact=Math.hypot(x2-x1,y2-y1);
 const clean=planePoints(depth,yaw,pitch,roll,x1,y1,x2,y2);
 if(clean.some(q=>q.x<.04||q.x>.96||q.y<.04||q.y>.96))continue;
 const noisy=clean.map(q=>({x:q.x+between(-1,1)/frame.w,y:q.y+between(-1,1)/frame.h}));
 const simple=estimateMillimetres([noisy[0],noisy[1],noisy[4],noisy[5]],210,frame);
 const corrected=estimateRectangleMillimetres(noisy,210,297,frame);
 if(corrected==null){rejected.push(i);continue;}
 oldErrors.push(relative(simple,exact)*100);newErrors.push(relative(corrected,exact)*100);
}
const percentile=(errors,p)=>[...errors].sort((a,b)=>a-b)[Math.floor((errors.length-1)*p)];
assert.ok(newErrors.length>=250);
assert.ok(percentile(newErrors,.5)<percentile(oldErrors,.5));
assert.ok(percentile(newErrors,.9)<percentile(oldErrors,.9));
console.log(JSON.stringify({syntheticScenes:newErrors.length,rejected:rejected.length,legacyMedianPct:percentile(oldErrors,.5).toFixed(2),rectangleMedianPct:percentile(newErrors,.5).toFixed(2),legacyP90Pct:percentile(oldErrors,.9).toFixed(2),rectangleP90Pct:percentile(newErrors,.9).toFixed(2)}));
console.log('Camera perspective: projection, angle/roll, viewport invariance, invalid geometry, sensitivity and deterministic noisy scenes passed.');

// Simulated floor roll with a noisy manual roll entry: independent true
// physical plane normal, projected rays and metric endpoints; compare the
// older roll=0 assumption to the new optional angle correction.
const oldFloor=[],newFloor=[];
for(let i=0;i<300;i++){
 const tilt=between(30,65),roll=between(-25,25),height=between(1000,1800);
 const n=[-Math.sin(rad(roll))*Math.cos(rad(tilt)),Math.cos(rad(roll))*Math.cos(rad(tilt)),Math.sin(rad(tilt))];
 const a={x:between(.22,.4),y:between(.48,.7)},b={x:between(.6,.78),y:between(.50,.76)};
 const intersect=q=>{const ray=[(q.x-.5)*frame.w/f,(q.y-.5)*frame.h/f,1];const k=height/n.reduce((sum,v,j)=>sum+v*ray[j],0);return ray.map(x=>x*k);};
 const trueA=intersect(a),trueB=intersect(b),truth=Math.hypot(...trueA.map((v,j)=>v-trueB[j]));
 const cfg={mode:'floor',heightMm:height,focal35:26,downAngle:tilt};
 const older=estimateCameraMillimetres([a,b],frame,cfg),newer=estimateCameraMillimetres([a,b],frame,{...cfg,roll:roll+between(-3,3)});
 if(older==null||newer==null)continue;
 oldFloor.push(relative(older,truth)*100);newFloor.push(relative(newer,truth)*100);
}
assert.equal(newFloor.length,300);
assert.ok(percentile(newFloor,.5)<percentile(oldFloor,.5));
assert.ok(percentile(newFloor,.9)<percentile(oldFloor,.9));
console.log(JSON.stringify({floorScenes:newFloor.length,oldRollMedianPct:percentile(oldFloor,.5).toFixed(2),correctedRollMedianPct:percentile(newFloor,.5).toFixed(2),oldRollP90Pct:percentile(oldFloor,.9).toFixed(2),correctedRollP90Pct:percentile(newFloor,.9).toFixed(2)}));
// A small reference far from the measurement is numerically fragile; if valid,
// its sensitivity should warn or be wider than a large, nearby reference.
const tinyReference=[{x:.3,y:.3},{x:.34,y:.3},{x:.34,y:.36},{x:.3,y:.36},{x:.6,y:.6},{x:.65,y:.65}];
const tinyRange=estimateSensitivity(tinyReference,frame,{mode:'rectangle',widthMm:210,heightMm:297});
assert.ok(tinyRange==null||tinyRange.unstable||tinyRange.relative>rectRange.relative);
assert.ok(photoGeometryAdvice(tinyReference,frame,'rectangle').some(s=>s.includes('Small reference')));
assert.ok(photoGeometryAdvice(tinyReference,frame,'rectangle').some(s=>s.includes('far from the target')));
assert.ok(photoGeometryAdvice([{x:.01,y:.5},{x:.7,y:.5}],frame,'quick').some(s=>s.includes('image edge')));
