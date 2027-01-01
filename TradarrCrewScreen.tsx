import {toolInterface} from './ToolInterface';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,KeyboardAvoidingView,Linking,Platform,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,BriefcaseBusiness,CalendarDays,Check,ChevronRight,Clock3,GraduationCap,Heart,MapPin,MessageCircle,Plus,RefreshCw,Send,ShieldCheck,Users,UserRound,Wallet} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {theme} from './theme';
import {confirmedWrite,createLatestRequest,createSingleFlight,makeClientWriteId} from './lib/confirmedWrite.mjs';
import {startToolReceipt,clearToolReceipt} from './lib/businessSuiteWorkflows.mjs';
import {crewPayDetails,validateCrewRequest,crewRequestStatus,crewRowMatches,crewApplicationNote,crewMessageText} from './lib/crewMarketplace.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';

type Kind='helper'|'skilled'|'apprentice';
type Tab='hire'|'work'|'people'|'saved'|'profile'|'activity';
type CrewProfile={user_id:string;display_name:string;headline:string;trade:string;level:Kind;area_label:string;experience_years:number;about:string;availability_note:string;is_visible:boolean;adult_confirmed:boolean;updated_at:string};
type CrewRequest={id:string;owner_id:string;kind:Kind;title:string;trade:string;area_label:string;description:string;starts_at:string|null;ends_at:string|null;pay_amount:number;pay_unit:'hour'|'day'|'year';positions:number;employment_basis:string;status:'open'|'closed';expires_at:string;created_at:string};
type CrewApplication={id:string;request_id:string;worker_id:string;note:string;status:'applied'|'shortlisted'|'accepted'|'declined'|'withdrawn';created_at:string};
type CrewMessage={id:string;application_id:string;sender_id:string;body:string;created_at:string};
type CrewNotice={id:string;title:string;body:string;data:{applicationId?:string};read_at:string|null;created_at:string};

const C=theme.colors;
const kinds:{key:Kind;label:string}[]=[{key:'helper',label:'Extra pair of hands'},{key:'skilled',label:'Skilled trade mate'},{key:'apprentice',label:'Apprenticeship'}];
const showKind=(v:Kind)=>kinds.find(k=>k.key===v)?.label||v;
const niceDate=(v:string)=>new Date(v).toLocaleString('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const money=(v:number)=>'£'+Number(v).toLocaleString('en-GB',{maximumFractionDigits:2});
const errorText=(e:any)=>e?.message||'Something went wrong. Please try again.';


function Field({label,value,onChange,placeholder,multiline=false,keyboardType}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;multiline?:boolean;keyboardType?:'numeric'|'default'}){
 return <View style={s.field}><Text style={s.fieldLabel}>{label}</Text><TextInput
  style={[s.input,multiline&&{minHeight:95,textAlignVertical:'top'}]}
  value={value} onChangeText={onChange} placeholder={placeholder}
  placeholderTextColor="#8C9A98" multiline={multiline} keyboardType={keyboardType||'default'}
  accessibilityLabel={label} autoCapitalize="sentences" /></View>;
}
function Chip({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}){
 return <MotionPressable style={[s.chip,selected&&s.chipSelected]} onPress={onPress}
   accessibilityRole="button" accessibilityState={{selected}}>
   <Text style={[s.chipText,selected&&{color:'#FFFFFF'}]}>{label}</Text>
  </MotionPressable>;
}
function MainButton({label,onPress,disabled=false,secondary=false}:{label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean}){
 return <MotionPressable disabled={disabled} onPress={onPress}
 style={[s.action,secondary&&s.secondary,disabled&&{opacity:.5}]}
 accessibilityRole="button" accessibilityLabel={label}>
 <Text style={[s.actionText,secondary&&{color:C.teal}]}>{label}</Text>
 </MotionPressable>;
}
export default function TradarrCrewScreen({goBack,viewerRole='tradesperson',initialEntry='browse',openManager}:{goBack:()=>void;viewerRole?:'tradesperson'|'crew';initialEntry?:'browse'|'post'|'available';openManager?:()=>void}){
 const [tab,setTab]=useState<Tab>(initialEntry==='available'?'profile':viewerRole==='crew'?'work':'hire');
 const [uid,setUid]=useState('');
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [profiles,setProfiles]=useState<CrewProfile[]>([]);
 const [requests,setRequests]=useState<CrewRequest[]>([]);
 const [applications,setApplications]=useState<CrewApplication[]>([]);
 const [saved,setSaved]=useState<string[]>([]);
 const [posting,setPosting]=useState(initialEntry==='post');
 const [postKind,setPostKind]=useState<Kind>('helper');
 const [postTitle,setPostTitle]=useState('');
 const [postTrade,setPostTrade]=useState('');
 const [postArea,setPostArea]=useState('');
 const [postDescription,setPostDescription]=useState('');
 const [postStart,setPostStart]=useState('');
 const [postEnd,setPostEnd]=useState('');
 const [postPay,setPostPay]=useState('');
 const [postUnit,setPostUnit]=useState<'hour'|'day'|'year'>('day');
 const [postBasis,setPostBasis]=useState<'employment'|'self_employed'|'to_confirm'>('to_confirm');
 const [postPositions,setPostPositions]=useState('1');
 const [postReview,setPostReview]=useState(false),[kindFilter,setKindFilter]=useState<'all'|Kind>('all');
 const [crewLimited,setCrewLimited]=useState(false),[clock,setClock]=useState(Date.now);
 const [applicationFor,setApplicationFor]=useState<string|null>(null);
 const [applicationNote,setApplicationNote]=useState('');
 const [openRequest,setOpenRequest]=useState<string|null>(null);
 const [threadId,setThreadId]=useState<string|null>(null);
 const [messages,setMessages]=useState<CrewMessage[]>([]);
 const [notices,setNotices]=useState<CrewNotice[]>([]);
 const [messageDraft,setMessageDraft]=useState('');
 const [name,setName]=useState('');
 const [headline,setHeadline]=useState('');
 const [profileTrade,setProfileTrade]=useState('');
 const [profileArea,setProfileArea]=useState('');
 const [profileLevel,setProfileLevel]=useState<Kind>('helper');
 const [years,setYears]=useState('0');
 const [about,setAbout]=useState('');
 const [availability,setAvailability]=useState('');
 const [visible,setVisible]=useState(false);
 const [adult,setAdult]=useState(false);
 const [hasProfile,setHasProfile]=useState(false);
 const [search,setSearch]=useState('');
 const [reportFor,setReportFor]=useState<{userId:string;source:string}|null>(null);
 const [reportDetails,setReportDetails]=useState('');
 const [reportReason,setReportReason]=useState<'safety'|'fraud'|'misconduct'|'harassment'|'other'>('safety');
 const [blocked,setBlocked]=useState<string[]>([]);
 const profileBaseline=useRef<CrewProfile|null>(null);
 const owner=useRef(''),reads=useRef(createLatestRequest()),operation=useRef(createSingleFlight());
 const myProfile=useMemo(()=>profiles.find(p=>p.user_id===uid),[profiles,uid]);
 const ownRequests=requests.filter(x=>x.owner_id===uid);
 const activeRequests=requests.filter(x=>x.owner_id!==uid&&crewRequestStatus(x,clock)==='open'&&!blocked.includes(x.owner_id));
 const postDraft={kind:postKind,title:postTitle,trade:postTrade,area:postArea,description:postDescription,start:postStart,end:postEnd,amount:postPay,unit:postUnit,basis:postBasis,positions:postPositions};
 const payPreview=(()=>{try{return crewPayDetails(postDraft);}catch{return null;}})();
 const matchingRequests=activeRequests.filter(r=>(kindFilter==='all'||r.kind===kindFilter)&&(r.title+' '+r.trade+' '+r.area_label).toLowerCase().includes(search.trim().toLowerCase()));
 const myApplications=applications.filter(a=>a.worker_id===uid);

 const resetPrivate=()=>{
  threadSequence.current++;setUid('');setProfiles([]);setRequests([]);setApplications([]);setSaved([]);setNotices([]);setBlocked([]);setMessages([]);setThreadId(null);setOpenRequest(null);setApplicationFor(null);setApplicationNote('');setMessageDraft('');setReportFor(null);setReportDetails('');setHasProfile(false);profileBaseline.current=null;
  setName('');setHeadline('');setProfileTrade('');setProfileArea('');setProfileLevel('helper');setYears('0');setAbout('');setAvailability('');setVisible(false);setAdult(false);
  setPostTitle('');setPostTrade('');setPostArea('');setPostDescription('');setPostStart('');setPostEnd('');setPostPay('');setPostPositions('1');setPostReview(false);setCrewLimited(false);
 };
 const refresh=useCallback(async()=>{
  const current=reads.current.start();
  try{
   const {data:{user},error:authErr}=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not confirm your Crew account.');
   if(!current())return;
   if(authErr||!user){if(authErr?.name!=='AuthRetryableFetchError'){owner.current='';resetPrivate();}throw Error('Sign in or reconnect to use Crew.');}
   const id=user.id;
   if(owner.current!==id){resetPrivate();owner.current=id;}
   setUid(id);
   const [p,r,a,f,n,b,ownProfile,ownRequests]=await withRequestDeadline(()=>Promise.all([
    supabase.from('crew_profiles').select('*').eq('is_visible',true).order('updated_at',{ascending:false}).limit(150),
    supabase.from('crew_requests').select('*').eq('status','open').order('created_at',{ascending:false}).limit(150),
    supabase.from('crew_applications').select('*').order('created_at',{ascending:false}).limit(300),
    supabase.from('crew_saved').select('worker_id').eq('owner_id',id),
    supabase.from('tradarr_notifications').select('id,title,body,data,read_at,created_at').eq('recipient_id',id).eq('kind','crew_update').order('created_at',{ascending:false}).limit(80),
    supabase.from('tradarr_user_blocks').select('blocked_id').eq('blocker_id',id),
    supabase.from('crew_profiles').select('*').eq('user_id',id).maybeSingle(),
    supabase.from('crew_requests').select('*').eq('owner_id',id).order('created_at',{ascending:false}).limit(150),
   ]),15000,'Could not refresh Crew.');
   if(!current())return;
   const firstError=p.error||r.error||a.error||f.error||n.error||b.error||ownProfile.error||ownRequests.error;
   if(firstError)throw firstError;
   const appRows=(a.data||[]) as CrewApplication[];
   const combined=new Map<string,CrewRequest>([...(r.data||[]),...(ownRequests.data||[])].map(row=>[row.id,row as CrewRequest]));
   const missing=[...new Set(appRows.map(row=>row.request_id))].filter(key=>!combined.has(key));
   for(let i=0;i<missing.length;i+=60){
    const extra=await withRequestDeadline(()=>supabase.from('crew_requests').select('*').in('id',missing.slice(i,i+60)),9000,'Could not load your application history.');
    if(!current())return;
    if(extra.error)throw extra.error;
    for(const row of extra.data||[])combined.set(row.id,row as CrewRequest);
   }
   const profileMap=new Map<string,CrewProfile>((p.data||[]).map(row=>[row.user_id,row as CrewProfile]));
   if(ownProfile.data)profileMap.set(id,ownProfile.data as CrewProfile);
   const applicantIds=[...new Set([...appRows.map(row=>row.worker_id),...(f.data||[]).map(row=>row.worker_id)])].filter(key=>!profileMap.has(key));
   for(let i=0;i<applicantIds.length;i+=60){
    const extra=await withRequestDeadline(()=>supabase.from('crew_profiles').select('*').in('user_id',applicantIds.slice(i,i+60)),9000,'Could not load applicant details.');
    if(!current())return;
    if(extra.error)throw extra.error;
    for(const row of extra.data||[])profileMap.set(row.user_id,row as CrewProfile);
   }
   if(!current())return;
   setProfiles([...profileMap.values()]);setRequests([...combined.values()]);setApplications(appRows);
   setSaved((f.data||[]).map(x=>x.worker_id));setNotices((n.data||[]) as CrewNotice[]);setBlocked((b.data||[]).map(x=>x.blocked_id));
   setClock(Date.now());setCrewLimited((p.data||[]).length>=150||(r.data||[]).length>=150||(ownRequests.data||[]).length>=150||appRows.length>=300);
   setError('');
  }catch(e){if(current())setError(errorText(e));}
  finally{if(current())setLoading(false);}
 },[]);
 useEffect(()=>{void refresh();return()=>reads.current.invalidate();},[refresh]);
 useWorkspaceRefresh(uid,'crew',refresh,busy||loading,true);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),60000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{let timer:ReturnType<typeof setTimeout>|undefined;const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
  if((session?.user.id||'')===owner.current)return;
  reads.current.invalidate();owner.current='';resetPrivate();setLoading(true);
  if(timer)clearTimeout(timer);timer=setTimeout(()=>void refresh(),0);
 });return()=>{subscription.unsubscribe();if(timer)clearTimeout(timer);};},[refresh]);
 useEffect(()=>{
  if(!myProfile||hasProfile)return;
  setName(myProfile.display_name);setHeadline(myProfile.headline);
  setProfileTrade(myProfile.trade);setProfileArea(myProfile.area_label);
  setProfileLevel(myProfile.level);setYears(String(myProfile.experience_years));
  setAbout(myProfile.about);setAvailability(myProfile.availability_note);
  setVisible(myProfile.is_visible);setAdult(myProfile.adult_confirmed);setHasProfile(true);profileBaseline.current={...myProfile};
 },[myProfile,hasProfile]);

 useEffect(()=>setPostReview(false),[postKind,postTitle,postTrade,postArea,postDescription,postStart,postEnd,postPay,postUnit,postBasis,postPositions]);
 const run=async(fn:()=>Promise<void>)=>{
  const release=operation.current.start();if(!release)return;
  setBusy(true);setError('');
  try{
   const auth=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not confirm your account.');
   if(auth.error||!uid||auth.data.user?.id!==uid||owner.current!==uid)throw Error('Your account is no longer active. Reconnect before making a change.');
   await fn();await refresh();
  }catch(e){if(owner.current===uid)Alert.alert('Crew',errorText(e));}finally{release();setBusy(false);}
 };
 const insertConfirmed=async(table:string,ownerKey:string,values:Record<string,any>)=>{
  const id=startToolReceipt(localStorage,uid,table,values,makeClientWriteId);
  const expected={id,...values};
  const {status:_status,...identity}=expected as Record<string,any>;
  const match=(row:Record<string,unknown>|null)=>crewRowMatches(row,table==='crew_requests'||table==='crew_applications'?identity:expected);
  const read=()=>withRequestDeadline(()=>supabase.from(table).select('*').eq('id',id).eq(ownerKey,uid).maybeSingle(),9000,'Could not confirm this change.');
  // Check a retained receipt before replaying, to avoid unnecessary inserts and notifications.
  const existing=await read();
  if(existing.error)throw existing.error;
  if(existing.data){
   if(!match(existing.data))throw Error('This saved attempt has different details. Refresh before trying again.');
  }else{
   await confirmedWrite({write:()=>withRequestDeadline(()=>supabase.from(table).insert(expected).select('*').maybeSingle(),9000,'Could not confirm this change.'),verify:read,matches:row=>match(row as Record<string,unknown>|null)});
  }
  clearToolReceipt(localStorage,uid,table,values,id);
 };
 const saveProfile=()=>void run(async()=>{
  if(!adult)throw Error('Crew is currently for people aged 18 or over.');
  const required=(value:string,min:number,max:number,label:string)=>{const text=value.trim();if(text.length<min||text.length>max)throw Error(label+' must be '+min+'–'+max+' characters.');return text;};
  if(!/^\d{1,2}$/.test(years.trim())||Number(years)>60)throw Error('Enter 0–60 whole years of experience.');
  const payload={user_id:uid,display_name:required(name,2,75,'Name'),headline:required(headline,5,100,'Headline'),trade:required(profileTrade,2,60,'Trade'),
   area_label:required(profileArea,2,80,'Area'),level:profileLevel,experience_years:Number(years),about:required(about,0,800,'About'),availability_note:required(availability,0,180,'Availability'),
   is_visible:visible,adult_confirmed:true};
  const read=()=>withRequestDeadline(()=>supabase.from('crew_profiles').select('*').eq('user_id',uid).maybeSingle(),9000,'Could not confirm your Crew profile.');
  const latest=await read();if(latest.error)throw latest.error;
  const {user_id,...fields}=payload;
  const baseline=profileBaseline.current;
  let result:CrewProfile;
  if(!baseline&&latest.data&&!crewRowMatches(latest.data,payload))throw Error('A profile already exists. Refresh before editing.');
  if(baseline&&!latest.data)throw Error('Your profile changed or is no longer available. Refresh before editing.');
  if(latest.data&&crewRowMatches(latest.data,payload))result=latest.data as CrewProfile;
  else if(latest.data&&baseline){
   const current=latest.data;
   const keys=(Object.keys(fields) as Array<keyof typeof fields>).filter(key=>fields[key]!==baseline[key]);
   if(keys.some(key=>current[key]!==baseline[key]&&current[key]!==fields[key]))throw Error('This profile changed on another device. Reopen before saving conflicting fields.');
   const patch=Object.fromEntries(keys.map(key=>[key,fields[key]]));
   if(!keys.length||crewRowMatches(latest.data,patch))result=latest.data as CrewProfile;
   else{
    const stamp=latest.data.updated_at;
    result=await confirmedWrite({write:()=>withRequestDeadline(()=>supabase.from('crew_profiles').update({...patch,updated_at:new Date().toISOString()}).eq('user_id',uid).eq('updated_at',stamp).select('*').maybeSingle(),9000,'Could not confirm your profile update.'),verify:read,matches:row=>crewRowMatches(row as Record<string,unknown>|null,{user_id,...patch})}) as CrewProfile;
   }
  }else result=await confirmedWrite({write:()=>withRequestDeadline(()=>supabase.from('crew_profiles').insert(payload).select('*').maybeSingle(),9000,'Could not confirm your profile.'),verify:read,matches:row=>crewRowMatches(row as Record<string,unknown>|null,payload)}) as CrewProfile;
  if(owner.current===uid){profileBaseline.current={...result};setHasProfile(false);setProfiles(old=>[...old.filter(x=>x.user_id!==uid),result]);Alert.alert('Saved','Your Crew profile has been updated.');}
 });
 const publish=()=>void run(async()=>{
  const {payload}=validateCrewRequest(postDraft,uid);
  await insertConfirmed('crew_requests','owner_id',payload);
  setPosting(false);setPostReview(false);setPostTitle('');setPostDescription('');setPostStart('');setPostEnd('');setPostPay('');
  Alert.alert('Request published','Eligible Crew members can now apply.');
 });
 const apply=(requestId:string)=>void run(async()=>{
  if(!myProfile||!myProfile.is_visible){setTab('profile');throw new Error('Publish your Crew profile before applying.');}
  const request=await withRequestDeadline(()=>supabase.from('crew_requests').select('id,owner_id,status,expires_at,ends_at').eq('id',requestId).maybeSingle(),9000,'Could not verify this work.');
  if(request.error||!request.data||request.data.owner_id===uid||crewRequestStatus(request.data)!=='open')throw Error('This opportunity is no longer open. Refresh Find work.');
  const note=crewApplicationNote(applicationNote);
  const existing=await withRequestDeadline(()=>supabase.from('crew_applications').select('id,request_id,worker_id,note,status').eq('request_id',requestId).eq('worker_id',uid).maybeSingle(),9000,'Could not check your application.');
  if(existing.error)throw existing.error;
  if(existing.data){if(existing.data.note!==note)throw Error('You already applied for this work. Open your application to check its status.');}
  else await insertConfirmed('crew_applications','worker_id',{request_id:requestId,worker_id:uid,note,status:'applied'});
  setApplicationFor(null);setApplicationNote('');
  Alert.alert('Application recorded','You can follow its status in Find work.');
 });
 const changeApplication=(id:string,status:string)=>void run(async()=>{
  const verify=()=>withRequestDeadline(()=>supabase.from('crew_applications').select('id,status').eq('id',id).maybeSingle(),9000,'Could not confirm application status.');
  const before=await verify();if(before.error||!before.data)throw Error('This application is no longer available.');
  if(before.data.status===status)return;
  let failure:unknown;
  try{const {error:e}=await withRequestDeadline(()=>supabase.rpc('crew_set_application_status',{p_id:id,p_status:status}),9000,'Could not confirm the status change.');if(e)throw e;}catch(e){failure=e;}
  const after=await verify();if(after.error||after.data?.status!==status)throw failure||Error('The status change was not confirmed. Refresh the application.');
 });
 const closeRequest=(id:string)=>Alert.alert('Close request','Stop new applications?',[
  {text:'Keep open',style:'cancel'},
  {text:'Close',onPress:()=>void run(async()=>{
   const read=()=>withRequestDeadline(()=>supabase.from('crew_requests').select('id,owner_id,status').eq('id',id).eq('owner_id',uid).maybeSingle(),9000,'Could not verify request closure.');
   const before=await read();if(before.error||!before.data)throw Error('This request is not available.');
   if(before.data.status==='closed')return;
   await confirmedWrite({write:()=>supabase.from('crew_requests').update({status:'closed'}).eq('id',id).eq('owner_id',uid).eq('status','open').select('id,owner_id,status').maybeSingle(),verify:read,matches:row=>crewRowMatches(row as Record<string,unknown>|null,{id,owner_id:uid,status:'closed'})});
  })}
 ]);
 const toggleSaved=(workerId:string)=>void run(async()=>{
  if(saved.includes(workerId)){const {error:e}=await supabase.from('crew_saved')
    .delete().eq('owner_id',uid).eq('worker_id',workerId);if(e)throw e;}
  else{const {error:e}=await supabase.from('crew_saved').insert({owner_id:uid,worker_id:workerId});if(e)throw e;}
 });
 const sendReport=()=>void run(async()=>{
  if(!reportFor)throw new Error('Choose a listing or profile first.');
  if(reportDetails.trim().length<15)throw new Error('Explain your concern in at least 15 characters.');
  const {error:e}=await supabase.from('tradarr_safety_reports').insert({
   reporter_id:uid,target_type:'user',target_ref:reportFor.userId,
   category:reportReason,details:'Crew '+reportFor.source+': '+reportDetails.trim(),status:'open'
  });
  if(e)throw e;
  setReportFor(null);setReportDetails('');
  Alert.alert('Report submitted','The Tradar team can review your report.');
 });
 const blockUser=(otherId:string)=>Alert.alert('Block this user?',
  'Their Crew listings and profile will be hidden from you. New Crew conversations cannot start.',[
   {text:'Cancel',style:'cancel'},
   {text:'Block',style:'destructive',onPress:()=>void run(async()=>{
    const {error:e}=await supabase.from('tradarr_user_blocks').insert({blocker_id:uid,blocked_id:otherId});
    if(e)throw e;
   })}
  ]);
 const threadSequence=useRef(0);
 const activeThread=useRef(threadId);activeThread.current=threadId;
 const loadMessages=useCallback(async(id:string)=>{
  const sequence=++threadSequence.current;
  const {data,error:e}=await supabase.from('crew_messages').select('*')
    .eq('application_id',id).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(150);
  if(sequence!==threadSequence.current||!owner.current)return;
  if(e)setError(e.message);else setMessages((data||[]).slice().reverse() as CrewMessage[]);
 },[]);
 useEffect(()=>{
  if(!threadId)return;
  setMessages([]);setMessageDraft('');void loadMessages(threadId);
  const channel=supabase.channel('crew-thread-'+threadId)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'crew_messages',
    filter:'application_id=eq.'+threadId},()=>{void loadMessages(threadId)}).subscribe();
  return()=>{threadSequence.current++;void supabase.removeChannel(channel);};
 },[threadId,loadMessages]);
 const sendMessage=()=>void run(async()=>{
  if(!threadId||!messageDraft.trim())return;
  const body=crewMessageText(messageDraft);
  await insertConfirmed('crew_messages','sender_id',{application_id:threadId,sender_id:uid,body});
  if(owner.current===uid&&activeThread.current===threadId){setMessageDraft('');await loadMessages(threadId);}
 });
 const tabItems:{key:Tab;label:string}[]=viewerRole==='crew'?
  [{key:'work',label:'Find work'},{key:'activity',label:'Activity'+(notices.some(n=>!n.read_at)?' •':'')},
   {key:'profile',label:'My profile'}]:
  [{key:'hire',label:'Hire'},{key:'work',label:'Find work'},{key:'people',label:'People'},
   {key:'saved',label:'My Crew'},{key:'profile',label:'My profile'}];
 const thread=applications.find(x=>x.id===threadId);
 const threadRequest=requests.find(x=>x.id===thread?.request_id);

 return <KeyboardAvoidingView style={s.root} behavior={Platform.OS==='ios'?'padding':undefined}>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}
   showsVerticalScrollIndicator={false}>
   <View style={s.header}>
    <MotionPressable accessibilityRole="button" accessibilityLabel={viewerRole==='crew'?'Sign out':'Back to Tools'} onPress={goBack} style={s.back}>
     <ArrowLeft color={C.ink} size={22}/></MotionPressable>
    <View style={{flex:1}}><Text style={s.eyebrow}>TRADAR FOR TRADES</Text><Text style={s.title}>Crew</Text>
     <Text style={s.subtitle}>{viewerRole==='crew'?'Find local work. Grow your skills.':'Find a hand. Build your team.'}</Text></View>
    <MotionPressable accessibilityRole="button" accessibilityLabel="Refresh Crew" onPress={()=>void refresh()} style={s.back}>
     <RefreshCw color={C.teal} size={20}/></MotionPressable>
   </View>
   {threadId?<>
    <MotionPressable onPress={()=>{setThreadId(null);setMessages([])}} style={s.link}>
     <ArrowLeft size={17} color={C.teal}/><Text style={s.linkText}>Back to Crew</Text></MotionPressable>
    <Text style={s.sectionTitle}>{threadRequest?.title||'Crew conversation'}</Text>
    <Text style={s.muted}>Only the applicant and person hiring can read this conversation.</Text>{error?<Text style={s.notice}>{error}</Text>:null}
    <View style={s.card}>
     {messages.map(m=><View key={m.id} style={[s.bubble,m.sender_id===uid&&s.myBubble]}>
      <Text style={{fontSize:13,color:m.sender_id===uid?'#FFFFFF':C.ink}}>{m.body}</Text>
      <Text style={[s.time,{color:m.sender_id===uid?'#CFDFD9':C.muted}]}>{niceDate(m.created_at)}</Text>
     </View>)}
     {!messages.length?<Text style={s.muted}>No messages yet. Introduce yourself and confirm the job details.</Text>:null}
     <TextInput value={messageDraft} onChangeText={setMessageDraft} multiline
      style={[s.input,{marginTop:14,minHeight:64}]} placeholder="Write a message…"
      placeholderTextColor="#879794"/>
     <MainButton label={busy?'Sending…':'Send message'} onPress={sendMessage} disabled={busy||!messageDraft.trim()}/>
    </View>
   </>:<>
   {viewerRole==='tradesperson'&&<View style={s.card}><Text style={s.sectionTitle}>Quick actions</Text><MainButton label="+ Post a Crew request" onPress={()=>{setTab('hire');setPosting(true)}}/><MainButton secondary label="I'm available for work" onPress={()=>{setTab('profile');setPosting(false)}}/>{openManager&&<MainButton secondary label="Open Crew manager" onPress={openManager}/>}</View>}
   <View style={s.tabs} accessibilityLabel="Crew sections">
    {tabItems.map(t=><Chip key={t.key} label={t.label} selected={tab===t.key}
      onPress={()=>{setTab(t.key);setPosting(false);setApplicationFor(null);}}/>)}
   </View>
   {error?<View style={[s.card,{borderColor:'#EAB6A3'}]}><Text style={{color:'#9A3F20'}}>{error}</Text></View>:null}
   {crewLimited?<Text style={s.notice}>Large marketplace: counts refer to loaded records. Refresh or refine the search.</Text>:null}
   {loading?<ActivityIndicator style={{marginTop:60}} color={C.teal}/>:null}
   {reportFor?<View style={s.card}>
     <Text style={s.sectionTitle}>Report a Crew concern</Text>
     <Text style={s.muted}>Reports go to Tradar staff for review.</Text>
     <View style={s.wrap}>{([{v:'safety',label:'Unsafe work'},{v:'fraud',label:'Fraud'},{v:'misconduct',label:'Misconduct'},{v:'harassment',label:'Harassment'},{v:'other',label:'Other'}] as const)
      .map(x=><Chip key={x.v} label={x.label} selected={reportReason===x.v} onPress={()=>setReportReason(x.v)}/>)}</View>
     <Field label="What happened?" value={reportDetails} onChange={setReportDetails} multiline
       placeholder="Explain why you're reporting this person or listing."/>
     <MainButton label="Submit report" onPress={sendReport} disabled={busy}/>
     <MainButton secondary label="Cancel" onPress={()=>{setReportFor(null);setReportDetails('');}}/>
    </View>:null}
   {!loading&&tab==='hire'&&viewerRole==='tradesperson'?<>
    <View style={s.hero}>
     <Users size={29} color="#C6DDD5"/><Text style={s.heroTitle}>Need an extra pair of hands?</Text>
     <Text style={s.heroText}>Post paid opportunities for site helpers, experienced mates or future apprentices.</Text>
     <MainButton label={posting?'Hide form':'+ Post a Crew request'} onPress={()=>setPosting(v=>!v)}/>
    </View>
    {posting?<View style={s.card}>
     <Text style={s.sectionTitle}>New Crew request</Text>
     <Text style={s.fieldLabel}>Who are you looking for?</Text>
     <View style={s.wrap}>{kinds.map(k=><Chip key={k.key} label={k.label} selected={postKind===k.key}
      onPress={()=>{setPostKind(k.key);if(k.key==='apprentice'){setPostBasis('employment');setPostUnit('hour');setPostStart('');setPostEnd('');}}}/>)}</View>
     <Field label="Job title" value={postTitle} onChange={setPostTitle} placeholder="Plumber's mate for bathroom fit"/>
     <Field label="Trade" value={postTrade} onChange={setPostTrade} placeholder="Plumbing"/>
     <Field label="Town / general area" value={postArea} onChange={setPostArea} placeholder="Leicester"/>
     <Field label="Work and requirements" value={postDescription} onChange={setPostDescription} multiline
       placeholder="Describe tasks, skills, supervision, equipment, and site access. Do not include the full job address."/>
     {postKind!=='apprentice'?<>
      <Text style={s.muted}>Enter both times for daily pay. Hourly work may leave them blank. Use UK local time.</Text>
      <Field label="Start (UK time, YYYY-MM-DD HH:mm)" value={postStart} onChange={setPostStart} placeholder="2026-11-21 08:00"/>
      <Field label="End (UK time, YYYY-MM-DD HH:mm)" value={postEnd} onChange={setPostEnd} placeholder="2026-11-21 16:00"/>
     </>:<Text style={s.notice}>Apprenticeships are paid employment and require an approved training programme, an apprenticeship agreement and a training plan. Tradar only introduces applicants.</Text>}
     <Field label="Pay offered (£)" value={postPay} onChange={setPostPay} keyboardType="numeric" placeholder="120"/>
     <Text style={s.fieldLabel}>Pay per</Text>
     <View style={s.wrap}>{(['hour','day'] as const).filter(x=>postKind!=='apprentice'||x!=='day').map(x=>
      <Chip key={x} label={x==='hour'?'Hour':x==='day'?'Day':'Year'} selected={postUnit===x} onPress={()=>setPostUnit(x)}/>)}</View>
     <Field label="How many people?" value={postPositions} onChange={setPostPositions} keyboardType="numeric"/>
     {postKind!=='apprentice'?<><Text style={s.fieldLabel}>Intended arrangement</Text>
      <View style={s.wrap}>{([{v:'employment',t:'Employed'},{v:'self_employed',t:'Self-employed'},{v:'to_confirm',t:'Discuss first'}] as const).map(x=>
       <Chip key={x.v} label={x.t} selected={postBasis===x.v} onPress={()=>setPostBasis(x.v)}/>)}</View></>:null}
     <Text style={s.notice}>Pilot checks use the published rates for the work date: £12.71/hour (eligible apprentices £8), increasing to £13.21/hour (£8.31 for eligible apprentices) from 1 April 2027. Higher age-based apprentice rates may apply. No unpaid trials. Confirm all legal pay, employment status, insurance, right-to-work and site safety before work starts.</Text>
     <MotionPressable style={s.link} onPress={()=>{void Linking.openURL('https://www.gov.uk/national-minimum-wage-rates')}} accessibilityRole="link">
       <Text style={s.linkText}>Check current UK minimum wage rates</Text><ChevronRight color={C.teal} size={17}/>
     </MotionPressable>
     {payPreview?<Text style={s.notice}>Advertised equivalent: £{(payPreview.effectiveHourlyPence/100).toFixed(2)}/hour per person{payPreview.minutes!==null?' · '+Math.floor(payPreview.minutes/60)+'h '+(payPreview.minutes%60)+'m elapsed UK time':''}{payPreview.totalPence!==null?' · £'+(payPreview.totalPence/100).toFixed(2)+' for all advertised positions, if worked in full':''}. Excludes employment costs and is not a legal pay determination.</Text>:null}
     {postReview?<><Text style={s.notice}>Review the form above. Publishing creates a public listing, not a booking or employment agreement.</Text><MainButton label={busy?'Publishing…':'Confirm and publish request'} onPress={publish} disabled={busy}/><MainButton secondary label="Return to editing" onPress={()=>setPostReview(false)}/></>:<MainButton label="Review request" onPress={()=>{try{validateCrewRequest(postDraft,uid);setPostReview(true);setError('');}catch(e){setError(errorText(e));}}} disabled={busy}/>}
    </View>:null}
    <Text style={s.sectionTitle}>My requests ({ownRequests.length})</Text>
    {!ownRequests.length?<Text style={s.muted}>No Crew requests yet. Your first listing will appear here.</Text>:null}
    {ownRequests.map(r=><View key={r.id} style={s.card}>
     <View style={s.cardTop}><Text style={[s.tag,r.status==='closed'&&{backgroundColor:'#EBECEA'}]}>{showKind(r.kind)}</Text>
      <Text style={s.muted}>{crewRequestStatus(r,clock)==='open'?'Open':crewRequestStatus(r,clock)==='expired'?'Expired / time passed':crewRequestStatus(r,clock)==='closed'?'Closed':'Check dates'}</Text></View>
     <Text style={s.cardTitle}>{r.title}</Text>
     <Text style={s.muted}>{r.area_label} · {money(r.pay_amount)} / {r.pay_unit}</Text>
     <Text style={s.muted}>{applications.filter(a=>a.request_id===r.id).length} loaded application(s) · {applications.filter(a=>a.request_id===r.id&&a.status==='accepted').length}/{r.positions} accepted</Text>
     <View style={s.actions}><MainButton secondary label={openRequest===r.id?'Hide applicants':'Review applicants'}
       onPress={()=>setOpenRequest(openRequest===r.id?null:r.id)}/>
      {r.status==='open'?<MainButton secondary label="Close" onPress={()=>closeRequest(r.id)}/>:null}</View>
     {openRequest===r.id?<View style={{marginTop:12}}>
      {applications.filter(a=>a.request_id===r.id).map(a=>{
       const worker=profiles.find(p=>p.user_id===a.worker_id);
       return <View key={a.id} style={s.inner}>
        <Text style={s.cardTitle}>{worker?.display_name||'Applicant'}</Text>
        <Text style={s.muted}>{worker?.headline||'Crew member'} · {a.status}</Text>
        <Text style={s.detail}>{a.note}</Text>
        <View style={s.actions}>
         {a.status==='applied'?<MainButton secondary label="Shortlist" onPress={()=>changeApplication(a.id,'shortlisted')}/>:null}
         {(a.status==='applied'||a.status==='shortlisted')?<MainButton label="Accept" onPress={()=>changeApplication(a.id,'accepted')}/>:null}
         {(a.status==='applied'||a.status==='shortlisted')?<MainButton secondary label="Decline" onPress={()=>changeApplication(a.id,'declined')}/>:null}
         <MainButton secondary label="Messages" onPress={()=>setThreadId(a.id)}/>
         <MainButton secondary label="Report applicant" onPress={()=>{setReportFor({userId:a.worker_id,source:'applicant '+a.id});setReportDetails('');}}/>
        </View>
       </View>;
      })}
      {!applications.some(a=>a.request_id===r.id)?<Text style={s.muted}>No applications received yet.</Text>:null}
     </View>:null}
    </View>)}
   </>:null}
   {!loading&&tab==='work'?<>
    <Text style={s.sectionTitle}>Find paid work</Text>
    <Text style={[s.muted,{marginBottom:13}]}>Apply for short-term assistance, skilled work or apprenticeships. Nothing is booked until both sides agree terms.</Text>
    {!myProfile?<View style={s.card}><Text style={s.cardTitle}>Create your Crew profile</Text>
      <Text style={s.muted}>Show the skills and experience you can offer to other tradespeople.</Text>
      <MainButton label="Set up my profile" onPress={()=>setTab('profile')}/></View>:null}
    <Field label="Search by trade or town" value={search} onChange={setSearch} placeholder="Plumbing, Leicester…"/>
    <View style={s.wrap}><Chip label="All roles" selected={kindFilter==='all'} onPress={()=>setKindFilter('all')}/>{kinds.map(k=><Chip key={k.key} label={k.label} selected={kindFilter===k.key} onPress={()=>setKindFilter(k.key)}/>)}</View>
    {matchingRequests.map(r=>{
     const applied=applications.find(a=>a.request_id===r.id&&a.worker_id===uid);
     return <View key={r.id} style={s.card}>
      <Text style={s.tag}>{showKind(r.kind)}</Text>
      <Text style={s.cardTitle}>{r.title}</Text>
      <Text style={s.muted}>{r.trade} · {r.area_label}</Text>
      <Text style={s.detail}>{r.description}</Text>
      <View style={s.wrap}><Text style={s.pay}>{money(r.pay_amount)} / {r.pay_unit}</Text>
       <Text style={s.muted}>{r.positions} place(s)</Text>
       {r.starts_at?<Text style={s.muted}>{niceDate(r.starts_at)}</Text>:null}</View>
      {r.kind==='apprentice'?<Text style={s.notice}>Training-provider registration and formal apprenticeship arrangements are required before an apprenticeship begins.</Text>:null}
      <View style={s.actions}>
       <MainButton secondary label="Report listing" onPress={()=>{setReportFor({userId:r.owner_id,source:'listing '+r.id});setReportDetails('');}}/>
       {!blocked.includes(r.owner_id)?<MainButton secondary label="Block hirer" onPress={()=>blockUser(r.owner_id)}/>:null}
      </View>
      {applied?<><Text style={s.status}>Application: {applied.status}</Text>
       <View style={s.actions}><MainButton secondary label="Messages" onPress={()=>setThreadId(applied.id)}/>
       {['applied','shortlisted','accepted'].includes(applied.status)?<MainButton secondary label="Withdraw" onPress={()=>changeApplication(applied.id,'withdrawn')}/>:null}</View></>:
       applicationFor===r.id?<View style={{marginTop:13}}>
        <Field label="Why are you a good match?" value={applicationNote} onChange={setApplicationNote} multiline
         placeholder="Share your experience, availability and what you can help with."/>
        <MainButton label={busy?'Sending…':'Send application'} onPress={()=>apply(r.id)} disabled={busy}/>
        <MainButton secondary label="Cancel" onPress={()=>setApplicationFor(null)}/>
       </View>:<MainButton label="Apply" onPress={()=>{
        if(!myProfile||!myProfile.is_visible){setTab('profile');Alert.alert('Profile required','Create and publish your Crew profile first.');}
        else setApplicationFor(r.id);}}/>}
     </View>;
    })}
    {!matchingRequests.length?<Text style={s.muted}>{activeRequests.length?'No live work matches these filters.':'No live Crew opportunities yet. Check back as tradespeople begin posting.'}</Text>:null}
    <Text style={s.sectionTitle}>My applications ({myApplications.length})</Text>
    {myApplications.map(a=><View key={a.id} style={s.card}>
      <Text style={s.cardTitle}>{requests.find(r=>r.id===a.request_id)?.title||'Crew request'}</Text>
      <Text style={s.muted}>Status: {a.status} · Applied {niceDate(a.created_at)}</Text>
      <MainButton secondary label="View messages" onPress={()=>setThreadId(a.id)}/>
    </View>)}
   </>:null}
   {!loading&&tab==='people'&&viewerRole==='tradesperson'?<>
    <Text style={s.sectionTitle}>Available Crew</Text>
    <Text style={[s.muted,{marginBottom:14}]}>Only people who choose to be visible appear here. These are self-described skills, not verified qualifications.</Text>
    {!profiles.filter(p=>p.user_id!==uid&&p.is_visible&&!blocked.includes(p.user_id)).length?<Text style={s.muted}>No public Crew profiles yet.</Text>:null}
    {profiles.filter(p=>p.user_id!==uid&&p.is_visible&&!blocked.includes(p.user_id)).map(p=><View key={p.user_id} style={s.card}>
     <Text style={s.tag}>{showKind(p.level)}</Text>
     <Text style={s.cardTitle}>{p.display_name}</Text><Text style={s.detail}>{p.headline}</Text>
     <Text style={s.muted}>{p.trade} · {p.area_label} · {p.experience_years} years experience</Text>
     {p.availability_note?<Text style={s.muted}>Availability: {p.availability_note}</Text>:null}
     {p.about?<Text style={s.detail}>{p.about}</Text>:null}
     <MainButton secondary label={saved.includes(p.user_id)?'Remove from My Crew':'Save to My Crew'}
      onPress={()=>toggleSaved(p.user_id)}/>
     <MainButton secondary label="Report profile" onPress={()=>{setReportFor({userId:p.user_id,source:'profile'});setReportDetails('');}}/>
     {!blocked.includes(p.user_id)?<MainButton secondary label="Block user" onPress={()=>blockUser(p.user_id)}/>:null}
    </View>)}
   </>:null}
   {!loading&&tab==='saved'&&viewerRole==='tradesperson'?<>
    <Text style={s.sectionTitle}>My Crew</Text>
    <Text style={[s.muted,{marginBottom:14}]}>Keep trusted helpers in one place. Saving someone does not mean they have accepted future work.</Text>
    {!saved.length?<Text style={s.muted}>Nobody saved yet. Visit People to add your first crew member.</Text>:null}
    {saved.map(id=>{const p=profiles.find(x=>x.user_id===id);return <View key={id} style={s.card}>
     <Text style={s.cardTitle}>{p?.display_name||'Crew member'}</Text>
     <Text style={s.muted}>{p?p.headline+' · '+p.area_label:'Profile is not currently publicly available'}</Text>
     <MainButton secondary label="Remove from My Crew" onPress={()=>toggleSaved(id)}/>
    </View>;})}
   </>:null}
   {!loading&&tab==='activity'&&viewerRole==='crew'?<>
    <Text style={s.sectionTitle}>Crew activity</Text>
    <Text style={[s.muted,{marginBottom:15}]}>Application updates and private messages appear here.</Text>
    {!notices.length?<Text style={s.muted}>No Crew updates yet.</Text>:null}
    {notices.map(n=><MotionPressable key={n.id} style={s.card} accessibilityRole="button"
      accessibilityLabel={n.title} onPress={()=>void run(async()=>{
        if(!n.read_at){const {error:e}=await supabase.from('tradarr_notifications')
          .update({read_at:new Date().toISOString()}).eq('id',n.id).is('read_at',null);
         if(e)throw e;}
        if(n.data?.applicationId)setThreadId(n.data.applicationId);
        else setTab('work');
      })}>
      <View style={s.cardTop}><Text style={s.cardTitle}>{n.title}</Text>
       {!n.read_at?<Text style={s.tag}>New</Text>:null}</View>
      <Text style={s.detail}>{n.body}</Text>
      <Text style={s.muted}>{niceDate(n.created_at)}</Text>
    </MotionPressable>)}
   </>:null}
   {!loading&&tab==='profile'?<>
    <Text style={s.sectionTitle}>My availability</Text>
    <Text style={[s.muted,{marginBottom:15}]}>Tell other traders what help you can offer and when. Enable visibility and publish when you are ready.</Text>
    <View style={s.card}>
     <Field label="Display name" value={name} onChange={setName} placeholder="Your name"/>
     <Field label="Headline" value={headline} onChange={setHeadline} placeholder="Reliable plumber's mate with site experience"/>
     <Text style={s.fieldLabel}>Experience level</Text>
     <View style={s.wrap}>{kinds.map(k=><Chip key={k.key} label={k.label} selected={profileLevel===k.key} onPress={()=>setProfileLevel(k.key)}/>)}</View>
     <Field label="Trade / skills" value={profileTrade} onChange={setProfileTrade} placeholder="Plumbing"/>
     <Field label="Town / working area" value={profileArea} onChange={setProfileArea} placeholder="Leicester"/>
     <Field label="Years of experience" value={years} onChange={setYears} keyboardType="numeric"/>
     <Field label="About your experience" value={about} onChange={setAbout} multiline placeholder="Experience, safe working practices, qualifications and tools"/>
     <Field label="When are you available?" value={availability} onChange={setAvailability} placeholder="Most weekdays, with one day's notice"/>
     <MotionPressable style={s.switchRow} onPress={()=>setAdult(v=>!v)}>
      <View style={[s.square,adult&&s.squareChecked]}>{adult?<Check size={14} color="#FFFFFF"/>:null}</View>
      <Text style={s.switchText}>I confirm I am at least 18 years old.</Text></MotionPressable>
     <MotionPressable style={s.switchRow} onPress={()=>setVisible(v=>!v)}>
      <View style={[s.square,visible&&s.squareChecked]}>{visible?<Check size={14} color="#FFFFFF"/>:null}</View>
      <Text style={s.switchText}>Show my profile to tradespeople looking for Crew members.</Text></MotionPressable>
     <Text style={s.notice}>Please do not share your full address, date of birth, right-to-work documents or identity numbers in this public profile. Tradar has not verified the experience entered here.</Text>
     <MainButton label={busy?'Saving…':visible?'Publish availability':'Save private profile'} onPress={saveProfile} disabled={busy}/>
    </View>
   </>:null}
   </>}
   <View style={s.footer}><ShieldCheck size={19} color={C.teal}/>
    <Text style={[s.muted,{flex:1}]}>Crew makes introductions, not employment offers. Hirers must check suitability, contracts, lawful pay, insurance and site safety. Use Report listing/profile to flag concerns; you can also block users.</Text>
   </View>
  </ScrollView>
 </KeyboardAvoidingView>;
}

const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},
 page:{paddingTop:14,paddingBottom:110,...toolInterface.content},
 header:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:12},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},
 title:{color:C.ink,...toolInterface.title},
 subtitle:{fontSize:12,color:C.muted,marginTop:3},
 hero:{backgroundColor:C.darkTeal,padding:22,marginBottom:22,gap:10,...toolInterface.hero},
 heroTitle:{fontSize:23,color:'#FFFFFF',fontWeight:'600',marginTop:4},
 heroText:{color:'#D7E6E1',fontSize:13,lineHeight:20,marginBottom:6},
 tabs:{flexDirection:'row',flexWrap:'wrap',gap:7,marginBottom:16},
 chip:{minHeight:44,justifyContent:'center',maxWidth:'100%',backgroundColor:'#E7EFEC',paddingHorizontal:14,paddingVertical:11,borderRadius:20,alignItems:'center'},
 chipSelected:{backgroundColor:C.darkTeal},
 chipText:{fontSize:12,fontWeight:'500',color:C.teal},
 wrap:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8,marginBottom:12},
 sectionTitle:{color:C.ink,marginBottom:14,marginTop:5,...toolInterface.section},
 card:{backgroundColor:'#FFFFFF',padding:17,marginBottom:13,gap:10,...toolInterface.panel},
 cardTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:5},
 tag:{alignSelf:'flex-start',paddingVertical:6,paddingHorizontal:11,borderRadius:20,
  overflow:'hidden',backgroundColor:C.tealTint,color:C.teal,fontWeight:'500',fontSize:11},
 cardTitle:{color:C.ink,...toolInterface.section},
 muted:{fontSize:12,color:C.muted,lineHeight:19},
 detail:{fontSize:13,lineHeight:20,color:C.ink,marginTop:3},
 pay:{color:C.teal,fontWeight:'600',fontSize:14},
 status:{color:C.teal,fontWeight:'500',fontSize:12,marginTop:7},
 field:{gap:7,marginBottom:9},
 fieldLabel:{color:C.ink,marginBottom:2,...toolInterface.label},
 input:{color:C.ink,...toolInterface.input},
 notice:{fontSize:12,lineHeight:19,color:C.muted,backgroundColor:'#F2F5F1',
  borderRadius:12,padding:12,marginBottom:5},
 action:{backgroundColor:C.teal,paddingHorizontal:15,paddingVertical:13,alignItems:'center',justifyContent:'center',marginTop:6,...toolInterface.primary},
 secondary:{backgroundColor:C.tealTint},
 actionText:{color:'#FFFFFF',textAlign:'center',...toolInterface.primaryText},
 actions:{flexDirection:'row',flexWrap:'wrap',gap:8},
 inner:{borderTopWidth:1,borderTopColor:C.line,paddingTop:14,marginTop:7,gap:7},
 link:{flexDirection:'row',alignItems:'center',gap:7,marginBottom:17},
 linkText:{fontSize:13,fontWeight:'600',color:C.teal},
 bubble:{backgroundColor:C.soft,borderRadius:15,padding:13,marginBottom:8,alignSelf:'flex-start',maxWidth:'91%'},
 myBubble:{backgroundColor:C.teal,alignSelf:'flex-end'},
 time:{fontSize:10,marginTop:6},
 square:{height:21,width:21,borderRadius:6,borderWidth:1.5,borderColor:C.teal,alignItems:'center',justifyContent:'center'},
 squareChecked:{backgroundColor:C.teal},
 switchRow:{flexDirection:'row',alignItems:'center',gap:12,marginVertical:5,paddingVertical:4},
 switchText:{fontSize:13,lineHeight:20,color:C.ink,flex:1},
 footer:{marginTop:24,padding:16,backgroundColor:'#E8EEEA',borderRadius:19,flexDirection:'row',gap:10}
});
