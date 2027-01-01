import React,{useState} from 'react';
import {Keyboard,Modal,Platform,Pressable,ScrollView,StatusBar,StyleSheet,Text,TextInput,useWindowDimensions,View} from 'react-native';
import {ArrowLeft,ArrowRight,BookOpen,BriefcaseBusiness,ChevronRight,CircleHelp,Clock3,Compass,House,Info,MapPin,MessageCircle,Search,Settings,Wrench,X,Zap,CalendarDays,Route} from 'lucide-react-native';
import {ModalSafeArea} from './PhoneLayout';
import {FadeSlideIn,MotionPressable} from './Motion';
import {findGuides,guideCategories,topicLabels,guideForOfferMode,offerModeForGuide,offerGuideLabels,type OfferGuideMode,type GuideRole,type GuideTopic,type UserGuide} from './lib/userGuides.mjs';

const icons={home:House,jobs:BriefcaseBusiness,job:Clock3,map:MapPin,inbox:MessageCircle,tools:Wrench,profile:Settings};
const C={ink:'#10272C',teal:'#20565A',muted:'#53696D',line:'#DCE5E1',soft:'#E6EFEB',surface:'#F5F7F6',orange:'#B6472A'};
const colors={home:'#E5EFEA',jobs:'#F8E8E0',job:'#E9EEEA',map:'#E2EFEB',inbox:'#E7EDF0',tools:'#F3EDE2',profile:'#E8ECEB'};

const offerIcons={urgent:Zap,flexible:CalendarDays,route:Route,street_run:MapPin};
function TopicGlyph({topic,small=false,offerMode=null}:{topic:Exclude<GuideTopic,'all'>;small?:boolean;offerMode?:OfferGuideMode|null}){
 const Icon=offerMode?offerIcons[offerMode]:icons[topic]||BookOpen;
 const urgent=offerMode==='urgent'||(!offerMode&&topic==='jobs');
 return <View style={[s.glyph,small&&s.smallGlyph,{backgroundColor:offerMode&&!urgent?colors.map:colors[topic]}]}><Icon size={small?17:22} strokeWidth={1.8} color={urgent?C.orange:C.teal}/></View>;
}
function GuideSteps({guide,compact=false}:{guide:UserGuide;compact?:boolean}){
 return <View style={compact?s.compactSteps:s.steps}>{guide.steps.map((step,i)=><View key={i} style={[s.step,i===guide.steps.length-1&&{paddingBottom:0}]}>
   <View style={s.stepRail}><View style={s.number}><Text style={s.numberText}>{i+1}</Text></View>{i<guide.steps.length-1?<View style={s.stepLine}/>:null}</View>
   <View style={s.stepCopy}><Text style={[s.stepTitle,compact&&{fontSize:14}]}>{guide.stepTitles[i]}</Text><Text style={[s.stepText,compact&&{fontSize:13,lineHeight:19}]}>{step}</Text></View>
 </View>)}</View>;
}
function GuideNote({guide}:{guide:UserGuide}){
 return <View style={s.note}><Info size={18} color={C.teal} strokeWidth={2}/><View style={{flex:1,minWidth:0}}><Text style={s.noteTitle}>Good to know</Text><Text style={s.noteText}>{guide.note}</Text></View></View>;
}

export default function GuideButton({role,topic='all',label,light=false,offerMode,onShowOffers}:{role:GuideRole;topic?:GuideTopic;label?:string;light?:boolean;offerMode?:string;onShowOffers?:(mode:OfferGuideMode)=>void}){
 const [open,setOpen]=useState(false),[category,setCategory]=useState<GuideTopic>(topic),[query,setQuery]=useState(''),[selected,setSelected]=useState<UserGuide|null>(null);
 const {width,fontScale}=useWindowDimensions();
 const single=width<350||fontScale>1.2;
 const show=()=>{const guide=guideForOfferMode(role,offerMode);setCategory(guide?'jobs':topic);setQuery('');setSelected(guide);setOpen(true)};
 const close=()=>{Keyboard.dismiss();setOpen(false)};
 const selectTopic=(t:GuideTopic)=>{Keyboard.dismiss();setQuery('');setSelected(null);setCategory(t)};
 const openGuide=(g:UserGuide)=>{Keyboard.dismiss();setSelected(g)};
 const searching=!!query.trim(),matches=findGuides(role,category,query),categories=guideCategories(role);
 const featured=findGuides(role,'home')[0];
 const selectedMode=offerModeForGuide(selected?.id);
 const done=()=>{close();if(selectedMode&&onShowOffers)onShowOffers(selectedMode);};
 const renderRow=(g:UserGuide,index:number)=><MotionPressable key={g.id} onPress={()=>openGuide(g)} accessibilityRole="button" accessibilityLabel={g.title} pressScale={.99} style={[s.row,index>0&&s.rowBorder]}>
   <TopicGlyph topic={g.topic} small offerMode={offerModeForGuide(g.id)}/><View style={{flex:1,minWidth:0}}><Text style={s.rowTitle}>{g.title}</Text><Text style={s.rowDetail}>{g.description}</Text></View><ChevronRight size={18} color="#78908D"/>
 </MotionPressable>;
 return <>
  <Pressable onPress={show} accessibilityRole="button" accessibilityLabel={label||'How this screen works'} hitSlop={4} style={({pressed})=>[s.trigger,Platform.OS==='android'&&{minWidth:48,minHeight:48},label&&s.labelTrigger,pressed&&{opacity:.65}]}>
   {label?<BookOpen size={19} color={light?'white':C.teal}/>:<CircleHelp size={22} strokeWidth={1.9} color={light?'white':C.teal}/>}
   {label?<Text style={[s.triggerText,light&&{color:'white'}]}>{label}</Text>:null}
   {label?<ChevronRight size={17} color={light?'white':C.teal}/>:null}
  </Pressable>
  <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
   <ModalSafeArea style={s.root}>
    {Platform.OS==='android'?<StatusBar barStyle="dark-content"/>:null}
    <View style={s.header}>
      {selected?<Pressable accessibilityRole="button" accessibilityLabel="Back to guides" onPress={()=>setSelected(null)} style={s.icon}><ArrowLeft size={21} color={C.ink}/></Pressable>:null}
      <View style={{flex:1,minWidth:0}}><Text accessibilityRole="header" style={s.title}>{selected?'Guide':'Help & guides'}</Text>{!selected?<Text style={s.caption}>{role==='customer'?'For customers':'For tradespeople'}</Text>:null}</View>
      <Pressable accessibilityRole="button" accessibilityLabel="Close guide" onPress={close} style={s.icon}><X size={22} color={C.ink}/></Pressable>
    </View>
    {selected?<ScrollView key={selected.id} style={{flex:1}} contentContainerStyle={s.article} keyboardShouldPersistTaps="handled">
      <FadeSlideIn key={selected.id}><View style={s.articleHero}><TopicGlyph topic={selected.topic} offerMode={selectedMode}/><Text style={s.category}>{topicLabels[selected.topic]}</Text><Text accessibilityRole="header" style={s.articleTitle}>{selected.title}</Text><Text style={s.description}>{selected.description}</Text></View>
       <GuideSteps guide={selected}/><GuideNote guide={selected}/>
       <MotionPressable accessibilityRole="button" onPress={done} pressScale={.98} style={s.done}><Text style={s.doneText}>{selectedMode&&onShowOffers?`View ${offerGuideLabels[selectedMode]} offers`:'Back to Tradar'}</Text><ArrowRight size={18} color="white"/></MotionPressable>
      </FadeSlideIn>
    </ScrollView>:<>
      <View style={s.search}><Search size={20} color={C.muted}/><TextInput accessibilityLabel="Search guides" placeholder="Search for a topic or question" placeholderTextColor="#687B7E" value={query} onChangeText={setQuery} style={s.input} returnKeyType="search" autoCorrect={false}/>{query?<Pressable onPress={()=>setQuery('')} accessibilityRole="button" accessibilityLabel="Clear guide search" style={s.clear}><X size={18} color={C.muted}/></Pressable>:null}</View>
      <ScrollView key={category} style={{flex:1}} contentContainerStyle={s.list} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
       {searching?<><Text accessibilityRole="header" style={s.sectionTitle}>Search results</Text>{matches.length?<View style={s.rows}>{matches.map(renderRow)}</View>:<View style={s.empty}><Search size={28} color={C.teal}/><Text style={s.rowTitle}>No matching guides</Text><Text style={s.rowDetail}>Try a shorter search, such as quotes, jobs or maps.</Text><MotionPressable onPress={()=>setQuery('')} style={s.linkButton} accessibilityRole="button"><Text style={s.link}>Clear search</Text></MotionPressable></View>}</>:<FadeSlideIn key={category}>
        {category==='all'&&featured?<MotionPressable accessibilityRole="button" accessibilityLabel={featured.title} onPress={()=>openGuide(featured)} pressScale={.985} style={s.feature}>
          <View style={s.featureIcon}><Compass size={26} strokeWidth={1.8} color="white"/></View><View style={{flex:1,minWidth:0,gap:5}}><Text style={s.featureTitle}>New to Tradar?</Text><Text style={s.featureDetail}>{featured.description}</Text><Text style={s.featureLink}>Get started</Text></View><ArrowRight size={20} color="white"/>
        </MotionPressable>:category!=='all'?<View style={s.context}>
          <MotionPressable onPress={()=>selectTopic('all')} accessibilityRole="button" style={s.back}><ArrowLeft size={17} color={C.teal}/><Text style={s.link}>All topics</Text></MotionPressable>
          <View style={s.contextHeading}><TopicGlyph topic={category}/><View style={{flex:1,minWidth:0}}><Text accessibilityRole="header" style={s.contextTitle}>{topicLabels[category]}</Text><Text style={s.caption}>{matches.length} {matches.length===1?'guide':'guides'}</Text></View></View>
          <View style={s.rows}>{matches.map(renderRow)}</View>
        </View>:null}
        <Text accessibilityRole="header" style={s.sectionTitle}>{category==='all'?'Browse topics':'More topics'}</Text>
        <View style={s.grid}>{categories.filter(c=>c.id!==category).map(c=><MotionPressable key={c.id} onPress={()=>selectTopic(c.id)} accessibilityRole="button" accessibilityLabel={c.label+', '+c.count+' guides'} pressScale={.98} style={[s.tile,single&&s.tileSingle]}><View style={s.tileTop}><TopicGlyph topic={c.id}/><ChevronRight size={17} color="#78908D"/></View><Text style={s.tileTitle}>{c.label}</Text><Text style={s.tileCount}>{c.count} {c.count===1?'guide':'guides'}</Text></MotionPressable>)}</View>
       </FadeSlideIn>}
      </ScrollView>
    </>}
   </ModalSafeArea>
  </Modal>
 </>;
}
const s=StyleSheet.create({
 trigger:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:7},labelTrigger:{justifyContent:'flex-start',paddingHorizontal:12,borderWidth:1,borderColor:C.line,borderRadius:12,alignSelf:'stretch',backgroundColor:'white'},triggerText:{flex:1,fontSize:15,fontWeight:'600',color:C.teal},
 root:{flex:1,backgroundColor:C.surface},header:{paddingHorizontal:18,paddingTop:25,paddingBottom:17,flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'white',borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:C.line},icon:{width:40,height:40,alignItems:'center',justifyContent:'center',borderRadius:20,backgroundColor:'#EDF2F0'},title:{fontSize:23,fontWeight:'700',color:C.ink,letterSpacing:-.5},caption:{fontSize:13,color:C.muted,marginTop:3},
 search:{marginHorizontal:16,marginTop:15,marginBottom:8,paddingHorizontal:12,minHeight:48,flexDirection:'row',alignItems:'center',gap:9,borderRadius:13,backgroundColor:'white',borderWidth:1,borderColor:C.line},input:{flex:1,minWidth:0,paddingVertical:10,color:C.ink,fontSize:15},clear:{width:32,height:36,alignItems:'center',justifyContent:'center'},
 list:{paddingHorizontal:16,paddingTop:8,paddingBottom:30},sectionTitle:{fontSize:17,fontWeight:'700',color:C.ink,letterSpacing:-.25,marginBottom:11,marginTop:6},
 glyph:{width:40,height:40,borderRadius:12,alignItems:'center',justifyContent:'center'},smallGlyph:{width:34,height:34,borderRadius:10},
 feature:{backgroundColor:'#163D40',borderRadius:18,padding:16,flexDirection:'row',alignItems:'center',gap:13,marginBottom:19},featureIcon:{backgroundColor:'#FFFFFF19',height:51,width:51,borderRadius:15,alignItems:'center',justifyContent:'center'},featureTitle:{fontSize:18,fontWeight:'700',color:'white',letterSpacing:-.35},featureDetail:{fontSize:13,lineHeight:19,color:'#D7E8E4'},featureLink:{fontSize:13,fontWeight:'700',color:'white',marginTop:3},
 context:{gap:12,marginBottom:20},contextHeading:{flexDirection:'row',alignItems:'center',gap:11},contextTitle:{fontSize:19,fontWeight:'700',letterSpacing:-.35,color:C.ink},back:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:6,minHeight:34},link:{fontSize:14,fontWeight:'600',color:C.teal},linkButton:{minHeight:44,justifyContent:'center'},
 rows:{backgroundColor:'white',borderRadius:16,borderWidth:1,borderColor:C.line,overflow:'hidden'},row:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:13,paddingHorizontal:12},rowBorder:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:C.line},rowTitle:{fontSize:15,fontWeight:'600',color:C.ink,lineHeight:21},rowDetail:{fontSize:13,color:C.muted,lineHeight:18,marginTop:3},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:10},tile:{flexBasis:'47%',flexGrow:1,minWidth:0,minHeight:107,backgroundColor:'white',borderRadius:15,borderWidth:1,borderColor:C.line,padding:12,gap:5},tileSingle:{flexBasis:'100%',minHeight:88},tileTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:5},tileTitle:{fontSize:15,fontWeight:'600',color:C.ink,letterSpacing:-.2},tileCount:{fontSize:12,color:C.muted},
 empty:{padding:25,alignItems:'center',gap:8,backgroundColor:'white',borderRadius:15,borderWidth:1,borderColor:C.line},
 article:{padding:16,paddingBottom:30},articleHero:{backgroundColor:'white',borderRadius:17,padding:16,borderWidth:1,borderColor:C.line,gap:9,marginBottom:12},category:{color:C.teal,fontWeight:'600',fontSize:13},articleTitle:{fontSize:26,lineHeight:32,fontWeight:'700',color:C.ink,letterSpacing:-.7},description:{fontSize:15,lineHeight:22,color:C.muted},
 steps:{backgroundColor:'white',borderRadius:17,padding:16,borderWidth:1,borderColor:C.line,marginBottom:12},compactSteps:{paddingVertical:5},step:{flexDirection:'row',alignItems:'flex-start',gap:12,paddingBottom:19},stepRail:{alignItems:'center',alignSelf:'stretch',width:30},number:{backgroundColor:C.soft,borderRadius:15,width:30,height:30,alignItems:'center',justifyContent:'center'},numberText:{fontSize:13,fontWeight:'700',color:C.teal},stepLine:{width:1,backgroundColor:'#D4E1DC',flex:1,marginTop:5,marginBottom:-14},stepCopy:{flex:1,minWidth:0,paddingTop:4},stepTitle:{fontSize:16,fontWeight:'700',color:C.ink,marginBottom:4},stepText:{fontSize:14,lineHeight:21,color:C.muted},
 note:{backgroundColor:'#E7F0EB',borderRadius:13,padding:14,flexDirection:'row',alignItems:'flex-start',gap:9,marginBottom:14},noteTitle:{fontWeight:'700',fontSize:14,color:C.teal,marginBottom:4},noteText:{fontSize:13,lineHeight:20,color:C.ink},done:{alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,padding:14,backgroundColor:C.ink,borderRadius:14,minHeight:48},doneText:{color:'white',fontSize:15,fontWeight:'600'},
 inline:{backgroundColor:'white',borderRadius:12,borderWidth:1,borderColor:C.line,paddingHorizontal:12},inlineHeader:{flexDirection:'row',alignItems:'center',gap:9,minHeight:46}
});

export function JobGuideHint({role,offer=false,compact=false}:{role:GuideRole;offer?:boolean;compact?:boolean}){const [expanded,setExpanded]=useState(false);const guide=findGuides(role).find(g=>g.id===(role==='customer'?'customer-job':offer?'review-offer':'active-job'));if(!guide)return null;return <View style={[s.inline,compact&&{borderRadius:0,borderWidth:0,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:C.line,paddingHorizontal:0}]}><Pressable onPress={()=>setExpanded(x=>!x)} accessibilityRole="button" accessibilityState={{expanded}} style={s.inlineHeader}><CircleHelp size={18} color={C.teal}/><Text style={{flex:1,fontSize:14,fontWeight:'600',color:C.teal}}>{offer?'What happens when I accept?':'How to manage this job'}</Text><ChevronRight size={17} color={C.teal} style={{transform:[{rotate:expanded?'90deg':'0deg'}]}}/></Pressable>{expanded?<FadeSlideIn><GuideSteps guide={guide} compact/><GuideNote guide={guide}/></FadeSlideIn>:null}</View>}
