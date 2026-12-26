import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {ArrowLeft,ChevronRight} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {theme} from './theme';
const C=theme.colors;

export function SettingsHeader({title,subtitle,onBack}:{title:string;subtitle?:string;onBack:()=>void}){
 return <View style={s.header}>
  <MotionPressable style={s.back} onPress={onBack} accessibilityRole="button" accessibilityLabel="Go back"><ArrowLeft size={23} color={C.ink}/></MotionPressable>
  <View style={s.copy}><Text accessibilityRole="header" style={s.heading}>{title}</Text>{subtitle?<Text style={s.detail}>{subtitle}</Text>:null}</View>
 </View>;
}
export function SettingsGroup({title,children}:{title:string;children:React.ReactNode}){
 return <View style={s.group}><Text accessibilityRole="header" style={s.label}>{title}</Text><View style={s.card}>{children}</View></View>;
}
export function SettingsRow({icon,title,detail,status,onPress,control,danger=false,last=false}:{icon:React.ReactNode;title:string;detail?:string;status?:string;onPress?:()=>void;control?:React.ReactNode;danger?:boolean;last?:boolean}){
 const body=<><View style={[s.icon,danger&&s.dangerIcon]}>{icon}</View><View style={s.copy}><Text style={[s.title,danger&&s.dangerText]}>{title}</Text>{detail?<Text style={s.detail}>{detail}</Text>:null}</View>{status?<View style={s.pill}><Text style={s.status}>{status}</Text></View>:null}{control|| (onPress?<ChevronRight size={19} color={danger?C.coralText:C.muted}/>:null)}</>;
 const rowStyle=[s.row,!last&&s.divided];
 return onPress?<MotionPressable style={rowStyle} onPress={onPress} accessibilityRole="button" accessibilityLabel={[title,detail,status].filter(Boolean).join(', ')}>{body}</MotionPressable>:<View style={rowStyle}>{body}</View>;
}
const s=StyleSheet.create({
 header:{flexDirection:'row',gap:13,alignItems:'center',paddingTop:4,marginBottom:18},
 back:{width:46,height:46,borderRadius:23,backgroundColor:C.white,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:C.line},
 heading:{fontFamily:theme.font.heading,fontSize:25,fontWeight:'700',color:C.ink,letterSpacing:-.5},
 copy:{flex:1,minWidth:0,gap:4},
 group:{gap:9,marginBottom:18},
 label:{fontFamily:theme.font.heading,fontSize:15,fontWeight:'600',color:C.ink,marginLeft:2},
 card:{backgroundColor:C.white,borderRadius:20,borderWidth:1,borderColor:C.line,overflow:'hidden'},
 row:{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:13,paddingVertical:13,minHeight:68},
 divided:{borderBottomWidth:1,borderBottomColor:C.line},
 icon:{width:42,height:42,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:C.tealTint},
 dangerIcon:{backgroundColor:C.coralTint},
 title:{fontFamily:theme.font.body,fontSize:15,lineHeight:20,fontWeight:'600',color:C.ink},
 dangerText:{color:C.coralText},
 detail:{fontFamily:theme.font.body,fontSize:13,lineHeight:18,color:C.muted},
 pill:{borderRadius:10,backgroundColor:C.tealTint,paddingHorizontal:8,paddingVertical:5,maxWidth:80},
 status:{fontSize:12,fontWeight:'500',color:C.teal},
});
