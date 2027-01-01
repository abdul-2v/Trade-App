// Private device-local snapshots. The picker URI can be evicted; never store
// that URI or EXIF as the durable record. Only save when explicitly requested.
import {Platform} from 'react-native';
import {Directory,File,Paths} from 'expo-file-system';
import type {ImagePickerAsset} from 'expo-image-picker';

const safeId=(id:string)=>{if(!/^[A-Za-z0-9_-]{1,120}$/.test(id))throw Error('Invalid saved photo.');return id;};
const ownerSegment=(owner:string)=>{if(!owner||owner.length>200)throw Error('Sign in to save measurements.');return 'u-'+encodeURIComponent(owner);};
const webKey=(owner:string,id:string)=>'tradar.cameraPhoto.v1:'+ownerSegment(owner)+':'+safeId(id);
const nativeDirectory=(owner:string)=>new Directory(Paths.document,'camera-measurements',ownerSegment(owner));
const nativeFile=(owner:string,id:string)=>new File(nativeDirectory(owner),safeId(id)+'.jpg');
export function measurementPhotoUri(owner:string,id:string):string|null{
 try{
  if(Platform.OS==='web'){const value=localStorage.getItem(webKey(owner,id));return value?.startsWith('data:image/jpeg;base64,')?value:null;}
  const file=nativeFile(owner,id);return file.exists&&file.size>0?file.uri:null;
 }catch{return null;}
}
export function deleteMeasurementPhoto(owner:string,id:string){
 if(Platform.OS==='web'){localStorage.removeItem(webKey(owner,id));return;}
 const file=nativeFile(owner,id);if(file.exists)file.delete();
}
export async function persistMeasurementPhoto(owner:string,id:string,photo:ImagePickerAsset){
 safeId(id);ownerSegment(owner);
 if(!photo.uri||!Number.isFinite(photo.width)||!Number.isFinite(photo.height)||photo.width<1||photo.height<1||photo.width*photo.height>60_000_000)throw Error('Choose a valid photo before saving.');
 if(measurementPhotoUri(owner,id))throw Error('This photo is already saved.');
 let derivative:string|undefined,contextRelease:(()=>void)|undefined,imageRelease:(()=>void)|undefined;
 let wrote=false;
 try{
  const {ImageManipulator,SaveFormat}=await import('expo-image-manipulator');
  const limit=Platform.OS==='web'?1280:2400;
  const context=ImageManipulator.manipulate(photo.uri,{maxWidth:limit,maxHeight:limit});
  contextRelease=()=>context.release();
  const rendered=await context.renderAsync();imageRelease=()=>rendered.release();
  const result=await rendered.saveAsync({format:SaveFormat.JPEG,compress:.86,base64:Platform.OS==='web'});
  derivative=result.uri;
  if(!(result.width>0&&result.height>0)||Math.abs((result.width/result.height)/(photo.width/photo.height)-1)>.015)throw Error('The saved photo orientation changed. Please retake it.');
  if(Platform.OS==='web'){
   if(!result.base64||result.base64.length>2_000_000)throw Error('Photo is too large to save on this browser. Try a smaller photo.');
   localStorage.setItem(webKey(owner,id),'data:image/jpeg;base64,'+result.base64);wrote=true;
  }else{
   const source=new File(result.uri);if(!source.exists||source.size<=0||source.size>15*1024*1024)throw Error('The photo could not be prepared for saving.');
   const dir=nativeDirectory(owner);dir.create({intermediates:true,idempotent:true});
   const dest=nativeFile(owner,id);if(dest.exists)throw Error('This photo is already saved.');
   wrote=true;await source.copy(dest);
   if(!dest.exists||dest.size!==source.size)throw Error('The photo could not be saved completely.');
  }
  return {id,width:result.width,height:result.height};
 }catch(e){
  if(wrote)try{deleteMeasurementPhoto(owner,id);}catch{}
  throw e;
 }finally{
  try{imageRelease?.();}catch{}try{contextRelease?.();}catch{}
  if(Platform.OS!=='web'&&derivative&&derivative!==photo.uri)try{const f=new File(derivative);if(f.exists)f.delete();}catch{}
 }
}
