import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {BarChart3,CalendarDays,ClipboardCheck,FileText,Home,LifeBuoy,Navigation,Package,Scale,ShieldCheck,Users,Wrench,Wallet} from 'lucide-react-native';
const icons={repair:Wrench,home:Home,compare:Scale,project:ClipboardCheck,rescue:LifeBuoy,slots:Navigation,group:Users,customers:Users,materials:Package,diary:CalendarDays,finance:Wallet,documents:FileText,insights:BarChart3,protection:ShieldCheck};
export type WorkspaceKind=keyof typeof icons;
const colours:Record<WorkspaceKind,{background:string;accent:string}>={
 repair:{background:'#243C3C',accent:'#F5C5A9'},home:{background:'#173D35',accent:'#A9D9B9'},compare:{background:'#243C50',accent:'#C5D9F3'},project:{background:'#263D44',accent:'#B5DED8'},rescue:{background:'#433B36',accent:'#F6C9A7'},slots:{background:'#173F49',accent:'#A9E0E0'},group:{background:'#33423A',accent:'#D0DFA5'},customers:{background:'#2D3E50',accent:'#C5D9F3'},materials:{background:'#3D4731',accent:'#D3E3AA'},diary:{background:'#233D50',accent:'#BCD8F1'},finance:{background:'#123D39',accent:'#B8E2CB'},documents:{background:'#3B394A',accent:'#DAD0EF'},insights:{background:'#173B43',accent:'#B5DED8'},protection:{background:'#23413B',accent:'#C3E3CA'}};
type Metric={label:string;value:string|number};
export function WorkspaceSummary({kind,kicker,title,description,metrics=[]}:{kind:WorkspaceKind;kicker:string;title:string;description:string;metrics?:Metric[]}){
 const Icon=icons[kind],palette=colours[kind];
 return <View style={[s.hero,{backgroundColor:palette.background}]}>
  <View pointerEvents="none" style={[s.ring,{borderColor:palette.accent+'20'}]}/><View pointerEvents="none" style={[s.ring,s.innerRing,{borderColor:palette.accent+'20'}]}/>
  <View style={s.top}><View style={[s.icon,{backgroundColor:palette.accent+'25'}]}><Icon color={palette.accent} size={23}/></View><Text style={[s.kicker,{color:palette.accent}]}>{kicker.toUpperCase()}</Text></View>
  <Text accessibilityRole="header" style={s.title}>{title}</Text><Text style={s.description}>{description}</Text>
  {metrics.length>0?<View style={s.metrics}>{metrics.map(m=><View key={m.label} style={s.metric}><Text style={[s.value,{color:palette.accent}]}>{m.value}</Text><Text style={s.label}>{m.label}</Text></View>)}</View>:null}
 </View>
}
export function RecordProgress({done,total,tone='#26816C'}:{done:number;total:number;tone?:string}){
 const progress=total>0?Math.max(0,Math.min(100,done/total*100)):0;
 return <View style={s.progress} accessibilityRole="progressbar" accessibilityValue={{min:0,max:Math.max(1,total),now:Math.min(Math.max(0,done),Math.max(1,total))}}><View style={[s.fill,{backgroundColor:tone,width:(progress+'%') as `${number}%`}]}/></View>
}
const s=StyleSheet.create({
 hero:{borderRadius:22,padding:15,gap:9,overflow:'hidden',marginBottom:6},ring:{position:'absolute',width:180,height:180,borderRadius:90,borderWidth:1,right:-62,top:-75},innerRing:{width:124,height:124,borderRadius:62,right:-34,top:-47},
 top:{flexDirection:'row',alignItems:'center',gap:9},icon:{width:40,height:40,borderRadius:13,alignItems:'center',justifyContent:'center'},kicker:{fontSize:10,letterSpacing:1,fontWeight:'800',flex:1},title:{color:'#FFFFFF',fontSize:23,lineHeight:28,fontWeight:'900',letterSpacing:-.5},description:{color:'#DBE7E5',fontSize:13,lineHeight:19},
 metrics:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:4},metric:{flex:1,minWidth:86,padding:9,borderRadius:11,backgroundColor:'#FFFFFF0F',borderWidth:1,borderColor:'#FFFFFF24',gap:3},value:{fontSize:21,lineHeight:25,fontWeight:'900'},label:{color:'#E0E8E6',fontSize:11,lineHeight:15,fontWeight:'600'},progress:{height:5,borderRadius:4,overflow:'hidden',backgroundColor:'#E2E9E5',marginTop:5},fill:{height:5,borderRadius:4}
});
