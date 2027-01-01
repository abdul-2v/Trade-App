import {toolInterface} from './ToolInterface';
import {filterGridSlots,validGridWindow,gridSlotMinutes,overlappingAcceptedGrid,sameGridTerms,type GridFilter} from './lib/customerGrid';
import {WorkspaceSummary,RecordProgress} from './ToolWorkspaceSummary';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,CalendarDays,Clock3,Navigation,Send,ShieldCheck} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {confirmedWrite,createLatestRequest,createSingleFlight} from './lib/confirmedWrite.mjs';
const C=theme.colors;
type Slot={id:string;tradesperson_id:string;trade:string;area_label:string;starts_at:string;ends_at:string;price_note:string|null;status:string};
const requestFields='id,slot_id,customer_id,summary,status,created_at,slot_trade,slot_area_label,slot_starts_at,slot_ends_at,slot_tradesperson_id';
type Request={id:string;slot_id:string;customer_id:string;summary:string;status:string;created_at:string;
 slot_trade:string|null;slot_area_label:string|null;slot_starts_at:string|null;slot_ends_at:string|null;slot_tradesperson_id:string|null};
const dateTime=(v:string)=>new Date(v).toLocaleString('en-GB',{timeZone:'Europe/London',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const requestStatus=(row:Request,now=Date.now())=>{
 switch(row.status){
  case 'accepted':return row.slot_ends_at&&Date.parse(row.slot_ends_at)<=now?'Accepted window · time passed':'Accepted appointment window';
  case 'pending':return row.slot_starts_at&&Date.parse(row.slot_starts_at)<=now?'Window passed · not confirmed':'Awaiting tradesperson · not booked';
  case 'withdrawn':return 'Withdrawn · closed';
  case 'declined':return 'Declined · closed';
  default:return 'Status unavailable';
 }
};
const tr=['All','Plumber','Electrician','Builder','Heating','Locksmith','Carpenter','Roofer','Multi-trade','Mechanic','Engineer','Gas Engineer','Handyman','Painter & Decorator','Plasterer','Tiler','Bricklayer','Landscaper','Groundworker','Glazier','Flooring Fitter','Drainage Engineer','HVAC Engineer','Welder','Joiner','Appliance Repair','Other'];
export default function CustomerGridScreen({goBack,openMessages,initialRequestId}:{goBack:()=>void;openMessages:()=>void;initialRequestId?:string|null}){
 const [uid,setUid]=useState(''),[slots,setSlots]=useState<Slot[]>([]),[requests,setRequests]=useState<Request[]>([]);
 const [loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false),[saving,setSaving]=useState(false);
 const [trade,setTrade]=useState('All'),[area,setArea]=useState(''),[selected,setSelected]=useState<string|null>(null),[details,setDetails]=useState('');
 const [error,setError]=useState('');
 const [period,setPeriod]=useState(0),[daypart,setDaypart]=useState<GridFilter>('any'),[minMinutes,setMinMinutes]=useState(0);
 const [slotsReady,setSlotsReady]=useState(false),[requestsReady,setRequestsReady]=useState(false);
 const latest=useRef(createLatestRequest()).current;
 const write=useRef(createSingleFlight()).current;
 const owner=useRef(''),focusedRequest=useRef<string|null>(null);
 const clearOwner=()=>{
  owner.current='';setUid('');setSlots([]);setRequests([]);setSelected(null);setDetails('');setSlotsReady(false);setRequestsReady(false);
 };
 const load=async(refresh=false)=>{
  if(write.busy())return;
  const current=latest.start();
  if(refresh)setRefreshing(true);else setLoading(true);
  setError('');
  try{
   let auth;
   try{auth=await supabase.auth.getUser();}catch{
    if(current())clearOwner();
    throw Error('Reconnect and try again to load your Grid enquiries.');
   }
   if(!current())return;
   if(auth.error||!auth.data.user){clearOwner();throw Error('Sign in again to see available work slots and your enquiries.');}
   const id=auth.data.user.id;
   if(owner.current!==id){clearOwner();owner.current=id;}
   setUid(id);
   const [ss,rr]=await Promise.allSettled([
    supabase.from('trade_grid_slots').select('id,tradesperson_id,trade,area_label,starts_at,ends_at,price_note,status')
     .eq('status','open').gt('starts_at',new Date().toISOString()).order('starts_at').limit(100),
    supabase.from('trade_grid_requests').select(requestFields).eq('customer_id',id).order('created_at',{ascending:false}).limit(100),
   ]);
   if(!current())return;
   const missing:string[]=[];
   if(ss.status==='fulfilled'&&!ss.value.error){setSlots((ss.value.data||[]) as Slot[]);setSlotsReady(true);}
   else{missing.push('available slots');setSlotsReady(false);}
   if(rr.status==='fulfilled'&&!rr.value.error){
    let ownRows=(rr.value.data||[]) as Request[];
    if(initialRequestId&&!ownRows.some(r=>r.id===initialRequestId)){
     const exact=await supabase.from('trade_grid_requests').select(requestFields).eq('id',initialRequestId).eq('customer_id',id).maybeSingle();
     if(!current())return;
     if(exact.error){missing.push('the referenced enquiry');setRequestsReady(false);}
     else{if(exact.data?.id===initialRequestId&&exact.data.customer_id===id)ownRows=[exact.data as Request,...ownRows];setRequestsReady(true);}
    }else setRequestsReady(true);
    setRequests(ownRows);
    if(initialRequestId&&focusedRequest.current!==initialRequestId){const exact=ownRows.find(r=>r.id===initialRequestId&&r.customer_id===id);if(exact){focusedRequest.current=initialRequestId;setSelected(exact.slot_id);}}
   }else{missing.push('your enquiries');setRequestsReady(false);}
   if(missing.length)setError('Could not refresh '+missing.join(' or ')+'. Try again for the latest status.');
  }catch(e:any){if(current())setError(e?.message||'Could not load the Grid.');}
  finally{if(current()){setLoading(false);setRefreshing(false);}}
 };
 useEffect(()=>{void load();return ()=>latest.invalidate();},[initialRequestId]);
 const filtered=filterGridSlots(slots,{owner:uid,trade,area,period,daypart,minMinutes});
 const selectedRequest=selected?requests.find(r=>r.slot_id===selected):null;
 const liveSlot=slots.find(s=>s.id===selected)||null;
 const slot=liveSlot||(selectedRequest?{
   id:selectedRequest.slot_id,tradesperson_id:selectedRequest.slot_tradesperson_id||'',
   trade:selectedRequest.slot_trade||'Local tradesperson',area_label:selectedRequest.slot_area_label||'Saved area',
   starts_at:selectedRequest.slot_starts_at||'',ends_at:selectedRequest.slot_ends_at||'',price_note:null,status:'closed',
  }:null);
 const selectSlot=(id:string|null)=>{if(write.busy())return;setDetails('');setSelected(id);};
 const readRequest=(slotId:string)=>supabase.from('trade_grid_requests').select(requestFields).eq('slot_id',slotId).eq('customer_id',uid).maybeSingle();
 const remember=(row:Request)=>setRequests(old=>[row,...old.filter(r=>r.id!==row.id&&r.slot_id!==row.slot_id)]);
 const beginMutation=()=>{
  if(refreshing||loading)return null;
  const done=write.start();if(!done)return null;
  // Invalidate any read begun just before React paints the refresh indicator.
  latest.invalidate();setRefreshing(false);setSaving(true);
  return ()=>{done();setSaving(false);};
 };
 const send=async()=>{
  if(!uid||!liveSlot||!requestsReady||!slotsReady||write.busy())return;
  const summary=details.trim();
  if(summary.length<8||summary.length>700){Alert.alert('Describe your job','Use between 8 and 700 characters.');return;}
  if(selectedRequest){Alert.alert('Already requested','You have already responded to this availability window.');return;}
  const finish=beginMutation();if(!finish)return;
  try{
   // The database already enforces one enquiry per customer and slot.
   // Read first so a committed request is recovered even after the slot closed.
   const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==uid)throw Error('Account changed. Sign in again.');
   const initial=await readRequest(liveSlot.id);
   if(initial.error)throw initial.error;
   if(initial.data){remember(initial.data as Request);setDetails('');return;}
   const fresh=await supabase.from('trade_grid_slots').select('id,tradesperson_id,trade,area_label,starts_at,ends_at,price_note,status').eq('id',liveSlot.id).maybeSingle();
   if(fresh.error)throw fresh.error;
   if(!fresh.data||!validGridWindow(fresh.data as Slot,uid)||!sameGridTerms(liveSlot,fresh.data as Slot)){
    Alert.alert('That slot changed','Refresh and review the published time, area and price note before sending.');setSlotsReady(false);return;
   }
   const row=await confirmedWrite<Request>({
    write:()=>supabase.from('trade_grid_requests').insert({slot_id:liveSlot.id,customer_id:uid,summary}).select(requestFields).single(),
    verify:()=>readRequest(liveSlot.id),
    matches:row=>!!row&&row.customer_id===uid&&row.slot_id===liveSlot.id&&row.summary===summary,
   });
   remember(row);setDetails('');
   if(row.status==='pending')Alert.alert('Enquiry sent','You are not booked until the tradesperson accepts this window.');
  }catch(e:any){
   // RLS can reject a replay after the trader accepts and closes the slot.
   // A scoped read distinguishes that from a write which never happened.
   try{
    const current=await readRequest(liveSlot.id);
    if(!current.error&&current.data){remember(current.data as Request);setDetails('');return;}
   }catch{/* Preserve the draft if the connection is still unavailable. */}
   Alert.alert('Could not confirm the enquiry',e?.code==='42501'?'This window may no longer be available. Refresh to check or select another time.':'Reconnect and try again. The same customer and slot cannot be requested twice.');
  }finally{finish();}
 };
 const messageTrader=async()=>{
  const traderId=selectedRequest?.slot_tradesperson_id;
  if(!uid||!traderId||selectedRequest?.status!=='accepted'||!requestsReady)return;
  const finish=beginMutation();if(!finish)return;
  try{
   const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==uid)throw Error('Account changed.');
   const current=await readRequest(selectedRequest.slot_id);
   if(current.error)throw current.error;
   const request=current.data as Request|null;
   if(!request||request.status!=='accepted'||request.slot_tradesperson_id!==traderId){
    if(request)remember(request);
    Alert.alert('Booking no longer confirmed','Refresh the enquiry to check its latest status.');return;
   }
   const [person,profile]=await Promise.all([
    supabase.from('profiles').select('first_name,last_name').eq('id',uid).maybeSingle(),
    supabase.from('tradesperson_profiles').select('display_name').eq('user_id',traderId).maybeSingle(),
   ]);
   const customerName=[person.data?.first_name,person.data?.last_name].filter(Boolean).join(' ')||'Customer';
   const traderName=profile.data?.display_name||'Local tradesperson';
   await confirmedWrite<{id:string;customer_id:string;tradesperson_id:string}>({
    write:()=>supabase.from('conversations').upsert({
     customer_id:uid,tradesperson_id:traderId,customer_display_name:customerName,
     tradesperson_display_name:traderName,tradesperson_trade:request.slot_trade||'Tradesperson',
    },{onConflict:'customer_id,tradesperson_id',ignoreDuplicates:true}).select('id,customer_id,tradesperson_id').maybeSingle(),
    verify:()=>supabase.from('conversations').select('id,customer_id,tradesperson_id')
     .eq('customer_id',uid).eq('tradesperson_id',traderId).maybeSingle(),
    matches:row=>!!row?.id&&row.customer_id===uid&&row.tradesperson_id===traderId,
   });
   openMessages();
  }catch{Alert.alert('Could not open messages','Reconnect and try again. No message was sent.');}
  finally{finish();}
 };
 const withdraw=async()=>{
  if(!uid||!selectedRequest||selectedRequest.status!=='pending'||!requestsReady)return;
  const finish=beginMutation();if(!finish)return;
  try{
   const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==uid)throw Error('Account changed.');
   const row=await confirmedWrite<Request>({
    write:()=>supabase.from('trade_grid_requests').update({status:'withdrawn'})
     .eq('id',selectedRequest.id).eq('customer_id',uid).eq('status','pending').select(requestFields).maybeSingle(),
    verify:()=>readRequest(selectedRequest.slot_id),
    matches:row=>!!row&&row.id===selectedRequest.id&&row.customer_id===uid&&row.status==='withdrawn',
   });
   remember(row);
  }catch{
   try{
    const current=await readRequest(selectedRequest.slot_id);
    if(!current.error&&current.data){
     const row=current.data as Request;remember(row);
     if(row.status!=='pending'){if(row.status!=='withdrawn')Alert.alert('Enquiry changed',requestStatus(row));return;}
    }
   }catch{/* Connection is still unavailable. */}
   Alert.alert('Could not confirm withdrawal','Refresh the enquiry before trying again.');
  }finally{finish();}
 };
 const canSend=!!liveSlot&&slotsReady&&requestsReady&&validGridWindow(liveSlot,uid);
 const overlap=liveSlot?overlappingAcceptedGrid(liveSlot,requests):[];
 return <View style={s.root}>
  <View style={s.head}><MotionPressable style={s.back} accessibilityRole="button" accessibilityLabel="Back" disabled={saving} onPress={()=>{if(write.busy())return;if(selected)selectSlot(null);else goBack();}}><ArrowLeft size={22} color={C.ink}/></MotionPressable>
   <View style={{flex:1}}><Text style={s.eyebrow}>TRADAR GRID</Text><Text style={s.heading}>{selectedRequest?'Your Grid enquiry':selected?'Request this slot':'Local work slots'}</Text></View></View>
  {loading?<ActivityIndicator size="large" color={C.teal} style={{marginTop:60}}/>:
   <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{void load(true)}} tintColor={C.teal}/>}>
    {error?<View style={s.card}><Text accessibilityRole="alert" style={s.error}>{error}</Text><MotionPressable
     accessibilityRole="button" disabled={refreshing||saving} style={s.secondary} onPress={()=>void load(true)}><Text style={s.secondaryText}>Try again</Text></MotionPressable></View>:null}
    {slot?<><View style={s.hero}><Navigation size={24} color="#D0E6E2"/><Text style={s.heroTitle}>{slot.trade} · {slot.area_label}</Text>
      <Text style={s.heroSub}>{slot.starts_at&&slot.ends_at?dateTime(slot.starts_at)+' to '+dateTime(slot.ends_at):'Original slot time unavailable'}</Text>
      <Text style={s.heroSub}>{slot.price_note||'Price to be agreed directly with the tradesperson'}</Text></View>
      <View style={s.card}><Text style={s.cardTitle}>{selectedRequest?'Enquiry details':'Explain what you need'}</Text>
      {selectedRequest?<><Text style={s.info}>Your request: {selectedRequest.summary}</Text>
       <Text style={s.status}>{requestStatus(selectedRequest)}</Text>
       {selectedRequest.status==='pending'?<MotionPressable disabled={saving||refreshing||!requestsReady} style={s.secondary} onPress={()=>Alert.alert('Withdraw this enquiry?','You won’t be able to request this same window again.',[
         {text:'Keep enquiry',style:'cancel'},{text:'Withdraw enquiry',style:'destructive',onPress:()=>void withdraw()},
        ])}><Text style={s.secondaryText}>Withdraw request</Text></MotionPressable>:null}
       {selectedRequest.status==='accepted'&&!!selectedRequest.slot_tradesperson_id?<MotionPressable disabled={saving||refreshing||!requestsReady} style={s.primary} onPress={()=>{void messageTrader()}}>
         <Send size={18} color="#FFFFFF"/><Text style={s.primaryText}>Message tradesperson</Text></MotionPressable>:null}</>:
       <>{overlap.length?<Text style={s.error}>This overlaps {overlap.length} accepted Grid {overlap.length===1?'enquiry':'enquiries'}. Confirm whether the work can happen at the same time.</Text>:null}
        <Text style={s.info}>This sends an enquiry for the published time window. It does not automatically book the appointment or take payment.</Text>
        <TextInput multiline style={s.textarea} value={details} onChangeText={setDetails} editable={!saving} maxLength={700}
         placeholder="e.g. Replace a leaking kitchen tap. Access via side entrance."
         placeholderTextColor="#96A2A4"/>
        {!canSend&&<Text style={s.info}>Refresh to confirm this slot is still available before sending.</Text>}
        <MotionPressable disabled={saving||refreshing||!canSend} style={s.primary} onPress={()=>{void send()}}>
         {saving?<ActivityIndicator color="#FFFFFF"/>:<><Send color="#FFFFFF" size={18}/><Text style={s.primaryText}>Request this slot</Text></>}</MotionPressable></>}
      </View></>:selected?<View style={s.card}><Text style={s.cardTitle}>Slot unavailable</Text><Text style={s.info}>This window is no longer in the available list. Review your enquiries or look for another time.</Text>
      <MotionPressable style={s.secondary} onPress={()=>selectSlot(null)}><Text style={s.secondaryText}>Back to slots</Text></MotionPressable></View>:<>
      <WorkspaceSummary kind="slots" kicker="Grid · published availability" title="Work when someone is nearby." description="Enquire about a real appointment window, then agree the job and price." metrics={[...(slotsReady?[{value:filtered.length,label:'Matching slots'}]:[]),...(requestsReady?[{value:requests.filter(r=>r.status==='pending').length,label:'Awaiting reply'},{value:requests.filter(r=>r.status==='accepted').length,label:'Accepted enquiries'}]:[])]}/>
      {requests.length?<><Text style={s.section}>Your Grid enquiries</Text>
       {requests.map(r=><MotionPressable key={r.id} style={s.slot} onPress={()=>selectSlot(r.slot_id)}
        accessibilityRole="button" accessibilityLabel={'Review enquiry, '+requestStatus(r)}>
        <View style={s.slotIcon}><Clock3 size={21} color={C.teal}/></View>
        <View style={{flex:1}}>
         <Text style={s.slotTitle}>{r.slot_trade||'Tradesperson'} · {r.slot_area_label||'Local area'}</Text>
         <Text style={s.slotMeta}>{r.slot_starts_at?dateTime(r.slot_starts_at):'Date unavailable'}</Text>
         <Text style={s.status}>{requestStatus(r)}</Text>
        </View><ArrowLeft size={18} color={C.teal} style={{transform:[{rotate:'180deg'}]}}/>
       </MotionPressable>)}</>:null}
      <Text style={s.section}>Find a slot</Text>
      <TextInput style={s.input} value={area} onChangeText={setArea} placeholder="Filter by area, e.g. Leicester"
        placeholderTextColor="#9AA6A6"/>
      <View style={s.chips} accessibilityLabel="Filter by trade">
       {tr.map(k=><MotionPressable key={k} onPress={()=>setTrade(k)} accessibilityRole="button" accessibilityState={{selected:trade===k}} style={[s.chip,trade===k&&s.chipOn]}>
        <Text style={[s.chipText,trade===k&&s.chipTextOn]}>{k}</Text></MotionPressable>)}</View>
      <Text style={s.info}>Time preferences · local UK time</Text><View style={s.chips}>{[0,1,7,30].map(days=><MotionPressable key={days} accessibilityLabel={days===1?'Next 24 hours':days?'Next '+days+' days':'Any date'} accessibilityRole="radio" accessibilityState={{checked:period===days}} onPress={()=>setPeriod(days)} style={[s.chip,period===days&&s.chipOn]}><Text style={[s.chipText,period===days&&s.chipTextOn]}>{days===1?'Next 24 hours':days?'Next '+days+' days':'Any date'}</Text></MotionPressable>)}</View>
      <View style={s.chips}>{(['any','morning','afternoon','evening'] as const).map(value=><MotionPressable key={value} accessibilityLabel={'Slot start: '+value} accessibilityRole="radio" accessibilityState={{checked:daypart===value}} onPress={()=>setDaypart(value)} style={[s.chip,daypart===value&&s.chipOn]}><Text style={[s.chipText,daypart===value&&s.chipTextOn]}>{value==='any'?'Any start time':value==='morning'?'Before noon':value==='afternoon'?'Noon–5pm':'From 5pm'}</Text></MotionPressable>)}</View>
      <View style={s.chips}>{[0,60,120,180].map(minutes=><MotionPressable key={minutes} accessibilityLabel={minutes?'At least '+minutes+' minutes':'Any duration'} accessibilityRole="radio" accessibilityState={{checked:minMinutes===minutes}} onPress={()=>setMinMinutes(minutes)} style={[s.chip,minMinutes===minutes&&s.chipOn]}><Text style={[s.chipText,minMinutes===minutes&&s.chipTextOn]}>{minutes?'At least '+minutes/60+'h':'Any duration'}</Text></MotionPressable>)}</View>
      {slotsReady&&slots.length>=100?<Text style={s.info}>Showing matches among the first 100 published upcoming windows. Refresh to check again; this is not a complete area search.</Text>:null}
      {slotsReady&&filtered.length?filtered.map(v=><MotionPressable key={v.id} style={s.slot} onPress={()=>selectSlot(v.id)}>
       <View style={s.slotIcon}><CalendarDays size={22} color={C.teal}/></View>
       <View style={{flex:1}}><Text style={s.slotTitle}>{v.trade} · {v.area_label}</Text>
        <Text style={s.slotMeta}>{dateTime(v.starts_at)}</Text><Text style={s.slotMeta}>{gridSlotMinutes(v)} min window</Text>
        <Text style={s.slotMeta}>{v.price_note||'Price to be agreed'}</Text>

       </View><ArrowLeft size={18} color={C.teal} style={{transform:[{rotate:'180deg'}]}}/></MotionPressable>):
       slotsReady?<View style={s.empty}><Clock3 size={29} color={C.teal}/>
        <Text style={s.cardTitle}>No slots match yet</Text>
        <Text style={s.info}>Published appointments will appear when tradespeople make gaps available. This doesn't mean nobody works in your area—use Find a Trade for normal bookings.</Text>
       </View>:null}
      <View style={s.note}><ShieldCheck size={20} color={C.teal}/><Text style={s.noteText}>Only approximate work areas are shown. Tradar doesn't share a tradesperson's live position or guarantee a discounted price.</Text></View>
     </>}
   </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},head:{padding:17,flexDirection:'row',alignItems:'center',...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},
 heading:{color:C.ink,marginTop:4,...toolInterface.title},page:{padding:19,paddingBottom:42,...toolInterface.content},
 hero:{backgroundColor:C.darkTeal,padding:22,gap:9,...toolInterface.hero},
 heroTitle:{fontSize:22,fontWeight:'600',color:'#FFFFFF',lineHeight:28},
 heroSub:{fontSize:12,color:'#DBEBE8',lineHeight:19},
 section:{color:C.ink,marginTop:23,marginBottom:12,...toolInterface.section},
 input:{color:C.ink,...toolInterface.input},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:7,paddingVertical:12},
 chip:{minHeight:44,maxWidth:'100%',justifyContent:'center',borderRadius:20,borderWidth:1,borderColor:C.line,backgroundColor:'#FFFFFF',paddingVertical:9,paddingHorizontal:14},
 chipOn:{backgroundColor:C.tealTint,borderColor:C.teal},
 chipText:{fontSize:12,fontWeight:'500',color:C.muted},chipTextOn:{color:C.teal},
 slot:{backgroundColor:'#FFFFFF',padding:15,marginBottom:11,flexDirection:'row',alignItems:'center',gap:12,...theme.shadow,...toolInterface.panel},
 slotIcon:{width:45,height:45,backgroundColor:C.tealTint,borderRadius:15,alignItems:'center',justifyContent:'center'},
 slotTitle:{fontSize:15,fontWeight:'600',color:C.ink},slotMeta:{fontSize:12,color:C.muted,lineHeight:17,marginTop:6},
 status:{fontSize:12,fontWeight:'500',color:C.teal,marginTop:11},
 card:{backgroundColor:'#FFFFFF',padding:19,marginTop:17,...theme.shadow,...toolInterface.panel},
 cardTitle:{color:C.ink,...toolInterface.section},
 info:{fontSize:12,color:C.muted,lineHeight:20,marginTop:10},
 textarea:{marginTop:16,minHeight:125,borderRadius:14,backgroundColor:'#F7FAF9',borderWidth:1,borderColor:C.line,
  padding:13,color:C.ink,fontSize:14,textAlignVertical:'top'},
 primary:{backgroundColor:C.darkTeal,alignItems:'center',justifyContent:'center',
  gap:9,flexDirection:'row',marginTop:16,...toolInterface.primary},primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 secondary:{padding:14,alignItems:'center',backgroundColor:C.tealTint,borderRadius:22,marginTop:17},
 secondaryText:{color:C.teal,fontWeight:'600',fontSize:12},
 empty:{padding:25,alignItems:'center',gap:8,backgroundColor:'#FFFFFF',marginTop:12,...toolInterface.panel},
 note:{flexDirection:'row',gap:10,alignItems:'center',padding:15,backgroundColor:C.tealTint,borderRadius:18,marginTop:16},
 noteText:{flex:1,fontSize:11,color:C.teal,lineHeight:17},
 error:{padding:12,fontSize:12,color:C.coralDark}
});
