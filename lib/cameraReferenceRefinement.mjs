// Optional local image refinement: approximate user marks are never replaced
// automatically. Detect a strong two-direction corner (Shi-Tomasi), refine its
// subpixel point with the gradient-orthogonality least-squares method, then
// require support along all four proposed edges of the marked reference.
// See OpenCV cornerSubPix / goodFeaturesToTrack. No image leaves the device.
import {rectangleMetricTransform,lengthInPhoto} from './cameraMeasure.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const pointOk=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
export function luminanceImage(data,width,height){
 if(!(data instanceof Uint8Array)||!Number.isInteger(width)||!Number.isInteger(height)||width<32||height<32||width*height>3000000||data.length!==width*height*4)throw Error('Unsupported or oversized image for reference refinement.');
 const gray=new Uint8Array(width*height);
 for(let i=0,j=0;i<gray.length;i++,j+=4)gray[i]=(77*data[j]+150*data[j+1]+29*data[j+2]+128)>>8;
 return {gray,width,height};
}
function imagePixel(image,x,y){
 const {gray,width:w,height:h}=image;
 if(x<0||x>w-1||y<0||y>h-1)return NaN;
 const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(w-1,x0+1),y1=Math.min(h-1,y0+1),a=x-x0,b=y-y0;
 return gray[y0*w+x0]*(1-a)*(1-b)+gray[y0*w+x1]*a*(1-b)+gray[y1*w+x0]*(1-a)*b+gray[y1*w+x1]*a*b;
}
const eigen=(a,b,c)=>Math.max(0,(a+c-Math.hypot(a-c,2*b))/2);
function gradients(image,x,y){
 return [(imagePixel(image,x+1,y)-imagePixel(image,x-1,y))/2,(imagePixel(image,x,y+1)-imagePixel(image,x,y-1))/2];
}
function preparePatch(image,x,y,r,w){
 const left=Math.floor(x-r-w-3),top=Math.floor(y-r-w-3),right=Math.ceil(x+r+w+3),bottom=Math.ceil(y+r+w+3);
 if(left<1||top<1||right>=image.width-1||bottom>=image.height-1)return null;
 const width=right-left+1,height=bottom-top+1,stride=width+1;
 const aa=new Float64Array(stride*(height+1)),bb=new Float64Array(aa.length),cc=new Float64Array(aa.length);
 for(let j=0;j<height;j++){
  let sa=0,sb=0,sc=0;
  for(let i=0;i<width;i++){
   const px=left+i,py=top+j,idx=py*image.width+px,gx=(image.gray[idx+1]-image.gray[idx-1])/2,gy=(image.gray[idx+image.width]-image.gray[idx-image.width])/2;
   sa+=gx*gx;sb+=gx*gy;sc+=gy*gy;
   const k=(j+1)*stride+i+1;aa[k]=aa[k-stride]+sa;bb[k]=bb[k-stride]+sb;cc[k]=cc[k-stride]+sc;
  }
 }
 const sum=(a,x0,y0,x1,y1)=>{const l=x0-left,t=y0-top,r=x1-left+1,b=y1-top+1;return a[b*stride+r]-a[t*stride+r]-a[b*stride+l]+a[t*stride+l];};
 return (px,py)=>{
  const area=(2*w+1)**2,ax=sum(aa,px-w,py-w,px+w,py+w)/area,bx=sum(bb,px-w,py-w,px+w,py+w)/area,cx=sum(cc,px-w,py-w,px+w,py+w)/area;
  return eigen(ax,bx,cx);
 };
}
function subpixel(image,initial,radius){
 let x=initial.x,y=initial.y;
 for(let iteration=0;iteration<8;iteration++){
  let a=0,b=0,c=0,u=0,v=0,weight=0;
  const roundedX=Math.round(x),roundedY=Math.round(y);
  for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
   const px=roundedX+dx,py=roundedY+dy,w=Math.exp(-((px-x)**2+(py-y)**2)/(radius*radius*.8));
   const [gx,gy]=gradients(image,px,py);
   if(!Number.isFinite(gx)||!Number.isFinite(gy))return null;
   const xx=w*gx*gx,xy=w*gx*gy,yy=w*gy*gy;
   a+=xx;b+=xy;c+=yy;u+=xx*px+xy*py;v+=xy*px+yy*py;weight+=w;
  }
  const det=a*c-b*b,low=eigen(a,b,c)/weight;
  if(!Number.isFinite(det)||det<=0||low<12||low/((a+c)/weight)<.04)return null;
  const nx=(c*u-b*v)/det,ny=(a*v-b*u)/det;
  if(!Number.isFinite(nx)||!Number.isFinite(ny)||Math.hypot(nx-initial.x,ny-initial.y)>radius*1.5)return null;
  const shift=Math.hypot(nx-x,ny-y);x=nx;y=ny;if(shift<.02)break;
 }
 return {x,y};
}
export function refineImageCorner(image,mark,searchRadius){
 if(!pointOk(mark)||!image||!Number.isFinite(searchRadius)||searchRadius<3||searchRadius>35)return null;
 const x=mark.x*image.width,y=mark.y*image.height,r=Math.round(searchRadius),w=4;
 const response=preparePatch(image,x,y,r,w);if(!response)return null;
 const candidates=[];
 for(let py=Math.ceil(y-r);py<=Math.floor(y+r);py++)for(let px=Math.ceil(x-r);px<=Math.floor(x+r);px++){
  const d=Math.hypot(px-x,py-y);if(d>r)continue;
  const signal=response(px,py);
  // Nearness is a weak tie breaker, not a substitute for corner evidence.
  const score=signal/(1+.12*d/r);
  candidates.push({x:px,y:py,signal,score});
 }
 candidates.sort((a,b)=>b.score-a.score);
 const best=candidates[0];
 if(!best||best.signal<30)return null;
 // A blurred checker corner can have several nearby high responses that
 // converge to the same point. Refine spatially separated candidates first;
 // reject genuinely distinct competing corners rather than a broad peak.
 const seeds=[best];
 for(const c of candidates){if(c.score<best.score*.82||seeds.length>=6)break;if(seeds.every(q=>Math.hypot(c.x-q.x,c.y-q.y)>7))seeds.push(c);}
 const refined=seeds.map(p=>({fine:subpixel(image,p,8),score:p.score})).filter(p=>p.fine&&Math.hypot(p.fine.x-x,p.fine.y-y)<=r);
 if(!refined.length)return null;
 const fine=refined[0].fine;
 if(refined.some(p=>Math.hypot(p.fine.x-fine.x,p.fine.y-fine.y)>3))return null;
 // If a distant competing seed could not be refined, fail closed.
 if(seeds.some(p=>Math.hypot(p.x-fine.x,p.y-fine.y)>15&&p.score>=best.score*.90&&!refined.some(q=>Math.hypot(q.fine.x-p.x,q.fine.y-p.y)<12)))return null;
 return {x:fine.x/image.width,y:fine.y/image.height};
}
function edgeSupport(image,a,b){
 const x=a.x*image.width,y=a.y*image.height,dx=(b.x-a.x)*image.width,dy=(b.y-a.y)*image.height,len=Math.hypot(dx,dy);
 if(len<24)return 0;
 const nx=-dy/len,ny=dx/len,tx=dx/len,ty=dy/len;
 let hits=0,count=0;
 for(let i=1;i<=18;i++){
  const t=.08+.84*i/19,px=x+dx*t,py=y+dy*t;
  let strongest=0;
  // Permit modest blur and real lens curvature without implying calibration.
  for(let offset=-2;offset<=2;offset++){
   const cx=px+nx*offset,cy=py+ny*offset;
   const d=Math.abs(imagePixel(image,cx+nx*2,cy+ny*2)-imagePixel(image,cx-nx*2,cy-ny*2));
   const tangent=Math.abs(imagePixel(image,cx+tx*2,cy+ty*2)-imagePixel(image,cx-tx*2,cy-ty*2));
   if(Number.isFinite(d)&&Number.isFinite(tangent)&&d>=1.5*tangent)strongest=Math.max(strongest,d);
  }
  if(strongest>=30)hits++;count++;
 }
 return hits/count;
}
// A distant reference may be small on a phone viewport but still contain many
// native image pixels. Only the explicitly calibrated long-range workflow may
// request this lower display-size threshold, and it still needs strong edges.
function smallReferenceShape(corners,frame){
 if(!Array.isArray(corners)||corners.length!==4||!corners.every(pointOk)||!frame||![frame.w,frame.h].every(v=>Number.isFinite(v)&&v>0))return false;
 const scale=Math.min(frame.w,frame.h),p=corners.map(v=>[v.x*frame.w/scale,v.y*frame.h/scale]);
 const edges=p.map((v,i)=>[p[(i+1)%4][0]-v[0],p[(i+1)%4][1]-v[1]]),length=edges.map(v=>Math.hypot(...v));
 if(Math.min(...length)<.025)return false;
 const turns=edges.map((a,i)=>(a[0]*edges[(i+1)%4][1]-a[1]*edges[(i+1)%4][0])/(length[i]*length[(i+1)%4]));
 return turns.every(t=>t>.12)&&Math.abs(p.reduce((sum,a,i)=>sum+a[0]*p[(i+1)%4][1]-a[1]*p[(i+1)%4][0],0))/2>.0005;
}
export function suggestReferenceCorners(image,corners,frame,{longRange=false}={}){
 if(!image||!(image.gray instanceof Uint8Array)||image.gray.length!==image.width*image.height||!Array.isArray(corners)||corners.length!==4||!frame)return null;
 const shape=marks=>longRange?smallReferenceShape(marks,frame):!!rectangleMetricTransform(marks,frame);
 if(!shape(corners))return null;
 // Native thumbnail must preserve exactly the displayed orientation/aspect.
 if(Math.abs((image.width/image.height)/(frame.w/frame.h)-1)>.015)return null;
 const scale=Math.min(image.width/frame.w,image.height/frame.h),shortest=Math.min(...corners.map((p,i)=>lengthInPhoto(p,corners[(i+1)%4],frame)));
 if(longRange?shortest*scale<36:shortest<Math.min(frame.w,frame.h)*.12)return null;
 const radius=clamp((longRange?Math.min(2.5,shortest*.22):Math.min(5,shortest*.08))*scale,4,30);
 const refined=corners.map(p=>refineImageCorner(image,p,radius));
 if(refined.some(p=>!p)||!shape(refined))return null;
 const originalLengths=corners.map((p,i)=>lengthInPhoto(p,corners[(i+1)%4],frame)),newLengths=refined.map((p,i)=>lengthInPhoto(p,refined[(i+1)%4],frame));
 if(newLengths.some((v,i)=>Math.abs(v/originalLengths[i]-1)>.20))return null;
 const support=refined.map((p,i)=>edgeSupport(image,p,refined[(i+1)%4]));
 if(support.some(v=>v<.50)||support.reduce((a,b)=>a+b,0)/4<.67)return null;
 const oldSupport=corners.map((p,i)=>edgeSupport(image,p,corners[(i+1)%4]));
 if(support.reduce((a,b)=>a+b,0)+.08<oldSupport.reduce((a,b)=>a+b,0))return null;
 const displacementPx=Math.max(...refined.map((p,i)=>lengthInPhoto(p,corners[i],frame)));
 return {corners:refined,displacementPx,edgeSupport:support};
}

// A single target mark has less evidence than a rectangle. Require two
// separated, coherent edge rays locally as well as a strong subpixel corner.
// The UI must preview the proposed point; arbitrary endpoints remain manual.
function coherentCornerRays(image,p){
 const x=p.x*image.width,y=p.y*image.height;
 const strengths=[];
 for(let k=0;k<36;k++){
  const a=k*Math.PI/18,tx=Math.cos(a),ty=Math.sin(a),nx=-ty,ny=tx;
  let positive=0,negative=0;
  for(let d=5;d<=20;d+=1.5){
   const cx=x+d*tx,cy=y+d*ty;
   // Two-pixel average across either side suppresses isolated pixel noise.
   let best=0;
   for(const offset of [-1,0,1]){
    const px=cx+offset*nx,py=cy+offset*ny;
    let contrast=0;
    for(const w of [2,3,4])contrast+=imagePixel(image,px+w*nx,py+w*ny)-imagePixel(image,px-w*nx,py-w*ny);
    contrast/=3;
    const tangent=Math.abs(imagePixel(image,px+2*tx,py+2*ty)-imagePixel(image,px-2*tx,py-2*ty));
    if(Number.isFinite(contrast)&&Number.isFinite(tangent)&&Math.abs(contrast)>1.6*tangent&&Math.abs(contrast)>Math.abs(best))best=contrast;
   }
   if(best>=35)positive++;if(best<=-35)negative++;
  }
  if(Math.max(positive,negative)>=9)strengths.push(k);
 }
 return strengths.some(a=>strengths.some(b=>{const d=Math.min(Math.abs(a-b),36-Math.abs(a-b));return d>=5&&d<=13;}));
}
export function suggestTargetCorner(image,mark,frame){
 if(!image||!(image.gray instanceof Uint8Array)||image.gray.length!==image.width*image.height||!pointOk(mark)||!frame||!Number.isFinite(frame.w)||!Number.isFinite(frame.h)||frame.w<1||frame.h<1)return null;
 if(Math.abs((image.width/image.height)/(frame.w/frame.h)-1)>.015)return null;
 const scale=Math.min(image.width/frame.w,image.height/frame.h);
 const radius=clamp(3*scale,4,24),refined=refineImageCorner(image,mark,radius);
 if(!refined||!coherentCornerRays(image,refined))return null;
 const displacementPx=lengthInPhoto(mark,refined,frame);
 if(displacementPx>3.1)return null;
 return {point:refined,displacementPx};
}



// High-detail target crops use the original decoded photo geometry. Cropping
// changes neither the camera field of view nor any measurement coordinates:
// only the optional corner proposal is translated back into the full image.
export function targetRefinementCrop(width,height,mark,frame){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<128||height<128||width*height>8_100_000||!pointOk(mark)||!frame||!(frame.w>0&&frame.h>0))return null;
 if(Math.abs((width/height)/(frame.w/frame.h)-1)>.015)return null;
 const x=mark.x*width,y=mark.y*height;
 const side=Math.min(192,width,height);
 if(x<48||x>width-48||y<48||y>height-48)return null;
 return {originX:clamp(Math.round(x-side/2),0,width-side),originY:clamp(Math.round(y-side/2),0,height-side),width:side,height:side};
}
export function suggestTargetCornerInCrop(image,crop,fullWidth,fullHeight,mark,frame){
 const expected=targetRefinementCrop(fullWidth,fullHeight,mark,frame);
 if(!expected||!crop||Object.keys(expected).some(k=>expected[k]!==crop[k])||image?.width!==crop.width||image?.height!==crop.height)return null;
 const local={x:(mark.x*fullWidth-crop.originX)/crop.width,y:(mark.y*fullHeight-crop.originY)/crop.height};
 const localFrame={w:crop.width/fullWidth*frame.w,h:crop.height/fullHeight*frame.h};
 const suggested=suggestTargetCorner(image,local,localFrame);
 if(!suggested)return null;
 const point={x:(suggested.point.x*crop.width+crop.originX)/fullWidth,y:(suggested.point.y*crop.height+crop.originY)/fullHeight};
 const displacementPx=lengthInPhoto(mark,point,frame);
 return pointOk(point)&&displacementPx<=3.1?{point,displacementPx}:null;
}
