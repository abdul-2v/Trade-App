import assert from 'node:assert/strict';
import {targetRefinementCrop,suggestTargetCornerInCrop} from '../lib/cameraReferenceRefinement.mjs';
const frame={w:320,h:240},W=3200,H=2400,range=4000;
let seed=127;const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
const med=v=>v.sort((a,b)=>a-b)[Math.floor(v.length/2)];
let before=[],after=[],accepted=0;
for(let n=0;n<80;n++){
 const x=W*(.2+rand()*.6),y=H*(.2+rand()*.6),angle=(rand()-.5)*.8,c=Math.cos(angle),s=Math.sin(angle);
 const mark={x:(x+(rand()-.5)*30)/W,y:(y+(rand()-.5)*30)/H};
 const crop=targetRefinementCrop(W,H,mark,frame);assert.ok(crop);
 const gray=new Uint8Array(crop.width*crop.height);
 for(let j=0;j<crop.height;j++)for(let i=0;i<crop.width;i++){
  const dx=i+crop.originX-x,dy=j+crop.originY-y,lx=dx*c+dy*s,ly=-dx*s+dy*c;
  const alpha=Math.max(0,Math.min(1,.5+Math.min(lx,ly)/1.8));
  gray[j*crop.width+i]=Math.round(45+180*alpha+(rand()-.5)*8);
 }
 const proposal=suggestTargetCornerInCrop({gray,width:crop.width,height:crop.height},crop,W,H,mark,frame);
 if(!proposal)continue;accepted++;
 before.push(Math.hypot(mark.x*W-x,mark.y*H-y));
 after.push(Math.hypot(proposal.point.x*W-x,proposal.point.y*H-y));
 assert.ok(proposal.displacementPx<=3.1);
}
assert.ok(accepted>=60);
assert.ok(med(after)<med(before)*.2);
const m={x:.5,y:.5},crop=targetRefinementCrop(W,H,m,frame),uniform={gray:new Uint8Array(crop.width*crop.height).fill(120),width:crop.width,height:crop.height};
assert.equal(suggestTargetCornerInCrop(uniform,crop,W,H,m,frame),null);
assert.equal(suggestTargetCornerInCrop(uniform,{...crop,originX:crop.originX+1},W,H,m,frame),null);
assert.equal(targetRefinementCrop(W,H,m,{w:240,h:320}),null);
assert.equal(targetRefinementCrop(W,H,{x:.005,y:.005},frame),null);
assert.equal(targetRefinementCrop(6000,4000,m,frame),null);
console.log('Synthetic far-target crop marking benchmark (not device distance accuracy):',JSON.stringify({range,accepted,declined:80-accepted,beforePx:med(before),afterPx:med(after)}));
