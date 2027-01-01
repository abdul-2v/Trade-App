import {toolInterface} from './ToolInterface';
import {WorkspaceSummary} from './ToolWorkspaceSummary';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,RefreshControl,ScrollView,StyleSheet,Text,View} from 'react-native';
import {ArrowLeft,ArrowRight,Clock3,LifeBuoy,RefreshCcw,ShieldCheck,Zap} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {createLatestRequest,createSingleFlight} from './lib/confirmedWrite.mjs';
import {rescueDuplicateSummary,sameRescueWarning,type RescueWarning} from './lib/rescueMatch.mjs';
const C=theme.colors;
type Failed={id:string;source:'normal'|'urgent';trade:string;issue:string;status:string;created_at:string};
const normalActive=['posted','offered','accepted','en_route','arrived','in_progress'];
const urgentActive=['searching','matched','en_route','arrived'];

const dateText=(s:string)=>!Number.isFinite(Date.parse(s))?'Date unavailable':new Date(s).toLocaleDateString('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short',year:'numeric'});
export default function CustomerRescueScreen({goBack,onRetry,onStartNew}:{
 goBack:()=>void;onRetry:(trade:string,issue:string,urgent:boolean)=>void;
 onStartNew?:()=>void;
}){
 const [loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false),[rows,setRows]=useState<Failed[]>([]);
 const [selected,setSelected]=useState<string|null>(null),[error,setError]=useState('');
 const [checking,setChecking]=useState(false);
 const [historyReady,setHistoryReady]=useState(false),[bounded,setBounded]=useState(false);
 const latest=useRef(createLatestRequest()).current,action=useRef(createSingleFlight()).current;
 const owner=useRef('');
 const handedOff=useRef(false);
 const clearOwner=()=>{owner.current='';setRows([]);setSelected(null);setHistoryReady(false);setBounded(false);handedOff.current=false;};
 const checkOwner=async(id:string)=>{const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==id){if(owner.current===id){latest.invalidate();clearOwner();setChecking(false);setLoading(false);setRefreshing(false);setError('Your account could not be verified. Refresh to load its requests.');}throw Error('Your account changed.');}};
 const load=async(refresh=false)=>{
  if(action.busy())return;
  const current=latest.start();
  if(refresh)setRefreshing(true);else setLoading(true);
  setError('');
  try{
   let auth;
   try{auth=await supabase.auth.getUser();}catch{
    if(current())clearOwner();throw Error('Reconnect and try again to load your previous requests.');
   }
   if(!current())return;
   if(auth.error||!auth.data.user){clearOwner();throw Error('Sign in again to find your cancelled requests.');}
   const id=auth.data.user.id;
   if(owner.current!==id){clearOwner();owner.current=id;}
   const [jobs,urgent]=await Promise.allSettled([
    supabase.from('jobs').select('id,trade,issue,status,created_at').eq('customer_id',id)
     .in('status',['cancelled','expired']).order('created_at',{ascending:false}).limit(100),
    supabase.from('urgent_requests').select('id,trade,issue,status,created_at').eq('customer_id',id)
     .in('status',['cancelled','expired']).order('created_at',{ascending:false}).limit(100),
   ]);
   if(!current())return;
   await checkOwner(id);if(!current())return;
   const jobsReady=jobs.status==='fulfilled'&&!jobs.value.error;
   const urgentReady=urgent.status==='fulfilled'&&!urgent.value.error;
   const next=[
    ...(jobsReady?jobs.value.data||[]:[]).filter(x=>['cancelled','expired'].includes(x.status)).map(x=>({...x,source:'normal' as const})),
    ...(urgentReady?urgent.value.data||[]:[]).filter(x=>['cancelled','expired'].includes(x.status)).map(x=>({...x,source:'urgent' as const})),
   ].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at));
   setRows(next);setHistoryReady(jobsReady&&urgentReady);setBounded((jobsReady&&(jobs.value.data?.length||0)>=100)||(urgentReady&&(urgent.value.data?.length||0)>=100));
   if(!jobsReady||!urgentReady)setError('Could not load '+(!jobsReady&&!urgentReady?'your request history':!jobsReady?'standard requests':'urgent requests')+'. Try again for the full list.');
  }catch(e:any){if(current()){clearOwner();setError(e?.message||'Could not load your previous requests.');}}
  finally{if(current()){setLoading(false);setRefreshing(false);}}
 };
 useEffect(()=>{void load();const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{if(event==='INITIAL_SESSION'||session?.user?.id===owner.current)return;latest.invalidate();clearOwner();setChecking(false);setLoading(false);setRefreshing(false);setError('Your account changed. Refresh to load its requests.');});return ()=>{latest.invalidate();owner.current='';subscription.unsubscribe();};},[]);
 // Normal and urgent requests are stored in different tables and can share IDs.
 const picked=rows.find(x=>x.source+':'+x.id===selected)||null;
 const openReplacement=async(original:Failed,urgent:boolean,approved?:RescueWarning)=>{
  if(!owner.current||refreshing||handedOff.current)return;
  const unlock=action.start();if(!unlock)return;
  latest.invalidate();const current=latest.start();
  setRefreshing(false);setChecking(true);
  try{
   const verifiedOwner=owner.current;await checkOwner(verifiedOwner);if(!current()||owner.current!==verifiedOwner)return;
   const {data,error}=await supabase.from(original.source==='normal'?'jobs':'urgent_requests')
    .select('id,trade,issue,status').eq('id',original.id).eq('customer_id',verifiedOwner).maybeSingle();
   if(!current())return;
   if(error)throw error;
   if(!data||data.id!==original.id||!['cancelled','expired'].includes(data.status)){
    setRows(old=>old.filter(row=>row.id!==original.id||row.source!==original.source));setSelected(null);
    Alert.alert('Request no longer closed','Open Jobs to check the original request instead of posting a replacement.');return;
   }
   if(!data.trade||!data.issue?.trim()){Alert.alert('Request details unavailable','Start a new request and enter the details again.');return;}
   const duplicates=await Promise.allSettled(['jobs','urgent_requests'].map(table=>supabase.from(table)
    .select('id,trade,issue,status',{count:'exact'}).eq('customer_id',verifiedOwner).eq('trade',data.trade).in('status',table==='jobs'?normalActive:urgentActive).order('created_at',{ascending:false}).limit(100)));
   await checkOwner(verifiedOwner);if(!current()||owner.current!==verifiedOwner)return;
   const warning={trade:data.trade,issue:data.issue,...rescueDuplicateSummary(duplicates,data,[normalActive,urgentActive])};
   const proceed=()=>{if(current()&&owner.current===verifiedOwner&&!handedOff.current){handedOff.current=true;onRetry(data.trade,data.issue,urgent);}};
   if((warning.similar||warning.uncertain)&&!sameRescueWarning(approved,warning)){
    Alert.alert(warning.similar?'Similar request already open':'Could not fully check for another open request',warning.similar?'An open request has the same trade and description, ignoring case and spacing. Review Activity first; these could still be separate jobs.':'The active history is incomplete or exceeds the check limit. Review Activity before posting another request.',[{text:'Cancel',style:'cancel'},{text:'Recheck & review draft',onPress:()=>{if(current()&&owner.current===verifiedOwner&&!handedOff.current)void openReplacement(original,urgent,warning);}}]);return;}
   proceed();
  }catch{handedOff.current=false;if(current())Alert.alert('Could not check the original request','Reconnect and try again. No replacement was posted.');}
  finally{unlock();if(current())setChecking(false);}
 };
 const retry=(urgent:boolean)=>{
  if(!picked||action.busy()||refreshing||handedOff.current)return;
  Alert.alert(urgent?'Start an urgent replacement?':'Start a replacement request?',
    'We’ll copy the trade and job description. You will review the location and other details before anything is posted.',
    [{text:'Cancel',style:'cancel'},{text:'Continue',onPress:()=>void openReplacement(picked,urgent)}]);
 };
 return <View style={s.root}><View style={s.header}>
   <MotionPressable style={s.back} accessibilityLabel="Back" accessibilityRole="button" disabled={checking} onPress={()=>{if(action.busy()||refreshing)return;latest.invalidate();if(selected)setSelected(null);else goBack();}}><ArrowLeft size={22} color={C.ink}/></MotionPressable>
   <View style={{flex:1}}><Text style={s.eyebrow}>TRADAR RESCUE</Text><Text style={s.heading}>{picked?'Rescue a booking':'When plans fall through'}</Text></View>
  </View>
  {loading?<ActivityIndicator color={C.teal} size="large" style={{marginTop:60}}/>:
  <ScrollView contentContainerStyle={s.page}
   refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{void load(true)}} tintColor={C.teal}/>}>
   {error?<View style={s.empty}>
     <LifeBuoy size={31} color={C.coralDark}/>
     <Text accessibilityRole="alert" style={s.cardTitle}>Request history unavailable</Text>
     <Text style={s.body}>{error}</Text>
     <MotionPressable style={s.primary} disabled={refreshing||checking} onPress={()=>void load(true)}
       accessibilityRole="button" accessibilityLabel="Retry loading request history">
       <RefreshCcw color="#FFFFFF" size={18}/>
       <Text style={s.primaryText}>Try again</Text>
     </MotionPressable>
    </View>:null}
   {picked?<><View style={s.hero}><LifeBuoy color="#D0E7E2" size={28}/>
     <Text style={s.heroTitle}>{picked.issue}</Text>
     <Text style={s.heroSub}>{picked.trade} · Original request {picked.status} · {dateText(picked.created_at)}</Text></View>
     <View style={s.card}><Text style={s.cardTitle}>Recover without starting from scratch</Text>
      <Text style={s.body}>We can carry forward the job description and trade. You'll review the details and submit a new request through Tradar.</Text><Text style={s.body}>{picked.status==='expired'?'The previous request expired. Confirm your current availability and whether the job details still apply.':'The previous request was cancelled. Check whether any replacement is already arranged, and confirm dates and scope before posting again.'}</Text>
      <MotionPressable style={s.primary} disabled={checking||refreshing} onPress={()=>retry(false)}><RefreshCcw color="#FFFFFF" size={18}/><Text style={s.primaryText}>Find a replacement</Text></MotionPressable>
      <MotionPressable style={s.outline} disabled={checking||refreshing} onPress={()=>retry(true)}><Zap color={C.teal} size={18}/><Text style={s.outlineText}>Request urgent help</Text></MotionPressable>
      <Text style={s.fine}>This doesn't guarantee someone will accept. Your original cancelled request remains in your history, and no booking or payment is made automatically.</Text>
     </View></>:<>
    <WorkspaceSummary kind="rescue" kicker="Rescue · cancelled or expired work" title="Get your job back on track." description="Carry forward the details of an unsuccessful request before looking for another trade." metrics={historyReady?[{value:rows.filter(r=>r.status==='cancelled').length,label:'Cancelled'},{value:rows.filter(r=>r.status==='expired').length,label:'Expired'}]:[]}/>
    <Text style={s.section}>Requests you can rescue</Text>{bounded?<Text style={s.meta}>Showing up to 100 closed requests of each type. Older requests may not be listed.</Text>:null}
    {rows.length?rows.map(v=><MotionPressable key={v.source+v.id} disabled={refreshing||checking} onPress={()=>{latest.invalidate();setSelected(v.source+':'+v.id);}}
      style={s.row} accessibilityRole="button" accessibilityLabel={'Rescue '+v.issue}>
      <View style={s.icon}><RefreshCcw size={20} color={C.teal}/></View>
      <View style={{flex:1}}><Text style={s.rowTitle}>{v.issue}</Text>
       <Text style={s.meta}>{v.trade} · {v.status==='expired'?'Expired':'Cancelled'} · {dateText(v.created_at)}</Text></View><ArrowRight size={19} color={C.teal}/>
     </MotionPressable>):historyReady?<View style={s.empty}><ShieldCheck size={30} color={C.teal}/>
      <Text style={s.cardTitle}>No cancelled requests to rescue</Text>
      <Text style={s.body}>Nothing to recover? You can still post a new request and look for available local tradespeople.</Text>
      {onStartNew?<MotionPressable onPress={onStartNew} style={s.primary}
        accessibilityRole="button" accessibilityLabel="Start a new customer job request">
        <ArrowRight color="#FFFFFF" size={18}/>
        <Text style={s.primaryText}>Start a new request</Text>
      </MotionPressable>:null}
     </View>:null}
    <View style={s.hint}><Clock3 size={20} color={C.teal}/>
     <Text style={s.fine}>Rescue currently uses recorded cancelled or expired requests. A live replacement-matching network will depend on real tradesperson capacity and consent.</Text>
    </View>
   </>}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},header:{padding:18,flexDirection:'row',alignItems:'center',...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},heading:{color:C.ink,marginTop:4,...toolInterface.title},
 page:{padding:19,paddingBottom:45,...toolInterface.content},hero:{backgroundColor:C.darkTeal,padding:23,gap:11,...toolInterface.hero},
 heroTitle:{fontSize:22,fontWeight:'600',color:'#FFFFFF',lineHeight:29},heroSub:{fontSize:12,lineHeight:20,color:'#D5E5E2'},
 section:{color:C.ink,marginTop:24,marginBottom:13,...toolInterface.section},
 row:{backgroundColor:'#FFFFFF',padding:16,borderRadius:22,marginBottom:10,flexDirection:'row',alignItems:'center',gap:12,...theme.shadow},
 icon:{width:43,height:43,borderRadius:14,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 rowTitle:{fontSize:14,fontWeight:'600',color:C.ink},meta:{fontSize:11,lineHeight:18,color:C.muted,marginTop:6},
 card:{backgroundColor:'#FFFFFF',padding:20,marginTop:16,...theme.shadow,...toolInterface.panel},
 cardTitle:{color:C.ink,...toolInterface.section},body:{fontSize:13,color:C.muted,lineHeight:21,marginTop:10},
 primary:{backgroundColor:C.darkTeal,alignItems:'center',justifyContent:'center',
  flexDirection:'row',gap:10,marginTop:17,...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 outline:{backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center',
  flexDirection:'row',gap:10,marginTop:9,...toolInterface.secondary},outlineText:{fontSize:13,fontWeight:'600',color:C.teal},
 fine:{fontSize:11,color:C.muted,lineHeight:18,marginTop:16,flex:1},
 hint:{flexDirection:'row',gap:10,alignItems:'flex-start',backgroundColor:C.tealTint,borderRadius:18,padding:15,marginTop:16},
 empty:{backgroundColor:'#FFFFFF',alignItems:'center',padding:26,gap:7,...toolInterface.panel},
 error:{color:C.coralDark,fontSize:12,padding:11}
});
