import React,{createContext,useContext,useLayoutEffect,useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Easing,Keyboard,PanResponder,TextInput,View,useWindowDimensions} from 'react-native';
import {canStartSwipe,shouldFinishSwipe,type SwipeActions,type SwipeDirection} from './lib/swipeNavigation.mjs';
type Registration={priority:number;actions:SwipeActions;edgeOnly?:boolean};
type Registry=Map<symbol,Registration>;
const Scope=createContext<Registry|null>(null);
/** Child views can take precedence over root tab swipes. Empty actions block navigation. */
export function useSwipeActions(actions:SwipeActions|null,priority=10,edgeOnly=false){
 const registry=useContext(Scope),id=useRef(Symbol('swipe'));
 const latest=useRef(actions);latest.current=actions;
 const enabled=actions!==null;
 useLayoutEffect(()=>{
  if(!registry||!enabled)return;
  const key=id.current;
  registry.set(key,{priority,get actions(){return latest.current??{}},edgeOnly});
  return()=>{registry.delete(key)};
 },[registry,enabled,priority,edgeOnly]);
}
export default function SwipeNavigation({children,actions,edgeOnly=false,staticSurface=false,routeTransition=false}:React.PropsWithChildren<{actions:SwipeActions;edgeOnly?:boolean;staticSurface?:boolean;routeTransition?:boolean}>){
 const [registry]=useState<Registry>(()=>new Map());
 const {width}=useWindowDimensions();
 const settings=useRef({actions,edgeOnly,width,staticSurface,routeTransition});settings.current={actions,edgeOnly,width,staticSurface,routeTransition};
 const reduce=useRef(false);
 const [offset]=useState(()=>new Animated.Value(0));
 const start=useRef(0),gesture=useRef<{direction:SwipeDirection;owner:symbol|null}|null>(null);
 const cancelled=useRef(false);
 const lastOffset=useRef(0);
 const activeActions=()=>{
  let chosen:Registration|undefined,owner:symbol|null=null;
  for(const [key,value] of registry)if(!chosen||value.priority>chosen.priority){chosen=value;owner=key;}
  return chosen?{actions:chosen.actions,edgeOnly:chosen.edgeOnly||settings.current.edgeOnly,owner}: {...settings.current,owner};
 };
 const reset=()=>{offset.stopAnimation();offset.setValue(0);lastOffset.current=0;};
 const restore=()=>{
  gesture.current=null;offset.stopAnimation();
  if(reduce.current||settings.current.staticSurface||lastOffset.current===0){reset();return;}
  lastOffset.current=0;
  Animated.timing(offset,{toValue:0,duration:120,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false}).start();
 };
 useEffect(()=>{let alive=true;const update=(v:boolean)=>{if(alive){reduce.current=v;if(v)reset();}};
  AccessibilityInfo.isReduceMotionEnabled().then(update).catch(()=>{});
  const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',update);
  return()=>{alive=false;sub.remove();offset.stopAnimation();};
 },[offset]);
 // Create one responder for the lifetime of the shell, not one per render.
 const [responder]=useState(()=>PanResponder.create({
  onStartShouldSetPanResponderCapture:(e)=>{
   start.current=e.nativeEvent.pageX;
   cancelled.current=e.nativeEvent.touches.length!==1;
   const a=activeActions();
   if(a.edgeOnly&&start.current>24&&start.current<settings.current.width-24)cancelled.current=true;
   return false;
  },
  onStartShouldSetPanResponder:()=>false,
  onMoveShouldSetPanResponderCapture:(_e,g)=>{
   if(cancelled.current)return false;
   if(g.numberActiveTouches!==1){cancelled.current=true;return false;}
   if(Math.abs(g.dy)>12&&Math.abs(g.dy)>Math.abs(g.dx)){cancelled.current=true;return false;}
   const a=activeActions();
   const direction=canStartSwipe({dx:g.dx,dy:g.dy,touches:g.numberActiveTouches,startX:start.current,width:settings.current.width,edgeOnly:a.edgeOnly,blocked:Keyboard.isVisible()||!!TextInput.State.currentlyFocusedInput(),actions:a.actions});
   if(!direction)return false;
   gesture.current={direction,owner:a.owner};return true;
  },
  onPanResponderGrant:reset,
  onPanResponderMove:(_e,g)=>{
   if(g.numberActiveTouches!==1){cancelled.current=true;restore();return;}
   if(cancelled.current||!gesture.current||reduce.current||settings.current.staticSurface)return;
   const sign=gesture.current.direction==='back'?1:-1;
   const next=sign*Math.max(0,Math.min(88,sign*g.dx*.82));
   if(Math.abs(next-lastOffset.current)>=1){lastOffset.current=next;offset.setValue(next);}
  },
  onPanResponderRelease:(_e,g)=>{
   const selected=gesture.current;gesture.current=null;
   if(cancelled.current||!selected||!shouldFinishSwipe({dx:g.dx,dy:g.dy,vx:g.vx,width:settings.current.width,direction:selected.direction})){restore();return;}
   // Resolve against the same owner: an editor appearing mid-gesture must not inherit it.
   const active=activeActions();const callback=active.actions[selected.direction];
   if(active.owner!==selected.owner||!callback){restore();return;}
   const localTransition=selected.owner!==null||!settings.current.routeTransition;
   reset();callback();
   // Main tabs already have ScreenReveal. Never animate the departing shell a second time.
   if(localTransition&&!reduce.current&&!settings.current.staticSurface){
    offset.setValue(selected.direction==='back'?-24:24);
    Animated.timing(offset,{toValue:0,duration:145,easing:Easing.out(Easing.cubic),useNativeDriver:true,isInteraction:false}).start();
   }
  },
  onPanResponderTerminate:restore,onPanResponderTerminationRequest:()=>true,
  onShouldBlockNativeResponder:()=>false
 }));
 return <Scope.Provider value={registry}><View style={{flex:1,overflow:'hidden'}} {...responder.panHandlers}>{staticSurface?<View style={{flex:1}}>{children}</View>:<Animated.View style={{flex:1,transform:[{translateX:offset}]}}>{children}</Animated.View>}</View></Scope.Provider>;
}
