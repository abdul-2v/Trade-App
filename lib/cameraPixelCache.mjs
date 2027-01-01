// A one-photo grayscale cache belonging to one mounted measuring screen.
// No photos, EXIF, file handles or derived thumbnails are retained on disk.
// A new selection, orientation change, account change or background clears it.
const MAX_PIXELS=3_000_000;
const valid=image=>image&&image.gray instanceof Uint8Array&&Number.isInteger(image.width)&&Number.isInteger(image.height)&&image.width>=32&&image.height>=32&&image.width*image.height<=MAX_PIXELS&&image.gray.length===image.width*image.height;
export function createPhotoPixelCache(){
 let entry=null,generation=0;
 function clear(){entry=null;generation++;}
 function read(owner,photo,reader,variant='standard'){
  if(!photo||typeof photo.uri!=='string'||!photo.uri||!Number.isFinite(photo.width)||!Number.isFinite(photo.height)||photo.width<64||photo.height<64||photo.width*photo.height>30_000_000)return Promise.reject(Error('A valid photo is required for refinement.'));
  const key=JSON.stringify([owner??null,photo.uri,photo.width,photo.height,variant]);
  if(entry?.key===key)return entry.promise;
  const next={key,promise:null};
  entry=next;
  next.promise=Promise.resolve().then(()=>reader(photo)).then(image=>{
   if(!valid(image))throw Error('Invalid or oversized grayscale refinement image.');
   if(Math.abs((image.width/image.height)/(photo.width/photo.height)-1)>.015)throw Error('Photo orientation changed; retry with the displayed photo.');
   return image;
  }).catch(error=>{if(entry===next)entry=null;throw error;});
  return next.promise;
 }
 return {read,clear,version:()=>generation};
}

