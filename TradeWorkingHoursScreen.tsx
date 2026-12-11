import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import {ArrowLeft,CalendarClock,CheckCircle2,ChevronDown,Clock3,Copy,Save} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {confirmedWrite,createLatestRequest,createSingleFlight} from './lib/confirmedWrite.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
import {loadWeeklyHours,matchHours,scheduleMinutes,validInterval,weeklyDays,weeklyPayload,normalizeWorkingTime,hourlyQuickTimes,type WeeklyDay} from './lib/weeklyHours.mjs';
import {useSwipeActions} from './SwipeNavigation';
import {usePhoneViewport} from './PhoneLayout';
import {theme} from './theme';

const C=theme.colors;
const columns='weekday,enabled,start_local,end_local';
const message=(error:unknown)=>error&&typeof error==='object'&&'message' in error?String(error.message):'Try again when you’re back online.';
const duration=(minutes:number)=>minutes%60?`${Math.floor(minutes/60)}h ${minutes%60}m`:`${minutes/60}h`;
type LeaveGuard=React.RefObject<((leave:()=>void)=>void)|null>;
export default function TradeWorkingHoursScreen({goBack,leaveGuard,openAvailability}:{goBack:()=>void;leaveGuard?:LeaveGuard;openAvailability?:()=>void}){
 const [userId,setUserId]=useState('');
 const [rows,setRows]=useState<WeeklyDay[]>(weeklyDays);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [published,setPublished]=useState(false);
 const [dirty,setDirty]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [loadFailed,setLoadFailed]=useState(false);
 const [expanded,setExpanded]=useState<number|null>(null);
 const [picker,setPicker]=useState<{day:number;field:'start'|'end'}|null>(null);
 const baseline=useRef<WeeklyDay[]>(weeklyDays);
 const latest=useRef(createLatestRequest()).current;
 const flight=useRef(createSingleFlight()).current;
 const alive=useRef(false);
 const {width,fontScale}=usePhoneViewport();
 const stacked=width<350||fontScale>1.25;
 const read=(id:string)=>supabase.from('trade_working_hours').select(columns).eq('tradesperson_id',id);

 const reload=useCallback(async()=>{
  const isLatest=latest.start();
  setLoading(true);setLoadFailed(false);setError('');setNotice('');
  try{
   const {data:{user},error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),10000,'Could not verify your sign-in.');
   if(authError||!user)throw new Error('Sign in as a tradesperson before changing your hours.');
   const {data,error:loadError}=await withRequestDeadline(()=>read(user.id),12000,'Loading saved hours timed out.');
   if(loadError||!data)throw loadError??new Error('Saved hours could not be checked.');
   if(!isLatest())return;
   const current=loadWeeklyHours(data);
   baseline.current=current;
   setUserId(user.id);setRows(current);setPublished(data.length>0);setDirty(false);
  }catch(e){
   if(!isLatest())return;
   setUserId('');setLoadFailed(true);setError(message(e));
  }finally{
   if(isLatest())setLoading(false);
  }
 },[latest]);
 useEffect(()=>{alive.current=true;void reload();return()=>{alive.current=false;latest.invalidate();}},[latest,reload]);

 const askLeave=useCallback((leave:()=>void)=>{
  if(flight.busy()){Alert.alert('Saving working hours','Wait for confirmation before leaving.');return;}
  if(!dirty){leave();return;}
  Alert.alert('Discard working hours changes?','Your published hours will stay as they are.',[
   {text:'Keep editing',style:'cancel'},{text:'Discard changes',style:'destructive',onPress:leave}
  ]);
 },[dirty,flight]);
 useEffect(()=>{
  if(!leaveGuard)return;
  leaveGuard.current=askLeave;
  return()=>{if(leaveGuard.current===askLeave)leaveGuard.current=null;};
 },[leaveGuard,askLeave]);
 useSwipeActions({back:()=>askLeave(goBack)},20);

 const update=(weekday:number,patch:Partial<WeeklyDay>)=>{
  if(flight.busy())return;
  setRows(old=>old.map(day=>day.weekday===weekday?{...day,...patch}:day));
  if(patch.enabled===true)setExpanded(weekday);
  if(patch.enabled===false&&expanded===weekday)setExpanded(null);
  setDirty(true);setError('');setNotice('');
 };
 const setPreset=(kind:'weekdays'|'standard'|'longer'|'weekend'|'close')=>{
  if(flight.busy())return;
  setRows(old=>old.map(day=>{if(kind==='close')return {...day,enabled:false};const enabled=kind==='weekend'?[6,0].includes(day.weekday):day.weekday>=1&&day.weekday<=5;return {...day,enabled,...(enabled?{start:kind==='weekend'?'09:00':kind==='longer'?'07:00':'08:00',end:kind==='weekend'?'16:00':kind==='longer'?'18:00':kind==='standard'?'17:00':'18:00'}:{})}}));
  setPicker(null);
  setExpanded(null);setDirty(true);setError('');setNotice('');
 };
 const copyOpenDays=(from:WeeklyDay)=>{
  if(flight.busy()||!validInterval(from.start,from.end))return;
  setRows(old=>old.map(d=>d.enabled?{...d,start:from.start,end:from.end}:d));
  setDirty(true);setError('');setNotice(`Copied ${from.start}–${from.end} to your open days. Save to publish.`);
 };
 const save=async()=>{
  if(!userId||loadFailed||loading||(!dirty&&published))return;
  const done=flight.start();if(!done)return;
  let writeStarted=false;
  try{
   const payload=weeklyPayload(rows.map(day=>({...day,start:normalizeWorkingTime(day.start)??day.start,end:normalizeWorkingTime(day.end)??day.end})),baseline.current,userId,new Date().toISOString());
   setSaving(true);setError('');setNotice('');
   const {data:{user},error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),10000,'Could not verify your sign-in.');
   if(authError||user?.id!==userId)throw new Error('Your signed-in account changed. Reload before saving.');
   if(!alive.current)return;
   writeStarted=true;
   const verified=await confirmedWrite({
    write:()=>withRequestDeadline(()=>supabase.from('trade_working_hours').upsert(payload,{onConflict:'tradesperson_id,weekday'})
     .select(columns),15000,'Saving took too long to confirm.'),
    verify:()=>withRequestDeadline(()=>read(userId),12000,'Could not confirm the saved schedule.'),
    matches:(result)=>matchHours(result,payload),
   });
   if(!alive.current)return;
   const saved=loadWeeklyHours(verified);
   baseline.current=saved;setRows(saved);
   setPublished(true);setDirty(false);setExpanded(null);
   setNotice('Working hours saved. Customers can request time during open hours; you still accept each appointment.');
  }catch(e){
   if(alive.current)setError(writeStarted?`Could not confirm these hours. Your draft is still here. ${message(e)}`:message(e));
  }finally{
   done();if(alive.current)setSaving(false);
  }
 };
 const count=rows.filter(day=>day.enabled).length;
 const normalizedRows=rows.map(day=>({...day,start:normalizeWorkingTime(day.start)??day.start,end:normalizeWorkingTime(day.end)??day.end}));
 const hasInvalid=normalizedRows.some(day=>day.enabled&&!validInterval(day.start,day.end));
 const opened=normalizedRows.filter(day=>day.enabled);
 const typical=opened.length&&opened.every(day=>day.start===opened[0].start&&day.end===opened[0].end)&&!hasInvalid?opened[0].start+' – '+opened[0].end:opened.length?'Varies by day':'Not set';
 const blocked=saving||!userId||hasInvalid||(!dirty&&published);
 return <View style={s.root}>
  <View style={s.header}>
   <MotionPressable style={s.back} onPress={()=>askLeave(goBack)} accessibilityLabel="Back to business tools">
    <ArrowLeft size={23} color={C.ink}/>
   </MotionPressable>
   <View style={s.flex}>
    <Text style={s.eyebrow}>YOUR DIARY</Text>
    <Text accessibilityRole="header" style={s.title}>Working hours</Text>
   </View>
   {published&&!dirty?<CheckCircle2 size={22} color={C.teal}/>:null}
  </View>
  {loading?<ActivityIndicator style={{marginTop:45}} color={C.teal} size="large" accessibilityLabel="Loading saved working hours"/>:
  <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="on-drag">
   {loadFailed?<View style={s.card}>
    <Text style={s.cardTitle}>Couldn’t load saved hours</Text>
    <Text accessibilityRole="alert" style={s.error}>{error}</Text>
    <Text style={s.note}>Editing stays locked until your existing schedule can be checked.</Text>
    <MotionPressable onPress={()=>void reload()} style={s.secondary} accessibilityLabel="Retry loading working hours"><Text style={s.buttonText}>Try again</Text></MotionPressable>
   </View>:<>
    <View style={s.hero}>
     <View style={s.heroHead}><CalendarClock size={25} color="#BBE3DA"/>
      <View style={s.flex}><Text style={s.heroTitle}>Weekly availability</Text>
       <Text style={s.heroNote}>{dirty?'Unsaved changes':published?'Published schedule':'Suggested hours, not yet published'}</Text>
      </View>
     </View>
     <View style={s.metrics}><View style={[s.metricCard,{backgroundColor:'#FBE7DF'}]}><Text style={s.metricValue}>{count} days</Text><Text style={s.metricCaption}>Working per week</Text></View><View style={[s.metricCard,{backgroundColor:'#DCEEE6'}]}><Text style={s.metricValue}>{hasInvalid?'Check times':duration(scheduleMinutes(normalizedRows))}</Text><Text style={s.metricCaption}>Weekly hours</Text></View><View style={[s.metricCard,{backgroundColor:'#F5E6D4'}]}><Text style={s.metricValue}>{typical}</Text><Text style={s.metricCaption}>Typical hours · UK</Text></View></View>
    </View>
    {openAvailability&&<MotionPressable accessibilityRole="button" accessibilityLabel="Manage live job availability" onPress={()=>askLeave(openAvailability)} style={s.availabilityCard}><View style={s.flex}><Text style={s.cardTitle}>Live job availability</Text><Text style={s.note}>Go online or offline separately from your weekly hours.</Text></View><View style={s.availabilityAction}><Text style={s.buttonText}>Manage</Text><ChevronDown size={16} color={C.teal} style={{transform:[{rotate:'-90deg'}]}}/></View></MotionPressable>}
    <View style={s.presets}>
     {([{kind:'standard',label:'Standard week',time:'Mon–Fri · 08–17'},{kind:'longer',label:'Longer hours',time:'Mon–Fri · 07–18'},{kind:'weekend',label:'Weekend work',time:'Sat–Sun · 09–16'}] as const).map((p,index)=><MotionPressable key={p.kind} disabled={saving} onPress={()=>setPreset(p.kind)} style={[s.presetTile,{backgroundColor:['#FBE7DF','#DCEEE6','#F5E6D4'][index]}]} accessibilityLabel={p.label}><CalendarClock size={17} color={C.teal}/><Text style={s.presetTitle}>{p.label}</Text><Text style={s.metricCaption}>{p.time}</Text></MotionPressable>)}
     <MotionPressable disabled={saving} onPress={()=>setPreset('close')} style={s.secondary} accessibilityLabel="Mark all days closed"><Text style={s.buttonText}>Close all days</Text></MotionPressable>
    </View>
    <View style={s.card}>
     <Text accessibilityRole="header" style={s.cardTitle}>Set your week</Text>
     <Text style={s.note}>Tap an open day to adjust its hours. Changes go live only when you save.</Text>
     {rows.map((day,index)=>{
      const editing=expanded===day.weekday&&day.enabled;
      const invalid=day.enabled&&!validInterval(normalizeWorkingTime(day.start),normalizeWorkingTime(day.end));
      return <View key={day.weekday} style={[s.day,{backgroundColor:day.enabled?'#E5F2EB':'#EEF1F2'},invalid&&{backgroundColor:'#FBE7DF'}]}>
       <View style={s.dayHead}>
        <MotionPressable disabled={saving||!day.enabled} onPress={()=>setExpanded(editing?null:day.weekday)}
         accessibilityLabel={'Edit '+day.name+' hours'} accessibilityState={{expanded:editing,disabled:saving||!day.enabled}}
         style={[s.dayLink,stacked&&{gap:4}]}>
         <View style={s.flex}>
          <Text style={s.dayName}>{day.name}</Text>
          <Text style={[s.dayTime,invalid&&s.error]}>{day.enabled?(invalid?'Check opening and closing times':`${day.start} – ${day.end}`):'Closed'}</Text>
         </View>
         {day.enabled&&<ChevronDown size={16} color={C.teal} style={editing?{transform:[{rotate:'180deg'}]}:undefined}/>}
        </MotionPressable>
        <View style={s.switchSlot}>
         <Switch disabled={saving} value={day.enabled} onValueChange={enabled=>update(day.weekday,{enabled})}
          trackColor={{false:'#B8C7C3',true:C.teal}} accessibilityLabel={day.name+' availability'}/>
        </View>
       </View>
       {editing&&<View style={s.editor}>
        <View style={[s.inputs,stacked&&{flexDirection:'column'}]}>
         <View style={s.flex}><Text style={s.label}>Opens</Text><View style={s.timeField}><TextInput value={day.start} editable={!saving} onChangeText={start=>update(day.weekday,{start})} onBlur={()=>{const v=normalizeWorkingTime(day.start);if(v&&v!==day.start)update(day.weekday,{start:v})}} maxLength={12} autoCorrect={false} selectTextOnFocus keyboardType="default" style={[s.input,s.timeInput]} placeholder="08:00" accessibilityLabel={day.name+' opening time'}/><MotionPressable disabled={saving} style={s.pickerButton} accessibilityLabel={'Choose '+day.name+' opening time'} onPress={()=>setPicker(old=>old?.day===day.weekday&&old.field==='start'?null:{day:day.weekday,field:'start'})}><ChevronDown size={18} color={C.teal}/></MotionPressable></View></View>
         <View style={s.flex}><Text style={s.label}>Closes</Text><View style={s.timeField}><TextInput value={day.end} editable={!saving} onChangeText={end=>update(day.weekday,{end})} onBlur={()=>{const v=normalizeWorkingTime(day.end);if(v&&v!==day.end)update(day.weekday,{end:v})}} maxLength={12} autoCorrect={false} selectTextOnFocus keyboardType="default" style={[s.input,s.timeInput]} placeholder="18:00" accessibilityLabel={day.name+' closing time'}/><MotionPressable disabled={saving} style={s.pickerButton} accessibilityLabel={'Choose '+day.name+' closing time'} onPress={()=>setPicker(old=>old?.day===day.weekday&&old.field==='end'?null:{day:day.weekday,field:'end'})}><ChevronDown size={18} color={C.teal}/></MotionPressable></View></View>
        </View>
        {picker?.day===day.weekday&&<View style={s.hourPicker}><Text style={s.label}>Choose {picker.field==='start'?'opening':'closing'} hour</Text><ScrollView style={{maxHeight:144}} nestedScrollEnabled keyboardShouldPersistTaps="handled" contentContainerStyle={s.hourGrid}>{hourlyQuickTimes.map(time=><MotionPressable key={time} disabled={saving} accessibilityLabel={'Select '+time} onPress={()=>{update(day.weekday,picker.field==='start'?{start:time}:{end:time});setPicker(null)}} style={[s.hourChoice,day[picker.field]===time&&{backgroundColor:'#DCEEE6'}]}><Text style={s.buttonText}>{time}</Text></MotionPressable>)}</ScrollView></View>}
        {count>1&&<MotionPressable disabled={saving||invalid} onPress={()=>copyOpenDays({...day,start:normalizeWorkingTime(day.start)??day.start,end:normalizeWorkingTime(day.end)??day.end})}
         accessibilityLabel={'Copy '+day.name+' hours to other open days'} style={[s.secondary,(saving||invalid)&&s.disabled]}>
         <Copy size={16} color={C.teal}/><Text style={s.buttonText}>Copy to open days</Text>
        </MotionPressable>}
       </View>}
      </View>;
     })}
    </View>
    <View style={s.help}><Clock3 size={20} color={C.teal}/><Text style={[s.note,s.flex]}>Published hours suggest available times around confirmed jobs. They don’t accept or move bookings.</Text></View>
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {!!notice&&<Text accessibilityLiveRegion="polite" style={s.notice}>{notice}</Text>}
    {hasInvalid&&<Text accessibilityLiveRegion="polite" style={s.error}>Enter any time (e.g. 07:37 or 5:42pm). Close later than you open.</Text>}
    <MotionPressable onPress={()=>void save()} disabled={blocked} accessibilityLabel="Save working hours"
     accessibilityState={{disabled:blocked,busy:saving}} style={[s.primary,blocked&&s.disabled]}>
     {saving?<ActivityIndicator color={C.white}/>:<><Save size={18} color={C.white}/><Text style={s.primaryText}>{published&&!dirty?'Hours saved':'Save working hours'}</Text></>}
    </MotionPressable>
   </>}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.proBackground},flex:{flex:1,minWidth:0},
 header:{flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:16,paddingVertical:12},
 back:{height:46,width:46,borderRadius:16,backgroundColor:C.white,alignItems:'center',justifyContent:'center'},
 eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.1,color:C.teal},
 title:{fontSize:26,fontWeight:'800',color:C.ink},page:{padding:15,paddingBottom:30,gap:10,width:'100%',maxWidth:710,alignSelf:'center'},
 hero:{borderRadius:22,backgroundColor:C.darkTeal,padding:15,gap:10},
 heroHead:{flexDirection:'row',alignItems:'center',gap:11},
 heroTitle:{fontSize:17,fontWeight:'800',color:C.white},
 heroNote:{fontSize:12,color:'#C4D8D6',marginTop:2},
 metrics:{flexDirection:'row',flexWrap:'wrap',gap:6},
 metric:{color:'#EFFAF8',fontSize:12,fontWeight:'700',paddingHorizontal:9,paddingVertical:5,borderRadius:10,backgroundColor:'#25454B'},
 presets:{flexDirection:'row',flexWrap:'wrap',gap:7},
 secondary:{alignSelf:'flex-start',minHeight:44,paddingHorizontal:11,paddingVertical:7,borderRadius:12,backgroundColor:C.tealTint,flexDirection:'row',alignItems:'center',gap:7,maxWidth:'100%'},
 buttonText:{color:C.teal,fontSize:12,fontWeight:'800',flexShrink:1},
 card:{backgroundColor:C.white,paddingHorizontal:13,paddingVertical:11,borderRadius:19,borderColor:C.line,borderWidth:1,gap:3},
 cardTitle:{color:C.ink,fontSize:15,fontWeight:'800'},
 note:{color:C.muted,fontSize:12,lineHeight:18},
 day:{paddingVertical:4,paddingHorizontal:9,borderRadius:12,marginTop:4},line:{borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:C.line},
 dayHead:{flexDirection:'row',alignItems:'center',gap:7},
 dayLink:{flex:1,minWidth:0,minHeight:46,flexDirection:'row',alignItems:'center',gap:8,paddingVertical:5},
 switchSlot:{minHeight:46,minWidth:49,justifyContent:'center',alignItems:'flex-end'},
 dayName:{fontSize:14,fontWeight:'800',color:C.ink},
 dayTime:{fontSize:12,color:C.muted,marginTop:2},
 editor:{backgroundColor:'#F5F8F7',borderRadius:13,padding:9,gap:8,marginTop:4,marginBottom:3},
 inputs:{flexDirection:'row',gap:8},
 label:{fontSize:12,fontWeight:'700',color:C.teal,marginBottom:4},
 input:{minHeight:46,padding:8,borderRadius:11,color:C.ink,borderWidth:1,borderColor:C.line,backgroundColor:C.white,fontSize:15},
 help:{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:'#E8F0EF',padding:10,borderRadius:13},
 error:{fontSize:12,color:C.coralText,fontWeight:'700'},
 notice:{color:C.teal,fontSize:12,fontWeight:'700'},
 primary:{minHeight:50,backgroundColor:C.coral,borderRadius:16,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,padding:10},
 primaryText:{color:C.white,fontWeight:'800',fontSize:14,flexShrink:1},
 availabilityCard:{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:17,backgroundColor:'#E2E8ED'},availabilityAction:{flexDirection:'row',alignItems:'center',gap:4,backgroundColor:C.white,padding:8,borderRadius:14},metricCard:{flex:1,minWidth:85,padding:9,borderRadius:12,gap:3},metricValue:{fontSize:15,fontWeight:'900',color:C.ink},metricCaption:{fontSize:10,color:C.muted,lineHeight:14},presetTile:{flex:1,minWidth:85,padding:9,borderRadius:14,gap:4},presetTitle:{fontSize:12,fontWeight:'800',color:C.ink},timeField:{flexDirection:'row',alignItems:'center',backgroundColor:C.white,borderRadius:11,borderWidth:1,borderColor:C.line},timeInput:{flex:1,minWidth:0,borderWidth:0,backgroundColor:'transparent'},pickerButton:{width:36,minHeight:44,justifyContent:'center',alignItems:'center'},hourPicker:{backgroundColor:C.white,padding:8,borderRadius:12},hourGrid:{flexDirection:'row',flexWrap:'wrap',gap:5},hourChoice:{minWidth:61,minHeight:38,borderRadius:9,backgroundColor:C.soft,justifyContent:'center',alignItems:'center',padding:7},
 disabled:{opacity:.5},
});
