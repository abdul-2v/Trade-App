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


// 35 mm equivalent is a diagonal field-of-view specification. Never substitute
// the physical focal length (which requires the camera sensor dimensions).
export function photoLensEquivalent(exif){
  for(const group of [exif,exif?.Exif,exif?.['{Exif}']]){
    for(const key of ['FocalLengthIn35mmFilm','FocalLengthIn35mmFormat','FocalLengthIn35mmEquivalent']){
      const raw=group?.[key];
      const f=typeof raw==='string'||typeof raw==='number'?Number(raw):NaN;
      if(Number.isFinite(f)&&f>=8&&f<=300)return f;
    }
  }
  return null;
}
export function decimalValue(raw,min,max){
  const str=String(raw).trim().replace(',','.');
  if(!/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(str))return null;
  const n=Number(str);
  return Number.isFinite(n)&&n>=min&&n<=max?n:null;
}
// Camera-space rays (right, down, forward). Intersect each with an explicitly
// calibrated plane. Depth is along the central ray, not distance to either mark.
export function estimateCameraMillimetres(points,frame,calibration){
  if(!frame||points.length!==2||!calibration)return null;
  const {w,h}=frame;
  const {mode,focal35,distanceMm,yaw=0,pitch=0,heightMm,downAngle}=calibration;
  if(![w,h,focal35].every(v=>Number.isFinite(v)&&v>0)||focal35<8||focal35>300)return null;
  const f=Math.hypot(w,h)*focal35/Math.hypot(36,24);
  const rad=v=>v*Math.PI/180;
  let normal,constant;
  if(mode==='floor'){
    if(!Number.isFinite(heightMm)||heightMm<100||heightMm>10000||!Number.isFinite(downAngle)||downAngle<5||downAngle>90)return null;
    normal=[0,Math.cos(rad(downAngle)),Math.sin(rad(downAngle))];constant=heightMm;
  }else if(mode==='quick'){
    if(!Number.isFinite(distanceMm)||distanceMm<50||distanceMm>50000||![yaw,pitch].every(v=>Number.isFinite(v)&&Math.abs(v)<=75))return null;
    normal=[Math.sin(rad(yaw))*Math.cos(rad(pitch)),Math.sin(rad(pitch)),Math.cos(rad(yaw))*Math.cos(rad(pitch))];
    constant=distanceMm*normal[2];
  }else return null;
  const intersect=p=>{
    if(!p||![p.x,p.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1))return null;
    const ray=[(p.x-.5)*w/f,(p.y-.5)*h/f,1];
    const denominator=normal.reduce((sum,n,i)=>sum+n*ray[i],0);
    // Near-horizon rays are too sensitive to small calibration errors.
    if(denominator/Math.hypot(...ray)<.08)return null;
    const t=constant/denominator;
    return t>0&&t<=50000?ray.map(v=>v*t):null;
  };
  const a=intersect(points[0]),b=intersect(points[1]);
  if(!a||!b)return null;
  const length=Math.hypot(...a.map((v,i)=>v-b[i]));
  return Number.isFinite(length)&&length>0?length:null;
}
export function formatMeasurement(mm,unit='cm'){
  if(!Number.isFinite(mm)||mm<=0)return '—';
  const scale={mm:1,cm:10,m:1000,in:25.4}[unit]??10;
  const places={mm:0,cm:1,m:3,in:1}[unit]??1;
  const v=mm/scale;
  return v<10**(-places)?'Under '+10**(-places)+' '+unit:'≈ '+v.toLocaleString('en-GB',{maximumFractionDigits:places})+' '+unit;
}
