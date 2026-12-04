import React,{useMemo,useState} from 'react';
import {Keyboard,ScrollView,StyleSheet,Text,TextInput,View,type StyleProp,type ViewStyle} from 'react-native';
import {
 ArrowLeft,ArrowRight,BarChart3,Bell,Bot,BriefcaseBusiness,CalendarClock,CalendarDays,Check,ChevronRight,
 ClipboardCheck,ClipboardList,Clock3,Compass,FileText,FolderLock,Globe,HandCoins,MessageCircle,Package,
 Radar,Repeat,Route,Search,Sparkles,TrendingUp,Users,X,
} from 'lucide-react-native';
import {FadeSlideIn,MotionPressable} from './Motion';
import {usePhoneViewport} from './PhoneLayout';
import {overflowCanScroll} from './lib/phoneLayout.mjs';
import {allTools,playbooks,quickTools,searchDocumentTemplates,searchTradeTools,toolById,toolGroups,type Tool,type ToolDestination} from './lib/tradeToolsCatalog';
import {theme} from './theme';

const C=theme.colors;
const icons={
 invoice:ClipboardList,quote:FileText,money:HandCoins,profit:TrendingUp,insights:BarChart3,voice:MessageCircle,
 diary:CalendarDays,radar:Radar,tasks:ClipboardCheck,clock:Clock3,route:Route,compass:Compass,folder:FolderLock,
 messages:MessageCircle,search:Search,box:Package,assistant:Bot,spark:Sparkles,people:Users,repeat:Repeat,
 bell:Bell,profile:Globe,crew:BriefcaseBusiness,
};
const accents:Record<string,{fill:string;ink:string}>={
 finance:{fill:'#E3F0EA',ink:'#245A4E'},jobs:{fill:'#E8EFF8',ink:'#345578'},
 paperwork:{fill:'#FAECE1',ink:'#8A4B28'},materials:{fill:'#EEF0DF',ink:'#53632F'},
 people:{fill:'#EEE9F4',ink:'#624C78'},
};
export type HubView={section:'overview'|'category'|'search'|'playbooks';group?:string;page?:number;query?:string;playbook?:string};
export const overviewHub:HubView={section:'overview'};

export default function TradeToolsHub({view,onChange,onOpen}:{
 view:HubView;onChange:(next:HubView)=>void;onOpen:(destination:ToolDestination)=>void;
}){
 const {width,height,fontScale,pixelRatio,short}=usePhoneViewport();
 const [viewport,setViewport]=useState(0),[content,setContent]=useState(0);
 const compact=width<355||fontScale>1.2;
 const stack=width<300||fontScale>1.45;
 const wrapQuick=width<307||fontScale>1.2;
 const dense=height<=700&&fontScale<=1.15;
 const pocket=height<=585&&fontScale<=1.1;
 const group=toolGroups.find(g=>g.id===view.group);
 const playbook=playbooks.find(p=>p.id===view.playbook);
 const query=view.query??'';
 const hits=useMemo(()=>[...searchDocumentTemplates(query),...searchTradeTools(query)],[query]);
 const heightForPage=viewport>0?viewport:Math.max(0,height-78);
 const pageSize=Math.max(2,Math.min(7,Math.floor((heightForPage-206)/(fontScale>1.2?92:72))));
 const pageCount=Math.max(1,Math.ceil((group?.tools.length??0)/pageSize));
 const currentPage=Math.min(Math.max(0,view.page??0),pageCount-1);
 const setPage=(page:number)=>onChange({...view,page});
 const dynamicScroll=overflowCanScroll(viewport,content,pixelRatio,compact||short);
 const searchMode=view.section==='search';
 const returnToOverview=()=>{Keyboard.dismiss();onChange(overviewHub);};
 const open=(destination:ToolDestination)=>{Keyboard.dismiss();onOpen(destination);};
 const sectionTitle=view.section==='category'?group?.title??'Tools':searchMode?'Find a tool':view.section==='playbooks'?'Job playbooks':'Tools';
 const sectionDescription=group&&view.section==='category'?group.detail:view.section==='playbooks'?'Go straight to the tools for the stage you’re working on.':searchMode?'Search by job, document or action.':'The right tool for the job at hand.';
 const row=(item:Tool,index:number,action?:string,sx?:StyleProp<ViewStyle>)=>{
  const Icon=icons[item.icon];
  return <MotionPressable key={item.id} onPress={()=>open(item.destination)} accessibilityLabel={'Open '+(action??item.title)}
   accessibilityHint={action?item.title+'. '+item.detail:item.detail} pressScale={.985}
   style={[s.toolRow,index>0&&s.rowBorder,sx]}>
   <View importantForAccessibility="no-hide-descendants" style={s.glyph}><Icon size={20} color={C.teal} strokeWidth={1.9}/></View>
   <View style={s.rowText}>
    <Text style={s.rowTitle}>{action??item.title}</Text>
    <Text style={s.detail}>{action?item.title:item.detail}</Text>
   </View>
   <ChevronRight size={18} color={C.teal} />
  </MotionPressable>;
 };
 return <ScrollView style={s.base} contentContainerStyle={[s.content,(height<700||compact)&&s.tight,pocket&&{paddingBottom:7}]}
   onLayout={e=>setViewport(e.nativeEvent.layout.height)} onContentSizeChange={(_,h)=>setContent(h)}
   scrollEnabled={searchMode||dynamicScroll} showsVerticalScrollIndicator={searchMode||dynamicScroll}
   bounces={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
  <View style={s.inner}>
   {view.section!=='overview'&&<MotionPressable style={s.back} accessibilityLabel="Back to all tools" onPress={returnToOverview} pressScale={.985}>
    <ArrowLeft size={18} color={C.teal}/><Text style={s.backText}>All tools</Text>
   </MotionPressable>}
   <View style={[s.heading,dense&&{marginBottom:9}]}>
    <View style={s.rowText}>
     {view.section==='overview'&&<Text style={s.eyebrow}>TRADARR WORKSPACE</Text>}
     <Text accessibilityRole="header" style={[s.title,compact&&s.compactTitle]}>{sectionTitle}</Text>
     {!(pocket&&view.section==='overview')&&<Text style={s.subtitle}>{sectionDescription}</Text>}
    </View>
    {!searchMode&&<MotionPressable style={s.searchIcon} accessibilityLabel="Find a tool" onPress={()=>onChange({section:'search',query:''})}>
     <Search size={22} color={C.teal}/>
    </MotionPressable>}
   </View>
   {view.section==='overview'&&<FadeSlideIn>
    <View style={[s.launchDeck,pocket&&{paddingVertical:8}]}>
     <View style={s.deckHeader}><Text style={s.deckTitle}>Quick start</Text><Text style={s.deckHint}>Your everyday actions</Text></View>
     <View style={s.quickGrid}>
      {quickTools.map(({id,label,create})=>{
       const item=toolById[id],Icon=icons[item.icon];
       const destination=create&&'route' in item.destination?{route:item.destination.route,create:true}:item.destination;
       return <MotionPressable key={id} onPress={()=>open(destination)} accessibilityLabel={label} accessibilityHint={id==='vault'?'Opens the private Document Vault':undefined}
        pressScale={.97} style={[s.quickItem,wrapQuick&&s.quickCompact,stack&&s.quickStack]}>
        <View style={s.quickIcon}><Icon size={19} color="#BBE3DA" strokeWidth={2}/></View>
        <Text style={s.quickText}>{label}</Text>
       </MotionPressable>;
      })}
     </View>
    </View>
    <MotionPressable style={s.playbookTeaser} onPress={()=>onChange({section:'playbooks'})} accessibilityLabel="Open job playbooks" pressScale={.985}>
     <View style={[s.glyph,{backgroundColor:C.coralTint}]}><Compass size={20} color={C.coralText}/></View>
     <View style={s.rowText}><Text style={s.rowTitle}>Job playbooks</Text><Text style={s.detail}>Price, prepare and close out jobs.</Text></View>
     <ArrowRight size={19} color={C.teal}/>
    </MotionPressable>
    <View style={s.sectionHead}><Text accessibilityRole="header" style={s.sectionHeading}>Browse tools</Text><Text style={s.meta}>{allTools.length} tools</Text></View>
    <View style={s.tileGrid}>
     {toolGroups.map((g,i)=>{
      const Icon=icons[g.icon],accent=accents[g.id];
      const wide=stack||fontScale>1.2||i===toolGroups.length-1;
      return <MotionPressable key={g.id} onPress={()=>onChange({section:'category',group:g.id,page:0})}
       accessibilityLabel={'Open '+g.title+', '+g.tools.length+' tools'} accessibilityHint={g.detail} pressScale={.98}
       style={[s.tile,wide&&s.tileWide,wide&&s.tileHorizontal,dense&&s.tileDense]}>
       <View style={[s.glyph,dense&&s.glyphDense,{backgroundColor:accent.fill}]}><Icon size={20} color={accent.ink} strokeWidth={2}/></View>
       <View style={s.rowText}><Text style={s.rowTitle}>{g.title}</Text><Text style={s.detail}>{dense?g.tools.length+' tools':g.detail}</Text></View>
       <View style={s.tileEnd}><ChevronRight size={17} color={accent.ink}/></View>
      </MotionPressable>;
     })}
    </View>
   </FadeSlideIn>}
   {view.section==='category'&&group&&<FadeSlideIn key={group.id}>
    <View style={s.sectionHead}><Text accessibilityRole="header" style={s.sectionHeading}>Tools in this category</Text><Text style={s.meta}>{group.tools.length} tools</Text></View>
    <View style={s.list}>{group.tools.slice(currentPage*pageSize,(currentPage+1)*pageSize).map((item,i)=>row(item,i))}</View>
    {pageCount>1&&<View style={s.pager}>
     <MotionPressable style={[s.pageButton,currentPage===0&&s.disabled]} disabled={currentPage===0} accessibilityState={{disabled:currentPage===0}} accessibilityLabel="Previous tools page" onPress={()=>setPage(currentPage-1)}><ArrowLeft size={19} color={C.teal}/></MotionPressable>
     <Text style={s.meta} accessibilityLiveRegion="polite">Page {currentPage+1} of {pageCount}</Text>
     <MotionPressable style={[s.pageButton,currentPage===pageCount-1&&s.disabled]} disabled={currentPage===pageCount-1} accessibilityState={{disabled:currentPage===pageCount-1}} accessibilityLabel="Next tools page" onPress={()=>setPage(currentPage+1)}><ArrowRight size={19} color={C.teal}/></MotionPressable>
    </View>}
   </FadeSlideIn>}
   {searchMode&&<>
    <View style={s.searchField}>
     <Search size={20} color={C.teal}/>
     <TextInput autoFocus placeholder="e.g. risk assessment" placeholderTextColor={C.muted} style={s.input}
      accessibilityLabel="Search tools" autoCapitalize="none" autoCorrect={false} returnKeyType="search"
      value={query} onChangeText={value=>onChange({section:'search',query:value})}
      onSubmitEditing={()=>{if(hits.length===1)open(hits[0].destination);else Keyboard.dismiss();}}/>
     {!!query&&<MotionPressable style={s.clear} accessibilityLabel="Clear tool search" onPress={()=>onChange({section:'search',query:''})}><X size={17} color={C.teal}/></MotionPressable>}
    </View>
    {query.trim()?<>
     <View style={s.sectionHead}><Text accessibilityRole="header" style={s.sectionHeading}>Results</Text><Text style={s.meta} accessibilityLiveRegion="polite">{hits.length} found</Text></View>
     {hits.length?<View style={s.list}>{hits.map((item,i)=>row(item,i))}</View>:<View style={s.empty}><Text style={s.rowTitle}>No matching tools</Text><Text style={s.detail}>Try a shorter phrase, such as “quote”, “expenses” or “crew”. This searches tool names, not your records.</Text></View>}
    </>:<View style={s.empty}>
     <Text accessibilityRole="header" style={s.sectionHeading}>Try a common task</Text>
     <View style={s.chips}>{['Risk assessment','Overdue invoices','Timesheets','Supplier prices','Appointment'].map(term=><MotionPressable key={term}
      onPress={()=>onChange({section:'search',query:term})} accessibilityLabel={'Find '+term} style={s.chip}><Text style={s.backText}>{term}</Text></MotionPressable>)}</View>
    </View>}
   </>}
   {view.section==='playbooks'&&<FadeSlideIn>
    <View style={s.list}>{playbooks.map((p,i)=><MotionPressable key={p.id} onPress={()=>onChange({section:'playbooks',playbook:p.id})}
     accessibilityLabel={p.title} accessibilityState={{selected:playbook?.id===p.id}}
     style={[s.toolRow,i>0&&s.rowBorder,playbook?.id===p.id&&s.playbookSelected]}>
     <View style={s.glyph}>{playbook?.id===p.id?<Check size={19} color={C.teal}/>:<Compass size={19} color={C.teal}/>}</View>
     <View style={s.rowText}><Text style={s.rowTitle}>{p.title}</Text><Text style={s.detail}>{p.detail}</Text></View>
     <ChevronRight size={18} color={C.teal}/>
    </MotionPressable>)}</View>
    {playbook&&<View style={s.stage}>
     <View style={s.sectionHead}><Text accessibilityRole="header" style={s.sectionHeading}>{playbook.title}</Text><Text style={s.meta}>{playbook.steps.length} steps</Text></View>
     <View style={s.list}>{playbook.steps.map((step,i)=>row(toolById[step.id],i,(i+1)+'. '+step.action))}</View>
     <Text style={s.playNote}>Each step opens the real tool. Nothing is created or sent until you choose to save or share it.</Text>
    </View>}
   </FadeSlideIn>}
  </View>
 </ScrollView>;
}

const s=StyleSheet.create({
 base:{flex:1,minHeight:0,backgroundColor:C.proBackground},
 content:{flexGrow:1,paddingHorizontal:18,paddingTop:18,paddingBottom:16},
 tight:{paddingHorizontal:14,paddingTop:10},
 inner:{width:'100%',maxWidth:740,alignSelf:'center'},
 heading:{flexDirection:'row',alignItems:'center',gap:12,marginBottom:13},
 eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.5,color:C.teal,marginBottom:3},
 title:{fontSize:34,fontWeight:'800',letterSpacing:-.7,color:C.ink},
 compactTitle:{fontSize:29},
 subtitle:{color:C.muted,fontSize:13,marginTop:3,flexShrink:1},
 back:{minHeight:44,alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:7,paddingRight:10},
 backText:{fontSize:13,fontWeight:'700',color:C.teal,flexShrink:1},
 searchIcon:{height:46,width:46,borderRadius:17,borderWidth:1,borderColor:C.line,backgroundColor:C.white,alignItems:'center',justifyContent:'center'},
 launchDeck:{backgroundColor:C.darkTeal,borderRadius:20,paddingVertical:11,paddingHorizontal:11},
 deckHeader:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',gap:6,paddingHorizontal:2,marginBottom:7},
 deckTitle:{fontSize:15,fontWeight:'800',color:C.white},
 deckHint:{fontSize:11,color:'#C4D8D6',alignSelf:'center'},
 quickGrid:{flexDirection:'row',flexWrap:'wrap',gap:5},
 quickItem:{flex:1,alignItems:'center',justifyContent:'center',paddingHorizontal:4,paddingVertical:4,minHeight:56,borderRadius:12,backgroundColor:'#234249',gap:2},
 quickCompact:{flexBasis:'47%',flexDirection:'row',minHeight:44,gap:7,paddingHorizontal:7},
 quickStack:{flexBasis:'100%',justifyContent:'flex-start'},
 quickIcon:{width:23,height:22,alignItems:'center',justifyContent:'center'},
 quickText:{fontSize:11,fontWeight:'800',color:C.white,flexShrink:1,textAlign:'center'},
 playbookTeaser:{minHeight:57,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:12,paddingVertical:7,marginTop:10,borderRadius:17,backgroundColor:'#FDF7F1',borderColor:'#EEDDD0',borderWidth:1},
 sectionHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,marginTop:13,marginBottom:7},
 sectionHeading:{fontSize:14,fontWeight:'800',color:C.ink,flexShrink:1},
 meta:{fontSize:12,color:C.muted,flexShrink:1},
 tileGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},
 tile:{flexBasis:'48%',flexGrow:1,minHeight:108,position:'relative',borderRadius:16,borderWidth:1,borderColor:C.line,backgroundColor:C.white,padding:9,paddingRight:25,gap:6},
 tileDense:{minHeight:63,gap:5,padding:7,paddingRight:23,flexDirection:'row',alignItems:'center'},
 tileWide:{flexBasis:'100%',minHeight:59},
 tileHorizontal:{flexDirection:'row',alignItems:'center',gap:10,paddingRight:28},
 tileEnd:{position:'absolute',right:7,top:12},
 glyph:{width:34,height:34,borderRadius:11,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 glyphDense:{width:28,height:28,borderRadius:9},
 rowText:{flex:1,minWidth:0},
 rowTitle:{fontSize:14,fontWeight:'800',color:C.ink,flexShrink:1},
 detail:{fontSize:12,color:C.muted,marginTop:3,flexShrink:1},
 list:{borderColor:C.line,borderWidth:1,backgroundColor:C.white,borderRadius:17,overflow:'hidden'},
 toolRow:{minHeight:62,flexDirection:'row',alignItems:'center',gap:11,paddingHorizontal:12,paddingVertical:9},
 rowBorder:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:C.line},
 pager:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:12,marginTop:8},
 pageButton:{width:46,height:46,borderWidth:1,borderColor:C.line,borderRadius:15,alignItems:'center',justifyContent:'center',backgroundColor:C.white},
 disabled:{opacity:.4},
 searchField:{minHeight:48,borderRadius:15,borderWidth:1,borderColor:C.line,backgroundColor:C.white,paddingLeft:12,flexDirection:'row',alignItems:'center',gap:8},
 input:{flex:1,minWidth:0,minHeight:46,fontSize:15,color:C.ink,paddingVertical:8,paddingRight:6},
 clear:{width:44,minHeight:44,alignItems:'center',justifyContent:'center'},
 empty:{padding:14,marginTop:9,borderRadius:15,backgroundColor:C.white,borderColor:C.line,borderWidth:1},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:8},
 chip:{maxWidth:'100%',minHeight:44,justifyContent:'center',paddingHorizontal:11,paddingVertical:7,borderRadius:12,backgroundColor:C.tealTint},
 stage:{marginTop:5},
 playbookSelected:{backgroundColor:C.tealTint},
 playNote:{fontSize:12,color:C.muted,marginTop:9},
});
