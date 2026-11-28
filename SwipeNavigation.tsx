import React,{createContext,useContext,useLayoutEffect,useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,Keyboard,PanResponder,TextInput,View,useWindowDimensions} from 'react-native';
import {canStartSwipe,shouldFinishSwipe,type SwipeActions,type SwipeDirection} from './lib/swipeNavigation.mjs';
type Registration={priority:number;actions:SwipeActions;edgeOnly?:boolean};
type Registry=Map<symbol,Registration>;
const Scope=createContext<Registry|null>(null);
/** Child views can take precedence over root tab swipes. Empty actions block navigation. */
export function useSwipeActions(actions:SwipeActions|null,priority=10,edgeOnly=false){
 const registry=useContext(Scope),id=useRef(Symbol('swipe'));
 useLayoutEffect(()=>{
  if(!registry||!actions)return;
  const key=id.current;registry.set(key,{priority,actions,edgeOnly});return()=>{registry.delete(key)};
 },[registry,actions,priority,edgeOnly]);
}
export default function SwipeNavigation({children,actions,edgeOnly=false}:React.PropsWithChildren<{actions:SwipeActions;edgeOnly?:boolean}>){
 const registry=useRef<Registry>(new Map()).current;
 const {width}=useWindowDimensions();
 const settings=useRef({actions,edgeOnly,width});settings.current={actions,edgeOnly,width};
 const [reduced,setReduced]=useState(false);
 const reduce=useRef(false);reduce.current=reduced;
 const offset=useRef(new Animated.Value(0)).current;
 const start=useRef(0),gesture=useRef<{direction:SwipeDirection;callback:()=>void}|null>(null);
 const cancelled=useRef(false);
 const activeActions=()=>{
  let chosen:Registration|undefined;
  for(const value of registry.values())if(!chosen||value.priority>chosen.priority)chosen=value;
  return chosen?{actions:chosen.actions,edgeOnly:chosen.edgeOnly||settings.current.edgeOnly}:settings.current;
 };
 const restore=()=>{gesture.current=null;offset.stopAnimation();if(reduce.current)offset.setValue(0);else Animated.spring(offset,{toValue:0,useNativeDriver:true,speed:25,bounciness:0,isInteraction:false}).start();};
 useEffect(()=>{let alive=true;AccessibilityInfo.isReduceMotionEnabled().then(v=>{if(alive)setReduced(v)}).catch(()=>{});const sub=AccessibilityInfo.addEventListener('reduceMotionChanged',setReduced);return()=>{alive=false;sub.remove();offset.stopAnimation();};},[offset]);
 const responder=useRef(PanResponder.create({
  onStartShouldSetPanResponderCapture:(e)=>{start.current=e.nativeEvent.pageX;cancelled.current=e.nativeEvent.touches.length!==1;return false;},
  onStartShouldSetPanResponder:()=>false,
  onMoveShouldSetPanResponderCapture:(_e,g)=>{
   if(cancelled.current)return false;
   if(g.numberActiveTouches!==1){cancelled.current=true;return false;}
   if(Math.abs(g.dy)>15&&Math.abs(g.dy)>Math.abs(g.dx)){cancelled.current=true;return false;}
   const a=activeActions();
   const direction=canStartSwipe({dx:g.dx,dy:g.dy,touches:g.numberActiveTouches,startX:start.current,width:settings.current.width,edgeOnly:a.edgeOnly,blocked:Keyboard.isVisible()||!!TextInput.State.currentlyFocusedInput(),actions:a.actions});
   if(!direction)return false;
   const callback=a.actions[direction];if(!callback)return false;
   gesture.current={direction,callback};return true;
  },
  onPanResponderGrant:()=>{offset.stopAnimation();offset.setValue(0);},
  onPanResponderMove:(_e,g)=>{
   if(g.numberActiveTouches!==1){cancelled.current=true;restore();return;}
   if(!gesture.current||reduce.current)return;
   const sign=gesture.current.direction==='back'?1:-1;
   offset.setValue(sign*Math.max(0,Math.min(112,sign*g.dx*.68)));
  },
  onPanResponderRelease:(_e,g)=>{
   const selected=gesture.current;gesture.current=null;
   if(cancelled.current||!selected||!shouldFinishSwipe({dx:g.dx,dy:g.dy,vx:g.vx,width:settings.current.width,direction:selected.direction})){restore();return;}
   // Resolve again at release so a refresh or route change cannot invoke a stale action.
   const callback=activeActions().actions[selected.direction];if(!callback){restore();return;}
   offset.stopAnimation();offset.setValue(0);callback();
   if(!reduce.current){offset.setValue(selected.direction==='back'?-34:34);Animated.timing(offset,{toValue:0,duration:205,useNativeDriver:true,isInteraction:false}).start();}
  },
  onPanResponderTerminate:restore,onPanResponderTerminationRequest:()=>true,
  onShouldBlockNativeResponder:()=>false
 })).current;
 return <Scope.Provider value={registry}><View style={{flex:1,overflow:'hidden'}} {...responder.panHandlers}><Animated.View style={{flex:1,transform:[{translateX:offset}]}}>{children}</Animated.View></View></Scope.Provider>;
}
