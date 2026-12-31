import assert from 'node:assert/strict';
import fs from 'node:fs';
import {estimateMillimetres,estimateRectangleMillimetres,fitPhoto} from '../lib/cameraMeasure.mjs';

// Primary research dataset: 25 OnePlus X photographs of a flat checkerboard
// with nominal 26mm grid spacing documented by José Henrique Brito (MIT).
// Only detected normalized corner coordinates are bundled. The photographs
// are not redistributed and the app does not use OpenCV at runtime.
const data=JSON.parse(fs.readFileSync(new URL('./fixtures/camera-oneplus-corners.json',import.meta.url),'utf8'));
assert.equal(data.images.length,25);
assert.equal(data.squareMm,26);
const pct=(values,p)=>[...values].sort((a,b)=>a-b)[Math.floor((values.length-1)*p)];
const compare=(jitter=0)=>{
 let seed=20261231;
 const rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32;};
 const old=[],next=[],oldMm=[],nextMm=[],large=[],small=[],perPhoto=[];
 let invalid=0,total=0;
 for(const im of data.images){
  const frame=fitPhoto(320,320,im.width,im.height);
  const corners=im.corners.map(([x,y])=>({x,y})),at=(x,y)=>corners[y*9+x];
  assert.equal(corners.length,54);
  const photoOld=[],photoNew=[];
  for(const [x1,y1,x2,y2] of [[0,0,3,2],[5,0,8,2],[0,3,3,5],[5,3,8,5],[2,1,6,4]]){
   const reference=[at(x1,y1),at(x2,y1),at(x2,y2),at(x1,y2)];
   const w=(x2-x1)*data.squareMm,h=(y2-y1)*data.squareMm;
   for(let a=0;a<54;a++)for(let b=a+1;b<54;b++){
    const truth=data.squareMm*Math.hypot(a%9-b%9,Math.floor(a/9)-Math.floor(b/9));
    if(truth<52||reference.includes(corners[a])||reference.includes(corners[b]))continue;
    total++;
    // The same reference and target marks are used by both algorithms.
    const pts=[...reference,corners[a],corners[b]].map(q=>({x:q.x+(rng()*2-1)*jitter/frame.w,y:q.y+(rng()*2-1)*jitter/frame.h}));
    const simple=estimateMillimetres([pts[0],pts[1],pts[4],pts[5]],w,frame);
    const corrected=estimateRectangleMillimetres(pts,w,h,frame);
    if(simple==null||corrected==null){invalid++;continue;}
    const before=Math.abs(simple-truth),after=Math.abs(corrected-truth);
    oldMm.push(before);nextMm.push(after);
    old.push(before/truth*100);next.push(after/truth*100);
    photoOld.push(before/truth*100);photoNew.push(after/truth*100);
    (x1===2?large:small).push(after/truth*100);
   }
  }
  perPhoto.push(pct(photoNew,.5)<pct(photoOld,.5));
 }
 assert.equal(total,134400);
 assert.equal(next.length+invalid,total);
 const result={photos:data.images.length,correlatedPairs:next.length,invalid,jitterLayoutPx:jitter,oldMedianPct:pct(old,.5),newMedianPct:pct(next,.5),oldP90Pct:pct(old,.9),newP90Pct:pct(next,.9),oldMedianMm:pct(oldMm,.5),newMedianMm:pct(nextMm,.5),oldP90Mm:pct(oldMm,.9),newP90Mm:pct(nextMm,.9),largeRefMedianPct:pct(large,.5),smallRefMedianPct:pct(small,.5),photosImproved:perPhoto.filter(Boolean).length};
 console.log(JSON.stringify(result,(_key,value)=>typeof value==='number'?Math.round(value*1000)/1000:value));
 return result;
};
const exact=compare(0),rough=compare(1),refined=compare(1/3);
assert.equal(exact.invalid,0);
assert.equal(exact.photosImproved,25);
assert.ok(exact.newMedianPct<exact.oldMedianPct*.1);
assert.ok(rough.newMedianPct<rough.oldMedianPct*.4);
assert.ok(refined.newMedianPct<rough.newMedianPct*.6);
assert.ok(refined.newP90Pct<rough.newP90Pct);
assert.ok(rough.largeRefMedianPct<rough.smallRefMedianPct);
console.log('OnePlus X phone-image regression passed; controlled planar board and synthetic placement jitter, not user-device field accuracy.');
