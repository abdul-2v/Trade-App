import assert from 'node:assert/strict';
import {fitPhoto,estimateCameraMillimetres as estimate,photoLensEquivalent,formatMeasurement,decimalValue,estimateSensitivity,calibratePhotoLens} from '../lib/cameraMeasure.mjs';
import {readMeasurements,appendMeasurements,deleteMeasurement} from '../lib/cameraMeasureRecords.mjs';
const frame=fitPhoto(400,400,4000,3000),f=Math.hypot(frame.w,frame.h)*26/Math.hypot(36,24);
const project=([x,y,z])=>({x:.5+x/z*f/frame.w,y:.5+y/z*f/frame.h});
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' != '+expected);
const front=[project([-250,0,2000]),project([250,0,2000])];
const cam={mode:'quick',focal35:26,distanceMm:2000,yaw:0,pitch:0};
close(estimate(front,frame,cam),500);
close(estimate(front,fitPhoto(100,100,4000,3000),cam),500);
close(estimate(front,frame,{...cam,distanceMm:4000}),1000);
const rotatedFrame=fitPhoto(400,400,3000,4000);
const rotated=front.map(p=>({x:1-p.y,y:p.x}));
close(estimate(rotated,rotatedFrame,cam),500);
const yaw=30*Math.PI/180,pitch=-15*Math.PI/180;
const n=[Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)];
const angled=[[-300,-100,2000+ (300*n[0]+100*n[1])/n[2]],[300,100,2000-(300*n[0]+100*n[1])/n[2]]];
close(estimate(angled.map(project),frame,{...cam,yaw:30,pitch:-15}),Math.hypot(...angled[0].map((v,i)=>v-angled[1][i])));
// Different-depth endpoints: neither a guessed fronto-parallel plane nor
// an inferred depth is necessary if both camera-to-point slant ranges are known.
let rngSeed=433;
const rand=()=>{rngSeed=(Math.imul(1664525,rngSeed)+1013904223)>>>0;return rngSeed/2**32;};
let count=0;
for(let i=0;i<1000;i++){
 const a=[(rand()-.5)*800,(rand()-.5)*500,1000+rand()*2000],b=[(rand()-.5)*800,(rand()-.5)*500,1000+rand()*2000];
 const points=[project(a),project(b)];
 if(Math.hypot((points[0].x-points[1].x)*frame.w,(points[0].y-points[1].y)*frame.h)<Math.min(frame.w,frame.h)*.01)continue;
 const c={...cam,distanceMode:'both',distanceMm:Math.hypot(...a),secondDistanceMm:Math.hypot(...b),yaw:NaN,pitch:NaN,roll:NaN};
 close(estimate(points,frame,c),Math.hypot(...a.map((v,k)=>v-b[k])));count++;
 if(i===0){assert.equal(estimate(points,frame,{...c,secondDistanceMm:NaN}),null);assert.ok(estimateSensitivity(points,frame,c));}
}
assert.ok(count>950);
const closeRange=[project([0,0,2000]),project([50,0,2000])];
assert.equal(estimateSensitivity(closeRange,frame,{...cam,distanceMode:'both',distanceMm:2000,secondDistanceMm:Math.hypot(50,2000)}).unstable,true,'independent guessed ranges can dominate short spans');
console.log('Two-range geometry: '+count+' synthetic 3D endpoint pairs, exact recovery with supplied true ranges.');
// Effective focal calibration from four measured physical edges. The test
// simulates a different true focal length; the reference *distance* is given,
// so it does not claim that a single uncalibrated photo can infer depth.
const rectFrame={w:400,h:300},trueFocal=31.5,depth=850,fp=Math.hypot(rectFrame.w,rectFrame.h)*trueFocal/Math.hypot(36,24);
const obj=[[-148.5,-105],[148.5,-105],[148.5,105],[-148.5,105]];
const rect=(angle=0)=>obj.map(([x,y])=>({x:.5+fp*(x*Math.cos(angle)-y*Math.sin(angle))/depth/rectFrame.w,y:.5+fp*(x*Math.sin(angle)+y*Math.cos(angle))/depth/rectFrame.h}));
close(calibratePhotoLens(rect(),297,210,depth,rectFrame).focal35,trueFocal);
close(calibratePhotoLens(rect(.5),297,210,depth,rectFrame).focal35,trueFocal);
close(calibratePhotoLens(rect(),297,210,depth,{w:800,h:600}).focal35,trueFocal);
close(calibratePhotoLens(rect(),297,210,depth*1.02,rectFrame).focal35,trueFocal*1.02);
assert.equal(calibratePhotoLens(rect(),210,297,depth,rectFrame),null,'reject inconsistent width/height');
assert.equal(calibratePhotoLens(rect().map((p,i)=>i===1?({...p,y:p.y+.07}):p),297,210,depth,rectFrame),null,'reject skewed or poorly marked board');
assert.equal(calibratePhotoLens(rect().map(p=>({x:.5+(p.x-.5)*.1,y:.5+(p.y-.5)*.1})),297,210,depth,rectFrame),null,'require large reference');
const calibrationErrors=[],defaultErrors=[];let rejected=0;
for(let i=0;i<1000;i++){
 const perturb=rect(rand()*.7).map(p=>({x:p.x+(rand()*2-1)/rectFrame.w,y:p.y+(rand()*2-1)/rectFrame.h}));
 const fit=calibratePhotoLens(perturb,297,210,depth,rectFrame);
 if(!fit){rejected++;continue;}
 const target=[{x:.35,y:.54},{x:.7,y:.58}],distanceMm=2000;
 const expected=estimate(target,rectFrame,{mode:'quick',focal35:trueFocal,distanceMm});
 const previous=estimate(target,rectFrame,{mode:'quick',focal35:26,distanceMm});
 const next=estimate(target,rectFrame,{mode:'quick',focal35:fit.focal35,distanceMm});
 defaultErrors.push(Math.abs(previous/expected-1)*100);calibrationErrors.push(Math.abs(next/expected-1)*100);
}
const percentile=(v,p)=>[...v].sort((a,b)=>a-b)[Math.floor((v.length-1)*p)];
assert.ok(rejected<30);assert.ok(percentile(calibrationErrors,.9)<1.5);
console.log('Reference lens calibration (synthetic exact distance, ±1px tap): '+JSON.stringify({accepted:calibrationErrors.length,rejected,defaultMedianPct:percentile(defaultErrors,.5),calibratedMedianPct:percentile(calibrationErrors,.5),calibratedP90Pct:percentile(calibrationErrors,.9)}));
const floor=[[-250,0,1500*Math.SQRT2],[250,0,1500*Math.SQRT2]];
close(estimate(floor.map(project),frame,{mode:'floor',focal35:26,heightMm:1500,downAngle:45}),500);
assert.equal(estimate([{x:.4,y:0},{x:.6,y:0}],frame,{mode:'floor',focal35:26,heightMm:1500,downAngle:5}),null);
assert.equal(estimate(front,frame,{...cam,distanceMm:NaN}),null);
assert.equal(estimate(front.slice(0,1),frame,cam),null);
assert.equal(estimate([front[0],front[0]],frame,cam),null);
assert.equal(photoLensEquivalent({FocalLength:4.2}),null);
assert.equal(photoLensEquivalent({Exif:{FocalLengthIn35mmFilm:'26'}}),26);
assert.equal(decimalValue('0',.05,50),null);
assert.equal(formatMeasurement(500,'cm'),'≈ 50 cm');
const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
const record={id:'1',name:'TV width',mm:500,unit:'cm',method:'quick',createdAt:new Date().toISOString()};
appendMeasurements(storage,'owner-A',[record]);
assert.deepEqual(readMeasurements(storage,'owner-A'),[record]);
assert.deepEqual(readMeasurements(storage,'owner-B'),[]);
assert.throws(()=>appendMeasurements(storage,'',[record]));
assert.throws(()=>appendMeasurements(storage,'owner-A',[{...record,mm:NaN}]));
assert.deepEqual(deleteMeasurement(storage,'owner-A','1'),[]);
console.log('Camera geometry: two-point, angle correction, floor ray intersection, orientation, invalid geometry and per-account save/delete passed.');
await import('./test-camera-reference-check.mjs');
