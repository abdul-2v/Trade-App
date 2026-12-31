import GuideButton from './TradarGuide';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {AppState,Platform,StyleSheet,Text,View} from 'react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {resolveNotificationTarget} from './lib/notificationDestination';
import {customerVisual as CV} from './CustomerDesign';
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
 onThreadChange?:(open:boolean)=>void;
 onOpenLinkedJob?:(id:string)=>void;
};

export default function TradarrInboxScreen({role,onOpenOther,
 initialConversationId=null,openActivity=false,onNativeIntentConsumed,resetRequest=0,onOpenSandbox,inlinePreview,onThreadChange,onOpenLinkedJob}:Props){
 const customer=role==='customer';
 const androidHeader=Platform.OS==='android'&&role==='tradesperson';
 const [tab,setTab]=useState<Tab>('messages');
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
   setThreadOpen(false);threadWasOpenedRef.current=false;setTargetConversationId(null);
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

 useEffect(()=>{onThreadChange?.(threadOpen)},[threadOpen,onThreadChange]);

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
  {!threadOpen?<View style={[s.top,customer&&s.customerTop,androidHeader&&s.androidTop]}>
    <View style={s.titleRow}><View style={s.titleGroup}><Text style={[s.title,customer&&s.customerTitle,androidHeader&&s.androidTitle]}>Inbox</Text><GuideButton role={role} topic="inbox" light={androidHeader}/></View>
    {tab==='messages'&&inlinePreview?<MotionPressable onPress={inlinePreview.toggle} accessibilityRole="button" accessibilityLabel="Toggle test messages" accessibilityState={{selected:inlinePreview.enabled}} style={s.testToggle}><View style={[s.testDot,{backgroundColor:inlinePreview.enabled?'#287E66':'#9AA8A6'}]}/><Text style={[s.testToggleText,androidHeader&&{color:'#DCE9E7'}]}>Test {inlinePreview.enabled?'on':'off'}</Text></MotionPressable>:null}</View>
    <View style={[s.segment,customer&&s.customerSegment,androidHeader&&s.androidSegment]}>
      {([
       {key:'messages',label:'Messages',count:unreadMessages},
       {key:'notifications',label:'Activity',count:unreadNotifications},
      ] as const).map(({key,label,count})=>{
       const selected=tab===key;
       return <MotionPressable key={key} onPress={()=>select(key)}
        accessibilityRole="tab" accessibilityLabel={label}
        accessibilityState={{selected}}
        pressScale={0.987} disableFlash
        style={[s.segmentButton,selected&&s.selected,customer&&s.customerSegmentButton,customer&&selected&&s.customerSegmentSelected,androidHeader&&s.androidSegmentButton,androidHeader&&selected&&s.androidSegmentSelected]}>
        <Text style={[s.segmentLabel,selected&&s.selectedLabel,customer&&s.customerSegmentLabel,customer&&selected&&s.customerSelectedLabel,androidHeader&&{color:selected?theme.colors.ink:'white',flexShrink:1,textAlign:'center'}]}>{label}</Text>
        {count>0?<View style={[s.count,selected&&s.selectedCount]}>
          <Text style={[s.countText,selected&&s.selectedCountText]}>{count>99?'99+':count}</Text>
        </View>:null}
       </MotionPressable>;
      })}
    </View>
   </View>:null}
   <View style={{flex:1,minHeight:0}}>
   {tab==='messages'?
      <UnifiedMessagesScreen role={role} embedded resetRequest={resetRequest} inlinePreview={inlinePreview}
       onThreadChange={handleThreadChange}
       onUnreadCountChange={setUnreadMessages}
       targetConversationId={targetConversationId}
       onOpenJob={onOpenLinkedJob??(jobId=>onOpenOther({id:jobId,kind:role==='customer'?'job_status':'job_offer',
        title:'Open job',body:'',data:{jobId},created_at:new Date().toISOString(),read_at:null}))}/>:
      <TradarrNotificationsScreen
        embedded onBack={()=>select('messages')}
        onOpen={openAlert} onUnreadCountChange={setUnreadNotifications}/>}
   </View>
 </View>;
}

const s=StyleSheet.create({
 root:{flex:1,backgroundColor:'#FFFFFF'},
 top:{paddingHorizontal:16,paddingTop:9},
 titleRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap',marginBottom:3},
 titleGroup:{flexDirection:'row',alignItems:'center',gap:6,minWidth:0,flexShrink:1},
 title:{fontSize:28,lineHeight:35,letterSpacing:-.65,fontWeight:'700',color:theme.colors.ink},
 testToggle:{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:9,paddingHorizontal:4,marginLeft:'auto'},
 testDot:{width:6,height:6,borderRadius:3},testToggleText:{fontSize:11,fontWeight:'500',color:theme.colors.muted},
 segment:{flexDirection:'row',gap:23,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#E3E9E6'},
 segmentButton:{flexShrink:1,minWidth:0,minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:1,borderBottomWidth:2,borderBottomColor:'transparent'},
 selected:{borderBottomColor:theme.colors.darkTeal},
 segmentLabel:{fontSize:15,fontWeight:'500',color:theme.colors.muted},
 selectedLabel:{color:theme.colors.darkTeal,fontWeight:'600'},
 count:{minWidth:17,height:17,paddingHorizontal:4,borderRadius:9,justifyContent:'center',alignItems:'center',backgroundColor:'#EEF1F0'},
 countText:{fontSize:10,fontWeight:'700',color:theme.colors.muted},
 selectedCount:{backgroundColor:'#E6EFEB'},selectedCountText:{color:'#245958'},
 customerTop:{paddingTop:8,paddingBottom:8},
 customerTitle:{fontSize:CV.type.page,lineHeight:40},
 customerSegment:{marginTop:8,borderWidth:1,borderColor:CV.colors.border,borderRadius:24,backgroundColor:CV.colors.panel,padding:4,gap:4},
 customerSegmentButton:{flex:1,borderBottomWidth:0,borderRadius:20,paddingHorizontal:8,paddingVertical:8},
 customerSegmentSelected:{backgroundColor:theme.colors.darkTeal},
 customerSegmentLabel:{flexShrink:1,textAlign:'center',fontSize:CV.type.body,fontWeight:'500'},
 customerSelectedLabel:{color:'#fff',fontWeight:'600'},
 androidTop:{backgroundColor:theme.colors.darkTeal,paddingTop:4,paddingBottom:10},
 androidTitle:{color:'white',letterSpacing:-.35},
 androidSegment:{borderBottomWidth:0,borderRadius:24,padding:3,gap:3,backgroundColor:'#21434A'},
 androidSegmentButton:{flex:1,minHeight:44,borderRadius:21,paddingHorizontal:6,paddingVertical:6,borderBottomWidth:0},
 androidSegmentSelected:{backgroundColor:'white'},
});

