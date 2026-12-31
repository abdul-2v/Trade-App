import assert from 'node:assert/strict';
import fs from 'node:fs';
import {estimateRectangleMillimetres,estimatePrecisionRectangleMillimetres,precisionRectangleMetricTransform,fitPhoto} from '../lib/cameraMeasure.mjs';
const data=JSON.parse(fs.readFileSync(new URL('./fixtures/camera-oneplus-corners.json',import.meta.url),'utf8'));
const f={w:320,h:240},project=(u,v)=>({x:(.15+.45*u+.08*v)/(1+.15*u-.12*v),y:(.25+.04*u+.38*v)/(1+.15*u-.12*v)});
const ref=[[0,0],[1,0],[1,1],[0,1],[.5,0],[1,.5],[.5,1],[0,.5]].map(([u,v])=>project(u,v));
const pts=[...ref,project(.1,.2),project(.8,.7)];
const truth=Math.hypot(.7*210,.5*297);
assert.ok(Math.abs(estimatePrecisionRectangleMillimetres(pts,210,297,f)-truth)<1e-8);
assert.ok(Math.abs(estimatePrecisionRectangleMillimetres(pts,210,297,{w:640,h:480})-truth)<1e-8);
const wrong=pts.map(p=>({...p}));wrong[4].x+=.15;
assert.equal(estimatePrecisionRectangleMillimetres(wrong,210,297,f),null,'reject a misidentified midpoint');
assert.equal(estimatePrecisionRectangleMillimetres(pts.slice(0,9),210,297,f),null);
assert.equal(estimatePrecisionRectangleMillimetres(pts,0,297,f),null);
assert.ok(precisionRectangleMetricTransform(ref,f).maxResidualPx<1e-7);
const pct=(x,p)=>[...x].sort((a,b)=>a-b)[Math.floor((x.length-1)*p)];
function bench(jitter){
 let seed=42715;const rng=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2**32;};
 const errors4=[],errors8=[];let rejected=0,all=0;
 for(const im of data.images){
  const frame=fitPhoto(320,320,im.width,im.height),corners=im.corners.map(([x,y])=>({x,y})),at=(x,y)=>corners[y*9+x];
  for(const [x1,y1,x2,y2] of [[0,0,4,2],[4,0,8,2],[0,3,4,5],[4,3,8,5],[2,1,6,5]]){
   const mx=(x1+x2)/2,my=(y1+y2)/2;
   const r=[at(x1,y1),at(x2,y1),at(x2,y2),at(x1,y2),at(mx,y1),at(x2,my),at(mx,y2),at(x1,my)];
   for(let trial=0;trial<100;trial++){
    const a=Math.floor(rng()*54),b=Math.floor(rng()*54),actual=data.squareMm*Math.hypot(a%9-b%9,Math.floor(a/9)-Math.floor(b/9));
    if(actual<52||r.includes(corners[a])||r.includes(corners[b]))continue;
    const marks=[...r,corners[a],corners[b]].map(q=>({x:q.x+(rng()*2-1)*jitter/frame.w,y:q.y+(rng()*2-1)*jitter/frame.h}));all++;
    const w=(x2-x1)*data.squareMm,h=(y2-y1)*data.squareMm;
    const prev=estimateRectangleMillimetres([...marks.slice(0,4),...marks.slice(8)],w,h,frame),next=estimatePrecisionRectangleMillimetres(marks,w,h,frame);
    if(prev==null||next==null){rejected++;continue;}
    errors4.push(Math.abs(prev/actual-1)*100);errors8.push(Math.abs(next/actual-1)*100);
   }
  }
 }
 const result={photos:data.images.length,jitterLayoutPx:jitter,comparisons:errors4.length,rejected,total:all,median4:pct(errors4,.5),median8:pct(errors8,.5),p90_4:pct(errors4,.9),p90_8:pct(errors8,.9)};
 console.log(JSON.stringify(result));return result;
}
const exact=bench(0),jitter=bench(1),refined=bench(1/3),fine=bench(1/9);
assert.ok(exact.rejected/exact.total<.01);
assert.ok(jitter.rejected/jitter.total<.05);
assert.ok(jitter.median8<jitter.median4*.85);
assert.ok(jitter.p90_8<jitter.p90_4*.9);
assert.ok(refined.median8<refined.median4);
assert.ok(fine.median8<refined.median8);
assert.ok(fine.p90_8<refined.p90_8);
console.log('Eight-point precision fit tested on real OnePlus checkerboard coordinates and simulated mark placement; not physical-device accuracy.');
