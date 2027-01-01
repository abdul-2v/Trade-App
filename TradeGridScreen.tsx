import {toolInterface} from './ToolInterface';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,AppState,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,CalendarDays,Check,Clock3,MapPin,Plus,Trash2,Users,RefreshCw} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {advanceISOByMinutes,formatUKDateTime,ukSlotToISO} from './lib/scheduling';
import {clearToolReceipt,londonClock,londonDay,peekToolReceipt,startToolReceipt,type SmartGridDraft} from './lib/businessSuiteWorkflows.mjs';
import {confirmedWrite,createLatestRequest,createSingleFlight,makeClientWriteId} from './lib/confirmedWrite.mjs';
import {containsCollectivePrivateDetails} from './lib/customerCollectiveIntelligence.mjs';
import {sameGridTerms} from './lib/customerGrid';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
const C=theme.colors;
type Slot={id:string;tradesperson_id:string;trade:string;area_label:string;starts_at:string;ends_at:string;price_note:string|null;status:'open'|'paused'|'booked'|'closed'};
type Request={id:string;slot_id:string;customer_id:string;summary:string;status:'pending'|'accepted'|'declined'|'withdrawn';created_at:string;trade_grid_slots:{id:string;tradesperson_id:string;starts_at:string;area_label:string;trade:string}|null};
const when=formatUKDateTime;
function normalizeGridRequest(row:any):Request|null{if(!row)return null;const nested=row.trade_grid_slots;const parent=Array.isArray(nested)?nested.length===1?nested[0]:null:nested;return {...row,trade_grid_slots:parent??null} as Request;}
const GRID_DURATIONS=[60,90,120,180];
function Entry({label,value,onChange,placeholder}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string}){
 return <View style={s.field}><Text style={s.fieldLabel}>{label}</Text>
  <TextInput accessibilityLabel={label} style={s.input} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#90A0A0"/></View>;
}
export default function TradeGridScreen({goBack,initialDraft,onDraftOpened,initialRequestId}:{goBack:()=>void;initialDraft?:SmartGridDraft|null;onDraftOpened?:()=>void;initialRequestId?:string|null}){
 const [uid,setUid]=useState(''),[trade,setTrade]=useState(''),[area,setArea]=useState(''),[date,setDate]=useState(londonDay),[time,setTime]=useState('11:00');
 const [duration,setDuration]=useState(90),[priceNote,setPriceNote]=useState('');
 const [slots,setSlots]=useState<Slot[]>([]),[requests,setRequests]=useState<Request[]>([]);
 const [busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[creating,setCreating]=useState(false);
 const [reviewingDiary,setReviewingDiary]=useState(false),[problem,setProblem]=useState('');
 const [loaded,setLoaded]=useState(false),[stateBusy,setStateBusy]=useState(false),[limited,setLimited]=useState(false),[slotFilter,setSlotFilter]=useState<'active'|'past'|'all'>('active');
 const readOwner=useRef(''),reads=useRef(createLatestRequest()).current,stateFlight=useRef(createSingleFlight()).current;
 const [clock,setClock]=useState(Date.now());
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),60000);return()=>clearInterval(timer);},[]);
 const latestDraft=useRef<SmartGridDraft|null>(null),publishFlight=useRef(createSingleFlight());
 useEffect(()=>{
  if(!initialDraft||latestDraft.current===initialDraft)return;
  latestDraft.current=initialDraft;
  setDate(initialDraft.date);setTime(initialDraft.time);
  if(GRID_DURATIONS.includes(initialDraft.duration))setDuration(initialDraft.duration);
  setReviewingDiary(true);setCreating(true);onDraftOpened?.();
 },[initialDraft,onDraftOpened]);
 const load=async(silent=false)=>{
  if(publishFlight.current.busy()||stateFlight.busy())return;
  const current=reads.start();if(!silent)setBusy(true);
  try{
   let result;try{result=await supabase.auth.getUser();}catch{if(current()){readOwner.current='';setUid('');setSlots([]);setRequests([]);setTrade('');setArea('');setLoaded(false);}throw Error('Reconnect to verify your Grid account.');}const {data:a,error:authError}=result;if(!current())return;
   const id=!authError?a.user?.id:'';
   if(!id){readOwner.current='';setUid('');setSlots([]);setRequests([]);setTrade('');setArea('');setLoaded(false);throw Error('Sign in to review Grid availability.');}
   if(readOwner.current!==id){readOwner.current=id;setSlots([]);setRequests([]);setLoaded(false);setTrade('');setArea('');setPriceNote('');}
   setUid(id);
   const [profile,avail,existing,pending]=await Promise.all([
    supabase.from('tradesperson_profiles').select('primary_trade').eq('user_id',id).maybeSingle(),
    supabase.from('trade_availability').select('work_area_label').eq('user_id',id).maybeSingle(),
    supabase.from('trade_grid_slots').select('*').eq('tradesperson_id',id).order('starts_at',{ascending:false}).limit(101),
    supabase.from('trade_grid_requests').select('id,slot_id,customer_id,summary,status,created_at,trade_grid_slots!inner(id,tradesperson_id,starts_at,area_label,trade)').eq('trade_grid_slots.tradesperson_id',id).order('created_at',{ascending:false}).limit(101)
   ]);
   if(!current())return;
   if(existing.error||pending.error)throw Error('Could not verify Grid records. Refresh before changing them.');
   setTrade(x=>x||profile.data?.primary_trade||'');setArea(x=>x||avail.data?.work_area_label||'');
   let ownSlots=(existing.data||[]).slice(0,100) as Slot[],ownRequests=(pending.data||[]).slice(0,100).map(normalizeGridRequest).filter((r):r is Request=>!!r);
   if(initialRequestId&&!ownRequests.some(r=>r.id===initialRequestId)){
    const exact=await supabase.from('trade_grid_requests').select('id,slot_id,customer_id,summary,status,created_at,trade_grid_slots!inner(id,tradesperson_id,starts_at,area_label,trade)').eq('id',initialRequestId).eq('trade_grid_slots.tradesperson_id',id).maybeSingle();
    if(!current())return;if(exact.error)throw Error('Could not verify the referenced enquiry.');
    const row=normalizeGridRequest(exact.data);if(row?.id===initialRequestId&&row.trade_grid_slots?.tradesperson_id===id)ownRequests=[row,...ownRequests];
   }
   const focus=ownRequests.find(r=>r.id===initialRequestId);
   if(focus&&!ownSlots.some(s=>s.id===focus.slot_id)){
    const exact=await supabase.from('trade_grid_slots').select('*').eq('id',focus.slot_id).eq('tradesperson_id',id).maybeSingle();
    if(!current())return;if(exact.error)throw Error('Could not verify the referenced work window.');if(exact.data?.tradesperson_id===id&&exact.data.id===focus.slot_id)ownSlots=[exact.data as Slot,...ownSlots];
   }
   setSlots(ownSlots);setRequests(ownRequests);
   setLimited((existing.data||[]).length>100||(pending.data||[]).length>100);setLoaded(true);if(!silent)setProblem('');
  }catch(e){if(current()){setLoaded(false);setProblem(e instanceof Error?e.message:'Could not load Grid. Check your connection and try again.');}}
  finally{if(current())setBusy(false);}
 };
 useEffect(()=>{void load();return()=>reads.invalidate();},[initialRequestId]);
 useWorkspaceRefresh(uid,'trade-grid',()=>load(true),busy||saving||stateBusy,true);
 // Some legacy deployments do not emit a revision for each Grid update.
 useEffect(()=>{if(!uid)return;const timer=setInterval(()=>{if(AppState.currentState==='active')void load(true);},15000);return()=>clearInterval(timer);},[uid]);
 const publish=async()=>{
  if(!uid||!loaded){setProblem('Refresh and verify your Grid before publishing a new opening.');return;}
  const release=publishFlight.current.start();
  if(!release)return;
  reads.invalidate();setSaving(true);setProblem('');
  try{
   const start=ukSlotToISO(date.trim(),time.trim());
   const end=start&&advanceISOByMinutes(start,duration);
   if(trade.trim().length<2||trade.trim().length>60||area.trim().length<2||area.trim().length>90||priceNote.trim().length>180)throw Error('Enter a valid trade, approximate area and optional price note.');
   if([trade,area,priceNote].some(containsCollectivePrivateDetails))throw Error('Published details must not include a full postcode, street address, telephone or email.');
   if(!start||!end)throw Error('Choose a real UK date and start time.');
   const later=new Date(Date.parse(start)+3600000);if(londonDay(later)===date.trim()&&londonClock(later.toISOString())===time.trim())throw Error('This hour repeats when UK clocks change. Choose an unambiguous start time.');
   if(!GRID_DURATIONS.includes(duration))throw Error('Choose one of the available durations.');
   const auth=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not confirm your account.');
   if(auth.error||auth.data.user?.id!==uid)throw Error('Sign in to the same account before publishing.');
   const table='trade_grid_slots';
   const values={trade:trade.trim(),area_label:area.trim(),starts_at:start,ends_at:end,
     price_note:priceNote.trim()||null,status:'open' as const};
   const pending=peekToolReceipt(localStorage,uid,table,values);
   const exact=(id:string)=>withRequestDeadline(()=>supabase.from(table).select('*')
    .eq('id',id).eq('tradesperson_id',uid).maybeSingle(),9000,'Grid publication could not be confirmed.');
   const matches=(row:Slot|null|undefined,id:string)=>Boolean(row&&row.id===id&&row.tradesperson_id===uid&&
    row.trade===values.trade&&row.area_label===values.area_label&&row.price_note===values.price_note&&
    Date.parse(row.starts_at)===Date.parse(start)&&Date.parse(row.ends_at)===Date.parse(end));
   const finish=(row:Slot)=>{
    try{clearToolReceipt(localStorage,uid,table,values,row.id);}catch{/* A retained receipt still points to the same row. */}
    setSlots(old=>[row,...old.filter(slot=>slot.id!==row.id)]);
    setCreating(false);setReviewingDiary(false);setPriceNote('');
   };
   if(pending){
    const observed=await exact(pending);
    if(observed.error)throw Error('Could not check the earlier publication. Reconnect and try again.');
    if(observed.data){
     if(!matches(observed.data as Slot,pending))throw Error('Could not match the earlier opening. Review your Grid list before trying again.');
     finish(observed.data as Slot);return;
    }
   }
   if(Date.parse(start)<Date.now()+3*60000)throw Error('Choose a future start time at least three minutes away, in UK time.');
   const [appointments,other]=await withRequestDeadline(()=>Promise.all([
    supabase.from('trade_appointments').select('id').eq('tradesperson_id',uid).eq('status','scheduled')
     .lt('starts_at',end).gt('ends_at',start).limit(1),
    supabase.from(table).select('id').eq('tradesperson_id',uid).in('status',['open','paused','booked'])
     .lt('starts_at',end).gt('ends_at',start).limit(1)
   ]),10000,'Could not check your latest diary. Try again when connected.');
   if(appointments.error||other.error)throw Error('Could not check your latest diary. Try again when connected.');
   if(appointments.data?.length||other.data?.length)throw Error('This opening now overlaps a scheduled visit or another Grid slot. Choose a different time.');
   const id=pending??startToolReceipt(localStorage,uid,table,values,makeClientWriteId);
   const saved=await confirmedWrite<Slot>({
    write:()=>withRequestDeadline(()=>supabase.from(table).insert({id,tradesperson_id:uid,...values}).select('*').maybeSingle(),
     9000,'Grid publication could not be confirmed.'),
    verify:()=>exact(id),
    matches:row=>matches(row,id),
   });
   finish(saved);
  }catch(e){setProblem(e instanceof Error?e.message:'Grid publication could not be confirmed. Check your connection and try again.');}
  finally{release();setSaving(false);}
 };
 const changeSlot=async(slot:Slot,status:'paused'|'open'|'closed')=>{
  if(!loaded||!uid||!['open','paused'].includes(slot.status))return;
  if(status==='open'&&Date.parse(slot.starts_at)<=Date.now()){Alert.alert('This window has passed','Publish another future window instead.');return;}
  const release=stateFlight.start();if(!release)return;
  reads.invalidate();setStateBusy(true);setProblem('');
  try{
   const {data:auth,error:authError}=await supabase.auth.getUser();if(authError||auth.user?.id!==uid)throw Error('Sign in to the same account.');
   const read=()=>supabase.from('trade_grid_slots').select('*').eq('id',slot.id).eq('tradesperson_id',uid).maybeSingle();
   const previous=await read();if(previous.error||previous.data?.status!==slot.status||!sameGridTerms(slot,previous.data as Slot))throw Error('This slot changed on another device. Refresh before editing.');
   if(status==='open'){
    const [appointments,other]=await Promise.all([
     supabase.from('trade_appointments').select('id').eq('tradesperson_id',uid).eq('status','scheduled').lt('starts_at',slot.ends_at).gt('ends_at',slot.starts_at).limit(1),
     supabase.from('trade_grid_slots').select('id').eq('tradesperson_id',uid).neq('id',slot.id).in('status',['open','paused','booked']).lt('starts_at',slot.ends_at).gt('ends_at',slot.starts_at).limit(1)
    ]);
    if(appointments.error||other.error||appointments.data?.length||other.data?.length)throw Error('This window may overlap a scheduled visit or another opening. Review the diary before reopening.');
   }
   const result=await confirmedWrite<Slot>({write:()=>supabase.from('trade_grid_slots').update({status}).eq('id',slot.id).eq('tradesperson_id',uid).eq('status',slot.status).select('*').maybeSingle(),verify:read,matches:row=>!!row&&row.id===slot.id&&row.tradesperson_id===uid&&row.status===status});
   if(readOwner.current===uid)setSlots(old=>old.map(s=>s.id===slot.id?result:s));
  }catch(e){setProblem(e instanceof Error?e.message:'Could not verify the slot update. Refresh before retrying.');setLoaded(false);}
  finally{release();setStateBusy(false);void load(true);}
 };
 const decide=async(row:Request,status:'accepted'|'declined')=>{
  const slot=slots.find(s=>s.id===row.slot_id);
  if(!loaded||!slot||slot.status!=='open'){Alert.alert('Slot no longer available','Refresh before accepting a request.');return;}
  const apply=async()=>{
   const release=stateFlight.start();if(!release)return;
   reads.invalidate();setStateBusy(true);setProblem('');
   try{
    const {data:auth,error:authError}=await supabase.auth.getUser();if(authError||auth.user?.id!==uid)throw Error('Sign in to the same account.');
    const fresh=await supabase.from('trade_grid_slots').select('*').eq('id',slot.id).eq('tradesperson_id',uid).maybeSingle();
    if(fresh.error||fresh.data?.status!=='open'||Date.parse(fresh.data.starts_at)<=Date.now()||!sameGridTerms(slot,fresh.data as Slot))throw Error('This slot has changed or already started. Refresh before responding.');
    if(status==='accepted'){
     const [appointments,other]=await Promise.all([
      supabase.from('trade_appointments').select('id').eq('tradesperson_id',uid).eq('status','scheduled').lt('starts_at',fresh.data.ends_at).gt('ends_at',fresh.data.starts_at).limit(1),
      supabase.from('trade_grid_slots').select('id').eq('tradesperson_id',uid).neq('id',slot.id).in('status',['open','paused','booked']).lt('starts_at',fresh.data.ends_at).gt('ends_at',fresh.data.starts_at).limit(1)
     ]);
     if(appointments.error||other.error||appointments.data?.length||other.data?.length)throw Error('A visit or another opening now overlaps this window. Review the diary before accepting.');
    }
    const columns='id,slot_id,customer_id,summary,status,created_at,trade_grid_slots(id,tradesperson_id,starts_at,area_label,trade)';
    const read=async()=>{const r=await supabase.from('trade_grid_requests').select(columns).eq('id',row.id).eq('slot_id',slot.id).maybeSingle();return {data:normalizeGridRequest(r.data),error:r.error};};
    const result=await confirmedWrite<Request>({write:async()=>{const r=await supabase.from('trade_grid_requests').update({status}).eq('id',row.id).eq('slot_id',slot.id).eq('status','pending').select(columns).maybeSingle();return {data:normalizeGridRequest(r.data),error:r.error};},verify:read,matches:r=>!!r&&r.id===row.id&&r.slot_id===slot.id&&r.status===status&&r.trade_grid_slots?.tradesperson_id===uid});
    if(readOwner.current!==uid)return;
    setRequests(old=>old.map(r=>r.id===row.id?result:r));if(status==='accepted')setSlots(old=>old.map(s=>s.id===slot.id?{...s,status:'booked'}:s));
   }catch(e){setProblem(e instanceof Error?e.message:'Could not confirm the response. Refresh before retrying.');setLoaded(false);}
   finally{release();setStateBusy(false);void load(true);}
  };
  if(status==='accepted'){Alert.alert('Accept this booking request?','You are reserving '+when(slot.starts_at)+' for this customer. Confirm the address, scope and price with them before attending.',[{text:'Cancel',style:'cancel'},{text:'Accept request',onPress:()=>void apply()}]);}
  else await apply();
 };
 const focusRequest=requests.find(r=>r.id===initialRequestId);
 const pendingCount=requests.filter(r=>r.status==='pending').length,activeSlots=slots.filter(s=>['open','paused','booked'].includes(s.status)&&Date.parse(s.ends_at)>clock);
 const visibleSlots=slotFilter==='all'?slots:slotFilter==='active'?activeSlots:slots.filter(s=>!activeSlots.some(a=>a.id===s.id));
 return <View style={s.root}>
  <View style={s.header}><MotionPressable onPress={goBack} style={s.back}><ArrowLeft size={22} color={C.ink}/></MotionPressable>
   <View style={{flex:1}}><Text style={s.eyebrow}>BUSINESS TOOLS</Text><Text style={s.heading}>Grid availability</Text></View>
   <MotionPressable onPress={()=>setCreating(v=>!v)} style={s.new}><Plus size={18} color="#FFFFFF"/><Text style={s.newText}>Publish</Text></MotionPressable></View>
  {busy?<ActivityIndicator color={C.teal} size="large" style={{marginTop:55}}/>:
  <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
   <View style={s.hero}><Clock3 size={25} color="#CBE5DF"/><Text style={s.heroTitle}>Fill useful gaps in your diary.</Text>
    <Text style={s.heroSub}>Publish genuine spare windows in an approximate work area. Customers can ask to use one, and you decide whether to accept.</Text></View>
   <View style={s.card}><Text style={s.cardTitle}>{loaded?activeSlots.length+' active slots · '+pendingCount+' pending enquiries':'Grid records need verification'}</Text>{limited?<Text style={s.meta}>Latest 100 records only.</Text>:null}<MotionPressable accessibilityRole="button" accessibilityLabel="Refresh Grid availability" onPress={()=>void load()} disabled={saving||stateBusy} style={s.reject}><RefreshCw size={16} color={C.teal}/><Text style={s.rejectText}>Refresh availability</Text></MotionPressable></View>
   {initialRequestId&&loaded?<View style={s.card}><Text style={s.cardTitle}>{focusRequest?'Referenced Grid enquiry':'Enquiry no longer available'}</Text>{focusRequest?<><Text style={s.meta}>{focusRequest.trade_grid_slots?.trade||'Work window'} · {focusRequest.status}</Text><Text style={s.summary}>{focusRequest.summary}</Text>{focusRequest.status==='pending'?<Text style={s.meta}>Review the matching pending enquiry below.</Text>:null}</>:null}</View>:null}
   {creating?<View style={s.card}>
    <Text style={s.section}>{reviewingDiary?'Review your suggested opening':'Publish a work window'}</Text>
    {reviewingDiary?<Text style={s.meta}>Dates and duration came from Smart Diary. Nothing has been published. Check your area, travel and availability before confirming.</Text>:null}
    <Entry label="Your trade" value={trade} onChange={setTrade} placeholder="e.g. Plumber"/>
    <Entry label="Approximate area" value={area} onChange={setArea} placeholder="e.g. Leicester LE4"/>
    <View style={s.two}><View style={{flex:1}}><Entry label="Date (YYYY-MM-DD)" value={date} onChange={setDate}/></View>
     <View style={{flex:1}}><Entry label="Start (HH:MM, UK time)" value={time} onChange={setTime}/></View></View>
    <Text style={s.fieldLabel}>Time available</Text><View style={s.durations}>
     {GRID_DURATIONS.map(d=><MotionPressable key={d} onPress={()=>setDuration(d)} style={[s.chip,duration===d&&s.chipOn]}>
       <Text style={[s.chipText,duration===d&&s.chipTextOn]}>{d}m</Text></MotionPressable>)}</View>
    <Entry label="Price note (optional)" value={priceNote} onChange={setPriceNote} placeholder="e.g. Minimum call-out £60"/>
    <Text style={s.note}>Only your approximate area and this time window are public to signed-in customers. Your live location is not shared.</Text>
    {problem?<Text style={s.errorText} accessibilityRole="alert">{problem}</Text>:null}
    <MotionPressable disabled={saving||!loaded||stateBusy} onPress={()=>{void publish()}} style={s.primary} accessibilityLabel="Publish available slot">
     {saving?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>Publish available slot</Text>}</MotionPressable>
   </View>:problem?<Text style={s.errorText} accessibilityRole="alert">{problem}</Text>:null}
   <Text style={s.section}>Customer enquiries</Text>
   {requests.filter(r=>r.status==='pending').length?requests.filter(r=>r.status==='pending').map(r=>{
    const slot=slots.find(x=>x.id===r.slot_id);
    return <View key={r.id} style={s.card}><View style={s.row}><Users size={19} color={C.teal}/>
      <Text style={s.cardTitle}>{slot?.trade||'Grid request'} · {slot?.area_label||'Local area'}</Text></View>
     <Text style={s.meta}>{slot?when(slot.starts_at):'Unknown date'}</Text>
     <Text style={s.summary}>{r.summary}</Text>
     {slot?.status==='open'?<View style={s.buttons}>
      <MotionPressable disabled={!loaded||stateBusy} onPress={()=>{void decide(r,'accepted')}} style={s.accept}><Check size={18} color="#FFFFFF"/><Text style={s.primaryText}>Accept</Text></MotionPressable>
      <MotionPressable disabled={!loaded||stateBusy} onPress={()=>{void decide(r,'declined')}} style={s.reject}><Text style={s.rejectText}>Decline</Text></MotionPressable>
     </View>:<Text style={s.meta}>The slot is no longer open; this request cannot be accepted.</Text>}</View>;
   }):<View style={s.empty}><Text style={s.meta}>{loaded?'No new customer enquiries in the loaded records.':'Refresh to verify customer enquiries.'}</Text></View>}
   <Text style={s.section}>Your published slots</Text><View style={s.durations}>{(['active','past','all'] as const).map(f=><MotionPressable key={f} accessibilityRole="button" accessibilityLabel={'Show Grid '+f} onPress={()=>setSlotFilter(f)} style={[s.chip,slotFilter===f&&s.chipOn]}><Text style={[s.chipText,slotFilter===f&&s.chipTextOn]}>{f==='active'?'Active':f==='past'?'Past':'All'}</Text></MotionPressable>)}</View>
   {visibleSlots.length?visibleSlots.map(slot=><View key={slot.id} style={s.card}>
    <View style={s.row}><MapPin size={19} color={C.teal}/><Text style={s.cardTitle}>{slot.trade} · {slot.area_label}</Text></View>
    <Text style={s.meta}>{when(slot.starts_at)} – {londonClock(slot.ends_at)}</Text>
    <Text style={s.meta}>Status: {slot.status} · {requests.filter(r=>r.slot_id===slot.id).length} enquiries</Text>
    {slot.status==='open'||slot.status==='paused'?<View style={s.buttons}>
      <MotionPressable style={s.reject} disabled={!loaded||stateBusy} onPress={()=>{void changeSlot(slot,slot.status==='open'?'paused':'open')}}>
       <Text style={s.rejectText}>{slot.status==='open'?'Pause':'Reopen'}</Text></MotionPressable>
      <MotionPressable style={s.reject} disabled={!loaded||stateBusy} onPress={()=>{void changeSlot(slot,'closed')}}><Trash2 size={16} color={C.coralDark}/>
       <Text style={s.rejectText}>Close</Text></MotionPressable></View>:null}
   </View>):<View style={s.empty}><CalendarDays size={29} color={C.teal}/><Text style={s.meta}>{loaded?'No matching slots in loaded records.':'Refresh to verify published slots.'}</Text></View>}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 errorText:{color:C.ink,backgroundColor:'#FFEDE5',borderRadius:12,padding:10,fontSize:13,lineHeight:19},
 root:{flex:1,backgroundColor:C.proBackground},header:{padding:18,flexDirection:'row',alignItems:'center',...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},heading:{color:C.ink,marginTop:3,...toolInterface.title},
 new:{backgroundColor:C.darkTeal,paddingHorizontal:15,flexDirection:'row',alignItems:'center',gap:6,...toolInterface.smallAction},
 newText:{color:'#FFFFFF',fontSize:13,fontWeight:'600'},page:{padding:19,paddingBottom:40,...toolInterface.content},
 hero:{backgroundColor:C.darkTeal,padding:22,gap:10,...toolInterface.hero},
 heroTitle:{fontSize:21,fontWeight:'600',color:'#FFFFFF'},heroSub:{fontSize:12,lineHeight:20,color:'#D1E6E1'},
 card:{backgroundColor:'#FFFFFF',padding:18,marginTop:12,...theme.shadow,...toolInterface.panel},
 section:{color:C.ink,marginTop:22,marginBottom:11,...toolInterface.section},
 field:{marginBottom:12},fieldLabel:{color:C.ink,marginBottom:7,...toolInterface.label},
 input:{
  color:C.ink,...toolInterface.input},two:{flexDirection:'row',gap:9},durations:{flexDirection:'row',gap:7,marginBottom:14},
 chip:{flex:1,backgroundColor:'#FFFFFF',borderColor:C.line,borderWidth:1,borderRadius:13,minHeight:39,alignItems:'center',justifyContent:'center'},
 chipOn:{backgroundColor:C.tealTint,borderColor:C.teal},
 chipText:{fontSize:12,fontWeight:'500',color:C.muted},chipTextOn:{color:C.teal},
 note:{fontSize:11,lineHeight:17,color:C.muted},primary:{backgroundColor:C.darkTeal,
  alignItems:'center',justifyContent:'center',marginTop:15,...toolInterface.primary},primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 row:{flexDirection:'row',alignItems:'center',gap:9},cardTitle:{color:C.ink,flex:1,...toolInterface.section},
 meta:{fontSize:12,color:C.muted,lineHeight:18,marginTop:6},summary:{fontSize:14,color:C.ink,lineHeight:21,marginTop:10},
 buttons:{flexDirection:'row',gap:9,marginTop:13},
 accept:{flex:1,minHeight:46,backgroundColor:C.darkTeal,borderRadius:19,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:7},
 reject:{minHeight:46,flex:1,backgroundColor:C.tealTint,borderRadius:19,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:7},
 rejectText:{fontSize:13,fontWeight:'600',color:C.teal},
 empty:{backgroundColor:'#FFFFFF',padding:22,marginTop:7,alignItems:'center',gap:8,...toolInterface.panel}
});
