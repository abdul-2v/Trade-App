import React,{useState} from 'react';
import {Modal,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,BookOpen,ChevronRight,CircleHelp,Search,X} from 'lucide-react-native';
import {ModalSafeArea} from './PhoneLayout';
import {findGuides,guidesForRole,topicLabels,type GuideRole,type GuideTopic,type UserGuide} from './lib/userGuides.mjs';

export default function GuideButton({role,topic='all',label,light=false}:{role:GuideRole;topic?:GuideTopic;label?:string;light?:boolean}){
 const [open,setOpen]=useState(false),[category,setCategory]=useState<GuideTopic>(topic),[query,setQuery]=useState(''),[selected,setSelected]=useState<UserGuide|null>(null);
 const show=()=>{setCategory(topic);setQuery('');setSelected(null);setOpen(true)};
 const close=()=>setOpen(false);
 const matches=findGuides(role,category,query);
 return <>
  <Pressable onPress={show} accessibilityRole="button" accessibilityLabel={label||'How this screen works'} hitSlop={4} style={({pressed})=>[s.trigger,label&&s.labelTrigger,pressed&&{opacity:.65}]}>
   {label?<BookOpen size={19} color={light?'white':C.teal}/>:<CircleHelp size={22} strokeWidth={1.9} color={light?'white':C.teal}/>}
   {label?<Text style={[s.triggerText,light&&{color:'white'}]}>{label}</Text>:null}
   {label?<ChevronRight size={17} color={light?'white':C.teal}/>:null}
  </Pressable>
  <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
   <ModalSafeArea style={s.root}>
    <View style={s.header}>
      {selected?<Pressable accessibilityRole="button" accessibilityLabel="Back to guides" onPress={()=>setSelected(null)} style={s.icon}><ArrowLeft size={22} color={C.ink}/></Pressable>:null}
      <View style={{flex:1,minWidth:0}}><Text accessibilityRole="header" style={s.title}>{selected?'Guide':'How Tradar works'}</Text><Text style={s.caption}>{role==='customer'?'Customer guides':'Tradesperson guides'}</Text></View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close guide" onPress={close} style={s.icon}><X size={23} color={C.ink}/></Pressable>
    </View>
    {selected?<ScrollView key={selected.id} style={{flex:1}} contentContainerStyle={s.article} keyboardShouldPersistTaps="handled">
      <Text style={s.category}>{topicLabels[selected.topic]}</Text><Text accessibilityRole="header" style={s.articleTitle}>{selected.title}</Text><Text style={s.description}>{selected.description}</Text>
      {selected.steps.map((step,i)=><View key={i} style={s.step}><View style={s.number}><Text style={s.numberText}>{i+1}</Text></View><Text style={s.stepText}>{step}</Text></View>)}
      <View style={s.note}><Text style={s.noteTitle}>Good to know</Text><Text style={s.noteText}>{selected.note}</Text></View>
      <Pressable accessibilityRole="button" onPress={close} style={s.done}><Text style={s.doneText}>Back to Tradar</Text></Pressable>
    </ScrollView>:<>
      <View style={s.search}><Search size={20} color={C.muted}/><TextInput accessibilityLabel="Search guides" placeholder="Search guides" placeholderTextColor={C.muted} value={query} onChangeText={setQuery} style={s.input} returnKeyType="search"/>{query?<Pressable onPress={()=>setQuery('')} accessibilityRole="button" accessibilityLabel="Clear guide search"><X size={18} color={C.muted}/></Pressable>:null}</View>
      {!query.trim()?<View><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>{(['all',...Object.keys(topicLabels)] as GuideTopic[]).filter(t=>t==='all'||guidesForRole(role).some(g=>g.topic===t)).map(t=><Pressable key={t} accessibilityRole="button" accessibilityState={{selected:t===category}} onPress={()=>setCategory(t)} style={[s.tab,t===category&&s.activeTab]}><Text style={[s.tabText,t===category&&s.activeTabText]}>{t==='all'?'All guides':topicLabels[t]}</Text></Pressable>)}</ScrollView></View>:null}
      <ScrollView style={{flex:1}} contentContainerStyle={s.list} keyboardShouldPersistTaps="handled">
       {matches.length?matches.map(g=><Pressable key={g.id} onPress={()=>setSelected(g)} accessibilityRole="button" accessibilityLabel={g.title} style={({pressed})=>[s.row,pressed&&{backgroundColor:'#F3F7F5'}]}><View style={{flex:1,minWidth:0}}><Text style={s.rowTitle}>{g.title}</Text><Text style={s.rowDetail}>{g.description}</Text></View><ChevronRight size={20} color={C.teal}/></Pressable>):<View style={{padding:20}}><Text style={s.rowTitle}>No matching guides</Text><Text style={s.rowDetail}>Try searching for a shorter term, such as quotes or jobs.</Text></View>}
      </ScrollView>
    </>}
   </ModalSafeArea>
  </Modal>
 </>;
}
const C={ink:'#10272C',teal:'#20565A',muted:'#607377',line:'#DFE8E4',soft:'#EAF2EF'};
const s=StyleSheet.create({
 trigger:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:7},labelTrigger:{justifyContent:'flex-start',paddingHorizontal:12,borderWidth:1,borderColor:C.line,borderRadius:12,alignSelf:'stretch',backgroundColor:'white'},triggerText:{flex:1,fontSize:15,fontWeight:'600',color:C.teal},
 root:{flex:1,backgroundColor:'white'},header:{paddingHorizontal:18,paddingTop:10,paddingBottom:16,flexDirection:'row',alignItems:'center',gap:8,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:C.line},icon:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:22,backgroundColor:'#F2F5F4'},title:{fontSize:25,fontWeight:'700',color:C.ink,letterSpacing:-.6},caption:{fontSize:13,color:C.muted,marginTop:3},
 search:{margin:16,marginBottom:8,paddingHorizontal:13,minHeight:46,flexDirection:'row',alignItems:'center',gap:10,borderRadius:12,backgroundColor:'#F2F5F4'},input:{flex:1,minWidth:0,paddingVertical:10,color:C.ink,fontSize:16},
 tabs:{paddingHorizontal:16,paddingVertical:8,gap:8},tab:{paddingHorizontal:12,paddingVertical:10,borderRadius:18,backgroundColor:'#F1F4F3'},activeTab:{backgroundColor:C.ink},tabText:{color:C.muted,fontSize:13,fontWeight:'600'},activeTabText:{color:'white'},
 list:{paddingHorizontal:16,paddingBottom:30},row:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:16,paddingHorizontal:4,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:C.line},rowTitle:{fontSize:16,fontWeight:'600',color:C.ink},rowDetail:{fontSize:14,color:C.muted,lineHeight:20,marginTop:4},
 article:{padding:22,paddingBottom:40,gap:17},category:{color:C.teal,fontWeight:'600',fontSize:13},articleTitle:{fontSize:27,lineHeight:33,fontWeight:'700',color:C.ink,letterSpacing:-.6},description:{fontSize:16,lineHeight:23,color:C.muted},step:{flexDirection:'row',alignItems:'flex-start',gap:12},number:{backgroundColor:C.soft,borderRadius:16,width:32,height:32,alignItems:'center',justifyContent:'center'},numberText:{fontSize:14,fontWeight:'700',color:C.teal},stepText:{flex:1,fontSize:16,lineHeight:24,color:C.ink,paddingTop:4},note:{borderLeftWidth:3,borderLeftColor:C.teal,padding:14,backgroundColor:'#F2F6F4',gap:6,borderRadius:6},noteTitle:{fontWeight:'700',fontSize:14,color:C.teal},noteText:{fontSize:14,lineHeight:21,color:C.ink},done:{alignItems:'center',padding:14,backgroundColor:C.ink,borderRadius:13},doneText:{color:'white',fontSize:15,fontWeight:'600'}
});

export function JobGuideHint({role,offer=false}:{role:GuideRole;offer?:boolean}){const [expanded,setExpanded]=useState(false);const guide=findGuides(role).find(g=>g.id===(role==='customer'?'customer-job':offer?'review-offer':'active-job'));if(!guide)return null;return <View style={{backgroundColor:'white',borderRadius:12,borderWidth:1,borderColor:C.line,paddingHorizontal:12}}><Pressable onPress={()=>setExpanded(x=>!x)} accessibilityRole="button" accessibilityState={{expanded}} style={{flexDirection:'row',alignItems:'center',gap:9,minHeight:44}}><CircleHelp size={18} color={C.teal}/><Text style={{flex:1,fontSize:14,fontWeight:'600',color:C.teal}}>{offer?'What happens when I accept?':'How to manage this job'}</Text><ChevronRight size={17} color={C.teal} style={{transform:[{rotate:expanded?'90deg':'0deg'}]}}/></Pressable>{expanded?<View style={{paddingBottom:14,gap:12}}>{guide.steps.map((step,i)=><View key={i} style={s.step}><View style={s.number}><Text style={s.numberText}>{i+1}</Text></View><Text style={[s.stepText,{fontSize:14,lineHeight:21}]}>{step}</Text></View>)}<Text style={s.noteText}>{guide.note}</Text></View>:null}</View>}
