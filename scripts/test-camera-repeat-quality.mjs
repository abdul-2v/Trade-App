import './test-camera-long-range.mjs';
import assert from 'node:assert/strict';
import {estimateSensitivity,estimateCameraMillimetres,photoLensEquivalent,photoPoint,estimateRectangleMillimetres} from '../lib/cameraMeasure.mjs';
import {repeatMeasurementSummary,appendMeasurements,readMeasurements} from '../lib/cameraMeasureRecords.mjs';
const frame={x:0,y:0,w:480,h:360};
assert.equal(photoPoint(0,0,{x:0,y:0,w:0,h:1}),null);
assert.equal(photoLensEquivalent({Exif:{FocalLengthIn35mmFilm:'52/2'}}),26);
assert.equal(estimateCameraMillimetres([{x:.5,y:.5},{x:.5001,y:.5}],frame,{mode:'quick',distanceMm:2000,focal35:26}),null);
assert.equal(estimateCameraMillimetres([{x:.02,y:.5},{x:.98,y:.5}],frame,{mode:'quick',distanceMm:50000,focal35:8}),null);
const points=[{x:.25,y:.25},{x:.55,y:.25},{x:.55,y:.65},{x:.25,y:.65},{x:.2,y:.4},{x:.7,y:.4}];
const normal={mode:'rectangle',widthMm:210,heightMm:297};
const centre=estimateRectangleMillimetres(points,210,297,frame),baseline=estimateSensitivity(points,frame,normal),withTolerance=estimateSensitivity(points,frame,{...normal,referenceToleranceMm:3});
assert.ok(!baseline.unstable&&!withTolerance.unstable);
assert.ok(withTolerance.lowMm<baseline.lowMm&&withTolerance.highMm>baseline.highMm);
assert.ok(withTolerance.lowMm<centre&&withTolerance.highMm>centre);
assert.equal(estimateSensitivity(points,frame,{...normal,referenceToleranceMm:300}),null);
const base={name:'Same span',unit:'cm',method:'reference',createdAt:'2027-01-01T03:25:00Z'};
const r=[{...base,id:'one',mm:500},{...base,id:'two',mm:515},{...base,id:'three',mm:505,method:'live'}];
const summary=repeatMeasurementSummary(r);
assert.equal(summary.medianMm,505);assert.equal(summary.spreadMm,15);assert.deepEqual(summary.methods,['reference','live']);
assert.equal(repeatMeasurementSummary(r.slice(0,2)).medianMm,507.5);
assert.equal(repeatMeasurementSummary([r[0],r[0]]),null);
assert.equal(repeatMeasurementSummary([r[0],{...r[1],method:'repeat'}]),null);
const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
appendMeasurements(storage,'a',r);
assert.throws(()=>appendMeasurements(storage,'a',[r[0]]));
assert.throws(()=>appendMeasurements(storage,'a',[{...r[0],id:'far',mm:100001}]));
assert.equal(readMeasurements(storage,'a').length,3);
assert.equal(readMeasurements(storage,'b').length,0);
console.log('Camera quality: reference-size sensitivity, valid geometry bounds, explicit repeat median and history isolation passed.');

const samePhoto=repeatMeasurementSummary([{...r[0],captureGroup:'session-one'},{...r[1],captureGroup:'session-one'},r[2]]);assert.equal(samePhoto.samePhotoReadings,1);assert.equal(samePhoto.unknownCaptureCount,1);
assert.throws(()=>appendMeasurements(storage,'a',[{...r[0],id:'bad-photo-id',captureGroup:'file:///private/photo.jpg'}]));


// Existing numeric-only records still load; marked images carry normalized
// geometry, not an arbitrary path, a remote URI or raw image bytes.
const annotated={...r[0],id:'photo-record',photo:{id:'measure-123',width:1200,height:800,points:[{x:.1,y:.2},{x:.9,y:.2}],referenceCount:0,lines:[[0,1]]}};
appendMeasurements(storage,'a',[annotated]);
assert.deepEqual(readMeasurements(storage,'a')[0].photo,annotated.photo);
assert.equal(readMeasurements(storage,'b').length,0);
for(const invalid of [{...annotated.photo,id:'../secret'},{...annotated.photo,points:[{x:-.1,y:0},{x:.3,y:.3}]},{...annotated.photo,lines:[[0,2]]}]){
 assert.throws(()=>appendMeasurements(storage,'a',[{...annotated,id:'invalid',photo:invalid}]));
}
