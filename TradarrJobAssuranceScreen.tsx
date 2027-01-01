import {toolInterface} from './ToolInterface';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,AppState,Linking,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,ArrowRight,BriefcaseBusiness,CalendarCheck,CheckCircle2,Clock3,
 ClipboardCheck,FileImage,MessageSquare,RefreshCw,Send,ShieldCheck,UploadCloud,XCircle} from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import {supabase} from './lib/supabase';
import {decodeChatPhotoBase64,detectChatPhotoMime} from './lib/chatPhoto';
import {MotionPressable} from './Motion';
import {theme} from './theme';
import {scopeDraft,scopeImpact,handoverDraft} from './lib/jobAssuranceIntelligence.mjs';
import {jobAssuranceRepository} from './lib/jobAssuranceRepo.mjs';
import {createLatestRequest,createSingleFlight} from './lib/confirmedWrite.mjs';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {withRequestDeadline} from './lib/requestDeadline.mjs';

type Role='customer'|'tradesperson';
type Job={id:string;customer_id:string;accepted_tradesperson_id:string;trade:string;issue:string;status:string;created_at:string};
type Scope={id:string;job_id:string;customer_id:string;tradesperson_id:string;title:string;details:string;
 amount_delta_pence:number;extra_minutes:number;status:string;customer_note:string|null;created_at:string};
type Handover={id:string;job_id:string;customer_id:string;tradesperson_id:string;work_summary:string;
 tested_where_applicable:boolean;site_left_tidy:boolean;customer_briefed:boolean;outstanding_items:string;
 aftercare_notes:string;photo_paths:string[];status:string;created_at:string};
type Aftercare={id:string;handover_id:string;author_id:string;body:string;created_at:string};
const C=theme.colors;
const money=(value:number)=>!Number.isFinite(value)?'Price unavailable':((value<0?'−':value>0?'+':'')+'£'+
 (Math.abs(Number(value)||0)/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2}));
const nice=(value:string)=>String(value||'').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const date=(value:string)=>value?new Date(value).toLocaleString('en-GB',{
 day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—';
type InputProps={value:string;onChange:(v:string)=>void;placeholder:string;
 multiline?:boolean;height?:number;maxLength?:number};
function Input({value,onChange,placeholder,multiline=false,height=52,maxLength=1600}:InputProps){
 return <TextInput value={value} onChangeText={onChange} placeholder={placeholder}
   multiline={multiline} maxLength={maxLength} textAlignVertical={multiline?'top':'center'}
   placeholderTextColor={C.muted} style={[s.input,{minHeight:height}]}/>;
}
type ActionProps={label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean;busy?:boolean};
function Action({label,onPress,disabled=false,secondary=false,busy=false}:ActionProps){
 return <MotionPressable onPress={onPress} disabled={disabled||busy}
  style={[s.action,secondary&&s.secondary,(disabled||busy)&&{opacity:.5}]}
  accessibilityRole="button" accessibilityLabel={label}>
  <Text style={[s.actionText,secondary&&s.secondaryText]}>{label}</Text>
  <ArrowRight size={16} color={secondary?C.teal:'#FFFFFF'}/>
 </MotionPressable>;
}
export default function TradarrJobAssuranceScreen({role,onBack}:{role:Role;onBack:()=>void}){
 const isTrade=role==='tradesperson';
 const [uid,setUid]=useState('');
 const [jobs,setJobs]=useState<Job[]>([]);
 const [scopes,setScopes]=useState<Scope[]>([]);
 const [handovers,setHandovers]=useState<Handover[]>([]);
 const [updates,setUpdates]=useState<Aftercare[]>([]);
 const [selected,setSelected]=useState('');
 const [tab,setTab]=useState<'scope'|'handover'>('scope');
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [scopeTitle,setScopeTitle]=useState('');
 const [scopeDetails,setScopeDetails]=useState('');
 const [amount,setAmount]=useState('0.00');
 const [extraMinutes,setExtraMinutes]=useState('0');
 const [decisionNote,setDecisionNote]=useState('');
 const [summary,setSummary]=useState('');
 const [tested,setTested]=useState(false);
 const [tidy,setTidy]=useState(false);
 const [briefed,setBriefed]=useState(false);
 const [outstanding,setOutstanding]=useState('');
 const [aftercare,setAftercare]=useState('');
 const [photos,setPhotos]=useState<ImagePicker.ImagePickerAsset[]>([]);
 const [reply,setReply]=useState('');
 const [handoverNote,setHandoverNote]=useState('');
 const latest=useRef(createLatestRequest()).current;
 const flight=useRef(createSingleFlight()).current;
 const context=useRef({uid:'',jobId:'',role});
 const [ready,setReady]=useState(false);
 const [truncated,setTruncated]=useState(false);
 const clearDrafts=useCallback(()=>{
  setScopeTitle('');setScopeDetails('');setAmount('0.00');setExtraMinutes('0');setDecisionNote('');
  setSummary('');setTested(false);setTidy(false);setBriefed(false);setOutstanding('');setAftercare('');setPhotos([]);setReply('');setHandoverNote('');
 },[]);
 const reset=useCallback((nextUid:string,nextRole:Role)=>{
  latest.invalidate();context.current={uid:nextUid,jobId:'',role:nextRole};
  setUid(nextUid);setJobs([]);setSelected('');setScopes([]);setHandovers([]);setUpdates([]);setReady(false);clearDrafts();
 },[clearDrafts,latest]);
 const load=useCallback(async()=>{
  const stillLatest=latest.start();
  const request=<T,>(fn:()=>PromiseLike<T>)=>withRequestDeadline(fn,12000,'Job records could not be checked. Please reconnect.');
  try{
   const {data:{user},error:authError}=await request(()=>supabase.auth.getUser());
   if(!stillLatest())return;
   if(authError||!user)throw authError||new Error('Sign in to see your job assurance records.');
   if(context.current.uid!==user.id||context.current.role!==role){
    context.current={uid:user.id,jobId:'',role};clearDrafts();setUid(user.id);setSelected('');setJobs([]);setScopes([]);setHandovers([]);setUpdates([]);setReady(false);
   }
   const yours=await request(()=>supabase.from('jobs')
    .select('id,customer_id,accepted_tradesperson_id,trade,issue,status,created_at')
    .eq(isTrade?'accepted_tradesperson_id':'customer_id',user.id)
    .not('accepted_tradesperson_id','is',null).order('created_at',{ascending:false}).limit(101));
   if(!stillLatest())return;
   if(yours.error)throw yours.error;
   const all=(yours.data||[]) as Job[];
   const selectedJob=all.find(j=>j.id===context.current.jobId)||all[0];
   if(context.current.jobId!==selectedJob?.id){clearDrafts();setReady(false);setScopes([]);setHandovers([]);setUpdates([]);}
   context.current.jobId=selectedJob?.id||'';setSelected(context.current.jobId);setJobs(all.slice(0,100));
   let limited=all.length>100;
   if(selectedJob){
    const owner=isTrade?'tradesperson_id':'customer_id';
    const [scopeResult,handoverResult]=await Promise.all([
     request(()=>supabase.from('tradarr_scope_changes').select('*').eq('job_id',selectedJob.id).eq(owner,user.id).order('created_at',{ascending:false}).limit(301)),
     request(()=>supabase.from('tradarr_job_handovers').select('*').eq('job_id',selectedJob.id).eq(owner,user.id).maybeSingle())
    ]);
    if(!stillLatest())return;
    if(scopeResult.error||handoverResult.error)throw scopeResult.error||handoverResult.error;
    const scopeRows=(scopeResult.data||[]) as Scope[],record=handoverResult.data as Handover|null;
    const thread=record?await request(()=>supabase.from('tradarr_handover_updates').select('*').eq('handover_id',record.id).order('created_at',{ascending:false}).limit(301)):null;
    if(!stillLatest())return;
    if(thread?.error)throw thread.error;
    const messages=(thread?.data||[]) as Aftercare[];
    limited=limited||scopeRows.length>300||messages.length>300;
    setScopes(scopeRows.slice(0,300));setHandovers(record?[record]:[]);setUpdates(messages.slice(0,300).reverse());
   }else{setScopes([]);setHandovers([]);setUpdates([]);}
   setTruncated(limited);setReady(true);setError('');
  }catch(e:any){if(stillLatest()){setReady(false);setError(e?.message||'Could not load your job records.');}}
  finally{if(stillLatest())setLoading(false);}
 },[role,isTrade,latest,clearDrafts]);
 useEffect(()=>{
  reset('',role);setLoading(true);void load();
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
   const next=session?.user?.id||'';
   if(context.current.uid!==next){reset(next,role);setLoading(true);setTimeout(()=>{void load()},0);}
  });
  const timer=setInterval(()=>{if(AppState.currentState==='active'&&!flight.busy())void load();},45000);
  return()=>{latest.invalidate();subscription.unsubscribe();clearInterval(timer);};
 },[load,reset,role,latest,flight]);
 useWorkspaceRefresh(uid,'job-assurance-'+role,load,busy,true);
 const current=jobs.find(j=>j.id===selected)||null;
 const jobScopes=useMemo(()=>scopes.filter(s=>s.job_id===selected),[scopes,selected]);
 const impact=useMemo(()=>scopeImpact(jobScopes),[jobScopes]);
 const handover=handovers.find(h=>h.job_id===selected)||null;
 const aftercareUpdates=updates.filter(u=>u.handover_id===handover?.id);
 const pending=jobScopes.find(x=>x.status==='pending');
 const sameContext=(snapshot:{uid:string;jobId:string;role:Role})=>snapshot.uid===context.current.uid&&snapshot.jobId===context.current.jobId&&snapshot.role===context.current.role;
 const capture=()=>({...context.current});
 const selectJob=(id:string)=>{
  if(flight.busy()||id===selected)return;
  const choose=()=>{latest.invalidate();context.current.jobId=id;clearDrafts();setSelected(id);setScopes([]);setHandovers([]);setUpdates([]);setReady(false);setError('');setLoading(true);void load();};
  const dirty=!!(scopeTitle||scopeDetails||amount!=='0.00'||extraMinutes!=='0'||summary||outstanding||aftercare||photos.length||tested||tidy||briefed||reply||decisionNote||handoverNote);
  if(dirty)Alert.alert('Switch jobs?','Your unsent draft belongs to this job. Discard it and switch?', [{text:'Stay',style:'cancel'},{text:'Discard and switch',style:'destructive',onPress:choose}]);
  else choose();
 };
 const execute=async(snapshot:ReturnType<typeof capture>,fn:()=>Promise<unknown>,success:string,clear:()=>void)=>{
  if(!sameContext(snapshot)||!ready)return;
  const release=flight.start();if(!release)return;setBusy(true);setError('');
  try{
   await fn();
   if(sameContext(snapshot)){clear();Alert.alert('Saved',success);void load();}
  }catch(e:any){if(sameContext(snapshot))setError(e?.message||'Could not confirm the save. Refresh and retry the same draft.');}
  finally{release();setBusy(false);}
 };
 const repo=()=>jobAssuranceRepository(supabase,localStorage,role,uid);
 const submitScope=()=>{
  if(!current||!isTrade||busy||!ready)return;
  let draft;try{draft=scopeDraft({title:scopeTitle,details:scopeDetails,amount,minutes:extraMinutes});}catch(e:any){setError(e.message);return;}
  const snapshot=capture();
  Alert.alert('Send for customer approval?',draft.title+' · '+money(draft.amount_delta_pence)+' · +'+draft.extra_minutes+' minutes. No invoice or quote is changed automatically.',
   [{text:'Cancel',style:'cancel'},{text:'Send proposal',onPress:()=>{void execute(snapshot,()=>repo().propose(current,draft),'The change is waiting for your customer to approve or decline.',()=>{setScopeTitle('');setScopeDetails('');setAmount('0.00');setExtraMinutes('0');});}}]);
 };
 const decideScope=(proposal:Scope,status:'approved'|'declined'|'withdrawn')=>{
  if(!current||!ready)return;const snapshot=capture(),note=decisionNote.trim();
  Alert.alert(status==='approved'?'Approve this change?':status==='declined'?'Decline this change?':'Withdraw this proposal?',
   proposal.title+' · '+money(proposal.amount_delta_pence)+' · +'+proposal.extra_minutes+' minutes.',
   [{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>{void execute(snapshot,()=>repo().decide(current,proposal,status,note),'Your scope change decision has been recorded.',()=>setDecisionNote(''));}}]);
 };
 const pickPhotos=async()=>{
  if(busy||!ready)return;const snapshot=capture();
  try{
   const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:true,selectionLimit:3,base64:true,quality:0.72});
   if(sameContext(snapshot)&&!result.canceled&&result.assets?.length){
    if(result.assets.length>3)throw Error('Choose up to three photos.');
    for(const asset of result.assets){if(!asset.base64)throw Error('One photo could not be read. Select it again.');detectChatPhotoMime(asset.base64);const bytes=decodeChatPhotoBase64(asset.base64);if(!bytes.length||bytes.length>4*1024*1024)throw Error('Each handover photo must be 4 MB or smaller.');}
    setPhotos(result.assets);
   }
  }catch(e:any){if(sameContext(snapshot))setError(e.message||'Could not choose photos.');}
 };
 const sendHandover=()=>{
  if(!current||!isTrade||busy||!ready)return;
  let draft,files;try{
   draft=handoverDraft({summary,tested,tidy,briefed,outstanding,aftercare});
   files=photos.map(asset=>{if(!asset.base64)throw Error('One photo could not be read.');return {mime:detectChatPhotoMime(asset.base64),bytes:decodeChatPhotoBase64(asset.base64)};});
  }catch(e:any){setError(e.message);return;}
  const snapshot=capture(),unconfirmed=[!tested?'testing':null,!tidy?'site tidy':null,!briefed?'customer briefing':null].filter(Boolean);
  Alert.alert('Send completion handover?',photos.length+' private photos. '+(unconfirmed.length?'Not confirmed: '+unconfirmed.join(', ')+'. ':'')+(outstanding.trim()?'Outstanding items recorded. ':'No outstanding items specified. ')+'It cannot be edited after sending.',
   [{text:'Cancel',style:'cancel'},{text:'Send handover',onPress:()=>{void execute(snapshot,()=>repo().submit(current,draft,files),'The completed-work record is available to your customer.',clearDrafts);}}]);
 };
 const respondHandover=(status:'acknowledged'|'followup_requested')=>{
  if(!current||!handover||busy||!ready)return;const note=handoverNote.trim(),snapshot=capture();
  if((status==='followup_requested'&&note.length<10)||note.length===1||note.length>1600){setError(status==='followup_requested'?'Explain the follow-up request in at least ten characters.':'Leave the note blank or enter at least two characters.');return;}
  Alert.alert(status==='acknowledged'?'Acknowledge receipt?':'Request follow-up?',status==='acknowledged'?'This confirms receiving the record only; your statutory rights are unaffected.':'Your written concern will be sent to the tradesperson and saved with this job.',
   [{text:'Cancel',style:'cancel'},{text:'Confirm',onPress:()=>{void execute(snapshot,()=>repo().respond(current,handover,status,note),'Your handover response has been saved.',()=>setHandoverNote(''));}}]);
 };
 const sendReply=()=>{
  const body=reply.trim();if(!current||!handover||busy||!ready||body.length<2)return;
  void execute(capture(),()=>repo().message(current,handover,body),'Your message is now in the aftercare conversation.',()=>setReply(''));
 };
 const openPhoto=async(path:string)=>{
  if(!current||!handover||!ready)return;const snapshot=capture();
  try{const url=await repo().photo(current,handover,path);if(sameContext(snapshot))await Linking.openURL(url);}
  catch(e:any){if(sameContext(snapshot))Alert.alert('Photo unavailable',e?.message||'Check your connection and try again.');}
 };
 return <View style={s.root}>
  <View style={s.top}>
   <MotionPressable onPress={onBack} style={s.back} accessibilityRole="button" accessibilityLabel="Back to jobs">
    <ArrowLeft size={21} color={C.ink}/>
   </MotionPressable>
   <View style={{flex:1}}><Text style={s.overline}>TRADAR / JOB ASSURANCE</Text>
    <Text style={s.heading}>ScopeGuard & FinishProof</Text></View>
   <MotionPressable onPress={()=>{void load()}} style={s.back} accessibilityRole="button" accessibilityLabel="Refresh assurance records">
    <RefreshCw size={19} color={C.teal}/>
   </MotionPressable>
  </View>
  <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
   <Text style={s.intro}>{isTrade?'Propose extras clearly, then hand over your completed work professionally.':
    'Approve job changes and keep your completed work and aftercare in one place.'}</Text>
   <View style={s.tabs}>
    {([{id:'scope',label:'ScopeGuard',Icon:ShieldCheck},{id:'handover',label:'FinishProof',Icon:ClipboardCheck}] as const)
     .map(x=><MotionPressable key={x.id} onPress={()=>setTab(x.id)}
      style={[s.tab,tab===x.id&&s.tabOn]} accessibilityRole="tab"
      accessibilityState={{selected:tab===x.id}}>
      <x.Icon size={21} color={tab===x.id?C.teal:C.muted}/>
      <Text style={[s.tabText,tab===x.id&&s.tabTextOn]}>{x.label}</Text>
     </MotionPressable>)}
   </View>
   {error?<View style={s.error}><Text style={s.errorText}>{error}</Text>
    <Action busy={busy} label="Try refreshing" secondary onPress={()=>{void load()}}/></View>:null}
   {loading?<ActivityIndicator style={{marginTop:36}} size="large" color={C.teal}/>:
    jobs.length===0?<View style={s.empty}><BriefcaseBusiness size={33} color={C.teal}/>
      <Text style={s.cardTitle}>No assigned jobs yet</Text>
      <Text style={s.muted}>{isTrade?'Once a customer assigns you a job, you can protect extra work and send a handover here.':
       'Once a tradesperson accepts your job, you can approve changes and review the final handover.'}</Text>
     </View>:<>
    <Text style={s.label}>SELECT AN ASSIGNED STANDARD JOB</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.jobRow}>
      {jobs.map(job=><MotionPressable key={job.id} onPress={()=>selectJob(job.id)} disabled={busy}
       style={[s.jobChip,selected===job.id&&s.jobChipOn]} accessibilityRole="button"
       accessibilityLabel={'Select '+job.trade+' job'}>
        <Text style={[s.jobName,selected===job.id&&s.jobNameOn]} numberOfLines={1}>{job.trade} · {job.issue.slice(0,26)}</Text>
        <Text style={[s.jobStatus,selected===job.id&&s.jobStatusOn]}>{nice(job.status)}</Text>
       </MotionPressable>)}
    </ScrollView>
    {current?<View style={s.jobHead}>
     <Text style={s.overline}>REAL JOB · {nice(current.status)}</Text>
     <Text style={s.cardTitle}>{current.issue.split(' — ')[0]}</Text>
     <Text style={s.muted}>Started {date(current.created_at)} · {current.id.slice(0,8)}</Text>
    </View>:null}
    {!ready?<View style={s.notice}><Text style={s.muted}>Records could not be verified. Refresh before sending or deciding anything.</Text></View>:null}
    {truncated?<Text style={s.muted}>Showing recent records only; totals may be incomplete.</Text>:null}
    {tab==='scope'?<>
     <View style={s.sectionHeader}><ShieldCheck size={22} color={C.teal}/>
      <Text style={s.sectionTitle}>Written changes and costs</Text></View>
     <Text style={s.muted}>A proposal captures the extra work, price difference and time. The original quote and invoice are not changed automatically.</Text>
     {jobScopes.length>0?<View style={s.card}><Text style={s.cardTitle}>Change summary</Text>
      <Text style={s.label}>{truncated?'RECENT APPROVED CHANGES':'APPROVED CHANGES'} · {impact.approved}</Text>
      <View style={s.metrics}><Text style={s.money}>{money(impact.approvedPence)}</Text><Text style={s.minutes}>+{impact.approvedMinutes} min</Text></View>
      {impact.pending>0?<Text style={s.body}>Awaiting approval: {money(impact.pendingPence)} · +{impact.pendingMinutes} min (not included above)</Text>:null}
      {impact.review>0?<Text style={s.errorText}>Some records contain invalid values and are excluded.</Text>:null}
      <Text style={s.muted}>These are written changes only, not an updated invoice or payment balance.</Text></View>:null}
     {isTrade&&current&&['accepted','en_route','arrived','in_progress'].includes(current.status)&&!pending?
      <View style={s.card}>
       <Text style={s.cardTitle}>Propose a change</Text>
       <Text style={s.label}>WHAT NEEDS CHANGING?</Text>
       <Input value={scopeTitle} onChange={setScopeTitle} placeholder="e.g. Replace additional damaged pipe" maxLength={140}/>
       <Text style={s.label}>WHAT WORK IS INVOLVED?</Text>
       <Input value={scopeDetails} onChange={setScopeDetails} multiline height={92}
        placeholder="Explain the extra work and why it is needed…" />
       <Text style={s.label}>PRICE DIFFERENCE IN £ (NEGATIVE FOR SAVINGS)</Text>
       <Input value={amount} onChange={setAmount} placeholder="0.00" maxLength={16}/>
       <Text style={s.label}>ADDITIONAL MINUTES</Text>
       <Input value={extraMinutes} onChange={setExtraMinutes} placeholder="0" maxLength={5}/>
       <Action busy={busy||!ready} label="Send for customer approval" onPress={submitScope}/>
      </View>:null}
     {isTrade&&!!pending?<View style={s.notice}><Clock3 color={C.teal} size={19}/>
      <Text style={s.muted}>One change is awaiting customer approval. Wait for a decision or withdraw that proposal before creating another.</Text></View>:null}
     {jobScopes.length?jobScopes.map(item=><View key={item.id} style={s.card}>
      <View style={s.cardTop}><Text style={s.overline}>{date(item.created_at)}</Text>
       <Text style={s.statusBadge}>{nice(item.status)}</Text></View>
      <Text style={s.cardTitle}>{item.title}</Text><Text style={s.body}>{item.details}</Text>
      <View style={s.metrics}><Text style={s.money}>{money(item.amount_delta_pence)}</Text>
       <Text style={s.minutes}>+{item.extra_minutes} minutes</Text></View>
      {item.customer_note?<Text style={s.muted}>Customer note: {item.customer_note}</Text>:null}
      {item.status==='pending'&&!isTrade&&item.customer_id===uid?<>
       <Text style={s.label}>OPTIONAL MESSAGE TO THE TRADER</Text>
       <Input value={decisionNote} onChange={setDecisionNote} placeholder="Your response (optional)" maxLength={800}/>
       <View style={s.twoActions}><Action busy={busy||!ready} label="Decline" secondary onPress={()=>decideScope(item,'declined')}/>
        <Action busy={busy||!ready} label="Approve" onPress={()=>decideScope(item,'approved')}/></View>
      </>:null}
      {item.status==='pending'&&isTrade&&item.tradesperson_id===uid?
       <Action busy={busy||!ready} label="Withdraw proposal" secondary onPress={()=>decideScope(item,'withdrawn')}/>:null}
     </View>):<View style={s.empty}><ShieldCheck size={29} color={C.teal}/>
      <Text style={s.cardTitle}>No scope changes yet</Text><Text style={s.muted}>If the work needs to change, a written proposal will be saved here.</Text></View>}
    </>:<>
     <View style={s.sectionHeader}><ClipboardCheck color={C.teal} size={22}/>
      <Text style={s.sectionTitle}>Completed-work handover</Text></View>
     <Text style={s.muted}>A factual job record, private photos and a place to ask questions. Acknowledging receipt does not waive consumer rights.</Text>
     {!handover&&current?.status!=='completed'?<View style={s.empty}>
      <Clock3 size={29} color={C.teal}/><Text style={s.cardTitle}>Not yet available</Text>
      <Text style={s.muted}>The assigned trader can create the handover after marking the job completed.</Text></View>:null}
     {!handover&&current?.status==='completed'&&isTrade?<View style={s.card}>
      <Text style={s.cardTitle}>Prepare your handover</Text>
      <Text style={s.label}>WORK ACTUALLY COMPLETED</Text>
      <Input value={summary} onChange={setSummary} multiline height={108}
       placeholder="Describe materials, repairs and checks performed…" maxLength={2400}/>
      <Text style={s.label}>FACTUAL HANDOVER CHECKLIST</Text>
      {([{label:'Tested where applicable',v:tested,onChange:setTested},
         {label:'Left the work area tidy',v:tidy,onChange:setTidy},
         {label:'Explained maintenance or operation',v:briefed,onChange:setBriefed}])
       .map(x=><MotionPressable key={x.label} style={s.check} onPress={()=>x.onChange(!x.v)}
        accessibilityRole="checkbox" accessibilityState={{checked:x.v}}>
        {x.v?<CheckCircle2 size={20} color={C.teal}/>:<View style={s.unchecked}/>}
        <Text style={s.body}>{x.label}</Text></MotionPressable>)}
      <Text style={s.label}>OUTSTANDING ITEMS OR LIMITATIONS</Text>
      <Input value={outstanding} onChange={setOutstanding} multiline height={80} maxLength={1200}
       placeholder="Anything unfinished, awaiting parts or excluded…"/>
      <Text style={s.label}>AFTERCARE / MAINTENANCE ADVICE</Text>
      <Input value={aftercare} onChange={setAftercare} multiline height={80} maxLength={1600}
       placeholder="Care instructions and factual warranty terms if agreed…"/>
      <MotionPressable onPress={()=>{void pickPhotos()}} style={s.photoButton}
       accessibilityRole="button" accessibilityLabel="Choose up to three handover photos">
       <UploadCloud size={22} color={C.teal}/><Text style={s.photoText}>{photos.length?
       photos.length+' private photo(s) selected':'Attach up to 3 private photos (4 MB each)'}</Text>
      </MotionPressable>
      <Text style={s.muted}>Photos are private to the job participants, not published on your profile.</Text>
      <Action busy={busy||!ready} label="Send handover to customer" onPress={sendHandover}/>
     </View>:null}
     {!handover&&current?.status==='completed'&&!isTrade?<View style={s.empty}>
      <ClipboardCheck size={29} color={C.teal}/><Text style={s.cardTitle}>Waiting for a handover</Text>
      <Text style={s.muted}>The tradesperson has marked this job completed but has not sent a handover yet.</Text>
     </View>:null}
     {handover?<View style={s.card}>
      <View style={s.cardTop}><Text style={s.overline}>SENT {date(handover.created_at)}</Text>
       <Text style={s.statusBadge}>{nice(handover.status)}</Text></View>
      <Text style={s.cardTitle}>Work completed</Text><Text style={s.body}>{handover.work_summary}</Text>
      <View style={s.checks}>
       {([['Testing recorded',handover.tested_where_applicable],['Left tidy',handover.site_left_tidy],
         ['Customer briefed',handover.customer_briefed]] as const).map(([name,done])=>
        <Text style={s.checkSummary} key={name}>{done?'✓':'○'} {name}: {done?'Reported yes':'Not confirmed'}</Text>)}
      </View>
      <Text style={s.label}>OUTSTANDING ITEMS</Text><Text style={s.body}>{handover.outstanding_items||'None specified by the tradesperson.'}</Text>
      <Text style={s.label}>AFTERCARE</Text><Text style={s.body}>{handover.aftercare_notes||'No additional guidance recorded.'}</Text>
      {(handover.photo_paths||[]).map((path,i)=><Action busy={busy||!ready} key={path} label={'Open private photo '+(i+1)}
       secondary onPress={()=>{void openPhoto(path)}}/>)}
      {!isTrade&&handover.customer_id===uid&&handover.status!=='acknowledged'?<>
       <Text style={s.label}>NOTE FOR THE TRADESPERSON (REQUIRED FOR FOLLOW-UP)</Text>
       <Input value={handoverNote} onChange={setHandoverNote} multiline height={84}
        placeholder="Describe an issue or anything you want to clarify…"/>
       {handover.status==='awaiting_customer'?
        <Action busy={busy||!ready} label="Request follow-up" secondary onPress={()=>respondHandover('followup_requested')}/>:null}
       <Action busy={busy||!ready} label="Acknowledge receipt (rights unaffected)" onPress={()=>respondHandover('acknowledged')}/>
      </>:null}
      <View style={s.divider}/>
      <Text style={s.cardTitle}>Aftercare conversation</Text>
      {aftercareUpdates.length?aftercareUpdates.map(u=><View key={u.id} style={[s.message,u.author_id===uid&&s.ownMessage]}>
       <Text style={s.messageMeta}>{u.author_id===uid?'You':'Other participant'} · {date(u.created_at)}</Text>
       <Text style={s.body}>{u.body}</Text></View>):<Text style={s.muted}>No messages yet. Keep follow-up questions with this completed job.</Text>}
      <Text style={s.label}>WRITE AN AFTERCARE MESSAGE</Text>
      <Input value={reply} onChange={setReply} multiline height={85}
       placeholder="Ask or answer a question about the completed work…"/>
      <Action busy={busy||!ready} label="Send aftercare message" onPress={sendReply} disabled={reply.trim().length<2}/>
      <Text style={s.disclaimer}>This record is supplied by the tradesperson, not an independent inspection or statutory certificate. It does not replace consumer rights.</Text>
     </View>:null}
    </>}
    </>}
  </ScrollView>
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},
 top:{flexDirection:'row',alignItems:'center',backgroundColor:C.customerBackground,...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 overline:{color:C.teal,...toolInterface.kicker},
 heading:{color:C.ink,...toolInterface.title},
 page:{padding:16,paddingTop:2,paddingBottom:82,gap:14,...toolInterface.content},
 intro:{fontSize:13,lineHeight:20,color:C.muted},
 tabs:{flexDirection:'row',gap:10,marginTop:5},
 tab:{flex:1,borderWidth:1,borderColor:'#DFEAE1',backgroundColor:'#FFFFFF',borderRadius:17,padding:14,alignItems:'center',gap:7},
 tabOn:{backgroundColor:'#EBF6EE',borderColor:'#8BBE9E'},
 tabText:{fontSize:13,fontWeight:'600',color:C.muted},tabTextOn:{color:C.teal},
 sectionHeader:{flexDirection:'row',alignItems:'center',gap:10,marginTop:12},
 sectionTitle:{color:C.ink,...toolInterface.section},
 label:{letterSpacing:0.7,color:C.teal,marginTop:7,...toolInterface.label},
 jobRow:{gap:8,paddingVertical:4},
 jobChip:{paddingHorizontal:13,paddingVertical:11,minWidth:170,maxWidth:235,borderWidth:1,borderColor:'#E1E9E2',borderRadius:14,backgroundColor:'#FFFFFF',gap:5},
 jobChipOn:{borderColor:'#79B397',backgroundColor:'#EAF4EC'},
 jobName:{fontSize:12,fontWeight:'600',color:C.ink},jobNameOn:{color:C.teal},
 jobStatus:{fontSize:10,color:C.muted},jobStatusOn:{color:C.teal},
 jobHead:{padding:16,backgroundColor:'#EBF4ED',borderRadius:17,gap:5},
 card:{padding:17,backgroundColor:'#FFFFFF',gap:13,...toolInterface.panel},
 cardTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},
 cardTitle:{color:C.ink,...toolInterface.section},
 body:{fontSize:12,lineHeight:19,color:C.ink},
 muted:{fontSize:11,lineHeight:17,color:C.muted},
 statusBadge:{fontSize:10,fontWeight:'500',color:C.teal,backgroundColor:'#E7F4E9',borderRadius:12,overflow:'hidden',paddingHorizontal:10,paddingVertical:6},
 input:{borderColor:'#D4E3D9',borderWidth:1.1,borderRadius:13,paddingHorizontal:14,paddingVertical:12,fontSize:14,color:C.ink,backgroundColor:'#FCFEFC'},
 action:{paddingHorizontal:15,paddingVertical:14,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:10,backgroundColor:C.teal,flex:1,...toolInterface.primary},
 secondary:{backgroundColor:'#EEF5EF',borderWidth:1,borderColor:'#C6E0D1'},
 actionText:{color:'#FFFFFF',flexShrink:1,textAlign:'center',...toolInterface.primaryText},
 secondaryText:{color:C.teal},
 metrics:{flexDirection:'row',gap:11,alignItems:'center',flexWrap:'wrap'},
 money:{fontFamily:theme.font.numeric,fontSize:21,fontWeight:'600',color:C.teal},
 minutes:{fontSize:12,color:C.muted,fontWeight:'600'},
 twoActions:{flexDirection:'row',gap:10},
 error:{padding:13,borderRadius:13,backgroundColor:'#FFF0E5',gap:9},
 errorText:{color:'#9F5540',fontSize:12,lineHeight:18,fontWeight:'600'},
 empty:{padding:24,backgroundColor:'#FFFFFF',alignItems:'center',gap:11,...toolInterface.panel},
 notice:{flexDirection:'row',gap:11,alignItems:'center',padding:15,backgroundColor:'#FFF8E8',borderRadius:13},
 check:{flexDirection:'row',gap:11,alignItems:'center',backgroundColor:'#F7FAF7',padding:12,borderRadius:11},
 unchecked:{height:20,width:20,borderWidth:1.5,borderColor:'#9AB5A4',borderRadius:10},
 checks:{gap:6,backgroundColor:'#F2F8F3',padding:12,borderRadius:12},
 checkSummary:{fontSize:11,color:C.teal,fontWeight:'500'},
 photoButton:{backgroundColor:'#EFF7F0',padding:15,borderRadius:13,borderWidth:1,borderColor:'#C6E2CF',flexDirection:'row',alignItems:'center',gap:11},
 photoText:{flex:1,fontWeight:'600',fontSize:12,color:C.teal},
 divider:{borderTopWidth:1,borderColor:'#E6EDE7',marginTop:5},
 message:{borderRadius:13,padding:13,backgroundColor:'#F4F6F4',gap:5},
 ownMessage:{backgroundColor:'#E8F4EC'},
 messageMeta:{fontSize:10,color:C.teal,fontWeight:'500'},
 disclaimer:{fontSize:10,lineHeight:16,color:C.muted}
});
