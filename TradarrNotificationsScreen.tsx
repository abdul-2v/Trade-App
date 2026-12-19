import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,AppState,ScrollView,StyleSheet,Text,View} from 'react-native';
import {ArrowLeft,Bell,BellRing,BriefcaseBusiness,CalendarClock,
 CheckCheck,ChevronRight,MessageCircle,RefreshCw,FileText,Users} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import TradarrPushControl from './TradarrPushControl';
import TradarrEmailPreferences from './TradarrEmailPreferences';
import {supabase} from './lib/supabase';
import {historyBefore} from './lib/historyCursor.mjs';
import {theme} from './theme';
import {withRequestDeadline} from './lib/requestDeadline.mjs';

type AlertKind='message'|'job_offer'|'job_accepted'|'job_status'|'appointment'|
 'appointment_change'|'route_match'|'quote_update'|'appointment_reminder'|'invoice_update'|'verification_update'|'support_update'|'admin_notice'|'crew_update'|'grid_update'|'scope_update'|'handover_update'|'review_update'|'payment_update'|'billing_update'|'safety_update'|'job_lifecycle'|'booking_lifecycle'|'support_ack';
export type TradarrAlert={
 id:string;kind:AlertKind;title:string;body:string;
 data:{screen?:string;jobId?:string;conversationId?:string;invoiceId?:string;caseId?:string;credentialId?:string};
 created_at:string;read_at:string|null;
};
type Props={onBack:()=>void;onOpen:(notification:TradarrAlert)=>void;
 embedded?:boolean;onUnreadCountChange?:(count:number)=>void};
export default function TradarrNotificationsScreen({onBack,onOpen,embedded=false,onUnreadCountChange}:Props){
 const [uid,setUid]=useState('');
 const [items,setItems]=useState<TradarrAlert[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [actionIssue,setActionIssue]=useState('');
 const [unreadOnly,setUnreadOnly]=useState(false);
 const [totalUnread,setTotalUnread]=useState(0);
 const [hasOlder,setHasOlder]=useState(false);
 const [loadingOlder,setLoadingOlder]=useState(false);
 const [olderError,setOlderError]=useState('');
 const PAGE_SIZE=50;
 const DEADLINE=8500;
 const mounted=useRef(false);
 const identity=useRef({uid:'',version:0});
 const refreshVersion=useRef(0);
 const refreshRun=useRef<{version:number;trailing:boolean}|null>(null);
 const olderRun=useRef<symbol|null>(null);
 const allRun=useRef<symbol|null>(null);
 const pendingItems=useRef(new Map<string,symbol>());

 const activate=useCallback((next:string)=>{
  if(identity.current.uid===next)return;
  identity.current={uid:next,version:identity.current.version+1};
  refreshVersion.current++;
  refreshRun.current=null;olderRun.current=null;allRun.current=null;
  pendingItems.current.clear();
  setUid(next);setItems([]);setHasOlder(false);setTotalUnread(0);
  setBusy(false);setLoadingOlder(false);setOlderError('');setError('');setActionIssue('');
 },[]);

 const refresh=useCallback(function load(force=false):Promise<void>|undefined{
  if(!mounted.current)return;
  if(refreshRun.current&&!force){refreshRun.current.trailing=true;return;}
  const run={version:++refreshVersion.current,trailing:false};
  refreshRun.current=run;
  olderRun.current=null;
  setLoadingOlder(false);
  const active=()=>mounted.current&&refreshRun.current===run&&refreshVersion.current===run.version;
  return (async()=>{
   try{
    const {data:{user},error:authError}=await withRequestDeadline(
      ()=>supabase.auth.getUser(),DEADLINE,'Notification sign-in check timed out.');
    if(!active())return;
    if(authError&&authError.name!=='AuthSessionMissingError')throw authError;
    if(!user){activate('');setError('Sign in to see your notifications.');setLoading(false);return;}
    if(identity.current.uid&&identity.current.uid!==user.id)
     throw Error('Notification account changed during sign-in verification.');
    if(!identity.current.uid){
     activate(user.id);
     run.version=refreshVersion.current;
     refreshRun.current=run;
    }
    const userId=user.id;
    const [alerts,unreadCount]=await withRequestDeadline(()=>Promise.all([
     supabase.from('tradarr_notifications')
      .select('id,kind,title,body,data,created_at,read_at')
      .eq('recipient_id',userId).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(PAGE_SIZE),
     supabase.from('tradarr_notifications').select('id',{count:'exact',head:true})
      .eq('recipient_id',userId).is('read_at',null),
    ]),DEADLINE,'Notification loading timed out.');
    if(!active()||identity.current.uid!==userId)return;
    if(alerts.error||unreadCount.error||typeof unreadCount.count!=='number')throw Error('Unable to verify notification records.');
    setItems((alerts.data||[]) as TradarrAlert[]);
    setHasOlder((alerts.data||[]).length===PAGE_SIZE);
    setTotalUnread(unreadCount.count);
    setOlderError('');setError('');
   }catch{
    if(active())setError('Could not load your notifications. Check your connection and try again.');
   }finally{
    if(active()){
     setLoading(false);
     refreshRun.current=null;
     if(run.trailing)void load();
    }
   }
  })();
 },[activate]);

 useEffect(()=>{
  mounted.current=true;
  let authTimer:ReturnType<typeof setTimeout>|null=null;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(!mounted.current)return;
   const next=session?.user.id??'';
   if(next===identity.current.uid&&event!=='SIGNED_OUT')return;
   if(!next&&!identity.current.uid){refreshVersion.current++;refreshRun.current=null;}
   activate(next);
   setLoading(Boolean(next));
   if(authTimer!==null)clearTimeout(authTimer);
   if(!next){setError('Sign in to see your notifications.');return;}
   // Supabase auth callbacks must return before performing another auth call.
   authTimer=setTimeout(()=>refresh(),0);
  });
  refresh();
  const foreground=AppState.addEventListener('change',state=>{
   if(state==='active')refresh();
  });
  return()=>{
   mounted.current=false;refreshVersion.current++;refreshRun.current=null;
   olderRun.current=null;allRun.current=null;pendingItems.current.clear();
   foreground.remove();subscription.unsubscribe();
   if(authTimer!==null)clearTimeout(authTimer);
  };
 },[activate,refresh]);

 useEffect(()=>{
  if(!uid)return;
  const sameOwner=()=>mounted.current&&identity.current.uid===uid;
  const channel=supabase.channel('tradarr-notifications-'+uid)
   .on('postgres_changes',{event:'*',schema:'public',table:'tradarr_notifications',filter:'recipient_id=eq.'+uid},
    ()=>{if(sameOwner())refresh();})
   .subscribe(status=>{if(status==='SUBSCRIBED'&&sameOwner())refresh()});
  return()=>{void supabase.removeChannel(channel).catch(()=>{});};
 },[uid,refresh]);

 const [preferencesOpen,setPreferencesOpen]=useState(false);
 const unread=totalUnread;
 useEffect(()=>{onUnreadCountChange?.(unread);},[unread,onUnreadCountChange]);
 const loadOlder=async()=>{
  if(olderRun.current||refreshRun.current||!hasOlder||!uid||!items.length||identity.current.uid!==uid)return;
  const oldest=items[items.length-1],version=refreshVersion.current,userId=uid;
  if(!Number.isFinite(Date.parse(oldest.created_at)))return;
  const token=Symbol();
  olderRun.current=token;
  const active=()=>mounted.current&&olderRun.current===token&&version===refreshVersion.current&&identity.current.uid===userId;
  setLoadingOlder(true);setOlderError('');
  try{
   // Cursor paging stays stable when new notifications arrive.
   const {data,error:pageError}=await withRequestDeadline(()=>supabase.from('tradarr_notifications')
    .select('id,kind,title,body,data,created_at,read_at')
    .eq('recipient_id',userId).or(historyBefore(oldest))
    .order('created_at',{ascending:false}).order('id',{ascending:false}).limit(PAGE_SIZE),
    DEADLINE,'Older notifications loading timed out.');
   if(!active())return;
   if(pageError)throw pageError;
   const next=(data||[]) as TradarrAlert[];
   setItems(previous=>{
    const known=new Set(previous.map(x=>x.id));
    return [...previous,...next.filter(x=>!known.has(x.id))];
   });
   setHasOlder(next.length===PAGE_SIZE);
  }catch{
   if(active())setOlderError('Could not load older notifications.');
  }finally{
   if(active()){olderRun.current=null;setLoadingOlder(false);}
  }
 };

 const shown=useMemo(()=>unreadOnly?items.filter(x=>!x.read_at):items,[unreadOnly,items]);
 const markRead=async(item:TradarrAlert,owner:typeof identity.current)=>{
  if(allRun.current||pendingItems.current.has(item.id))return;
  const token=Symbol();
  pendingItems.current.set(item.id,token);
  try{
   await withRequestDeadline(async()=>{
    if(identity.current!==owner)return;
    const result=await supabase.from('tradarr_notifications')
     .update({read_at:new Date().toISOString()}).eq('id',item.id).eq('recipient_id',owner.uid).is('read_at',null);
    if(result.error)throw result.error;
   },DEADLINE,'The notification update timed out.');
  }catch{
   if(mounted.current&&identity.current===owner)
    setActionIssue('Could not confirm that this notification was marked read.');
  }finally{
   if(pendingItems.current.get(item.id)===token)pendingItems.current.delete(item.id);
   // A Realtime read may already include this update. Never decrement a local count.
   if(mounted.current&&identity.current===owner)refresh(true);
  }
 };
 const open=(item:TradarrAlert)=>{
  const owner=identity.current;
  if(!mounted.current||!uid||owner.uid!==uid)return;
  if(!item.read_at)void markRead(item,owner);
  onOpen(item);
 };
 const markAll=async()=>{
  const owner=identity.current;
  if(!mounted.current||!uid||owner.uid!==uid||allRun.current||!unread)return;
  const token=Symbol();
  allRun.current=token;
  setBusy(true);setActionIssue('');
  try{
   await withRequestDeadline(async()=>{
    if(identity.current!==owner)return;
    const result=await supabase.from('tradarr_notifications')
     .update({read_at:new Date().toISOString()}).eq('recipient_id',owner.uid).is('read_at',null);
    if(result.error)throw result.error;
   },DEADLINE,'The notification update timed out.');
  }catch{
   if(mounted.current&&identity.current===owner)
    setActionIssue('Could not confirm that all notifications were marked read.');
  }finally{
   if(mounted.current&&identity.current===owner&&allRun.current===token){
    await refresh(true);
    if(mounted.current&&identity.current===owner&&allRun.current===token){
     allRun.current=null;setBusy(false);
    }
   }
  }
 };
 const retryStatus=()=>{setActionIssue('');refresh(true);};
 const iconFor=(kind:AlertKind)=>{
   if(kind==='message')return MessageCircle;
   if(kind==='appointment'||kind==='appointment_change'||kind==='appointment_reminder'||kind==='grid_update'||kind==='booking_lifecycle')return CalendarClock;
   if(kind==='quote_update'||kind==='invoice_update'||kind==='verification_update'||kind==='payment_update'||kind==='scope_update'||kind==='handover_update'||kind==='billing_update')return FileText;
    if(kind==='support_update')return MessageCircle;
   if(kind==='crew_update')return Users;
   if(kind==='admin_notice')return BellRing;
   if(kind==='job_offer'||kind==='route_match'||kind==='job_accepted'||kind==='job_status')
    return BriefcaseBusiness;
   return Bell;
 };
 return <View style={s.root}>
  {!embedded?<View style={s.heading}>
   <MotionPressable onPress={onBack} style={s.back} accessibilityRole="button"
     accessibilityLabel="Back to account">
      <ArrowLeft color={theme.colors.ink} size={21}/>
   </MotionPressable>
   <View style={{flex:1}}>
    <Text style={s.title}>Notifications</Text>
    <Text style={s.sub}>{unread>0?unread+' unread alert'+(unread===1?'':'s'):
      'Your latest Tradar updates'}</Text>
   </View>
   <MotionPressable onPress={retryStatus} style={s.back}
     accessibilityRole="button" accessibilityLabel="Refresh notifications">
    <RefreshCw size={19} color={theme.colors.teal}/>
   </MotionPressable>
  </View>:null}
  {embedded?<MotionPressable accessibilityRole="button" accessibilityState={{expanded:preferencesOpen}} style={s.preferencesToggle} onPress={()=>setPreferencesOpen(v=>!v)}>
   <Text style={s.preferenceText}>Notification settings</Text><ChevronRight size={16} color={theme.colors.teal} style={{transform:[{rotate:preferencesOpen?'90deg':'0deg'}]}}/>
  </MotionPressable>:null}
  {!embedded?<><TradarrPushControl/><TradarrEmailPreferences/></>:preferencesOpen?<ScrollView style={{maxHeight:280,flexGrow:0}}><TradarrPushControl/><TradarrEmailPreferences/></ScrollView>:null}
  <View style={[s.tools,embedded&&{paddingTop:9}]}>
   <View style={s.tabs}>
    {([{key:'all',label:'All'},{key:'unread',label:'Unread'}] as const).map(tab=>{
     const selected=unreadOnly===(tab.key==='unread');
     return <MotionPressable key={tab.key} onPress={()=>setUnreadOnly(tab.key==='unread')}
       style={[s.tab,selected&&s.selected]} accessibilityRole="button"
       accessibilityState={{selected}} accessibilityLabel={'Show '+tab.label.toLowerCase()+' notifications'}>
      <Text style={[s.tabText,selected&&s.selectedText]}>{tab.label}</Text>
     </MotionPressable>
    })}
   </View>
   <MotionPressable onPress={()=>{void markAll()}} disabled={busy||!unread}
      style={[s.markAll,(!unread||busy)&&{opacity:.6}]}
      accessibilityRole="button" accessibilityState={{disabled:busy||!unread,busy}} accessibilityLabel="Mark all notifications as read">
    <CheckCheck size={16} color={theme.colors.teal}/>
    <Text style={{fontSize:11,fontWeight:'800',color:theme.colors.teal}}>
      {busy?'Marking read…':'Mark all read'}</Text>
   </MotionPressable>
  </View>
  {actionIssue?<View style={s.actionWarning}>
   <Text style={s.error} accessibilityRole="alert" accessibilityLiveRegion="polite">{actionIssue}</Text>
   <MotionPressable onPress={retryStatus} style={s.statusRetry} accessibilityRole="button" accessibilityLabel="Refresh notification status">
    <Text style={s.loadMoreText}>Refresh status</Text>
   </MotionPressable>
  </View>:null}
  {error&&!items.length?<View style={s.errorPanel}>
    <BellRing size={26} color={theme.colors.coralDark}/>
    <Text style={s.error}>{error}</Text>
    <MotionPressable onPress={retryStatus} style={s.retry}
      accessibilityRole="button" accessibilityLabel="Retry loading notifications">
      <RefreshCw size={17} color="#FFFFFF"/>
      <Text style={{color:'#FFFFFF',fontWeight:'800'}}>Try again</Text>
    </MotionPressable>
   </View>:null}
  {loading?<ActivityIndicator style={{marginTop:45}} color={theme.colors.teal}/>:
   error&&!items.length?null:<ScrollView contentContainerStyle={{paddingHorizontal:18,paddingBottom:24}}>
    {error?<MotionPressable style={s.inlineWarning} onPress={retryStatus} accessibilityRole="button">
       <Text style={s.error}>Connection issue. Showing your last loaded updates. Tap to retry.</Text>
      </MotionPressable>:null}
    {shown.map(item=>{
      const Icon=iconFor(item.kind);
      return <MotionPressable key={item.id} onPress={()=>open(item)}
        style={[s.row,!item.read_at&&s.unreadRow]} accessibilityRole="button"
        accessibilityLabel={item.title}>
       <View style={s.roundIcon}><Icon size={22} color={theme.colors.teal}/></View>
       <View style={{flex:1,minWidth:0,gap:4}}>
        <View style={{flexDirection:'row',gap:5,alignItems:'center'}}>
         <Text style={s.notificationTitle} numberOfLines={2}>{item.title}</Text>
         {!item.read_at?<View style={s.unreadDot}/>:null}
        </View>
        <Text style={s.notificationBody}>{item.body}</Text>
        <Text style={s.time}>
         {new Date(item.created_at).toLocaleString('en-GB',{
          day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}
        </Text>
       </View>
       <ChevronRight size={18} color={theme.colors.muted}/>
      </MotionPressable>
    })}
    {olderError?<MotionPressable style={s.inlineWarning} onPress={()=>{void loadOlder()}} accessibilityRole="button">
      <Text style={s.error}>{olderError} · Tap to retry older alerts</Text>
     </MotionPressable>:null}
    {hasOlder?<MotionPressable style={s.loadMore} onPress={()=>{void loadOlder()}}
      disabled={loadingOlder} accessibilityRole="button" accessibilityLabel="Load older activity alerts">
      {loadingOlder?<ActivityIndicator color={theme.colors.teal} size="small"/>:
       <Text style={s.loadMoreText}>Load older activity</Text>}
     </MotionPressable>:null}
    {!shown.length&&!hasOlder?<View style={s.empty}>
      <BellRing size={38} color={theme.colors.teal}/>
      <Text style={s.emptyTitle}>{unreadOnly?'All caught up':'No notifications yet'}</Text>
      <Text style={s.sub}>{unreadOnly?'New unread alerts will appear here.':
       'Messages, booking changes and job updates will show here as they happen.'}</Text>
    </View>:null}
   </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:'#FFFFFF'},
 heading:{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:16,paddingTop:18,paddingBottom:17},
 back:{height:42,width:42,borderRadius:21,backgroundColor:'#FFFFFF',
  alignItems:'center',justifyContent:'center'},
 title:{fontSize:26,color:theme.colors.ink,fontWeight:'700'},
 sub:{fontSize:12,color:theme.colors.muted,marginTop:5,lineHeight:18},
 preferencesToggle:{minHeight:40,paddingHorizontal:18,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 preferenceText:{fontSize:13,fontWeight:'600',color:theme.colors.teal},
 tools:{paddingHorizontal:18,paddingBottom:5,flexDirection:'row',alignItems:'center',
  justifyContent:'space-between',gap:8,flexWrap:'wrap'},
 markAll:{flexDirection:'row',alignItems:'center',gap:6,minHeight:48,paddingHorizontal:5},
 actionWarning:{marginHorizontal:16,marginBottom:8,borderRadius:13,backgroundColor:'#FFF2E9',padding:10,alignItems:'center'},
 statusRetry:{minHeight:48,justifyContent:'center',paddingHorizontal:10},
 tabs:{flexDirection:'row',gap:5},
 tab:{minHeight:38,justifyContent:'center',paddingHorizontal:12,borderRadius:8},
 selected:{backgroundColor:'#E8F0ED'},
 tabText:{color:theme.colors.muted,fontSize:13,fontWeight:'500'},
 selectedText:{color:theme.colors.teal},
 row:{flexDirection:'row',paddingVertical:15,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#DCE5E1',gap:12,alignItems:'flex-start'},
 unreadRow:{backgroundColor:'#FFFFFF'},
 roundIcon:{height:40,width:40,borderRadius:20,backgroundColor:'#E8F0ED',
  alignItems:'center',justifyContent:'center'},
 unreadDot:{height:7,width:7,borderRadius:5,backgroundColor:theme.colors.teal},
 notificationTitle:{flex:1,color:theme.colors.ink,fontWeight:'600',fontSize:15},
 notificationBody:{fontSize:13,color:theme.colors.muted,lineHeight:19},
 time:{color:theme.colors.muted,fontSize:11},
 error:{color:theme.colors.coralDark,fontSize:12,lineHeight:19,textAlign:'center'},
 inlineWarning:{marginBottom:10,padding:13,borderRadius:13,backgroundColor:'#FFF2E9'},
 loadMore:{minHeight:46,paddingHorizontal:20,backgroundColor:'#EAF2EF',borderRadius:15,
   marginTop:8,marginBottom:14,justifyContent:'center',alignItems:'center'},
 loadMoreText:{color:theme.colors.teal,fontSize:12,fontWeight:'900'},
 errorPanel:{marginHorizontal:16,marginTop:14,padding:23,borderRadius:20,
   backgroundColor:'#FFFFFF',alignItems:'center',gap:13},
 retry:{minHeight:47,borderRadius:25,paddingHorizontal:23,backgroundColor:theme.colors.darkTeal,
   flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
 empty:{paddingHorizontal:25,paddingVertical:75,gap:11,alignItems:'center'},
 emptyTitle:{fontSize:17,fontWeight:'600',color:theme.colors.ink}
});
