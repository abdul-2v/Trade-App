import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,StyleSheet,Text,TextInput,View} from 'react-native';
import {Clock3,ChevronDown,ChevronRight,Send} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {watchWorkspace} from './lib/workspaceSync';
import {ukSlotToISO,formatUKDateTime} from './lib/scheduling';
import {offsetDay} from './lib/jobsWorkspace.mjs';
import {forecastFinish,impactedVisits,priceVariation,pounds,variationNote,parseTimingUpdate} from './lib/jobPlanning.mjs';
import {confirmedWrite,makeClientWriteId} from './lib/confirmedWrite.mjs';

export type PrivateCalendarJob={id:string;title:string;customer_name:string|null;address:string|null;starts_at:string;ends_at:string;status:string};
export function usePrivateJobsCalendar(owner:string|null,day:string,upcoming:boolean,enabled:boolean){
 const [record,setRecord]=useState<{key:string;rows:PrivateCalendarJob[];error:string}|null>(null);
 const [reload,setReload]=useState(0);
 const key=[owner,upcoming?'upcoming':day].join(':');
 useEffect(()=>{
  if(!owner||!enabled)return;
  const load=async(active:()=>boolean)=>{
   try{
    const start=ukSlotToISO(day,'00:00'),end=ukSlotToISO(offsetDay(day,1),'00:00');
    if(!start||!end)throw Error('Invalid calendar date');
    let query=supabase.from('trade_appointments').select('id,title,customer_name,address,starts_at,ends_at,status')
    .eq('tradesperson_id',owner).is('job_id',null).is('grid_request_id',null);
    query=upcoming?query.eq('status','scheduled').gte('ends_at',new Date().toISOString()):
      query.in('status',['scheduled','completed']).lt('starts_at',end).gt('ends_at',start);
    const {data,error}=await query.order('starts_at').order('id').limit(400);
    if(error)throw error;
    if(active())setRecord({key,rows:(data||[]) as PrivateCalendarJob[],error:(data||[]).length===400?'Showing first 400 bookings. Choose a date for the full day.':''});
   }catch{if(active())setRecord(old=>({key,rows:old?.key===key?old.rows:[],error:'Private bookings could not be refreshed.'}));}
  };
  let alive=true,sequence=0;const refresh=(active:()=>boolean)=>{const request=++sequence;return load(()=>alive&&active()&&request===sequence)};void refresh(()=>true);
  const stop=watchWorkspace(owner,refresh,{appointments:true});
  return()=>{alive=false;stop()};
 },[owner,day,upcoming,enabled,reload,key]);
 return {rows:record?.key===key?record.rows:[],error:record?.key===key?record.error:'',loading:!!owner&&enabled&&record?.key!==key,retry:()=>setReload(v=>v+1)};
}

// The same delivered timing message is the durable forecast record. Only the
// owner's sent messages are read; no changes to the confirmed appointment.
export function useJobTimingForecasts(owner:string|null,enabled:boolean){
 const [record,setRecord]=useState<{owner:string;items:{key:string;finish:string}[]}|null>(null);
 useEffect(()=>{
  if(!owner||!enabled)return;
  let alive=true,busy=false;
  const refresh=async()=>{
   if(busy||!alive)return;busy=true;
   try{
    const {data,error}=await supabase.from('messages').select('body,created_at').eq('sender_id',owner)
     .like('body','Job timing update · Ref %').gte('created_at',new Date(Date.now()-2*86400000).toISOString())
     .order('created_at',{ascending:false}).order('id',{ascending:false}).limit(200);
    if(!error&&alive){
     const seen=new Map<string,{key:string;finish:string}>();
     for(const row of data||[]){const f=parseTimingUpdate(row.body);if(f){const key=f.source+':'+f.jobId;if(!seen.has(key))seen.set(key,{key,finish:f.finish});}}
     setRecord({owner,items:[...seen.values()]});
    }
   }finally{busy=false;}
  };
  const stop=watchWorkspace(owner,async()=>{await refresh()},{appointments:true});
  void refresh().catch(()=>{});const timer=setInterval(()=>void refresh().catch(()=>{}),10000);
  return()=>{alive=false;clearInterval(timer);stop()};
 },[owner,enabled]);
 return record?.owner===owner?record.items:[];
}
type Visit={id:string;title:string;job_id:string|null;starts_at:string;ends_at:string;status:string};
type Message={id:number;body:string;sender_id:string;conversation_id:string;client_token:string};
type Props={jobId:string;owner:string;customerId:string;source:'job'|'urgent';title:string;plannedEnd:string|null;onPriceSent?:()=>void};
const timeFields='id,body,sender_id,conversation_id,client_token';
const ink='#102A30',teal='#20565A',muted='#637476',orange='#B95130';
function Field({label,value,onChange,placeholder,number=false,max=180}:{label:string;value:string;onChange:(s:string)=>void;placeholder?:string;number?:boolean;max?:number}){
 return <View style={{gap:5}}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#839190" keyboardType={number?'decimal-pad':'default'} multiline={!number} maxLength={max} style={[s.input,!number&&{minHeight:65}]}/></View>;
}
export default function JobPlanning(props:Props){
 return <JobPlanningContent key={props.owner+':'+props.source+':'+props.jobId} {...props}/>;
}
function JobPlanningContent({jobId,owner,customerId,source,title,plannedEnd,onPriceSent}:Props){
 const [open,setOpen]=useState(false),[remaining,setRemaining]=useState(30),[reason,setReason]=useState('');
 const [now,setNow]=useState(Date.now),[visits,setVisits]=useState<Visit[]>([]),[checking,setChecking]=useState(false),[checkError,setCheckError]=useState('');
 const [mode,setMode]=useState<'time'|'price'>('time'),[original,setOriginal]=useState(''),[labour,setLabour]=useState(''),[materials,setMaterials]=useState(''),[confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('');
 const [lastUpdate,setLastUpdate]=useState(''),[quoteBlocked,setQuoteBlocked]=useState(true);
 const lock=useRef(false),token=useRef<{body:string;value:string}|null>(null);
 const prefix='Job timing update · Ref '+jobId+' · '+source+' · ';
 const finish=forecastFinish(now,remaining)!;
 const variation=priceVariation(original,labour,materials);
 const risk=impactedVisits(visits,{jobId:source==='job'?jobId:null,from:new Date(now).toISOString(),finish});
 const endText=formatUKDateTime(finish);
 const pastEnd=plannedEnd&&Date.parse(finish)>Date.parse(plannedEnd);
 const lookupConversation=async()=>{
  const q=await supabase.from('conversations').select('id').eq('customer_id',customerId).eq('tradesperson_id',owner).order('updated_at',{ascending:false}).limit(1).maybeSingle();
  if(q.error)throw q.error;
  return q.data?.id as string|undefined;
 };
 useEffect(()=>{
  if(!open)return;
  let alive=true;
  const refresh=async()=>{
   setChecking(true);setCheckError('');
   try{
    const floor=new Date(now).toISOString(),ceiling=new Date(Date.parse(finish)+15*60000).toISOString();
    const q=await supabase.from('trade_appointments').select('id,title,job_id,starts_at,ends_at,status')
     .eq('tradesperson_id',owner).eq('status','scheduled').lt('starts_at',ceiling).gt('ends_at',floor).order('starts_at').limit(100);
    if(q.error||q.data?.length===100)throw Error('Could not verify all appointments');
    if(alive)setVisits(q.data||[]);
   }catch{if(alive){setVisits([]);setCheckError('Could not check your later visits. Check your diary before committing.');}}
   finally{if(alive)setChecking(false);}
  };
  void refresh();
  const timer=setInterval(()=>setNow(Date.now()),30000);
  return()=>{alive=false;clearInterval(timer);};
 },[open,owner,now,finish]);
 useEffect(()=>{
  if(!open)return;
  let alive=true;
  const refresh=async()=>{
   try{
    const id=await lookupConversation();
    if(id){
     const {data,error}=await supabase.from('messages').select('body').eq('conversation_id',id).eq('sender_id',owner)
      .like('body',prefix.replace(/[%_]/g,'')+'%').order('created_at',{ascending:false}).limit(1).maybeSingle();
     if(!error&&alive)setLastUpdate(data?.body?.split('\n').slice(1).join('\n')||'');
    }
   }catch{/* Existing updates remain in the conversation. */}
   try{
    const {data,error}=await supabase.from('tradarr_job_price_proposals').select('decision').eq(source==='urgent'?'urgent_request_id':'job_id',jobId)
      .eq('tradesperson_id',owner).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(alive)setQuoteBlocked(!!error||['pending','countered'].includes(data?.decision||''));
   }catch{if(alive)setQuoteBlocked(true)}
  };
  void refresh();
  const timer=setInterval(()=>void refresh(),10000);
  return()=>{alive=false;clearInterval(timer)};
 },[open,jobId,owner,customerId,source,prefix]);
 const verify=async()=>{
  const {data,error}=await supabase.auth.getUser();
  if(error||data.user?.id!==owner)throw Error('Please sign in again.');
  const q=await supabase.from(source==='urgent'?'urgent_requests':'jobs').select('customer_id,accepted_tradesperson_id,status').eq('id',jobId).maybeSingle();
  if(q.error||q.data?.customer_id!==customerId||q.data?.accepted_tradesperson_id!==owner||!['accepted','matched','en_route','arrived','in_progress'].includes(q.data?.status||''))throw Error('This job is no longer assigned or active. Refresh it.');
 };
 const sendTiming=async()=>{
  if(lock.current||!reason.trim())return;
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   await verify();
   let conversation=await lookupConversation();
   if(!conversation){
    const {error}=await supabase.from('conversations').upsert({customer_id:customerId,tradesperson_id:owner},{onConflict:'customer_id,tradesperson_id',ignoreDuplicates:true});
    if(error)throw Error('Could not open a customer conversation for this job. Open the job chat first, then retry the timing update.');
    conversation=await lookupConversation();
   }
   if(!conversation)throw Error('Could not confirm the customer conversation.');
   const estimate=forecastFinish(Date.now(),remaining)!;
   const body=prefix+estimate+'\n'+title+'\nEstimated finish: '+formatUKDateTime(estimate)+' (about '+remaining+' minutes remaining).\nReason: '+reason.trim()+'\nThis is an estimate, not a confirmed booking change or an increase in price.';
   // Preserve the original body and token after an uncertain send; a retry must not create a second update.
   if(!token.current)token.current={body,value:makeClientWriteId()};
   const attempt=token.current;
   const payload={conversation_id:conversation,sender_id:owner,body:attempt.body,client_token:attempt.value};
   const saved=await confirmedWrite<Message>({write:()=>supabase.from('messages').insert(payload).select(timeFields).single(),
    verify:()=>supabase.from('messages').select(timeFields).eq('conversation_id',conversation!).eq('sender_id',owner).eq('client_token',attempt.value).maybeSingle(),
    matches:r=>!!r&&r.conversation_id===conversation&&r.sender_id===owner&&r.body===attempt.body&&r.client_token===attempt.value});
   setLastUpdate(saved.body.split('\n').slice(1).join('\n'));token.current=null;setNotice('Time update sent to the customer. The booking and price have not changed.');
  }catch(e:any){setError(e?.message||'Delivery not confirmed. Retry to check the same message.');}
  finally{lock.current=false;setBusy(false);}
 };
 const sendRevision=async()=>{
  if(lock.current||!variation||!confirmed||!reason.trim()||quoteBlocked)return;
  const note=variationNote(variation,reason);
  if(!note){setError('Shorten the reason so the price breakdown fits.');return;}
  lock.current=true;setBusy(true);setError('');setNotice('');
  try{
   await verify();
   const before=await supabase.from('tradarr_job_price_proposals').select('id,decision').eq(source==='urgent'?'urgent_request_id':'job_id',jobId).eq('tradesperson_id',owner).order('created_at',{ascending:false}).limit(1).maybeSingle();
   if(before.error||['pending','countered'].includes(before.data?.decision||''))throw Error('An existing price proposal needs a response first.');
   const result=await supabase.rpc('tradarr_send_job_price',{p_job:jobId,p_source:source,p_amount:variation.total/100,p_note:note});
   if(result.error)throw result.error;
   if(!result.data)throw Error('Price proposal not confirmed. Check Price proposals before retrying.');
   setQuoteBlocked(true);setConfirmed(false);setNotice('Revised total proposed. Wait for the customer to accept before chargeable extra work.');onPriceSent?.();
  }catch(e:any){setError(e?.message||'The price request could not be confirmed. Check Price proposals before retrying.');setQuoteBlocked(true);}
  finally{lock.current=false;setBusy(false);}
 };
 return <View style={s.card}>
  <MotionPressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={()=>{setNow(Date.now());setOpen(v=>!v)}} style={s.header}><View style={s.icon}><Clock3 size={21} color={teal}/></View><View style={{flex:1}}><Text style={s.title}>Running late or extra work?</Text><Text style={s.copy}>Update your finish time or agree a revised price.</Text></View>{open?<ChevronDown size={19} color={teal}/>:<ChevronRight size={19} color={teal}/>}</MotionPressable>
  {open&&<>
   <View style={s.tabs}>{(['time','price'] as const).map(v=><MotionPressable key={v} accessibilityRole="tab" accessibilityState={{selected:mode===v}} disabled={busy} onPress={()=>{setMode(v);setNotice('');setError('')}} style={[s.tab,mode===v&&s.active]}><Text style={[s.label,mode===v&&{color:'white'}]}>{v==='time'?'Time update':'Extra work / price'}</Text></MotionPressable>)}</View>
   {mode==='time'?<>
    <Text style={s.label}>How much time do you need from now?</Text><View style={s.chips}>{[15,30,45,60,90,120,180,240].map(v=><MotionPressable key={v} accessibilityRole="button" accessibilityState={{selected:remaining===v}} disabled={busy||!!token.current} onPress={()=>{setRemaining(v);setNow(Date.now())}} style={[s.chip,remaining===v&&s.active]}><Text style={[s.label,remaining===v&&{color:'white'}]}>{v<60?v+' min':v/60+' hr'}</Text></MotionPressable>)}</View>
    <View style={s.soft}><Text style={s.copy}>Estimated finish (UK time)</Text><Text style={s.title}>{endText}</Text>{plannedEnd?<Text style={[s.copy,pastEnd&&{color:orange}]}>Booked until {formatUKDateTime(plannedEnd)}{pastEnd?' · later than planned':''}</Text>:<Text style={s.copy}>No agreed finish time on record.</Text>}</View>
    <View style={s.soft}><Text style={s.label}>Next visits · includes 15 min buffer</Text>{checking?<ActivityIndicator color={teal}/>:checkError?<Text style={[s.copy,{color:orange}]}>{checkError}</Text>:risk.length?<>{risk.map(v=><Text key={v.id} style={[s.copy,{color:orange}]}>{formatUKDateTime(v.starts_at)} · {v.title}</Text>)}<Text style={s.copy}>These visits may be affected. Contact each customer and request a new time if needed. Nothing moves automatically.</Text></>:<Text style={s.copy}>No confirmed diary overlap found. Check travel time and any unpublished work manually.</Text>}</View>
    <Field label="What has changed?" value={reason} onChange={v=>{if(!token.current)setReason(v)}} placeholder="e.g. A stuck fitting needs more time"/>
    {token.current?<Text style={s.copy}>A delivery is unconfirmed. Retry the original update before editing it.</Text>:null}
    <MotionPressable accessibilityRole="button" disabled={busy||!reason.trim()} style={[s.primary,(busy||!reason.trim())&&{opacity:.45}]} onPress={()=>void sendTiming()}><Send size={16} color="white"/><Text style={s.white}>{busy?'Sending…':token.current?'Retry same update':'Send time update (no price change)'}</Text></MotionPressable>
    {lastUpdate?<View style={s.soft}><Text style={s.label}>Latest sent timing update</Text><Text style={s.copy}>{lastUpdate}</Text></View>:null}
   </>:<>
    <Text style={s.copy}>Taking longer alone does not justify increasing a fixed quote. Only propose a change to agreed chargeable scope or terms. Enter the full prior agreed total, not a budget or hourly rate. All figures include applicable VAT.</Text>
    <Field label="Previous agreed total (£)" value={original} onChange={v=>{setOriginal(v);setConfirmed(false)}} number max={10} placeholder="120.00"/>
    <Field label="Additional labour (£)" value={labour} onChange={v=>{setLabour(v);setConfirmed(false)}} number max={10} placeholder="0.00"/>
    <Field label="Additional materials (£)" value={materials} onChange={v=>{setMaterials(v);setConfirmed(false)}} number max={10} placeholder="0.00"/>
    <Field label="Why is the extra work needed?" value={reason} onChange={v=>{setReason(v);setConfirmed(false)}} placeholder="Explain the unexpected work and what is included."/>
    {variation?<View style={s.soft}><Text style={s.copy}>Extra amount · {pounds(variation.extra)}</Text><Text style={s.title}>New proposed total · {pounds(variation.total)}</Text><Text style={s.copy}>Replaces the previous total if accepted; not an additional payment.</Text></View>:null}
    <MotionPressable accessibilityRole="checkbox" accessibilityState={{checked:confirmed}} disabled={busy} onPress={()=>setConfirmed(v=>!v)} style={s.check}><View style={[s.checkbox,confirmed&&s.active]}><Text style={s.white}>{confirmed?'✓':''}</Text></View><Text style={[s.copy,{flex:1}]}>I have checked the prior agreement and will wait for the customer to approve the additional work and revised total.</Text></MotionPressable>
    {quoteBlocked?<Text style={[s.copy,{color:orange}]}>Check existing price proposals before sending a revision. A pending or countered price must be resolved first.</Text>:null}
    <MotionPressable accessibilityRole="button" disabled={busy||!variation||!reason.trim()||!confirmed||quoteBlocked} onPress={()=>Alert.alert('Send revised total?',variation?('The new proposed total is '+pounds(variation.total)+'. The customer must approve it.'): '',[{text:'Review',style:'cancel'},{text:'Send proposal',onPress:()=>void sendRevision()}])} style={[s.primary,(busy||!variation||!reason.trim()||!confirmed||quoteBlocked)&&{opacity:.45}]}><Text style={s.white}>{busy?'Sending…':'Request price approval'}</Text></MotionPressable>
   </>}
   {notice?<Text accessibilityLiveRegion="polite" style={[s.copy,{color:'#176B56'}]}>{notice}</Text>:null}
   {error?<Text accessibilityRole="alert" style={[s.copy,{color:orange}]}>{error}</Text>:null}
  </>}
 </View>;
}
const s=StyleSheet.create({
 card:{borderWidth:1,borderColor:'#DCE7E2',borderRadius:16,padding:13,gap:12,backgroundColor:'white'},
 header:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48},icon:{width:42,height:42,borderRadius:12,backgroundColor:'#E7F1ED',alignItems:'center',justifyContent:'center'},
 title:{color:ink,fontWeight:'700',fontSize:16,lineHeight:22},label:{color:ink,fontWeight:'600',fontSize:13},copy:{fontSize:12,color:muted,lineHeight:18},
 tabs:{flexDirection:'row',gap:6,backgroundColor:'#EFF3F1',borderRadius:12,padding:4},tab:{flex:1,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:9,paddingHorizontal:5},active:{backgroundColor:ink},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:7},chip:{minHeight:40,paddingHorizontal:12,backgroundColor:'#EFF3F1',borderRadius:12,alignItems:'center',justifyContent:'center'},
 soft:{backgroundColor:'#EEF4F1',padding:12,borderRadius:12,gap:5},input:{padding:10,borderWidth:1,borderColor:'#DCE7E2',borderRadius:10,color:ink,minHeight:44,fontSize:15},
 primary:{backgroundColor:teal,minHeight:46,borderRadius:22,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,paddingHorizontal:10},white:{fontWeight:'700',color:'white',fontSize:13,textAlign:'center'},
 check:{flexDirection:'row',gap:9,alignItems:'center',minHeight:44},checkbox:{borderWidth:1,borderColor:teal,width:24,height:24,borderRadius:6,alignItems:'center',justifyContent:'center'}
});
