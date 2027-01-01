import {toolInterface} from './ToolInterface';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,AppState,Linking,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,CalendarDays,Check,ChevronRight,MapPin,Navigation,Pause,Play,Plus,RefreshCw,Route,Users} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import BookingReschedulePanel from './BookingReschedulePanel';
import * as Location from 'expo-location';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {confirmedWrite,createSingleFlight,makeClientWriteId,sameInstant} from './lib/confirmedWrite.mjs';
import {formatUKDateTime} from './lib/scheduling';
import type {RouteMode} from './lib/routeMatching';
import {ARRIVAL_ETA_PRESETS,etaAgeLabel,shareJobArrivalEstimate} from './lib/jobJourney';
import {roadScheduleReview,roadDelayScenario,roadCostBreakdown} from './lib/routeFuel.mjs';
import {hasFullVisitAddress,visitAddressDirectionsUrl} from './lib/visitAddress';

type Appointment={id:string;title:string;starts_at:string;ends_at:string;address:string|null};
type Journey={id:string;anchor_appointment_id:string;mode:RouteMode;trade:string;start_area:string;end_area:string;
 starts_at:string;ends_at:string;status:string;max_deviation_miles:number;max_extra_visits:number;updated_at:string};
type Publication={
 id:string;tradesperson_id:string;anchor_appointment_id:string;mode:RouteMode;trade:string;
 start_area:string;end_area:string;start_latitude:number;start_longitude:number;end_latitude:number;end_longitude:number;
 starts_at:string;ends_at:string;max_deviation_miles:number;max_extra_visits:number;status:'open';
};
type Published=Omit<Publication,'status'>&{status:string;updated_at:string};
const journeyFields='id,tradesperson_id,anchor_appointment_id,mode,trade,start_area,end_area,starts_at,ends_at,status,max_deviation_miles,max_extra_visits,updated_at';
const publicationFields=`${journeyFields},start_latitude,start_longitude,end_latitude,end_longitude` as const;
function matchesPublication(row:Published|null,attempt:Publication){
 return !!row&&row.id===attempt.id&&row.tradesperson_id===attempt.tradesperson_id&&row.anchor_appointment_id===attempt.anchor_appointment_id
  &&row.mode===attempt.mode&&row.trade===attempt.trade&&row.start_area===attempt.start_area&&row.end_area===attempt.end_area
  &&sameInstant(row.starts_at,attempt.starts_at)&&sameInstant(row.ends_at,attempt.ends_at)
  &&row.start_latitude===attempt.start_latitude&&row.start_longitude===attempt.start_longitude
  &&row.end_latitude===attempt.end_latitude&&row.end_longitude===attempt.end_longitude
  &&Number(row.max_deviation_miles)===attempt.max_deviation_miles&&row.max_extra_visits===attempt.max_extra_visits
  &&['open','closed','paused'].includes(row.status);
}
type Stop={jobId:string;routePlanId:string;issue:string;status:string;
 requestedStart:string|null;requestedEnd:string|null;appointmentId:string|null;
 address:string|null;estimatedArrivalMinutes:number|null;etaUpdatedAt:string|null;latitude:number|null;longitude:number|null};
type Props={goBack:()=>void;openDiary:()=>void;openMessages:()=>void};
type RoadPreview={
 roadDistanceMiles:number;drivingMinutes:number;extraDrivingMinutes:number|null;
 extraRoadMiles?:number|null;scheduleFeasible?:boolean;savedDrivingMinutes?:number|null;savedRoadMiles?:number|null;
 stopOrder:string[];scheduleFeasibleOptimization:boolean;originType:'current_device'|'postcode_area'|'anchor_address';
 calculatedAt:string;estimateOnly:boolean;trafficAware:boolean;pricingSavingsGBP:null;
 addressBased?:boolean;comparisonType?:string|null;baselineScheduleFeasible?:boolean|null;legs?:Array<{id:string;anchor:boolean;arrivalAt:string;drivingMinutes:number;slackMinutes:number}>;
};
const C=theme.colors;

async function postcodeArea(value:string){
 const code=value.trim().toUpperCase().replace(/\s+/g,'');
 if(!/^[A-Z]{1,2}\d[A-Z\d]?(?:\d[A-Z]{2})?$/.test(code))
  throw new Error('Enter a UK postcode or district such as LE1 or LE1 7RH.');
 const full=/\d[A-Z]{2}$/.test(code);
 const api=full?'postcodes':'outcodes';
 const abort=new AbortController();
 const timeout=setTimeout(()=>abort.abort(),8500);
 let response:Response,result:any;
 try{
  response=await fetch('https://api.postcodes.io/'+api+'/'+encodeURIComponent(code),
   {signal:abort.signal});
  result=(await response.json())?.result;
 }catch(error:any){
  throw new Error(error?.name==='AbortError'?
   'Postcode search timed out. Check your connection and try again.':
   'Could not look up that postcode. Check your connection and retry.');
 }finally{clearTimeout(timeout);}

 if(!response.ok||!result||typeof result.latitude!=='number'||!Number.isFinite(result.latitude)||Math.abs(result.latitude)>90||
    typeof result.longitude!=='number'||!Number.isFinite(result.longitude)||Math.abs(result.longitude)>180)
  throw new Error('That postcode could not be located.');
 return {area:full?code.slice(0,-3):code,
  latitude:Number(Number(result.latitude).toFixed(2)),
  longitude:Number(Number(result.longitude).toFixed(2))};
}

export default function TradeRoutePlannerScreen({goBack,openDiary,openMessages}:Props){
 const [uid,setUid]=useState('');
 const [trade,setTrade]=useState('');
 const [registeredTrades,setRegisteredTrades]=useState<string[]>([]);
 const [appointments,setAppointments]=useState<Appointment[]>([]);
 const [journeys,setJourneys]=useState<Journey[]>([]);
 const [stops,setStops]=useState<Stop[]>([]);
 const [refreshing,setRefreshing]=useState(false);
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [creating,setCreating]=useState(false);
 const [mode,setMode]=useState<RouteMode>('on_my_way');
 const [anchorId,setAnchorId]=useState('');
 const [startPostcode,setStartPostcode]=useState('');
 const [endPostcode,setEndPostcode]=useState('');
 const [distance,setDistance]=useState(3);
 const [capacity,setCapacity]=useState(1);
 const [etaPickerJobId,setEtaPickerJobId]=useState<string|null>(null);
 const [etaBusyJobId,setEtaBusyJobId]=useState<string|null>(null);
 const [roadPreviews,setRoadPreviews]=useState<Record<string,RoadPreview>>({});
 const [roadErrors,setRoadErrors]=useState<Record<string,string>>({});
 const [roadBusy,setRoadBusy]=useState<string|null>(null);
 const [vehicleMpg,setVehicleMpg]=useState(''),[fuelPerLitre,setFuelPerLitre]=useState(''),[drivingHourlyValue,setDrivingHourlyValue]=useState(''),[roadBuffer,setRoadBuffer]=useState(15),[roadClock,setRoadClock]=useState(Date.now());
 const [roadSlowdown,setRoadSlowdown]=useState(20),[wearPerMile,setWearPerMile]=useState(''),[fixedCharges,setFixedCharges]=useState<Record<string,string>>({});
 useEffect(()=>{const timer=setInterval(()=>setRoadClock(Date.now()),60000);return()=>clearInterval(timer);},[]);
 const [editingStop,setEditingStop]=useState<string|null>(null);
 const [addressDrafts,setAddressDrafts]=useState<Record<string,string>>({});
 const [addressBusy,setAddressBusy]=useState<string|null>(null);
 const roadVersion=useRef(0);
 const readVersion=useRef(0);
 const activeOwner=useRef('');
 const writing=useRef(createSingleFlight()).current;
 const publications=useRef(new Map<string,Publication>()).current;
 const [readErrors,setReadErrors]=useState<string[]>([]);
 const [diaryReady,setDiaryReady]=useState(false);
 const [plansReady,setPlansReady]=useState(false);
 const [stopsReady,setStopsReady]=useState(false);
 const [profileReady,setProfileReady]=useState(false);

 const load=useCallback(async()=>{
  const version=++readVersion.current;
  const current=()=>version===readVersion.current;
  roadVersion.current++;setRoadPreviews({});setRoadErrors({});setStopsReady(false);
  const clear=()=>{
   activeOwner.current='';setUid('');setTrade('');setRegisteredTrades([]);setAppointments([]);setJourneys([]);setStops([]);
   setDiaryReady(false);setPlansReady(false);setStopsReady(false);setProfileReady(false);
   setCreating(false);setAnchorId('');setStartPostcode('');setEndPostcode('');
   setAddressDrafts({});setEditingStop(null);setEtaPickerJobId(null);setVehicleMpg('');setFuelPerLitre('');setDrivingHourlyValue('');setWearPerMile('');setFixedCharges({});setRoadBuffer(15);setRoadSlowdown(20);
  };
  const failures:string[]=[];
  try{
   let auth;
   try{auth=await supabase.auth.getUser();}catch{
    if(current())clear();
    throw Error('Reconnect and try refreshing the diary and journeys.');
   }
   if(!current())return;
   if(auth.error||!auth.data.user){clear();throw Error('Sign in to load your diary and journeys.');}
   const user=auth.data.user;
   if(activeOwner.current!==user.id){
    if(activeOwner.current)clear();
    activeOwner.current=user.id;
   }
   setUid(user.id);
   const [prof,diary,plans,offers]=await Promise.allSettled([
    supabase.from('tradesperson_profiles').select('primary_trade,secondary_trades').eq('user_id',user.id).maybeSingle(),
    supabase.from('trade_appointments').select('id,title,starts_at,ends_at,address')
     .eq('tradesperson_id',user.id).eq('status','scheduled')
     .gte('starts_at',new Date().toISOString()).order('starts_at').limit(100),
    supabase.from('trade_route_plans').select(journeyFields).eq('tradesperson_id',user.id).order('created_at',{ascending:false}).limit(80),
    supabase.from('job_offers').select('route_plan_id,job_id,status')
     .eq('tradesperson_id',user.id).eq('status','accepted').not('route_plan_id','is',null).limit(200),
   ]);
   if(!current())return;
   const profOK=prof.status==='fulfilled'&&!prof.value.error;
   const diaryOK=diary.status==='fulfilled'&&!diary.value.error;
   const plansOK=plans.status==='fulfilled'&&!plans.value.error;
   const offersOK=offers.status==='fulfilled'&&!offers.value.error;
   const diaryRows=diaryOK?diary.value.data||[]:[];
   setProfileReady(profOK);setDiaryReady(diaryOK);setPlansReady(plansOK);
   if(profOK){const p=prof.value.data;const choices=[...new Set<string>([p?.primary_trade,...(p?.secondary_trades||[])].filter(Boolean))];setRegisteredTrades(choices);setTrade(previous=>choices.includes(previous)?previous:choices.find(x=>x!=='Multi-trade')||choices[0]||'');}else failures.push('trade profile');
   if(diaryOK)setAppointments(diaryRows as Appointment[]);else failures.push('upcoming diary appointments');
   if(plansOK)setJourneys((plans.value.data||[]) as Journey[]);else failures.push('published journeys');
   if(!offersOK){setStopsReady(false);failures.push('accepted stops');return;}
   const accepted=(offers.value.data||[]).filter(x=>x.route_plan_id&&x.job_id);
   if(!accepted.length){setStops([]);setStopsReady(true);return;}
   // Do not treat partially refreshed or stale visits as an exact itinerary.
   setStopsReady(false);
   try{
    const ids=[...new Set(accepted.map(x=>x.job_id))];
    const [booked,where]=await Promise.all([
     supabase.from('jobs').select('id,issue,status,requested_start,requested_end,appointment_id,estimated_arrival_minutes,eta_updated_at')
      .in('id',ids).eq('accepted_tradesperson_id',user.id),
     supabase.from('job_locations').select('job_id,latitude,longitude').in('job_id',ids),
    ]);
    if(!current())return;
    if(booked.error||where.error)throw Error('accepted visits');
    // Also read linked appointments whose scheduled start is already past.
    const linkedIds=[...new Set((booked.data||[]).map(x=>x.appointment_id).filter((id):id is string=>Boolean(id)))];
    const linked=linkedIds.length?await supabase.from('trade_appointments')
     .select('id,address').eq('tradesperson_id',user.id).in('id',linkedIds):{data:[],error:null};
    if(!current())return;
    if(linked.error)throw Error('confirmed addresses');
    const byId=new Map((booked.data||[]).map(x=>[x.id,x]));
    const position=new Map((where.data||[]).map(x=>[x.job_id,x]));
    const confirmedAddresses=new Map<string,string|null>();
    for(const appointment of [...diaryRows,...(linked.data||[])])confirmedAddresses.set(appointment.id,appointment.address||null);
    const next:Stop[]=accepted.flatMap(a=>{
     const job=byId.get(a.job_id);
     if(!job||['cancelled','completed'].includes(job.status))return [];
     const location=position.get(a.job_id);
     return [{jobId:a.job_id,routePlanId:a.route_plan_id as string,issue:job.issue,status:job.status,
      requestedStart:job.requested_start,requestedEnd:job.requested_end,appointmentId:job.appointment_id,
      address:job.appointment_id?confirmedAddresses.get(job.appointment_id)||null:null,estimatedArrivalMinutes:job.estimated_arrival_minutes,
      etaUpdatedAt:job.eta_updated_at,latitude:location?.latitude==null?null:Number(location.latitude),longitude:location?.longitude==null?null:Number(location.longitude)}];
    });
    setStops(next);setStopsReady(true);
   }catch{if(current())failures.push('accepted visits or their confirmed addresses');}
  }catch(e:any){if(current())failures.push(e?.message||'Journey data could not be loaded.');}
  finally{if(current()){setReadErrors(failures);setLoading(false);}}
 },[]);
 useEffect(()=>{void load();return()=>{readVersion.current++;roadVersion.current++;};},[load]);
 useEffect(()=>{
  if(!uid)return;
  let active=true;
  const channel=supabase.channel('tradarr-route-work-'+uid+'-'+Date.now())
   .on('postgres_changes',{schema:'public',table:'jobs',event:'UPDATE',
     filter:'accepted_tradesperson_id=eq.'+uid},()=>{if(active)void load()})
   .on('postgres_changes',{schema:'public',table:'trade_route_plans',event:'*',
     filter:'tradesperson_id=eq.'+uid},()=>{if(active)void load()})
   .on('postgres_changes',{schema:'public',table:'trade_appointments',event:'*',filter:'tradesperson_id=eq.'+uid},()=>{if(active)void load()})
   .on('postgres_changes',{schema:'public',table:'job_offers',event:'*',filter:'tradesperson_id=eq.'+uid},()=>{if(active)void load()})
   .subscribe();
  const foreground=AppState.addEventListener('change',state=>{
   if(state==='active'&&active)void load();
  });
  return()=>{active=false;foreground.remove();void supabase.removeChannel(channel)};
 },[uid,load]);

 const reload=async()=>{
  if(refreshing)return;
  setRefreshing(true);try{await load()}finally{setRefreshing(false)}
 };
 const shareEta=async(stop:Stop,minutes:number)=>{
  if(!stopsReady||etaBusyJobId||!uid||!stop.appointmentId){
   if(!stop.appointmentId)Alert.alert('Booking not confirmed',
    'Agree the visit time in Messages before starting an On My Way or Street Run journey.');
   return;
  }
  setEtaBusyJobId(stop.jobId);
  try{
   await shareJobArrivalEstimate({jobId:stop.jobId,tradespersonId:uid,
    status:stop.status,minutes});
   setEtaPickerJobId(null);
   await load();
  }catch(e:any){Alert.alert('Arrival estimate not saved',e?.message||'Refresh and try again.');}
  finally{setEtaBusyJobId(null);}
 };
 const saveStopAddress=(stop:Stop)=>{
  if(!stopsReady||addressBusy||!uid||!stop.appointmentId)return;
  const address=(addressDrafts[stop.jobId]??stop.address??'').trim();
  if(!hasFullVisitAddress(address)){
   Alert.alert('Full property address needed',
    'Enter the building or house, street and full UK postcode. A postcode area alone is not a destination.');
   return;
  }
  Alert.alert('Confirm with the customer',
   'Only save this location after the customer has confirmed the exact property address. Your customer can see it on their booking.',[
    {text:'Keep editing',style:'cancel'},
    {text:'Save visit address',onPress:()=>{
     const persist=async()=>{
      setAddressBusy(stop.jobId);
      try{
       const {data,error}=await supabase.from('trade_appointments')
        .update({address,updated_at:new Date().toISOString()})
        .eq('id',stop.appointmentId).eq('job_id',stop.jobId)
        .eq('tradesperson_id',uid).eq('status','scheduled')
        .select('id').maybeSingle();
       if(error||!data)throw new Error(error?.message||
        'The appointment changed. Refresh and try again.');
       setAddressDrafts(previous=>({...previous,[stop.jobId]:address}));
       await load();
      }catch(e:any){Alert.alert('Address not saved',e?.message||'Try again.');}
      finally{setAddressBusy(null);}
     };
     void persist();
    }}
   ]);
 };
 const openStopDirections=(stop:Stop)=>{
  if(!stop.appointmentId){
   Alert.alert('Time not confirmed','Both parties must agree the visit time before directions can open.');return;
  }
  const url=visitAddressDirectionsUrl(stop.address);
  if(!url){
   Alert.alert('Full address needed',
    'The current job location is only an approximate postcode area. Confirm the full property address with the customer and save it below before navigating.');
   return;
  }
  void Linking.openURL(url).catch(()=>Alert.alert('Could not open maps',
   'Please check that a map app is available.'));
 };

 const calculateRoadRoute=async(plan:Journey)=>{
  if(!stopsReady||roadBusy)return;
  setRoadBusy(plan.id);
  const version=roadVersion.current;
  setRoadErrors(prev=>({...prev,[plan.id]:''}));setRoadPreviews(prev=>{const next={...prev};delete next[plan.id];return next;});
  try{
   const auth=await supabase.auth.getUser();if(auth.error||auth.data.user?.id!==uid||version!==roadVersion.current)throw Error('Verify your current account before calculating the journey.');
   let origin:{latitude:number;longitude:number}|undefined;
   // Only use device GPS for this one explicit request. Never store it in a
   // journey or send it to other traders / customers.
   const permission=await Location.getForegroundPermissionsAsync();
   if(permission.granted){
    const fix=await Promise.race([
     Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced}).catch(()=>null),
     new Promise<null>(resolve=>setTimeout(()=>resolve(null),6500))
    ]);
    if(fix)origin={latitude:fix.coords.latitude,longitude:fix.coords.longitude};
   }
   const {data,error}=await supabase.functions.invoke('tradarr-road-route',{
    body:{planId:plan.id,...(origin?{origin}:{})}
   });
   if(error||!data||data.error||data.trafficAware!==true||
     !Number.isFinite(data.roadDistanceMiles)||data.roadDistanceMiles<0||
     !Number.isFinite(data.drivingMinutes)||data.drivingMinutes<0)
    throw new Error(data?.error||'Live road routing is not available. Check the Google Routes service setup.');
   const after=await supabase.auth.getUser();if(after.error||after.data.user?.id!==uid)throw Error('Account changed while calculating the route.');
   if(version===roadVersion.current)
    setRoadPreviews(prev=>({...prev,[plan.id]:data as RoadPreview}));
  }catch(e:any){
   if(version===roadVersion.current)setRoadErrors(prev=>({...prev,[plan.id]:
    e?.message||'Could not check road travel. Google Maps directions are still available.'}));
  }finally{setRoadBusy(null);}
 };
 const openJourneyDirections=(plan:Journey)=>{
  if(!stopsReady)return;
  const assigned=stops.filter(x=>x.routePlanId===plan.id);
  const scheduled=assigned.filter(x=>x.appointmentId&&x.requestedStart&&
   hasFullVisitAddress(x.address))
   .sort((a,b)=>Date.parse(a.requestedStart!)-Date.parse(b.requestedStart!));
  if(!scheduled.length||scheduled.length!==assigned.length){
   Alert.alert('All visits need confirmed destinations',
    'Agree each visit time and save the full customer-confirmed address for every accepted stop. Approximate postcode points are not safe for navigation.');
   return;
  }
  // Keep confirmed visit order. Road previews never change the diary.
  const selected=scheduled.slice(0,plan.mode==='on_my_way'?1:4);
  const points=selected.map(x=>x.address!.trim());
  const anchor=appointments.find(x=>x.id===plan.anchor_appointment_id);
  const originalDestination=anchor?.address?.trim()||'';
  if(plan.mode==='on_my_way'&&!hasFullVisitAddress(originalDestination)){
   Alert.alert('Original appointment address needed',
    'Add the confirmed full destination to the original diary appointment before navigating via the extra stop.',[
     {text:'Cancel',style:'cancel'},
     {text:'Open extra stop only',onPress:()=>openStopDirections(selected[0])}
    ]);
   return;
  }
  const destination=encodeURIComponent(plan.mode==='on_my_way'
    ? originalDestination : points[points.length-1]);
  const routeWaypoints=plan.mode==='on_my_way'?points:points.slice(0,-1);
  const waypoints=routeWaypoints.length?
    '&waypoints='+encodeURIComponent(routeWaypoints.join('|')):'';
  const url='https://www.google.com/maps/dir/?api=1&travelmode=driving&destination='+
    destination+waypoints+'&dir_action=navigate';
  if(scheduled.length>4){
   Alert.alert('Directions shown in sections',
    'This link opens the first four confirmed visits in chronological order. Use individual Directions buttons for remaining booked stops.',[
     {text:'Cancel',style:'cancel'},
     {text:'Open first stops',onPress:()=>{
      void Linking.openURL(url).catch(()=>Alert.alert('Maps unavailable','Try again from a single stop.'));
     }}
    ]);
  }else{
   void Linking.openURL(url).catch(()=>Alert.alert('Maps unavailable','Try again from a single stop.'));
  }
 };

 const readPublication=(id:string)=>supabase.from('trade_route_plans').select(publicationFields)
  .eq('id',id).eq('tradesperson_id',uid).maybeSingle();
 const rememberJourney=(row:Journey)=>{
  // Reject older in-flight refresh snapshots after a receipt, then ask the
  // authoritative queries for the current diary and accepted stops.
  readVersion.current++;roadVersion.current++;setRoadPreviews({});
  setJourneys(old=>[row,...old.filter(j=>j.id!==row.id)]);
 };
 const create=async()=>{
  if(writing.busy()||!uid)return;
  const key=JSON.stringify([uid,anchorId,mode,startPostcode.trim().toUpperCase().replace(/\s+/g,''),endPostcode.trim().toUpperCase().replace(/\s+/g,''),distance,capacity]);
  let prepared=publications.get(key);
  if(!prepared&&(!diaryReady||!profileReady||!plansReady)){
   Alert.alert('Refresh before publishing','The diary, profile or journeys could not be verified.');return;
  }
  const anchor=appointments.find(x=>x.id===anchorId);
  const finish=writing.start();if(!finish)return;
  setSaving(true);
  const confirmed=(row:Published)=>{
   if(activeOwner.current!==uid)return;
   rememberJourney(row);publications.delete(key);
   setCreating(false);setAnchorId('');setStartPostcode('');setEndPostcode('');
   Alert.alert(row.status==='open'?'Journey published':'Journey already saved',
    row.status==='open'?'Matching flexible enquiries can be offered to you. No extra booking, price or detour is guaranteed until you review and accept a job.':
    'This earlier journey is now '+row.status+'. It was not published again.');
   void load();
  };
  try{
   if(prepared){
    // Resolve an ambiguous acknowledgement before checking the now-current
    // diary; a later anchor cancellation must not cause duplicate publication.
    const earlier=await readPublication(prepared.id);
    if(earlier.error)throw earlier.error;
    if(earlier.data){
     if(!matchesPublication(earlier.data as Published,prepared))throw Error('The saved journey does not match this draft. Refresh before publishing.');
     confirmed(earlier.data as Published);return;
    }
   }
   if(!diaryReady||!profileReady||!plansReady)throw Error('Refresh the diary and journeys before trying again.');
   if(!anchor)throw Error('Select a confirmed diary booking to anchor your journey.');
   if(mode==='on_my_way'&&!hasFullVisitAddress(anchor.address)){
    Alert.alert('Original destination needed',
     'Add the full customer-confirmed destination to the diary appointment before publishing an On My Way journey. This prevents navigation to an approximate postcode.');return;
   }
   if(!trade)throw Error('Complete your tradesperson profile first.');
   const begins=new Date(mode==='on_my_way'?Date.parse(anchor.starts_at)-75*60000:Date.parse(anchor.ends_at));
   const finishes=new Date(mode==='on_my_way'?Date.parse(anchor.starts_at):Date.parse(anchor.ends_at)+180*60000);
   if(!Number.isFinite(begins.getTime())||!Number.isFinite(finishes.getTime())||begins.getTime()<=Date.now()+60000||
    begins.getTime()>=Date.now()+30*24*60*60*1000)
    throw Error('Choose a future diary appointment with a journey window starting within the next 30 days.');
   if(mode==='on_my_way'&&capacity!==1)throw Error('On My Way supports one extra visit. Choose Street Run for multiple stops.');
   if(prepared&&(!sameInstant(prepared.starts_at,begins.toISOString())||!sameInstant(prepared.ends_at,finishes.toISOString())||prepared.trade!==trade))
    throw Error('The diary time or trade changed since your last attempt. Check your journeys, then change the draft before publishing.');
   if(!prepared){
    const [start,end]=await Promise.all([postcodeArea(startPostcode),postcodeArea(endPostcode)]);
    prepared={
     id:makeClientWriteId(),tradesperson_id:uid,anchor_appointment_id:anchor.id,mode,trade,
     start_area:start.area,end_area:end.area,start_latitude:start.latitude,start_longitude:start.longitude,
     end_latitude:end.latitude,end_longitude:end.longitude,starts_at:begins.toISOString(),ends_at:finishes.toISOString(),
     max_deviation_miles:distance,max_extra_visits:capacity,status:'open',
    };
    publications.set(key,prepared);
   }
   if(activeOwner.current!==uid)return;
   const attempt=prepared;
   const row=await confirmedWrite<Published>({
    write:()=>supabase.from('trade_route_plans').insert(attempt).select(publicationFields).single(),
    verify:()=>readPublication(attempt.id),
    matches:row=>matchesPublication(row,attempt),
   });
   confirmed(row);
  }catch(error:any){
   if(activeOwner.current===uid){
    const reason=error?.message||'No publication was confirmed.';
    Alert.alert('Could not confirm publication',prepared&&!error?.code
     ?reason+' Refresh or retry this draft unchanged to check the same journey.':reason);
   }
  }finally{finish();setSaving(false);}
 };

 const changeStatus=async(j:Journey,status:'open'|'paused'|'closed')=>{
  if(!uid||!plansReady||j.status==='closed')return;
  const finish=writing.start();if(!finish)return;
  setSaving(true);
  try{
   const row=await confirmedWrite<Journey&{tradesperson_id:string}>({
    write:()=>supabase.from('trade_route_plans').update({status}).eq('id',j.id).eq('tradesperson_id',uid)
     .eq('status',j.status).eq('updated_at',j.updated_at).select(journeyFields).maybeSingle(),
    verify:()=>supabase.from('trade_route_plans').select(journeyFields).eq('id',j.id).eq('tradesperson_id',uid).maybeSingle(),
    matches:row=>!!row&&row.id===j.id&&row.tradesperson_id===uid&&row.status===status,
   });
   if(activeOwner.current!==uid)return;
   rememberJourney(row);void load();
  }catch(e:any){
   if(activeOwner.current===uid){
    Alert.alert('Could not confirm journey change',e?.message||'Refresh to check the current status.');
    void load();
   }
  }finally{finish();setSaving(false);}
 };
 const anchor=appointments.find(x=>x.id===anchorId)||null;
 const previewStart=anchor
  ? new Date(mode==='on_my_way'?Date.parse(anchor.starts_at)-75*60000:Date.parse(anchor.ends_at))
  : null;
 const previewEnd=anchor
  ? new Date(mode==='on_my_way'?Date.parse(anchor.starts_at):Date.parse(anchor.ends_at)+180*60000)
  : null;

 return <View style={s.root}>
  <View style={s.header}>
   <MotionPressable onPress={()=>{if(!writing.busy())goBack();}} disabled={saving} style={s.back}><ArrowLeft color={C.ink} size={23}/></MotionPressable>
   <View style={{flex:1}}><Text style={s.eyebrow}>ROUTE MATCHING</Text>
    <Text style={s.title}>My journeys</Text></View>
   <MotionPressable style={s.secondary} onPress={()=>{void reload()}} disabled={refreshing||saving}
     accessibilityRole="button" accessibilityLabel="Refresh journeys and visits">
      {refreshing?<ActivityIndicator size="small" color={C.teal}/>:<RefreshCw color={C.teal} size={19}/>}
   </MotionPressable>
   <MotionPressable style={s.primarySmall} disabled={loading||saving||!uid} onPress={()=>{if(!writing.busy())setCreating(x=>!x);}}>
    <Plus size={17} color="#FFFFFF"/><Text style={s.primaryText}>{creating?'Close':'Publish'}</Text>
   </MotionPressable>
  </View>
  {loading?<ActivityIndicator style={{marginTop:40}} color={C.teal}/>:
  <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
   <View style={s.intro}>
    <Route color={C.teal} size={24}/>
    <View style={{flex:1}}>
     <Text style={s.cardTitle}>Real journeys, relevant jobs</Text>
     <Text style={s.note}>A journey must be linked to an upcoming confirmed appointment in your diary. Matching uses approximate geography and your chosen time window, not a verified driving route.</Text>
    </View>
   </View>
   {readErrors.length>0?<View style={s.hint}><Text accessibilityRole="alert" style={s.cardTitle}>Could not refresh journey data</Text>
    <Text style={s.note}>{readErrors.join(' · ')}. Any saved details shown may be out of date.</Text>
    <MotionPressable style={s.secondary} disabled={saving||refreshing} onPress={()=>void reload()}><Text style={s.secondaryText}>Try again</Text></MotionPressable>
   </View>:null}
   {creating?<View style={s.card}>
    {registeredTrades.length>1&&<><Text style={s.section}>Trade for this journey</Text><View style={s.row}>{registeredTrades.map(item=><MotionPressable key={item} accessibilityRole="radio" accessibilityState={{checked:trade===item}} onPress={()=>setTrade(item)} style={[s.chip,trade===item&&s.chipActive]}><Text style={[s.chipText,trade===item&&s.chipTextActive]}>{item}</Text></MotionPressable>)}</View></>}
    <Text style={s.section}>Choose the type of work</Text>
    <View style={s.row}>
     {([['on_my_way','On My Way'],['street_run','Street Run']] as const).map(([value,label])=>
      <MotionPressable key={value} onPress={()=>{setMode(value);setCapacity(value==='street_run'?3:1)}}
       style={[s.chip,mode===value&&s.chipActive]}>
       <Text style={[s.chipText,mode===value&&s.chipTextActive]}>{label}</Text>
      </MotionPressable>)}
    </View>
    <Text style={s.note}>{mode==='on_my_way'
     ? 'Offer one extra job that could fit the journey to an existing appointment.'
     : 'Plan up to four additional local visits near an appointment you already have.'}</Text>
    <Text style={s.section}>Anchor this to a confirmed diary appointment</Text>
    {diaryReady&&appointments.length?appointments.map(a=><MotionPressable key={a.id}
      onPress={()=>setAnchorId(a.id)} style={[s.appt,anchorId===a.id&&s.apptActive]}>
      <CalendarDays color={C.teal} size={19}/>
      <View style={{flex:1}}>
       <Text style={s.cardTitle}>{a.title}</Text>
       <Text style={s.note}>{formatUKDateTime(a.starts_at)}</Text>
      </View>
      {anchorId===a.id?<Check color={C.teal} size={19}/>:<ChevronRight color={C.muted} size={18}/>}
     </MotionPressable>):<View style={s.hint}>
      <Text style={s.note}>{diaryReady?'You need a genuine upcoming diary appointment first.':'Could not check upcoming diary appointments. Refresh before publishing.'}</Text>
      <MotionPressable onPress={openDiary} style={s.secondary}>
       <CalendarDays size={17} color={C.teal}/><Text style={s.secondaryText}>Go to diary</Text>
      </MotionPressable>
     </View>}
    {previewStart&&previewEnd?<View style={s.hint}>
     <Text style={s.cardTitle}>Proposed work window · UK time</Text>
     <Text style={s.note}>{formatUKDateTime(previewStart.toISOString())} to {new Date(previewEnd).toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'})}</Text>
    </View>:null}
    <Text style={s.section}>Route start postcode / area</Text>
    <TextInput value={startPostcode} onChangeText={setStartPostcode}
     style={s.input} placeholder="Example: LE1" autoCapitalize="characters"
     placeholderTextColor="#98A2A0" autoCorrect={false}/>
    <Text style={s.section}>{mode==='street_run'?'Area to group visits around':'Route destination postcode / area'}</Text>
    <TextInput value={endPostcode} onChangeText={setEndPostcode}
     style={s.input} placeholder="Example: LE4" autoCapitalize="characters"
     placeholderTextColor="#98A2A0" autoCorrect={false}/>
    <Text style={s.note}>Only a broad postcode district and rounded map coordinates are published, not the precise appointment address.</Text>
    <Text style={s.section}>{mode==='street_run'?'Maximum distance from group area':'Maximum approximate deviation from route'}</Text>
    <View style={s.row}>
     {[1,2,3,5,10].map(m=><MotionPressable key={m} onPress={()=>setDistance(m)}
      style={[s.chip,distance===m&&s.chipActive]}>
      <Text style={[s.chipText,distance===m&&s.chipTextActive]}>{m} mi</Text>
     </MotionPressable>)}
    </View>
    <Text style={s.section}>Maximum extra jobs</Text>
    <View style={s.row}>
     {(mode==='on_my_way'?[1]:[1,2,3,4]).map(n=><MotionPressable key={n} onPress={()=>setCapacity(n)}
      style={[s.chip,capacity===n&&s.chipActive]}>
      <Text style={[s.chipText,capacity===n&&s.chipTextActive]}>{n}</Text>
     </MotionPressable>)}
    </View>
    <Text style={s.note}>Only matched enquiries are offered, not bookings. A visit time must fit the published window, include travel buffer and be agreed by both sides. Pricing and any savings remain unconfirmed.</Text>
    <MotionPressable disabled={saving||!anchorId||!startPostcode.trim()||!endPostcode.trim()}
      onPress={()=>{void create()}} style={[s.primary,(!anchorId||saving)&&{opacity:.5}]}>
     {saving?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>Publish real journey</Text>}
    </MotionPressable>
   </View>:null}
   <Text style={s.section}>Published journeys</Text>
   {journeys.length?journeys.map(j=><View key={j.id} style={s.card}>
     <View style={s.row}>
      <View style={{flex:1}}>
       <Text style={s.cardTitle}>{j.mode==='street_run'?'Street Run':'On My Way'}</Text>
       <Text style={s.note}>{j.start_area} → {j.end_area} · {j.trade}</Text>
      </View>
      <View style={s.pill}><Text style={s.pillText}>{j.status}</Text></View>
     </View>
     <View style={s.detailRow}><CalendarDays size={15} color={C.muted}/>
       <Text style={s.note}>{formatUKDateTime(j.starts_at)} – {new Date(j.ends_at).toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'})}</Text></View>
     <View style={s.detailRow}><MapPin size={15} color={C.muted}/>
       <Text style={s.note}>{j.max_deviation_miles} mi corridor · up to {j.max_extra_visits} extra visits</Text></View>
     {(()=>{
       const assigned=stops.filter(v=>v.routePlanId===j.id)
         .sort((a,b)=>(a.requestedStart?Date.parse(a.requestedStart):Infinity)-
          (b.requestedStart?Date.parse(b.requestedStart):Infinity));
       if(!stopsReady)return <Text style={s.note}>Accepted stops unavailable. Refresh before using addresses, ETAs or routing.</Text>;
       return <View style={{marginTop:6,gap:9}}>
        <Text style={s.cardTitle}>{assigned.length}/{j.max_extra_visits} accepted extra visits</Text>
        {assigned.map((stop,index)=><View key={stop.jobId}
          style={{borderRadius:13,backgroundColor:'#F5F8F6',padding:12,gap:6}}>
          <Text style={{fontWeight:'600',color:C.ink,fontSize:12}}>
            {index+1}. {stop.issue}</Text>
          <Text style={s.note}>{stop.appointmentId&&stop.requestedStart
            ? 'Confirmed · '+formatUKDateTime(stop.requestedStart)
            : 'Time not yet confirmed — propose and approve a visit below'}</Text>
          <Text style={s.note}>{hasFullVisitAddress(stop.address)
            ? 'Visit destination saved. Always reconfirm access details with the customer.'
            : 'Job matching used an approximate postcode area — NOT the exact property address.'}</Text>
          <View style={s.row}>
            <MotionPressable style={s.secondary} onPress={openMessages}>
              <Text style={s.secondaryText}>Messages</Text>
            </MotionPressable>
            {stop.appointmentId&&stop.requestedStart&&hasFullVisitAddress(stop.address)?
              <MotionPressable style={s.secondary} onPress={()=>openStopDirections(stop)}>
                <Navigation size={15} color={C.teal}/>
                <Text style={s.secondaryText}>Exact-address directions</Text>
              </MotionPressable>:null}
          </View>
          {stop.appointmentId?<View style={{gap:7,marginTop:3}}>
            <Text style={s.note}>Private job address · confirm the full building, street and postcode with the customer</Text>
            <TextInput
              value={addressDrafts[stop.jobId]??stop.address??''}
              onChangeText={value=>setAddressDrafts(previous=>({...previous,[stop.jobId]:value}))}
              style={[s.input,{fontSize:13,minHeight:48}]}
              placeholder="10 Example Road, Leicester LE1 5AA"
              placeholderTextColor="#98A2A0"
              autoCapitalize="words"
              accessibilityLabel="Customer-confirmed property address"
              maxLength={300}/>
            <MotionPressable style={s.secondary} disabled={addressBusy!==null}
              accessibilityRole="button" onPress={()=>saveStopAddress(stop)}>
              {addressBusy===stop.jobId?<ActivityIndicator color={C.teal} size="small"/>:
                <Check size={15} color={C.teal}/>}
              <Text style={s.secondaryText}>Save customer-confirmed address</Text>
            </MotionPressable>
          </View>:null}
          {['accepted','en_route'].includes(stop.status)&&<>
           <MotionPressable style={s.secondary} accessibilityRole="button"
            onPress={()=>setEditingStop(current=>current===stop.jobId?null:stop.jobId)}>
             <CalendarDays size={15} color={C.teal}/>
             <Text style={s.secondaryText}>{editingStop===stop.jobId?'Close time options':
              stop.appointmentId?'Request another visit time':'Agree the visit time'}</Text>
           </MotionPressable>
           {editingStop===stop.jobId?<BookingReschedulePanel
            viewerId={uid} jobId={stop.jobId}
            currentStart={stop.appointmentId?stop.requestedStart:null}
            currentEnd={stop.appointmentId?stop.requestedEnd:null}
            onUpdated={()=>{void load()}}/>:null}
          </>}
          {stop.status==='en_route'&&stop.estimatedArrivalMinutes?
           <Text style={s.note}>Shared ETA: approximately {stop.estimatedArrivalMinutes} minutes · {etaAgeLabel(stop.etaUpdatedAt)}</Text>:null}
          {stop.appointmentId&&['accepted','en_route'].includes(stop.status)?<>
           <MotionPressable style={s.secondary} disabled={etaBusyJobId===stop.jobId}
            accessibilityRole="button"
            onPress={()=>setEtaPickerJobId(x=>x===stop.jobId?null:stop.jobId)}>
            <Navigation size={15} color={C.teal}/>
            <Text style={s.secondaryText}>
             {stop.status==='accepted'?'Start journey · choose ETA':'Update customer ETA'}
            </Text>
           </MotionPressable>
           {etaPickerJobId===stop.jobId?<View style={{gap:6}}>
            <Text style={s.note}>Choose an approximate arrival time. The customer sees your estimate, not your GPS location.</Text>
            <View style={s.row}>
             {ARRIVAL_ETA_PRESETS.map(minutes=><MotionPressable key={minutes}
              style={s.chip} disabled={etaBusyJobId===stop.jobId}
              onPress={()=>{void shareEta(stop,minutes)}} accessibilityRole="button">
              <Text style={s.chipText}>{minutes} min</Text>
             </MotionPressable>)}
            </View>
           </View>:null}
          </>:null}
        </View>)}
        {assigned.length>0&&assigned.every(v=>v.appointmentId&&v.requestedStart&&
          hasFullVisitAddress(v.address))?<>
         <MotionPressable style={s.secondary}
          disabled={roadBusy!==null}
          accessibilityRole="button"
          accessibilityLabel="Calculate road travel between confirmed visit addresses"
          onPress={()=>{void calculateRoadRoute(j)}}>
          {roadBusy===j.id?<ActivityIndicator size="small" color={C.teal}/>:<Route size={16} color={C.teal}/>}
          <Text style={s.secondaryText}>Calculate road journey</Text>
         </MotionPressable>
         {roadPreviews[j.id]?<View style={s.hint}>
          <Text style={s.cardTitle}>Traffic-aware road estimate</Text>
          <Text style={s.note}>{roadPreviews[j.id].roadDistanceMiles.toFixed(1)} road miles · approximately {roadPreviews[j.id].drivingMinutes} minutes driving</Text>
          {roadPreviews[j.id].extraDrivingMinutes!=null?
            <Text style={s.note}>Driving change versus direct journey: {roadPreviews[j.id].extraDrivingMinutes} min{roadPreviews[j.id].extraRoadMiles!=null?' · '+roadPreviews[j.id].extraRoadMiles+' miles':''}</Text>:null}
          {roadPreviews[j.id].scheduleFeasible===false?<Text style={[s.note,{color:'#AD4A31'}]}>Estimated travel does not fit the confirmed diary times. Do not rely on this route without agreeing a new time.</Text>:null}
          {roadPreviews[j.id].savedDrivingMinutes!=null&&roadPreviews[j.id].comparisonType==='return_to_start_between_visits'?<>
           <Text style={s.note}>Compared with returning to the starting point between visits: {roadPreviews[j.id].savedDrivingMinutes} min{roadPreviews[j.id].savedRoadMiles!=null?' and '+roadPreviews[j.id].savedRoadMiles+' miles':''} saved (negative means more driving).</Text>
           {roadPreviews[j.id].baselineScheduleFeasible===false?<Text style={s.note}>The return-to-start comparison would not fit the same diary times.</Text>:null}

          </>:null}
          {(()=>{const preview=roadPreviews[j.id],review=roadScheduleReview(preview.legs,preview.calculatedAt,roadBuffer,Math.max(roadClock,Date.now())),scenario=roadCostBreakdown({miles:preview.roadDistanceMiles,minutes:preview.drivingMinutes,mpg:vehicleMpg,fuelPrice:fuelPerLitre,hourlyValue:drivingHourlyValue,wearPerMile,fixedCharges:fixedCharges[j.id]??''}),delay=roadDelayScenario(preview.legs,preview.calculatedAt,roadSlowdown,roadBuffer,Math.max(roadClock,Date.now()));const changeMiles=preview.comparisonType==='return_to_start_between_visits'&&preview.savedRoadMiles!=null?-preview.savedRoadMiles:preview.extraRoadMiles,changeMinutes=preview.comparisonType==='return_to_start_between_visits'&&preview.savedDrivingMinutes!=null?-preview.savedDrivingMinutes:preview.extraDrivingMinutes;const difference=changeMiles!=null&&changeMinutes!=null?roadCostBreakdown({miles:changeMiles,minutes:changeMinutes,mpg:vehicleMpg,fuelPrice:fuelPerLitre,hourlyValue:drivingHourlyValue,wearPerMile}):null;
           return <View style={{gap:7}}>{review.stale?<Text style={[s.note,{color:'#AD4A31'}]}>This estimate is more than 10 minutes old or its timestamp is unavailable. Recalculate before relying on it.</Text>:null}
            <Text style={s.note}>Minimum spare time you want before a visit</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{[0,15,30].map(n=><MotionPressable key={n} accessibilityRole="button" accessibilityLabel={'Journey spare time '+n+' minutes'} onPress={()=>setRoadBuffer(n)} style={[s.secondary,roadBuffer===n&&{backgroundColor:C.tealTint}]}><Text style={s.secondaryText}>{n} min</Text></MotionPressable>)}</View>
            {review.stale?<Text style={s.note}>Refresh the journey before assessing timing.</Text>:review.missing?<Text style={s.note}>Not enough individual leg information to assess every arrival.</Text>:review.late||review.tight?<Text style={[s.note,{color:'#AD4A31'}]}>{review.late} estimated late · {review.tight} with less than your chosen spare time. Agree a different time if needed; never rush.</Text>:preview.scheduleFeasible===false?<Text style={s.note}>The itinerary still does not fit the confirmed time window.</Text>:<Text style={s.note}>All estimated arrivals meet your spare-time target.</Text>}
            <Text style={s.cardTitle}>What if traffic takes longer?</Text><Text style={s.note}>Planning-only sensitivity using the same estimated driving legs and booked times. Waiting time can absorb delay; this is not a new traffic prediction or final arrival guarantee.</Text>
            <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{[0,10,20,30].map(n=><MotionPressable key={n} accessibilityRole="button" accessibilityLabel={'Journey slowdown '+n+' percent'} onPress={()=>setRoadSlowdown(n)} style={[s.secondary,roadSlowdown===n&&{backgroundColor:C.tealTint}]}><Text style={s.secondaryText}>{n}% longer</Text></MotionPressable>)}</View>
            {delay?<Text style={s.note}>About {delay.extraDrivingMinutes} extra driving minutes · {delay.late} arrivals late · {delay.tight} below your spare-time target. Check the confirmed schedule before leaving.</Text>:<Text style={s.note}>A fresh complete estimate is needed for this scenario.</Text>}{delay?.visits.map((leg,index)=>leg.slackMinutes<roadBuffer?<Text key={leg.id} style={s.note}>Scenario visit {index+1}: {leg.slackMinutes<0?Math.abs(leg.slackMinutes)+' min late':leg.slackMinutes+' min spare'}</Text>:null)}
            <Text style={s.cardTitle}>Estimate journey costs</Text><Text style={s.note}>Your own vehicle and fuel prices, not live price data.</Text>
            <TextInput style={{borderWidth:1,borderColor:C.muted,borderRadius:10,padding:10,color:C.ink}} value={vehicleMpg} onChangeText={setVehicleMpg} keyboardType="decimal-pad" placeholder="UK MPG, e.g. 35" accessibilityLabel="Vehicle miles per imperial gallon"/>
            <TextInput style={{borderWidth:1,borderColor:C.muted,borderRadius:10,padding:10,color:C.ink}} value={fuelPerLitre} onChangeText={setFuelPerLitre} keyboardType="decimal-pad" placeholder="Fuel price £ per litre (optional)" accessibilityLabel="Fuel price per litre"/>
            <TextInput style={{borderWidth:1,borderColor:C.muted,borderRadius:10,padding:10,color:C.ink}} value={drivingHourlyValue} onChangeText={setDrivingHourlyValue} keyboardType="decimal-pad" placeholder="Driving time value £ per hour (optional)" accessibilityLabel="Driving time value per hour"/>
            <TextInput style={{borderWidth:1,borderColor:C.muted,borderRadius:10,padding:10,color:C.ink}} value={wearPerMile} onChangeText={setWearPerMile} keyboardType="decimal-pad" placeholder="Non-fuel running cost £ per mile (optional)" accessibilityLabel="Non-fuel cost per mile"/>
            <TextInput style={{borderWidth:1,borderColor:C.muted,borderRadius:10,padding:10,color:C.ink}} value={fixedCharges[j.id]??''} onChangeText={value=>setFixedCharges(old=>({...old,[j.id]:value}))} keyboardType="decimal-pad" placeholder="Known tolls/parking £ (optional)" accessibilityLabel="Known road charges"/>
            {scenario?.litres!=null?<Text style={s.note}>Estimated fuel {scenario.litres.toFixed(2)} litres{scenario.fuel!=null?' · £'+scenario.fuel.toFixed(2):''}</Text>:null}
            {scenario?.time!=null?<Text style={s.note}>Driving-time value £{scenario.time.toFixed(2)} (not a cash expense)</Text>:null}
            {scenario?.wear!=null?<Text style={s.note}>Estimated non-fuel operating cost £{scenario.wear.toFixed(2)} (your rate).</Text>:null}
            {scenario?.fixed!=null?<Text style={s.note}>Entered road charges £{scenario.fixed.toFixed(2)}.</Text>:null}
            {scenario?.vehicleAndCharges!=null?<Text style={s.note}>Fuel, estimated non-fuel cost and entered road charges £{scenario.vehicleAndCharges.toFixed(2)} before time value.</Text>:null}
            {difference?.vehicleAndTime!=null?<Text style={s.note}>Fuel, non-fuel and time-value change £{Math.abs(difference.vehicleAndTime).toFixed(2)} {difference.vehicleAndTime<0?'less':'more'}; excludes any parking/toll difference. Not confirmed profit.</Text>:null}
            {difference?.fuel!=null?<Text style={s.note}>Estimated fuel cost change {difference.fuel<0?'£'+Math.abs(difference.fuel).toFixed(2)+' less':'£'+difference.fuel.toFixed(2)+' more'} against the displayed comparison.</Text>:null}
            {difference?.combined!=null?<Text style={s.note}>Combined fuel and time-value change {difference.combined<0?'£'+Math.abs(difference.combined).toFixed(2)+' less':'£'+difference.combined.toFixed(2)+' more'}. Not confirmed profit.</Text>:null}</View>;
          })()}
          {roadPreviews[j.id].legs?.map((leg,index)=><Text key={leg.id} style={s.note}>{leg.anchor?'Original appointment':'Visit '+(index+1)}: estimated arrival {formatUKDateTime(leg.arrivalAt)} · {leg.drivingMinutes} min driving · {leg.slackMinutes>=0?leg.slackMinutes+' min spare':Math.abs(leg.slackMinutes)+' min late'}</Text>)}
          <Text style={s.note}>Confirmed appointment order is unchanged. Starting from {roadPreviews[j.id].originType==='current_device'?'your current device position':roadPreviews[j.id].originType==='anchor_address'?'the original appointment':'the approximate published postcode area'}. {roadPreviews[j.id].addressBased?'Road calculations use the private confirmed visit addresses.':'Road calculation uses approximate locations.'} Traffic varies. No guaranteed arrival or discount. Road data: Google Maps.</Text>
          <Text style={s.note}>Calculated {formatUKDateTime(roadPreviews[j.id].calculatedAt)}. Recalculate before departure if conditions change.</Text>
         </View>:null}
         {roadErrors[j.id]?<Text style={[s.note,{color:'#AD4A31'}]}>{roadErrors[j.id]}</Text>:null}
        </>:null}
        {assigned.some(v=>v.appointmentId&&v.requestedStart)?<MotionPressable
          style={[s.primary,{minHeight:44,marginTop:4}]}
          onPress={()=>openJourneyDirections(j)} accessibilityRole="button">
          <Text style={s.primaryText}>Open scheduled stops in Maps</Text>
        </MotionPressable>:null}
        <Text style={s.note}>Google Maps directions use only full addresses saved after customer confirmation, not approximate postcode matching points. Stops follow agreed times. Traffic-aware estimates require the road-routing service and may still use the published postcode area as a starting point. No guaranteed arrival or discount is promised.</Text>
       </View>;
     })()}

     {plansReady&&j.status!=='closed'?<View style={s.buttons}>
      {Date.parse(j.starts_at)>Date.now()&&<MotionPressable style={s.secondary} onPress={()=>{void changeStatus(j,j.status==='open'?'paused':'open')}} disabled={saving}>
       {j.status==='open'?<Pause size={15} color={C.teal}/>:<Play size={15} color={C.teal}/>}
       <Text style={s.secondaryText}>{j.status==='open'?'Pause':'Resume'}</Text>
      </MotionPressable>}
      <MotionPressable style={s.secondary} onPress={()=>Alert.alert('Close this journey?','It will stop matching new visits. Agreed customer appointments are not cancelled.',[
       {text:'Keep journey',style:'cancel'},{text:'Close journey',style:'destructive',onPress:()=>void changeStatus(j,'closed')},
      ])} disabled={saving}>
       <Text style={s.secondaryText}>Close journey</Text>
      </MotionPressable>
     </View>:null}
    </View>):plansReady?<View style={s.hint}>
     <Users color={C.teal} size={28}/>
     <Text style={s.cardTitle}>No published journeys yet</Text>
     <Text style={s.note}>Anchor an upcoming journey to your diary to start receiving relevant flexible enquiries.</Text>
    </View>:null}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.proBackground},header:{flexDirection:'row',alignItems:'center',paddingVertical:16,...toolInterface.header},back:{
  alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},
 title:{color:C.ink,...toolInterface.title},
 page:{padding:18,paddingBottom:50,...toolInterface.content},intro:{backgroundColor:C.tealTint,borderRadius:20,padding:16,
  flexDirection:'row',gap:12,marginBottom:18},
 card:{padding:17,backgroundColor:'#FFFFFF',marginBottom:15,gap:12,...theme.shadow,...toolInterface.panel},
 cardTitle:{color:C.ink,...toolInterface.section},note:{color:C.muted,fontSize:12,lineHeight:19},
 section:{color:C.ink,marginTop:10,marginBottom:4,...toolInterface.section},
 row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
 chip:{paddingHorizontal:13,minHeight:39,backgroundColor:'#EDF3F0',borderRadius:12,alignItems:'center',justifyContent:'center'},
 chipActive:{backgroundColor:C.darkTeal},chipText:{fontSize:12,fontWeight:'500',color:C.ink},
 chipTextActive:{color:'#FFFFFF'},
 appt:{borderRadius:14,minHeight:65,backgroundColor:'#F4F8F6',padding:12,flexDirection:'row',alignItems:'center',gap:9},
 apptActive:{borderColor:C.teal,borderWidth:1.5},
 input:{borderRadius:12,borderWidth:1,borderColor:C.line,minHeight:48,paddingHorizontal:12,backgroundColor:'#FBFCFB',color:C.ink},
 hint:{padding:16,borderRadius:17,backgroundColor:'#F2F6F4',gap:8,alignItems:'flex-start'},
 primary:{backgroundColor:C.darkTeal,paddingHorizontal:17,justifyContent:'center',alignItems:'center',...toolInterface.primary},
 primarySmall:{borderRadius:15,backgroundColor:C.darkTeal,minHeight:43,paddingHorizontal:12,flexDirection:'row',alignItems:'center',gap:7},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 secondary:{backgroundColor:C.tealTint,flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:12,...toolInterface.secondary},
 secondaryText:{color:C.teal,fontSize:12,fontWeight:'600'},
 pill:{backgroundColor:C.tealTint,borderRadius:15,paddingHorizontal:12,paddingVertical:8},
 pillText:{color:C.teal,fontWeight:'500',fontSize:12},
 buttons:{flexDirection:'row',gap:9},detailRow:{flexDirection:'row',alignItems:'center',gap:8}
});
