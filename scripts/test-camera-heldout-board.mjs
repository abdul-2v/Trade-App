import fs from 'node:fs';import assert from 'node:assert/strict';import {fitCalibratedPlane,calibratedRectangleMeasurement} from '../lib/cameraMetricPose.mjs';import {estimateRectangleMillimetres} from '../lib/cameraMeasure.mjs';
// Real checkerboard feature coordinates, MIT-licensed fixture already in repo.
// Approximate fitted focal selected on 7 training frames; never fit using hold-out.
// This is a close-range board sanity check, not a physical 1–4m measurement test.
const data=JSON.parse(fs.readFileSync(new URL('./fixtures/camera-oneplus-corners.json',import.meta.url),'utf8'));const imgs=data.images.map(im=>({frame:{x:0,y:0,w:600,h:600*im.height/im.width},c:im.corners.map(([x,y])=>({x,y}))}));const train=imgs.filter((_,i)=>i%4===0),test=imgs.filter((_,i)=>i%4!==0);const get=(im,x,y)=>im.c[y*9+x];const ref=im=>[[0,0],[8,0],[8,4],[0,4],[4,0],[8,2],[4,4],[0,2]].map(([x,y])=>get(im,x,y));
const score=f=>train.reduce((s,im)=>{const v=fitCalibratedPlane(ref(im),208,104,im.frame,f);return s+(v?v.rmsResidualPx**2:1000)},0);
let best={f:0,s:Infinity};for(let f=20;f<=40;f+=.5){const s=score(f);if(s<best.s)best={f,s};}console.log('train fitted lens',best,'train frames',train.length,'hold-out',test.length);
let paired=[],rejected=0;for(const im of test){for(const [x,y] of [[0,0],[3,1],[6,3]]){const p=[get(im,x,y),get(im,x+2,y),get(im,x+2,y+2),get(im,x,y+2),get(im,0,1),get(im,7,4)];const gt=Math.hypot(7,3)*26,base=estimateRectangleMillimetres(p,52,52,im.frame),newer=calibratedRectangleMeasurement(p,52,52,im.frame,best.f);if(!base||!newer){rejected++;continue;}paired.push([Math.abs(base/gt-1)*100,Math.abs(newer.mm/gt-1)*100]);}}
const med=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];console.log('actual checkerboard hold-out results',paired.length,'rejected',rejected,'median pct',med(paired.map(p=>p[0])),med(paired.map(p=>p[1]))); 

assert.ok(paired.length>=45);assert.ok(med(paired.map(p=>p[1]))<med(paired.map(p=>p[0])));
