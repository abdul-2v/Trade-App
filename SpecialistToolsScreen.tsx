import React,{useMemo,useState} from 'react';
import {Alert,Share,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,ChevronRight,Search,Wrench,Share2,Calculator,ClipboardList} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {theme} from './theme';
import AutomotiveScreen from './AutomotiveScreen';
import {specialistCategories,specialistTools,calculateSpecialist,hasSpecialistCalculation,specialistReport,searchSpecialistTools} from './lib/specialistTools.mjs';
const C=theme.colors;
export type SpecialistView={group?:string;tool?:string;query?:string;automotiveTool?:string};
export default function SpecialistToolsScreen({view,onChange,onBack,onAutomotiveAction}:{
 view:SpecialistView;onChange:(next:SpecialistView)=>void;onBack:()=>void;onAutomotiveAction?:(action:string)=>void
}){
 const category=specialistCategories.find(c=>c.id===view.group);
 const tool=specialistTools.find(t=>t.id===view.tool);
 const [query,setQuery]=useState(view.query??'');
 const [drafts,setDrafts]=useState<Record<string,{values:Record<number,string>;notes:string}>>({});
 const [sharing,setSharing]=useState(false);
 const draft:{values:Record<number,string>;notes:string}=tool?drafts[tool.id]??{values:{},notes:''}:{values:{},notes:''};
 const update=(values:Record<number,string>,notes:string)=>{if(tool)setDrafts(prev=>({...prev,[tool.id]:{values,notes}}));};
 const matched=useMemo(()=>searchSpecialistTools(query),[query]);
 const categories=useMemo(()=>[...specialistCategories].sort((a,b)=>a.name.localeCompare(b.name)).filter(c=>!query.trim()||matched.some(t=>t.categoryId===c.id)||c.name.toLowerCase().includes(query.trim().toLowerCase())),[query,matched]);
 const back=()=>{if(tool)onChange({group:tool.categoryId});else if(category)onChange({});else onBack();};
 const result=tool?calculateSpecialist(tool,draft.values):null;
 const hasCalc=!!tool&&hasSpecialistCalculation(tool.id);
 const share=async()=>{if(!tool||sharing)return;setSharing(true);try{await Share.share({title:tool.name,message:specialistReport(tool,draft.values,draft.notes)});}catch{Alert.alert('Could not share','Your entries are still on this screen. Please try again.');}finally{setSharing(false);}};
 const open=(id:string,group:string)=>onChange({group,tool:id});
 if(category?.id==='mechanic'&&!tool)return <AutomotiveScreen role="mechanic" onBack={()=>onChange({})} onAction={onAutomotiveAction} onLegacy={id=>onChange({group:'mechanic',tool:id})} initialTool={view.automotiveTool}/>;
 return <ScrollView style={s.base} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
  <MotionPressable onPress={back} style={s.back} accessibilityLabel={tool?'Back to '+tool.categoryName+' tools':category?'Back to specialist categories':'Back to all tools'}><ArrowLeft size={19} color={C.teal}/><Text style={s.link}>{tool?tool.categoryName:category?'All trades':'All tools'}</Text></MotionPressable>
  <Text style={s.eyebrow}>{tool?tool.categoryName:category?'Specialist tools':'Your trade toolkit'}</Text>
  <Text accessibilityRole="header" style={s.title}>{tool?.name??category?.name??'Specialist tools'}</Text>
  {!tool&&!category&&<>
   <Text style={s.muted}>Choose your trade. Choose from dedicated trade tools. Mechanics have an expanded toolkit.</Text>
   <View style={s.search}><Search color={C.teal} size={19}/><TextInput accessibilityLabel="Search specialist tools" value={query} onChangeText={setQuery} placeholder="Search a trade or tool" placeholderTextColor={C.muted} style={s.searchInput}/></View>
   <View style={s.grid}>{categories.map(c=><MotionPressable key={c.id} onPress={()=>onChange({group:c.id})} accessibilityLabel={'Open '+c.name+' tools'} style={s.tile} pressScale={.98}>
    <View style={s.icon}><Wrench color={C.teal} size={20}/></View><Text style={s.label}>{c.name}</Text><Text style={s.small}>{c.id==='mechanic'?'20 tools':'5 tools'}</Text><View style={s.arrow}><ChevronRight color={C.teal} size={16}/></View>
   </MotionPressable>)}</View>
   {query.trim()!==''&&matched.length>0&&<><Text style={s.section}>Matching tools</Text>{matched.map(t=><MotionPressable key={t.id} style={s.row} onPress={()=>open(t.id,t.categoryId)} accessibilityLabel={'Open '+t.name}><View style={s.flex}><Text style={s.label}>{t.name}</Text><Text style={s.small}>{t.categoryName}</Text></View><ChevronRight color={C.teal} size={18}/></MotionPressable>)}</>}
   {!categories.length&&!matched.length&&<Text style={s.muted}>No matching specialist tools.</Text>}
  </>}
  {!tool&&category&&<>
   <Text style={s.muted}>{category.id==='other'?'Example pack for blind fitters. Choose only tools relevant to your specialism.':'Five tools for '+category.name.toLowerCase()+' work.'}</Text>
   {category.tools.map(t=><MotionPressable key={t.id} onPress={()=>open(t.id,category.id)} accessibilityLabel={'Open '+t.name} style={s.row}>
    <View style={s.icon}>{hasSpecialistCalculation(t.id)?<Calculator size={21} color={C.teal}/>:<ClipboardList size={21} color={C.teal}/>}</View>
    <View style={s.flex}><Text style={s.label}>{t.name}</Text><Text style={s.small}>{hasSpecialistCalculation(t.id)?'Calculator & record':'Working record'}</Text></View><ChevronRight color={C.teal} size={18}/>
   </MotionPressable>)}
  </>}
  {tool&&<>
   <Text style={s.muted}>{tool.description}</Text>
   <View style={s.notice}><Text style={s.small}>{hasCalc?'Enter measured values for a planning estimate. Verify against the job and product guidance.':'Record your own findings and confirmed references. This worksheet does not connect to external databases, diagnose, approve or certify work.'}</Text></View>
   {tool.fields.map((f,i)=><View key={i} style={s.field}><Text style={s.label}>{f.label}</Text><TextInput accessibilityLabel={f.label} value={draft.values[i]??''} onChangeText={value=>update({...draft.values,[i]:value},draft.notes)} style={s.input} placeholder={f.numeric?'Enter value':'Enter details'} placeholderTextColor={C.muted} keyboardType={f.numeric?'numbers-and-punctuation':'default'} multiline={!f.numeric}/></View>)}
   {hasCalc&&<View style={s.result}><Text style={s.section}>Planning results</Text>{result?.error?<Text style={s.muted}>{result.error}</Text>:result?.results.map(r=><View key={r.label} style={s.resultRow}><Text style={[s.small,s.flex]}>{r.label}</Text><Text style={s.value}>{r.value}</Text></View>)}</View>}
   <View style={s.field}><Text style={s.label}>Notes / next action</Text><TextInput accessibilityLabel="Notes / next action" style={[s.input,{minHeight:72}]} multiline placeholder="Add any checks or decisions" placeholderTextColor={C.muted} value={draft.notes} onChangeText={notes=>update(draft.values,notes)}/></View>
   <MotionPressable style={s.primary} onPress={share} disabled={sharing} accessibilityLabel="Share working record"><Share2 color={C.white} size={20}/><Text style={s.primaryText}>{sharing?'Opening share…':'Share / export record'}</Text></MotionPressable>
   <MotionPressable style={s.reset} onPress={()=>Alert.alert('Clear this worksheet?','The entered values will be removed.',[{text:'Cancel',style:'cancel'},{text:'Clear',style:'destructive',onPress:()=>update({},'')}])}><Text style={s.link}>Clear worksheet</Text></MotionPressable>
   <Text style={s.small}>Export a copy before leaving Specialist tools. Entries stay in this session only.</Text>
  </>}
 </ScrollView>;
}
const s=StyleSheet.create({
 base:{flex:1,backgroundColor:C.proBackground},content:{padding:16,paddingBottom:32,gap:10},
 back:{minHeight:44,flexDirection:'row',alignItems:'center',gap:8,alignSelf:'flex-start'},link:{fontSize:14,fontWeight:'700',color:C.teal},
 eyebrow:{color:C.teal,fontSize:13,fontWeight:'700'},title:{fontSize:29,fontWeight:'800',color:C.ink,letterSpacing:-.5},muted:{fontSize:14,color:C.muted,lineHeight:20},small:{color:C.muted,fontSize:12,lineHeight:17},section:{fontSize:17,fontWeight:'800',color:C.ink},
 search:{flexDirection:'row',gap:9,alignItems:'center',borderWidth:1,borderColor:C.line,borderRadius:15,paddingHorizontal:12,backgroundColor:C.white},
 searchInput:{flex:1,minHeight:48,color:C.ink,fontSize:15},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:9},tile:{flexBasis:'47%',flexGrow:1,minHeight:112,borderWidth:1,borderColor:C.line,backgroundColor:C.white,borderRadius:18,padding:12,gap:5},
 icon:{width:38,height:38,borderRadius:12,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},arrow:{position:'absolute',top:13,right:12},
 label:{color:C.ink,fontWeight:'800',fontSize:15},row:{flexDirection:'row',alignItems:'center',gap:12,padding:14,borderRadius:17,backgroundColor:C.white,borderWidth:1,borderColor:C.line,minHeight:75},
 flex:{flex:1,minWidth:0},notice:{backgroundColor:C.tealTint,borderRadius:14,padding:12},field:{gap:6},input:{backgroundColor:C.white,borderColor:C.line,borderWidth:1,borderRadius:13,padding:12,minHeight:48,color:C.ink,fontSize:15,textAlignVertical:'top'},
 result:{backgroundColor:C.tealTint,borderRadius:16,padding:14,gap:10},resultRow:{flexDirection:'row',alignItems:'center',gap:10},value:{fontSize:16,fontWeight:'800',color:C.teal,flexShrink:1,maxWidth:'65%'},
 primary:{minHeight:52,backgroundColor:C.darkTeal,borderRadius:16,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},primaryText:{color:C.white,fontWeight:'800',fontSize:15},reset:{minHeight:44,alignItems:'center',justifyContent:'center'}
});
