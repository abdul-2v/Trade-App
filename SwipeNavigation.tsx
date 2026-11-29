import React,{createContext,useContext,useLayoutEffect,useRef,useState} from 'react';
import {Keyboard,PanResponder,TextInput,View,useWindowDimensions} from 'react-native';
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
/** Gesture recognition only. Never move the outgoing tree, then snap it back.
 * The destination owns its one native-driven reveal (or its existing form transition).
 * No JS animation work is performed for individual touch-move events.
 */
export default function SwipeNavigation({children,actions,edgeOnly=false}:React.PropsWithChildren<{actions:SwipeActions;edgeOnly?:boolean}>){
 const [registry]=useState<Registry>(()=>new Map());
 const {width}=useWindowDimensions();
 const settings=useRef({actions,edgeOnly,width});settings.current={actions,edgeOnly,width};
 const start=useRef(0),gesture=useRef<{direction:SwipeDirection;owner:symbol|null}|null>(null);
 const cancelled=useRef(false);
 const activeActions=()=>{
  let chosen:Registration|undefined,owner:symbol|null=null;
  for(const [key,value] of registry)if(!chosen||value.priority>chosen.priority){chosen=value;owner=key;}
  return chosen?{actions:chosen.actions,edgeOnly:chosen.edgeOnly||settings.current.edgeOnly,owner}: {...settings.current,owner};
 };
 const blocked=()=>Keyboard.isVisible()||!!TextInput.State.currentlyFocusedInput();
 const [responder]=useState(()=>PanResponder.create({
  onStartShouldSetPanResponderCapture:(e)=>{
   gesture.current=null;
   start.current=e.nativeEvent.pageX;
   cancelled.current=e.nativeEvent.touches.length!==1;
   const a=activeActions();
   if(a.edgeOnly&&start.current>24&&start.current<settings.current.width-24)cancelled.current=true;
   return false;
  },
  onStartShouldSetPanResponder:()=>false,
  onMoveShouldSetPanResponderCapture:(_e,g)=>{
   if(cancelled.current)return false;
   if(g.numberActiveTouches!==1||Math.abs(g.dy)>12&&Math.abs(g.dy)>Math.abs(g.dx)){cancelled.current=true;return false;}
   const a=activeActions();
   const direction=canStartSwipe({dx:g.dx,dy:g.dy,touches:g.numberActiveTouches,startX:start.current,width:settings.current.width,edgeOnly:a.edgeOnly,blocked:blocked(),actions:a.actions});
   if(!direction)return false;
   gesture.current={direction,owner:a.owner};return true;
  },
  onPanResponderMove:(_e,g)=>{if(g.numberActiveTouches!==1)cancelled.current=true;},
  onPanResponderRelease:(_e,g)=>{
   const selected=gesture.current;gesture.current=null;
   if(cancelled.current||blocked()||!selected||!shouldFinishSwipe({dx:g.dx,dy:g.dy,vx:g.vx,width:settings.current.width,direction:selected.direction}))return;
   const active=activeActions();const callback=active.actions[selected.direction];
   if(active.owner===selected.owner&&callback)callback();
  },
  onPanResponderTerminate:()=>{gesture.current=null;cancelled.current=true;},
  onPanResponderTerminationRequest:()=>true,
  onShouldBlockNativeResponder:()=>false
 }));
 return <Scope.Provider value={registry}><View style={{flex:1,overflow:'hidden'}} {...responder.panHandlers}>{children}</View></Scope.Provider>;
}
