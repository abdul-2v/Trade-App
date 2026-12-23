import React from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {ArrowUpRight,ChevronRight,FileText,ClipboardList,CalendarDays,Package,Wrench} from 'lucide-react-native';
import {theme} from './theme';
import {stageActions,type JobRole,type JobStage,type StageTool} from './lib/jobStageTools';

export default function JobStageActions({role,stage,actions,demo=false,compact=false,flat=false}:{
 role:JobRole;stage:JobStage;actions:Partial<Record<StageTool,()=>void>>;demo?:boolean;compact?:boolean;flat?:boolean;
}){
 const available=stageActions(role,stage).filter(action=>Boolean(actions[action.key]));
 if(!available.length)return null;
 const copy=(key:StageTool,label:string,hint:string)=>{
  if(compact&&role==='tradesperson'&&key==='quotes')return ['Prepare a quote',hint];
  if(demo)return [label,hint];
  if(key==='route')return ['Update arrival estimate','Choose the ETA to share with your customer.'];
  if(key==='quotes')return role==='customer'?['Quotes for this job','Review the latest proposals for this request.']:['Prepare a quote','Start an editable quote from this job’s title.'];
  if(key==='invoice')return ['Invoices for this job',role==='customer'?'View the issued invoice or receipt.':'Review invoices or start one linked to this job.'];
  if(key==='materials')return ['Plan job materials','Start a list with this job’s title already entered.'];
  if(key==='handover')return role==='customer'?['Job snag list','Keep a private checklist for this job.']:['Completion & handover','Open a completion report ready to fill in.'];
  return [label,hint];
 };
 return <View style={compact?s.compactPanel:flat?s.flatPanel:s.panel}>
  {flat?<View style={s.flatHeading}><Wrench size={20} color={theme.colors.teal}/><Text accessibilityRole="header" style={s.flatHeadingText}>Tools for this stage</Text></View>:!compact?<Text style={s.kicker}>TOOLS FOR THIS STAGE</Text>:null}
  {available.map(({key,label:defaultLabel,hint:defaultHint})=>{
   const [label,hint]=copy(key,defaultLabel,defaultHint);
   const FlatIcon=key==='diary'?CalendarDays:key==='materials'?Package:FileText;
   return <Pressable key={key} accessibilityRole="button" accessibilityLabel={label}
   accessibilityHint={demo?'Opens an isolated example.':undefined} onPress={actions[key]} style={({pressed})=>[(compact||flat)?s.compactRow:s.row,pressed&&s.pressed]}>
    {flat?<FlatIcon size={19} color={theme.colors.teal}/>:compact?(key==='quotes'?<FileText size={20} color={theme.colors.teal}/>:<ClipboardList size={20} color={theme.colors.teal}/>):null}
    <View style={s.copy}><Text style={(compact||flat)?s.compactTitle:s.title}>{label}</Text>{!compact&&!flat?<Text style={s.hint}>{hint}</Text>:null}</View>
    {compact||flat?<ChevronRight size={18} color={theme.colors.teal}/>:<ArrowUpRight size={18} color={theme.colors.teal}/>}
  </Pressable>;})}
 </View>;
}

const s=StyleSheet.create({
 flatPanel:{backgroundColor:'white',paddingTop:8},flatHeading:{flexDirection:'row',alignItems:'center',gap:8,paddingBottom:4},flatHeadingText:{fontSize:19,fontWeight:'700',color:theme.colors.ink},
 compactPanel:{backgroundColor:'white'},compactRow:{minHeight:48,flexDirection:'row',alignItems:'center',gap:11,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:theme.colors.line,paddingVertical:10},compactTitle:{fontSize:15,fontWeight:'600',color:theme.colors.ink},
 panel:{padding:14,borderRadius:20,backgroundColor:'#E9F2EF',gap:8,marginVertical:9},
 kicker:{fontSize:11,fontWeight:'800',color:theme.colors.teal,letterSpacing:1.15},
 row:{flexDirection:'row',alignItems:'center',gap:8,borderRadius:13,padding:11,minHeight:48,backgroundColor:'#FFFFFF'},
 pressed:{backgroundColor:'#F6FAF9'},copy:{flex:1,minWidth:0,gap:4},
 title:{fontSize:15,fontWeight:'800',color:theme.colors.ink},hint:{fontSize:12,color:theme.colors.muted},
});

