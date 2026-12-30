import React,{useEffect,useRef} from 'react';
import {Animated,Easing,StyleSheet,View} from 'react-native';
import Svg,{Circle,Ellipse,Path,Rect} from 'react-native-svg';
import {useAppForeground,useReducedMotion} from './Motion';
import {DISCOVER_CYCLE_MS,DISCOVER_REST_PHASE,DISCOVER_OPACITY,DISCOVER_ROUTE_TIMES,DISCOVER_ROUTE_OFFSETS} from './lib/customerDiscoverMotion.mjs';

// The house and cards never move. Only the internal highlights and the
// little progress signal animate, within the original fixed-size artwork.
// All animated properties are native-driver opacity/translation: no JS timer.
export default function CustomerDiscoverArtwork({width}:{width:number}){
 const reduced=useReducedMotion(),foreground=useAppForeground();
 const phase=useRef(new Animated.Value(DISCOVER_REST_PHASE)).current;
 useEffect(()=>{
  phase.stopAnimation();
  if(reduced||!foreground){phase.setValue(DISCOVER_REST_PHASE);return;}
  phase.setValue(0);
  const loop=Animated.loop(Animated.timing(phase,{
   toValue:1,duration:DISCOVER_CYCLE_MS,easing:Easing.linear,useNativeDriver:true,isInteraction:false
  }));
  loop.start();
  return()=>loop.stop();
 },[phase,reduced,foreground]);
 const signalX=phase.interpolate({
  inputRange:DISCOVER_ROUTE_TIMES,
  outputRange:DISCOVER_ROUTE_OFFSETS.map(offset=>offset*width/180),
  extrapolate:'clamp'
 });
 return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
  style={{width,height:width*0.64,flexShrink:0,overflow:'hidden'}}>
  <Svg width="100%" height="100%" viewBox="0 0 180 115">

 <Ellipse cx={90} cy={52} rx={82} ry={49} fill="#F0F6F3"/>
 <Path d="M15 53C15 30 34 16 57 13M129 15C151 22 167 38 167 60" stroke="#D3E6DE" strokeWidth={1.25} fill="none" strokeDasharray="3 5" strokeLinecap="round"/>
 <Ellipse cx={90} cy={99} rx={76} ry={4} fill="#DDEBE4"/>
 <Rect x={119} y={16} width={12} height={31} rx={2} fill="#9FBFAF" stroke="#426E65" strokeWidth={1.6}/>
 <Path d="M47 48L90 15L133 48V95Q133 100 128 100H52Q47 100 47 95Z" fill="#FFFFFF" stroke="#306B61" strokeWidth={1.9} strokeLinejoin="round"/>
 <Path d="M50 48L90 17L130 48Z" fill="#DFEEE7"/>
 <Path d="M90 15L137 49L133 55L90 23L47 55L43 49Z" fill="#105A51" stroke="#105A51" strokeWidth={1.4} strokeLinejoin="round"/>
 <Path d="M49 48L90 17L132 48" stroke="#78A89A" strokeWidth={1.4} strokeLinecap="round" fill="none"/>
 <Circle cx={90} cy={36} r={5.3} fill="#FFFFFF" stroke="#70A294" strokeWidth={1.5}/>
 <Path d="M90 31V41M85 36H95" stroke="#70A294" strokeWidth={1.1}/>
 <Path d="M79 100V80Q79 68 90 68Q101 68 101 80V100Z" fill="#AFD0BF" stroke="#2F6D62" strokeWidth={1.8} strokeLinejoin="round"/>
 <Path d="M84 99V81Q84 74 90 74" stroke="#D8E9DF" strokeWidth={1.15} strokeLinecap="round" fill="none"/>
 <Circle cx={96} cy={88} r={1.35} fill="#23665B"/>
 <Rect x={57} y={56} width={18} height={18} rx={2.1} fill="#B9D6C8" stroke="#467E72" strokeWidth={1.45}/>
 <Rect x={105} y={56} width={18} height={18} rx={2.1} fill="#B9D6C8" stroke="#467E72" strokeWidth={1.45}/>
 <Path d="M66 56V74M57 65H75M114 56V74M105 65H123" stroke="#467E72" strokeWidth={1.15}/>
 <Rect x={6} y={59} width={49} height={43} rx={8} fill="#B9D3C7" opacity={0.47}/>
 <Rect x={4} y={56} width={49} height={43} rx={8} fill="#FFFFFF" stroke="#82AC9F" strokeWidth={1.5}/>
 <Path d="M12 56H45Q53 56 53 64V69H4V64Q4 56 12 56Z" fill="#276D64"/>
 <Path d="M15 53V60M42 53V60" stroke="#9EC2B4" strokeWidth={2.3} strokeLinecap="round"/>
 <Path d="M12 65H25" stroke="#BAD8CC" strokeWidth={1.2} strokeLinecap="round"/>
 <Rect x={12} y={75} width={8} height={6} rx={1.5} fill="#DCEBE3"/>
 <Rect x={25} y={75} width={8} height={6} rx={1.5} fill="#DCEBE3"/>
 <Rect x={38} y={75} width={8} height={6} rx={1.5} fill="#DCEBE3"/>
 <Rect x={12} y={85} width={8} height={6} rx={1.5} fill="#DCEBE3"/>
 <Rect x={25} y={85} width={8} height={6} rx={1.5} fill="#DCEBE3"/>
 <Rect x={38} y={85} width={8} height={6} rx={1.5} fill="#DCEBE3"/>
 <Path d="M135 54H160L174 68V94Q174 102 166 102H135Q128 102 128 94V62Q128 54 135 54Z" fill="#B9D3C7" opacity={0.48}/>
 <Path d="M134 51H158L172 65V92Q172 99 165 99H134Q126 99 126 91V59Q126 51 134 51Z" fill="#FFFFFF" stroke="#82AC9F" strokeWidth={1.5} strokeLinejoin="round"/>
 <Path d="M158 51V65H172Z" fill="#BBD7C9" stroke="#82AC9F" strokeWidth={1.3} strokeLinejoin="round"/>
 <Path d="M134 70H162M134 76H155M134 82H145M134 88H143" stroke="#D3E6DD" strokeWidth={2.3} strokeLinecap="round"/>
 <Circle cx={159} cy={88} r={8} fill="#EAF3EE" stroke="#C2DCD0" strokeWidth={1.15}/>
 <Path d="M155.5 88L158 90.5L162.5 85.5" stroke="#A2C4B5" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
 <Path d="M29 109H151" stroke="#C8DDD4" strokeWidth={1.15} strokeDasharray="2 4" fill="none" strokeLinecap="round"/>
 <Circle cx={29} cy={109} r={2.4} fill="#9DBEB1"/>
 <Circle cx={90} cy={109} r={2.4} fill="#9DBEB1"/>
 <Circle cx={151} cy={109} r={2.4} fill="#9DBEB1"/>
 <Circle cx={149} cy={23} r={2.1} fill="#D6E9DF"/>
 <Circle cx={35} cy={28} r={1.7} fill="#D6E9DF"/>
  </Svg>
  <Animated.View style={[StyleSheet.absoluteFillObject,{opacity:phase.interpolate(DISCOVER_OPACITY.calendar)}]}>
   <Svg width="100%" height="100%" viewBox="0 0 180 115">
    <Rect x={36.5} y={83} width={11} height={10} rx={3.5} fill="#E77951"/>
 <Path d="M39 87.8L41.1 90L45 86" stroke="#FFFFFF" strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
   </Svg>
  </Animated.View>
  <Animated.View style={[StyleSheet.absoluteFillObject,{opacity:phase.interpolate(DISCOVER_OPACITY.home)}]}>
   <Svg width="100%" height="100%" viewBox="0 0 180 115">
    <Rect x={58} y={57} width={16} height={16} rx={1.4} fill="#F7D8AA"/>
 <Rect x={106} y={57} width={16} height={16} rx={1.4} fill="#F7D8AA"/>
 <Path d="M66 57V73M58 65H74M114 57V73M106 65H122" stroke="#A88F61" strokeWidth={1.05}/>
 <Path d="M87 5V1M76 8L73 4M103 8L106 4" stroke="#EA8258" strokeWidth={2} strokeLinecap="round"/>
   </Svg>
  </Animated.View>
  <Animated.View style={[StyleSheet.absoluteFillObject,{opacity:phase.interpolate(DISCOVER_OPACITY.document)}]}>
   <Svg width="100%" height="100%" viewBox="0 0 180 115">
    <Path d="M134 70H162M134 76H155M134 82H145M134 88H143" stroke="#6DA693" strokeWidth={2.3} strokeLinecap="round"/>
   </Svg>
  </Animated.View>
  <Animated.View style={[StyleSheet.absoluteFillObject,{opacity:phase.interpolate(DISCOVER_OPACITY.check)}]}>
   <Svg width="100%" height="100%" viewBox="0 0 180 115">
    <Circle cx={159} cy={88} r={8} fill="#1D7768"/>
 <Path d="M155.4 88L158 90.6L162.8 85.6" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none"/>
 <Path d="M171 82L174 79M174 87H177" stroke="#E77951" strokeWidth={1.8} strokeLinecap="round"/>
   </Svg>
  </Animated.View>
  <Animated.View style={[StyleSheet.absoluteFillObject,{opacity:phase.interpolate(DISCOVER_OPACITY.signal),transform:[{translateX:signalX}]}]}>
   <Svg width="100%" height="100%" viewBox="0 0 180 115">
    <Circle cx={29} cy={109} r={5.1} fill="#E77951" opacity={0.18}/>
 <Circle cx={29} cy={109} r={3.4} fill="#E77951" stroke="#FFFFFF" strokeWidth={0.8}/>
   </Svg>
  </Animated.View>
 </View>;
}
