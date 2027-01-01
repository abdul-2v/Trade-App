// Lens-assisted metric plane pose, independent of the entered camera distance.
// Pinhole projection: OpenCV calib3d camera model. Optimise 6 degrees of freedom
// (rigid orientation and translation) rather than unconstrained 8-DOF homography.
// Only use with an actual matching lens/FOV and a flat, measured rectangle.
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const norm=a=>Math.hypot(...a);
const scale=(a,k)=>a.map(v=>v*k);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const unit=a=>{const n=norm(a);return n>1e-12?scale(a,1/n):null;};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const uv=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5],[0,-.5],[.5,0],[0,.5],[-.5,0]];
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1;
function solve(matrix,rhs){
 const n=rhs.length,m=matrix.map((r,i)=>[...r,rhs[i]]);
 for(let i=0;i<n;i++){
  let pivot=i;for(let j=i+1;j<n;j++)if(Math.abs(m[j][i])>Math.abs(m[pivot][i]))pivot=j;
  if(Math.abs(m[pivot][i])<1e-14)return null;
  [m[i],m[pivot]]=[m[pivot],m[i]];const d=m[i][i];for(let k=i;k<=n;k++)m[i][k]/=d;
  for(let j=0;j<n;j++)if(j!==i){const f=m[j][i];for(let k=i;k<=n;k++)m[j][k]-=f*m[i][k];}
 }
 const v=m.map(r=>r[n]);return v.every(Number.isFinite)?v:null;
}
function rotate(v,d){
 const angle=norm(d);if(angle<1e-12)return add(v,cross(d,v));
 const a=scale(d,1/angle),c=Math.cos(angle),s=Math.sin(angle);
 return add(add(scale(v,c),scale(cross(a,v),s)),scale(a,dot(a,v)*(1-c)));
}
function stepPose(p,d,k=1){
 const a=scale(d.slice(0,3),k);
 return {u:rotate(p.u,a),v:rotate(p.v,a),t:add(p.t,scale(d.slice(3),k))};
}
function homographySeed(q,W,H){
 const [a,b,c,d]=q;
 const dx1=b[0]-c[0],dx2=d[0]-c[0],dx3=a[0]-b[0]+c[0]-d[0];
 const dy1=b[1]-c[1],dy2=d[1]-c[1],dy3=a[1]-b[1]+c[1]-d[1];
 const det=dx1*dy2-dx2*dy1;if(Math.abs(det)<1e-9)return null;
 const g=(dx3*dy2-dx2*dy3)/det,h=(dx1*dy3-dx3*dy1)/det;
 const colU=[b[0]-a[0]+g*b[0],b[1]-a[1]+g*b[1],g],colV=[d[0]-a[0]+h*d[0],d[1]-a[1]+h*d[1],h];
 const U=scale(colU,1/W),V=scale(colV,1/H);
 const size=(norm(U)+norm(V))/2;if(size<1e-9)return null;
 const u=unit(U),v=u&&unit(sub(V,scale(u,dot(V,u))));if(!u||!v)return null;
 const t=scale(add([a[0],a[1],1],scale(add(colU,colV),.5)),1/size);
 return t[2]>0?{u,v,t}:null;
}
function flatSeed(q,W,H){
 const center=q.slice(0,4).reduce((s,p)=>add(s,scale(p,.25)),[0,0]);
 const x=scale(add(sub(q[1],q[0]),sub(q[2],q[3])),.5);
 const y=scale(add(sub(q[3],q[0]),sub(q[2],q[1])),.5);
 const u=unit([x[0],x[1],0]);if(!u)return null;
 const v=[-u[1],u[0],0];if(dot(v,[y[0],y[1],0])<=0)return null;
 const z=(W/norm(x)+H/norm(y))/2;
 return Number.isFinite(z)&&z>0?{u,v,t:[center[0]*z,center[1]*z,z]}:null;
}
function refine(seed,world,observed){
 let p=seed;
 const residual=pose=>{
  const out=[];
  for(let i=0;i<world.length;i++){
   const [x,y]=world[i],P=add(pose.t,add(scale(pose.u,x),scale(pose.v,y)));
   if(P[2]<=.002||!P.every(Number.isFinite))return null;
   out.push(P[0]/P[2]-observed[i][0],P[1]/P[2]-observed[i][1]);
  }
  return out;
 };
 let r=residual(p);if(!r)return null;
 let loss=dot(r,r),lambda=1e-5;
 for(let i=0;i<22;i++){
  const j=[];
  for(let k=0;k<6;k++){
   const d=Array(6).fill(0),epsilon=1e-5*Math.max(1,k>=3?p.t[2]:1);d[k]=epsilon;
   const plus=residual(stepPose(p,d)),minus=residual(stepPose(p,d,-1));
   if(!plus||!minus)return null;
   j.push(plus.map((v,l)=>(v-minus[l])/(2*epsilon)));
  }
  const A=j.map((row,a)=>j.map((col,b)=>dot(row,col)+(a===b?lambda*Math.max(1e-10,dot(row,row)):0)));
  const d=solve(A,j.map(row=>-dot(row,r)));if(!d)break;
  if(norm(d)<1e-8)break;
  const trial=stepPose(p,d),rr=residual(trial),next=rr?dot(rr,rr):Infinity;
  if(next<loss){p=trial;r=rr;loss=next;lambda=Math.max(1e-9,lambda*.3);}
  else lambda=Math.min(1e6,lambda*10);
 }
 return {pose:p,loss,r};
}
export function fitCalibratedPlane(reference,widthMm,heightMm,frame,focal35){
 if(!frame||![frame.w,frame.h,widthMm,heightMm,focal35].every(Number.isFinite)||frame.w<=0||frame.h<=0||widthMm<1||heightMm<1||widthMm>100000||heightMm>100000||focal35<8||focal35>300||!Array.isArray(reference)||![4,8].includes(reference.length)||!reference.every(valid))return null;
 const f=Math.hypot(frame.w,frame.h)*focal35/Math.hypot(36,24),sf=Math.max(widthMm,heightMm),W=widthMm/sf,H=heightMm/sf;
 const ray=p=>[(p.x-.5)*frame.w/f,(p.y-.5)*frame.h/f,1];
 const measured=reference.map(p=>ray(p).slice(0,2));
 const corners=measured.slice(0,4),edges=corners.map((p,i)=>sub(corners[(i+1)%4],p)),lengths=edges.map(norm);
 if(Math.min(...lengths)*f<Math.min(frame.w,frame.h)*.025)return null;
 const turns=edges.map((e,i)=>(e[0]*edges[(i+1)%4][1]-e[1]*edges[(i+1)%4][0])/(lengths[i]*lengths[(i+1)%4]));
 if(!turns.every(v=>v>.12))return null;
 const world=uv.slice(0,reference.length).map(([x,y])=>[x*W,y*H]);
 const flat=flatSeed(corners,W,H),hom=homographySeed(corners,W,H);
 const seeds=[flat,hom].filter(Boolean);
 // At long range, the opposite planar tilt may have almost the same
 // reprojection error. Evaluate both basins, never silently pick an ambiguous
 // distant extrapolation from two equally plausible poses.
 if(hom){const u=[hom.u[0],hom.u[1],-hom.u[2]],v=[hom.v[0],hom.v[1],-hom.v[2]];seeds.push({u,v,t:hom.t});}
 if(flat){for(const angle of [.35,-.35])seeds.push(stepPose(flat,[angle,angle,0,0,0,0]));}
 const fits=seeds.map(p=>refine(p,world,measured)).filter(Boolean).sort((a,b)=>a.loss-b.loss);
 if(!fits.length)return null;
 const best=fits[0],maxResidualPx=Math.max(...world.map((_,i)=>Math.hypot(best.r[2*i],best.r[2*i+1])*f));
 const rmsResidualPx=Math.sqrt(best.loss/world.length)*f;
 if(maxResidualPx>Math.max(2,Math.min(...lengths)*f*.035))return null;
 function transform(p,pose){
  if(!valid(p))return null;
  const n=cross(pose.u,pose.v),r=ray(p),d=dot(n,r),constant=dot(n,pose.t);
  if(Math.abs(d)/norm(r)<.10||constant*d<=0)return null;
  const hit=scale(r,constant/d),relative=sub(hit,pose.t);
  const x=dot(relative,pose.u)*sf,y=dot(relative,pose.v)*sf;
  if(![x,y].every(Number.isFinite)||Math.abs(x)>widthMm*8.5||Math.abs(y)>heightMm*8.5||hit[2]*sf>50000)return null;
  return [x,y];
 }
 const transformBest=p=>transform(p,best.pose);
 const alternatives=fits.filter(v=>Math.sqrt(v.loss/world.length)*f<=rmsResidualPx+.35).map(v=>p=>transform(p,v.pose));
 return {transform:transformBest,alternatives,rmsResidualPx,maxResidualPx,rangeMm:best.pose.t[2]*sf};
}
// A bounded, photo-session cache. The fitted plane depends on the reference,
// lens and display dimensions, never the target marks. Reuse the exact same
// fit when users nudge or choose another target; cache failed fits as well.
export function createCalibratedPlaneCache(){
 const entries=new Map();
 return {get(reference,widthMm,heightMm,frame,focal35){
  const key=JSON.stringify([reference.map(p=>[p?.x,p?.y]),widthMm,heightMm,frame?.w,frame?.h,focal35]);
  if(entries.has(key)){
   const hit=entries.get(key);entries.delete(key);entries.set(key,hit);return hit;
  }
  const fit=fitCalibratedPlane(reference,widthMm,heightMm,frame,focal35);
  entries.set(key,fit);
  if(entries.size>32)entries.delete(entries.keys().next().value);
  return fit;
 }};
}
/** @param {any[]} points @param {number} widthMm @param {number} heightMm @param {any} frame @param {number} focal35 @param {ReturnType<typeof createCalibratedPlaneCache>|null} [cache] @returns {{mm:number,rangeMm:number,rmsResidualPx:number}|null} */
export function calibratedRectangleMeasurement(points,widthMm,heightMm,frame,focal35,cache=null){
 if(!frame||!Array.isArray(points)||![6,10].includes(points.length))return null;
 const ref=points.slice(0,-2),targets=points.slice(-2);
 if(!targets.every(valid)||Math.hypot((targets[0].x-targets[1].x)*frame.w,(targets[0].y-targets[1].y)*frame.h)<Math.min(frame.w,frame.h)*.01)return null;
 const fit=cache?cache.get(ref,widthMm,heightMm,frame,focal35):fitCalibratedPlane(ref,widthMm,heightMm,frame,focal35);if(!fit)return null;
 const measure=fn=>{const a=fn(targets[0]),b=fn(targets[1]);return a&&b?norm(sub(a,b)):null;};
 const mm=measure(fit.transform);
 if(mm==null||!Number.isFinite(mm)||mm<=0||mm>100000)return null;
 const values=fit.alternatives.map(measure);
 if(values.some(v=>!Number.isFinite(v)||Math.abs(v/mm-1)>.05))return null;
 return {mm,rangeMm:fit.rangeMm,rmsResidualPx:fit.rmsResidualPx};
}

// Use a small explicit set of perturbations, not a statistical confidence
// interval. Report unresolved cases rather than claiming a tiny error margin.
/** @param {any[]} points @param {number} widthMm @param {number} heightMm @param {any} frame @param {number} focal35 @param {number|null} [toleranceMm] @param {number} [focalFraction] @param {ReturnType<typeof createCalibratedPlaneCache>|null} [cache] @returns {{unstable:boolean,relative:number,lowMm?:number,highMm?:number}|null} */
export function calibratedPlaneSensitivity(points,widthMm,heightMm,frame,focal35,toleranceMm=null,focalFraction=.03,cache=null){
 if(!Number.isFinite(focalFraction)||focalFraction<.01||focalFraction>.25)return null;
 const base=calibratedRectangleMeasurement(points,widthMm,heightMm,frame,focal35,cache);
 if(!base)return null;
 const trials=[base.mm];
 const take=(p,w=widthMm,h=heightMm,f=focal35)=>{const value=calibratedRectangleMeasurement(p,w,h,frame,f,cache)?.mm;if(value==null)return false;trials.push(value);return true;};
 const unstable={unstable:true,relative:1};
 // Opposing perimeter/target perturbations challenge scale, tilt and endpoints.
 // Four sign patterns cover both axes and correlated placement shifts.
 const patterns=[
  (i,axis)=>i%2?1:-1,
  (i,axis)=>Math.floor(i/2)%2?1:-1,
  (i,axis)=>axis==='x'?(i%2?1:-1):(Math.floor(i/2)%2?1:-1),
 ];
 for(const pattern of patterns)for(const sign of [-1,1]){
  const p=points.map((v,i)=>({x:Math.max(0,Math.min(1,v.x+sign*pattern(i,'x')*2/frame.w)),y:Math.max(0,Math.min(1,v.y+sign*pattern(i,'y')*2/frame.h))}));if(!take(p))return unstable;
 }
 // Test independent target-only changes. Correlated reference and target
 // movement can cancel at distance; this keeps endpoint error distinct.
 for(const i of [points.length-2,points.length-1])for(const axis of ['x','y'])for(const sign of [-1,1]){
  const p=points.map((v,j)=>j===i?{...v,[axis]:Math.max(0,Math.min(1,v[axis]+sign*2/(axis==='x'?frame.w:frame.h)))}:v);
  if(!take(p))return unstable;
 }
 for(const sign of [-1,1])if(!take(points,widthMm,heightMm,focal35*(1+sign*focalFraction)))return unstable;
 if(toleranceMm!=null){
  if(!Number.isFinite(toleranceMm)||toleranceMm<0||toleranceMm>=Math.min(widthMm,heightMm)/2)return null;
  for(const a of [-1,1])for(const b of [-1,1])if(!take(points,widthMm+a*toleranceMm,heightMm+b*toleranceMm))return unstable;
 }
 const lowMm=Math.min(...trials),highMm=Math.max(...trials),relative=Math.max(base.mm-lowMm,highMm-base.mm)/base.mm;
 return relative>=.5?{unstable:true,relative}:{unstable:false,lowMm,highMm,relative};
}
