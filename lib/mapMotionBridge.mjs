// Shared by both persistent native Leaflet WebViews. Device accessibility
// changes update the existing map rather than recreating the canvas/zoom.
export const MAP_MOTION_BRIDGE = `
function createTradarrMapMotion(map,nativeReduced){
 var media=window.matchMedia('(prefers-reduced-motion: reduce)');
 var applied=null;
 function isReduced(){return nativeReduced===true||media.matches;}
 function apply(){
  var reduced=isReduced();
  document.documentElement.classList.toggle('tradarr-reduced-motion',reduced);
  if(reduced&&applied===false)map.stop();
  applied=reduced;
 }
 window.tradarrSetReducedMotion=function(enabled){nativeReduced=enabled===true;apply();};
 if(media.addEventListener)media.addEventListener('change',apply);
 else if(media.addListener)media.addListener(apply);
 apply();
 return {
  isReduced:isReduced,
  move:function(center,zoom,options){
   // Leaflet treats duration:0 as absent and still runs a default flight.
   if(isReduced())return map.setView(center,zoom,{animate:false});
   return map.flyTo(center,zoom,options);
  }
 };
}
`;

export function updateMapMotionScript(reduced){
 return 'if(window.tradarrSetReducedMotion){window.tradarrSetReducedMotion('+
   (reduced===true?'true':'false')+');}true;';
}
