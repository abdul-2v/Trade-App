import {toolInterface} from './ToolInterface';
import {WorkspaceSummary} from './ToolWorkspaceSummary';
import {useSwipeActions} from './SwipeNavigation';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import type {ScrollViewInstance} from 'react-native';
import {ArrowLeft,CalendarDays,ChevronRight,Check,Clock3,MapPin,Plus,Pencil,Users,Trash2} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {watchWorkspace} from './lib/workspaceSync';
import {theme} from './theme';
import BookingReschedulePanel from './BookingReschedulePanel';
import {FormFlowSteps,FormFlowFooter} from './PremiumFormFlow';
import {DocumentPresetBar} from './SavedWorkLibrary';
import {ukSlotToISO,advanceISOByMinutes,ukDayOf} from './lib/scheduling';
import {confirmedWrite,createLatestRequest,createSingleFlight} from './lib/confirmedWrite.mjs';
import {confirmDiaryBooking,createDiaryAttempts,diaryWeek,shiftDiaryDay,appointmentsInDay,recommendDiaryStarts,type DiaryDraft} from './lib/tradeDiary.mjs';

const C=theme.colors;
type Customer={id:string;name:string;address:string|null};
type Appointment={id:string;tradesperson_id:string;customer_id:string|null;customer_name:string|null;title:string;address:string|null;notes:string|null;starts_at:string;ends_at:string;job_id:string|null;grid_request_id:string|null;updated_at:string;status:'scheduled'|'completed'|'cancelled'};
function Field({label,value,change,multi,placeholder}:{label:string;value:string;change:(v:string)=>void;multi?:boolean;placeholder?:string}){
 return <View style={s.field}><Text style={s.label}>{label}</Text>
 <TextInput value={value} onChangeText={change} placeholder={placeholder} placeholderTextColor="#94A2A2"
 style={[s.input,multi&&{minHeight:81}]} multiline={multi} textAlignVertical={multi?'top':'center'}/></View>;
}
export default function TradeDiaryScreen({goBack,initialCreate=false,onCreateOpened,leaveGuard,appointmentStart,initialDay,onSaved}:{goBack:()=>void;initialCreate?:boolean;appointmentStart?:string;initialDay?:string;onSaved?:(start:string)=>void;onCreateOpened?:()=>void;leaveGuard?:React.RefObject<((leave:()=>void)=>void)|null>}){
 const handledCreate=useRef(false);
 const [uid,setUid]=useState('');
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [loadError,setLoadError]=useState('');
 const [customerError,setCustomerError]=useState(false);
 const [reload,setReload]=useState(0);
 const [hasLoaded,setHasLoaded]=useState(false);
 const writes=useRef(createSingleFlight()).current;
 const refreshRequests=useRef(createLatestRequest()).current;
 const attemptedCreates=useRef(createDiaryAttempts()).current;
 const editRow=useRef<Appointment|null>(null);
 const diaryOwner=useRef('');
 const originalSlot=useRef<{date:string;time:string;duration:number}|null>(null);
 const initialDraft=useRef('');
 const [privateBusy,setPrivateBusy]=useState(false);
 const [items,setItems]=useState<Appointment[]>([]);
 const [customers,setCustomers]=useState<Customer[]>([]);
 const jobAppointment=appointmentStart&&Number.isFinite(Date.parse(appointmentStart))?new Date(appointmentStart):null;
 const [view,setView]=useState<'upcoming'|'past'|'week'>(jobAppointment||initialDay?'week':'upcoming');
 const [weekDay,setWeekDay]=useState(()=>initialDay||ukDayOf(jobAppointment||new Date()));
 const {width,fontScale}=useWindowDimensions();
 const weekWrap=width<390||fontScale>1.15;
 const [editing,setEditing]=useState(false);
 const [bookingStep,setBookingStep]=useState(0);
 const bookingScrollRef=useRef<ScrollViewInstance>(null);
 useEffect(()=>{if(editing)bookingScrollRef.current?.scrollTo({y:0,animated:false});},[bookingStep,editing]);
 const [editId,setEditId]=useState<string|null>(null);
 const [customerId,setCustomerId]=useState<string|null>(null);
 const [pickCustomer,setPickCustomer]=useState(false);
 const [title,setTitle]=useState('');
 const [name,setName]=useState('');
 const [address,setAddress]=useState('');
 const [notes,setNotes]=useState('');
 const [date,setDate]=useState(ukDayOf(new Date()));
 const [time,setTime]=useState('09:00');
 const [duration,setDuration]=useState(60);
 const [suggestBuffer,setSuggestBuffer]=useState(15),[suggestBusy,setSuggestBusy]=useState(false),[suggestMsg,setSuggestMsg]=useState(''),[suggestions,setSuggestions]=useState<Array<{time:string;start:string;end:string}>>([]);
 const suggestionSerial=useRef(0);
 useEffect(()=>{suggestionSerial.current++;setSuggestions([]);setSuggestMsg('');setSuggestBusy(false);},[date,duration,suggestBuffer,uid,editId]);
 const draftKey=(fields:unknown[])=>JSON.stringify(fields);
 const currentDraft=()=>draftKey([customerId,title,name,address,notes,date,time,duration]);
 const fetchAppointments=async(id:string)=>{
  const now=new Date().toISOString();
  const [upcoming,past]=await Promise.all([
   supabase.from('trade_appointments').select('*').eq('tradesperson_id',id).eq('status','scheduled')
    .gte('ends_at',now).order('starts_at').order('id').limit(400),
   supabase.from('trade_appointments').select('*').eq('tradesperson_id',id)
    .or('status.neq.scheduled,ends_at.lt.'+now).order('starts_at',{ascending:false}).order('id').limit(400),
  ]);
  if(upcoming.error||past.error)throw upcoming.error||past.error;
  return [...new Map([...(upcoming.data||[]),...(past.data||[])].map(row=>[row.id,row])).values()] as Appointment[];
 };
 useEffect(()=>{
  const current=refreshRequests.start();
  setLoading(true);setLoadError('');setCustomerError(false);
  void (async()=>{
   try{
    const {data:a,error:authError}=await supabase.auth.getUser();
    if(authError||!a.user){
     if(current()){setUid('');setItems([]);setCustomers([]);setHasLoaded(false);diaryOwner.current='';}
     throw Error('Sign in or reconnect to load your diary.');
    }
    const id=a.user.id;
    if(!current())return;
    if(diaryOwner.current!==id){setItems([]);setCustomers([]);setHasLoaded(false);diaryOwner.current=id;}
    setUid(id);
    const [appointments,people]=await Promise.allSettled([fetchAppointments(id),
     supabase.from('trade_customers').select('id,name,address').eq('tradesperson_id',id).order('name'),
    ]);
    if(!current())return;
    if(people.status==='fulfilled'&&!people.value.error)setCustomers((people.value.data||[]) as Customer[]);
    else setCustomerError(true);
    if(appointments.status==='rejected')throw Error('Could not load your appointments. Check your connection and try again.');
    setItems(appointments.value);setHasLoaded(true);
   }catch(e:any){if(current())setLoadError(e?.message||'Could not load your diary.');}
   finally{if(current())setLoading(false);}
  })();
  return ()=>{refreshRequests.invalidate();};
 },[reload,refreshRequests]);
 const refreshAppointments=async(isActive:()=>boolean=()=>true,includeCustomers=false)=>{
  if(!uid||writes.busy()||diaryOwner.current!==uid||!isActive())return;
  const current=refreshRequests.start();
  const mayApply=()=>isActive()&&current()&&!writes.busy()&&diaryOwner.current===uid;
  try{
   const [data,people]=await Promise.all([fetchAppointments(uid),
    includeCustomers?Promise.resolve(supabase.from('trade_customers').select('id,name,address').eq('tradesperson_id',uid).order('name')).catch(()=>null):Promise.resolve(null)]);
   if(mayApply()){
    setItems(data);setLoadError('');setHasLoaded(true);
    if(includeCustomers){
     if(people&&!people.error){setCustomers((people.data||[]) as Customer[]);setCustomerError(false);}
     else setCustomerError(true);
    }
   }
  }catch{if(mayApply())setLoadError('Could not refresh the diary. You may be seeing older bookings.');}
 };
 useEffect(()=>{
  if(!uid||loading)return;
  return watchWorkspace(uid,active=>refreshAppointments(active,true),{appointments:true});
 },[uid,loading,refreshRequests,writes]);
 const startNew=(preferredDay?:string)=>{
  if(writes.busy()||!uid||!hasLoaded)return;
  const today=ukDayOf(new Date());
  const chosenDay=preferredDay&&preferredDay>=today?preferredDay:today;
  initialDraft.current=draftKey([null,'','','','',chosenDay,'09:00',60]);editRow.current=null;originalSlot.current=null;
  setEditId(null);setCustomerId(null);setTitle('');setName('');setAddress('');setNotes('');setDate(chosenDay);
  setTime('09:00');setDuration(60);setBookingStep(0);setPickCustomer(false);setEditing(true);
 };
 // Use the same appointment composer and conflict checks as the Add button.
 useEffect(()=>{
  if(!initialCreate||loading||!uid||!hasLoaded||handledCreate.current)return;
  handledCreate.current=true;
  if(!editing)startNew(initialDay);
  onCreateOpened?.();
 },[initialCreate,loading,uid,hasLoaded,editing,initialDay]);
 const startEdit=(v:Appointment)=>{
  if(writes.busy())return;
  if(v.job_id){Alert.alert('Confirmed booking','To change the time of an accepted Tradarr job, use Request a different time below. Both parties must agree.');return;}
  if(v.grid_request_id){Alert.alert('Grid booking','This slot is tied to an accepted Grid request. Its time cannot be edited here.');return;}
  if(v.status!=='scheduled'){Alert.alert('Booking history','Completed and cancelled bookings cannot be changed.');return;}
  const a=new Date(v.starts_at);
  const localDate=ukDayOf(a);
  const localTime=a.toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const mins=Math.max(15,Math.round((Date.parse(v.ends_at)-a.getTime())/60000));
  initialDraft.current=draftKey([v.customer_id,v.title,v.customer_name||'',v.address||'',v.notes||'',localDate,localTime,mins]);
  editRow.current=v;originalSlot.current={date:localDate,time:localTime,duration:mins};
  setEditId(v.id);setCustomerId(v.customer_id);setTitle(v.title);setName(v.customer_name||'');setAddress(v.address||'');setNotes(v.notes||'');
  setDate(localDate);setTime(localTime);setDuration(mins);setBookingStep(0);setPickCustomer(false);setEditing(true);
 };
 const setCustomer=(v:Customer|null)=>{setCustomerId(v?.id||null);if(v){setName(v.name);setAddress(v.address||'')}setPickCustomer(false)};
 const remember=(row:Appointment)=>setItems(old=>[...old.filter(i=>i.id!==row.id),row]);
 const noticeFor=(error:any)=>error?.code==='23P01'?'That time now overlaps an existing booking. Choose another time and try again.':
  error?.code==='42501'?'Your account cannot change this booking.':error?.message||'Reconnect and try again.';
 const findBookingTimes=async()=>{
  if(suggestBusy||!uid)return;
  const token=++suggestionSerial.current,owner=uid,start=ukSlotToISO(date,'00:00');
  if(!start){setSuggestMsg('Enter a valid UK date first.');return;}
  const end=ukSlotToISO(shiftDiaryDay(date,1),'00:00');if(!end){setSuggestMsg('Could not verify the day.');return;}
  setSuggestBusy(true);setSuggestions([]);setSuggestMsg('');
  try{
   const weekDay=new Date(date+'T12:00:00Z').getUTCDay();
   const [hours,visits,grid]=await Promise.all([
    supabase.from('trade_working_hours').select('weekday,enabled,start_local,end_local').eq('tradesperson_id',owner).eq('weekday',weekDay).maybeSingle(),
    supabase.from('trade_appointments').select('id,status,starts_at,ends_at').eq('tradesperson_id',owner).eq('status','scheduled').lt('starts_at',end).gt('ends_at',start).limit(201),
    supabase.from('trade_grid_slots').select('status,starts_at,ends_at').eq('tradesperson_id',owner).in('status',['open','paused','booked']).lt('starts_at',end).gt('ends_at',start).limit(201),
   ]);
   if(token!==suggestionSerial.current||diaryOwner.current!==owner)return;
   if(hours.error||visits.error||grid.error||!visits.data||!grid.data||visits.data.length>=201||grid.data.length>=201)throw Error('Could not verify the full working day. Try again.');
   if(!hours.data?.enabled){setSuggestMsg('No published working hours for this day. You can still enter a private booking manually.');return;}
   const found=recommendDiaryStarts({day:date,duration,buffer:suggestBuffer,workingHours:hours.data,appointments:visits.data,gridSlots:grid.data,excludeId:editId},ukSlotToISO);
   setSuggestions(found);if(!found.length)setSuggestMsg('No whole-hour starts fit this duration and buffer in the loaded working day. Try another day or duration.');
  }catch(e:any){if(token===suggestionSerial.current&&diaryOwner.current===owner)setSuggestMsg(e?.message||'Could not find times.');}
  finally{if(token===suggestionSerial.current)setSuggestBusy(false);}
 };
 const save=async()=>{
  if(!uid||writes.busy())return;
  if(!title.trim()||title.trim().length>240){Alert.alert('Enter a job title','Use a title between 1 and 240 characters.');return;}
  const snapshot=editRow.current;
  const slot=originalSlot.current;
  // Do not silently move the second occurrence of a UK DST fallback hour
  // (or rounded seconds) when the user edits only the booking details.
  const sameSlot=!!snapshot&&slot?.date===date&&slot.time===time&&slot.duration===duration;
  const start=sameSlot?snapshot.starts_at:ukSlotToISO(date,time);
  const end=sameSlot?snapshot.ends_at:start?advanceISOByMinutes(start,duration):null;
  if(!start||!end){Alert.alert('Check the appointment','Enter a valid UK date, time and duration between 15 minutes and 12 hours.');return;}
  const draft:DiaryDraft={tradesperson_id:uid,customer_id:customerId,customer_name:name.trim()||null,title:title.trim(),
   address:address.trim()||null,notes:notes.trim()||null,starts_at:start,ends_at:end,status:'scheduled'};
  const previous=snapshot?undefined:attemptedCreates.previous(draft);
  // An ambiguous attempt may already be on the server or its time may have
  // just started. Still reconcile it; these checks apply to new writes.
  if(!previous){
   if(Date.parse(start)<Date.now()-120000){Alert.alert('Check the appointment','Choose a future start time.');return;}
   const overlap=items.find(v=>v.id!==snapshot?.id&&v.status==='scheduled'&&Date.parse(start)<Date.parse(v.ends_at)&&Date.parse(end)>Date.parse(v.starts_at));
   if(overlap){Alert.alert('Time already booked','This overlaps '+overlap.title+'. Choose another appointment time.');return;}
  }
  const finish=writes.start();if(!finish)return;
  setSaving(true);refreshRequests.invalidate();
  try{
   const updated_at=new Date(Math.max(Date.now(),snapshot?(Date.parse(snapshot.updated_at)||0)+1:0)).toISOString();
   const {attempt,checkFirst}=snapshot?{attempt:{...draft,id:snapshot.id},checkFirst:false}:attemptedCreates.prepare(draft);
   const read=()=>supabase.from('trade_appointments').select('*').eq('id',attempt.id).eq('tradesperson_id',uid).maybeSingle();
   const row=await confirmDiaryBooking<Appointment>({attempt,checkFirst,read,
    write:()=>snapshot?supabase.from('trade_appointments').update({...draft,updated_at})
     .eq('id',snapshot.id).eq('tradesperson_id',uid).eq('updated_at',snapshot.updated_at)
     .eq('status','scheduled').is('job_id',null).is('grid_request_id',null).select('*').maybeSingle():
     supabase.from('trade_appointments').insert({...attempt,updated_at}).select('*').single(),
   });
   if(!snapshot)attemptedCreates.forget(draft);
   remember(row);setEditing(false);if(view==='week')setWeekDay(ukDayOf(new Date(row.starts_at)));else setView('upcoming');editRow.current=null;onSaved?.(row.starts_at);
  }catch(e:any){
   if(snapshot){
    // Reload, but retain the user's unsaved draft until they choose to leave it.
    Alert.alert('Could not confirm the update',noticeFor(e)+' If it changed elsewhere, reopen the latest booking.');
   }else Alert.alert('Could not confirm the booking',e?.code?noticeFor(e):'Reconnect and tap Save again without changing the draft to check the same booking.');
  }finally{finish();setSaving(false);void refreshAppointments();}
 };
 const mutatePrivate=async(v:Appointment,action:'completed'|'cancelled'|'delete')=>{
  if(!uid||v.job_id||v.grid_request_id)return;
  const finish=writes.start();if(!finish)return;
  setPrivateBusy(true);refreshRequests.invalidate();
  const scope=()=>supabase.from('trade_appointments');
  const read=()=>scope().select('*').eq('id',v.id).eq('tradesperson_id',uid).maybeSingle();
  try{
   if(action==='delete'){
    let error:unknown;
    try{
     const result=await scope().delete().eq('id',v.id).eq('tradesperson_id',uid)
      .eq('updated_at',v.updated_at).is('job_id',null).is('grid_request_id',null).select('id').maybeSingle();
     if(result.data?.id===v.id&&!result.error){setItems(old=>old.filter(x=>x.id!==v.id));return;}
     error=result.error;
    }catch(e){error=e;}
    const latest=await read();
    if(!latest.error&&!latest.data){setItems(old=>old.filter(x=>x.id!==v.id));return;}
    throw error??latest.error??Error('The booking has changed. Reopen the latest version.');
   }
   const row=await confirmedWrite<Appointment>({
    write:()=>scope().update({status:action,updated_at:new Date().toISOString()}).eq('id',v.id)
     .eq('tradesperson_id',uid).eq('updated_at',v.updated_at).eq('status','scheduled')
     .is('job_id',null).is('grid_request_id',null).select('*').maybeSingle(),
    verify:read,
    matches:row=>!!row&&row.tradesperson_id===uid&&row.id===v.id&&!row.job_id&&!row.grid_request_id&&row.status===action,
   });
   remember(row);
  }catch(e:any){Alert.alert('Could not update your diary',noticeFor(e));}
  finally{finish();setPrivateBusy(false);void refreshAppointments();}
 };
 const remove=(v:Appointment)=>Alert.alert('Delete booking?',v.title,[{text:'Cancel',style:'cancel'},
  {text:'Delete',style:'destructive',onPress:()=>void mutatePrivate(v,'delete')}]);
 const cancelBooking=(v:Appointment)=>Alert.alert('Cancel private booking?',v.title,[{text:'Keep booking',style:'cancel'},
  {text:'Cancel booking',style:'destructive',onPress:()=>void mutatePrivate(v,'cancelled')}]);
 const requestLeave=(next:()=>void)=>{
  if(writes.busy()){Alert.alert('Confirming your diary change','Wait for the current update to finish.');return;}
  if(!editing||currentDraft()===initialDraft.current){next();return;}
  Alert.alert('Discard unsaved booking changes?','Your existing diary bookings will not change.',[
   {text:'Keep editing',style:'cancel'},{text:'Discard changes',style:'destructive',onPress:next},
  ]);
 };
 useEffect(()=>{
  if(!leaveGuard)return;
  leaveGuard.current=requestLeave;
  return()=>{if(leaveGuard.current===requestLeave)leaveGuard.current=null;};
 },[leaveGuard,editing,customerId,title,name,address,notes,date,time,duration,writes]);
 const leave=()=>requestLeave(()=>{if(!editing||onSaved){goBack();return;}setEditing(false);setPickCustomer(false);editRow.current=null;});
 const now=Date.now();
 const today=ukDayOf(new Date(now));
 const weekDays=view==='week'?diaryWeek(weekDay):[];
 const onDay=(value:string)=>appointmentsInDay(items,ukSlotToISO(value,'00:00')!,ukSlotToISO(shiftDiaryDay(value,1),'00:00')!);
 const visible=(view==='week'?onDay(weekDay):items.filter(v=>view==='upcoming'?
  v.status==='scheduled'&&Date.parse(v.ends_at)>=now:
  v.status!=='scheduled'||Date.parse(v.ends_at)<now
 )).sort((a,b)=>(view==='past'?-1:1)*(Date.parse(a.starts_at)-Date.parse(b.starts_at)));
 const dayLabel=(value:string,full=false)=>new Intl.DateTimeFormat('en-GB',{
  timeZone:'Europe/London',weekday:full?'long':'short',day:'numeric',month:full?'long':undefined,
 }).format(new Date(value+'T12:00:00Z'));
 const nextBookingSection=()=>{if(bookingStep===0&&!title.trim()){Alert.alert('Add an appointment title','Describe the work before continuing.');return;}if(bookingStep<2)setBookingStep(v=>v+1);};
 useSwipeActions(saving||privateBusy?{}:{
  back:()=>{if(bookingStep>0&&editing&&!writes.busy()){setBookingStep(v=>v-1);return;}leave();},
  forward:editing&&bookingStep<2?nextBookingSection:undefined,
 },20);
 return <View style={s.root}>
 <View style={s.header}>
 <MotionPressable style={s.back} onPress={leave} accessibilityRole="button" accessibilityLabel="Back" disabled={saving||privateBusy}><ArrowLeft size={23} color={C.ink}/></MotionPressable>
 <View style={{flex:1}}><Text style={s.eyebrow}>BUSINESS TOOLS</Text><Text style={s.title}>{editing?(editId?'Edit booking':'New booking'):'Job diary'}</Text></View>
 {!editing&&hasLoaded&&!!uid?<MotionPressable disabled={privateBusy} onPress={()=>startNew(view==='week'?weekDay:undefined)} style={s.new}><Plus size={20} color="#FFFFFF"/><Text style={s.newText}>Add</Text></MotionPressable>:null}
 </View>
 {loading?<ActivityIndicator style={{marginTop:50}} size="large" color={C.teal}/>:
 !hasLoaded||!uid?<View style={s.page}><Text accessibilityRole="alert" style={s.explain}>{loadError||'Sign in to see your diary.'}</Text>
 <MotionPressable accessibilityRole="button" style={s.primary} onPress={()=>setReload(n=>n+1)}><Text style={s.primaryText}>Retry diary</Text></MotionPressable></View>:
 editing?<View style={{flex:1}}><ScrollView ref={bookingScrollRef} automaticallyAdjustKeyboardInsets contentContainerStyle={[s.page,{paddingBottom:110}]} keyboardShouldPersistTaps="handled">
 <DocumentPresetBar ownerId={uid} scope="document" documentKind="appointment"
  snapshot={{title,notes,duration,address}}
  onApply={payload=>{
   if(!payload||typeof payload!=='object')return;
   setTitle(String(payload.title||''));setNotes(String(payload.notes||''));
   setAddress(String(payload.address||''));
   setDuration(Math.max(15,Math.min(720,Math.round(Number(payload.duration)||60))));
   setBookingStep(0);
   // Customer and appointment time deliberately remain unchanged: never silently rebook a previous customer.
  }}/>
 <FormFlowSteps labels={['Job details','Time','Review']} active={bookingStep} onSelect={step=>{if(!writes.busy())setBookingStep(step);}}
 subtitle={['Who and where is the appointment for?','Choose when the work takes place.','Check everything before adding it to the diary.'][bookingStep]}/>
 {bookingStep===0&&<View style={s.card}>
 <Field label="Work / appointment title *" value={title} change={setTitle} placeholder="e.g. Replace radiator valves"/>
 <Text style={s.explain}>
  For a Tradarr customer job, open the accepted job in Jobs to propose an appointment.
  The customer must agree before the booking enters your diary.
 </Text>
 <Text style={s.label}>Customer (optional)</Text>
 {customerError&&<Text accessibilityRole="alert" style={s.explain}>Saved customers could not load. You can type a customer name instead.</Text>}
 <MotionPressable style={s.customerPick} onPress={()=>setPickCustomer(x=>!x)} disabled={customerError}>
 <Users size={18} color={C.teal}/><Text style={{flex:1,color:C.teal,fontSize:13,fontWeight:'600'}}>{customerId?customers.find(x=>x.id===customerId)?.name:'Choose saved customer'}</Text><ChevronRight size={18} color={C.teal}/>
 </MotionPressable>
 {pickCustomer?<View style={s.pickList}>
 <MotionPressable style={s.pickOption} onPress={()=>setCustomer(null)}><Text style={s.pickText}>No saved customer</Text></MotionPressable>
 {customers.map(x=><MotionPressable key={x.id} onPress={()=>setCustomer(x)} style={s.pickOption}><Text style={s.pickText}>{x.name}</Text></MotionPressable>)}
 </View>:null}
 <Field label="Customer name" value={name} change={setName}/>
 <Field label="Job address" value={address} change={setAddress} multi/>
 </View>}
 {bookingStep===1&&<View style={s.card}>
 <View style={{flexDirection:'row',gap:10}}><View style={{flex:1}}><Field label="Date (YYYY-MM-DD)" value={date} change={setDate}/></View>
 <View style={{flex:1}}><Field label="Start time (HH:MM)" value={time} change={setTime}/></View></View>
 <Text style={s.label}>Time reserved</Text>
 <View style={s.chips}>{[30,60,90,120,180,240,360,480,720].map(d=><MotionPressable key={d} onPress={()=>setDuration(d)} style={[s.chip,d===duration&&s.chipOn]}>
 <Text style={[s.chipText,d===duration&&s.chipTextOn]}>{d<60?d+'m':d/60+'h'}</Text></MotionPressable>)}</View>
 <Text style={s.label}>Find a time that fits</Text><Text style={s.note}>Leave a buffer around existing visits and published Grid slots. Choose enough travel and preparation time for your actual journey.</Text>
 <View style={s.chips}>{[0,15,30,60].map(b=><MotionPressable key={b} accessibilityRole="button" accessibilityLabel={'Buffer '+b+' minutes'} onPress={()=>setSuggestBuffer(b)} style={[s.chip,suggestBuffer===b&&s.chipOn]}><Text style={[s.chipText,suggestBuffer===b&&s.chipTextOn]}>{b}m buffer</Text></MotionPressable>)}</View>
 <MotionPressable accessibilityRole="button" accessibilityLabel="Find available diary times" disabled={suggestBusy} onPress={()=>void findBookingTimes()} style={s.chip}>{suggestBusy?<ActivityIndicator color={C.teal}/>:<Text style={s.chipText}>Find available diary times</Text>}</MotionPressable>
 {suggestMsg?<Text style={s.note}>{suggestMsg}</Text>:null}
 {suggestions.length?<><Text style={s.note}>Possible starts from saved working hours and current diary; not a confirmed booking or live travel estimate.</Text><View style={s.chips}>{suggestions.map(v=><MotionPressable key={v.start} accessibilityRole="button" accessibilityLabel={'Choose diary time '+v.time} onPress={()=>setTime(v.time)} style={[s.chip,time===v.time&&s.chipOn]}><Text style={[s.chipText,time===v.time&&s.chipTextOn]}>{v.time}</Text></MotionPressable>)}</View></>:null}
 <Field label="Job notes" value={notes} change={setNotes} multi placeholder="Parts needed, access instructions..."/>
 </View>}
 {bookingStep===2&&<View style={s.card}>
  <Text style={s.reviewEyebrow}>APPOINTMENT SUMMARY</Text>
  <Text style={s.reviewTitle}>{title||'Appointment title missing'}</Text>
  <Text style={s.reviewLine}>Customer: {name||'Not specified'}</Text>
  <Text style={s.reviewLine}>Address: {address||'Not specified'}</Text>
  <Text style={s.reviewLine}>Date: {date} at {time}</Text>
  <Text style={s.reviewLine}>Reserved for {duration} minutes</Text>
  {notes?<Text style={[s.reviewLine,{marginTop:10}]}>Notes: {notes}</Text>:null}
  <Text style={[s.explain,{marginTop:16,marginBottom:0}]}>Tradarr checks your diary for overlapping appointments when you save.</Text>
 </View>}
 </ScrollView>
 <FormFlowFooter active={bookingStep} total={3}
 onPrevious={()=>{if(!writes.busy())setBookingStep(v=>Math.max(0,v-1));}}
 onNext={()=>{
   if(writes.busy())return;
   if(bookingStep===0&&!title.trim()){Alert.alert('Add an appointment title','Describe the work before continuing.');return;}
   if(bookingStep<2)setBookingStep(v=>v+1);else void save();
 }}
 nextDisabled={saving} primaryLabel={bookingStep===2?(saving?'Saving…':'Save appointment'):'Continue'}/>
 </View>:
 <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page}>
 {loadError&&<View><Text accessibilityRole="alert" style={s.explain}>{loadError}</Text>
 <MotionPressable accessibilityRole="button" disabled={privateBusy} onPress={()=>setReload(n=>n+1)} style={s.primary}><Text style={s.primaryText}>Retry diary</Text></MotionPressable></View>}
 <Text style={s.explain}>Appointments from accepted Tradarr jobs and Grid slots appear alongside your private diary. Confirmed times cannot overlap.</Text>
 <WorkspaceSummary kind="diary" kicker="Appointments · UK time" title="Your working diary." description="Review confirmed visits and private appointments in one place." metrics={loadError?[]:[{value:items.filter(x=>x.status==='scheduled'&&new Date(x.ends_at).getTime()>=now).length,label:'Upcoming visits'},{value:onDay(today).length,label:'Today'}]}/>
 <View style={[s.tabs,weekWrap&&{flexWrap:'wrap'}]}>{(['upcoming','week','past'] as const).map(x=><MotionPressable key={x} onPress={()=>setView(x)} style={[s.tab,weekWrap&&{minWidth:92},view===x&&s.tabOn]}
  accessibilityRole="button" accessibilityState={{selected:view===x}}>
 <Text style={[s.tabText,view===x&&s.tabTextOn]}>{x==='upcoming'?'Upcoming':x==='week'?'Week':'Past & completed'}</Text></MotionPressable>)}</View>
 {view==='week'&&<View style={s.card}>
  <View style={s.weekNav}>
   <MotionPressable accessibilityRole="button" accessibilityLabel="Previous week" style={s.smallBtn} onPress={()=>setWeekDay(shiftDiaryDay(weekDay,-7))}><Text style={s.smallText}>Previous</Text></MotionPressable>
   <MotionPressable accessibilityRole="button" style={s.smallBtn} onPress={()=>setWeekDay(today)}><Text style={s.smallText}>Today</Text></MotionPressable>
   <MotionPressable accessibilityRole="button" accessibilityLabel="Next week" style={s.smallBtn} onPress={()=>setWeekDay(shiftDiaryDay(weekDay,7))}><Text style={s.smallText}>Next</Text></MotionPressable>
  </View>
  <Text style={s.date}>Week of {dayLabel(weekDays[0],true)}</Text>
  <View style={s.weekDays}>{weekDays.map(d=>{
   const count=onDay(d).length;
   return <MotionPressable key={d} accessibilityRole="button" accessibilityLabel={dayLabel(d,true)+', '+count+' appointments'}
    accessibilityState={{selected:d===weekDay}} onPress={()=>setWeekDay(d)}
    style={[s.weekDay,weekWrap&&{minWidth:50},d===weekDay&&s.tabOn]}>
    <Text style={[s.tabText,d===weekDay&&s.tabTextOn]}>{dayLabel(d)}</Text>
    <Text style={s.summarySub}>{count}</Text>
   </MotionPressable>;
  })}</View>
  <Text style={s.emptyTitle}>{dayLabel(weekDay,true)}</Text>
 </View>}
 {visible.length?visible.map(x=><View key={x.id} style={s.card}>
 <View style={s.entryHead}><View style={{flex:1}}><Text style={s.date}>{new Date(x.starts_at).toLocaleDateString('en-GB',{timeZone:'Europe/London',weekday:'short',day:'numeric',month:'short'})}</Text>
 <Text style={s.entryTitle}>{x.title}</Text></View>
 <Text style={s.time}>{new Date(x.starts_at).toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'})}</Text></View>
 <View style={s.info}><Clock3 size={15} color={C.muted}/><Text style={s.sub}>{Math.round((new Date(x.ends_at).getTime()-new Date(x.starts_at).getTime())/60000)} mins · {x.status}</Text></View>
 {x.customer_name?<View style={s.info}><Users size={15} color={C.muted}/><Text style={s.sub}>{x.customer_name}</Text></View>:null}
 {x.address?<View style={s.info}><MapPin size={15} color={C.muted}/><Text style={s.sub}>{x.address}</Text></View>:null}
 {view==='week'&&ukDayOf(new Date(x.starts_at))!==weekDay?<Text style={s.note}>Continued from a previous day</Text>:null}
 {x.notes?<Text style={s.note}>{x.notes}</Text>:null}
 {x.job_id&&x.status==='scheduled'?<BookingReschedulePanel viewerId={uid} jobId={x.job_id}
   currentStart={x.starts_at} currentEnd={x.ends_at} onUpdated={()=>{void refreshAppointments()}}/>:null}
 {x.grid_request_id?<Text style={s.note}>Grid booking · exact time reserved</Text>:null}
 <View style={s.actions}>
 {!x.job_id&&!x.grid_request_id&&x.status==='scheduled'?<MotionPressable disabled={privateBusy} onPress={()=>startEdit(x)} style={s.smallBtn}>
  <Pencil size={16} color={C.teal}/><Text style={s.smallText}>Edit</Text></MotionPressable>:null}
 {!x.job_id&&!x.grid_request_id&&x.status==='scheduled'?<><MotionPressable disabled={privateBusy} onPress={()=>void mutatePrivate(x,'completed')} style={s.smallBtn}><Check size={16} color={C.teal}/><Text style={s.smallText}>Complete</Text></MotionPressable>
 <MotionPressable disabled={privateBusy} onPress={()=>cancelBooking(x)} style={s.smallBtn}><Text style={s.smallText}>Cancel</Text></MotionPressable></>:null}
 {!x.job_id&&!x.grid_request_id?<MotionPressable style={{marginLeft:'auto',padding:9}}
 accessibilityRole="button" accessibilityLabel={'Delete '+x.title} disabled={privateBusy} onPress={()=>remove(x)}><Trash2 size={17} color={C.coralDark}/></MotionPressable>:null}</View>
 </View>):<View style={s.empty}><CalendarDays size={35} color={C.teal}/><Text style={s.emptyTitle}>{view==='upcoming'?'No upcoming bookings':view==='week'?'No appointments on this day':'No past appointments'}</Text>
 <Text style={s.explain}>{view==='past'?'Completed or past bookings appear here.':'Add a private job or appointment to organise your day.'}</Text>
 {(view==='upcoming'||(view==='week'&&weekDay>=today))?<MotionPressable onPress={()=>startNew(view==='week'?weekDay:undefined)} style={s.primary}><Plus size={19} color="#FFFFFF"/><Text style={s.primaryText}>Add booking</Text></MotionPressable>:null}</View>}
 </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.proBackground},header:{flexDirection:'row',alignItems:'center',paddingVertical:15,...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},title:{color:C.ink,marginTop:3,...toolInterface.title},
 new:{backgroundColor:C.darkTeal,paddingHorizontal:15,flexDirection:'row',alignItems:'center',gap:5,...toolInterface.smallAction},newText:{color:'#FFFFFF',fontWeight:'600'},
 page:{paddingBottom:40,paddingTop:9,...toolInterface.content},
 reviewEyebrow:{fontSize:10,fontWeight:'500',letterSpacing:.4,color:C.teal},
 reviewTitle:{fontSize:22,fontWeight:'600',color:C.ink,marginTop:9,marginBottom:16},
 reviewLine:{fontSize:13,color:C.muted,lineHeight:22,marginBottom:5},explain:{color:C.muted,fontSize:13,lineHeight:21,marginBottom:18},
 card:{backgroundColor:'#FFFFFF',padding:18,marginBottom:14,...theme.shadow,...toolInterface.panel},
 field:{marginBottom:13},label:{color:C.ink,marginBottom:7,...toolInterface.label},
 input:{color:C.ink,...toolInterface.input},
 customerPick:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:12,minHeight:49,backgroundColor:C.tealTint,borderRadius:13,marginBottom:13},
 pickList:{maxHeight:205,borderRadius:13,paddingHorizontal:10,backgroundColor:'#F7FAF8',marginBottom:12},
 pickOption:{paddingVertical:12,borderBottomWidth:1,borderColor:C.line},pickText:{color:C.ink,fontWeight:'600',fontSize:13},
 chips:{flexDirection:'row',gap:5,marginBottom:15},chip:{flex:1,minHeight:40,borderRadius:14,backgroundColor:'#F2F6F5',alignItems:'center',justifyContent:'center'},
 chipOn:{backgroundColor:C.darkTeal},chipText:{color:C.muted,fontSize:12,fontWeight:'500'},chipTextOn:{color:'#FFFFFF'},
 primary:{paddingHorizontal:17,backgroundColor:C.darkTeal,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,marginTop:10,...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 summary:{borderRadius:24,backgroundColor:'#DCEEE6',padding:19,flexDirection:'row',alignItems:'center',gap:15,...theme.shadow},
 summaryBig:{fontSize:19,fontWeight:'600',color:C.ink},summarySub:{fontSize:12,color:C.muted,marginTop:5},
 tabs:{flexDirection:'row',gap:5,padding:4,backgroundColor:'#E7EFED',borderRadius:18,marginVertical:18},
 tab:{flex:1,minHeight:46,borderRadius:15,alignItems:'center',justifyContent:'center'},tabOn:{backgroundColor:'#FFFFFF'},
 weekNav:{flexDirection:'row',flexWrap:'wrap',gap:7,marginBottom:12},weekDays:{flexDirection:'row',flexWrap:'wrap',gap:5,marginVertical:12},
 weekDay:{flex:1,minWidth:0,minHeight:48,borderRadius:12,backgroundColor:'#E7EFED',paddingHorizontal:3,paddingVertical:5,alignItems:'center',justifyContent:'center'},
 tabText:{color:C.muted,fontWeight:'600',fontSize:13,textAlign:'center'},tabTextOn:{color:C.ink,fontWeight:'600'},
 entryHead:{flexDirection:'row',alignItems:'center'},date:{fontSize:12,fontWeight:'600',color:C.teal},
 entryTitle:{fontSize:17,fontWeight:'600',color:C.ink,marginTop:6},time:{fontSize:13,fontWeight:'600',color:C.teal,backgroundColor:C.tealTint,padding:9,borderRadius:12,overflow:'hidden'},
 info:{flexDirection:'row',gap:8,alignItems:'center',marginTop:10},sub:{flex:1,fontSize:12,color:C.muted},
 note:{marginTop:12,padding:10,borderRadius:10,backgroundColor:'#F6FAF8',fontSize:12,color:C.ink},
 actions:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:7,borderTopWidth:1,borderTopColor:C.line,paddingTop:12,marginTop:15},
 smallBtn:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:C.tealTint,borderRadius:19,paddingHorizontal:12,minHeight:35},
 smallText:{fontSize:12,fontWeight:'600',color:C.teal},
 empty:{backgroundColor:'#FFFFFF',alignItems:'center',gap:9,padding:26,...theme.shadow,...toolInterface.panel},emptyTitle:{color:C.ink,...toolInterface.section}
});

