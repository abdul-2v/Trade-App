import {decimalValue,lengthInPhoto} from './cameraMeasure.mjs';
// The key lives only in the active tool session. It must never be saved
// with a numeric measurement (it contains the ephemeral photo identity).
const validPoint=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
export function referenceCheckKey({photoId,photoWidth,photoHeight,points,referenceCount,widthMm,heightMm,precision}){
 if(typeof photoId!=='string'||!photoId||![photoWidth,photoHeight,widthMm,heightMm].every(v=>Number.isFinite(v)&&v>0)||![4,8].includes(referenceCount)||!Array.isArray(points)||points.length<referenceCount||!points.slice(0,referenceCount).every(validPoint))return '';
 return JSON.stringify([photoId,photoWidth,photoHeight,widthMm,heightMm,Boolean(precision),points.slice(0,referenceCount).map(p=>[p.x,p.y])]);
}
export function referenceCheckEligible(points,count,frame){
 if(!frame||!Array.isArray(points)||![4,8].includes(count)||points.length!==count+2||!points.every(validPoint)||![frame.w,frame.h].every(x=>Number.isFinite(x)&&x>0))return false;
 const reference=points.slice(0,count),targets=points.slice(count);
 const threshold=Math.max(4,Math.min(frame.w,frame.h)*.015);
 // A tautological measurement of the very marks that calibrated scale
 // isn't a useful independent check. Require two different endpoints.
 return targets.every(p=>reference.every(r=>lengthInPhoto(p,r,frame)>=threshold));
}
export function referenceCheckSummary(estimatedMm,known,tolerance=''){
 if(!Number.isFinite(estimatedMm)||estimatedMm<=0||estimatedMm>100000)return null;
 const knownMm=decimalValue(known,1,100000);
 if(knownMm===null)return null;
 const hasTolerance=String(tolerance??'').trim()!=='',toleranceMm=hasTolerance?decimalValue(tolerance,0,knownMm/4):null;
 if(hasTolerance&&toleranceMm===null)return null;
 const differenceMm=estimatedMm-knownMm,absoluteMm=Math.abs(differenceMm),percent=absoluteMm/knownMm*100;
 return {estimatedMm,knownMm,differenceMm,absoluteMm,percent,toleranceMm,withinTolerance:toleranceMm===null?null:absoluteMm<=toleranceMm};
}
export function referenceCheckText(check){
 if(!check)return '';
 const num=n=>n.toLocaleString('en-GB',{maximumFractionDigits:2});
 const sign=check.differenceMm>0?'+':'';
 return 'Known check span '+num(check.knownMm)+' mm; estimated '+num(check.estimatedMm)+' mm; difference '+sign+num(check.differenceMm)+' mm ('+num(check.percent)+'%).'+(check.toleranceMm===null?' No acceptable difference entered.':' '+(check.withinTolerance?'Within':'Outside')+' entered ±'+num(check.toleranceMm)+' mm tolerance.'+(check.withinTolerance?'':' Retake the photo or check physically before relying on this reference.'))+' This check applies only to that span, not guaranteed accuracy elsewhere.';
}
