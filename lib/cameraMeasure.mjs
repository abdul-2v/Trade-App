// Coordinates are fractions of the photo width/height, not of its container.
export function fitPhoto(width,height,photoWidth,photoHeight){
  if(![width,height,photoWidth,photoHeight].every(n=>Number.isFinite(n)&&n>0))return null;
  const scale=Math.min(width/photoWidth,height/photoHeight);
  const w=photoWidth*scale,h=photoHeight*scale;
  return {x:(width-w)/2,y:(height-h)/2,w,h};
}
export function photoPoint(x,y,frame){
  if(!frame||!Number.isFinite(x)||!Number.isFinite(y))return null;
  if(x<frame.x||x>frame.x+frame.w||y<frame.y||y>frame.y+frame.h)return null;
  return {x:(x-frame.x)/frame.w,y:(y-frame.y)/frame.h};
}
export function lengthInPhoto(a,b,frame){
  return Math.hypot((a.x-b.x)*frame.w,(a.y-b.y)*frame.h);
}
export function referenceMillimetres(raw,unit){
  const input=String(raw).trim();
  if(!/^\d{1,7}(?:[.,]\d{1,3})?$/.test(input))return null;
  const scale={mm:1,cm:10,m:1000,in:25.4}[unit];
  const value=Number(input.replace(',','.'))*scale;
  return Number.isFinite(value)&&value>=1&&value<=100000?value:null;
}
export function estimateMillimetres(points,reference,frame){
  if(!frame||points.length!==4||!Number.isFinite(reference)||reference<=0)return null;
  const ref=lengthInPhoto(points[0],points[1],frame);
  const target=lengthInPhoto(points[2],points[3],frame);
  return ref>0&&target>0?reference*target/ref:null;
}
