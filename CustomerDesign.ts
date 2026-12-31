import {useEffect,useState} from 'react';
import {AccessibilityInfo,Platform} from 'react-native';
import {theme} from './theme';

/** Customer-only visual rhythm. Use full 8-point increments for layout, and
 * 4/12 points for small relationships. Keep semantic colours in theme. */
export const customerVisual={
 space:{micro:4,small:8,inline:12,section:16,large:24,hero:32},
 type:{page:32,hero:28,section:20,title:17,body:15,secondary:14,caption:12,button:15},
 radius:{control:12,pill:24,card:24,sheet:28},
 colors:{canvas:'#FFFFFF',panel:'#F5F7F6',border:theme.colors.line,ink:theme.colors.ink,muted:theme.colors.muted,primary:theme.colors.darkTeal,accent:theme.colors.coralDark,glass:'rgba(255,255,255,0.96)',mapGround:'#E9EDEB',mapPark:'#D8E6D4',mapWater:'#BDD9E1',mapRoad:'#FFFFFF',mapMinorRoad:'#F6F8F7'},
 target:44,
} as const;

// Glass-inspired translucency is intentionally reserved for map overlays;
// no blur view, shaders or extra native package. Opaque on Android and when
// iOS Reduce Transparency is enabled or the setting cannot be determined.
export function useCustomerMapGlass(){
 const [glass,setGlass]=useState(false);
 useEffect(()=>{
  if(Platform.OS!=='ios')return;
  let live=true,changed=false;
  const subscription=AccessibilityInfo.addEventListener('reduceTransparencyChanged',reduced=>{changed=true;if(live)setGlass(!reduced);});
  AccessibilityInfo.isReduceTransparencyEnabled().then(reduced=>{if(live&&!changed)setGlass(!reduced);}).catch(()=>{if(live&&!changed)setGlass(false);});
  return()=>{live=false;subscription.remove();};
 },[]);
 return glass;
}
