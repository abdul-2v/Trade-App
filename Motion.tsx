import React, { useEffect, useLayoutEffect, useRef } from 'react';
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { theme } from './theme';
import {createMotionPreference} from './lib/motionPreference.mjs';

// Use React Native's built-in Animated API; no extra native package or rebuild.
const motionPreference=createMotionPreference(()=>AccessibilityInfo.isReduceMotionEnabled());
AccessibilityInfo.addEventListener('reduceMotionChanged',motionPreference.change);
AppState.addEventListener('change',state=>{if(state==='active')void motionPreference.refresh();});
void motionPreference.refresh();
/** Active loops stop immediately when reduced motion is changed in Settings. */
export function useReducedMotion(){
 return React.useSyncExternalStore(motionPreference.subscribe,motionPreference.snapshot,()=>true);
}

/** Do not keep decorative animations looping when the app is backgrounded. */
export function useAppForeground(){
 const [foreground,setForeground]=React.useState(AppState.currentState==='active');
 useEffect(()=>{
  const subscription=AppState.addEventListener('change',state=>{
   setForeground(state==='active');
  });
  setForeground(AppState.currentState==='active');
  return()=>subscription.remove();
 },[]);
 return foreground;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type MotionPressableProps = PressableProps & {
  pressScale?: number;
  disableFlash?: boolean;
};

/**
 * Premium tactile feedback: light press-in, smooth release, one teal highlight.
 * No spring overshoot, wrapper, layout shift or intercepted accessibility tap.
 */
export function MotionPressable({
  style,
  onPressIn,
  onPressOut,
  disabled,
  pressScale = 0.969,
  disableFlash = false,
  children,
  onPress,
  ...rest
}: MotionPressableProps) {
  const [scale] = React.useState(()=>new Animated.Value(1));
  const [flash] = React.useState(()=>new Animated.Value(0));
  const [lift] = React.useState(()=>new Animated.Value(0));
  // Match the existing button/card shape instead of drawing a square halo
  // over circular avatar buttons or pill-shaped primary actions.
  const flattenedStyle=StyleSheet.flatten(style as StyleProp<ViewStyle>);
  const flashRadius=typeof flattenedStyle?.borderRadius==='number'
    ?flattenedStyle.borderRadius:16;

  useEffect(()=>{
    const stop=()=>{scale.stopAnimation();flash.stopAnimation();lift.stopAnimation();};
    const unsubscribe=motionPreference.subscribe(()=>{
      if(!motionPreference.snapshot())return;
      stop();scale.setValue(1);flash.setValue(0);lift.setValue(0);
    });
    return()=>{unsubscribe();stop();};
  },[scale,flash,lift]);

  const animatePress = (pressed:boolean) => {
    if(motionPreference.snapshot()){
      scale.setValue(1);lift.setValue(0);return;
    }
    scale.stopAnimation();lift.stopAnimation();
    Animated.parallel([
      Animated.timing(scale,{
        toValue:pressed?pressScale:1,duration:pressed?80:115,
        easing:pressed?Easing.out(Easing.quad):Easing.out(Easing.cubic),
        useNativeDriver:true,isInteraction:false
      }),
      Animated.timing(lift,{
        toValue:pressed?1.4:0,duration:pressed?80:115,
        easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false
      }),
    ]).start();
  };

  const activate = (event: Parameters<NonNullable<PressableProps['onPress']>>[0]) => {
    if (!disabled && !motionPreference.snapshot() && !disableFlash) {
      flash.stopAnimation();
      flash.setValue(0);
      Animated.sequence([
        Animated.timing(flash,{toValue:1,duration:80,
          easing:Easing.out(Easing.quad),useNativeDriver:true,isInteraction:false}),
        Animated.timing(flash,{toValue:0,duration:170,
          easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false}),
      ]).start();
    }
    onPress?.(event);
  };

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      onPress={activate}
      disabled={disabled}
      onPressIn={event => {
        if (!disabled) animatePress(true);
        onPressIn?.(event);
      }}
      onPressOut={event => {
        animatePress(false);
        onPressOut?.(event);
      }}
      style={[style as StyleProp<ViewStyle>,{transform:[{translateY:lift},{scale}]}]}
    >
      {typeof children === 'function' ? children : (
        <>
          {children}
          {!disableFlash?<Animated.View pointerEvents="none" style={{
            position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
            borderRadius: flashRadius, borderWidth: 1.5, borderColor: '#73C5B1',
            backgroundColor: '#3F927D22',
            opacity: flash.interpolate({inputRange:[0,1],outputRange:[0,.88]}),
            transform: [{scale:flash.interpolate({inputRange:[0,1],outputRange:[.975,1.018]})}],
          }} />:null}
        </>
      )}
    </AnimatedPressable>
  );
}

/** Polished feature entrance: visible, restrained fade with no overshoot. */
export function FadeSlideIn({ children, delay = 0, style, quick=false }: React.PropsWithChildren<{ delay?: number; style?: StyleProp<ViewStyle>; quick?:boolean }>) {
  const reduced=useReducedMotion();
  const progress = useRef(new Animated.Value(reduced ? 1 : 0)).current;

  useEffect(() => {
    if (reduced) { progress.stopAnimation();progress.setValue(1); return; }
    const animation = Animated.timing(progress, {
      toValue: 1, delay:quick?0:delay, duration: quick?135:290,
      easing: Easing.out(Easing.cubic), useNativeDriver: true,isInteraction:false,
    });
    animation.start();
    return () => animation.stop();
  }, [delay, progress, reduced,quick]);

  return (
    <Animated.View style={[style,{
      opacity: quick?progress.interpolate({inputRange:[0,1],outputRange:[.94,1]}):progress,
      transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [quick?5:17, 0] }) }],
    }]}>{children}</Animated.View>
  );
}

/**
 * Tab-aware transition. Slide comes from the direction of navigation instead
 * of every screen moving right. Reduced-motion users see an immediate change.
 */
const lastTabIndex:{customer:number;trade:number}={customer:-1,trade:-1};
let lastTradeRoute='';
const customerTabs:Record<string,number>={home:0,map:1,discover:2,requests:3,messages:4,
 customerProfile:5,grid:2,oneJob:2,firstFix:2,rescue:2,priceLens:2,collective:2,
 customerQuotes:3,myHome:5,requestDetail:3,assurance:3,profile:1};
const tradeTabs:Record<string,number>={tradeHome:0,tradeJobs:1,tradeMap:2,tradeMessages:3,
 tradeTools:4,tradeProfile:5,tradeGrid:4,tradeCollective:4,tradeQuotes:4,
 tradeInvoices:4,tradeCustomers:4,tradeDiary:4,tradeProfit:4,tradeMaterials:4,tradeAssurance:1,
 tradeReceiptScanner:4,tradeCameraMeasure:4,tradeDocuments:4,tradeCrew:4,tradeCrewManager:4,tradeBusinessSuite:4,tradeRoutes:4,tradeNext:4,tradePro:4,tradeHours:4,tradeTrust:5,tradeSupport:5,tradeSafety:5,tradeStaff:5,tradePulse:1};
export function ScreenReveal({children,scope='customer',route='',active=true}:
 React.PropsWithChildren<{scope?:'customer'|'trade';route?:string;active?:boolean}>){
  const reduced=useReducedMotion();
  const tabs=scope==='customer'?customerTabs:tradeTabs;
  const index=tabs[route]??-1;
  const heavyMap=route==='map'||route==='tradeMap';
  // Chat must stay at x=0 while the keyboard and safe area resize. The inbox
  // already has its own Messages/Activity animation, so no outer slide is needed.
  const fixedFrame=heavyMap||route==='messages'||route==='tradeMessages';
  const trade=scope==='trade';
  // Home and Jobs contain WebViews: no translation or scaling of their native
  // surfaces. For ordinary screens use a small, fast GPU-driven slide.
  const nativeSurface=trade&&(route==='tradeHome'||route==='tradeJobs');
  const transition=useRef({route:'',scope:'',active:false,direction:0});
  if(transition.current.route!==route||transition.current.scope!==scope||transition.current.active!==active){
    const previous=lastTabIndex[scope];
    const sameGroup=trade&&active&&lastTradeRoute!==''&&lastTradeRoute!==route&&previous===index;
    transition.current={route,scope,active,direction:!active||previous<0||index<0?0:previous===index?(sameGroup?1:0):index>previous?1:-1};
  }
  const direction=transition.current.direction;
  const animateFrame=active&&!reduced&&direction!==0&&(!fixedFrame||trade);
  const [progress]=React.useState(()=>new Animated.Value(animateFrame?0:1));
  useLayoutEffect(()=>{
    if(!active){progress.stopAnimation();progress.setValue(1);return;}
    if(index>=0)lastTabIndex[scope]=index;
    if(trade)lastTradeRoute=route;
    if(!animateFrame){progress.setValue(1);return;}
    progress.setValue(0);
    const animation=Animated.timing(progress,{
      toValue:1,duration:trade?145:100,easing:Easing.out(Easing.cubic),
      useNativeDriver:true,isInteraction:false
    });
    animation.start();
    return ()=>animation.stop();
  },[route,index,progress,scope,animateFrame,active,trade]);
  const veil=trade&&animateFrame?<Animated.View pointerEvents="none" accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill,{backgroundColor:theme.colors.white,
      opacity:progress.interpolate({inputRange:[0,1],outputRange:[.12,0]})}]}/>:null;
  if(fixedFrame)return <View style={{flex:1,minWidth:0,minHeight:0,alignSelf:'stretch'}}>{children}{veil}</View>;
  if(nativeSurface)return <View style={{flex:1,minWidth:0,minHeight:0,alignSelf:'stretch'}}>{children}{veil}</View>;
  // One direction, one transform, no opacity, scale, spring or outgoing reset.
  return <Animated.View style={{flex:1,
   transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[direction*(trade?8:16),0]})}]
  }}>{children}</Animated.View>;
}

/**
 * Animated content for a short, accessible multi-step form. Each new step
 * mounts once and settles towards the centre. The sheet itself stays put, so
 * keyboard insets, scroll bounds and touch targets don't jump between steps.
 */
export function FlowStep({
 children,direction=1,style
}:React.PropsWithChildren<{direction?:-1|1;style?:StyleProp<ViewStyle>}>){
 const reduced=useReducedMotion();
 const progress=useRef(new Animated.Value(reduced?1:0)).current;
 useEffect(()=>{
  if(reduced){progress.stopAnimation();progress.setValue(1);return;}
  const animation=Animated.timing(progress,{
   toValue:1,duration:150,easing:Easing.out(Easing.cubic),
   useNativeDriver:true,isInteraction:false
  });
  animation.start();return()=>animation.stop();
 },[progress,reduced]);
 return <Animated.View style={[style,{
  transform:[{translateX:progress.interpolate({inputRange:[0,1],outputRange:[direction*16,0]})}],
 }]}>
  {children}
 </Animated.View>;
}

/**
 * A confirmed status change should feel deliberate, not snap. Initial content
 * renders fully visible; only later changes receive a short native crossfade.
 */
export function StatusSwap({value,children}:React.PropsWithChildren<{value:string|boolean|null}>){
 const reduced=useReducedMotion();
 const previous=useRef(value);
 const motion=useRef(new Animated.Value(1)).current;
 // Set the starting opacity before the updated status is painted.
 React.useLayoutEffect(()=>{
   if(reduced){motion.stopAnimation();motion.setValue(1);previous.current=value;return;}
   if(previous.current===value)return;
   previous.current=value;
   motion.stopAnimation();motion.setValue(0);
   const animation=Animated.timing(motion,{
     toValue:1,duration:235,easing:Easing.out(Easing.cubic),
     useNativeDriver:true,isInteraction:false
   });
   animation.start();return()=>animation.stop();
 },[value,reduced,motion]);
 return <Animated.View style={{
   flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,
   opacity:motion.interpolate({inputRange:[0,1],outputRange:[.55,1]}),
   transform:[{translateY:motion.interpolate({inputRange:[0,1],outputRange:[6,0]})}],
 }}>
  {children}
 </Animated.View>;
}

/**
 * Restrained content morph for changing filters/tabs inside an existing page.
 * Only the content moves, never the scroll container or navigation header.
 * It does not unmount cards or replay when data refreshes in the same filter.
 */
export function ContentSwap({value,children,style,quick=false}:React.PropsWithChildren<{value:string;style?:StyleProp<ViewStyle>;quick?:boolean}>){
 const reduced=useReducedMotion();
 const previous=useRef(value);
 const motion=useRef(new Animated.Value(1)).current;
 // Prevent one-frame flashes of the next tab's unanimated content.
 React.useLayoutEffect(()=>{
   if(reduced){motion.stopAnimation();motion.setValue(1);previous.current=value;return;}
   if(previous.current===value)return;
   previous.current=value;
   motion.stopAnimation();motion.setValue(0);
   const animation=Animated.timing(motion,{
     toValue:1,duration:quick?135:250,easing:Easing.out(Easing.cubic),
     useNativeDriver:true,isInteraction:false
   });
   animation.start();return()=>animation.stop();
 },[value,reduced,motion,quick]);
 return <Animated.View style={[style,{
   opacity:motion.interpolate({inputRange:[0,1],outputRange:[quick ? .94 : .62,1]}),
   transform:[{translateY:motion.interpolate({inputRange:[0,1],outputRange:[quick?4:10,0]})}]
 }]}>
  {children}
 </Animated.View>;
}

/** A progress segment fills with the same restrained easing as the form. */
export function FlowProgressSegment({active}: {active:boolean}){
 const reduced=useReducedMotion();
 const value=useRef(new Animated.Value(active?1:0)).current;
 useEffect(()=>{
  if(reduced){value.stopAnimation();value.setValue(active?1:0);return;}
  const animation=Animated.timing(value,{
    toValue:active?1:0,duration:260,easing:Easing.out(Easing.cubic),
    useNativeDriver:true
  });
  animation.start();return()=>animation.stop();
 },[active,value,reduced]);
 return <Animated.View style={{
    flex:1,height:4,borderRadius:2,backgroundColor:'#DDD8CB',overflow:'hidden',
 }}>
   <Animated.View style={{
     position:'absolute',left:0,right:0,top:0,bottom:0,
     backgroundColor:theme.colors.teal,
     opacity:value,
     transform:[{scaleX:value.interpolate({inputRange:[0,1],outputRange:[.02,1]})}]
   }}/>
 </Animated.View>;
}

/** Smooth visual confirmation for a selected radio/timing option. */
export function ChoiceIndicator({active,color=theme.colors.teal}:{
 active:boolean;color?:string
}){
 const reduced=useReducedMotion();
 const value=useRef(new Animated.Value(active?1:0)).current;
 useEffect(()=>{
  if(reduced){value.stopAnimation();value.setValue(active?1:0);return;}
  const animation=Animated.timing(value,{
   toValue:active?1:0,duration:190,
   easing:Easing.out(Easing.cubic),useNativeDriver:true
  });
  animation.start();return()=>animation.stop();
 },[active,value,reduced]);
 return <Animated.View pointerEvents="none" style={{
  width:12,height:12,borderRadius:6,backgroundColor:color,
  opacity:value,
  transform:[{scale:value.interpolate({inputRange:[0,1],outputRange:[.35,1]})}],
 }}/>;
}

/** Map pin selection reveals the floating details card without moving its anchor. */
export function MapCardReveal({children,style}:React.PropsWithChildren<{
 style?:StyleProp<ViewStyle>
}>){
 const reduced=useReducedMotion();
 const progress=useRef(new Animated.Value(reduced?1:0)).current;
 useEffect(()=>{
  if(reduced){progress.stopAnimation();progress.setValue(1);return;}
  const animation=Animated.timing(progress,{
   toValue:1,duration:265,easing:Easing.out(Easing.cubic),
   useNativeDriver:true
  });
  animation.start();return()=>animation.stop();
 },[progress,reduced]);
 return <Animated.View style={[style,{
  opacity:progress.interpolate({inputRange:[0,1],outputRange:[.1,1]}),
  transform:[
   {translateY:progress.interpolate({inputRange:[0,1],outputRange:[24,0]})},
   {scale:progress.interpolate({inputRange:[0,1],outputRange:[.976,1]})}
  ]
 }]}>
  {children}
 </Animated.View>;
}

/** The selection pill eases in instead of snapping on every tab switch. */
export function NavPill({active,children,background,height}:
 React.PropsWithChildren<{active:boolean;background:string;height?:number}>){
  const reduced=useReducedMotion();
  const selected=useRef(new Animated.Value(active?(reduced?1:.25):0)).current;
  useEffect(()=>{
    if(reduced){selected.stopAnimation();selected.setValue(active?1:0);return;}
    const movement=Animated.timing(selected,{
      toValue:active?1:0,duration:230,
      easing:Easing.out(Easing.cubic),useNativeDriver:true
    });
    movement.start();
    return ()=>movement.stop();
  },[active,selected,reduced]);
  return <Animated.View style={[{alignItems:'center',justifyContent:'center',width:'100%',height:44,flexShrink:0},height?{height}:null]}>
   <Animated.View pointerEvents="none" style={{
      position:'absolute',left:0,right:0,top:0,bottom:0,borderRadius:22,
      backgroundColor:background,opacity:selected,
      transform:[{scale:selected.interpolate({inputRange:[0,1],outputRange:[0.72,1]})}]
   }}/>
   <Animated.View style={{transform:[{translateY:selected.interpolate({inputRange:[0,1],outputRange:[1,-1.4]})},
     {scale:selected.interpolate({inputRange:[0,1],outputRange:[1,1.06]})}]}}>
     {children}
   </Animated.View>
  </Animated.View>;
}

/** Compact, illustrative match journey. Not a live job/availability claim. */
export function JobMatchJourney(){
  const reduced=useReducedMotion();
  const foreground=useAppForeground();
  const flight=useRef(new Animated.Value(0)).current;
  const [trackWidth,setTrackWidth]=React.useState(80);
  useEffect(()=>{
    if(reduced||!foreground){flight.stopAnimation();flight.setValue(0);return;}
    // Travel only forwards. At 1 the indicator has faded fully out;
    // reset it instantly while invisible instead of racing visibly backwards.
    const loop=Animated.loop(Animated.sequence([
      Animated.delay(420),
      Animated.timing(flight,{toValue:1,duration:1180,
        easing:Easing.inOut(Easing.cubic),useNativeDriver:true}),
      Animated.delay(650),
      Animated.timing(flight,{toValue:0,duration:0,
        useNativeDriver:true}),
      Animated.delay(950)
    ]));
    loop.start();
    return ()=>loop.stop();
  },[flight,reduced,foreground]);
  return <Animated.View
     accessible accessibilityLabel="Illustration: your job request travels to a matched local tradesperson"
     style={{height:47,marginHorizontal:1,marginTop:11,
       flexDirection:'row',alignItems:'center',justifyContent:'space-between',
       paddingHorizontal:12,borderRadius:15,
       backgroundColor:'#FFFFFF0E',borderWidth:1,borderColor:'#FFFFFF2A'}}>
    <Animated.View style={{gap:2}}>
      <Animated.Text style={{color:'#DDF1EC',fontSize:10,fontWeight:'800'}}>01 · POST A JOB</Animated.Text>
      <Animated.Text style={{color:'#A9D5CA',fontSize:9}}>Your request</Animated.Text>
    </Animated.View>
    <Animated.View onLayout={event=>setTrackWidth(event.nativeEvent.layout.width)}
      style={{flex:1,height:3,backgroundColor:'#83B3A977',
      marginHorizontal:13,borderRadius:3,position:'relative'}}>
      <Animated.View style={{
        position:'absolute',top:-10,width:23,height:23,borderRadius:12,
        alignItems:'center',justifyContent:'center',borderWidth:2,
        borderColor:'#FFFFFF',backgroundColor:'#F4B786',
        opacity:flight.interpolate({inputRange:[0,0.08,0.92,1],outputRange:[0,1,1,0]}),
        transform:[{translateX:flight.interpolate({inputRange:[0,1],
          outputRange:[0,Math.max(0,trackWidth-23)]})}]
      }}><Animated.Text style={{fontWeight:'900',fontSize:13,color:'#153E3A'}}>➜</Animated.Text></Animated.View>
      <Animated.View style={{
        position:'absolute',right:-4,top:-6,width:15,height:15,borderRadius:8,
        backgroundColor:'#8EE7B7',borderWidth:2,borderColor:'#FFFFFF',
        opacity:flight.interpolate({inputRange:[0,.65,.93,1],outputRange:[0,0,1,0]}),
        transform:[{scale:flight.interpolate({inputRange:[0,.75,.93,1],outputRange:[.5,.65,1.2,.5]})}]
      }}/>
    </Animated.View>
    <Animated.View style={{alignItems:'flex-end',gap:2}}>
      <Animated.Text style={{color:'#DDF1EC',fontSize:10,fontWeight:'800'}}>02 · GET MATCHED</Animated.Text>
      <Animated.Text style={{color:'#A9D5CA',fontSize:9}}>Pros can respond</Animated.Text>
    </Animated.View>
  </Animated.View>;
}

/** A calm, low-amplitude pulse that runs only while the pro is online. */
export function LiveStatusDot({
  online,
  style,
  active=true,
}: {
  online: boolean;
  style?: StyleProp<ViewStyle>;
  active?:boolean;
}) {
  const reduced=useReducedMotion();
  const foreground=useAppForeground();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    pulse.stopAnimation();
    pulse.setValue(0);
    if (!active || !online || reduced || !foreground) return;

    const cycle = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1450,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,isInteraction:false,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 1450,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,isInteraction:false,
        }),
      ])
    );
    cycle.start();
    return () => cycle.stop();
  }, [online, pulse, reduced, foreground,active]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        style,
        {
          backgroundColor: online ? theme.colors.success : '#A9B9BD',
          opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 0.72] }),
          transform: [{
            scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.2] }),
          }],
        },
      ]}
    />
  );
}

/** Visible animated CTA arrow: glides forward and returns while the hero is visible. */
export function MovingArrow({ children }: React.PropsWithChildren) {
  const reduced=useReducedMotion();
  const foreground=useAppForeground();
  const travel = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced||!foreground){travel.stopAnimation();travel.setValue(0);return;}
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(700),
      Animated.timing(travel, { toValue: 1, duration: 380, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(travel, { toValue: 0, duration: 480, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
      Animated.delay(1800),
    ]));
    loop.start();
    return () => loop.stop();
  }, [travel,reduced,foreground]);
  return <Animated.View style={{ transform: [{ translateX: travel.interpolate({ inputRange: [0, 1], outputRange: [0, 12] }) }] }}>{children}</Animated.View>;
}

/** Radar on the home map: an unmistakable double wave, not a decorative dot. */
export function RadarBeacon({ active = true }: { active?: boolean }) {
  const reduced=useReducedMotion();
  const foreground=useAppForeground();
  const wave = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    wave.stopAnimation();
    wave.setValue(0);
    if (!active || reduced || !foreground) return;
    const loop = Animated.loop(Animated.timing(wave, {
      toValue: 1, duration: 2300, easing: Easing.linear, useNativeDriver: true,
    }));
    loop.start();
    return () => loop.stop();
  }, [active, wave,reduced,foreground]);
  return (
    <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: '42%', left: '45%', width: 46, height: 46, alignItems: 'center', justifyContent: 'center' }}>
      {[0, 0.5].map((offset, index) => {
        const phase = Animated.modulo(Animated.add(wave, offset), 1);
        return (
          <Animated.View key={index} style={{
            position: 'absolute', width: 38, height: 38, borderRadius: 19,
            borderColor: '#F07850', borderWidth: 2.5, backgroundColor: '#F0785014',
            opacity: phase.interpolate({ inputRange: [0, 0.2, 0.75, 1], outputRange: [0, 0.85, 0.25, 0] }),
            transform: [{ scale: phase.interpolate({ inputRange: [0, 1], outputRange: [0.45, 3.2] }) }],
          }} />
        );
      })}
      <Animated.View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: '#F07850', borderWidth: 3, borderColor: '#FFFFFF', elevation: 4 }} />
    </Animated.View>
  );
}
