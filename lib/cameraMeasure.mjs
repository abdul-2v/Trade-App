// Coordinates are fractions of the photo width/height, not of its container.
export function fitPhoto(width,height,photoWidth,photoHeight){
  if(![width,height,photoWidth,photoHeight].every(n=>Number.isFinite(n)&&n>0))return null;
  const scale=Math.min(width/photoWidth,height/photoHeight);
  const w=photoWidth*scale,h=photoHeight*scale;
  return {x:(width-w)/2,y:(height-h)/2,w,h};
}
export function photoPoint(x,y,frame){
  if(!frame||![x,y,frame.x,frame.y,frame.w,frame.h].every(Number.isFinite)||frame.w<=0||frame.h<=0)return null;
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
  if(!frame||!Array.isArray(points)||points.length!==4||!points.every(validPhotoPoint)||![frame.w,frame.h,reference].every(v=>Number.isFinite(v)&&v>0))return null;
  const ref=lengthInPhoto(points[0],points[1],frame);
  const target=lengthInPhoto(points[2],points[3],frame),scale=Math.min(frame.w,frame.h);
  const mm=reference*target/ref;
  return reference<=100000&&ref>=scale*.035&&target>=scale*.01&&Number.isFinite(mm)&&mm>0&&mm<=100000?mm:null;
}


// 35 mm equivalent is a diagonal field-of-view specification. Never substitute
// the physical focal length (which requires the camera sensor dimensions).
function directLensCandidates(exif){
  const values=[];
  for(const group of [exif,exif?.Exif,exif?.['{Exif}']]){
    for(const key of ['FocalLengthIn35mmFilm','FocalLenIn35mmFilm','FocalLengthIn35mmFormat','FocalLengthIn35mmEquivalent']){
      const f=exifNumber(group?.[key]);
      if(Number.isFinite(f)&&f>=8&&f<=300)values.push(f);
    }
  }
  return values;
}
export function photoLensEquivalent(exif){
  const values=directLensCandidates(exif);
  if(!values.length||Math.max(...values)/Math.min(...values)>1.03)return null;
  return values[0];
}

// CIPA Exif focal-plane resolution describes the recorded image, not simply
// the sensor's native pixel density. Only derive field of view when the focal
// length, both focal-plane resolutions, physical units and recorded dimensions
// are present and internally consistent. Never use ordinary DPI or focus distance.
const exifNumber=raw=>{
  // Some image metadata bridges expose a Rational as an ordered pair or
  // numerator/denominator fields instead of a slash-delimited string.
  if(raw&&typeof raw==='object'){
    const pair=Array.isArray(raw)?raw:[raw.numerator,raw.denominator];
    if(pair.length!==2)return null;
    const scalar=v=>typeof v==='number'?v:typeof v==='string'&&/^\d+(?:\.\d+)?$/.test(v.trim())?Number(v):NaN;
    const a=scalar(pair[0]),b=scalar(pair[1]);
    return Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&b>0&&Number.isFinite(a/b)?a/b:null;
  }
  if(typeof raw==='number')return Number.isFinite(raw)?raw:null;
  if(typeof raw!=='string')return null;
  const str=raw.trim();
  if(/^\d+(?:\.\d+)?$/.test(str))return Number(str);
  const pair=str.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  return pair&&Number(pair[2])>0?Number(pair[1])/Number(pair[2]):null;
};
export function photoLensCalibration(exif,width,height){
  const groups=[exif,exif?.Exif,exif?.['{Exif}']];
  const get=(...keys)=>{
    for(const group of groups)for(const key of keys){const n=exifNumber(group?.[key]);if(n!=null&&Number.isFinite(n))return n;}
    return null;
  };
  const direct=photoLensEquivalent(exif);
  if(directLensCandidates(exif).length>0&&direct==null)return {focal35:null,source:'assumed',warning:'Photo reports inconsistent focal lengths. Use a known reference or enter the actual lens equivalent.'};
  const x=get('PixelXDimension','ExifImageWidth','ImageWidth'),y=get('PixelYDimension','ExifImageHeight','ImageLength','ImageHeight');
  const validDims=[x,y,width,height].every(v=>Number.isFinite(v)&&v>0);
  const aspect=(a,b)=>Math.max(a,b)/Math.min(a,b);
  const dimensionsMatch=!validDims||Math.abs(aspect(x,y)/aspect(width,height)-1)<.015;
  const zooms=groups.map(g=>exifNumber(g?.DigitalZoomRatio)).filter(n=>Number.isFinite(n));
  const zoom=zooms.length?Math.max(...zooms):null;
  const warning=!dimensionsMatch?'Image aspect ratio differs from camera metadata. It may be cropped. Use a same-plane reference.':zoom!=null&&zoom>1.01?'Digital zoom was recorded. Lens scale may be affected; a same-plane reference is safer.':'';
  if(!dimensionsMatch)return {focal35:null,source:'assumed',warning};
  const physical=get('FocalLength'),xr=get('FocalPlaneXResolution'),yr=get('FocalPlaneYResolution');
  const mmPerUnit={2:25.4,3:10}[get('FocalPlaneResolutionUnit')];
  let derived=null;
  if(validDims&&[physical,xr,yr,mmPerUnit].every(v=>Number.isFinite(v)&&v>0)&&Math.abs(xr/yr-1)<.03){
    const sw=x*mmPerUnit/xr,sh=y*mmPerUnit/yr;
    const equivalent=Math.hypot(36,24)*physical/Math.hypot(sw,sh);
    if(sw>=1&&sh>=1&&sw<=70&&sh<=70&&equivalent>=8&&equivalent<=300)derived=equivalent;
  }
  // Agreement between independent metadata fields is a useful sanity check.
  if(direct!=null&&derived!=null&&Math.abs(direct/derived-1)>.1)return {focal35:null,source:'assumed',warning:'Camera lens metadata disagrees. Use a known reference or enter your actual lens equivalent.'};
  if(direct!=null)return {focal35:direct,source:'metadata',warning};
  if(derived!=null)return {focal35:Math.round(derived*100)/100,source:'focal-plane',warning};
  return {focal35:null,source:'assumed',warning};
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
  if(!frame||!Array.isArray(points)||points.length!==2||!points.every(validPhotoPoint)||!calibration)return null;
  const {w,h}=frame;
  const {mode,focal35,distanceMm,distanceMode='axis',yaw=0,pitch=0,roll=0,heightMm,downAngle}=calibration;
  if(![w,h,focal35].every(v=>Number.isFinite(v)&&v>0)||focal35<8||focal35>300||lengthInPhoto(points[0],points[1],frame)<Math.min(w,h)*.01)return null;
  const f=Math.hypot(w,h)*focal35/Math.hypot(36,24);
  // Two independent slant ranges resolve each 3D ray without assuming a shared
  // plane or its angles. This is measured/entered range, never inferred depth.
  if(mode==='quick'&&distanceMode==='both'){
    const end=calibration.secondDistanceMm;
    if(![distanceMm,end].every(v=>Number.isFinite(v)&&v>=50&&v<=50000)||!points.every(validPhotoPoint))return null;
    if(lengthInPhoto(points[0],points[1],frame)<Math.min(w,h)*.01)return null;
    const endpoint=(p,r)=>{const ray=[(p.x-.5)*w/f,(p.y-.5)*h/f,1],norm=Math.hypot(...ray);return ray.map(v=>v*r/norm);};
    const a=endpoint(points[0],distanceMm),b=endpoint(points[1],end);
    const length=Math.hypot(...a.map((v,i)=>v-b[i]));
    return Number.isFinite(length)&&length>0&&length<=100000?length:null;
  }
  const rad=v=>v*Math.PI/180;
  if(!Number.isFinite(roll)||Math.abs(roll)>180)return null;
  let normal,constant;
  if(mode==='floor'){
    if(!Number.isFinite(heightMm)||heightMm<100||heightMm>10000||!Number.isFinite(downAngle)||downAngle<5||downAngle>90)return null;
    normal=[0,Math.cos(rad(downAngle)),Math.sin(rad(downAngle))];constant=heightMm;
  }else if(mode==='quick'){
    if(!Number.isFinite(distanceMm)||distanceMm<50||distanceMm>50000||![yaw,pitch].every(v=>Number.isFinite(v)&&Math.abs(v)<=75))return null;
    normal=[Math.sin(rad(yaw))*Math.cos(rad(pitch)),Math.sin(rad(pitch)),Math.cos(rad(yaw))*Math.cos(rad(pitch))];
    constant=distanceMm*normal[2];
  }else return null;
  // Roll is the clockwise rotation of the surface's level direction in the
  // image (right edge slopes down). Rotate the plane normal about the optical
  // axis; its central-ray depth and the perpendicular floor height are unchanged.
  const cosRoll=Math.cos(rad(roll)),sinRoll=Math.sin(rad(roll));
  normal=[normal[0]*cosRoll-normal[1]*sinRoll,normal[0]*sinRoll+normal[1]*cosRoll,normal[2]];
  const rayFor=p=>validPhotoPoint(p)?[(p.x-.5)*w/f,(p.y-.5)*h/f,1]:null;
  if(mode==='quick'){
    // Scale can come from distance along the camera axis, straight-line
    // distance to either marked ray, or perpendicular distance to the plane.
    // All use the same plane normal and remove off-centre range ambiguity.
    if(distanceMode==='perpendicular')constant=distanceMm;
    else if(distanceMode==='first'||distanceMode==='second'){
      const ray=rayFor(points[distanceMode==='first'?0:1]);
      if(!ray)return null;
      const projection=normal.reduce((sum,n,i)=>sum+n*ray[i],0)/Math.hypot(...ray);
      if(projection<.08)return null;
      constant=distanceMm*projection;
    }else if(distanceMode==='midpoint'){
      // A physical midpoint is the mean of two 3D endpoints, not the mean
      // image pixel. Resolve the common plane scale using its actual range.
      const unitDepthPoints=points.map(p=>{
        const ray=rayFor(p);
        if(!ray)return null;
        const denom=normal.reduce((sum,n,i)=>sum+n*ray[i],0);
        return denom/Math.hypot(...ray)>=.08?ray.map(v=>v/denom):null;
      });
      if(unitDepthPoints.some(p=>!p))return null;
      const midpoint=unitDepthPoints[0].map((v,i)=>(v+unitDepthPoints[1][i])/2);
      const range=Math.hypot(...midpoint);
      if(!Number.isFinite(range)||range<=0)return null;
      constant=distanceMm/range;
    }else if(distanceMode!=='axis')return null;
  }
  const intersect=p=>{
    const ray=rayFor(p);
    if(!ray)return null;
    const denominator=normal.reduce((sum,n,i)=>sum+n*ray[i],0);
    // Near-horizon rays are too sensitive to small calibration errors.
    if(denominator/Math.hypot(...ray)<.08)return null;
    const t=constant/denominator;
    return t>0&&t<=50000?ray.map(v=>v*t):null;
  };
  const a=intersect(points[0]),b=intersect(points[1]);
  if(!a||!b)return null;
  const length=Math.hypot(...a.map((v,i)=>v-b[i]));
  return Number.isFinite(length)&&length>0&&length<=100000?length:null;
}

// Known-length calibration removes the need to guess metric depth. With known
// surface angles and lens, intersect both pairs on the same arbitrary-depth
// plane, then use the known line to resolve the shared scale.
export function estimateReferencePlaneMillimetres(points,referenceMm,frame,calibration){
  if(!Array.isArray(points)||points.length!==4||!Number.isFinite(referenceMm)||referenceMm<=0||referenceMm>100000||!calibration)return null;
  if(!frame||!points.every(validPhotoPoint)||lengthInPhoto(points[0],points[1],frame)<Math.min(frame.w,frame.h)*.035||lengthInPhoto(points[2],points[3],frame)<Math.min(frame.w,frame.h)*.01)return null;
  const plane={...calibration,mode:'quick',distanceMode:'axis',distanceMm:1000};
  const ref=estimateCameraMillimetres(points.slice(0,2),frame,plane);
  const target=estimateCameraMillimetres(points.slice(2,4),frame,plane);
  if(ref==null||target==null)return null;
  const mm=referenceMm*target/ref;
  return Number.isFinite(mm)&&mm>0&&mm<=100000?mm:null;
}

// A planar rectangle provides metric scale and corrects projective foreshortening
// without knowing the camera/lens or distance. The first 4 marks must follow
// the actual rectangle perimeter (width, height, width, height); marks 5 & 6
// are on that same physical plane. Coordinates are normalized photo pixels.
// https://docs.opencv.org/4.13.0/da/d54/group__imgproc__transform.html
const validPhotoPoint=p=>p&&[p.x,p.y].every(v=>Number.isFinite(v)&&v>=0&&v<=1);
export function rectangleMetricTransform(corners,frame){
  if(!frame||!Array.isArray(corners)||corners.length!==4||!corners.every(validPhotoPoint)||![frame.w,frame.h].every(v=>Number.isFinite(v)&&v>0))return null;
  // Validate shape in aspect-corrected coordinates, independent of viewport size.
  const scale=Math.min(frame.w,frame.h);
  const xy=corners.map(p=>[p.x*frame.w/scale,p.y*frame.h/scale]);
  const edges=xy.map((p,i)=>[xy[(i+1)%4][0]-p[0],xy[(i+1)%4][1]-p[1]]);
  const sizes=edges.map(e=>Math.hypot(...e));
  if(Math.min(...sizes)<.035)return null;
  const turns=edges.map((e,i)=>(e[0]*edges[(i+1)%4][1]-e[1]*edges[(i+1)%4][0])/(sizes[i]*sizes[(i+1)%4]));
  if(!turns.every(t=>t>.12)&&!turns.every(t=>t<-.12))return null;
  const area=Math.abs(xy.reduce((sum,p,i)=>sum+p[0]*xy[(i+1)%4][1]-p[1]*xy[(i+1)%4][0],0))/2;
  if(area<.003)return null;
  // Unit-square -> image homography, derived from four corresponding corners.
  // The inverse below solves two linear equations per requested image point.
  const [p0,p1,p2,p3]=corners;
  const dx1=p1.x-p2.x,dx2=p3.x-p2.x,dx3=p0.x-p1.x+p2.x-p3.x;
  const dy1=p1.y-p2.y,dy2=p3.y-p2.y,dy3=p0.y-p1.y+p2.y-p3.y;
  const det=dx1*dy2-dx2*dy1;
  if(Math.abs(det)<1e-10)return null;
  const g=(dx3*dy2-dx2*dy3)/det,h=(dx1*dy3-dx3*dy1)/det;
  const denominators=[1,1+g,1+g+h,1+h];
  if(Math.min(...denominators)<=0||Math.min(...denominators)/Math.max(...denominators)<.12)return null;
  const a=p1.x-p0.x+g*p1.x,b=p3.x-p0.x+h*p3.x,c=p0.x;
  const d=p1.y-p0.y+g*p1.y,e=p3.y-p0.y+h*p3.y,f=p0.y;
  return p=>{
    if(!validPhotoPoint(p))return null;
    const A=a-p.x*g,B=b-p.x*h,D=d-p.y*g,E=e-p.y*h;
    const determinant=A*E-B*D;
    if(Math.abs(determinant)<1e-10)return null;
    const u=((p.x-c)*E-B*(p.y-f))/determinant;
    const v=(A*(p.y-f)-(p.x-c)*D)/determinant;
    const depth=1+g*u+h*v;
    // Do not project across the vanishing line or over an enormous extrapolation.
    if(![u,v,depth].every(Number.isFinite)||depth<=Math.min(...denominators)*.08||depth>Math.max(...denominators)*12||u< -8||u>9||v< -8||v>9)return null;
    return {u,v};
  };
}
// Estimate effective image field of view from a known, fronto-parallel
// rectangle and a *measured* perpendicular lens-to-surface distance. This is
// f_px = pixels * depth / physical length, not full multi-view camera calibration.
// Compare all four sides to screen for tilt, incorrect dimensions and bad taps.
// A successful fit does not prove that the distance or lens settings are right.
export function calibratePhotoLens(corners,widthMm,heightMm,rangeMm,frame){
  if(!frame||!Array.isArray(corners)||corners.length!==4||!rectangleMetricTransform(corners,frame)||![widthMm,heightMm,rangeMm].every(Number.isFinite)||widthMm<10||heightMm<10||widthMm>100000||heightMm>100000||rangeMm<100||rangeMm>20000)return null;
  if(corners.some(p=>Math.min(p.x,p.y,1-p.x,1-p.y)<.06))return null;
  const xy=corners.map(p=>[p.x*frame.w,p.y*frame.h]);
  const edges=xy.map((p,i)=>xy[(i+1)%4].map((v,j)=>v-p[j]));
  const pixels=edges.map(e=>Math.hypot(...e)),lengths=[widthMm,heightMm,widthMm,heightMm];
  if(Math.min(...pixels)<Math.min(frame.w,frame.h)*.18)return null;
  if(edges.some((e,i)=>Math.abs(e[0]*edges[(i+1)%4][0]+e[1]*edges[(i+1)%4][1])/(pixels[i]*pixels[(i+1)%4])>.045))return null;
  const f=pixels.reduce((sum,v,i)=>sum+v*lengths[i],0)*rangeMm/lengths.reduce((sum,v)=>sum+v*v,0);
  const fits=pixels.map((v,i)=>v*rangeMm/lengths[i]);
  const sideSpread=(Math.max(...fits)-Math.min(...fits))/f;
  if(!Number.isFinite(sideSpread)||sideSpread>.035)return null;
  const focal35=f*Math.hypot(36,24)/Math.hypot(frame.w,frame.h);
  if(!Number.isFinite(focal35)||focal35<8||focal35>300)return null;
  return {focal35,sideSpread,aspect:Math.max(frame.w,frame.h)/Math.min(frame.w,frame.h)};
}
export function estimateRectangleMillimetres(points,widthMm,heightMm,frame){
  if(!Array.isArray(points)||points.length!==6||![widthMm,heightMm].every(v=>Number.isFinite(v)&&v>=1&&v<=100000))return null;
  const transform=rectangleMetricTransform(points.slice(0,4),frame);
  if(!transform)return null;
  if(!validPhotoPoint(points[4])||!validPhotoPoint(points[5])||lengthInPhoto(points[4],points[5],frame)<Math.min(frame.w,frame.h)*.01)return null;
  const a=transform(points[4]),b=transform(points[5]);
  if(!a||!b)return null;
  const mm=Math.hypot((a.u-b.u)*widthMm,(a.v-b.v)*heightMm);
  return Number.isFinite(mm)&&mm>0&&mm<=100000?mm:null;
}

// Eight measured reference points (four corners plus the four physically marked
// edge midpoints) give redundancy, unlike a four-point homography that fits
// every marking error exactly. Fit the image reprojection residuals in
// aspect-corrected, centered coordinates; do not infer midpoints from pixels.
// CMU 15-463 homography least squares; OpenCV findHomography reprojection fit.
const precisionCoordinates=[[-1,-1],[1,-1],[1,1],[-1,1],[0,-1],[1,0],[0,1],[-1,0]];
function leastSquares(rows,values){
  // Modified Gram-Schmidt QR, avoiding the poorly conditioned A^T A product.
  const n=rows[0].length,m=rows.length,Q=[],R=Array.from({length:n},()=>Array(n).fill(0));
  for(let j=0;j<n;j++){
    const v=rows.map(row=>row[j]);
    for(let i=0;i<j;i++){
      R[i][j]=v.reduce((sum,x,k)=>sum+x*Q[i][k],0);
      for(let k=0;k<m;k++)v[k]-=R[i][j]*Q[i][k];
    }
    R[j][j]=Math.hypot(...v);
    if(!Number.isFinite(R[j][j])||R[j][j]<1e-8)return null;
    Q.push(v.map(x=>x/R[j][j]));
  }
  const rhs=Q.map(col=>col.reduce((sum,x,k)=>sum+x*values[k],0)),answer=Array(n).fill(0);
  for(let i=n-1;i>=0;i--)answer[i]=(rhs[i]-R[i].slice(i+1).reduce((sum,x,k)=>sum+x*answer[i+1+k],0))/R[i][i];
  return answer.every(Number.isFinite)?answer:null;
}
export function precisionRectangleMetricTransform(reference,frame){
  if(!frame||!Array.isArray(reference)||reference.length!==8||!reference.every(validPhotoPoint)||!rectangleMetricTransform(reference.slice(0,4),frame))return null;
  const scale=Math.min(frame.w,frame.h),corners=reference.slice(0,4);
  const center=reference.reduce((sum,p)=>({x:sum.x+p.x/8,y:sum.y+p.y/8}),{x:0,y:0});
  const sized=reference.map(p=>[(p.x-center.x)*frame.w/scale,(p.y-center.y)*frame.h/scale]);
  const radius=Math.sqrt(sized.reduce((sum,p)=>sum+p[0]**2+p[1]**2,0)/8);
  if(!Number.isFinite(radius)||radius<.015)return null;
  const xy=sized.map(p=>p.map(v=>v/radius)),rows=[],values=[];
  for(let i=0;i<8;i++){
    const [u,v]=precisionCoordinates[i],[x,y]=xy[i];
    rows.push([u,v,1,0,0,0,-x*u,-x*v],[0,0,0,u,v,1,-y*u,-y*v]);values.push(x,y);
  }
  let H=leastSquares(rows,values);
  if(!H)return null;
  const project=(u,v,h=H)=>{
    const den=1+h[6]*u+h[7]*v;
    if(!Number.isFinite(den)||den<.04)return null;
    return [(h[0]*u+h[1]*v+h[2])/den,(h[3]*u+h[4]*v+h[5])/den,den];
  };
  const errors=h=>precisionCoordinates.map(([u,v],i)=>{const p=project(u,v,h);return p?Math.hypot(p[0]-xy[i][0],p[1]-xy[i][1]):Infinity;});
  const loss=h=>errors(h).reduce((sum,e)=>sum+e*e,0);
  // Refine the linear initialization in true image-space residuals. Accept
  // only descending steps; no arbitrary inlier removal or guessed distortion.
  for(let iter=0;iter<5;iter++){
    const jac=[],res=[];
    for(let i=0;i<8;i++){
      const [u,v]=precisionCoordinates[i],p=project(u,v);
      if(!p)return null;
      const [x,y,d]=p;
      jac.push([u/d,v/d,1/d,0,0,0,-x*u/d,-x*v/d],[0,0,0,u/d,v/d,1/d,-y*u/d,-y*v/d]);res.push(xy[i][0]-x,xy[i][1]-y);
    }
    const step=leastSquares(jac,res);
    if(!step||Math.hypot(...step)<1e-9)break;
    const before=loss(H);let accepted=false;
    for(const factor of [1,.5,.25,.125]){
      const next=H.map((v,i)=>v+step[i]*factor);
      if(loss(next)<before){H=next;accepted=true;break;}
    }
    if(!accepted)break;
  }
  const den=precisionCoordinates.slice(0,4).map(([u,v])=>1+H[6]*u+H[7]*v);
  if(Math.min(...den)<=0||Math.min(...den)/Math.max(...den)<.12)return null;
  const residuals=errors(H).map(e=>e*radius*scale),maxResidual=Math.max(...residuals);
  const shortest=Math.min(...corners.map((p,i)=>lengthInPhoto(p,corners[(i+1)%4],frame)));
  // An incorrectly marked midpoint/warped reference should not silently be
  // converted to a precise-looking result. Allow ordinary placement noise only.
  if(!Number.isFinite(maxResidual)||maxResidual>Math.max(3,shortest*.045))return null;
  const transform=p=>{
    if(!validPhotoPoint(p))return null;
    const x=(p.x-center.x)*frame.w/(scale*radius),y=(p.y-center.y)*frame.h/(scale*radius);
    const A=H[0]-x*H[6],B=H[1]-x*H[7],D=H[3]-y*H[6],E=H[4]-y*H[7];
    const det=A*E-B*D;
    if(!Number.isFinite(det)||Math.abs(det)<1e-9)return null;
    const u=((x-H[2])*E-B*(y-H[5]))/det,v=(A*(y-H[5])-(x-H[2])*D)/det;
    const depth=1+H[6]*u+H[7]*v;
    if(![u,v,depth].every(Number.isFinite)||depth<=Math.min(...den)*.08||depth>Math.max(...den)*12||Math.abs(u)>17||Math.abs(v)>17)return null;
    return {u:(u+1)/2,v:(v+1)/2};
  };
  return {transform,maxResidualPx:maxResidual,rmsResidualPx:Math.sqrt(residuals.reduce((sum,v)=>sum+v*v,0)/8)};
}
export function estimatePrecisionRectangleMillimetres(points,widthMm,heightMm,frame){
  if(!frame||!Array.isArray(points)||points.length!==10||![widthMm,heightMm].every(v=>Number.isFinite(v)&&v>=1&&v<=100000)||!points.every(validPhotoPoint))return null;
  if(lengthInPhoto(points[8],points[9],frame)<Math.min(frame.w,frame.h)*.01)return null;
  const fit=precisionRectangleMetricTransform(points.slice(0,8),frame);
  if(!fit)return null;
  const a=fit.transform(points[8]),b=fit.transform(points[9]);
  if(!a||!b)return null;
  const mm=Math.hypot((a.u-b.u)*widthMm,(a.v-b.v)*heightMm);
  return Number.isFinite(mm)&&mm>0&&mm<=100000?mm:null;
}

// Photo geometry can be valid but particularly vulnerable to distortion and
// touch errors. These are practical framing hints, not a confidence classifier.
export function photoGeometryAdvice(points,frame,mode){
  if(!frame||!Array.isArray(points)||!points.length||!points.every(validPhotoPoint))return [];
  const advice=[];
  if(points.some(p=>Math.min(p.x,p.y,1-p.x,1-p.y)<.08))advice.push('Marks near the image edge can distort. Retake with the length nearer the centre.');
  if(mode==='rectangle'&&(points.length===6||points.length===10)){
    const corners=points.slice(0,4),transform=points.length===10?precisionRectangleMetricTransform(points.slice(0,8),frame)?.transform:rectangleMetricTransform(corners,frame);
    if(transform){
      const targets=points.slice(-2).map(transform);
      const extrapolation=targets.reduce((m,t)=>t?Math.max(m,-t.u,t.u-1,-t.v,t.v-1):Infinity,0);
      if(extrapolation>1.25)advice.push('Reference is far from the target in plane coordinates. Use a larger or closer rectangle.');
    }
    if(Math.min(...corners.map((p,i)=>lengthInPhoto(p,corners[(i+1)%4],frame)))<Math.min(frame.w,frame.h)*.14)
      advice.push('Small reference in this photo. Use larger paper or move closer for better precision.');
  }
  return advice;
}

// Illustrate sensitivity, not a statistical confidence interval. Sum worst
// point-placement deviations and jointly varied calibration input extremes. The user must
// still ensure the surface/depth/lens are correct; unmodelled errors (lens
// distortion, crop, nonplanar geometry) are NOT represented in this range.
export function estimateSensitivity(points,frame,calibration){
  if(!frame||!Array.isArray(points)||!calibration)return null;
  // The expensive homography depends only on the reference marks and the
  // image aspect. Target nudges and physical reference-size scenarios do not
  // alter it. Keep a bounded per-calculation cache, not any photo or history.
  const referenceFits=new Map();
  const rectMeasure=(p,c)=>{
    const referenceCount=c.precision?8:4;
    if(!Array.isArray(p)||p.length!==referenceCount+2||![c.widthMm,c.heightMm].every(v=>Number.isFinite(v)&&v>=1&&v<=100000)||!p.every(validPhotoPoint))return null;
    if(lengthInPhoto(p[referenceCount],p[referenceCount+1],frame)<Math.min(frame.w,frame.h)*.01)return null;
    const reference=p.slice(0,referenceCount),key=JSON.stringify([!!c.precision,...reference.map(q=>[q.x,q.y])]);
    let transform;
    if(referenceFits.has(key))transform=referenceFits.get(key);
    else {
      transform=c.precision?(precisionRectangleMetricTransform(reference,frame)?.transform??null):rectangleMetricTransform(reference,frame);
      if(referenceFits.size<40)referenceFits.set(key,transform);
    }
    if(!transform)return null;
    const a=transform(p[referenceCount]),b=transform(p[referenceCount+1]);
    if(!a||!b)return null;
    const mm=Math.hypot((a.u-b.u)*c.widthMm,(a.v-b.v)*c.heightMm);
    return Number.isFinite(mm)&&mm>0&&mm<=100000?mm:null;
  };
  const measure=(p,c)=>c.mode==='reference'?(c.referenceAngle?estimateReferencePlaneMillimetres(p,c.referenceMm,frame,c):estimateMillimetres(p,c.referenceMm,frame)):c.mode==='rectangle'?rectMeasure(p,c):estimateCameraMillimetres(p,frame,c);
  const base=measure(points,calibration);
  if(!Number.isFinite(base)||base<=0)return null;
  let delta=0,unstable=false;
  const add=values=>{
    if(values.some(v=>!Number.isFinite(v)||v<=0)){unstable=true;return;}
    delta+=Math.max(...values.map(v=>Math.abs(v-base)));
  };
  // A two-layout-pixel placement scenario per coordinate, plus a joint
  // high/low perturbation using local sign sensitivity. This catches some
  // perspective interactions instead of assuming all movements are linear.
  const lowMarks=points.map(p=>({...p})),highMarks=points.map(p=>({...p}));
  for(let i=0;i<points.length;i++)for(const axis of ['x','y']){
    const offset=2/(axis==='x'?frame.w:frame.h);
    const candidates=[-1,1].map(sign=>{
      const copy=points.map(p=>({...p}));
      copy[i][axis]=Math.max(0,Math.min(1,copy[i][axis]+sign*offset));
      return {coordinate:copy[i][axis],value:measure(copy,calibration)};
    });
    add(candidates.map(x=>x.value));
    if(candidates.every(x=>Number.isFinite(x.value)&&x.value>0)){
      const ordered=[...candidates].sort((a,b)=>a.value-b.value);
      lowMarks[i][axis]=ordered[0].coordinate;highMarks[i][axis]=ordered[1].coordinate;
    }
  }
  const joint=[measure(lowMarks,calibration),measure(highMarks,calibration)];
  if(joint.some(v=>!Number.isFinite(v)||v<=0))unstable=true;
  else delta=Math.max(delta,...joint.map(v=>Math.abs(v-base)));
  // Only use a tolerance the person actually supplied. It is a scenario
  // for the physical reference dimensions, not a statistical confidence bound.
  const tolerance=calibration.referenceToleranceMm;
  if(tolerance!=null&&['reference','rectangle'].includes(calibration.mode)){
    const dims=calibration.mode==='rectangle'?['widthMm','heightMm']:['referenceMm'];
    if(!Number.isFinite(tolerance)||tolerance<0||dims.some(k=>!Number.isFinite(calibration[k])||tolerance>=calibration[k]/2))return null;
    const variants=[];
    for(let mask=0;mask<2**dims.length;mask++){
      const next={...calibration};dims.forEach((key,i)=>next[key]=calibration[key]+(mask&(1<<i)?tolerance:-tolerance));
      variants.push(measure(points,next));
      // Combined with both high/low image-mark scenarios.
      variants.push(measure(lowMarks,next),measure(highMarks,next));
    }
    const valid=variants.filter(v=>Number.isFinite(v)&&v>0);
    if(valid.length!==variants.length)unstable=true;
    else {
      const dimensional=valid.slice().map(v=>Math.abs(v-base));
      // Include independent reference scale effect even when the joint cases
      // happen to cancel, while not double-counting the point scenarios.
      const nominal=valid.filter((_,i)=>i%3===0);
      delta=Math.max(delta+Math.max(...nominal.map(v=>Math.abs(v-base))),...dimensional);
    }
  }
  if(calibration.mode==='quick'||calibration.mode==='floor'||(calibration.mode==='reference'&&calibration.referenceAngle)){
    const c=calibration;
    const changes={focal35:c.focal35*(c.lensFromPhoto ? .03 : .12),roll:2};
    if(c.mode==='quick'){
      const t=c.rangeToleranceMm;
      if(t!=null&&(!Number.isFinite(t)||t<1||t>c.distanceMm/2||c.distanceMode==='both'&&t>c.secondDistanceMm/2))return null;
      if(c.distanceMode==='both'){delete changes.roll;Object.assign(changes,{distanceMm:t??c.distanceMm*.1,secondDistanceMm:t??c.secondDistanceMm*.1});}
      else Object.assign(changes,{distanceMm:t??c.distanceMm*.1,yaw:3,pitch:3});
    }
    else if(c.mode==='floor')Object.assign(changes,{heightMm:c.heightMm*.05,downAngle:3});
    else Object.assign(changes,{yaw:3,pitch:3});
    const limits={focal35:[8,300],roll:[-180,180],distanceMm:[50,50000],secondDistanceMm:[50,50000],yaw:[-75,75],pitch:[-75,75],heightMm:[100,10000],downAngle:[5,90]};
    // Test every combination of the calibration input extremes (up to 32
    // for quick/floor), rather than assuming the errors linearly cancel.
    // Point-placement deviations remain separately estimated at nominal pose.
    const entries=Object.entries(changes);
    const results=[];
    for(let mask=0;mask<2**entries.length;mask++){
      const scenario={...c};
      entries.forEach(([key,step],i)=>{
        const v=c[key]??0,[lo,hi]=limits[key];
        scenario[key]=Math.max(lo,Math.min(hi,v+(mask&(1<<i)?step:-step)));
      });
      results.push(measure(points,scenario));
    }
    add(results);
  }
  if(unstable||delta>=base*.75)return {unstable:true,relative:Math.max(.75,delta/base)};
  return {unstable:false,lowMm:Math.max(0,base-delta),highMm:base+delta,relative:delta/base};
}

export function formatMeasurement(mm,unit='cm'){
  if(!Number.isFinite(mm)||mm<=0)return '—';
  const scale={mm:1,cm:10,m:1000,in:25.4}[unit]??10;
  const places={mm:0,cm:1,m:3,in:1}[unit]??1;
  const v=mm/scale;
  return v<10**(-places)?'Under '+10**(-places)+' '+unit:'≈ '+v.toLocaleString('en-GB',{maximumFractionDigits:places})+' '+unit;
}


// Practical scale guidance only: for a front-facing reference, aim for at
// least 14% of the short displayed image dimension. Distances are the entered
// or fitted camera-axis approximations; angled surfaces may need larger refs.
export function recommendedReferenceSizeMm(frame,focal35,rangeMm){
 if(!frame||![frame.w,frame.h,focal35,rangeMm].every(Number.isFinite)||frame.w<=0||frame.h<=0||focal35<8||focal35>300||rangeMm<500||rangeMm>10000)return null;
 const f=Math.hypot(frame.w,frame.h)*focal35/Math.hypot(36,24);
 const mm=rangeMm*.14*Math.min(frame.w,frame.h)/f;
 return Math.ceil(mm/50)*50;
}
export function averageTargetScaleMm(points,frame,estimateMm){
 if(!frame||!Array.isArray(points)||points.length<2||!Number.isFinite(estimateMm)||estimateMm<=0||![frame.w,frame.h].every(v=>Number.isFinite(v)&&v>0))return null;
 const [a,b]=points.slice(-2);if(!validPhotoPoint(a)||!validPhotoPoint(b))return null;
 const px=lengthInPhoto(a,b,frame);
 const value=estimateMm/px;
 return Number.isFinite(value)&&value>0?value:null;
}

// Store only nonpersonal camera/lens descriptors in memory. Do not retain
// EXIF serial numbers, GPS, timestamps, or the complete metadata object.
export function photoLensIdentity(exif){
  const groups=[exif,exif?.Exif,exif?.['{Exif}'],exif?.TIFF,exif?.['{TIFF}']];
  const field=key=>{
    for(const g of groups){const v=g?.[key];if(typeof v==='string'&&v.trim())return v.trim().toLowerCase().replace(/\s+/g,' ').slice(0,120);}
    return '';
  };
  return {make:field('Make'),model:field('Model'),lens:field('LensModel')};
}
export function matchingLensIdentity(a,b){
  return ['make','model','lens'].every(key=>!a?.[key]||!b?.[key]||a[key]===b[key]);
}
// Repeat the simple measured-distance calibration on separate photographs.
// Median resists individual tap/range errors. It is not a full intrinsic
// calibration, and agreement cannot detect a shared tape or geometry bias.
/** @param {{captureId:string,focal35:number,aspect:number,sideSpread:number,identity?:{make?:string,model?:string,lens?:string}}[]} samples */
export function summarizeLensCalibrations(samples){
  if(!Array.isArray(samples)||samples.length<1||samples.length>5||new Set(samples.map(v=>v?.captureId)).size!==samples.length)return null;
  if(samples.some(v=>!v||typeof v.captureId!=='string'||!v.captureId||!Number.isFinite(v.focal35)||v.focal35<8||v.focal35>300||!Number.isFinite(v.aspect)||v.aspect<1||v.aspect>5||!Number.isFinite(v.sideSpread)||v.sideSpread<0||v.sideSpread>.035))return null;
  if(samples.some(a=>samples.some(b=>Math.abs(a.aspect/b.aspect-1)>.015||!matchingLensIdentity(a.identity,b.identity))))return null;
  const sorted=samples.map(v=>v.focal35).sort((a,b)=>a-b),n=sorted.length;
  const focal35=n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2;
  const spread=(sorted[n-1]-sorted[0])/focal35;
  if(spread>.05)return null;
  const identity={make:'',model:'',lens:''};
  for(const s of samples)for(const k of ['make','model','lens'])if(s.identity?.[k])identity[k]=s.identity[k];
  return {focal35,aspect:samples[0].aspect,spread,count:n,identity};
}
