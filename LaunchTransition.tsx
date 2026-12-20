import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, StatusBar, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import TradarMark from './TradarMark';
import { theme } from './theme';

export type LaunchDestination = 'auth' | 'home' | 'other';
export type LaunchState = { ready: boolean; destination: LaunchDestination };

const NAVY='#0B2340';
const COVER='M0 0H400V957C326 930 264 981 190 973C109 964 53 996 0 978Z';
const ease=Easing.bezier(.22,.72,.22,1);

function Sheet({width,height,path,color}:{width:number;height:number;path:string;color:string}){
  return <Svg width={width} height={height} viewBox="0 0 400 1000" preserveAspectRatio="none">
    <Path d={path} fill={color}/>
  </Svg>;
}

function StartupCurtain({ready,destination,onComplete}:LaunchState & {onComplete:()=>void}){
  const {width,height}=useWindowDimensions();
  const insets=useSafeAreaInsets();
  const intro=useRef(new Animated.Value(0)).current;
  const reveal=useRef(new Animated.Value(0)).current;
  const [introDone,setIntroDone]=useState(false);
  const [reduced,setReduced]=useState<boolean|null>(null);
  const [foreground,setForeground]=useState(AppState.currentState!=='background'&&AppState.currentState!=='inactive');
  const [slow,setSlow]=useState(false);

  // Do not assume motion is enabled before the OS answers. A Settings
  // change wins over a pending initial read; a failed read stays still.
  useEffect(()=>{
    let mounted=true,received=false;
    const change=(enabled:boolean)=>{
      if(!mounted)return;
      received=true;setReduced(enabled);
    };
    const preference=AccessibilityInfo.addEventListener('reduceMotionChanged',change);
    const fallback=setTimeout(()=>{if(!received)change(true)},350);
    void AccessibilityInfo.isReduceMotionEnabled().then(value=>{
      if(!received)change(value);
    }).catch(()=>{if(!received)change(true)});
    const foregroundSubscription=AppState.addEventListener('change',state=>setForeground(state==='active'));
    const slowTimer=setTimeout(()=>{if(mounted)setSlow(true)},2000);
    return ()=>{
      mounted=false;
      clearTimeout(fallback);clearTimeout(slowTimer);
      preference.remove();foregroundSubscription.remove();
    };
  },[]);

  useEffect(()=>{
    if(reduced!==false||!foreground||introDone)return;
    let active=true;
    intro.setValue(0);
    const animation=Animated.timing(intro,{toValue:1,duration:620,easing:ease,useNativeDriver:true,isInteraction:false});
    animation.start(({finished})=>{if(active&&finished)setIntroDone(true)});
    return ()=>{active=false;animation.stop()};
  },[reduced,foreground,introDone,intro]);

  // Readiness comes from the actual auth/role gate, not a fake loading delay.
  // The destination is mounted underneath before uncovering it. No replay
  // after sign-in, navigation, token refresh, or resuming an existing screen.
  useEffect(()=>{
    if(!ready||reduced===null)return;
    if(reduced){onComplete();return;}
    if(!introDone||!foreground)return;
    let active=true;
    reveal.setValue(0);
    const animation=Animated.timing(reveal,{toValue:1,duration:760,easing:ease,useNativeDriver:true,isInteraction:false});
    // A bounded safety net prevents a stalled native animation from trapping
    // the user after authentication has already resolved.
    const fallback=setTimeout(()=>{if(active)onComplete()},1100);
    animation.start(({finished})=>{if(active&&finished)onComplete()});
    return ()=>{active=false;clearTimeout(fallback);animation.stop();reveal.setValue(0)};
  },[ready,reduced,introDone,foreground,reveal,onComplete]);

  const sheetHeight=height+Math.max(124,height*.16);
  const travel=sheetHeight+24;
  const sheetY=(start:number,end:number)=>reveal.interpolate({inputRange:[0,start,end,1],outputRange:[0,0,-travel,-travel],extrapolate:'clamp'});
  const frontY=reveal.interpolate({inputRange:[0,.87,1],outputRange:[0,-travel,-travel],extrapolate:'clamp'});
  const groupWidth=188,markSize=60;
  const groupLeft=(width-groupWidth)/2;
  const groupTop=height*.46-markSize/2;
  const authLeft=width<360?16:25;
  const shiftX=destination==='auth'?authLeft-groupLeft:0;
  const shiftY=insets.top+40-groupTop;
  const motion=reduced===false;
  return <View style={styles.overlay} pointerEvents="auto" accessible accessibilityLabel="Opening Tradar" accessibilityViewIsModal>
    <StatusBar barStyle="light-content"/>
    <Animated.View pointerEvents="none" style={[styles.sheet,{width,height:sheetHeight,transform:[{translateY:sheetY(.15,.99)}]}]}>
      <Sheet width={width} height={sheetHeight} path="M0 0H400V980C290 947 181 994 96 978C53 970 24 995 0 980Z" color="#E0704C"/>
    </Animated.View>
    <Animated.View pointerEvents="none" style={[styles.sheet,{width,height:sheetHeight,transform:[{translateY:sheetY(.065,.95)}]}]}>
      <Sheet width={width} height={sheetHeight} path="M0 0H400V958C312 938 230 992 148 974C75 957 31 994 0 984Z" color="#64C5B1"/>
    </Animated.View>
    <Animated.View pointerEvents="none" style={[styles.sheet,{width,height:sheetHeight,transform:[{translateY:frontY}]}]}>
      <Sheet width={width} height={sheetHeight} path={COVER} color={NAVY}/>
      <Animated.View style={[styles.fill,{opacity:motion?intro.interpolate({inputRange:[0,.35,1],outputRange:[0,.22,1]}):reduced===null?0:1}]}>
        <Svg width={width} height={sheetHeight} viewBox="0 0 400 1000" preserveAspectRatio="none">
          <Defs><ClipPath id="tradarLaunchCover"><Path d={COVER}/></ClipPath></Defs>
          <G clipPath="url(#tradarLaunchCover)">
            <Path d="M400 0H320C316 153 179 210 104 266C40 313 0 385 0 431V285C24 207 103 164 203 100C254 67 271 30 270 0Z" fill="#123F50"/>
            <Path d="M400 0H356C352 180 203 255 105 309C49 339 15 385 0 421V369C32 282 120 234 219 166C288 118 322 61 326 0Z" fill="#205F65"/>
            <Path d="M0 721C107 703 155 845 255 789C322 751 356 659 400 641V1000H0Z" fill="#103B46"/>
            <Path d="M0 771C111 753 166 876 262 824C324 791 360 735 400 698V1000H0Z" fill="#147568"/>
            <Path d="M0 826C105 808 172 926 273 864C337 825 371 775 400 764V1000H0Z" fill="#28A590"/>
            <Path d="M0 856C102 847 177 950 280 887C335 852 375 809 400 800V845C346 892 320 930 277 952C177 1004 106 905 0 910Z" fill="#81CFBD"/>
            <Path d="M0 907C106 891 177 994 281 933C335 901 376 855 400 846V1000H0Z" fill="#E0704C"/>
          </G>
        </Svg>
      </Animated.View>
    </Animated.View>
    <Animated.View pointerEvents="none" style={[styles.lockup,{left:groupLeft,top:groupTop,width:groupWidth,height:markSize,
      opacity:reveal.interpolate({inputRange:[0,.42,.83,1],outputRange:[1,1,0,0]}),
      transform:[
        {translateX:reveal.interpolate({inputRange:[0,.65,1],outputRange:[0,shiftX,shiftX]})},
        {translateY:reveal.interpolate({inputRange:[0,.65,1],outputRange:[0,shiftY,shiftY-30]})},
        {scale:reveal.interpolate({inputRange:[0,.65,1],outputRange:[1,.81,.76]})}
      ]}]}>
      <Animated.View style={{transform:[
        {translateX:motion?intro.interpolate({inputRange:[0,.3,1],outputRange:[64,64,0]}):reduced===null?64:0},
        {scale:motion?intro.interpolate({inputRange:[0,.32,1],outputRange:[.84,1.04,1]}):1}
      ]}}><TradarMark size={markSize}/></Animated.View>
      <Animated.View style={{opacity:motion?intro.interpolate({inputRange:[0,.43,.88,1],outputRange:[0,0,1,1]}):reduced===null?0:1,
        transform:[{translateX:motion?intro.interpolate({inputRange:[0,.42,1],outputRange:[-18,-18,0]}):0}]}}>
        <Text allowFontScaling={false} style={styles.wordmark}>Tradar</Text>
      </Animated.View>
    </Animated.View>
    {slow&&!ready?<View pointerEvents="none" style={[styles.waiting,{top:groupTop+markSize+25}]}><Text style={styles.waitingText}>Opening Tradar…</Text></View>:null}
  </View>;
}

/** Keep the actual authenticated workspace mounted behind a one-shot curtain. */
export default function LaunchTransition({ready,destination,children}:LaunchState & {children:React.ReactNode}){
  const [finished,setFinished]=useState(false);
  const complete=useCallback(()=>setFinished(true),[]);
  return <View style={styles.root}>
    <StatusBar barStyle="dark-content"/>
    <View style={styles.content} pointerEvents={finished?'auto':'none'} accessibilityElementsHidden={!finished} importantForAccessibility={finished?'auto':'no-hide-descendants'}>
      {children}
    </View>
    {!finished?<StartupCurtain ready={ready} destination={destination} onComplete={complete}/>:null}
  </View>;
}

const styles=StyleSheet.create({
  root:{flex:1,backgroundColor:theme.colors.customerBackground},
  content:{flex:1,minHeight:0},
  fill:{position:'absolute',top:0,right:0,bottom:0,left:0},
  overlay:{position:'absolute',top:0,right:0,bottom:0,left:0,zIndex:100,elevation:100,overflow:'hidden'},
  sheet:{position:'absolute',left:0,top:0},
  lockup:{position:'absolute',flexDirection:'row',alignItems:'center',gap:10},
  wordmark:{fontFamily:theme.font.heading,color:'#FFFFFF',fontSize:35,fontWeight:'800',letterSpacing:-1.5},
  waiting:{position:'absolute',left:20,right:20,alignItems:'center'},
  waitingText:{color:'#C6DEDB',fontSize:14,fontWeight:'500'},
});
