import React,{useState} from 'react';
import {StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowUpRight,ChevronRight,Search,X} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {usePhoneViewport} from './PhoneLayout';
import {theme} from './theme';

const C=theme.colors;
const tones=[{bg:'#E4EFEB',ink:'#245758'},{bg:'#FBE7DF',ink:'#B64B2E'}];
export type CategoryCardItem={id:string;title:string;detail:string;renderIcon:(color:string,size:number)=>React.ReactNode;onOpen:()=>void};
export default function ToolCategoryCards({items,featuredTitle='Get started',listTitle='More tools'}:{items:CategoryCardItem[];featuredTitle?:string;listTitle?:string}){
 const [query,setQuery]=useState('');
 const {width,fontScale}=usePhoneViewport();
 const stack=width<300||fontScale>1.4;
 const q=query.trim().toLowerCase();
 const shown=items.filter(t=>!q||q.split(/\s+/).every(word=>(t.title+' '+t.detail).toLowerCase().includes(word)));
 const featured=q?[]:shown.slice(0,2);
 const remaining=shown.slice(featured.length);
 const tile=(t:CategoryCardItem,i:number,hero:boolean)=>{
  const tone=tones[i%tones.length];
  const glyph=<View style={[s.glyph,hero&&s.heroGlyph,{backgroundColor:tone.bg}]}>{t.renderIcon(tone.ink,hero?25:21)}</View>;
  return <MotionPressable key={t.id} onPress={t.onOpen} accessibilityRole="button" accessibilityLabel={'Open '+t.title} accessibilityHint={t.detail} pressScale={.98}
   style={hero?[s.tile,stack&&s.stackTile]:[s.row,i>featured.length&&s.divider]}>
   {hero?<View style={s.top}>{glyph}<ArrowUpRight color="#D55B36" size={20}/></View>:glyph}
   <View style={hero?s.copy:s.flex}><Text style={hero?s.title:s.rowTitle}>{t.title}</Text><Text style={s.detail}>{t.detail}</Text></View>
   {!hero&&<ChevronRight color={C.teal} size={19}/>}
  </MotionPressable>;
 };
 return <View style={s.root}>
  <View style={s.search}><Search size={21} color={C.teal}/><TextInput value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} placeholder="Search tools" placeholderTextColor={C.muted} accessibilityLabel="Search tools in this category" style={s.input}/>{!!query&&<MotionPressable style={s.clear} accessibilityLabel="Clear category search" onPress={()=>setQuery('')}><X size={18} color={C.teal}/></MotionPressable>}</View>
  {!!featured.length&&<><Text accessibilityRole="header" style={s.heading}>{featuredTitle}</Text><View style={[s.grid,stack&&s.stack]}>{featured.map((t,i)=>tile(t,i,true))}{featured.length===1&&!stack&&<View style={s.flex}/>}</View></>}
  <View style={s.head}><Text accessibilityRole="header" style={s.heading}>{q?'Search results':remaining.length?listTitle:'All tools'}</Text><Text style={s.detail} accessibilityLiveRegion="polite">{q?shown.length+' found':items.length+' tools'}</Text></View>
  {!!remaining.length?<View style={s.list}>{remaining.map((t,i)=>tile(t,i+featured.length,false))}</View>:!shown.length?<Text style={s.detail}>No matching tools. Try another search.</Text>:null}
 </View>;
}
const s=StyleSheet.create({
 root:{gap:10},search:{minHeight:46,borderWidth:1,borderColor:C.line,borderRadius:15,backgroundColor:C.white,paddingLeft:12,flexDirection:'row',alignItems:'center',gap:8},
 input:{flex:1,minWidth:0,minHeight:44,color:C.ink,fontSize:15,paddingRight:8},clear:{width:44,minHeight:44,alignItems:'center',justifyContent:'center'},
 head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},heading:{fontSize:17,fontWeight:'800',color:C.ink,flexShrink:1},
 grid:{flexDirection:'row',gap:10,alignItems:'stretch'},stack:{flexDirection:'column'},stackTile:{flex:0},
 tile:{flex:1,minWidth:0,borderWidth:1,borderColor:C.line,borderRadius:16,backgroundColor:C.white,padding:12,minHeight:108,gap:7},
 top:{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between'},copy:{gap:3},flex:{flex:1,minWidth:0},
 glyph:{width:37,height:37,borderRadius:11,alignItems:'center',justifyContent:'center'},heroGlyph:{width:43,height:43,borderRadius:13},
 title:{fontSize:15,fontWeight:'800',color:C.ink},rowTitle:{fontSize:14,fontWeight:'800',color:C.ink},detail:{fontSize:12.5,color:C.muted,flexShrink:1},
 list:{backgroundColor:C.white,borderWidth:1,borderColor:C.line,borderRadius:16,paddingHorizontal:10},
 row:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:9,minHeight:54},divider:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:C.line}
});
