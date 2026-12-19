import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Animated,PanResponder,Pressable,StyleSheet,Text,View} from 'react-native';
import {ArrowRight,ChevronRight,Clock3,Droplet,MapPin,Power,Wrench,X,Zap} from 'lucide-react-native';
import {MotionPressable,useReducedMotion} from './Motion';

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
type AvailabilityProps={online:boolean|null;busy:boolean;failed:boolean;remaining:string;area:string;onToggle:()=>void};
export function HomeAvailabilitySlider({online,busy,failed,remaining,area,onToggle}:AvailabilityProps){
 const [width,setWidth]=useState(0);
 const reduced=useReducedMotion();
 const offset=useRef(new Animated.Value(0)).current;
 const travel=Math.max(0,width-56);
 const latest=useRef({online,busy,failed,travel,onToggle,reduced});
 latest.current={online,busy,failed,travel,onToggle,reduced};
 const reset=()=>{if(latest.current.reduced){offset.setValue(0);return;}Animated.timing(offset,{toValue:0,duration:180,useNativeDriver:true}).start();};
 useEffect(()=>{offset.stopAnimation();offset.setValue(0);},[online,busy,offset]);
 const drag=useMemo(()=>PanResponder.create({
  onStartShouldSetPanResponder:()=>false,
  onMoveShouldSetPanResponder:(_,g)=>latest.current.online===false&&!latest.current.busy&&g.dx>5&&Math.abs(g.dx)>Math.abs(g.dy)*1.25,
  onPanResponderGrant:()=>offset.stopAnimation(),
  onPanResponderMove:(_,g)=>offset.setValue(Math.max(0,Math.min(latest.current.travel,g.dx))),
  onPanResponderRelease:(_,g)=>{
   const current=latest.current;
   if(current.online===false&&!current.busy&&current.travel>0&&g.dx>=current.travel*.70)current.onToggle();
   reset();
  },
  onPanResponderTerminate:reset,
  onPanResponderTerminationRequest:()=>false
 }),[offset]);
 const title=busy?'Updating availability…':online===null?(failed?'Check availability':'Checking availability…'):online?'Online'+(remaining?' · '+remaining:''):'Slide to go online';
 const subtitle=busy?'Confirming your status':online===null?(failed?'Tap to retry':'Getting your saved status'):online?(area?'Receiving requests in '+area:'Receiving nearby requests'):'Start receiving job requests';
 return <View style={[s.slider,online&&s.sliderOnline]} onLayout={e=>setWidth(e.nativeEvent.layout.width)}>
  {online===false&&!busy?<View style={s.slideTrack} {...drag.panHandlers}
    accessible accessibilityRole="button" accessibilityLabel="Slide to go online"
    accessibilityHint="Swipe the orange power button to the right, or activate with assistive technology"
    accessibilityActions={[{name:'activate',label:'Go online'}]}
    onAccessibilityAction={e=>{if(e.nativeEvent.actionName==='activate'&&!latest.current.busy)latest.current.onToggle()}}>
    <View style={s.sliderCopyOffline} pointerEvents="none"><Text style={s.sliderTitle} numberOfLines={1}>{title}</Text><Text style={s.sliderSubtitle} numberOfLines={1}>{subtitle}</Text></View>
    <View style={s.chevrons} pointerEvents="none"><ChevronRight size={16} color="#809495"/><ChevronRight size={16} color="#AAB9B9" style={{marginLeft:-6}}/></View>
    <Animated.View pointerEvents="none" style={[s.powerThumb,s.offThumb,{transform:[{translateX:offset}]}]}><Power size={22} strokeWidth={2.1} color="#FFFFFF"/></Animated.View>
   </View>:<Pressable style={s.slideTrack} onPress={onToggle} disabled={busy||(online===null&&!failed)}
    accessibilityRole="button" accessibilityLabel={online?'Go offline':failed?'Retry availability':'Checking availability'} accessibilityState={{disabled:busy||(online===null&&!failed),busy}}>
    <View style={s.sliderCopyOnline}><Text style={s.sliderTitle} numberOfLines={1}>{title}</Text><Text style={s.sliderSubtitle} numberOfLines={1}>{subtitle}</Text></View>
    <View style={[s.powerThumb,s.onThumb]}>{busy||online===null&&!failed?<ActivityIndicator color={green}/>:<Power size={22} strokeWidth={2.1} color={green}/>}</View>
   </Pressable>}
 </View>;
}

type RequestProps={trade:string;title:string;detail:string;location?:string;kind:string;age:string;distance:number;score:number|null;urgent:boolean;countdown:string;budget:string;stale:boolean;onPass:()=>void;onReview:()=>void};
export function HomeReferenceRequestCard({trade,title,detail,location,kind,age,distance,score,urgent,countdown,budget,stale,onPass,onReview}:RequestProps){
 const Icon=/plumb|heating|gas|drain/i.test(trade)?Droplet:Wrench;
 const known=Number.isFinite(distance)&&distance>=0;
 const label=score==null?'Fit unavailable':score>=85?'Great fit':score>=65?'Good fit':score>=40?'Partial fit':'Low fit';
 const badgeColor=score!=null&&score>=65?green:muted;
 return <View style={[s.card,urgent&&s.cardUrgent]}>
  <View style={s.requestTop}>
   <View style={s.distanceGraphic} accessibilityRole="image" accessibilityLabel={known?distance.toFixed(1)+' miles away':'Distance unavailable'}>
    <View pointerEvents="none" style={s.outerRing}/><View pointerEvents="none" style={s.middleRing}/><View pointerEvents="none" style={s.innerRing}/>
    <View pointerEvents="none" style={s.bearingLine}/><View pointerEvents="none" style={s.origin}/>
    <View pointerEvents="none" style={[s.requestPin,urgent&&{backgroundColor:'#B42318'}]}>{urgent?<Zap size={12} color="#FFFFFF"/>:<Icon size={12} color="#FFFFFF"/>}</View>
    <Text style={s.distanceText}>{known?distance.toFixed(1)+' mi':'— mi'}</Text>
   </View>
   <View style={s.requestText}>
    <View style={s.eyebrow}><Icon size={12} color={orange}/><Text style={s.tradeMeta} numberOfLines={1}>{trade}{age?' · '+age:''}</Text>
     <View style={s.fit} accessible accessibilityLabel={urgent?'Urgent call-out':label+(score==null?'':', '+score+' percent trade and proximity match, not a qualification check')}><View style={[s.fitDot,{backgroundColor:urgent?'#B42318':badgeColor}]}/><Text style={[s.fitText,{color:urgent?'#B42318':badgeColor}]} numberOfLines={1}>{urgent?'Urgent':label}</Text></View>
    </View>
    <Text style={s.requestTitle} numberOfLines={2}>{title}</Text>
    {detail&&detail!==title?<Text style={s.requestDetail} numberOfLines={2}>{detail}</Text>:null}
    {urgent?<View style={s.metaItem}><Clock3 size={12} color="#B42318"/><Text style={s.urgentTimer} numberOfLines={1}>{countdown==='Time unknown'?'Response time unavailable':countdown+' left to respond'}</Text></View>:null}
    <View style={s.requestMeta}>{location?<View style={s.metaItem}><MapPin size={12} color={muted}/><Text style={s.metaText} numberOfLines={1}>{location}</Text></View>:null}
      <View style={s.metaItem}><Clock3 size={12} color={muted}/><Text style={s.metaText} numberOfLines={1}>{kind}</Text></View>
    </View>
    {stale?<Text style={s.urgentTimer}>Last loaded request · refresh to confirm</Text>:null}
   </View>
  </View>
  <View style={s.requestFooter}>
   <View style={s.budget}><Text style={s.budgetLabel} accessibilityLabel={urgent?'Call-out pricing':'Customer budget, not an agreed price'}>{urgent?'Call-out pricing':'Customer budget'}</Text><Text style={s.budgetValue} numberOfLines={2}>{budget}</Text></View>
   <MotionPressable accessibilityRole="button" accessibilityLabel="Hide this request from homepage" onPress={onPass} style={s.pass}><X size={19} color={muted}/></MotionPressable>
   <MotionPressable accessibilityRole="button" accessibilityLabel={urgent?'Review urgent call-out':'View request'} onPress={onReview} style={[s.review,urgent&&{backgroundColor:'#B42318'}]}>
    <Text style={s.reviewText} numberOfLines={1}>{urgent?'View call-out':'View request'}</Text><ArrowRight size={16} color="#FFFFFF"/>
   </MotionPressable>
  </View>
 </View>;
}
const s=StyleSheet.create({
 slider:{position:'absolute',left:14,right:14,bottom:13,height:57,borderRadius:32,backgroundColor:ink,zIndex:5,
  shadowColor:'#10272C',shadowOpacity:.12,shadowOffset:{width:0,height:4},shadowRadius:8,elevation:5,overflow:'hidden'},
 sliderOnline:{backgroundColor:green},
 slideTrack:{flex:1,position:'relative',justifyContent:'center'},
 sliderCopyOffline:{marginLeft:64,marginRight:42,gap:1},
 sliderCopyOnline:{marginLeft:16,marginRight:65,gap:1},
 sliderTitle:{fontSize:14,fontWeight:'700',color:'#FFFFFF',letterSpacing:-.15},
 sliderSubtitle:{fontSize:11.5,color:'#B9D0D0',lineHeight:15},
 chevrons:{position:'absolute',right:17,flexDirection:'row',alignItems:'center'},
 powerThumb:{position:'absolute',height:45,width:45,borderRadius:24,alignItems:'center',justifyContent:'center',top:6},
 offThumb:{left:6,backgroundColor:orange,borderWidth:3,borderColor:'#F0907044'},
 onThumb:{right:6,backgroundColor:'#FFFFFF'},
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
 pass:{height:42,width:42,borderRadius:22,borderWidth:1,borderColor:'#E3E9E6',alignItems:'center',justifyContent:'center'},
 review:{height:43,minWidth:122,borderRadius:24,backgroundColor:orange,paddingHorizontal:13,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
 reviewText:{fontSize:13,fontWeight:'600',color:'#FFFFFF'},
});
