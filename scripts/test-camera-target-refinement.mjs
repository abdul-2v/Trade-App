import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {decode} from 'jpeg-js';
import {luminanceImage,suggestTargetCorner,suggestReferenceCorners} from '../lib/cameraReferenceRefinement.mjs';
import {estimateRectangleMillimetres,fitPhoto} from '../lib/cameraMeasure.mjs';
// Pure synthetic guards: a high-contrast corner, a straight edge, textureless
// image, random texture, geometry/orientation mismatch and bounded displacement.
const width=640,height=480,frame={x:0,y:0,w:320,h:240},corner={x:.5,y:.5};
let seed=43218;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const sample=fn=>({gray:Uint8Array.from({length:width*height},(_,i)=>fn(i%width,Math.floor(i/width))),width,height});
const rectangle=sample((x,y)=>x>=320&&x<530&&y>=240&&y<400?210:55);
const near={x:.5+3/width,y:.5-2/height};
const suggestion=suggestTargetCorner(rectangle,near,frame);
assert.ok(suggestion);assert.ok(Math.hypot((suggestion.point.x-.5)*width,(suggestion.point.y-.5)*height)<2);
assert.equal(suggestTargetCorner(sample((x)=>x>=320?210:55),near,frame),null);
assert.equal(suggestTargetCorner(sample(()=>110),near,frame),null);
assert.equal(suggestTargetCorner(rectangle,{x:.5+30/width,y:.5},frame),null);
assert.equal(suggestTargetCorner(rectangle,near,{...frame,w:240,h:320}),null);
const noise=sample(()=>Math.floor(rng()*256));let falsePositives=0;
for(let i=0;i<120;i++)if(suggestTargetCorner(noise,{x:.15+.7*rng(),y:.15+.7*rng()},frame))falsePositives++;
assert.equal(falsePositives,0,'random texture must not be proposed as a clear corner');
console.log('Target corner guards passed, including 120 random-texture trials.');
const dir=process.env.TRADAR_REFERENCE_IMAGES;
if(!dir){console.log('Optional real-image benchmark: set TRADAR_REFERENCE_IMAGES.');process.exit(0);}
const metadata=JSON.parse(fs.readFileSync(new URL('./fixtures/camera-oneplus-corners.json',import.meta.url),'utf8'));
const q=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
const stats={all:0,accepted:0,raw:[],refined:[],beforePixels:[],afterPixels:[],allBefore:[],allAfter:[],jointBefore:[],jointAfter:[],photos:0};
for(const im of metadata.images){
 const jpeg=decode(fs.readFileSync(path.join(dir,im.source)),{useTArray:true,formatAsRGBA:true,maxResolutionInMP:3,maxMemoryUsageInMB:64,tolerantDecoding:false});
 const image=luminanceImage(jpeg.data,jpeg.width,jpeg.height),disp=fitPhoto(320,320,im.width,im.height),c=im.corners.map(([x,y])=>({x,y})),reference=[c[0],c[8],c[53],c[45]];
 let n=0;
 for(let trial=0;trial<80;trial++){
  const ai=Math.floor(rng()*54),bi=Math.floor(rng()*54),truth=metadata.squareMm*Math.hypot(ai%9-bi%9,Math.floor(ai/9)-Math.floor(bi/9));
  if(truth<52||reference.includes(c[ai])||reference.includes(c[bi]))continue;
  const exact=[c[ai],c[bi]],marks=exact.map(p=>({x:p.x+(rng()*2-1)*2/disp.w,y:p.y+(rng()*2-1)*2/disp.h}));
  const raw=estimateRectangleMillimetres([...reference,...marks],8*metadata.squareMm,5*metadata.squareMm,disp);if(raw===null)continue;
  const detail=marks.map(p=>suggestTargetCorner(image,p,disp)),updated=marks.map((p,i)=>detail[i]?.point||p);
  const refined=estimateRectangleMillimetres([...reference,...updated],8*metadata.squareMm,5*metadata.squareMm,disp);if(refined===null)continue;
  stats.all++;const e1=Math.abs(raw/truth-1)*100,e2=Math.abs(refined/truth-1)*100;stats.allBefore.push(e1);stats.allAfter.push(e2);
  if(detail.some(Boolean)){n++;stats.accepted++;stats.raw.push(e1);stats.refined.push(e2);}
  // An independent combined trial jitters both reference and target marks.
  const referenceMarks=reference.map(p=>({x:p.x+(rng()*2-1)*2/disp.w,y:p.y+(rng()*2-1)*2/disp.h}));
  const refProposal=suggestReferenceCorners(image,referenceMarks,disp);
  const jointRaw=estimateRectangleMillimetres([...referenceMarks,...marks],8*metadata.squareMm,5*metadata.squareMm,disp);
  const jointRefined=estimateRectangleMillimetres([...(refProposal?.corners||referenceMarks),...updated],8*metadata.squareMm,5*metadata.squareMm,disp);
  if(jointRaw!==null&&jointRefined!==null){stats.jointBefore.push(Math.abs(jointRaw/truth-1)*100);stats.jointAfter.push(Math.abs(jointRefined/truth-1)*100);}

  detail.forEach((p,i)=>{if(p){const a=exact[i],px=b=>Math.hypot((a.x-b.x)*jpeg.width,(a.y-b.y)*jpeg.height);stats.beforePixels.push(px(marks[i]));stats.afterPixels.push(px(p.point));}});
 }
 if(n)stats.photos++;
}
const result={photos:stats.photos,trials:stats.all,accepted:stats.accepted,acceptedPointCount:stats.afterPixels.length,medianAllBeforePct:q(stats.allBefore,.5),medianAllAfterPct:q(stats.allAfter,.5),p90AllBeforePct:q(stats.allBefore,.9),p90AllAfterPct:q(stats.allAfter,.9),medianPointBeforePx:q(stats.beforePixels,.5),medianPointAfterPx:q(stats.afterPixels,.5),jointTrials:stats.jointBefore.length,jointMedianBeforePct:q(stats.jointBefore,.5),jointMedianAfterPct:q(stats.jointAfter,.5),jointP90BeforePct:q(stats.jointBefore,.9),jointP90AfterPct:q(stats.jointAfter,.9)};
console.log(JSON.stringify(result));
assert.ok(stats.accepted>=100);
assert.ok(result.medianAllAfterPct<result.medianAllBeforePct*.60);
assert.ok(result.p90AllAfterPct<result.p90AllBeforePct*.8);
assert.ok(result.medianPointAfterPx<result.medianPointBeforePx*.5);
assert.ok(result.jointMedianAfterPct<result.jointMedianBeforePct*.5);assert.ok(result.jointP90AfterPct<result.jointP90BeforePct*.6);
console.log('Optional target proposals reduced measurement error on real planar checkerboard images with simulated tap jitter. Not a hardware accuracy guarantee.');
