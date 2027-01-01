import assert from 'node:assert/strict';
import {photoLensCalibration,photoLensEquivalent,photoLensIdentity,matchingLensIdentity,summarizeLensCalibrations,calibratePhotoLens} from '../lib/cameraMeasure.mjs';
assert.equal(photoLensEquivalent({Exif:{FocalLengthIn35mmFilm:[52,2]}}),26);
assert.equal(photoLensEquivalent({FocalLengthIn35mmFilm:{numerator:52,denominator:2}}),26);
assert.equal(photoLensEquivalent({FocalLengthIn35mmFilm:26,Exif:{FocalLenIn35mmFilm:52}}),null);
assert.match(photoLensCalibration({FocalLengthIn35mmFilm:26,Exif:{FocalLenIn35mmFilm:52}},4000,3000).warning,/inconsistent/);
assert.match(photoLensCalibration({FocalLengthIn35mmFilm:26,DigitalZoomRatio:[2,1]},4000,3000).warning,/Digital zoom/);
assert.deepEqual(photoLensIdentity({Make:'APPLE',Model:'iPhone 15',Exif:{LensModel:'Back Camera',GPSLatitude:1},BodySerialNumber:'PRIVATE'}),{make:'apple',model:'iphone 15',lens:'back camera'});
assert.ok(!matchingLensIdentity({model:'iphone 15'},{model:'iphone 16'}));
const sample=(id,f,identity={make:'apple',model:'iphone 15',lens:'back camera'})=>({captureId:id,focal35:f,aspect:4/3,sideSpread:.01,identity});
assert.equal(summarizeLensCalibrations([sample('a',26.5),sample('b',25.7),sample('c',26.1)]).focal35,26.1);
assert.equal(summarizeLensCalibrations([sample('a',26),sample('a',26)]),null);
assert.equal(summarizeLensCalibrations([sample('a',26),sample('b',28)]),null);
assert.equal(summarizeLensCalibrations([sample('a',26),sample('b',26,{model:'other'})]),null);
assert.equal(summarizeLensCalibrations([sample('a',26),{...sample('b',26),aspect:16/9}]),null);
// Three simulated straight-on photos at different measured distances with
// independent manual range and mark errors. No assumption about real devices.
let rng=197;const rand=()=>((rng=Math.imul(rng,1664525)+1013904223>>>0)/2**32);
const frame={w:400,h:300},lens=26,fpx=500*lens/Math.hypot(36,24),W=297,H=210;
const one=[],series=[];let rejected=0;
for(let n=0;n<500;n++){
 const fits=[];
 for(const [i,range] of [550,700,850].entries()){
  const dx=fpx*W/(2*range)/frame.w,dy=fpx*H/(2*range)/frame.h;
  const corners=[{x:.5-dx,y:.5-dy},{x:.5+dx,y:.5-dy},{x:.5+dx,y:.5+dy},{x:.5-dx,y:.5+dy}].map(p=>({x:p.x+(rand()-.5)/frame.w,y:p.y+(rand()-.5)/frame.h}));
  const fit=calibratePhotoLens(corners,W,H,range*(1+(rand()-.5)*.04),frame);
  if(fit)fits.push({...fit,captureId:String(i),identity:{make:'fixture'}});
 }
 const multi=fits.length===3?summarizeLensCalibrations(fits):null;
 if(!multi){rejected++;continue;}
 one.push(Math.abs(fits[0].focal35/lens-1)*100);series.push(Math.abs(multi.focal35/lens-1)*100);
}
const med=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
assert.ok(one.length>=400&&med(series)<med(one));
console.log('Repeated same-lens calibration (synthetic):',{accepted:one.length,rejected,firstPhotoMedianPct:med(one),threePhotoMedianPct:med(series)});
