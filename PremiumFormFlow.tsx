import React from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View,type StyleProp,type ViewStyle} from 'react-native';
import {ArrowLeft,ArrowRight,Eye} from 'lucide-react-native';

import {theme} from './theme';
import {usePhoneKeyboard,usePhoneViewport} from './PhoneLayout';

const C=theme.colors;
/** Shared navigation shell for Trade documents. UI only: business calculations and saving stay in their original screens. */
export function useInlineDocumentFooter(){
 const viewport=usePhoneViewport();
 const keyboard=usePhoneKeyboard();
 return viewport.short||viewport.fontScale>1.4||keyboard.shown;
}

// The summary and actions each have a natural height, but neither may
// consume the PDF viewport. Long summaries/feedback remain scrollable.
export function DocumentPreviewRegion({children,kind,style}:React.PropsWithChildren<{
 kind:'summary'|'actions';style?:StyleProp<ViewStyle>;
}>){
 return <ScrollView style={[s.previewRegion,{maxHeight:kind==='summary'?'26%':'52%'}]}
  contentContainerStyle={style} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}
export function FormFlowSteps({labels,active,onSelect,subtitle}:{
 labels:string[];active:number;onSelect:(index:number)=>void;subtitle?:string;
}){
 return <View style={s.wrap}>
  <View style={s.captionRow}>
   <Text style={s.caption}>SECTION {active+1} OF {labels.length}</Text>
   <Text style={s.captionRight}>Tap a section to edit</Text>
  </View>
  <View style={s.progressTrack}><View style={[s.progressFill,{width:((active+1)/Math.max(1,labels.length)*100)+'%' as `${number}%`}]}/></View>
  <Text style={s.currentName}>{labels[active]}</Text>
  <View style={s.steps}>{labels.map((label,i)=><Pressable key={i} onPress={()=>onSelect(i)}
    accessibilityRole="button" accessibilityLabel={'Go to '+label}
    accessibilityState={{selected:active===i}} style={[s.step,active===i&&{backgroundColor:C.tealTint}]}>
    <View style={[s.stepCircle,active===i&&s.stepCircleActive]}><Text style={[s.stepNumber,active===i&&s.stepNumberActive]}>{i+1}</Text></View>
    <Text style={[s.stepName,active===i&&s.stepNameActive]}>{label}</Text>
   </Pressable>)}</View>
  {subtitle?<Text style={s.subtitle}>{subtitle}</Text>:null}
 </View>;
}
export function FormFlowFooter({active,total,onPrevious,onNext,primaryLabel,nextDisabled=false,amount,preview}:{
 active:number;total:number;onPrevious:()=>void;onNext:()=>void;primaryLabel:string;
 nextDisabled?:boolean;amount?:string;preview?:()=>void;
}){
 const {width,fontScale}=usePhoneViewport();
 const stacked=fontScale>1.4||(width<350&&fontScale>1.15);
 return <View style={s.footer}>
  {amount?<View style={[s.footerTotal,stacked&&s.footerTotalStacked]}><Text style={s.totalLabel}>RUNNING TOTAL</Text><Text style={s.totalAmount}>{amount}</Text></View>:null}
  <View style={[s.actions,stacked&&s.actionsStacked]}>
   {active>0?<Pressable onPress={onPrevious} style={s.back}
       accessibilityRole="button" accessibilityLabel="Previous step">
     <ArrowLeft color={C.teal} size={19}/><Text style={s.backText}>Back</Text>
    </Pressable>:null}
   <Pressable onPress={onNext} disabled={nextDisabled}
     style={[s.next,stacked&&s.nextStacked,nextDisabled&&{opacity:.55}]} accessibilityRole="button" accessibilityLabel={primaryLabel}>
    <Text style={s.nextText}>{primaryLabel}</Text><ArrowRight color="#FFFFFF" size={18}/>
   </Pressable>
  </View>
  {preview?<Pressable style={s.previewInline} onPress={preview}
    accessibilityRole="button" accessibilityLabel="Preview document">
    <Eye size={17} color={C.teal}/><Text style={s.previewInlineText}>Preview document</Text>
   </Pressable>:null}
 </View>;
}
export function FormFlowFloatingPreview({onPress,label='Preview'}:{onPress:()=>void;label?:string}){
 return <Pressable onPress={onPress} style={s.floating} accessibilityRole="button"
   accessibilityLabel={'Open '+label.toLowerCase()}>
   <Eye size={18} color={C.teal}/><Text style={s.floatingText}>{label}</Text>
 </Pressable>;
}
const s=StyleSheet.create({
 wrap:{padding:14,paddingBottom:12,borderRadius:18,backgroundColor:'#FFFFFF',borderColor:C.line,borderWidth:1,marginBottom:16},
 captionRow:{flexDirection:'row',justifyContent:'space-between',gap:10,marginBottom:12},
 caption:{color:C.teal,fontSize:10,fontWeight:'800',letterSpacing:1.1},
 captionRight:{color:C.muted,fontSize:10,fontWeight:'700'},
 timeline:{position:'relative'},
 timelineLine:{position:'absolute',height:2,left:'12.5%',right:'12.5%',top:14,backgroundColor:'#C7D9D3'},
 progressTrack:{height:6,backgroundColor:'#D8E6E1',borderRadius:5},progressFill:{height:6,backgroundColor:C.teal,borderRadius:5},currentName:{fontSize:16,fontWeight:'800',color:C.ink,marginVertical:9},
 steps:{gap:5},
 step:{minHeight:44,minWidth:0,flexDirection:'row',alignItems:'center',gap:9,padding:7,borderRadius:12},
 stepCircle:{height:29,width:29,borderRadius:15,backgroundColor:'#ECF3F0',borderWidth:1,borderColor:'#D3E0DA',alignItems:'center',justifyContent:'center'},
 stepCircleActive:{backgroundColor:C.darkTeal,borderColor:C.darkTeal},
 stepNumber:{fontSize:13,fontWeight:'800',color:C.muted},
 stepNumberActive:{color:'#FFFFFF'},
 stepName:{flex:1,minWidth:0,fontSize:13,fontWeight:'700',lineHeight:19,color:C.ink},
 stepNameActive:{color:C.teal,fontWeight:'800'},
 subtitle:{color:C.muted,fontSize:11.5,lineHeight:17,marginTop:10},
 previewRegion:{flexGrow:0,flexShrink:0,minHeight:0},
 footer:{paddingHorizontal:18,paddingTop:11,paddingBottom:13,borderTopWidth:1,borderTopColor:C.line,backgroundColor:'#FFFFFF'},
 footerTotal:{flexDirection:'row',justifyContent:'space-between',alignItems:'baseline',marginBottom:9},
 footerTotalStacked:{flexDirection:'column',alignItems:'flex-start',gap:4},
 totalLabel:{color:C.muted,fontSize:10,fontWeight:'800',letterSpacing:.7},
 totalAmount:{color:C.teal,fontSize:20,fontWeight:'800'},
 actions:{flexDirection:'row',gap:10,alignItems:'center'},
 actionsStacked:{flexDirection:'column',alignItems:'stretch'},
 back:{minHeight:49,minWidth:90,paddingHorizontal:17,backgroundColor:C.tealTint,borderRadius:16,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
 backText:{color:C.teal,fontSize:13,fontWeight:'800'},
 next:{flex:1,minHeight:49,paddingHorizontal:15,backgroundColor:C.darkTeal,borderRadius:17,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
 nextStacked:{flex:0},
 nextText:{flexShrink:1,textAlign:'center',color:'#FFFFFF',fontWeight:'800',fontSize:14},
 previewInline:{flexDirection:'row',alignItems:'center',alignSelf:'center',gap:7,padding:8,marginTop:5},
 previewInlineText:{flexShrink:1,fontSize:12,fontWeight:'800',color:C.teal},
 floating:{position:'absolute',right:19,bottom:112,zIndex:30,minHeight:43,paddingHorizontal:16,gap:8,alignItems:'center',justifyContent:'center',flexDirection:'row',
  backgroundColor:'#FFFFFF',borderWidth:1,borderColor:'#A8CEC5',borderRadius:23,elevation:5,
  shadowColor:'#193A37',shadowOpacity:.12,shadowRadius:10,shadowOffset:{width:0,height:5}},
 floatingText:{fontSize:12,color:C.teal,fontWeight:'800'}
});
