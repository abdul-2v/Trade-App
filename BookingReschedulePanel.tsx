import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,AppState,StyleSheet,Text,View} from 'react-native';
import {CalendarClock,Check,Clock3,X} from 'lucide-react-native';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
import {supabase} from './lib/supabase';
import {confirmedWrite,createLatestRequest,createSingleFlight,makeClientWriteId,sameInstant} from './lib/confirmedWrite.mjs';
import {MotionPressable} from './Motion';
import {theme} from './theme';
import {usePhoneViewport} from './PhoneLayout';
import {APPOINTMENT_TIMES,formatUKDateTime,nextUKDays,ukSlotToISO,advanceISOByMinutes} from './lib/scheduling';

type Change={id:string;job_id:string;proposer_id:string;proposed_start:string;
 proposed_end:string;status:'pending'|'accepted'|'declined'|'withdrawn';note:string|null};
type Props={jobId:string;viewerId:string;currentStart:string|null;currentEnd:string|null;
 onUpdated?:()=>void;};

export default function BookingReschedulePanel(props:Props){
 // A different job must never inherit the previous job's pending request,
 // selected time, route window, or in-flight mutations.
 return <RescheduleContent key={props.jobId+':'+props.viewerId} {...props}/>;
}
const appointmentRequest = <T,>(work:()=>PromiseLike<T>)=>withRequestDeadline(work,8000,'Appointment service did not respond.');
function RescheduleContent({jobId,viewerId,currentStart,currentEnd,onUpdated}:Props){
 const {width,fontScale}=usePhoneViewport();
 const stackActions=fontScale>1.4||(width<350&&fontScale>1.15);
 const onUpdatedRef=useRef(onUpdated);
 onUpdatedRef.current=onUpdated;
 const [userId,setUserId]=useState('');
 const [change,setChange]=useState<Change|null>(null);
 const [expanded,setExpanded]=useState(false);
 const [date,setDate]=useState(nextUKDays(1)[0]);
 const [time,setTime]=useState('09:00');
 const [duration,setDuration]=useState(60);
 const [busy,setBusy]=useState(false);
 const [loading,setLoading]=useState(true);
 const [loadError,setLoadError]=useState('');
 const [routeWindow,setRouteWindow]=useState<{start:string;end:string;mode:string}|null>(null);
 const [routeMode,setRouteMode]=useState(true);
 const [routeError,setRouteError]=useState(false);
 const live=useRef(false);
 const loadRequest=useRef(createLatestRequest());
 const windowRequest=useRef(createLatestRequest());
 const writeFlight=useRef(createSingleFlight());
 const proposal=useRef<{key:string;id:string}|null>(null);
 const loadWindow=useCallback(async()=>{
  const current=windowRequest.current.start();
  try{
   const {data:job,error}=await appointmentRequest(()=>supabase.from('jobs')
    .select('job_mode,customer_id,accepted_tradesperson_id').eq('id',jobId).maybeSingle());
   if(error||!job||!viewerId||![job.customer_id,job.accepted_tradesperson_id].includes(viewerId))throw error||new Error('No appointment record');
   if(!current())return;
   const isRoute=['route','street_run'].includes(job.job_mode);
   setRouteMode(isRoute);
   if(!isRoute){setRouteWindow(null);setRouteError(false);return;}
   const {data:offer,error:offerError}=await appointmentRequest(()=>supabase.from('job_offers').select('route_plan_id')
    .eq('job_id',jobId).eq('tradesperson_id',job.accepted_tradesperson_id)
    .eq('status','accepted').order('offered_at',{ascending:false}).limit(1).maybeSingle());
   if(offerError||!offer?.route_plan_id)throw offerError||new Error('No published journey');
   if(!current())return;
   const {data:plan,error:planError}=await appointmentRequest(()=>supabase.from('trade_route_plans')
    .select('starts_at,ends_at,mode,status').eq('id',offer.route_plan_id).maybeSingle());
   if(planError||!plan||plan.status!=='open'||!(Date.parse(plan.ends_at)>Date.parse(plan.starts_at)&&Date.parse(plan.ends_at)>Date.now()))
    throw planError||new Error('No open journey window');
   if(current()){setRouteWindow({start:plan.starts_at,end:plan.ends_at,mode:plan.mode});setRouteError(false);}
  }catch{
   // Missing/failed route lookup never authorises a new out-of-window proposal.
   if(current()){setRouteMode(true);setRouteWindow(null);setRouteError(true);}
  }
 },[jobId,viewerId]);

 const load=useCallback(async()=>{
  const current=loadRequest.current.start();
  try{
   const [{data:{user},error:authError},{data,error}]=await appointmentRequest(()=>Promise.all([
    supabase.auth.getUser(),
    supabase.from('trade_appointment_changes')
     .select('id,job_id,proposer_id,proposed_start,proposed_end,status,note')
     .eq('job_id',jobId).eq('status','pending').order('created_at',{ascending:false}).limit(1)
   ]));
   if(!current())return;
   if(authError||!user||user.id!==viewerId||error)throw authError||error||new Error('Session unavailable');
   setUserId(user.id);
   setChange((data?.[0]||null) as Change|null);
   setLoadError('');
  }catch{
   if(current()){
    setUserId('');setChange(null);setLoadError('Could not refresh appointment requests. Please try again.');
   }
  }finally{
   if(current())setLoading(false);
  }
 },[jobId,viewerId]);

 const refresh=useCallback(()=>{void load();void loadWindow();},[load,loadWindow]);
 useEffect(()=>{
  live.current=true;
  refresh();
  let subscribed=false;
  const channel=supabase.channel('appointment-change-'+jobId)
    .on('postgres_changes',{event:'*',schema:'public',table:'trade_appointment_changes',
     filter:'job_id=eq.'+jobId},()=>{
      if(live.current){void load();onUpdatedRef.current?.();}
    })
    .subscribe(status=>{
     if(status==='SUBSCRIBED'&&live.current){
      // Catch events during the initial fetch or a connection interruption.
      refresh();if(subscribed)onUpdatedRef.current?.();subscribed=true;
     }
    });
  const foreground=AppState.addEventListener('change',state=>{
   if(state==='active'){refresh();onUpdatedRef.current?.();}
  });
  return()=>{
   live.current=false;loadRequest.current.invalidate();windowRequest.current.invalidate();
   foreground.remove();void supabase.removeChannel(channel);
  };
 },[jobId,load,refresh]);

 const verifyViewer=async()=>{
  const {data,error}=await appointmentRequest(()=>supabase.auth.getUser());
  if(!live.current||error||!viewerId||userId!==viewerId||data?.user?.id!==viewerId)
   throw new Error('Could not verify this account. Refresh the job.');
 };
 const propose=async()=>{
  if(writeFlight.current.busy()||!userId||loadError||change)return;
  const start=ukSlotToISO(date,time);
  const end=start?advanceISOByMinutes(start,duration):null;
  if(!start||!end||Date.parse(start)<=Date.now()+10*60000){
   Alert.alert('Choose a future time','Pick a valid time at least 10 minutes from now (UK time).');
   return;
  }
  if(routeMode&&routeWindow&&(Date.parse(start)<Date.parse(routeWindow.start) ||
    Date.parse(end)>Date.parse(routeWindow.end))){
   Alert.alert('Outside the planned journey',
     'Choose a visit that starts and finishes inside the published journey window.');
   return;
  }
  if(routeMode&&!routeWindow){
   Alert.alert('Journey window unavailable',
    'Refresh the appointment. You cannot propose a flexible route visit until its published time window can be checked.');
   return;
  }
  if(sameInstant(start,currentStart)&&sameInstant(end,currentEnd)){
   Alert.alert('Already booked','That is already the agreed appointment time.');return;
  }
  const release=writeFlight.current.start();
  if(!release)return;
  const key=[jobId,userId,start,end].join('|');
  if(proposal.current?.key!==key)proposal.current={key,id:makeClientWriteId()};
  const id=proposal.current.id;
  const fields='id,job_id,proposer_id,proposed_start,proposed_end,status';
  const payload={
    id,job_id:jobId,proposer_id:userId,proposed_start:start,proposed_end:end,
    note:'Time change proposed in Tradarr'
  };
  setBusy(true);
  try{
   await verifyViewer();
   await confirmedWrite<Pick<Change,'id'|'job_id'|'proposer_id'|'proposed_start'|'proposed_end'>>({
    write:()=>appointmentRequest(()=>supabase.from('trade_appointment_changes').insert(payload).select(fields).maybeSingle()),
    verify:()=>appointmentRequest(()=>supabase.from('trade_appointment_changes').select(fields)
      .eq('id',id).eq('job_id',jobId).eq('proposer_id',userId).maybeSingle()),
    matches:row=>Boolean(row&&row.id===id&&row.job_id===jobId&&row.proposer_id===userId&&
      sameInstant(row.proposed_start,start)&&sameInstant(row.proposed_end,end))
   });
   if(live.current){proposal.current=null;setExpanded(false);void load();}
  }catch{
   if(live.current){
    void load();
    Alert.alert('Could not confirm the time request','Check your connection and the latest requests before trying again.');
   }
  }finally{
   release();if(live.current)setBusy(false);
  }
 };

 const decide=async(next:'accepted'|'declined'|'withdrawn')=>{
  if(!change||!userId||loadError||(next==='accepted'&&routeMode&&!routeWindow))return;
  if((next==='withdrawn')!==(change.proposer_id===userId))return;
  const release=writeFlight.current.start();
  if(!release)return;
  const id=change.id;
  setBusy(true);
  try{
   await verifyViewer();
   await confirmedWrite<Pick<Change,'id'|'job_id'|'status'>>({
    write:()=>appointmentRequest(()=>supabase.from('trade_appointment_changes').update({status:next})
     .eq('id',id).eq('job_id',jobId).eq('status','pending').select('id,job_id,status').maybeSingle()),
    verify:()=>appointmentRequest(()=>supabase.from('trade_appointment_changes').select('id,job_id,status')
     .eq('id',id).eq('job_id',jobId).maybeSingle()),
    matches:row=>Boolean(row&&row.id===id&&row.job_id===jobId&&row.status===next)
   });
   if(live.current&&next==='accepted')Alert.alert('Appointment confirmed',
    'Both sides can now see the agreed time in Tradarr.');
  }catch{
   if(live.current)Alert.alert('Could not confirm the booking update',
    'Check your connection. The appointment may have changed, or the new time may no longer be available.');
  }finally{
   release();
   if(live.current){setBusy(false);void load();onUpdatedRef.current?.();}
  }
 };

 const confirmed=Boolean(currentStart&&currentEnd);
 const days=nextUKDays(10);
 const pending=Boolean(change);
 return <View style={s.card}>
  <View style={s.head}><CalendarClock size={22} color={theme.colors.teal}/>
   <View style={{flex:1}}><Text style={s.title}>
     {confirmed?'Confirmed appointment':'Agree your appointment time'}
   </Text>
    {currentStart&&currentEnd?
      <Text style={s.detail}>{formatUKDateTime(currentStart)} · {Math.round((Date.parse(currentEnd)-Date.parse(currentStart))/60000)} minutes</Text>:
      <Text style={s.detail}>The job is accepted, but neither party has confirmed the time. Propose a visit time for approval.</Text>}
   </View>
  </View>
  {userId&&!loadError&&routeMode&&routeWindow?(
    <View style={{backgroundColor:'#EAF3F1',borderRadius:12,padding:11,gap:5}}>
      <Text style={{color:theme.colors.teal,fontWeight:'800',fontSize:12}}>
        {routeWindow.mode==='street_run'?'Street Run':'On My Way'} journey window
      </Text>
      <Text style={s.note}>{formatUKDateTime(routeWindow.start)} to {
        new Date(routeWindow.end).toLocaleTimeString('en-GB',
          {timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'})
      }. Please leave time to travel between jobs.</Text>
    </View>
  ):null}
  {userId&&!loadError&&routeError?<View style={s.request}>
   <Text style={s.note}>The available visit window could not be verified.</Text>
   <MotionPressable accessibilityRole="button" style={s.secondary} onPress={()=>void loadWindow()}>
    <Text style={s.secondaryText}>Retry visit availability</Text>
   </MotionPressable>
  </View>:null}
  {loadError?<View style={s.request}>
   <Text style={s.note}>{loadError}</Text>
   <MotionPressable style={s.secondary} onPress={()=>{setLoading(true);refresh()}}>
    <Text style={s.secondaryText}>Retry loading requests</Text>
   </MotionPressable>
  </View>:null}
  {loading?<ActivityIndicator color={theme.colors.teal} />:loadError?null:pending&&change?(
   <View style={s.request}>
    <Text style={s.status}>{change.proposer_id===userId?'Waiting for the other person':'New time requested'}</Text>
    <Text style={s.detail}>{formatUKDateTime(change.proposed_start)} to {new Date(change.proposed_end).toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'})}</Text>
    <Text style={s.note}>{confirmed
      ? 'Your existing appointment remains confirmed unless both sides agree to this change.'
      : 'No appointment is confirmed until the other participant agrees to this proposal.'}</Text>
    <View style={[s.buttons,stackActions&&s.stackedButtons]}>
     {change.proposer_id===userId?
       <MotionPressable onPress={()=>{void decide('withdrawn')}} disabled={busy} style={s.secondary}>
        <X size={15} color={theme.colors.teal}/><Text style={s.secondaryText}>Withdraw request</Text>
       </MotionPressable>:
       <>
        <MotionPressable onPress={()=>{void decide('declined')}} disabled={busy} style={s.secondary}>
         <Text style={s.secondaryText}>Keep original time</Text>
        </MotionPressable>
        <MotionPressable onPress={()=>{void decide('accepted')}} disabled={busy||(routeMode&&!routeWindow)} style={s.primary}>
         <Check size={15} color="#FFFFFF"/><Text style={s.primaryText}>Accept new time</Text>
        </MotionPressable>
       </>}
    </View>
   </View>
  ):routeError?null:<>
   <MotionPressable style={s.secondary} onPress={()=>setExpanded(x=>!x)} accessibilityRole="button">
    <Clock3 size={16} color={theme.colors.teal}/>
    <Text style={s.secondaryText}>{expanded?'Close time options':confirmed?'Request a different time':'Propose an appointment'}</Text>
   </MotionPressable>
   {expanded?<View style={{gap:11,marginTop:12}}>
    <Text style={s.note}>{confirmed
      ? 'A new time must be accepted by the other person. All times are UK local time.'
      : 'Choose a time to propose. This is not confirmed until the other person accepts. All times are UK local time.'}</Text>
    <Text style={s.label}>Select a day</Text>
    <View style={s.row}>{days.map(d=><MotionPressable key={d} onPress={()=>setDate(d)}
      style={[s.chip,date===d&&s.selected]}><Text style={[s.chipText,date===d&&s.selectedText]}>
      {new Date(d+'T12:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}
     </Text></MotionPressable>)}</View>
    <Text style={s.label}>Start time</Text>
    <View style={s.row}>{APPOINTMENT_TIMES.map(t=><MotionPressable key={t} onPress={()=>setTime(t)}
      style={[s.chip,time===t&&s.selected]}><Text style={[s.chipText,time===t&&s.selectedText]}>{t}</Text>
     </MotionPressable>)}</View>
    <Text style={s.label}>Duration</Text>
    <View style={s.row}>{[30,60,90,120,180].map(d=><MotionPressable key={d} onPress={()=>setDuration(d)}
      style={[s.chip,duration===d&&s.selected]}><Text style={[s.chipText,duration===d&&s.selectedText]}>
       {d} min</Text></MotionPressable>)}</View>
    <MotionPressable disabled={busy} onPress={()=>{void propose()}} style={s.primary}>
     {busy?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>{confirmed?'Send time-change request':'Propose this time'}</Text>}
    </MotionPressable>
   </View>:null}
  </>}
 </View>
}
const s=StyleSheet.create({
 card:{backgroundColor:'#FFFFFF',borderRadius:19,borderWidth:1,borderColor:'#E0E8E5',padding:15,marginVertical:12,gap:9},
 head:{flexDirection:'row',alignItems:'center',gap:10},title:{fontSize:15,fontWeight:'800',color:theme.colors.ink},
 detail:{fontSize:12,color:theme.colors.muted,marginTop:5,lineHeight:19},
 label:{fontSize:12,color:theme.colors.ink,fontWeight:'800'},
 note:{color:theme.colors.muted,fontSize:12,lineHeight:19},
 status:{color:theme.colors.teal,fontSize:13,fontWeight:'800'},
 request:{backgroundColor:'#F2F8F6',borderRadius:13,padding:11,gap:8},
 row:{flexDirection:'row',flexWrap:'wrap',gap:6},
 chip:{paddingHorizontal:10,paddingVertical:10,backgroundColor:'#F2F4F1',borderRadius:11,minWidth:64,alignItems:'center'},
 chipText:{fontSize:11,fontWeight:'800',color:theme.colors.ink},selected:{backgroundColor:theme.colors.darkTeal},
 selectedText:{color:'#FFFFFF'},
 stackedButtons:{flexDirection:"column",flexWrap:"nowrap"},
 buttons:{flexDirection:'row',gap:8,flexWrap:'wrap'},primary:{backgroundColor:theme.colors.darkTeal,
  paddingHorizontal:14,minHeight:44,borderRadius:13,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
 primaryText:{flexShrink:1,textAlign:"center",fontWeight:'800',fontSize:12,color:'#FFFFFF'},
 secondary:{backgroundColor:'#ECF2EF',paddingHorizontal:12,minHeight:42,borderRadius:13,
  flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
 secondaryText:{flexShrink:1,textAlign:"center",fontWeight:'800',fontSize:12,color:theme.colors.teal}
});
