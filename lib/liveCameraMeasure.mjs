// Only use raycasts onto detected plane extents. Feature points and estimated
// or infinite-plane hits can report a foreground/background distance instead.
export function measuredPlanePoint(hits){
 if(!Array.isArray(hits))return null;
 for(const hit of hits){
  const p=hit?.transform?.position;
  if(hit?.type==='ExistingPlaneUsingExtent'&&Array.isArray(p)&&p.length===3&&p.every(Number.isFinite))return [...p];
 }
 return null;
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
export function measuredSurfaceSample(hits){
 const plane=measuredPlanePoint(hits);
 const depth=Array.isArray(hits)?hits.find(h=>{
  const p=h?.transform?.position;
  return h?.type==='DepthPoint'&&h.hasDepthData===true&&['lidar','arcore'].includes(h.depthSource)&&
   Number.isFinite(h.depthValue)&&h.depthValue>=.5&&h.depthValue<=5&&
   Number.isFinite(h.depthConfidence)&&h.depthConfidence>=.8&&h.depthConfidence<=1&&
   Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
 }):null;
 if(plane&&depth){
  const p=depth.transform.position;
  if(Math.hypot(...p.map((v,i)=>v-plane[i]))>.05)return {point:null,source:null,conflict:true};
  return {point:plane,source:'plane+depth',conflict:false};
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
