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
