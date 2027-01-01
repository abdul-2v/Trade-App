import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {encode,decode} from 'jpeg-js';
import {luminanceImage} from '../lib/cameraReferenceRefinement.mjs';
const bytes=encode({width:80,height:64,data:new Uint8Array(80*64*4).fill(170)},95).data;
let options,deleted=[],released=0,outputUri='file://derived.jpg',fail=false;
class File{constructor(uri){this.uri=uri;this.size=bytes.length;this.exists=true;}async bytes(){if(fail)throw Error('mock read fail');return bytes;}delete(){deleted.push(this.uri);}}
const modules={'expo-image-manipulator':{ImageManipulator:{manipulate(uri,opts){assert.equal(uri,'file://original.jpg');options=opts;return {release(){released++;},async renderAsync(){return {release(){released++;},async saveAsync(opts){assert.equal(opts.format,'jpeg');return {uri:outputUri};}}}};}},SaveFormat:{JPEG:'jpeg'}},'expo-file-system':{File},'jpeg-js':{decode},'./cameraReferenceRefinement.mjs':{luminanceImage}};
const {outputText}=ts.transpileModule(fs.readFileSync(new URL('../lib/cameraPhotoPixels.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}});
const exp={};new Function('exports','require',outputText)(exp,name=>{assert.ok(modules[name],name);return modules[name];});
const image=await exp.readReferencePixels({uri:'file://original.jpg',width:800,height:640});
assert.equal(image.width,80);assert.deepEqual(options,{maxWidth:1600,maxHeight:1600});assert.deepEqual(deleted,['file://derived.jpg']);assert.equal(released,2);
fail=true;await assert.rejects(exp.readReferencePixels({uri:'file://original.jpg',width:800,height:640}));assert.equal(deleted.length,2);assert.equal(released,4);
fail=false;outputUri='file://original.jpg';await exp.readReferencePixels({uri:'file://original.jpg',width:800,height:640});assert.equal(deleted.length,2,'never delete original image');
await assert.rejects(exp.readReferencePixels({uri:'file://original.jpg',width:640,height:800}),/orientation/);
await assert.rejects(exp.readReferencePixels({uri:'file://original.jpg',width:10000,height:10000}),/smaller/);
console.log('Local photo preparation: bounded native resize, JPEG decoding, dimension guard, derivative cleanup, original preserved.');
