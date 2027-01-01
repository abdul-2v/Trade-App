import {toolInterface} from './ToolInterface';
import React,{useMemo,useState} from 'react';
import {Alert,Share,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,ChevronRight,Search,Wrench,Share2,Calculator,Ruler,BarChart3,LayoutGrid,Scissors} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {theme} from './theme';
import AutomotiveScreen from './AutomotiveScreen';
import ToolCategoryCards from './ToolCategoryCards';
import GuideButton from './TradarGuide';
import {specialistCategories,specialistTools,calculateSpecialist,specialistExamples,specialistReport,searchSpecialistTools,type SpecialistVisual} from './lib/specialistTools.mjs';
const C=theme.colors;
const tone=(key:string)=>key==='warn'?'#BB4D32':key==='alt'?'#E39A70':key==='muted'?'#D5DFDA':'#245758';
const ToolIcon=({type,color=C.teal,size=21}:{type:string;color?:string;size?:number})=>{const Icon=type==='Cut plan'||type==='Optimiser'?Scissors:type==='Layout'?LayoutGrid:type==='Comparison'?BarChart3:type==='Fit check'?Ruler:Calculator;return <Icon size={size} color={color}/>};
function Visual({visual}:{visual:SpecialistVisual}){
 const max=Math.max(0,...visual.tracks.map(t=>t.segments.reduce((sum,p)=>sum+p.size,0)))||1;
 return <View style={s.visual}><Text style={s.section}>{visual.title}</Text>{visual.tracks.map((t,i)=><View key={i} style={s.visualTrack}><Text style={s.small}>{t.label}</Text><View style={s.visualRail} accessibilityLabel={t.label+': '+t.segments.map(p=>p.label).join(', ')}>{t.segments.map((p,j)=><View key={j} style={[s.visualSegment,{width:((p.size/max)*100)+'%' as `${number}%`,backgroundColor:tone(p.tone)}]}>{p.size/max>=.12&&<Text numberOfLines={1} style={[s.segmentText,p.tone==='muted'&&{color:C.ink}]}>{p.label}</Text>}</View>)}</View><Text style={s.visualCaption}>{t.segments.map(p=>p.label).join(' · ')}</Text></View>)}</View>;
}
export type SpecialistView={group?:string;tool?:string;query?:string;automotiveTool?:string};
export default function SpecialistToolsScreen({view,onChange,onBack,onAutomotiveAction}:{
 view:SpecialistView;onChange:(next:SpecialistView)=>void;onBack:()=>void;onAutomotiveAction?:(action:string)=>void
}){
 const category=specialistCategories.find(c=>c.id===view.group);
 const tool=specialistTools.find(t=>t.id===view.tool);
 const [query,setQuery]=useState(view.query??'');
 const [drafts,setDrafts]=useState<Record<string,{values:Record<number,string>;example:boolean}>>({});
 const [sharing,setSharing]=useState(false);
 const draft:{values:Record<number,string>;example:boolean}=tool?drafts[tool.id]??{values:{},example:false}:{values:{},example:false};
 const update=(values:Record<number,string>,example=false)=>{if(tool)setDrafts(prev=>({...prev,[tool.id]:{values,example}}));};
 const matched=useMemo(()=>searchSpecialistTools(query),[query]);
 const categories=useMemo(()=>[...specialistCategories].sort((a,b)=>a.name.localeCompare(b.name)).filter(c=>!query.trim()||matched.some(t=>t.categoryId===c.id)||c.name.toLowerCase().includes(query.trim().toLowerCase())),[query,matched]);
 const back=()=>{if(tool)onChange({group:tool.categoryId});else if(category)onChange({});else onBack();};
 const result=useMemo(()=>tool?calculateSpecialist(tool,draft.values):null,[tool,draft.values]);
 const hasInput=Object.values(draft.values).some(v=>String(v).trim());
 const ready=!!result&&!result.error&&result.results.length>0;
 const share=async()=>{if(!tool||sharing||!ready)return;setSharing(true);try{await Share.share({title:tool.name,message:(draft.example?'EXAMPLE / DEMONSTRATION – verify inputs before using on a real job.\n\n':'')+specialistReport(tool,draft.values)});}catch{Alert.alert('Could not share','Your entries are still on this screen. Please try again.');}finally{setSharing(false);}};
 const open=(id:string,group:string)=>onChange({group,tool:id});
 if(category?.id==='mechanic'&&!tool)return <AutomotiveScreen role="mechanic" onBack={()=>onChange({})} onAction={onAutomotiveAction} onLegacy={id=>onChange({group:'mechanic',tool:id})} initialTool={view.automotiveTool}/>;
 return <ScrollView style={s.base} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <View style={s.catalogNav}><MotionPressable onPress={back} style={s.back} accessibilityLabel={tool?'Back to '+tool.categoryName+' tools':category?'Back to specialist categories':'Back to all tools'}><ArrowLeft size={19} color={C.teal}/><Text style={s.link}>{tool?tool.categoryName:category?'All trades':'All tools'}</Text></MotionPressable>{!tool&&<GuideButton role="tradesperson" topic="tools"/>}</View>
  {!tool?<View style={[s.catalogHero,category&&s.categoryHero]}><View style={s.catalogHeroIcon}><Wrench size={30} color={C.teal}/></View><View style={s.flex}><Text accessibilityRole="header" style={category?s.categoryTitle:s.title}>{category?.name??'Specialist tools'}</Text><Text style={category?s.categorySubtitle:s.muted}>{category?.id==='other'?'Practical tools for blind fitting.':category?'Practical tools for your trade.':'Choose a trade for dedicated calculators and planning tools.'}</Text></View></View>:<View style={[s.catalogHero,s.selectedHero]}><View style={s.catalogHeroIcon}><ToolIcon type={tool.type} size={25}/></View><View style={s.flex}><Text style={s.eyebrow}>{tool.categoryName} · {tool.type}</Text><Text accessibilityRole="header" style={s.title}>{tool.name}</Text><Text style={s.muted}>{tool.description}</Text></View></View>}
  {!tool&&!category&&<>
   <View style={s.search}><Search color={C.teal} size={19}/><TextInput accessibilityLabel="Search specialist tools" value={query} onChangeText={setQuery} placeholder="Search a trade or tool" placeholderTextColor={C.muted} style={s.searchInput}/></View>
   <View style={s.grid}>{categories.map((c,i)=><MotionPressable key={c.id} onPress={()=>onChange({group:c.id})} accessibilityLabel={'Open '+c.name+' tools'} style={s.tile} pressScale={.98}>
    <View style={[s.icon,i%2===1&&{backgroundColor:'#FBE7DF'}]}><Wrench color={i%2===1?'#B64B2E':C.teal} size={20}/></View><Text style={s.label}>{c.name}</Text><Text style={s.small}>{c.id==='mechanic'?'20 tools':'5 tools'}</Text><View style={s.arrow}><ChevronRight color={C.teal} size={16}/></View>
   </MotionPressable>)}</View>
   {query.trim()!==''&&matched.length>0&&<><Text style={s.section}>Matching tools</Text>{matched.map(t=><MotionPressable key={t.id} style={s.row} onPress={()=>open(t.id,t.categoryId)} accessibilityLabel={'Open '+t.name}><View style={s.flex}><Text style={s.label}>{t.name}</Text><Text style={s.small}>{t.categoryName}</Text></View><ChevronRight color={C.teal} size={18}/></MotionPressable>)}</>}
   {!categories.length&&!matched.length&&<Text style={s.muted}>No matching specialist tools.</Text>}
  </>}
  {!tool&&category&&<ToolCategoryCards key={category.id} featuredTitle="Get started" listTitle="More trade tools" items={category.tools.map(t=>({id:t.id,title:t.name,detail:t.description,renderIcon:(color,size)=><ToolIcon type={t.type} color={color} size={size}/>,onOpen:()=>open(t.id,category.id)}))}/>}

  {tool&&<>

   <View style={s.sampleRow}><Text style={[s.small,s.flex]}>Enter real values or try an example.</Text><MotionPressable style={s.sampleButton} onPress={()=>update(specialistExamples(tool),true)} accessibilityLabel="Load example values"><Text style={s.link}>Try example</Text></MotionPressable></View>
   {draft.example&&<Text style={s.exampleNotice}>Example values loaded. Replace these with your own measurements.</Text>}
   <View style={s.inputPanel}><View style={s.inputHeading}><Text accessibilityRole="header" style={s.section}>Your inputs</Text><Text style={s.small}>{tool.fields.filter((f,i)=>!f.optional&&String(draft.values[i]??'').trim()).length}/{tool.fields.filter(f=>!f.optional).length} required</Text></View>{tool.fields.map((f,i)=><View key={f.label} style={s.field}><Text style={s.label}>{f.label}{f.optional?' · optional':''}</Text><TextInput accessibilityLabel={f.label} value={draft.values[i]??''} onChangeText={value=>update({...draft.values,[i]:value},draft.example)} style={s.input} placeholder={'e.g. '+f.example} placeholderTextColor={C.muted} keyboardType={f.numeric?'numbers-and-punctuation':'default'} multiline={!f.numeric} maxLength={2000}/></View>)}</View>
   <View style={s.result}><Text style={s.section}>Live results</Text>{ready?<>{result?.results.map((r,i)=><View key={i} style={s.resultRow}><Text style={[s.small,s.flex]}>{r.label}</Text><Text selectable style={s.value}>{r.value}</Text></View>)}</>:<Text accessibilityRole="text" style={s.muted}>{hasInput?result?.error:'Complete the inputs to see your results.'}</Text>}</View>
   {ready&&result?.visual&&<Visual visual={result.visual}/>}
   <MotionPressable style={[s.primary,!ready&&{opacity:.45}]} onPress={share} disabled={sharing||!ready} accessibilityLabel="Share calculated results"><Share2 color={C.white} size={20}/><Text style={s.primaryText}>{sharing?'Opening share…':'Share results'}</Text></MotionPressable>
   <MotionPressable style={s.reset} onPress={()=>update({})} accessibilityLabel="Clear calculator"><Text style={s.link}>Clear inputs</Text></MotionPressable>
   <Text style={s.small}>Estimates use only the figures you enter. Verify product specifications, measurements and required tolerances for your job.</Text>
  </>}
 </ScrollView>;
}
const s=StyleSheet.create({
 categoryHero:{marginBottom:12,alignItems:'center'},categoryTitle:{fontFamily:theme.font.heading,fontSize:29,fontWeight:'700',letterSpacing:-.6,color:C.ink},categorySubtitle:{fontSize:15,color:C.muted,marginTop:4},
 selectedHero:{backgroundColor:C.white,padding:16,borderRadius:20,borderWidth:1,borderColor:C.line,alignItems:'flex-start'},catalogNav:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},catalogHero:{flexDirection:'row',alignItems:'center',gap:12,marginBottom:3},catalogHeroIcon:{width:54,height:54,borderRadius:15,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 base:{flex:1,backgroundColor:C.proBackground},content:{padding:16,paddingBottom:32,gap:10,...toolInterface.content},
 back:{flexDirection:'row',alignItems:'center',gap:8,...toolInterface.breadcrumb},link:{fontSize:14,fontWeight:'600',color:C.teal},
 eyebrow:{color:C.teal,...toolInterface.kicker},title:{color:C.ink,...toolInterface.title},muted:{fontSize:14,color:C.muted,lineHeight:20},small:{color:C.muted,fontSize:12,lineHeight:17},section:{color:C.ink,...toolInterface.section},
 search:{flexDirection:'row',gap:9,alignItems:'center',borderWidth:1,borderColor:C.line,borderRadius:15,paddingHorizontal:12,backgroundColor:C.white},
 searchInput:{flex:1,minHeight:48,color:C.ink,fontSize:15},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:9},tile:{flexBasis:'47%',flexGrow:1,minHeight:112,borderWidth:1,borderColor:C.line,backgroundColor:C.white,borderRadius:18,padding:12,gap:5},
 icon:{width:38,height:38,borderRadius:12,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},arrow:{position:'absolute',top:13,right:12},
 label:{color:C.ink,fontWeight:'500',fontSize:15},row:{flexDirection:'row',alignItems:'center',gap:12,padding:14,borderRadius:17,backgroundColor:C.white,borderWidth:1,borderColor:C.line,minHeight:75},
 flex:{flex:1,minWidth:0},kind:{fontSize:12,fontWeight:'500',color:C.teal},toolType:{flexDirection:'row',alignItems:'center',gap:7},inputHeading:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},sampleRow:{flexDirection:'row',alignItems:'center',gap:10},sampleButton:{minHeight:44,paddingHorizontal:12,justifyContent:'center',backgroundColor:C.tealTint,borderRadius:12},exampleNotice:{fontSize:12,color:C.teal,fontWeight:'600'},inputPanel:{backgroundColor:C.white,padding:12,gap:12,...toolInterface.panel},visual:{backgroundColor:C.white,padding:12,gap:10,...toolInterface.panel},visualTrack:{gap:4},visualRail:{height:34,flexDirection:'row',backgroundColor:'#EEF2F0',borderRadius:6,overflow:'hidden'},visualSegment:{minWidth:0,height:34,justifyContent:'center',alignItems:'center',borderRightWidth:1,borderRightColor:'#FFFFFF99',overflow:'hidden'},segmentText:{fontSize:10,fontWeight:'600',color:'#FFFFFF',paddingHorizontal:2},visualCaption:{fontSize:11,color:C.muted,lineHeight:15},notice:{backgroundColor:C.tealTint,borderRadius:14,padding:12},field:{gap:6},input:{padding:12,color:C.ink,textAlignVertical:'top',...toolInterface.input},
 result:{...toolInterface.result},resultRow:{flexDirection:'row',alignItems:'center',gap:10},value:{flexShrink:1,maxWidth:'65%',...toolInterface.resultValue},
 primary:{backgroundColor:C.darkTeal,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,...toolInterface.primary},primaryText:{color:C.white,...toolInterface.primaryText},reset:{minHeight:44,alignItems:'center',justifyContent:'center'}
});
