import React,{useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowUpRight,ChevronRight,Search,X} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {usePhoneViewport} from './PhoneLayout';
import {theme} from './theme';

const C=theme.colors;
const tone={bg:'#DCEEE6',ink:'#176B56'};
export type CategoryCardItem={id:string;title:string;detail:string;renderIcon:(color:string,size:number)=>React.ReactNode;onOpen:()=>void};
export default function ToolCategoryCards({items,featuredTitle='Get started',listTitle='More tools'}:{items:CategoryCardItem[];featuredTitle?:string;listTitle?:string}){
 const [query,setQuery]=useState('');
 const {width,fontScale}=usePhoneViewport();
 const stack=width<660||fontScale>1.15;
 const q=query.trim().toLowerCase();
 const shown=items.filter(t=>!q||q.split(/\s+/).every(word=>(t.title+' '+t.detail).toLowerCase().includes(word)));
 const featured=q?[]:shown.slice(0,2);
 const remaining=shown.slice(featured.length);
 const tile=(t:CategoryCardItem,i:number,hero:boolean)=>{
  const glyph=<View importantForAccessibility="no-hide-descendants" style={[s.glyph,hero&&s.heroGlyph,{backgroundColor:tone.bg}]}>{t.renderIcon(tone.ink,hero?24:22)}</View>;
  return <MotionPressable key={t.id} onPress={t.onOpen} accessibilityRole="button" accessibilityLabel={'Open '+t.title} accessibilityHint={t.detail} pressScale={.985}
   style={hero?[s.tile,stack&&s.stackTile]:[s.row,i>featured.length&&s.divider]}>
   {glyph}
   <View style={s.copy}><Text style={hero?s.title:s.rowTitle}>{t.title}</Text><Text style={s.detail}>{t.detail}</Text></View>
   <View style={s.arrow}>{hero?<ArrowUpRight color={tone.ink} size={19}/>:<ChevronRight color={C.teal} size={19}/>}</View>
  </MotionPressable>;
 };
 return <View style={s.root}>
  <View style={s.search}><Search size={21} color={C.teal}/><TextInput value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} placeholder="Search tools" placeholderTextColor={C.muted} accessibilityLabel="Search tools in this category" style={s.input}/>{!!query&&<MotionPressable style={s.clear} accessibilityLabel="Clear category search" onPress={()=>setQuery('')}><X size={18} color={C.teal}/></MotionPressable>}</View>
  {!!featured.length&&<><Text accessibilityRole="header" style={s.heading}>{featuredTitle}</Text><View style={[s.grid,stack&&s.stack]}>{featured.map((t,i)=>tile(t,i,true))}{featured.length===1&&!stack&&<View style={s.flex}/>}</View></>}
  {(remaining.length>0||!!q||!shown.length)&&<View style={s.head}><Text accessibilityRole="header" style={s.heading}>{q?'Search results':listTitle}</Text><Text style={s.detail} accessibilityLiveRegion="polite">{q?shown.length+' found':items.length+' tools'}</Text></View>}
  {!!remaining.length?<View style={s.list}>{remaining.map((t,i)=>tile(t,i+featured.length,false))}</View>:!shown.length?<Text style={s.detail}>No matching tools. Try another search.</Text>:null}
 </View>;
}
const s=StyleSheet.create({
 root:{gap:14},search:{minHeight:50,borderWidth:1,borderColor:C.line,borderRadius:16,backgroundColor:C.white,paddingLeft:13,flexDirection:'row',alignItems:'center',gap:9},
 input:{flex:1,minWidth:0,minHeight:48,color:C.ink,fontSize:16,paddingRight:8},clear:{width:44,minHeight:44,alignItems:'center',justifyContent:'center'},
 head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,marginTop:4},heading:{fontFamily:theme.font.heading,fontSize:18,fontWeight:'700',color:C.ink,flexShrink:1},
 grid:{flexDirection:'row',gap:10,alignItems:'stretch'},stack:{flexDirection:'column'},stackTile:{flex:0},
 tile:{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',borderWidth:1,borderColor:C.line,borderRadius:18,backgroundColor:C.white,padding:13,minHeight:78,gap:12},
 copy:{flex:1,minWidth:0,gap:4},flex:{flex:1,minWidth:0},
 glyph:{width:42,height:42,borderRadius:12,alignItems:'center',justifyContent:'center',flexShrink:0},heroGlyph:{width:46,height:46,borderRadius:14},
 title:{fontFamily:theme.font.heading,fontSize:17,fontWeight:'700',color:C.ink},rowTitle:{fontFamily:theme.font.heading,fontSize:16,fontWeight:'600',color:C.ink},detail:{fontFamily:theme.font.body,fontSize:14,color:C.muted,flexShrink:1},
 arrow:{width:24,alignItems:'center',justifyContent:'center',flexShrink:0},
 list:{backgroundColor:C.white,borderWidth:1,borderColor:C.line,borderRadius:18,paddingHorizontal:13},
 row:{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:13,minHeight:76},divider:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:C.line}
});
