import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Keyboard,KeyboardAvoidingView,Platform,StatusBar,StyleSheet,View,useWindowDimensions,type StatusBarStyle,type StyleProp,type ViewStyle} from 'react-native';
import {SafeAreaProvider,SafeAreaView,useSafeAreaFrame,useSafeAreaInsets,type SafeAreaViewProps} from 'react-native-safe-area-context';
import {androidTradeTabLayout,bottomTabLayout,keyboardOffset,phoneViewport,tradeTabLabels} from './lib/phoneLayout.mjs';

const styles=StyleSheet.create({fill:{flex:1,minHeight:0,minWidth:0}});

export function usePhoneViewport(){
 const window=useWindowDimensions();
 const frame=useSafeAreaFrame();
 const insets=useSafeAreaInsets();
 return phoneViewport({width:frame.width||window.width,height:frame.height||window.height,
  insets,fontScale:window.fontScale,pixelRatio:window.scale});
}

// Match the status-bar inset to the page header independently of the bottom
// navigation surround. Keep exactly one top inset on every workspace screen.
export function WorkspaceSafeArea({children,backgroundColor,topBackgroundColor=backgroundColor,barStyle='dark-content',manageStatusBar=true}:React.PropsWithChildren<{backgroundColor:string;topBackgroundColor?:string;barStyle?:StatusBarStyle;manageStatusBar?:boolean}>){
 return <SafeAreaView edges={['left','right','bottom']} style={[styles.fill,{backgroundColor}]}>
  {manageStatusBar&&<StatusBar barStyle={barStyle} backgroundColor={topBackgroundColor}/>}
  <SafeAreaView edges={['top']} style={{backgroundColor:topBackgroundColor,flexShrink:0}}/>
  {children}
 </SafeAreaView>;
}

// Native Modals have their own window/sheet position. Measure their local
// insets instead of reapplying the parent screen's top inset inside a sheet.
export function ModalSafeArea(props:SafeAreaViewProps){
 // Android's native dialog can otherwise inherit white system icons from
 // the dark root header, even when the dialog has a light surface.
 const backgroundColor=StyleSheet.flatten(props.style)?.backgroundColor;
 const hex=typeof backgroundColor==='string'?(backgroundColor==='white'?'FFFFFF':backgroundColor==='black'?'000000':backgroundColor.match(/^#([0-9a-f]{6})$/i)?.[1]):undefined;
 const darkSurface=hex?(.299*parseInt(hex.slice(0,2),16)+.587*parseInt(hex.slice(2,4),16)+.114*parseInt(hex.slice(4,6),16))<150:false;
 return <SafeAreaProvider style={styles.fill}><SafeAreaView {...props} style={[styles.fill,props.style]}>
  {Platform.OS==='android'&&hex?<StatusBar barStyle={darkSurface?'light-content':'dark-content'} backgroundColor={'#'+hex}/>:null}
  {props.children}
 </SafeAreaView></SafeAreaProvider>;
}

export function usePhoneKeyboard(){
 const [keyboard,setKeyboard]=useState(()=>({shown:Keyboard.isVisible(),height:Keyboard.metrics()?.height??0}));
 useEffect(()=>{
  const show=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillShow':'keyboardDidShow',event=>{
   setKeyboard({shown:true,height:event.endCoordinates.height});
  });
  const hide=Keyboard.addListener(Platform.OS==='ios'?'keyboardWillHide':'keyboardDidHide',()=>{
   setKeyboard({shown:false,height:0});
  });
  return()=>{show.remove();hide.remove();};
 },[]);
 return keyboard;
}

export function useResponsiveTabs(){
 const viewport=usePhoneViewport();
 const keyboard=usePhoneKeyboard();
 const target=Platform.OS==='android'?48:44;
 const layout=bottomTabLayout(viewport,6,target);
 const bar:ViewStyle={height:layout.barHeight,marginHorizontal:layout.horizontalMargin,
  paddingHorizontal:layout.sidePadding,paddingVertical:layout.verticalPadding,gap:layout.gap,
  ...(layout.rows>1?{flexWrap:'wrap',alignContent:'center',justifyContent:'center'}:{})};
 const tab:ViewStyle={height:layout.itemHeight,minWidth:target,
  ...(layout.rows>1?{flexGrow:0,flexShrink:0,flexBasis:layout.itemWidth,width:layout.itemWidth}:{})};
 const expandedTab:ViewStyle={flexGrow:0,flexShrink:0,flexBasis:layout.expandedWidth,width:layout.expandedWidth};
 const androidLayout=androidTradeTabLayout(viewport);
 // Customer tabs keep their existing layout; trader destinations stay stable.
 const tradeLabelled=Platform.OS!=='android'&&tradeTabLabels(viewport);
 const androidLabelled=Platform.OS==='android'&&androidLayout.labelled;
 const androidBar:ViewStyle={height:androidLayout.barHeight,paddingVertical:6};
 const androidTab:ViewStyle={height:androidLayout.itemHeight,minWidth:48,flexDirection:'column',gap:2};
 return {compactTabs:!layout.expanded,bar,tab,expandedTab,keyboardShown:keyboard.shown,androidLabelled,androidBar,androidTab,tradeLabelled};
}

// Measuring the wrapper gives iOS the real screen offset rather than a guessed
// header height. Android's native window uses adjustResize for the same view.
export function PhoneKeyboardFrame({children,style}:React.PropsWithChildren<{style?:StyleProp<ViewStyle>}>){
 const anchor=useRef<React.ElementRef<typeof View>>(null);
 const insets=useSafeAreaInsets();
 const [offset,setOffset]=useState(()=>keyboardOffset(insets.top));
 const measure=useCallback(()=>{
  if(Platform.OS!=='ios')return;
  anchor.current?.measureInWindow((_x,y)=>{
   if(typeof y==='number'&&Number.isFinite(y))setOffset(keyboardOffset(y));
  });
 },[]);
 return <View ref={anchor} collapsable={false} style={[styles.fill,style]} onLayout={measure}>
  <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS==='ios'?'padding':undefined}
   keyboardVerticalOffset={offset}>
   {children}
  </KeyboardAvoidingView>
 </View>;
}
