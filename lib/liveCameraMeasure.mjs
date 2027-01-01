/** @typedef {{position:number[],forward:number[],up:number[]}} CameraPose */
// Only use raycasts onto detected plane extents. Feature points and estimated
// or infinite-plane hits can report a foreground/background distance instead.
// ARKit/ARCore normally return hits in camera-distance order. If Viro also
// supplies a valid camera pose, explicitly preserve the nearest visible
// eligible hit even if the native bridge reorders mixed hit types.
function nearestVisible(hits,pose){
 if(!hits.length)return null;
 if(!pose)return hits[0];
 const ranked=hits.map(hit=>{
  const delta=hit.transform.position.map((v,i)=>v-pose.position[i]);
  return {hit,distance:Math.hypot(...delta),forward:delta.reduce((sum,v,i)=>sum+v*pose.forward[i],0)};
 }).filter(r=>r.forward>0&&r.distance>.01).sort((a,b)=>a.distance-b.distance);
 return ranked[0]?.hit??null;
}
/** @param {any} hits @param {CameraPose|null} [pose] */
export function measuredPlanePoint(hits,pose=null){
 if(!Array.isArray(hits))return null;
 const hit=nearestVisible(hits.filter(h=>h?.type==='ExistingPlaneUsingExtent'&&validVec(h?.transform?.position)),pose);
 return hit?[...hit.transform.position]:null;
}
export function distanceMetres(a,b){
 if(!Array.isArray(a)||!Array.isArray(b)||a.length!==3||b.length!==3||![...a,...b].every(Number.isFinite))return null;
 const distance=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
 return Number.isFinite(distance)&&distance>=.02?distance:null;
}

// A stability check, not a depth-accuracy guarantee. The same screen ray is
// sampled over multiple frames while the user holds the camera steady. Reject
// missing hits or jumps between planes instead of averaging them into a false
// position. 20 mm is an empirical jitter gate, not a claim of 20 mm accuracy.
export function stablePlanePoint(samples,maxSpread=.02){
 if(!Array.isArray(samples)||samples.length<3||!Number.isFinite(maxSpread)||maxSpread<=0||!samples.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))return null;
 for(let i=0;i<samples.length;i++)for(let j=i+1;j<samples.length;j++){
  if(Math.hypot(...samples[i].map((v,k)=>v-samples[j][k]))>maxSpread)return null;
 }
 // Choose the observed point nearest the other observations (medoid), not an
 // invented point between surfaces. Avoid arithmetic bias when one sample jitters.
 const sorted=samples.map(p=>({p,cost:samples.reduce((sum,q)=>sum+Math.hypot(...p.map((v,k)=>v-q[k])),0)})).sort((a,b)=>a.cost-b.cost);
 return [...sorted[0].p];
}

// Native Viro 3.5 can return a DepthPoint. Only consume an explicitly sourced,
// high-confidence sensor/ARCore point within its useful range. In particular,
// do not treat monocular model output or missing confidence as measured depth.
// A disagreeing stable plane suggests foreground/background ambiguity; reject
// that mark instead of averaging distances to different surfaces.
/** @param {any} hits @param {CameraPose|null} [pose] */
export function measuredSurfaceSample(hits,pose=null){
 const plane=measuredPlanePoint(hits,pose);
 const depth=Array.isArray(hits)?nearestVisible(hits.filter(h=>{
  const p=h?.transform?.position;
  return h?.type==='DepthPoint'&&h.hasDepthData===true&&['lidar','arcore'].includes(h.depthSource)&&
   Number.isFinite(h.depthValue)&&h.depthValue>=.5&&h.depthValue<=5&&
   Number.isFinite(h.depthConfidence)&&h.depthConfidence>=.8&&h.depthConfidence<=1&&
   Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
 }),pose):null;
 if(plane&&depth){
  const p=depth.transform.position;
  if(Math.hypot(...p.map((v,i)=>v-plane[i]))>.05)return {point:null,source:null,conflict:true};
  return {point:plane,source:Math.hypot(...p.map((v,i)=>v-plane[i]))<=.02?'plane+depth':'plane',conflict:false};
 }
 if(plane)return {point:plane,source:'plane',conflict:false};
 if(depth)return {point:[...depth.transform.position],source:depth.depthSource,conflict:false};
 return {point:null,source:null,conflict:false};
}
export function stableSurfaceSamples(samples,maxSpread=.02){
 if(!Array.isArray(samples)||samples.length<3||samples.some(s=>!s?.point||s.conflict))return null;
 const sources=samples.map(s=>s.source);
 if(sources.some(s=>!['plane','plane+depth','lidar','arcore'].includes(s)))return null;
 const planeOnly=sources.every(s=>s==='plane'||s==='plane+depth');
 // Do not combine mismatched depth estimates or alternate plane and depth-only.
 if(!planeOnly&&!sources.every(s=>s===sources[0]))return null;
 const point=stablePlanePoint(samples.map(s=>s.point),maxSpread);
 if(!point)return null;
 return {point,source:planeOnly?(sources.every(s=>s==='plane+depth')?'plane+depth':'plane'):sources[0]};
}

// Viro exposes world-space camera position, forward and up (not just Euler
// angles). Monitor the actual ray's pose while taking a multi-frame mark.
const validVec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const unitVec=v=>{if(!validVec(v))return null;const length=Math.hypot(...v);return length>.5&&length<1.5?v.map(x=>x/length):null;};
export function cameraPose(transform){
 const value=transform?.position?transform:transform?.cameraTransform;
 const forward=unitVec(value?.forward),up=unitVec(value?.up);
 if(!validVec(value?.position)||!forward||!up||Math.abs(forward.reduce((sum,v,i)=>sum+v*up[i],0))>.05)return null;
 return {position:[...value.position],forward,up};
}
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// Orientation change includes roll as well as yaw/pitch. This is a
// conservative observed-motion gate, not a confidence interval for AR accuracy.
export function cameraPoseExcursion(a,b){
 if(!a||!b)return null;
 const rightA=unitVec(cross(a.forward,a.up)),rightB=unitVec(cross(b.forward,b.up));
 if(!rightA||!rightB)return null;
 const trace=dot(rightA,rightB)+dot(a.up,b.up)+dot(a.forward,b.forward);
 return {translation:Math.hypot(...a.position.map((v,i)=>v-b.position[i])),rotation:Math.acos(Math.max(-1,Math.min(1,(trace-1)/2)))};
}
export function cameraPoseMoved(a,b,{translation=.01,angle=.6}={}){
 const motion=cameraPoseExcursion(a,b);
 return !!motion&&(motion.translation>translation||motion.rotation>angle*Math.PI/180);
}
export function observedRayMotion(motion,range){
 if(!motion||!Number.isFinite(motion.translation)||!Number.isFinite(motion.rotation)||motion.translation<0||motion.rotation<0||motion.rotation>Math.PI||!Number.isFinite(range)||range<=0)return null;
 return motion.translation+2*range*Math.sin(motion.rotation/2);
}
// Report the largest observed displacement between actual accepted samples.
// This measures repeatability, not absolute accuracy or a guaranteed bound.
export function observedSpread(samples){
 if(!Array.isArray(samples)||samples.length<2||!samples.every(validVec))return null;
 let maximum=0;
 for(let i=0;i<samples.length;i++)for(let j=i+1;j<samples.length;j++)maximum=Math.max(maximum,Math.hypot(...samples[i].map((v,k)=>v-samples[j][k])));
 return maximum;
}


// Longer camera rays magnify angular jitter; gather more independent frame
// observations and apply a tighter observed-motion gate at range. The gates
// are a conservative product policy, not calibrated absolute error bounds.
export function longRangeSamplingPolicy(rangeMetres){
 if(!Number.isFinite(rangeMetres)||rangeMetres<2)return {samples:5,spread:.02,motion:.02};
 if(rangeMetres<3.5)return {samples:7,spread:.018,motion:.015};
 return {samples:9,spread:.015,motion:.012};
}
