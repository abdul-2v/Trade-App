import GuideButton from './TradarGuide';
import {ToolMotionArt,ToolMotionProvider} from './ToolMotionArt';
import React,{useMemo,useRef,useState} from 'react';
import {Keyboard,ScrollView,StyleSheet,Text,TextInput,View,type StyleProp,type ViewStyle} from 'react-native';
import {
 ArrowLeft,ArrowRight,ArrowUpRight,BarChart3,Bell,Bot,BriefcaseBusiness,CalendarClock,CalendarDays,Check,ChevronRight,
 ClipboardCheck,ClipboardList,Clock3,Compass,FileText,FolderLock,Globe,HandCoins,MessageCircle,Package,
 Radar,Receipt,Repeat,Route,Ruler,Search,Sparkles,TrendingUp,Users,X,
} from 'lucide-react-native';
import {FadeSlideIn,MotionPressable} from './Motion';
import {usePhoneViewport} from './PhoneLayout';
import {overflowCanScroll} from './lib/phoneLayout.mjs';
import {allTools,playbooks,quickTools,searchDocumentTemplates,searchTradeTools,toolById,toolGroups,type Tool,type ToolDestination} from './lib/tradeToolsCatalog';
import {theme} from './theme';
import SpecialistToolsScreen,{type SpecialistView} from './SpecialistToolsScreen';
import {rankToolCatalog} from './lib/toolCatalogSearch.mjs';
import {specialistCount,searchSpecialistTools} from './lib/specialistTools.mjs';
import {mechanicTools} from './lib/automotive.mjs';

const C=theme.colors;
const groupPalettes=[{bg:'#FBE7DF',ink:'#AC4E32'},{bg:'#DCEEE6',ink:'#176B56'},{bg:'#F5E6D4',ink:'#AE5E26'},{bg:'#E2E8ED',ink:'#31545F'},{bg:'#FBF0DC',ink:'#926314'}];
const categorySections:Record<string,[string,string]>={
 finance:['Create & get paid','Manage your money'],
 jobs:['Plan & find work','Manage your jobs'],
 paperwork:['Create & store documents','Manage your records'],
 materials:['Measure & plan materials','Suppliers & business tools'],
 people:['Crew & opportunities','Manage customers'],
};
const categoryDetails:Record<string,string>={
 invoices:'Create invoices & record payments',quotes:'Price and share quotes',money:'Review balances and money due',
 profit:'Track costs and job earnings','receipt-scanner':'Scan and record expenses',insights:'Review your trading figures',
 voice:'Dictate work into an invoice',accounting:'Export records for your accountant',
 bookings:'Plan and review appointments',radar:'Find and review nearby work',command:'Run your job checklist',diary:'Find gaps in your diary',
 hours:'Set your bookable hours',routes:'Plan visits and work along a route',grid:'Publish your available slots',smartday:'Plan today’s visits and materials',
 documents:'Create job sheets and handovers',vault:'Store private business files',studio:'Reuse scopes for quote drafts',
 templates:'Reuse customer message drafts','record-search':'Find saved business records',
 'camera-measure':'Measure using your camera',materials:'Build shopping lists and kits',assistant:'Find follow-up priorities',
 merchant:'Compare confirmed supplier prices',memory:'Review past prices and durations',
 customers:'Manage contacts and job history',repeat:'Plan repeat work and follow-ups',followups:'Review invoices and reminders',
 profile:'Share your business details',collective:'Review group work nearby',crew:'Find local extra hands',
 crewops:'Record helper hours and rates',pro:'Explore your membership options',
};
const icons={
 invoice:ClipboardList,quote:FileText,money:HandCoins,profit:TrendingUp,insights:BarChart3,voice:MessageCircle,
 diary:CalendarDays,radar:Radar,tasks:ClipboardCheck,clock:Clock3,route:Route,compass:Compass,folder:FolderLock,
 messages:MessageCircle,search:Search,box:Package,assistant:Bot,spark:Sparkles,people:Users,repeat:Repeat,
 bell:Bell,profile:Globe,crew:BriefcaseBusiness,ruler:Ruler,receipt:Receipt,
};
export type HubView={section:'overview'|'category'|'search'|'playbooks'|'specialist';group?:string;page?:number;query?:string;playbook?:string;specialist?:SpecialistView};
export const overviewHub:HubView={section:'overview'};

export default function TradeToolsHub({view,onChange,onOpen,onAutomotiveAction,ownerId}:{
 view:HubView;onChange:(next:HubView)=>void;onOpen:(destination:ToolDestination)=>void;headerArt?:React.ReactNode;ownerId?:string;onAutomotiveAction?:(action:string)=>void;
}){
 const {width,height,fontScale,pixelRatio,short}=usePhoneViewport();
 const [viewport,setViewport]=useState(0),[content,setContent]=useState(0);
 const scrollRef=useRef<React.ComponentRef<typeof ScrollView>>(null);
 const wideCategory=width>=660&&fontScale<=1.15;
 const compact=width<355||fontScale>1.2;
 const stack=width<300||fontScale>1.45;
 const wrapQuick=width<307||fontScale>1.2;
 const dense=height<=700&&fontScale<=1.15;
 const overview=view.section==='overview';
 const oldCompact=width<315||fontScale>1.2;
 const showOrbit=width>=320&&fontScale<=1.2;
 const heightForPage=viewport>0?viewport:Math.max(0,height-78);
 const shortLayout=heightForPage<650;
 const heroHeight=showOrbit?(shortLayout?94:112):66;
 // Minimum row size uses the measured viewport; the white sheet and grid grow to absorb any spare space.
 // Allow natural overflow for accessibility text and very small devices instead of clipping controls.
 const tileHeight=Math.max(112,Math.floor((heightForPage-heroHeight-184)/3));
 const artHeight=tileHeight<124?36:42;
 const pocket=height<=585&&fontScale<=1.1;
 const overviewCopy:Record<string,string>={finance:'Price jobs and get paid',jobs:'Plan visits and manage work',paperwork:'Create and find paperwork',materials:'Build lists and compare prices',people:'Manage contacts and helpers',specialist:'Tools for your trade'};
 const group=toolGroups.find(g=>g.id===view.group);
 const playbook=playbooks.find(p=>p.id===view.playbook);
 const query=view.query??'';
 const hits=useMemo(()=>{const docs=searchDocumentTemplates(query),direct=searchTradeTools(query);return [...docs,...(direct.length?direct:rankToolCatalog(allTools,query,t=>[t.title,t.keywords,t.detail,'']))];},[query]);
 const specialistHits=useMemo(()=>searchSpecialistTools(query),[query]);
 const automotiveHits=useMemo(()=>rankToolCatalog(mechanicTools,query,t=>[t.title,t.fields.map(f=>f.label).join(' '),t.description,'mechanic automotive vehicle']),[query]);
 const categoryMode=view.section==='category'&&!!group;
 const categoryQuery=categoryMode?query.trim().toLowerCase():'';
 const categoryTools=group?(categoryQuery?rankToolCatalog(group.tools,categoryQuery,item=>[item.title,item.keywords,item.detail,group.title]):group.tools):[];
 // Keep category entries readable rather than shrinking them to fit a page.
 // Short screens and larger text use fewer entries; overflow stays scrollable.
 const pageSize=group?.id==='people'&&!categoryQuery?4:stack||heightForPage<430?2:heightForPage<720||fontScale>1.2?4:6;
 const pageCount=Math.max(1,Math.ceil(categoryTools.length/pageSize));
 const currentPage=Math.min(Math.max(0,view.page??0),pageCount-1);
 const setPage=(page:number)=>{Keyboard.dismiss();onChange({...view,page});scrollRef.current?.scrollTo({y:0,animated:false});};
 const shown=categoryTools.slice(currentPage*pageSize,(currentPage+1)*pageSize);
 const featured=currentPage===0&&!categoryQuery?shown.slice(0,2):[];
 const remaining=shown.slice(featured.length);
 const groupPalette=groupPalettes[Math.max(0,toolGroups.findIndex(g=>g.id===group?.id))%groupPalettes.length];
 const GroupIcon=group?icons[group.icon]:HandCoins;
 const headings=categorySections[group?.id??'']??['Get started','More tools'];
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
 const categoryCard=(item:Tool,index:number,highlight:boolean)=>{
  const Icon=icons[item.icon];
  return <MotionPressable key={item.id} onPress={()=>open(item.destination)} accessibilityRole="button" accessibilityLabel={'Open '+item.title}
   accessibilityHint={item.detail} pressScale={.985} style={highlight?[s.featureCard,!wideCategory&&s.featureStack]:[s.catalogRow,index>featured.length&&s.rowBorder]}>
   <View importantForAccessibility="no-hide-descendants" style={[s.catalogGlyph,highlight&&s.featureGlyph,{backgroundColor:groupPalette.bg}]}><Icon size={highlight?24:22} color={groupPalette.ink} strokeWidth={1.9}/></View>
   <View style={s.featureCopy}><Text style={highlight?s.featureTitle:s.catalogTitle}>{item.title}</Text><Text style={s.catalogDetail}>{categoryDetails[item.id]??item.detail}</Text></View>
   <View style={s.catalogArrow}>{highlight?<ArrowUpRight size={19} color={groupPalette.ink}/>:<ChevronRight size={19} color={C.teal}/>}</View>
  </MotionPressable>;
 };
 if(view.section==='specialist')return <SpecialistToolsScreen ownerId={ownerId} view={view.specialist??{}} onChange={specialist=>onChange({section:'specialist',specialist})} onBack={returnToOverview} onAutomotiveAction={onAutomotiveAction}/>;
 return <ScrollView ref={scrollRef} key={categoryMode?'category-'+group?.id:view.section} style={s.base} contentContainerStyle={[s.content,(height<700||compact)&&s.tight,pocket&&{paddingBottom:7},overview&&s.restoredPage,categoryMode&&s.categoryPage]}
   onLayout={e=>setViewport(e.nativeEvent.layout.height)} onContentSizeChange={(_,h)=>setContent(h)}
   scrollEnabled={searchMode||dynamicScroll||categoryMode} showsVerticalScrollIndicator={searchMode||dynamicScroll||categoryMode}
   bounces={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
  <ToolMotionProvider enabled={overview}><View style={[s.inner,overview&&s.overviewFill,overview&&viewport>0&&{minHeight:Math.max(0,viewport-7)}]}>
   {categoryMode?<View style={s.categoryHeader}>
    <View style={s.categoryNav}><MotionPressable style={s.back} accessibilityLabel="Back to all tools" onPress={returnToOverview} pressScale={.985}><ArrowLeft size={19} color={C.teal}/><Text style={s.categoryBackText}>All tools</Text></MotionPressable><GuideButton role="tradesperson" topic="tools"/></View>
    <View style={s.categoryHero}><View style={[s.categoryGlyph,{backgroundColor:groupPalette.bg}]}><GroupIcon size={27} color={groupPalette.ink} strokeWidth={1.9}/></View><View style={s.rowText}><Text accessibilityRole="header" style={s.categoryTitle}>{sectionTitle}</Text><Text style={s.categorySubtitle}>{sectionDescription}</Text><Text style={[s.categoryCount,{color:groupPalette.ink}]}>{group?.tools.length} tools</Text></View></View>
    <View style={[s.searchField,s.categorySearch]}><Search size={21} color={C.teal}/><TextInput accessibilityLabel="Search tools in this category" value={query} onChangeText={value=>onChange({...view,query:value,page:0})} placeholder="Search tools" placeholderTextColor={C.muted} style={[s.input,s.categoryInput]} autoCapitalize="none" autoCorrect={false} returnKeyType="search" onSubmitEditing={()=>Keyboard.dismiss()}/>{!!query&&<MotionPressable accessibilityLabel="Clear category search" style={s.clear} onPress={()=>onChange({...view,query:'',page:0})}><X size={18} color={C.teal}/></MotionPressable>}</View>
    {group?.id==='people'&&currentPage===0&&!categoryQuery&&<View style={{backgroundColor:'#103B3D',borderRadius:14,padding:12,gap:8,marginTop:12}}>
     <Text style={{color:'#fff',fontWeight:'700',fontSize:16}}>Post & manage work</Text>
     <View style={{flexDirection:'row',flexWrap:'wrap',gap:7}}>{([
       ['Hire help',{route:'tradeCrew',create:true}],["I'm available",{route:'tradeCrew',crewEntry:'available'}],['Post group offer',{route:'tradeCollective',create:true}],['Assign crew work',{route:'tradeCrewManager',create:true}]
     ] as [string,ToolDestination][]).map(([label,destination],i)=><MotionPressable key={label} accessibilityRole="button" onPress={()=>open(destination)} style={{backgroundColor:i===0?'#FFFFFF':'#285456',paddingHorizontal:11,paddingVertical:10,borderRadius:9,flexGrow:1,minHeight:48,justifyContent:'center'}}><Text style={{color:i===0?'#10383C':'#FFFFFF',fontSize:13,fontWeight:'600',textAlign:'center'}}>{label}</Text></MotionPressable>)}</View>
    </View>}
   </View>:<>
   {view.section!=='overview'&&<MotionPressable style={s.back} accessibilityLabel="Back to all tools" onPress={returnToOverview} pressScale={.985}>
    <ArrowLeft size={18} color={C.teal}/><Text style={s.backText}>All tools</Text>
   </MotionPressable>}
   <View style={[s.heading,dense&&{marginBottom:9},overview&&s.restoredHeading,overview&&{minHeight:heroHeight}]}>
    <View style={s.rowText}>
     <Text accessibilityRole="header" style={[s.title,compact&&s.compactTitle,overview&&s.restoredTitle]}>{sectionTitle}</Text>
     {!(pocket&&overview)&&<Text style={[s.subtitle,overview&&s.restoredSubtitle]}>{overview?'Your business, all in one place.':sectionDescription}</Text>}
    </View>
    {overview&&showOrbit?<View style={[s.orbitFrame,{width:width<355?136:178,height:heroHeight}]}><ToolMotionArt kind="hero" height={heroHeight}/></View>:null}
    {overview&&showOrbit?<View style={s.overviewHelp}><GuideButton role="tradesperson" topic="tools"/></View>:<GuideButton role="tradesperson" topic="tools"/>}
    {!searchMode&&!overview&&<MotionPressable style={s.searchIcon} accessibilityLabel="Find a tool" onPress={()=>onChange({section:'search',query:''})}>
     <Search size={22} color={C.teal}/>
    </MotionPressable>}
   </View></>}
   {view.section==='overview'&&<View style={s.overviewFill}>
    <Text accessibilityRole="header" style={s.deckTitle}>Quick start</Text>
    <View style={[s.launchDeck,pocket&&{paddingVertical:6}]}>
     <View style={s.quickGrid}>
      {quickTools.map(({id,label,create},i)=>{
       const item=toolById[id],Icon=icons[item.icon];
       const destination=create&&'route' in item.destination?{route:item.destination.route,create:true}:item.destination;
       return <MotionPressable key={id} onPress={()=>open(destination)} accessibilityLabel={label} accessibilityHint={id==='vault'?'Opens the private Document Vault':undefined}
        pressScale={.97} style={[s.quickItem,!wrapQuick&&i>0&&s.quickDivider,wrapQuick&&s.quickCompact,stack&&s.quickStack]}>
        <View style={s.quickIcon}><Icon size={22} color={i===0?"#F49A7B":"#BBE3DA"} strokeWidth={1.9}/></View>
        <Text style={s.quickText}>{label}</Text>
       </MotionPressable>;
      })}
     </View>
    </View>
    <View style={s.restoredSheet}>
     <View style={s.restoredIndex}>
      <Text accessibilityRole="header" style={s.restoredIndexTitle}>All tools</Text>
      <View style={s.indexActions}>
       <Text style={s.restoredIndexMeta}>{allTools.length+specialistCount+15} tools</Text>
       <MotionPressable style={s.indexSearch} accessibilityLabel="Find a tool" onPress={()=>onChange({section:'search',query:''})}><Search size={20} color={C.teal}/>{width>=350&&fontScale<=1.2&&<Text style={s.indexSearchLabel}>Find</Text>}</MotionPressable>
      </View>
     </View>
     <View style={s.restoredGrid}>
      {[...toolGroups.map((g,i)=>({id:g.id,title:g.title,detail:g.detail,count:g.tools.length,ink:groupPalettes[i%groupPalettes.length].ink,onPress:()=>onChange({section:'category',group:g.id,page:0})})),
        {id:'specialist',title:'Specialist tools',detail:'Tools for your trade',count:specialistCount+15,ink:'#176B56',onPress:()=>onChange({section:'specialist'})}].map((g,i)=>
       <MotionPressable key={g.id} onPress={g.onPress} accessibilityRole="button" accessibilityLabel={'Open '+g.title+', '+g.count+' tools'} accessibilityHint={g.detail} pressScale={.985}
        style={[s.restoredTile,{minHeight:oldCompact?120:tileHeight},oldCompact&&s.restoredTileWide,!oldCompact&&i%2===1&&s.restoredColumnRule,(oldCompact?i<toolGroups.length:i<4)&&s.restoredRowRule]}>
        <ToolMotionArt kind={g.id} height={oldCompact?48:artHeight}/>
        <View style={s.restoredBody}>
         <Text style={s.restoredTileTitle}>{g.title}</Text>
         <Text style={s.restoredDetail}>{overviewCopy[g.id]??g.detail}</Text>
        </View>
        <View style={s.restoredCount}><Text style={[s.restoredCountText,{color:g.ink}]}>{g.count} tools</Text><ChevronRight size={18} color={C.ink}/></View>
       </MotionPressable>)}
     </View>
    </View>
   </View>}
   {view.section==='category'&&group&&<FadeSlideIn quick key={group.id}>
    {!!featured.length&&<><Text accessibilityRole="header" style={s.categorySectionTitle}>{headings[0]}</Text><View style={[s.featureGrid,!wideCategory&&s.featureGridStack]}>{featured.map((item,i)=>categoryCard(item,i,true))}</View></>}
    {(remaining.length>0||!!categoryQuery||!categoryTools.length)&&<View style={s.catalogHeading}><Text accessibilityRole="header" style={s.categorySectionTitle}>{categoryQuery?'Search results':currentPage===0?headings[1]:'More tools'}</Text>{!!categoryQuery&&<Text style={s.categoryMeta} accessibilityLiveRegion="polite">{categoryTools.length} found</Text>}</View>}
    {!!remaining.length?<View style={s.catalogList}>{remaining.map((item,i)=>categoryCard(item,i+featured.length,false))}</View>:!categoryTools.length?<View style={s.empty}><Text style={s.catalogTitle}>No matching tools</Text><Text style={s.catalogDetail}>Try a different name or task.</Text></View>:null}
    {pageCount>1&&<View style={s.pager}>
     <MotionPressable style={[s.pageButton,currentPage===0&&s.disabled]} disabled={currentPage===0} accessibilityState={{disabled:currentPage===0}} accessibilityLabel="Previous tools page" onPress={()=>setPage(currentPage-1)}><ArrowLeft size={19} color={C.teal}/></MotionPressable>
     <Text style={s.categoryMeta} accessibilityLiveRegion="polite">Page {currentPage+1} of {pageCount}</Text>
     <MotionPressable style={[s.pageButton,currentPage===pageCount-1&&s.disabled]} disabled={currentPage===pageCount-1} accessibilityState={{disabled:currentPage===pageCount-1}} accessibilityLabel="Next tools page" onPress={()=>setPage(currentPage+1)}><ArrowRight size={19} color={C.teal}/></MotionPressable>
    </View>}
   </FadeSlideIn>}
   {searchMode&&<>
    <View style={s.searchField}>
     <Search size={20} color={C.teal}/>
     <TextInput autoFocus placeholder="e.g. risk assessment" placeholderTextColor={C.muted} style={s.input}
      accessibilityLabel="Search tools" autoCapitalize="none" autoCorrect={false} returnKeyType="search"
      value={query} onChangeText={value=>onChange({section:'search',query:value})}
      onSubmitEditing={()=>{if(hits.length===1&&!specialistHits.length&&!automotiveHits.length)open(hits[0].destination);else if(!hits.length&&!automotiveHits.length&&specialistHits.length===1){Keyboard.dismiss();onChange({section:'specialist',specialist:{group:specialistHits[0].categoryId,tool:specialistHits[0].id}});}else if(!hits.length&&!specialistHits.length&&automotiveHits.length===1){Keyboard.dismiss();onChange({section:'specialist',specialist:{group:'mechanic',automotiveTool:automotiveHits[0].id}});}else Keyboard.dismiss();}}/>
     {!!query&&<MotionPressable style={s.clear} accessibilityLabel="Clear tool search" onPress={()=>onChange({section:'search',query:''})}><X size={17} color={C.teal}/></MotionPressable>}
    </View>
    {query.trim()?<>
     <View style={s.sectionHead}><Text accessibilityRole="header" style={s.sectionHeading}>Results</Text><Text style={s.meta} accessibilityLiveRegion="polite">{hits.length+specialistHits.length+automotiveHits.length} found</Text></View>
     {hits.length?<View style={s.list}>{hits.map((item,i)=>row(item,i))}</View>:!specialistHits.length&&!automotiveHits.length?<View style={s.empty}><Text style={s.rowTitle}>No matching tools</Text><Text style={s.detail}>Try a shorter phrase, such as “quote”, “expenses” or “crew”. This searches tool names, not your records.</Text></View>:null}
     {!!specialistHits.length&&<View style={s.list}>{specialistHits.map((t,i)=><MotionPressable key={t.id} onPress={()=>{Keyboard.dismiss();onChange({section:'specialist',specialist:{group:t.categoryId,tool:t.id}});}} accessibilityLabel={'Open '+t.name} style={[s.toolRow,i>0&&s.rowBorder]}><View style={s.glyph}><BriefcaseBusiness color={C.teal} size={20}/></View><View style={s.rowText}><Text style={s.rowTitle}>{t.name}</Text><Text style={s.detail}>{t.categoryName} · Specialist tools</Text></View><ChevronRight size={18} color={C.teal}/></MotionPressable>)}</View>}
     {!!automotiveHits.length&&<View style={s.list}>{automotiveHits.map((t,i)=><MotionPressable key={'auto-'+t.id} onPress={()=>{Keyboard.dismiss();onChange({section:'specialist',specialist:{group:'mechanic',automotiveTool:t.id}});}} accessibilityLabel={'Open '+t.title} style={[s.toolRow,i>0&&s.rowBorder]}><View style={s.glyph}><BriefcaseBusiness color={C.teal} size={20}/></View><View style={s.rowText}><Text style={s.rowTitle}>{t.title}</Text><Text style={s.detail}>Mechanic Toolkit</Text></View><ChevronRight size={18} color={C.teal}/></MotionPressable>)}</View>}
    </>:<View style={s.empty}>
     <Text accessibilityRole="header" style={s.sectionHeading}>Try a common task</Text>
     <View style={s.chips}>{['Risk assessment','Overdue invoices','Timesheets','Supplier prices','Appointment'].map(term=><MotionPressable key={term}
      onPress={()=>onChange({section:'search',query:term})} accessibilityLabel={'Find '+term} style={s.chip}><Text style={s.backText}>{term}</Text></MotionPressable>)}</View>
    </View>}
    {!query.trim()&&<MotionPressable style={s.playbookTeaser} onPress={()=>{Keyboard.dismiss();onChange({section:'playbooks'});}} accessibilityLabel="Open job playbooks" pressScale={.985}>
     <View style={[s.glyph,{backgroundColor:C.tealTint}]}><Compass size={20} color={C.teal}/></View>
     <View style={s.rowText}><Text style={s.rowTitle}>Job playbooks</Text><Text style={s.detail}>Price, prepare and close out jobs.</Text></View>
     <ArrowRight size={19} color={C.teal}/>
    </MotionPressable>}
   </>}
   {view.section==='playbooks'&&<FadeSlideIn quick>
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
 </ToolMotionProvider></ScrollView>;
}

const s=StyleSheet.create({
 base:{flex:1,minHeight:0,backgroundColor:C.proBackground},
 categoryPage:{paddingTop:12,paddingBottom:20},
 categoryHeader:{gap:14,marginBottom:20},
 categoryNav:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 categoryBackText:{fontSize:15,fontWeight:'600',color:C.teal,flexShrink:1},
 categoryHero:{flexDirection:'row',alignItems:'center',gap:14},
 categoryGlyph:{width:52,height:52,borderRadius:16,alignItems:'center',justifyContent:'center',flexShrink:0},
 categoryTitle:{fontFamily:theme.font.heading,fontSize:29,fontWeight:'700',letterSpacing:-.6,color:C.ink},
 categorySubtitle:{fontFamily:theme.font.body,fontSize:15,color:C.muted,marginTop:4},
 categoryCount:{fontSize:13,fontWeight:'600',marginTop:5},
 categorySearch:{minHeight:50,borderRadius:16},
 categoryInput:{fontSize:16},
 categorySectionTitle:{fontFamily:theme.font.heading,fontSize:18,fontWeight:'700',color:C.ink,flexShrink:1},
 featureGrid:{flexDirection:'row',gap:10,alignItems:'stretch',marginTop:10,marginBottom:22},
 featureGridStack:{flexDirection:'column'},
 featureCard:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',backgroundColor:C.white,borderWidth:1,borderColor:C.line,borderRadius:18,paddingHorizontal:13,paddingVertical:13,gap:12,minHeight:78},
 featureStack:{flex:0},
 catalogGlyph:{width:42,height:42,borderRadius:12,alignItems:'center',justifyContent:'center',flexShrink:0},
 featureGlyph:{width:46,height:46,borderRadius:14},
 featureCopy:{flex:1,minWidth:0,gap:4},
 featureTitle:{fontFamily:theme.font.heading,fontSize:17,fontWeight:'700',color:C.ink},
 catalogTitle:{fontFamily:theme.font.heading,fontSize:16,fontWeight:'600',color:C.ink},
 catalogDetail:{fontFamily:theme.font.body,fontSize:14,color:C.muted,flexShrink:1},
 catalogArrow:{width:24,alignItems:'center',justifyContent:'center',flexShrink:0},
 catalogHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,marginBottom:10},
 categoryMeta:{fontSize:14,color:C.muted,flexShrink:1},
 catalogList:{backgroundColor:C.white,borderColor:C.line,borderWidth:1,borderRadius:18,paddingHorizontal:13},
 catalogRow:{minHeight:76,paddingVertical:13,flexDirection:'row',alignItems:'center',gap:12},
 content:{flexGrow:1,paddingHorizontal:18,paddingTop:18,paddingBottom:16},
 tight:{paddingHorizontal:14,paddingTop:10},
 inner:{width:'100%',maxWidth:740,alignSelf:'center'},
 restoredPage:{paddingHorizontal:17,paddingTop:7,paddingBottom:0},
 overviewFill:{flexGrow:1},
 restoredHeading:{marginBottom:10,gap:4},
 restoredTitle:{fontFamily:theme.font.heading,fontSize:32,lineHeight:38,letterSpacing:-1,fontWeight:'700'},
 restoredSubtitle:{fontSize:14,lineHeight:19,marginTop:4},
 orbitFrame:{position:'relative',flexShrink:0,marginRight:19},
 overviewHelp:{position:'absolute',right:-7,top:0,zIndex:2},
 restoredSheet:{flexGrow:1,backgroundColor:C.white,borderTopLeftRadius:22,borderTopRightRadius:22,marginHorizontal:-17,marginTop:10,paddingHorizontal:17,paddingTop:6,paddingBottom:6},
 restoredIndex:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:4,marginBottom:3},
 restoredIndexTitle:{fontFamily:theme.font.heading,fontSize:22,fontWeight:'700',letterSpacing:-.6,color:C.ink},
 indexActions:{flexDirection:'row',alignItems:'center',gap:9,flexShrink:1},
 restoredIndexMeta:{fontSize:12,color:C.muted,fontWeight:'400',flexShrink:1},
 indexSearchLabel:{fontSize:12,fontWeight:'600',color:C.teal},
 indexSearch:{minWidth:44,minHeight:44,paddingHorizontal:8,flexDirection:'row',gap:5,alignItems:'center',justifyContent:'center',borderLeftWidth:StyleSheet.hairlineWidth,borderLeftColor:C.line},
 restoredGrid:{flexGrow:1,flexDirection:'row',flexWrap:'wrap',alignContent:'stretch',alignItems:'stretch'},
 restoredTile:{width:'50%',backgroundColor:C.white,paddingHorizontal:10,paddingTop:5,paddingBottom:5,position:'relative',gap:2},
 restoredTileWide:{width:'100%'},
 restoredColumnRule:{borderLeftWidth:StyleSheet.hairlineWidth,borderLeftColor:C.line},
 restoredRowRule:{borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:C.line},
 restoredBody:{flex:1,minWidth:0},
 restoredTileTitle:{fontFamily:theme.font.heading,fontSize:15,lineHeight:18,fontWeight:'700',color:C.ink,letterSpacing:-.3},
 restoredDetail:{fontSize:12.5,lineHeight:16,color:C.muted,marginTop:2},
 restoredCount:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:3},
 restoredCountText:{fontSize:12,fontWeight:'600',color:C.teal},
 heading:{flexDirection:'row',alignItems:'center',gap:12,marginBottom:13},
 title:{fontSize:34,fontWeight:'800',letterSpacing:-.7,color:C.ink},
 compactTitle:{fontSize:29},
 subtitle:{color:C.muted,fontSize:13,marginTop:3,flexShrink:1},
 back:{minHeight:44,alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:7,paddingRight:10},
 backText:{fontSize:13,fontWeight:'700',color:C.teal,flexShrink:1},
 searchIcon:{height:46,width:46,borderRadius:17,borderWidth:1,borderColor:C.line,backgroundColor:C.white,alignItems:'center',justifyContent:'center'},
 launchDeck:{backgroundColor:'#103F40',borderRadius:15,paddingVertical:7,paddingHorizontal:3},
 deckTitle:{fontFamily:theme.font.heading,fontSize:17,fontWeight:'700',color:C.ink,marginBottom:6},
 quickGrid:{flexDirection:'row',flexWrap:'wrap'},
 quickItem:{flex:1,alignItems:'center',justifyContent:'center',paddingHorizontal:3,paddingVertical:4,minHeight:46,gap:4},
 quickDivider:{borderLeftWidth:StyleSheet.hairlineWidth,borderLeftColor:'#71938F'},
 quickCompact:{flexBasis:'48%',flexDirection:'row',minHeight:44,gap:7,paddingHorizontal:7},
 quickStack:{flexBasis:'100%',justifyContent:'flex-start'},
 quickIcon:{width:25,height:24,alignItems:'center',justifyContent:'center'},
 quickText:{fontSize:11,fontWeight:'700',color:C.white,flexShrink:1,textAlign:'center'},
 playbookTeaser:{minHeight:57,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:12,paddingVertical:7,marginTop:10,borderRadius:17,backgroundColor:'#FDF7F1',borderColor:'#EEDDD0',borderWidth:1},
 sectionHead:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,marginTop:13,marginBottom:7},
 sectionHeading:{fontSize:14,fontWeight:'800',color:C.ink,flexShrink:1},
 meta:{fontSize:12,color:C.muted,flexShrink:1},
 glyph:{width:34,height:34,borderRadius:11,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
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
