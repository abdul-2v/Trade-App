import {toolInterface} from './ToolInterface';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Share,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,ChevronRight,Search,Wrench,Share2,Calculator,Ruler,BarChart3,LayoutGrid,Scissors} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {theme} from './theme';
import AutomotiveScreen from './AutomotiveScreen';
import ToolCategoryCards from './ToolCategoryCards';
import GuideButton from './TradarGuide';
import {readSpecialistHistory,saveSpecialistCalculation,deleteSpecialistCalculation,savedSpecialistCalculationReport,specialistSnapshotChanged,type SpecialistHistoryRecord} from './lib/specialistHistory.mjs';
import {specialistCategories,specialistTools,calculateSpecialist,specialistExamples,specialistReport,searchSpecialistTools,lengthUnitForLabel,type SpecialistVisual} from './lib/specialistTools.mjs';
const C=theme.colors;
const tone=(key:string)=>key==='warn'?'#BB4D32':key==='alt'?'#E39A70':key==='muted'?'#D5DFDA':'#245758';
const ToolIcon=({type,color=C.teal,size=21}:{type:string;color?:string;size?:number})=>{const Icon=type==='Cut plan'||type==='Optimiser'?Scissors:type==='Layout'?LayoutGrid:type==='Comparison'?BarChart3:type==='Fit check'?Ruler:Calculator;return <Icon size={size} color={color}/>};
function Visual({visual}:{visual:SpecialistVisual}){
 const max=Math.max(0,...visual.tracks.map(t=>t.segments.reduce((sum,p)=>sum+p.size,0)))||1;
 return <View style={s.visual}><Text style={s.section}>{visual.title}</Text>{visual.tracks.map((t,i)=><View key={i} style={s.visualTrack}><Text style={s.small}>{t.label}</Text><View style={s.visualRail} accessibilityLabel={t.label+': '+t.segments.map(p=>p.label).join(', ')}>{t.segments.map((p,j)=><View key={j} style={[s.visualSegment,{width:((p.size/max)*100)+'%' as `${number}%`,backgroundColor:tone(p.tone)}]}>{p.size/max>=.12&&<Text numberOfLines={1} style={[s.segmentText,p.tone==='muted'&&{color:C.ink}]}>{p.label}</Text>}</View>)}</View><Text style={s.visualCaption}>{t.segments.map(p=>p.label).join(' · ')}</Text></View>)}</View>;
}
export type SpecialistView={group?:string;tool?:string;query?:string;automotiveTool?:string};
export default function SpecialistToolsScreen({view,onChange,onBack,onAutomotiveAction,ownerId}:{
 view:SpecialistView;onChange:(next:SpecialistView)=>void;onBack:()=>void;onAutomotiveAction?:(action:string)=>void;ownerId?:string
}){
 const category=specialistCategories.find(c=>c.id===view.group);
 const tool=specialistTools.find(t=>t.id===view.tool);
 const [query,setQuery]=useState(view.query??'');
 const [drafts,setDrafts]=useState<Record<string,{values:Record<number,string>;example:boolean}>>({});
 const [sharing,setSharing]=useState(false);
 const [unitKeyboard,setUnitKeyboard]=useState(false);
 const [history,setHistory]=useState<SpecialistHistoryRecord[]>([]);
 const [historyOpen,setHistoryOpen]=useState(false);
 const [historyQuery,setHistoryQuery]=useState('');
 const [historyLimit,setHistoryLimit]=useState(20);
 const [saveName,setSaveName]=useState('');
 const [historyNotice,setHistoryNotice]=useState('');
 const [historyError,setHistoryError]=useState('');
 const ownerRef=useRef(ownerId);ownerRef.current=ownerId;
 const restoredRef=useRef<{toolId:string;name:string;notice:string}|null>(null);
 useEffect(()=>{
  restoredRef.current=null;setDrafts({});setUnitKeyboard(false);setHistory([]);setHistoryOpen(false);setHistoryQuery('');setHistoryLimit(20);setSaveName('');setHistoryNotice('');setHistoryError('');
  if(ownerId)try{setHistory(readSpecialistHistory(localStorage,ownerId));}catch(e){setHistoryError(e instanceof Error?e.message:'Saved calculations could not be read.');}
 },[ownerId]);
 useEffect(()=>{const restored=restoredRef.current;restoredRef.current=null;setSaveName(restored&&restored.toolId===tool?.id?restored.name:'');setHistoryNotice(restored&&restored.toolId===tool?.id?restored.notice:'');},[tool?.id]);
 const historyRows=useMemo(()=>history.filter(r=>(r.name+' '+(r.toolName||r.toolId)+' '+(r.categoryName||'')).toLowerCase().includes(historyQuery.trim().toLowerCase())),[history,historyQuery]);
 const draft:{values:Record<number,string>;example:boolean}=tool?drafts[tool.id]??{values:{},example:false}:{values:{},example:false};
 const update=(values:Record<number,string>,example=false)=>{if(tool)setDrafts(prev=>({...prev,[tool.id]:{values,example}}));};
 const matched=useMemo(()=>searchSpecialistTools(query),[query]);
 const categories=useMemo(()=>[...specialistCategories].sort((a,b)=>a.name.localeCompare(b.name)).filter(c=>!query.trim()||matched.some(t=>t.categoryId===c.id)||c.name.toLowerCase().includes(query.trim().toLowerCase())),[query,matched]);
 const back=()=>{if(tool)onChange({group:tool.categoryId});else if(category)onChange({});else onBack();};
 const result=useMemo(()=>tool?calculateSpecialist(tool,draft.values):null,[tool,draft.values]);
 const hasInput=Object.values(draft.values).some(v=>String(v).trim());
 const ready=!!result&&!result.error&&result.results.length>0;
 const share=async()=>{if(!tool||sharing||!ready)return;setSharing(true);try{await Share.share({title:tool.name,message:(draft.example?'EXAMPLE / DEMONSTRATION – verify inputs before using on a real job.\n\n':'')+specialistReport(tool,draft.values)});}catch{Alert.alert('Could not share','Your entries are still on this screen. Please try again.');}finally{setSharing(false);}};
 const open=(id:string,group:string)=>{setHistoryOpen(false);onChange({group,tool:id});};
 const saveResult=()=>{
  if(!ownerId||ownerRef.current!==ownerId||!tool||!ready||historyError)return;
  try{const saved=saveSpecialistCalculation(localStorage,ownerId,{toolId:tool.id,values:draft.values,name:saveName,example:draft.example});setHistory(saved.records);setHistoryNotice(saved.duplicate?'This calculation is already saved.':'Saved privately on this device.');}
  catch(e){setHistoryNotice(e instanceof Error?e.message:'Could not save this calculation.');}
 };
 const restore=(record:SpecialistHistoryRecord)=>{
  if(!ownerId||ownerRef.current!==ownerId)return;
  const selected=specialistTools.find(t=>t.id===record.toolId);if(!selected){setHistoryNotice('This older tool is unavailable; you can still share its saved snapshot.');return;}
  const expectedOwner=ownerId,apply=()=>{
   if(ownerRef.current!==expectedOwner)return;
   setDrafts(prev=>({...prev,[selected.id]:{values:{...record.values},example:record.example}}));
   const notice=specialistSnapshotChanged(record)?'Reopened with current calculations. The saved snapshot differs.':'Saved inputs reopened. Review before sharing.';
   if(tool?.id!==selected.id)restoredRef.current={toolId:selected.id,name:record.name,notice};
   setHistoryOpen(false);onChange({group:selected.categoryId,tool:selected.id});
   setSaveName(record.name);setHistoryNotice(notice);
  };
  const prior=drafts[selected.id];
  if(prior&&Object.values(prior.values).some(v=>v.trim())&&JSON.stringify(prior.values)!==JSON.stringify(record.values)){
   Alert.alert('Replace calculator draft?','The saved inputs will replace the unsaved values in this calculator.',[{text:'Keep draft',style:'cancel'},{text:'Reopen saved',onPress:apply}]);
  }else apply();
 };
 const remove=(record:SpecialistHistoryRecord)=>{
  if(!ownerId)return;const expected=ownerId;
  Alert.alert('Delete saved calculation?',record.name+' will be removed from this device.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{
   if(ownerRef.current!==expected)return;
   try{setHistory(deleteSpecialistCalculation(localStorage,expected,record.id));setHistoryNotice('Saved calculation removed.');}catch(e){setHistoryNotice(e instanceof Error?e.message:'Could not delete.');}
  }}]);
 };
 const shareSnapshot=async(record:SpecialistHistoryRecord)=>{if(ownerRef.current!==ownerId)return;try{await Share.share({title:record.name,message:savedSpecialistCalculationReport(record)});}catch{setHistoryNotice('Could not share the saved snapshot.');}};
 if(category?.id==='mechanic'&&!tool)return <AutomotiveScreen role="mechanic" onBack={()=>onChange({})} onAction={onAutomotiveAction} onLegacy={id=>onChange({group:'mechanic',tool:id})} initialTool={view.automotiveTool}/>;
 return <ScrollView style={s.base} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <View style={s.catalogNav}><MotionPressable onPress={back} style={s.back} accessibilityLabel={tool?'Back to '+tool.categoryName+' tools':category?'Back to specialist categories':'Back to all tools'}><ArrowLeft size={19} color={C.teal}/><Text style={s.link}>{tool?tool.categoryName:category?'All trades':'All tools'}</Text></MotionPressable>{!tool&&<GuideButton role="tradesperson" topic="tools"/>}</View>
  {!tool?<View style={[s.catalogHero,category&&s.categoryHero]}><View style={s.catalogHeroIcon}><Wrench size={30} color={C.teal}/></View><View style={s.flex}><Text accessibilityRole="header" style={category?s.categoryTitle:s.title}>{category?.name??'Specialist tools'}</Text><Text style={category?s.categorySubtitle:s.muted}>{category?.id==='other'?'Practical tools for blind fitting.':category?'Practical tools for your trade.':'Choose a trade for dedicated calculators and planning tools.'}</Text></View></View>:<View style={[s.catalogHero,s.selectedHero]}><View style={s.catalogHeroIcon}><ToolIcon type={tool.type} size={25}/></View><View style={s.flex}><Text style={s.eyebrow}>{tool.categoryName} · {tool.type}</Text><Text accessibilityRole="header" style={s.title}>{tool.name}</Text><Text style={s.muted}>{tool.description}</Text></View></View>}
  {ownerId&&<><MotionPressable accessibilityRole="button" accessibilityLabel="Saved calculations" accessibilityState={{expanded:historyOpen}} style={s.row} onPress={()=>setHistoryOpen(v=>!v)}><View style={s.flex}><Text style={s.label}>Saved calculations ({history.length})</Text><Text style={s.small}>Open or share private calculation snapshots</Text></View><ChevronRight color={C.teal} size={18}/></MotionPressable>
   {historyError&&<Text style={s.muted}>{historyError}</Text>}
   {historyOpen&&<View style={s.inputPanel}><Text style={s.section}>Calculation history</Text><Text style={s.small}>Saved on this device for this account. Nothing is uploaded.</Text><TextInput accessibilityLabel="Find saved calculations" value={historyQuery} onChangeText={v=>{setHistoryQuery(v);setHistoryLimit(20);}} style={s.input} placeholder="Find by tool or name" placeholderTextColor={C.muted}/>
    {historyRows.length===0&&<Text style={s.small}>{history.length?'No matches.':'No saved calculations yet.'}</Text>}
    {historyRows.slice(0,historyLimit).map(r=><View key={r.id} style={s.historyRow}><Text style={s.label}>{r.name}</Text><Text style={s.small}>{r.categoryName||r.toolId} · {new Date(r.createdAt).toLocaleDateString('en-GB')}{r.example?' · EXAMPLE':''}</Text><Text style={s.small}>{r.results[0]?.label}: {r.results[0]?.value}</Text><View style={s.historyActions}>
     <MotionPressable accessibilityRole="button" accessibilityLabel={'Reopen '+r.name} style={s.sampleButton} onPress={()=>restore(r)}><Text style={s.link}>Reopen</Text></MotionPressable>
     <MotionPressable accessibilityRole="button" accessibilityLabel={'Share saved '+r.name} style={s.sampleButton} onPress={()=>void shareSnapshot(r)}><Text style={s.link}>Share</Text></MotionPressable>
     <MotionPressable accessibilityRole="button" accessibilityLabel={'Delete saved '+r.name} style={s.sampleButton} onPress={()=>remove(r)}><Text style={s.link}>Delete</Text></MotionPressable></View></View>)}
    {historyRows.length>historyLimit&&<MotionPressable accessibilityRole="button" style={s.sampleButton} onPress={()=>setHistoryLimit(v=>v+20)}><Text style={s.link}>Show more</Text></MotionPressable>}
   </View>}
   {!!historyNotice&&<Text accessibilityLiveRegion="polite" style={s.small}>{historyNotice}</Text>}
  </>}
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
   <View style={s.inputPanel}><View style={s.inputHeading}><Text accessibilityRole="header" style={s.section}>Your inputs</Text><Text style={s.small}>{tool.fields.filter((f,i)=>!f.optional&&String(draft.values[i]??'').trim()).length}/{tool.fields.filter(f=>!f.optional).length} required</Text></View>{tool.fields.some(f=>lengthUnitForLabel(f.label))&&<><MotionPressable accessibilityRole="button" accessibilityLabel="Toggle length unit keyboard" accessibilityState={{selected:unitKeyboard}} style={s.sampleButton} onPress={()=>setUnitKeyboard(v=>!v)}><Text style={s.link}>{unitKeyboard?'Use number keyboard':'Type metric or imperial units'}</Text></MotionPressable><Text style={s.small}>Bare numbers use the field units. Enter 120 cm, 4 ft or 2 1/2 in; separate lists with commas or new lines.</Text></>}{tool.fields.map((f,i)=><View key={f.label} style={s.field}><Text style={s.label}>{f.label}{f.optional?' · optional':''}</Text><TextInput accessibilityLabel={f.label} value={draft.values[i]??''} onChangeText={value=>update({...draft.values,[i]:value},draft.example)} style={s.input} placeholder={'e.g. '+f.example} placeholderTextColor={C.muted} keyboardType={f.numeric&&!(unitKeyboard&&lengthUnitForLabel(f.label))?'numbers-and-punctuation':'default'} multiline={!f.numeric} maxLength={2000}/></View>)}</View>
   <View style={s.result}><Text style={s.section}>Live results</Text>{ready?<>{result?.results.map((r,i)=><View key={i} style={s.resultRow}><Text style={[s.small,s.flex]}>{r.label}</Text><Text selectable style={s.value}>{r.value}</Text></View>)}</>:<Text accessibilityRole="text" style={s.muted}>{hasInput?result?.error:'Complete the inputs to see your results.'}</Text>}</View>
   {ready&&result?.visual&&<Visual visual={result.visual}/>}
   {ownerId&&ready&&!historyError&&<View style={s.inputPanel}><Text style={s.section}>Save this calculation</Text><TextInput accessibilityLabel="Calculation name" style={s.input} value={saveName} maxLength={80} onChangeText={setSaveName} placeholder="Optional name, e.g. Kitchen pipe lengths" placeholderTextColor={C.muted}/><MotionPressable accessibilityRole="button" accessibilityLabel="Save calculation" style={s.sampleButton} onPress={saveResult}><Text style={s.link}>{draft.example?'Save labelled example':'Save calculation'}</Text></MotionPressable></View>}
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
 historyRow:{paddingVertical:10,gap:5,borderBottomWidth:1,borderBottomColor:C.line},historyActions:{flexDirection:'row',flexWrap:'wrap',gap:7},
 result:{...toolInterface.result},resultRow:{flexDirection:'row',alignItems:'center',gap:10},value:{flexShrink:1,maxWidth:'65%',...toolInterface.resultValue},
 primary:{backgroundColor:C.darkTeal,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,...toolInterface.primary},primaryText:{color:C.white,...toolInterface.primaryText},reset:{minHeight:44,alignItems:'center',justifyContent:'center'}
});
