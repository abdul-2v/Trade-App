// User-requested image analysis, entirely local. Lazy imports allow ordinary
// photo measuring to keep working in older custom development builds.
// Never upload the image or keep the generated thumbnail.
import type {ImagePickerAsset} from 'expo-image-picker';
import {File} from 'expo-file-system';
import {luminanceImage,targetRefinementCrop,suggestTargetCornerInCrop} from './cameraReferenceRefinement.mjs';
export async function readReferencePixels(photo:ImagePickerAsset,highDetail=false){
 if(!photo.uri||!Number.isFinite(photo.width)||!Number.isFinite(photo.height)||photo.width<64||photo.height<64||photo.width*photo.height>30000000)
  throw Error('Choose a smaller clear photo to refine its reference corners.');
 const [{ImageManipulator,SaveFormat},{decode}]=await Promise.all([import('expo-image-manipulator'),import('jpeg-js')]);
 let derivative:string|undefined;
 let releaseContext:(()=>void)|undefined,releaseImage:(()=>void)|undefined;
 try{
  // Keep grayscale below the existing 3 megapixel memory cap. Long-range
  // detail uses available pixel budget rather than upscaling or retaining EXIF.
  const ratio=Math.min(1,2200/Math.max(photo.width,photo.height),Math.sqrt(2950000/(photo.width*photo.height)));
  const options=highDetail?{maxWidth:Math.max(32,Math.floor(photo.width*ratio)),maxHeight:Math.max(32,Math.floor(photo.height*ratio))}:{maxWidth:1600,maxHeight:1600};
  const context=ImageManipulator.manipulate(photo.uri,options);releaseContext=()=>context.release();
  const rendered=await context.renderAsync();releaseImage=()=>rendered.release();
  const result=await rendered.saveAsync({format:SaveFormat.JPEG,compress:1});
  derivative=result.uri;
  const f=new File(result.uri);
  if(!f.size||f.size>12*1024*1024)throw Error('This photo could not be safely prepared for refinement.');
  const bytes=await f.bytes();
  const jpeg=decode(bytes,{useTArray:true,formatAsRGBA:true,tolerantDecoding:false,maxResolutionInMP:3,maxMemoryUsageInMB:64});
  if(Math.abs((jpeg.width/jpeg.height)/(photo.width/photo.height)-1)>.015)throw Error('Photo orientation or dimensions changed; refine the points manually.');
  return luminanceImage(jpeg.data,jpeg.width,jpeg.height);
 }finally{
  try{releaseImage?.();}catch{}try{releaseContext?.();}catch{}
  if(derivative&&derivative!==photo.uri)try{const file=new File(derivative);if(file.exists)file.delete();}catch{/* private cache cleanup best effort */}
 }
}



// Decode a bounded higher-resolution source, then analyse only a small local
// crop. No cropped image is used for measuring scale or retained afterwards.
export async function readHighDetailTarget(photo:ImagePickerAsset,mark:{x:number;y:number},frame:{w:number;h:number}){
 if(!photo.uri||!Number.isFinite(photo.width)||!Number.isFinite(photo.height)||photo.width<128||photo.height<128||photo.width*photo.height>30000000)return undefined;
 const [{ImageManipulator,SaveFormat},{decode}]=await Promise.all([import('expo-image-manipulator'),import('jpeg-js')]);
 const ratio=Math.min(1,3600/Math.max(photo.width,photo.height),Math.sqrt(8000000/(photo.width*photo.height)));
 let derivative:string|undefined;
 let releaseSource:(()=>void)|undefined,releaseOriginal:(()=>void)|undefined,releaseCrop:(()=>void)|undefined,releaseResult:(()=>void)|undefined;
 try{
  const context=ImageManipulator.manipulate(photo.uri,{maxWidth:Math.floor(photo.width*ratio),maxHeight:Math.floor(photo.height*ratio)});
  releaseSource=()=>context.release();
  const original=await context.renderAsync();releaseOriginal=()=>original.release();
  const width=original.width,height=original.height;
  if(width*height>8100000||Math.abs((width/height)/(photo.width/photo.height)-1)>.015)return undefined;
  const crop=targetRefinementCrop(width,height,mark,frame);if(!crop)return undefined;
  const cropContext=ImageManipulator.manipulate(original);releaseCrop=()=>cropContext.release();
  const rendered=await cropContext.crop(crop).renderAsync();releaseResult=()=>rendered.release();
  if(rendered.width!==crop.width||rendered.height!==crop.height)return undefined;
  const result=await rendered.saveAsync({format:SaveFormat.JPEG,compress:1});derivative=result.uri;
  const file=new File(result.uri);
  if(!file.size||file.size>1024*1024)return undefined;
  const jpeg=decode(await file.bytes(),{useTArray:true,formatAsRGBA:true,tolerantDecoding:false,maxResolutionInMP:1,maxMemoryUsageInMB:16});
  if(jpeg.width!==crop.width||jpeg.height!==crop.height)return undefined;
  return suggestTargetCornerInCrop(luminanceImage(jpeg.data,jpeg.width,jpeg.height),crop,width,height,mark,frame);
 }finally{
  try{releaseResult?.();}catch{}try{releaseCrop?.();}catch{}try{releaseOriginal?.();}catch{}try{releaseSource?.();}catch{}
  if(derivative&&derivative!==photo.uri)try{const file=new File(derivative);if(file.exists)file.delete();}catch{}
 }
}
