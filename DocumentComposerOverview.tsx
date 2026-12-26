import {ModalSafeArea} from './PhoneLayout';
import React,{useState} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {ChevronRight,Clock3,Eye,FileCheck2,Files,X} from 'lucide-react-native';

import {theme} from './theme';

type Section={title:string;label:string;detail:string;done?:boolean};
const C=theme.colors;
/** Compact document entry overview. State and persistence remain in parent tools. */
export default function DocumentComposerOverview({title,description,sections,amount,onEdit,onPreview,onSave,
 saveLabel='Save',saving=false,renderWorkLibrary,renderSetups,children,note,hideIntro=false,compact=false}:{
 title:string;description:string;sections:Section[];amount?:string;onEdit:(i:number)=>void;onPreview:()=>void;
 onSave?:()=>void;saveLabel?:string;saving?:boolean;
 renderWorkLibrary?:(close:()=>void)=>React.ReactNode;renderSetups?:(close:()=>void)=>React.ReactNode;
 children?:React.ReactNode;note?:string;hideIntro?:boolean;compact?:boolean;
}){
 const [shortcut,setShortcut]=useState<'work'|'setups'|null>(null);
 const {width,fontScale}=useWindowDimensions(),narrow=width<365||fontScale>1.2;
 const done=sections.filter(x=>x.done).length;
 const missing=sections.findIndex(x=>!x.done),current=missing<0?sections.length-1:missing;
 const close=()=>setShortcut(null);
 return <View style={s.wrapper}>
  {!hideIntro&&<View><Text style={s.title}>{title}</Text><Text style={s.description}>{description}</Text></View>}
  <View style={s.progress} accessibilityLabel="Document completion">
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}><Text style={[s.rowTitle,{flex:1}]}>{missing<0?'Ready for review':'Step '+(current+1)+' of '+sections.length}</Text><Text style={s.rowValue}>{done}/{sections.length} complete</Text></View>
   <View style={s.progressTrack}><View style={[s.progressFill,{width:(sections.length?done/sections.length*100:0)+'%' as `${number}%`}]}/></View>
   <Text style={s.rowDetail}>{missing<0?'All sections ready for review':'Next: '+sections[current]?.title}</Text>
   {compact&&<View style={[s.sectionGrid,narrow&&{flexDirection:'column'}]}>{sections.map((section,i)=><Pressable key={section.title} onPress={()=>onEdit(i)} accessibilityRole="button" accessibilityLabel={'Edit '+section.title} accessibilityState={{selected:i===current}} style={({pressed})=>[s.sectionChip,!narrow&&{width:'48.5%'},i===current&&{backgroundColor:C.tealTint,borderColor:C.teal},pressed&&{opacity:.7}]}><View style={[s.chipNumber,i===current&&{backgroundColor:C.darkTeal}]}><Text style={[s.numberText,i===current&&{color:'#FFFFFF'}]}>{i+1}</Text></View><Text style={s.chipLabel}>{section.title}</Text></Pressable>)}</View>}
  </View>
  {(renderWorkLibrary||renderSetups)&&<View style={[s.shortcuts,narrow&&{flexDirection:'column'}]}>
   {renderWorkLibrary&&<Pressable style={[s.shortcut,{flex:1}]}
      accessibilityRole="button" accessibilityLabel="Saved jobs" onPress={()=>setShortcut('work')}>
     <View style={s.shortcutIcon}><Clock3 color={C.teal} size={20}/></View>
     <View style={s.shortcutCopy}><Text style={s.shortcutTitle}>Saved jobs</Text>
      <Text style={s.shortcutSub}>Past prices</Text></View><ChevronRight color={C.teal} size={17}/>
    </Pressable>}
   {renderSetups&&<Pressable style={[s.shortcut,{flex:1}]}
      accessibilityRole="button" accessibilityLabel="Saved document setups" onPress={()=>setShortcut('setups')}>
     <View style={s.shortcutIcon}><Files color={C.teal} size={20}/></View>
     <View style={s.shortcutCopy}><Text style={s.shortcutTitle}>Saved setups</Text>
      <Text style={s.shortcutSub}>Reuse fields</Text></View><ChevronRight color={C.teal} size={17}/>
    </Pressable>}
  </View>}
  {children}
  <View style={s.card}>
   {sections.map((section,i)=>({section,i})).filter(({i})=>!compact||i===current).map(({section,i})=><Pressable key={section.title} onPress={()=>onEdit(i)}
       accessibilityRole="button" accessibilityLabel={'Edit '+section.title}
       style={[s.row,i>0&&s.rowLine,i===current&&!section.done&&{backgroundColor:C.tealTint}]}>
     <View style={[s.number,section.done&&s.numberDone]}>
      <Text style={[s.numberText,section.done&&s.numberTextDone]}>{i+1}</Text></View>
     <View style={s.rowCopy}><Text style={s.rowTitle}>{section.title}</Text>
      <Text style={s.rowDetail}>{section.detail}</Text>
      {!!section.label&&<Text style={s.rowValue}>{section.label}</Text>}
     </View><ChevronRight color={C.teal} size={19}/>
    </Pressable>)}
  </View>
  <View style={[s.summary,narrow&&s.summaryNarrow]}>
   <View style={s.summaryText}><Text style={s.totalLabel}>{amount?'DOCUMENT TOTAL':'SECTIONS COMPLETE'}</Text>
    <Text style={s.totalValue}>{amount||(done+' of '+sections.length)}</Text></View>
   {!narrow&&<View style={s.divider}/>}
   <View style={[s.buttons,narrow&&{flexWrap:'wrap'}]}>
    <Pressable onPress={onPreview} style={s.preview} accessibilityRole="button" accessibilityLabel="Preview document">
     <Eye color={C.teal} size={17}/><Text style={s.previewText}>Preview</Text>
    </Pressable>
    {onSave&&<Pressable onPress={onSave} disabled={saving} style={[s.save,saving&&{opacity:.5}]}
       accessibilityRole="button" accessibilityLabel={saveLabel} accessibilityState={{disabled:saving}}>
      <FileCheck2 color="#FFFFFF" size={17}/><Text style={s.saveText}>{saving?'Saving…':saveLabel}</Text>
     </Pressable>}
   </View>
  </View>
  <Text style={s.note}>{note||'Tap any section to edit. Nothing is sent automatically.'}</Text>
  <Modal visible={shortcut!==null} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
   <ModalSafeArea style={s.sheet}>
    <View style={s.sheetHead}><View style={{flex:1}}><Text style={s.sheetEyebrow}>DOCUMENT SHORTCUTS</Text>
     <Text style={s.sheetTitle}>{shortcut==='work'?'Saved jobs & prices':'Saved document setups'}</Text></View>
     <Pressable onPress={close} style={s.close} accessibilityRole="button" accessibilityLabel="Close shortcuts">
      <X size={22} color={C.ink}/></Pressable>
    </View>
    <ScrollView contentContainerStyle={s.sheetBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
     {shortcut==='work'?renderWorkLibrary?.(close):shortcut==='setups'?renderSetups?.(close):null}
     <Text style={s.sheetNote}>Copied information remains fully editable in this document.</Text>
    </ScrollView>
   </ModalSafeArea>
  </Modal>
 </View>;
}
const s=StyleSheet.create({
 sectionGrid:{flexDirection:'row',flexWrap:'wrap',gap:5},sectionChip:{flexDirection:'row',alignItems:'center',gap:6,borderWidth:1,borderColor:C.line,backgroundColor:'#F7FAF8',borderRadius:10,minHeight:40,padding:5},chipNumber:{height:23,width:23,borderRadius:8,backgroundColor:'#E1EDE8',alignItems:'center',justifyContent:'center'},chipLabel:{flex:1,minWidth:0,color:C.ink,fontSize:11.5,lineHeight:15,fontWeight:'500'},
 progress:{padding:11,borderRadius:17,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:C.line,gap:7},progressTrack:{height:7,borderRadius:5,backgroundColor:'#D8E6E1'},progressFill:{height:7,borderRadius:5,backgroundColor:C.teal},
 wrapper:{gap:9,paddingBottom:8},
 title:{fontSize:23,fontWeight:'600',color:C.ink,letterSpacing:-.4},
 description:{fontSize:12,color:C.muted,lineHeight:18,marginTop:5},
 stepsOuter:{position:'relative',marginTop:3},
 track:{position:'absolute',left:'12.5%',right:'12.5%',top:14,height:2,backgroundColor:'#C7D9D3'},
 steps:{flexDirection:'row'},step:{flex:1,minWidth:0,alignItems:'center',gap:7,paddingHorizontal:3},
 circle:{width:29,height:29,borderRadius:15,borderWidth:1,borderColor:'#D3E0DA',
  backgroundColor:'#ECF3F0',alignItems:'center',justifyContent:'center'},
 circleActive:{backgroundColor:C.darkTeal,borderColor:C.darkTeal},
 circleNumber:{fontSize:13,fontWeight:'500',color:C.muted},circleNumberActive:{color:'#FFFFFF'},
 stepLabel:{fontSize:10.5,fontWeight:'500',color:C.muted,textAlign:'center',lineHeight:14,minHeight:29},
 stepLabelActive:{fontWeight:'600',color:C.teal},
 shortcuts:{flexDirection:'row',gap:9},
 shortcut:{minWidth:0,minHeight:51,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:9,paddingVertical:8,
  backgroundColor:'#FFFFFF',borderWidth:1,borderColor:C.line,borderRadius:17},
 shortcutIcon:{width:31,height:34,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:C.tealTint},
 shortcutCopy:{flex:1,minWidth:0,gap:3},shortcutTitle:{fontSize:11.5,fontWeight:'600',color:C.ink,lineHeight:15},
 shortcutSub:{fontSize:10,color:C.muted},
 card:{borderWidth:1,borderColor:C.line,borderRadius:19,backgroundColor:'#FFFFFF',overflow:'hidden'},
 row:{minHeight:59,paddingHorizontal:12,paddingVertical:9,flexDirection:'row',alignItems:'center',gap:13},
 rowLine:{borderTopWidth:1,borderTopColor:C.line},
 number:{width:37,height:37,borderRadius:13,alignItems:'center',justifyContent:'center',backgroundColor:'#EFF3F0'},
 numberDone:{backgroundColor:C.tealTint},numberText:{fontSize:14,fontWeight:'500',color:C.muted},
 numberTextDone:{color:C.teal},
 rowCopy:{flex:1,minWidth:0},rowTitle:{fontSize:14,fontWeight:'600',color:C.ink,lineHeight:18},
 rowDetail:{fontSize:11,color:C.muted,lineHeight:16,marginTop:3},
 rowValue:{fontSize:10.5,color:C.teal,marginTop:4},
 summary:{minHeight:60,flexDirection:'row',alignItems:'center',gap:10,padding:12,
  backgroundColor:'#FFFFFF',borderWidth:1,borderColor:C.line,borderRadius:18},
 summaryNarrow:{flexDirection:'column',alignItems:'stretch'},
 summaryText:{flex:1,minWidth:75,gap:4},totalLabel:{fontSize:10,fontWeight:'500',letterSpacing:.4,color:C.muted},
 totalValue:{fontSize:20,fontWeight:'600',color:C.teal},
 divider:{height:38,width:1,backgroundColor:C.line},
 buttons:{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:6},
 preview:{borderWidth:1,borderColor:'#A6CEC4',borderRadius:24,minHeight:39,paddingHorizontal:11,
  flexDirection:'row',alignItems:'center',gap:5},
 previewText:{fontSize:12,fontWeight:'600',color:C.teal},
 save:{minHeight:39,borderRadius:24,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:6,backgroundColor:C.darkTeal},
 saveText:{color:'#FFFFFF',fontSize:12,fontWeight:'600'},
 note:{fontSize:10.5,color:C.muted,lineHeight:16,textAlign:'center',paddingHorizontal:4,marginTop:-5},
 sheet:{flex:1,backgroundColor:C.proBackground},
 sheetHead:{flexDirection:'row',alignItems:'center',gap:12,padding:18,paddingBottom:13,borderBottomWidth:1,borderBottomColor:C.line},
 sheetEyebrow:{fontSize:10,color:C.teal,fontWeight:'500',letterSpacing:.4},
 sheetTitle:{fontSize:20,fontWeight:'600',color:C.ink,marginTop:5},
 close:{height:40,width:40,borderRadius:20,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 sheetBody:{paddingHorizontal:17,paddingTop:11,paddingBottom:40},
 sheetNote:{fontSize:11,color:C.muted,lineHeight:17,padding:12}
});