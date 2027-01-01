import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {decode} from 'jpeg-js';
import {luminanceImage} from '../lib/cameraReferenceRefinement.mjs';
import {createPhotoPixelCache} from '../lib/cameraPixelCache.mjs';
const dir=process.env.TRADAR_REFERENCE_IMAGES;
if(!dir){console.log('Set TRADAR_REFERENCE_IMAGES to the licensed resized reference-photo files.');process.exit(0);}
const files=fs.readdirSync(dir).filter(f=>/\.jpg$/i.test(f)).sort();
const median=values=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
const now=()=>Number(process.hrtime.bigint())/1e6;
const cold=[],hits=[],uncached=[],cached=[];let reads=0,largest=0;
for(const file of files){
 const bytes=fs.readFileSync(path.join(dir,file));
 const reader=()=>{reads++;const jpeg=decode(bytes,{useTArray:true,formatAsRGBA:true,tolerantDecoding:false,maxResolutionInMP:3,maxMemoryUsageInMB:64});return luminanceImage(jpeg.data,jpeg.width,jpeg.height);};
 // Read once to obtain the photo dimensions outside timed runs.
 const original=reader(),photo={uri:file,width:original.width,height:original.height};
 largest=Math.max(largest,original.gray.byteLength);
 const t=now();for(let i=0;i<3;i++)reader();uncached.push(now()-t);
 const cache=createPhotoPixelCache();const start=now();const value=await cache.read('benchmark-user',photo,reader);cold.push(now()-start);
 const hit=now();for(let i=0;i<2;i++)assert.equal(await cache.read('benchmark-user',photo,reader),value);hits.push((now()-hit)/2);cached.push(now()-start);
 assert.deepEqual(value.gray,original.gray);
 cache.clear();
}
assert(files.length>=10);assert.equal(reads,files.length*5);
console.log(JSON.stringify({photos:files.length,medianColdDecodeMs:median(cold),medianCachedReadMs:median(hits),medianThreeUncachedReadsMs:median(uncached),medianThreeCachedReadsMs:median(cached),maximumGrayBufferBytes:largest,exactGrayBufferMatches:files.length}));
console.log('Controlled Node CPU JPEG/luminance benchmark only; excludes mobile native resize, I/O, interaction and device-specific time.');
