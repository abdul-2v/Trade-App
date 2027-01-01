import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const bytes=new Map(),dirs=new Set(),storage=new Map();
let platform={OS:'ios'},failCopy=false,failOrientation=false,saveBase64=false;
class Directory{constructor(...paths){this.uri=paths.map(p=>typeof p==='string'?p:p.uri).join('/');}create(){dirs.add(this.uri);}}
class File{
 constructor(...paths){this.uri=paths.map(p=>typeof p==='string'?p:p.uri).join('/');}
 get exists(){return bytes.has(this.uri);}get size(){return bytes.get(this.uri)?.length??0;}
 async copy(dest){assert.ok(dirs.has(dest.uri.slice(0,dest.uri.lastIndexOf('/'))));bytes.set(dest.uri,bytes.get(this.uri));if(failCopy)throw Error('copy failed');}
 delete(){bytes.delete(this.uri);}
}
const modules={'react-native':{Platform:platform},'expo-file-system':{Directory,File,Paths:{document:'file:///document'}},'expo-image-manipulator':{
 SaveFormat:{JPEG:'jpeg'},ImageManipulator:{manipulate(uri,options){assert.ok(uri.startsWith('file://'));assert.ok(options.maxWidth>0);return {release(){},async renderAsync(){return {release(){},async saveAsync(options){saveBase64=options.base64;bytes.set('file:///cache/prepared.jpg','12345');return {uri:'file:///cache/prepared.jpg',width:1200,height:failOrientation?1200:800,base64:options.base64?'YWJj':undefined};}};}};}}}};
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}});
const {outputText}=ts.transpileModule(fs.readFileSync(new URL('../lib/cameraMeasurePhoto.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});
const exports={};new Function('exports','require',outputText)(exports,name=>{assert.ok(modules[name],name);return modules[name];});
const {persistMeasurementPhoto,measurementPhotoUri,deleteMeasurementPhoto,cleanupLiveMeasurementScreenshot}=exports;
const asset={uri:'file:///cache/original.jpg',width:3000,height:2000};
bytes.set(asset.uri,'original');
const result=await persistMeasurementPhoto('owner-a','one',asset);
assert.deepEqual(result,{id:'one',width:1200,height:800});
assert.equal(measurementPhotoUri('owner-a','one'),'file:///document/camera-measurements/u-owner-a/one.jpg');
assert.equal(measurementPhotoUri('owner-b','one'),null);
assert.ok(bytes.has(asset.uri));assert.ok(!bytes.has('file:///cache/prepared.jpg'));
await assert.rejects(()=>persistMeasurementPhoto('owner-a','one',asset));
assert.ok(measurementPhotoUri('owner-a','one'));
failCopy=true;await assert.rejects(()=>persistMeasurementPhoto('owner-a','two',asset));assert.equal(measurementPhotoUri('owner-a','two'),null);failCopy=false;
failOrientation=true;await assert.rejects(()=>persistMeasurementPhoto('owner-a','three',asset));assert.equal(measurementPhotoUri('owner-a','three'),null);failOrientation=false;
await assert.rejects(()=>persistMeasurementPhoto('owner-a','../unsafe',asset));
deleteMeasurementPhoto('owner-a','one');assert.equal(measurementPhotoUri('owner-a','one'),null);
bytes.set('file:///cache/tradar-live-123.jpg','123');cleanupLiveMeasurementScreenshot('file:///cache/tradar-live-123.jpg','tradar-live-123');assert.ok(!bytes.has('file:///cache/tradar-live-123.jpg'));
cleanupLiveMeasurementScreenshot(asset.uri,'tradar-live-123');assert.ok(bytes.has(asset.uri));
platform.OS='web';
await persistMeasurementPhoto('owner-a','web-one',asset);assert.equal(saveBase64,true);assert.equal(measurementPhotoUri('owner-a','web-one'),'data:image/jpeg;base64,YWJj');assert.equal(measurementPhotoUri('owner-b','web-one'),null);deleteMeasurementPhoto('owner-a','web-one');assert.equal(measurementPhotoUri('owner-a','web-one'),null);
console.log('Camera photo storage: native durable copy, rollback, account isolation, deletion, screenshot cleanup and web fallback passed.');
