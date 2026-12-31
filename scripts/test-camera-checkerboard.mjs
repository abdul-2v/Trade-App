import assert from 'node:assert/strict';
import fs from 'node:fs';
import {estimateMillimetres,estimateRectangleMillimetres,fitPhoto} from '../lib/cameraMeasure.mjs';

// Real calibration-image corner coordinates, independent of the JS estimator.
// OpenCV sample data pinned in fixture metadata; only derived coordinates, no
// photographs or people are bundled. Square dimensions are not known, so use
// a common arbitrary 100-unit scale and report relative length error only.
const data=JSON.parse(fs.readFileSync(new URL('./fixtures/camera-checkerboard-corners.json',import.meta.url),'utf8'));
assert.equal(data.images.length,13);
const oldErrors=[],newErrors=[];let invalid=0,total=0;
const central=[],smallEdge=[];
for(const im of data.images){
 const frame=fitPhoto(480,480,im.width,im.height);
 const corners=im.corners.map(([x,y])=>({x,y}));
 const at=(x,y)=>corners[y*9+x];
 assert.equal(corners.length,54);
 for(const [x1,y1,x2,y2] of [[0,0,3,2],[5,0,8,2],[0,3,3,5],[5,3,8,5],[2,1,6,4]]){
  const ref=[at(x1,y1),at(x2,y1),at(x2,y2),at(x1,y2)];
  const w=(x2-x1)*100,h=(y2-y1)*100;
  // All eligible distinct corner pairs >=2 grid cells apart. Do not count
  // target endpoints used in the 4-point calibration itself.
  for(let a=0;a<54;a++)for(let b=a+1;b<54;b++){
   const truth=100*Math.hypot(a%9-b%9,Math.floor(a/9)-Math.floor(b/9));
   if(truth<200||ref.includes(corners[a])||ref.includes(corners[b]))continue;
   total++;
   const older=estimateMillimetres([ref[0],ref[1],corners[a],corners[b]],w,frame);
   const newer=estimateRectangleMillimetres([...ref,corners[a],corners[b]],w,h,frame);
   if(older==null||newer==null){invalid++;continue;}
   const oldError=Math.abs(older/truth-1)*100,newError=Math.abs(newer/truth-1)*100;
   oldErrors.push(oldError);newErrors.push(newError);
   (x1===2?central:smallEdge).push(newError);
  }
 }
}
const percentile=(a,q)=>[...a].sort((a,b)=>a-b)[Math.floor((a.length-1)*q)];
assert.equal(total,69888);
assert.equal(invalid,0);
assert.ok(percentile(newErrors,.5)<percentile(oldErrors,.5)*.35);
assert.ok(percentile(newErrors,.9)<percentile(oldErrors,.9)*.35);
assert.ok(percentile(central,.5)<percentile(smallEdge,.5));
console.log(JSON.stringify({realPhotos:data.images.length,correlatedPairComparisons:oldErrors.length,invalid,legacyMedianPct:percentile(oldErrors,.5).toFixed(2),rectangleMedianPct:percentile(newErrors,.5).toFixed(2),legacyP90Pct:percentile(oldErrors,.9).toFixed(2),rectangleP90Pct:percentile(newErrors,.9).toFixed(2),centralLargeReferenceMedianPct:percentile(central,.5).toFixed(2),smallEdgeReferenceMedianPct:percentile(smallEdge,.5).toFixed(2)}));
console.log('Real checkerboard-photo coordinate regression passed; not smartphone or hand-tap field accuracy.');
