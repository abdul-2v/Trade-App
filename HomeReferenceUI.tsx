import React from 'react';
import {ActivityIndicator,Platform,Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {ArrowRight,Clock3,Droplet,MapPin,Power,Wrench,X,Zap} from 'lucide-react-native';
import {MotionPressable} from './Motion';

const ink='#10272C',green='#206D58',orange='#E6633E',muted='#637476';

export function homeOfferAge(iso:string|undefined,now:number){
 const date=iso?Date.parse(iso):NaN;
 if(!Number.isFinite(date))return '';
 const min=Math.max(0,Math.floor((now-date)/60000));
 return min<1?'Just now':min<60?min+'m ago':min<1440?Math.floor(min/60)+'h ago':Math.floor(min/1440)+'d ago';
}
export function homeAvailabilityTime(until:string|null,now:number){
 const end=until?Date.parse(until):NaN;
 if(!Number.isFinite(end))return '';
 const mins=Math.max(0,Math.ceil((end-now)/60000));
 return mins>=60?Math.floor(mins/60)+'h '+String(mins%60)+'m left':mins+'m left';
}

export function homePublicArea(value:string|null|undefined){
 const raw=String(value||'').trim(),district=raw.toUpperCase().match(/\b[A-Z]{1,2}\d[A-Z\d]?\b/)?.[0];
 if(district)return district;
 return /^[a-z][a-z ]{1,28}$/i.test(raw)&&!/(street|road|lane|drive|close|avenue|house|flat|court|crescent|way|walk|place|terrace)/i.test(raw)?raw:'';
}
export function homeRequestTitle(value:string){return value?value[0].toUpperCase()+value.slice(1):'Work request';}
export function homeRequestDetail(value:string){return (value||'').split("Customer's budget, not an agreed price:")[0].trim();}
type AvailabilityProps={online:boolean|null;busy:boolean;failed:boolean;remaining:string;area:string;compact?:boolean;onToggle:()=>void};
export function HomeAvailabilityButton({online,busy,failed,remaining,area,compact=false,onToggle}:AvailabilityProps){
 const android=Platform.OS==='android';
 const waiting=online===null&&!failed;
 const disabled=busy||waiting;
 const title=busy?'Updating availability…':waiting?'Checking availability…':online===null?'Retry availability':online?'Go offline':'Go online';
 const subtitle=busy?'Saving your status':waiting?'Getting your saved status':online===null?'Could not check your status':online?'Online'+(remaining?' · '+remaining:area?' · '+area:''):'Start receiving urgent job offers';
 return <Pressable style={({pressed})=>[s.availability,android&&s.androidAvailability,compact&&s.compactAvailability,online===true?s.availabilityOnline:online===false&&!busy?s.availabilityOffline:null,pressed&&!disabled&&s.availabilityPressed]}
   onPress={onToggle} disabled={disabled} accessibilityRole="button" accessibilityLabel={title} accessibilityHint={subtitle} accessibilityState={{disabled,busy:busy||waiting}}>
   <View style={[s.availabilityGlyph,compact&&s.compactAvailabilityGlyph,online===false&&!busy&&s.availabilityGlyphOffline]} pointerEvents="none">{busy||waiting?<ActivityIndicator color="white"/>:<Power size={compact?20:23} strokeWidth={2.1} color="white"/>}</View>
   <View style={s.availabilityCopy}><Text style={s.availabilityTitle} numberOfLines={android?2:1}>{title}</Text><Text style={s.availabilitySubtitle} numberOfLines={android?2:1}>{subtitle}</Text></View>
   {!disabled?<ArrowRight size={19} color="white" style={{marginRight:16}}/>:null}
 </Pressable>;
}

type RequestProps={trade:string;title:string;detail:string;location?:string;kind:string;age:string;distance:number;score:number|null;urgent:boolean;countdown:string;budget:string;stale:boolean;compact?:boolean;onPass:()=>void;onReview:()=>void};
export function HomeReferenceRequestCard({trade,title,detail,location,kind,age,distance,score,urgent,countdown,budget,stale,compact=false,onPass,onReview}:RequestProps){
 const android=Platform.OS==='android';
 const {fontScale,width}=useWindowDimensions();
 const stacked=fontScale>1.25||width<330;
 const tight=compact&&!stacked;
 const footerStacked=stacked||(android&&(!tight||width<360));
 const Icon=/plumb|heating|gas|drain/i.test(trade)?Droplet:Wrench;
 const known=Number.isFinite(distance)&&distance>=0;
 const label=score==null?'Fit unavailable':score>=85?'Great fit':score>=65?'Good fit':score>=40?'Partial fit':'Low fit';
 const badgeColor=score!=null&&score>=65?green:muted;
 return <View style={[s.card,android&&s.androidCard,tight&&s.compactCard,urgent&&s.cardUrgent]}>
  <View style={[s.requestTop,tight&&s.compactRequestTop,stacked&&s.androidStackedTop]}>
   <View style={[s.distanceGraphic,android&&s.androidRadar,tight&&s.compactDistanceGraphic]} accessibilityRole="image" accessibilityLabel={known?distance.toFixed(1)+' miles away':'Distance unavailable'}>
    <View pointerEvents="none" style={[s.outerRing,tight&&s.compactOuterRing]}/><View pointerEvents="none" style={[s.middleRing,tight&&s.compactMiddleRing]}/><View pointerEvents="none" style={[s.innerRing,tight&&s.compactInnerRing]}/>
    <View pointerEvents="none" style={[s.bearingLine,tight&&s.compactBearingLine]}/><View pointerEvents="none" style={[s.origin,tight&&s.compactOrigin]}/>
    <View pointerEvents="none" style={[s.requestPin,tight&&s.compactRequestPin,urgent&&{backgroundColor:'#B42318'}]}>{urgent?<Zap size={12} color="#FFFFFF"/>:<Icon size={12} color="#FFFFFF"/>}</View>
    <Text style={[s.distanceText,android&&{backgroundColor:'#FCE8E0'}]}>{known?distance.toFixed(1)+' mi':'— mi'}</Text>
   </View>
   <View style={[s.requestText,tight&&s.compactRequestText,stacked&&{flexBasis:'100%'}]}>
    <View style={[s.eyebrow,stacked&&{flexWrap:'wrap'}]}><Icon size={12} color={orange}/><Text style={s.tradeMeta} numberOfLines={1}>{trade}{age?' · '+age:''}</Text>
     <View style={s.fit} accessible accessibilityLabel={urgent?'Urgent call-out':label+(score==null?'':', '+score+' percent trade and proximity match, not a qualification check')}><View style={[s.fitDot,{backgroundColor:urgent?'#B42318':badgeColor}]}/><Text style={[s.fitText,{color:urgent?'#B42318':badgeColor}]} numberOfLines={1}>{urgent?'Urgent':label}</Text></View>
    </View>
    <Text style={s.requestTitle} numberOfLines={stacked?undefined:2}>{title}</Text>
    {detail&&detail!==title?<Text style={s.requestDetail} numberOfLines={stacked?undefined:2}>{detail}</Text>:null}
    {urgent?<View style={s.metaItem}><Clock3 size={12} color="#B42318"/><Text style={s.urgentTimer} numberOfLines={1}>{countdown==='Time unknown'?'Response time unavailable':countdown+' left to respond'}</Text></View>:null}
    <View style={s.requestMeta}>{location?<View style={s.metaItem}><MapPin size={12} color={muted}/><Text style={s.metaText} numberOfLines={1}>{location}</Text></View>:null}
      <View style={s.metaItem}><Clock3 size={12} color={muted}/><Text style={s.metaText} numberOfLines={1}>{kind}</Text></View>
    </View>
    {stale?<Text style={s.urgentTimer}>Last loaded request · refresh to confirm</Text>:null}
   </View>
  </View>
  <View style={[s.requestFooter,tight&&s.compactFooter,footerStacked&&s.androidFooter]}>
   <View style={[s.budget,footerStacked&&s.androidBudget]}><Text style={s.budgetLabel} accessibilityLabel={urgent?'Call-out pricing':'Customer budget, not an agreed price'}>{urgent?'Call-out pricing':'Customer budget'}</Text><Text style={s.budgetValue} numberOfLines={2}>{budget}</Text></View>
   <MotionPressable accessibilityRole="button" accessibilityLabel="Hide this request from homepage" onPress={onPass} style={[s.pass,android&&s.androidPass]}><X size={19} color={muted}/></MotionPressable>
   <MotionPressable accessibilityRole="button" accessibilityLabel={urgent?'Review urgent call-out':'View request'} onPress={onReview} style={[s.review,footerStacked&&s.androidReview,urgent&&{backgroundColor:'#B42318'}]}>
    <Text style={[s.reviewText,android&&{flexShrink:1,textAlign:'center'}]} numberOfLines={stacked?undefined:1}>{urgent?'View call-out':'View request'}</Text><ArrowRight size={16} color="#FFFFFF"/>
   </MotionPressable>
  </View>
 </View>;
}
const s=StyleSheet.create({
 compactAvailability:{height:50,minHeight:50,paddingVertical:3,bottom:10,left:10,right:10,gap:8},
 compactAvailabilityGlyph:{width:38,height:38,borderRadius:20,marginLeft:6},
 compactCard:{padding:10,borderRadius:18},
 compactRequestTop:{gap:10},compactRequestText:{gap:4},
 compactDistanceGraphic:{width:82,minHeight:90,borderRadius:14},
 compactOuterRing:{width:90,height:90,borderRadius:45,top:2,left:-4},
 compactMiddleRing:{width:64,height:64,borderRadius:32,top:15,left:9},
 compactInnerRing:{width:37,height:37,borderRadius:19,top:29,left:23},
 compactOrigin:{top:41,left:35},compactBearingLine:{top:31,left:41,width:21},compactRequestPin:{top:11,right:9,width:24,height:24},
 compactFooter:{paddingTop:8,marginTop:8,gap:7},
 androidAvailability:{height:undefined,minHeight:57,paddingVertical:6},
 androidCard:{borderRadius:14,padding:10},
 androidRadar:{backgroundColor:'#FCE8E0',borderRadius:13},
 androidStackedTop:{flexWrap:'wrap',alignItems:'flex-start'},
 androidFooter:{flexWrap:'wrap',paddingTop:8,marginTop:9},
 androidBudget:{flexBasis:'100%',flexGrow:0,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 androidPass:{width:48,height:48},
 androidReview:{flex:1,minHeight:48,height:undefined,paddingVertical:9},

 availability:{position:'absolute',left:14,right:14,bottom:13,height:57,borderRadius:32,backgroundColor:ink,zIndex:5,flexDirection:'row',alignItems:'center',gap:11,
  shadowColor:'#10272C',shadowOpacity:.16,shadowOffset:{width:0,height:4},shadowRadius:8,elevation:5},
 availabilityOffline:{backgroundColor:ink},availabilityOnline:{backgroundColor:green},availabilityPressed:{opacity:.88,transform:[{scale:.985}]},
 availabilityGlyph:{height:43,width:43,borderRadius:24,backgroundColor:'#FFFFFF24',marginLeft:7,alignItems:'center',justifyContent:'center'},
 availabilityGlyphOffline:{backgroundColor:orange,borderWidth:3,borderColor:'#F0907044'},
 availabilityCopy:{flex:1,minWidth:0,gap:1},availabilityTitle:{fontSize:15,fontWeight:'700',color:'#FFFFFF',letterSpacing:-.2},
 availabilitySubtitle:{fontSize:11.5,color:'#FFFFFF',opacity:.88,lineHeight:15},
 card:{borderWidth:1,borderColor:'#E5EBE8',borderRadius:21,backgroundColor:'#FFFFFF',padding:12,overflow:'hidden'},
 cardUrgent:{borderColor:'#E6B4AA'},
 requestTop:{flexDirection:'row',gap:12,alignItems:'stretch'},
 distanceGraphic:{width:94,minHeight:112,borderRadius:16,backgroundColor:'#F0F3F1',position:'relative',overflow:'hidden',alignItems:'center',justifyContent:'center'},
 outerRing:{position:'absolute',width:104,height:104,borderRadius:52,borderWidth:1,borderColor:'#D8E1DE',top:8,left:-5},
 middleRing:{position:'absolute',width:76,height:76,borderRadius:38,borderWidth:1,borderStyle:'dashed',borderColor:'#D1DDDA',top:22,left:9},
 innerRing:{position:'absolute',width:42,height:42,borderRadius:21,borderWidth:1,borderColor:'#D1DDDA',top:39,left:26},
 origin:{position:'absolute',top:53,left:40,width:13,height:13,borderRadius:7,backgroundColor:ink,borderWidth:3,borderColor:'white'},
 bearingLine:{position:'absolute',top:42,left:47,width:25,height:1.5,backgroundColor:'#C8D4D0',transform:[{rotate:'-48deg'}]},
 requestPin:{position:'absolute',top:20,right:12,width:25,height:25,borderRadius:13,borderWidth:2,borderColor:'#F8C7B4',backgroundColor:orange,alignItems:'center',justifyContent:'center'},
 distanceText:{position:'absolute',bottom:7,color:ink,fontSize:12,fontWeight:'700',backgroundColor:'#F0F3F1',paddingHorizontal:3},
 requestText:{flex:1,minWidth:0,gap:5,paddingVertical:1},
 eyebrow:{flexDirection:'row',alignItems:'center',gap:4},
 tradeMeta:{color:muted,fontSize:11,flex:1,minWidth:0},
 fit:{flexDirection:'row',alignItems:'center',gap:3,flexShrink:0},
 fitDot:{width:5,height:5,borderRadius:3},fitText:{fontSize:10,fontWeight:'600'},
 requestTitle:{fontSize:16,lineHeight:21,color:ink,fontWeight:'700',letterSpacing:-.35},
 requestDetail:{fontSize:12.5,lineHeight:17,color:muted},
 requestMeta:{flexDirection:'row',flexWrap:'wrap',gap:7,alignItems:'center',marginTop:2},
 metaItem:{flexDirection:'row',alignItems:'center',gap:3,maxWidth:'100%',flexShrink:1},
 metaText:{fontSize:11.5,color:'#435B5F',flexShrink:1},
 urgentTimer:{fontSize:11,color:'#B42318',fontWeight:'600'},
 requestFooter:{flexDirection:'row',alignItems:'center',gap:9,borderTopWidth:1,borderTopColor:'#EBEFED',paddingTop:12,marginTop:12},
 budget:{flex:1,minWidth:0,gap:3},
 budgetLabel:{fontSize:11,color:muted},
 budgetValue:{fontSize:18,fontWeight:'700',lineHeight:23,color:ink,letterSpacing:-.35},
 pass:{height:44,width:44,borderRadius:22,borderWidth:1,borderColor:'#E3E9E6',alignItems:'center',justifyContent:'center'},
 review:{minHeight:48,minWidth:122,borderRadius:24,backgroundColor:'#B34A2C',paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
 reviewText:{fontSize:13,fontWeight:'600',color:'#FFFFFF'},
});
