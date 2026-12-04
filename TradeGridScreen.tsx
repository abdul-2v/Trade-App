import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,CalendarDays,Check,Clock3,MapPin,Plus,Trash2,Users} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {advanceISOByMinutes,formatUKDateTime,ukSlotToISO} from './lib/scheduling';
import {clearToolReceipt,londonClock,londonDay,peekToolReceipt,startToolReceipt,type SmartGridDraft} from './lib/businessSuiteWorkflows.mjs';
import {confirmedWrite,createSingleFlight,makeClientWriteId} from './lib/confirmedWrite.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
const C=theme.colors;
type Slot={id:string;tradesperson_id:string;trade:string;area_label:string;starts_at:string;ends_at:string;price_note:string|null;status:'open'|'paused'|'booked'|'closed'};
type Request={id:string;slot_id:string;customer_id:string;summary:string;status:'pending'|'accepted'|'declined'|'withdrawn';created_at:string;trade_grid_slots:{id:string;tradesperson_id:string;starts_at:string;area_label:string;trade:string}|null};
const when=formatUKDateTime;
const GRID_DURATIONS=[60,90,120,180];
function Entry({label,value,onChange,placeholder}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string}){
 return <View style={s.field}><Text style={s.fieldLabel}>{label}</Text>
  <TextInput accessibilityLabel={label} style={s.input} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#90A0A0"/></View>;
}
export default function TradeGridScreen({goBack,initialDraft,onDraftOpened}:{goBack:()=>void;initialDraft?:SmartGridDraft|null;onDraftOpened?:()=>void}){
 const [uid,setUid]=useState(''),[trade,setTrade]=useState(''),[area,setArea]=useState(''),[date,setDate]=useState(londonDay),[time,setTime]=useState('11:00');
 const [duration,setDuration]=useState(90),[priceNote,setPriceNote]=useState('');
 const [slots,setSlots]=useState<Slot[]>([]),[requests,setRequests]=useState<Request[]>([]);
 const [busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[creating,setCreating]=useState(false);
 const [reviewingDiary,setReviewingDiary]=useState(false),[problem,setProblem]=useState('');
 const latestDraft=useRef<SmartGridDraft|null>(null),publishFlight=useRef(createSingleFlight());
 useEffect(()=>{
  if(!initialDraft||latestDraft.current===initialDraft)return;
  latestDraft.current=initialDraft;
  setDate(initialDraft.date);setTime(initialDraft.time);
  if(GRID_DURATIONS.includes(initialDraft.duration))setDuration(initialDraft.duration);
  setReviewingDiary(true);setCreating(true);onDraftOpened?.();
 },[initialDraft,onDraftOpened]);
 const load=async()=>{
  const {data:a}=await supabase.auth.getUser();const id=a.user?.id;
  if(!id){setBusy(false);return;}setUid(id);
  const [profile,avail,existing,pending]=await Promise.all([
   supabase.from('tradesperson_profiles').select('primary_trade').eq('user_id',id).maybeSingle(),
   supabase.from('trade_availability').select('work_area_label').eq('user_id',id).maybeSingle(),
   supabase.from('trade_grid_slots').select('*').eq('tradesperson_id',id).order('starts_at',{ascending:false}).limit(100),
   supabase.from('trade_grid_requests')
    .select('id,slot_id,customer_id,summary,status,created_at,trade_grid_slots!inner(id,tradesperson_id,starts_at,area_label,trade)')
    .eq('trade_grid_slots.tradesperson_id',id).order('created_at',{ascending:false}).limit(100)
  ]);
  if(existing.error||pending.error)Alert.alert('Grid unavailable',existing.error?.message||pending.error?.message||'Try again.');
  setTrade(x=>x||profile.data?.primary_trade||'Plumber');
  setArea(x=>x||avail.data?.work_area_label||'');
  setSlots((existing.data||[]) as Slot[]);
  setRequests((pending.data||[]) as unknown as Request[]);
  setBusy(false);
 };
 useEffect(()=>{void load().catch(()=>setProblem('Could not load Grid. Check your connection and try again.')).finally(()=>setBusy(false));},[]);
 const publish=async()=>{
  if(!uid){setProblem('Sign in and reconnect before publishing a Grid opening.');return;}
  const release=publishFlight.current.start();
  if(!release)return;
  setSaving(true);setProblem('');
  try{
   const start=ukSlotToISO(date.trim(),time.trim());
   const end=start&&advanceISOByMinutes(start,duration);
   if(!trade.trim()||!area.trim())throw Error('Enter your trade and approximate work area.');
   if(!start||!end||Date.parse(start)<Date.now()+3*60000)throw Error('Choose a real future date and start time at least three minutes away, in UK time.');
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
  if(status==='open'&&new Date(slot.starts_at).getTime()<=Date.now()){Alert.alert('This window has passed','Publish another future window instead.');return;}
  const {data,error}=await supabase.from('trade_grid_slots').update({status}).eq('id',slot.id).eq('tradesperson_id',uid).select('*').single();
  if(error||!data){Alert.alert('Could not update slot',error?.message||'Try again.');return;}
  setSlots(old=>old.map(s=>s.id===slot.id?data as Slot:s));
 };
 const decide=async(row:Request,status:'accepted'|'declined')=>{
  const slot=slots.find(s=>s.id===row.slot_id);
  if(!slot||slot.status!=='open'){Alert.alert('Slot no longer available','You cannot accept new requests for this window.');return;}
  const apply=async()=>{
   const {data,error}=await supabase.from('trade_grid_requests').update({status})
    .eq('id',row.id).eq('status','pending').select('id,slot_id,customer_id,summary,status,created_at,trade_grid_slots(id,tradesperson_id,starts_at,area_label,trade)').single();
   if(error||!data){Alert.alert('Could not respond',error?.message||'Try again.');return;}
   setRequests(old=>old.map(r=>r.id===row.id?data as unknown as Request:r));
   if(status==='accepted')setSlots(old=>old.map(s=>s.id===row.slot_id?{...s,status:'booked'}:s));
  };
  if(status==='accepted'){
   Alert.alert('Accept this booking request?','You are reserving '+when(slot.starts_at)+' for this customer. Confirm the address, scope and price with them before attending.',
     [{text:'Cancel',style:'cancel'},{text:'Accept request',onPress:()=>{void apply()}}]);
  }else await apply();
 };
 return <View style={s.root}>
  <View style={s.header}><MotionPressable onPress={goBack} style={s.back}><ArrowLeft size={22} color={C.ink}/></MotionPressable>
   <View style={{flex:1}}><Text style={s.eyebrow}>BUSINESS TOOLS</Text><Text style={s.heading}>Grid availability</Text></View>
   <MotionPressable onPress={()=>setCreating(v=>!v)} style={s.new}><Plus size={18} color="#FFFFFF"/><Text style={s.newText}>Publish</Text></MotionPressable></View>
  {busy?<ActivityIndicator color={C.teal} size="large" style={{marginTop:55}}/>:
  <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
   <View style={s.hero}><Clock3 size={25} color="#CBE5DF"/><Text style={s.heroTitle}>Fill useful gaps in your diary.</Text>
    <Text style={s.heroSub}>Publish genuine spare windows in an approximate work area. Customers can ask to use one, and you decide whether to accept.</Text></View>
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
    <MotionPressable disabled={saving} onPress={()=>{void publish()}} style={s.primary} accessibilityLabel="Publish available slot">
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
      <MotionPressable onPress={()=>{void decide(r,'accepted')}} style={s.accept}><Check size={18} color="#FFFFFF"/><Text style={s.primaryText}>Accept</Text></MotionPressable>
      <MotionPressable onPress={()=>{void decide(r,'declined')}} style={s.reject}><Text style={s.rejectText}>Decline</Text></MotionPressable>
     </View>:<Text style={s.meta}>The slot is no longer open; this request cannot be accepted.</Text>}</View>;
   }):<View style={s.empty}><Text style={s.meta}>No new customer enquiries yet. Publish an available slot to get started.</Text></View>}
   <Text style={s.section}>Your published slots</Text>
   {slots.length?slots.map(slot=><View key={slot.id} style={s.card}>
    <View style={s.row}><MapPin size={19} color={C.teal}/><Text style={s.cardTitle}>{slot.trade} · {slot.area_label}</Text></View>
    <Text style={s.meta}>{when(slot.starts_at)} – {londonClock(slot.ends_at)}</Text>
    <Text style={s.meta}>Status: {slot.status} · {requests.filter(r=>r.slot_id===slot.id).length} enquiries</Text>
    {slot.status==='open'||slot.status==='paused'?<View style={s.buttons}>
      <MotionPressable style={s.reject} onPress={()=>{void changeSlot(slot,slot.status==='open'?'paused':'open')}}>
       <Text style={s.rejectText}>{slot.status==='open'?'Pause':'Reopen'}</Text></MotionPressable>
      <MotionPressable style={s.reject} onPress={()=>{void changeSlot(slot,'closed')}}><Trash2 size={16} color={C.coralDark}/>
       <Text style={s.rejectText}>Close</Text></MotionPressable></View>:null}
   </View>):<View style={s.empty}><CalendarDays size={29} color={C.teal}/><Text style={s.meta}>No slots published. Start with a real gap in your schedule.</Text></View>}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 errorText:{color:C.ink,backgroundColor:'#FFEDE5',borderRadius:12,padding:10,fontSize:13,lineHeight:19},
 root:{flex:1,backgroundColor:C.proBackground},header:{padding:18,flexDirection:'row',alignItems:'center',gap:12},
 back:{width:43,height:43,borderRadius:23,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.4,color:C.teal},heading:{fontSize:25,fontWeight:'800',color:C.ink,marginTop:3},
 new:{backgroundColor:C.darkTeal,paddingHorizontal:15,minHeight:42,borderRadius:22,flexDirection:'row',alignItems:'center',gap:6},
 newText:{color:'#FFFFFF',fontSize:13,fontWeight:'800'},page:{padding:19,paddingBottom:40},
 hero:{backgroundColor:C.darkTeal,padding:22,borderRadius:24,gap:10},
 heroTitle:{fontSize:21,fontWeight:'800',color:'#FFFFFF'},heroSub:{fontSize:12,lineHeight:20,color:'#D1E6E1'},
 card:{backgroundColor:'#FFFFFF',padding:18,borderRadius:22,marginTop:12,...theme.shadow},
 section:{fontSize:19,fontWeight:'800',color:C.ink,marginTop:22,marginBottom:11},
 field:{marginBottom:12},fieldLabel:{fontSize:12,fontWeight:'800',color:C.ink,marginBottom:7},
 input:{backgroundColor:'#F8FAF9',borderColor:C.line,borderWidth:1,borderRadius:13,paddingHorizontal:12,minHeight:48,
  color:C.ink,fontSize:14},two:{flexDirection:'row',gap:9},durations:{flexDirection:'row',gap:7,marginBottom:14},
 chip:{flex:1,backgroundColor:'#FFFFFF',borderColor:C.line,borderWidth:1,borderRadius:13,minHeight:39,alignItems:'center',justifyContent:'center'},
 chipOn:{backgroundColor:C.tealTint,borderColor:C.teal},
 chipText:{fontSize:12,fontWeight:'800',color:C.muted},chipTextOn:{color:C.teal},
 note:{fontSize:11,lineHeight:17,color:C.muted},primary:{backgroundColor:C.darkTeal,borderRadius:24,minHeight:53,
  alignItems:'center',justifyContent:'center',marginTop:15},primaryText:{fontSize:13,color:'#FFFFFF',fontWeight:'800'},
 row:{flexDirection:'row',alignItems:'center',gap:9},cardTitle:{fontSize:15,fontWeight:'800',color:C.ink,flex:1},
 meta:{fontSize:12,color:C.muted,lineHeight:18,marginTop:6},summary:{fontSize:14,color:C.ink,lineHeight:21,marginTop:10},
 buttons:{flexDirection:'row',gap:9,marginTop:13},
 accept:{flex:1,minHeight:46,backgroundColor:C.darkTeal,borderRadius:19,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:7},
 reject:{minHeight:46,flex:1,backgroundColor:C.tealTint,borderRadius:19,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:7},
 rejectText:{fontSize:13,fontWeight:'800',color:C.teal},
 empty:{backgroundColor:'#FFFFFF',padding:22,borderRadius:22,marginTop:7,alignItems:'center',gap:8}
});
