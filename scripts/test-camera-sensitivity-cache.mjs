import assert from 'node:assert/strict';
import fs from 'node:fs';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {fitPhoto,estimateSensitivity,estimatePrecisionRectangleMillimetres,estimateRectangleMillimetres} from '../lib/cameraMeasure.mjs';
const fixture=new URL('./fixtures/camera-oneplus-corners.json',import.meta.url);
const measured=fs.existsSync(fixture);
const data=measured?JSON.parse(fs.readFileSync(fixture,'utf8')):{squareMm:26,images:Array.from({length:25},(_,i)=>({
 width:4160,height:3120,corners:Array.from({length:54},(_,j)=>{
  const x=j%9/8,y=Math.floor(j/9)/5,den=1+(.04+i*.009)*x-(.04+i*.002)*y;
  return [(.14+.70*x+.02*y)/den,(.20+.02*x+.58*y)/den];
 })
}))};
const oldPath=process.env.TRADAR_CAMERA_BASELINE;
const baseline=oldPath?(await import(pathToFileURL(oldPath))).estimateSensitivity:null;
const samples=[];
for(const im of data.images){
 const frame=fitPhoto(320,320,im.width,im.height),corners=im.corners.map(([x,y])=>({x,y})),at=(x,y)=>corners[y*9+x];
 for(const [x1,y1,x2,y2] of [[0,0,4,2],[4,0,8,2],[0,3,4,5],[4,3,8,5],[2,1,6,5]]){
  const mx=(x1+x2)/2,my=(y1+y2)/2;
  const ref=[at(x1,y1),at(x2,y1),at(x2,y2),at(x1,y2),at(mx,y1),at(x2,my),at(mx,y2),at(x1,my)];
  for(const precision of [false,true]){
   const points=[...(precision?ref:ref.slice(0,4)),at(1,1),at(7,4)],widthMm=(x2-x1)*data.squareMm,heightMm=(y2-y1)*data.squareMm;
   const base=precision?estimatePrecisionRectangleMillimetres(points,widthMm,heightMm,frame):estimateRectangleMillimetres(points,widthMm,heightMm,frame);
   if(base!=null)samples.push({points,frame,config:{mode:'rectangle',widthMm,heightMm,precision,referenceToleranceMm:1},base});
  }
 }
}
const actualTimes=[],baselineTimes=[];
for(const {points,frame,config,base} of samples){
 let start=performance.now(),result=estimateSensitivity(points,frame,config);actualTimes.push(performance.now()-start);
 assert.ok(result);
 if(!result.unstable){assert.ok(result.lowMm<=base&&result.highMm>=base);}
 if(baseline){start=performance.now();const old=baseline(points,frame,config);baselineTimes.push(performance.now()-start);assert.deepEqual(result,old);}
 const bad=points.map(p=>({...p}));bad[0].x=-1;
 assert.equal(estimateSensitivity(bad,frame,config),null);
}
assert.ok(samples.length>=200);
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
console.log(JSON.stringify({source:measured?'licensed OnePlus checkerboard coordinates':'synthetic projective scenes',scenes:data.images.length,scenarios:samples.length,exactBaselineComparisons:baseline?samples.length:0,currentMedianMs:median(actualTimes),baselineMedianMs:baseline?median(baselineTimes):null}));
console.log('Sensitivity scenario, perturbed marks and invalid geometry checks passed.');
