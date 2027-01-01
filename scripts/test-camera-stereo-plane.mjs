// Numeric reference geometry derived from real calibrated Middlebury stereo disparity.
// Dataset: https://vision.middlebury.edu/stereo/data/scenes2014/ (2014 scenes).
// No source photos/disparity maps are included. Reference rectangles and target
// marks are simulated within planar patches validated against local disparity.
// This is not a physical phone/tape or AR accuracy test.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {calibratedRectangleMeasurement} from '../lib/cameraMetricPose.mjs';
import {estimateRectangleMillimetres} from '../lib/cameraMeasure.mjs';
const data=JSON.parse(fs.readFileSync(new URL('./fixtures/camera-stereo-plane-cases.json',import.meta.url)));
const med=v=>[...v].sort((a,b)=>a-b)[Math.floor(v.length/2)];
const p90=v=>[...v].sort((a,b)=>a-b)[Math.floor(v.length*.9)];
let seed=72;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
const report=[];
for(const [bin,cases] of Object.entries(data.bins)){
 if(!cases.length)continue;
 let paired=[],rejected=0,standardRejected=0,allLens=[],exact=[];
 assert.equal(cases.length,45);
 for(const c of cases){
  assert.ok(Math.abs(c.rangeMm-Number(bin)*1000)<=350);
  const frame={w:600,h:600*c.h/c.w};
  const baseMarks=c.marks.map(([x,y])=>({x,y}));
  const nominal=calibratedRectangleMeasurement(baseMarks,c.referenceWidthMm,c.referenceHeightMm,frame,c.focal35);
  if(nominal)exact.push(Math.abs(nominal.mm/c.truthMm-1)*100);
  for(let n=0;n<5;n++){
   const marks=baseMarks.map(p=>({x:p.x+(random()-.5)*1.5/frame.w,y:p.y+(random()-.5)*1.5/frame.h}));
   const standard=estimateRectangleMillimetres(marks,c.referenceWidthMm,c.referenceHeightMm,frame);
   const lens=calibratedRectangleMeasurement(marks,c.referenceWidthMm,c.referenceHeightMm,frame,c.focal35);
   if(!standard)standardRejected++;
   if(!lens)rejected++;else allLens.push(Math.abs(lens.mm/c.truthMm-1)*100);
   if(standard&&lens)paired.push([Math.abs(standard/c.truthMm-1)*100,Math.abs(lens.mm/c.truthMm-1)*100]);
  }
 }
 // Guard coverage and absolute error on all accepted readings, not a selected
 // equal-coverage subset. Do not require the lens model to win every scene.
 assert.ok(allLens.length>=180);
 assert.ok(med(allLens)<4);
 assert.ok(p90(allLens)<9);
 assert.ok(med(exact)<1);
 report.push({rangeBinM:Number(bin),patches:cases.length,accepted:allLens.length,rejected,standardRejected,paired:paired.length,medianLensPercent:med(allLens),p90LensPercent:p90(allLens),pairedStandardPercent:med(paired.map(v=>v[0])),pairedLensPercent:med(paired.map(v=>v[1]))});
}
assert.equal(report.length,3);
console.log('Real stereo depth geometry + simulated marks (not phone field validation):',JSON.stringify(report));
