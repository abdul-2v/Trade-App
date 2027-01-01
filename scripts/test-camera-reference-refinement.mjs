import './test-camera-target-crop.mjs';
import assert from 'node:assert/strict';
import {luminanceImage,refineImageCorner,suggestReferenceCorners} from '../lib/cameraReferenceRefinement.mjs';
import {estimateRectangleMillimetres} from '../lib/cameraMeasure.mjs';
import {encode,decode} from 'jpeg-js';
const pct=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
let seed=52106;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
const width=640,height=480,frame={x:0,y:0,w:320,h:240};
function raster(corners,contrast=150,texture=8){
 const gray=new Uint8Array(width*height);
 const p=corners.map(c=>[c.x*width,c.y*height]);
 const edges=p.map((a,i)=>{const b=p[(i+1)%4],x=b[0]-a[0],y=b[1]-a[1],l=Math.hypot(x,y);return [a,x/l,y/l];});
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const d=Math.min(...edges.map(([a,dx,dy])=>dx*(y-a[1])-dy*(x-a[0])));
  const alpha=Math.max(0,Math.min(1,.5+d/1.8));
  gray[y*width+x]=Math.round(Math.max(0,Math.min(255,55+contrast*alpha+texture*(random()*2-1)+10*Math.sin(x/80)+8*Math.cos(y/70))));
 }
 return {gray,width,height};
}
function encodeDecode(image){
 const rgba=new Uint8Array(width*height*4);
 for(let i=0;i<image.gray.length;i++){rgba[4*i]=rgba[4*i+1]=rgba[4*i+2]=image.gray[i];rgba[4*i+3]=255;}
 const compressed=encode({data:rgba,width,height},90).data;
 const decoded=decode(compressed,{useTArray:true,formatAsRGBA:true,maxResolutionInMP:1,maxMemoryUsageInMB:64,tolerantDecoding:false});
 return luminanceImage(decoded.data,decoded.width,decoded.height);
}
let before=[],after=[],cornerBefore=[],cornerAfter=[],accepted=0;
for(let scene=0;scene<100;scene++){
 const g=(random()-.5)*.20,h=(random()-.5)*.20,a=.36+.14*random(),b=(random()-.5)*.13,d=(random()-.5)*.13,e=.30+.14*random();
 const proj=(u,v)=>({x:(.24+a*u+b*v)/(1+g*u+h*v),y:(.22+d*u+e*v)/(1+g*u+h*v)});
 const corners=[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>proj(u,v));
 if(corners.some(p=>p.x<.1||p.x>.9||p.y<.1||p.y>.9)){scene--;continue;}
 const marks=corners.map(c=>({x:c.x+(random()*2-1)*3/frame.w,y:c.y+(random()*2-1)*3/frame.h}));
 let im=raster(corners,100+random()*100,4+random()*12);
 if(scene%10===0)im=encodeDecode(im);
 const candidate=suggestReferenceCorners(im,marks,frame);
 if(!candidate)continue;accepted++;
 const targets=[proj(.1,.2),proj(1.13,.75)],truth=Math.hypot(1.03*210,.55*297);
 if(targets.some(p=>p.x<0||p.x>1||p.y<0||p.y>1))continue;
 const raw=estimateRectangleMillimetres([...marks,...targets],210,297,frame),snap=estimateRectangleMillimetres([...candidate.corners,...targets],210,297,frame);
 if(raw==null||snap==null)continue;
 before.push(Math.abs(raw/truth-1)*100);after.push(Math.abs(snap/truth-1)*100);
 for(let i=0;i<4;i++){cornerBefore.push(Math.hypot((marks[i].x-corners[i].x)*width,(marks[i].y-corners[i].y)*height));cornerAfter.push(Math.hypot((candidate.corners[i].x-corners[i].x)*width,(candidate.corners[i].y-corners[i].y)*height));}
}
const result={scenes:100,accepted,compared:before.length,medianBefore:pct(before,.5),medianAfter:pct(after,.5),p90Before:pct(before,.9),p90After:pct(after,.9),medianCornerBeforePx:pct(cornerBefore,.5),medianCornerAfterPx:pct(cornerAfter,.5)};
console.log(JSON.stringify(result));assert.ok(accepted>=60,'should find high-contrast paper reference corners');assert.ok(result.medianAfter<result.medianBefore*.45);assert.ok(result.p90After<result.p90Before*.65);
const uniform={gray:new Uint8Array(width*height).fill(120),width,height};
const ref=[{x:.25,y:.25},{x:.65,y:.25},{x:.65,y:.65},{x:.25,y:.65}];
assert.equal(suggestReferenceCorners(uniform,ref,frame),null,'no geometry guessed on textureless paper');
assert.equal(suggestReferenceCorners(raster(ref),ref,{...frame,w:240,h:320}),null,'mismatched orientation');
assert.equal(suggestReferenceCorners(raster(ref),[ref[0],ref[2],ref[1],ref[3]],frame),null,'invalid user corner order');
assert.equal(refineImageCorner(uniform,{x:.5,y:.5},10),null);
for(let i=0;i<5;i++){const noisy={gray:new Uint8Array(width*height),width,height};for(let k=0;k<noisy.gray.length;k++)noisy.gray[k]=Math.floor(random()*256);assert.equal(suggestReferenceCorners(noisy,ref,frame),null,'unrelated texture is not a reference rectangle');}
assert.throws(()=>luminanceImage(new Uint8Array(10),640,480));
console.log('Optional local corner proposals: reject weak or invalid evidence, geometric and JPEG fixture improvement verified.');


// A sheet occupying only ~4.5% of a 4m-like preview can retain 88 pixels of
// actual image detail. Require coherent real edges and user confirmation;
// standard refinement must not silently loosen its previous threshold.
const farW=1960,farH=1470,farFrame={x:0,y:0,w:320,h:240},farGray=new Uint8Array(farW*farH).fill(45);
const farX=930,farY=650,farWidth=88,farHeight=124;
for(let y=farY;y<=farY+farHeight;y++)for(let x=farX;x<=farX+farWidth;x++)farGray[y*farW+x]=230;
const farCorners=[[farX,farY],[farX+farWidth,farY],[farX+farWidth,farY+farHeight],[farX,farY+farHeight]].map(([x,y])=>({x:x/farW,y:y/farH}));
const shifts=[[4,3],[-3,4],[-4,-3],[3,-4]];
const farMarks=farCorners.map((p,i)=>({x:p.x+shifts[i][0]/farW,y:p.y+shifts[i][1]/farH}));
const farImage={gray:farGray,width:farW,height:farH};
assert.equal(suggestReferenceCorners(farImage,farMarks,farFrame),null);
const refinedFar=suggestReferenceCorners(farImage,farMarks,farFrame,{longRange:true});
assert.ok(refinedFar);
const error=(list)=>list.reduce((sum,p,i)=>sum+Math.hypot((p.x-farCorners[i].x)*farW,(p.y-farCorners[i].y)*farH),0)/4;
assert.ok(error(refinedFar.corners)<error(farMarks)*.25);
assert.equal(suggestReferenceCorners({...farImage,gray:new Uint8Array(farW*farH).fill(120)},farMarks,farFrame,{longRange:true}),null);
assert.equal(suggestReferenceCorners(farImage,[farMarks[0],farMarks[2],farMarks[1],farMarks[3]],farFrame,{longRange:true}),null);
console.log('Long-range reference refinement: tiny high-resolution sheet recovered; no weak or crossed-mark proposal.');

{
const width=1960,height=1470,frame={w:320,h:240};let seed=818;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
let b=[],a=[],reject=0;
for(let n=0;n<40;n++){
 const angle=(rand()-.5)*.7,c=Math.cos(angle),s=Math.sin(angle),W=42+rand()*90,H=W*1.414,tx=width*(.3+rand()*.4),ty=height*(.3+rand()*.4),pts=[[-W/2,-H/2],[W/2,-H/2],[W/2,H/2],[-W/2,H/2]].map(([x,y])=>[tx+x*c-y*s,ty+x*s+y*c]);
 const gray=new Uint8Array(width*height).fill(48),edges=pts.map((p,i)=>{const q=pts[(i+1)%4],dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy);return [p,dx/l,dy/l];});
 for(let y=Math.floor(ty-H);y<Math.ceil(ty+H);y++)for(let x=Math.floor(tx-H);x<Math.ceil(tx+H);x++){
  const d=Math.min(...edges.map(([p,dx,dy])=>dx*(y-p[1])-dy*(x-p[0])));gray[y*width+x]=Math.round(48+180*Math.max(0,Math.min(1,.5+d/1.8))+(rand()-.5)*8);
 }
 const truePts=pts.map(([x,y])=>({x:x/width,y:y/height})),marks=truePts.map(p=>({x:p.x+(rand()-.5)*10/width,y:p.y+(rand()-.5)*10/height})),candidate=suggestReferenceCorners({gray,width,height},marks,frame,{longRange:true});if(!candidate){reject++;continue;}
 const e=list=>list.reduce((sum,p,i)=>sum+Math.hypot((p.x-truePts[i].x)*width,(p.y-truePts[i].y)*height),0)/4;b.push(e(marks));a.push(e(candidate.corners));
}
const med=x=>x.sort((a,b)=>a-b)[Math.floor(x.length/2)];console.log("Synthetic distant-corner benchmark", {accepted:b.length,reject,before:med(b),after:med(a)});assert.ok(b.length>=30&&med(a)<med(b)*.25);
}
