import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {decode} from 'jpeg-js';
import {luminanceImage,suggestReferenceCorners} from '../lib/cameraReferenceRefinement.mjs';
import {estimateRectangleMillimetres,fitPhoto} from '../lib/cameraMeasure.mjs';
// Optional reproducible raw-image benchmark. Licensed source at the pinned
// commit in camera-oneplus-corners.json; images are not bundled in the app.
const dir=process.env.TRADAR_REFERENCE_IMAGES;
if(!dir){console.log('Set TRADAR_REFERENCE_IMAGES to the licensed 1600px OnePlus reference images for the full raw-image benchmark.');process.exit(0);}
const metadata=JSON.parse(fs.readFileSync(new URL('./fixtures/camera-oneplus-corners.json',import.meta.url),'utf8'));
const pct=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
let seed=55123;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const stats={trials:0,accepted:0,raw:[],refined:[],rawCorner:[],refinedCorner:[],fullRaw:[],fullNext:[],photos:0};
for(const im of metadata.images){
 const jpeg=decode(fs.readFileSync(path.join(dir,im.source)),{useTArray:true,formatAsRGBA:true,maxResolutionInMP:3,maxMemoryUsageInMB:64,tolerantDecoding:false});
 const image=luminanceImage(jpeg.data,jpeg.width,jpeg.height),frame=fitPhoto(320,320,im.width,im.height),c=im.corners.map(([x,y])=>({x,y})),at=(x,y)=>c[y*9+x];
 let count=0;
 for(const [x1,y1,x2,y2] of [[0,0,8,5],[0,0,6,5],[2,0,8,5],[0,0,8,4],[0,1,8,5]]){
  const reference=[at(x1,y1),at(x2,y1),at(x2,y2),at(x1,y2)],w=(x2-x1)*metadata.squareMm,h=(y2-y1)*metadata.squareMm;
  for(let trial=0;trial<20;trial++){
   const a=Math.floor(rng()*54),b=Math.floor(rng()*54),truth=metadata.squareMm*Math.hypot(a%9-b%9,Math.floor(a/9)-Math.floor(b/9));
   if(truth<52||reference.includes(c[a])||reference.includes(c[b]))continue;
   const marks=reference.map(q=>({x:q.x+(rng()*2-1)*2/frame.w,y:q.y+(rng()*2-1)*2/frame.h}));
   const original=estimateRectangleMillimetres([...marks,c[a],c[b]],w,h,frame);if(original==null)continue;
   stats.trials++;
   const rawError=Math.abs(original/truth-1)*100;stats.fullRaw.push(rawError);
   const proposal=suggestReferenceCorners(image,marks,frame);
   if(!proposal){stats.fullNext.push(rawError);continue;}
   const refined=estimateRectangleMillimetres([...proposal.corners,c[a],c[b]],w,h,frame);if(refined==null){stats.fullNext.push(rawError);continue;}
   stats.accepted++;count++;stats.raw.push(rawError);const error=Math.abs(refined/truth-1)*100;stats.refined.push(error);stats.fullNext.push(error);
   for(let i=0;i<4;i++){
    stats.rawCorner.push(Math.hypot((marks[i].x-reference[i].x)*jpeg.width,(marks[i].y-reference[i].y)*jpeg.height));
    stats.refinedCorner.push(Math.hypot((proposal.corners[i].x-reference[i].x)*jpeg.width,(proposal.corners[i].y-reference[i].y)*jpeg.height));
   }
  }
 }
 if(count)stats.photos++;
}
const result={photos:metadata.images.length,photosWithAcceptedProposals:stats.photos,trials:stats.trials,accepted:stats.accepted,medianAllBeforePct:pct(stats.fullRaw,.5),medianAllAfterPct:pct(stats.fullNext,.5),p90AllBeforePct:pct(stats.fullRaw,.9),p90AllAfterPct:pct(stats.fullNext,.9),medianAcceptedBeforePct:pct(stats.raw,.5),medianAcceptedAfterPct:pct(stats.refined,.5),p90AcceptedBeforePct:pct(stats.raw,.9),p90AcceptedAfterPct:pct(stats.refined,.9),medianCornerBeforePx:pct(stats.rawCorner,.5),medianCornerAfterPx:pct(stats.refinedCorner,.5)};
console.log(JSON.stringify(result));
assert.ok(stats.accepted>=100);
assert.ok(result.medianAcceptedAfterPct<result.medianAcceptedBeforePct*.5);
assert.ok(result.p90AcceptedAfterPct<result.p90AcceptedBeforePct*.7);
assert.ok(result.medianAllAfterPct<result.medianAllBeforePct);
console.log('Raw OnePlus images and synthetic placement jitter: accepted corner proposals substantially reduced measured planar error; rejected proposals keep original marks. Not a physical-device accuracy claim.');
