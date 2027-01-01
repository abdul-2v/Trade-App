// User-requested image analysis, entirely local. Lazy imports allow ordinary
// photo measuring to keep working in older custom development builds.
// Never upload the image or keep the generated thumbnail.
import type {ImagePickerAsset} from 'expo-image-picker';
import {File} from 'expo-file-system';
import {luminanceImage} from './cameraReferenceRefinement.mjs';
export async function readReferencePixels(photo:ImagePickerAsset){
 if(!photo.uri||!Number.isFinite(photo.width)||!Number.isFinite(photo.height)||photo.width<64||photo.height<64||photo.width*photo.height>30000000)
  throw Error('Choose a smaller clear photo to refine its reference corners.');
 const [{ImageManipulator,SaveFormat},{decode}]=await Promise.all([import('expo-image-manipulator'),import('jpeg-js')]);
 let derivative:string|undefined;
 let releaseContext:(()=>void)|undefined,releaseImage:(()=>void)|undefined;
 try{
  const context=ImageManipulator.manipulate(photo.uri,{maxWidth:1600,maxHeight:1600});releaseContext=()=>context.release();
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
