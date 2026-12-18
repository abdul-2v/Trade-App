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
