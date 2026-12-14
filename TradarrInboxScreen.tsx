import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AccessibilityInfo,Animated,AppState,Easing,StyleSheet,Text,View} from 'react-native';
import {Bell,MessageCircle} from 'lucide-react-native';
import {MotionPressable,NavPill} from './Motion';
import {supabase} from './lib/supabase';
import {resolveNotificationTarget} from './lib/notificationDestination';
import {theme} from './theme';
import type {InlinePreview} from './lib/inlineTestJobs';
import UnifiedMessagesScreen from './UnifiedMessagesScreen';
import TradarrNotificationsScreen from './TradarrNotificationsScreen';
import type {TradarrAlert} from './TradarrNotificationsScreen';

type Tab='messages'|'notifications';
type Props={
 role:'customer'|'tradesperson';
 onOpenOther:(notice:TradarrAlert)=>void;
 initialConversationId?:string|null;
 openActivity?:boolean;
 resetRequest?:number;
 onNativeIntentConsumed?:()=>void;
 onOpenSandbox?:()=>void;
 inlinePreview?:InlinePreview;
};

export default function TradarrInboxScreen({role,onOpenOther,
 initialConversationId=null,openActivity=false,onNativeIntentConsumed,resetRequest=0,onOpenSandbox,inlinePreview}:Props){
 const [tab,setTab]=useState<Tab>('messages');
 const switchMotion=useRef(new Animated.Value(1)).current;
 useEffect(()=>{
  let active=true;
  switchMotion.stopAnimation();switchMotion.setValue(0);
  void AccessibilityInfo.isReduceMotionEnabled().then(reduced=>{
   if(!active)return;
   if(reduced){switchMotion.setValue(1);return;}
   Animated.timing(switchMotion,{
    toValue:1,duration:220,easing:Easing.out(Easing.cubic),
    useNativeDriver:true
   }).start();
  }).catch(()=>{if(active)switchMotion.setValue(1);});
  return()=>{active=false;switchMotion.stopAnimation();};
 },[tab,switchMotion]);
 const [threadOpen,setThreadOpen]=useState(false);
 const threadWasOpenedRef=useRef(false);
 const [targetConversationId,setTargetConversationId]=useState<string|null>(null);
 const [unreadMessages,setUnreadMessages]=useState(0);
 const [unreadNotifications,setUnreadNotifications]=useState(0);
 // A notification tap can arrive while the app was closed or while its Inbox
 // is already mounted. Only the App-level authenticated lookup supplies this ID.
 useEffect(()=>{
  if(initialConversationId){
   setTargetConversationId(initialConversationId);
   setThreadOpen(false);
   threadWasOpenedRef.current=false;
   setTab('messages');
   onNativeIntentConsumed?.();
  }else if(openActivity){
   setTab('notifications');
   onNativeIntentConsumed?.();
  }
 // The intent clears itself once consumed, so callback identity is not an input.
 },[initialConversationId,openActivity]);

 const refreshCounts=useCallback(async()=>{
  const {data:{user}}=await supabase.auth.getUser();
  if(!user)return;
  const [notifications,messages]=await Promise.all([
   supabase.from('tradarr_notifications').select('id',{count:'exact',head:true})
    .eq('recipient_id',user.id).is('read_at',null),
   supabase.rpc('tradarr_unread_conversation_counts')
  ]);
  if(!notifications.error)setUnreadNotifications(notifications.count||0);
  if(!messages.error&&Array.isArray(messages.data)){
   setUnreadMessages(messages.data.reduce(
    (sum:number,entry:any)=>sum+(Number(entry.unread_count)||0),0));
  }
 },[]);

 useEffect(()=>{
  let alive=true;
  let channel:ReturnType<typeof supabase.channel>|null=null;
  void refreshCounts();
  const subscribe=async()=>{
   const {data:{user}}=await supabase.auth.getUser();
   if(!alive||!user)return;
   channel=supabase.channel('tradarr-inbox-alert-badges-'+user.id)
    .on('postgres_changes',{
      event:'*',schema:'public',table:'tradarr_notifications',
      filter:'recipient_id=eq.'+user.id,
    },()=>{if(alive)void refreshCounts()}).subscribe();
  };
  void subscribe();
  const foreground=AppState.addEventListener('change',state=>{
   if(state==='active'&&alive)void refreshCounts();
  });
  const timer=setInterval(()=>{
   if(alive&&AppState.currentState==='active')void refreshCounts();
  },45000);
  return()=>{
   alive=false;foreground.remove();clearInterval(timer);
   if(channel)void supabase.removeChannel(channel);
  };
 },[refreshCounts]);

 const handleThreadChange=useCallback((open:boolean)=>{
  if(open)threadWasOpenedRef.current=true;
  setThreadOpen(open);
  // Do not clear a notification's target when the Messages tab first mounts.
  // Clear it only when the user actually backs out of an opened conversation.
  if(!open&&threadWasOpenedRef.current){
    threadWasOpenedRef.current=false;
    setTargetConversationId(null);
  }
 },[]);

 const openAlert=useCallback((notice:TradarrAlert)=>{
  if(notice.kind==='message'){
    setTargetConversationId(resolveNotificationTarget(role,notice.kind,notice.data).conversationId);
    setTab('messages');
    return;
  }
  onOpenOther(notice);
 },[onOpenOther,role]);

 const lastReset=useRef(resetRequest);
 useEffect(()=>{
  if(lastReset.current===resetRequest)return;
  lastReset.current=resetRequest;
  if(tab==='notifications'){setTargetConversationId(null);threadWasOpenedRef.current=false;setThreadOpen(false);setTab('messages');}
 },[resetRequest,tab]);
 const select=(next:Tab)=>{
  if(next===tab)return;
  setTargetConversationId(null);
  threadWasOpenedRef.current=false;
  setThreadOpen(false);
  setTab(next);
  void refreshCounts();
 };

 return <View style={s.root}>
  {!threadOpen?<View style={s.top}>
    <View style={s.titleRow}><Text style={s.title}>Inbox</Text>
    {tab==='messages'&&inlinePreview?<MotionPressable onPress={inlinePreview.toggle} accessibilityRole="button" accessibilityLabel="Toggle test messages" accessibilityState={{selected:inlinePreview.enabled}} style={s.testToggle}><View style={[s.testDot,{backgroundColor:inlinePreview.enabled?'#287E66':'#9AA8A6'}]}/><Text style={s.testToggleText}>Test data · {inlinePreview.enabled?'hide':'show'}</Text></MotionPressable>:null}</View>
    <View style={s.segment}>
      {([
       {key:'messages',label:'Messages',Icon:MessageCircle,count:unreadMessages},
       {key:'notifications',label:'Activity',Icon:Bell,count:unreadNotifications},
      ] as const).map(({key,label,Icon,count})=>{
       const selected=tab===key;
       return <MotionPressable key={key} onPress={()=>select(key)}
        accessibilityRole="tab" accessibilityLabel={label}
        accessibilityState={{selected}}
        pressScale={0.987} disableFlash
        style={s.segmentButton}>
        <NavPill active={selected} background={theme.colors.darkTeal} height={43}>
         <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7}}>
          <Icon size={18} color={selected?theme.colors.white:theme.colors.teal}/>
          <Text style={[s.segmentLabel,selected&&s.selectedLabel]}>{label}</Text>
          {count>0?<View style={[s.count,selected&&s.selectedCount]}>
            <Text style={[s.countText,selected&&s.selectedCountText]}>
             {count>99?'99+':count}
            </Text>
          </View>:null}
         </View>
        </NavPill>
       </MotionPressable>;
      })}
    </View>
   </View>:null}
   <Animated.View style={{flex:1,
     opacity:switchMotion.interpolate({inputRange:[0,1],outputRange:[.74,1]}),
     transform:[{translateY:switchMotion.interpolate({inputRange:[0,1],outputRange:[9,0]})}]
   }}>
   {tab==='messages'?
      <UnifiedMessagesScreen role={role} embedded resetRequest={resetRequest} inlinePreview={inlinePreview}
       onThreadChange={handleThreadChange}
       onUnreadCountChange={setUnreadMessages}
       targetConversationId={targetConversationId}
       onOpenJob={jobId=>onOpenOther({id:jobId,kind:role==='customer'?'job_status':'job_offer',
        title:'Open job',body:'',data:{jobId},created_at:new Date().toISOString(),read_at:null})}/>:
      <TradarrNotificationsScreen
        embedded onBack={()=>select('messages')}
        onOpen={openAlert} onUnreadCountChange={setUnreadNotifications}/>}
   </Animated.View>
 </View>;
}

const s=StyleSheet.create({
 root:{flex:1,backgroundColor:theme.colors.customerBackground},
 top:{paddingHorizontal:17,paddingTop:10,paddingBottom:9},
 titleRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap',marginBottom:13},title:{fontFamily:theme.font.editorial,fontSize:34,lineHeight:40,letterSpacing:-1,fontWeight:'900',color:theme.colors.ink},testToggle:{flexDirection:'row',alignItems:'center',gap:6,borderWidth:1,borderStyle:'dashed',borderColor:'#B7CBC5',borderRadius:22,paddingVertical:8,paddingHorizontal:11},testDot:{width:6,height:6,borderRadius:3},testToggleText:{fontSize:12,fontWeight:'700',color:theme.colors.teal},
 subtitle:{fontSize:12,color:theme.colors.muted,marginTop:4,marginBottom:15},
 segment:{backgroundColor:'#E7ECE8',padding:4,borderRadius:27,
  flexDirection:'row',gap:5},
 segmentButton:{flex:1,minWidth:0,height:43,borderRadius:23,flexDirection:'row',
  alignItems:'center',justifyContent:'center',gap:7,paddingHorizontal:7},
 selected:{backgroundColor:theme.colors.darkTeal},
 segmentLabel:{fontSize:15,fontWeight:'800',color:theme.colors.teal},
 selectedLabel:{color:theme.colors.white},
 count:{minWidth:20,height:20,paddingHorizontal:4,borderRadius:10,
  justifyContent:'center',alignItems:'center',backgroundColor:theme.colors.darkTeal},
 countText:{fontSize:10,fontWeight:'900',color:theme.colors.white},
 selectedCount:{backgroundColor:'#FFFFFF'},
 selectedCountText:{color:theme.colors.darkTeal},
});
