import {toolInterface} from './ToolInterface';
import {collectiveOfferPriceReview} from './lib/collectiveScenario.mjs';
import {WorkspaceSummary,RecordProgress} from './ToolWorkspaceSummary';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,RefreshControl,ScrollView,Share,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import {ArrowLeft,Check,ChevronRight,Copy,MapPin,MessageCircle,Plus,ShieldCheck,Users,UserPlus,XCircle} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {theme} from './theme';
import {collectiveOpen,collectiveOfferExact} from './lib/nativeCollectiveTools.mjs';
import {validateCustomerCollective,groupProgress,groupStatus,collectiveCustomerOffer,draftCollectiveEnquiry,collectiveMessageFingerprint} from './lib/customerCollectiveIntelligence.mjs';
import {confirmedWrite,createLatestRequest,createSingleFlight,makeClientWriteId} from './lib/confirmedWrite.mjs';
import {startToolReceipt,clearToolReceipt,peekToolReceipt} from './lib/businessSuiteWorkflows.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
const C=theme.colors;
type Group={id:string;organiser_id:string;trade:string;service:string;area_label:string;desired_window:string|null;target_homes:number;member_count:number;status:'open'|'closed';created_at:string;closes_at:string};
type Member={collective_id:string;customer_id:string};
type Offer={id:string;collective_id:string;tradesperson_id:string;price_per_home:number;includes_vat:boolean;terms:string;earliest_date:string|null;status:string;created_at:string};
const trades=['Plumber','Electrician','Builder','Heating','Locksmith','Carpenter','Roofer','Multi-trade','Mechanic','Engineer','Gas Engineer','Handyman','Painter & Decorator','Plasterer','Tiler','Bricklayer','Landscaper','Groundworker','Glazier','Flooring Fitter','Drainage Engineer','HVAC Engineer','Welder','Joiner','Appliance Repair','Other'];
const money=(v:number)=>'£'+Number(v).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
const date=(s:string)=>Number.isFinite(Date.parse(s))?new Date(s).toLocaleDateString('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short',year:'numeric'}):'Date unavailable';
const GROUP_FIELDS='id,organiser_id,trade,service,area_label,desired_window,target_homes,member_count,status,created_at,closes_at';
const OFFER_FIELDS='id,collective_id,tradesperson_id,price_per_home,includes_vat,terms,earliest_date,status,created_at';
const errorText=(e:unknown)=>e&&typeof e==='object'&&'message' in e?String(e.message):String(e||'Please try again.');
function Field({label,value,onChange,placeholder,multi}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;multi?:boolean}){
 return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput value={value} onChangeText={onChange}
  multiline={multi} textAlignVertical={multi?'top':'center'} placeholder={placeholder} placeholderTextColor="#95A1A1" accessibilityLabel={label}
  style={[s.input,multi&&{height:80}]}/></View>;
}
export default function CustomerCollectiveScreen({goBack,openMessages}:{goBack:()=>void;openMessages:()=>void}){
 const [uid,setUid]=useState(''),[loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false);
 const [groups,setGroups]=useState<Group[]>([]),[members,setMembers]=useState<Member[]>([]),[offers,setOffers]=useState<Offer[]>([]);
 const [names,setNames]=useState<Record<string,string>>({});
 const [screen,setScreen]=useState<'list'|'create'|'detail'>('list'),[selectedId,setSelectedId]=useState<string|null>(null);
 const [filter,setFilter]=useState(''),[trade,setTrade]=useState('Plumber'),[service,setService]=useState('');
 const [area,setArea]=useState(''),[window,setWindow]=useState(''),[target,setTarget]=useState('5'),[saving,setSaving]=useState(false);
 const [loadError,setLoadError]=useState(''),[offerError,setOfferError]=useState(''),[offerLoading,setOfferLoading]=useState(false),[limited,setLimited]=useState(false),[offerLimited,setOfferLimited]=useState(false);
 const [groupFilter,setGroupFilter]=useState<'all'|'mine'|'open'>('all'),[clock,setClock]=useState(Date.now);
 const [enquiry,setEnquiry]=useState<{offer:Offer;body:string}|null>(null),[createReview,setCreateReview]=useState(false);
 const owner=useRef(''),selectedRef=useRef(selectedId),reads=useRef(createLatestRequest()),offerReads=useRef(createLatestRequest()),operation=useRef(createSingleFlight());
 selectedRef.current=selectedId;
 const selected=groups.find(v=>v.id===selectedId)||null;
 const joined=selected?members.some(m=>m.collective_id===selected.id):false;
 const offersFor=selected?offers.filter(o=>o.collective_id===selected.id&&o.status==='active'):[];
 const offerReview=collectiveOfferPriceReview(offersFor,{complete:!offerLimited&&!offerLoading&&!offerError});
 const progress=selected?groupProgress(selected,clock):null;
 const clear=()=>{offerReads.current.invalidate();setUid('');setGroups([]);setMembers([]);setOffers([]);setNames({});setSelectedId(null);setScreen('list');setEnquiry(null);setFilter('');setTrade('Plumber');setService('');setArea('');setWindow('');setTarget('5');setCreateReview(false);setLimited(false);setOfferLimited(false);setOfferError('');};
 const load=useCallback(async(refresh=false)=>{
  const current=reads.current.start();
  refresh?setRefreshing(true):setLoading(true);
  try{
   const {data:auth,error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not verify your account.');
   if(!current())return;
   const id=auth.user?.id;
   if(authError||!id){if(authError?.name!=='AuthRetryableFetchError'){owner.current='';clear();}throw Error('Sign in or reconnect to view Collectives.');}
   if(owner.current!==id){owner.current=id;clear();}
   setUid(id);
   const [g,m,own]=await withRequestDeadline(()=>Promise.all([
    supabase.from('trade_collectives').select(GROUP_FIELDS).eq('status','open').order('created_at',{ascending:false}).limit(201),
    supabase.from('trade_collective_members').select('collective_id,customer_id').eq('customer_id',id).limit(201),
    supabase.from('trade_collectives').select(GROUP_FIELDS).eq('organiser_id',id).order('created_at',{ascending:false}).limit(201)
   ]),12000,'Could not load Collectives.');
   if(!current())return;
   if(g.error||m.error||own.error)throw g.error||m.error||own.error;
   const mine=(m.data||[]) as Member[],items=new Map<string,Group>([...(g.data||[]),...(own.data||[])].map(row=>[row.id,row as Group]));
   const missing=mine.map(row=>row.collective_id).filter(key=>!items.has(key));
   for(let i=0;i<missing.length;i+=60){
    const recent=await withRequestDeadline(()=>supabase.from('trade_collectives').select(GROUP_FIELDS).in('id',missing.slice(i,i+60)),9000,'Could not load your joined groups.');
    if(!current())return;if(recent.error)throw recent.error;
    for(const row of recent.data||[])items.set(row.id,row as Group);
   }
   setGroups([...items.values()]);setMembers(mine);setLimited((g.data||[]).length>=201||mine.length>=201||(own.data||[]).length>=201);setClock(Date.now());setLoadError('');
  }catch(e){if(current())setLoadError(errorText(e));}
  finally{if(current()){setLoading(false);setRefreshing(false);}}
 },[]);
 useEffect(()=>{void load();return()=>{reads.current.invalidate();offerReads.current.invalidate();};},[load]);
 useWorkspaceRefresh(uid,'customer-collectives',()=>load(true),saving||loading||refreshing);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),60000);return()=>clearInterval(timer);},[]);
 useEffect(()=>{let timer:ReturnType<typeof setTimeout>|undefined;const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
  if((session?.user.id||'')===owner.current)return;reads.current.invalidate();owner.current='';clear();setLoading(true);if(timer)clearTimeout(timer);timer=setTimeout(()=>void load(),0);
 });return()=>{if(timer)clearTimeout(timer);subscription.unsubscribe();};},[load]);
 useEffect(()=>{
  setCreateReview(false);
 },[trade,service,area,window,target]);
 useEffect(()=>{
  const current=offerReads.current.start();
  setOffers([]);setNames({});setOfferError('');setOfferLimited(false);
  if(!uid||!selectedId||!joined){setOfferLoading(false);return;}
  setOfferLoading(true);
  void (async()=>{
   const result=await withRequestDeadline(()=>supabase.from('trade_collective_offers').select(OFFER_FIELDS).eq('collective_id',selectedId).order('created_at',{ascending:false}).limit(201),9000,'Could not load offers.');
   if(!current())return;if(result.error)throw result.error;
   const active=(result.data||[]) as Offer[];
   setOffers(active);setOfferLimited(active.length>=201);
   const ids=[...new Set(active.map(o=>o.tradesperson_id))];
   const found:Record<string,string>={};
   for(let i=0;i<ids.length;i+=60){const pros=await withRequestDeadline(()=>supabase.from('tradesperson_profiles').select('user_id,display_name').in('user_id',ids.slice(i,i+60)),9000,'Names unavailable.');if(!current())return;if(!pros.error)for(const p of pros.data||[])found[p.user_id]=p.display_name;}
   setNames(found);
  })().catch(e=>{if(current())setOfferError(errorText(e));}).finally(()=>{if(current())setOfferLoading(false);});
  return()=>offerReads.current.invalidate();
 },[uid,selectedId,joined,members]);
 const filtered=useMemo(()=>groups.filter(g=>{
  const mine=g.organiser_id===uid||members.some(m=>m.collective_id===g.id),open=collectiveOpen(g,clock);
  return (groupFilter==='mine'?mine:groupFilter==='open'?open:open||mine)&&(!filter.trim()||(g.area_label+' '+g.trade+' '+g.service).toLowerCase().includes(filter.trim().toLowerCase()));
 }).sort((a,b)=>Number(collectiveOpen(b,clock))-Number(collectiveOpen(a,clock))||String(a.closes_at).localeCompare(String(b.closes_at))),[groups,filter,uid,members,groupFilter,clock]);
 const run=async(action:()=>Promise<void>)=>{
  const unlock=operation.current.start();if(!unlock)return;
  setSaving(true);
  try{
   const auth=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not verify your account.');
   if(auth.error||!uid||auth.data.user?.id!==uid||owner.current!==uid)throw Error('Sign in to the original account before continuing.');
   await action();
  }catch(e){if(owner.current===uid)Alert.alert('Collective',errorText(e));}finally{unlock();setSaving(false);}
 };
 const memberRead=(id:string)=>withRequestDeadline(()=>supabase.from('trade_collective_members').select('collective_id,customer_id').eq('collective_id',id).eq('customer_id',uid).maybeSingle(),9000,'Could not verify your membership.');
 const groupRead=(id:string)=>withRequestDeadline(()=>supabase.from('trade_collectives').select(GROUP_FIELDS).eq('id',id).maybeSingle(),9000,'Could not verify this group.');
 const create=()=>void run(async()=>{
  const values=validateCustomerCollective({trade,service,area,window,target},uid);
  const id=startToolReceipt(localStorage,uid,'trade_collectives',values,makeClientWriteId),expected={id,...values};
  const read=()=>withRequestDeadline(()=>supabase.from('trade_collectives').select(GROUP_FIELDS).eq('id',id).eq('organiser_id',uid).maybeSingle(),9000,'Could not verify your group.');
  const match=(row:any)=>!!row&&Object.entries(expected).every(([k,v])=>row[k]===v);
  const prior=await read();if(prior.error)throw prior.error;
  const row=prior.data?match(prior.data)?prior.data:null:await confirmedWrite({write:()=>supabase.from('trade_collectives').insert(expected).select(GROUP_FIELDS).maybeSingle(),verify:read,matches:match});
  if(!row)throw Error('An earlier attempt has different details. Refresh before trying again.');
  const member=await memberRead(id);
  if(member.error)throw Error('Your group was saved but participation could not be confirmed. Retry the same creation.');
  if(!member.data&&collectiveOpen(row as Group)){
   await confirmedWrite({write:()=>supabase.from('trade_collective_members').insert({collective_id:id,customer_id:uid}).select('collective_id,customer_id').maybeSingle(),verify:()=>memberRead(id),matches:m=>!!m&&m.collective_id===id&&m.customer_id===uid});
  }
  const membership=await memberRead(id);
  if(membership.error||!membership.data)throw Error('Group saved, but your participation is not confirmed. Retry the same creation.');
  try{clearToolReceipt(localStorage,uid,'trade_collectives',values,id);}catch{/* Exact saved receipt remains available. */}
  if(owner.current!==uid)return;
  setSelectedId(id);setScreen('detail');setTrade('Plumber');setService('');setArea('');setWindow('');setTarget('5');setCreateReview(false);
  await load(true);Alert.alert('Group created','Your participation is confirmed. Share the group with neighbours if you wish.');
 });
 const join=()=>void run(async()=>{
  if(!selected)return;
  const id=selected.id;
  const prior=await memberRead(id);if(prior.error)throw prior.error;
  if(!prior.data){
   const latest=await groupRead(id);if(latest.error||!collectiveOpen(latest.data as Group))throw Error('This group is closed or no longer available.');
   await confirmedWrite({write:()=>supabase.from('trade_collective_members').insert({collective_id:id,customer_id:uid}).select('collective_id,customer_id').maybeSingle(),verify:()=>memberRead(id),matches:row=>!!row&&row.collective_id===id&&row.customer_id===uid});
  }
  await load(true);
 });
 const leave=()=>{
  if(!selected||saving)return;const id=selected.id;
  Alert.alert('Leave this Collective?','You will stop receiving group offers in this screen.',[{text:'Cancel',style:'cancel'},{text:'Leave group',style:'destructive',onPress:()=>void run(async()=>{
   const prior=await memberRead(id);if(prior.error)throw prior.error;
   if(prior.data){
    await withRequestDeadline(()=>supabase.from('trade_collective_members').delete().eq('collective_id',id).eq('customer_id',uid),9000,'Could not confirm departure.').catch(()=>null);
    const result=await memberRead(id);if(result.error||result.data)throw Error('Leaving was not confirmed. Retry the same change.');
   }
   await load(true);
  })}]);
 };
 const close=()=>{
  if(!selected||uid!==selected.organiser_id)return;const id=selected.id;
  Alert.alert('Close this Collective?','It will stop accepting new members and new tradesperson offers.',[{text:'Cancel',style:'cancel'},{text:'Close',onPress:()=>void run(async()=>{
   const read=()=>withRequestDeadline(()=>supabase.from('trade_collectives').select(GROUP_FIELDS).eq('id',id).eq('organiser_id',uid).maybeSingle(),9000,'Could not confirm closure.');
   const prior=await read();if(prior.error||!prior.data)throw Error('The group is unavailable.');
   if(prior.data.status!=='closed')await confirmedWrite({write:()=>supabase.from('trade_collectives').update({status:'closed'}).eq('id',id).eq('organiser_id',uid).eq('status','open').select(GROUP_FIELDS).maybeSingle(),verify:read,matches:row=>!!row&&row.id===id&&row.organiser_id===uid&&row.status==='closed'});
   await load(true);
  })}]);
 };
 const invite=async()=>{
  if(!selected||!collectiveOpen(selected))return;
  const text='Join our local Tradar Collective for '+selected.service+' in '+selected.area_label+'. Search for "'+selected.service+'" in Discover > Collective. '+selected.member_count+' household'+(selected.member_count===1?'':'s')+' interested so far. No addresses are shared.';
  try{await Share.share({message:text});}catch(e){Alert.alert('Could not share',errorText(e));}
 };
 const contact=(offer:Offer)=>{
  if(!selected||!joined||saving||!collectiveOpen(selected))return;
  try{setEnquiry({offer,body:draftCollectiveEnquiry(selected,offer)});}catch(e){Alert.alert('Review offer',errorText(e));}
 };
 const sendEnquiry=()=>void run(async()=>{
  if(!selected||!enquiry)return;
  const {offer,body}=enquiry,id=selected.id;
  const attemptKey={offer_id:offer.id,collective_id:id,recipient:offer.tradesperson_id,bodyFingerprint:collectiveMessageFingerprint(body)};
  const pair={customer_id:uid,tradesperson_id:offer.tradesperson_id};
  const readThread=()=>withRequestDeadline(()=>supabase.from('conversations').select('id,customer_id,tradesperson_id').eq('customer_id',uid).eq('tradesperson_id',offer.tradesperson_id).maybeSingle(),9000,'Could not confirm the conversation.');
  const pending=peekToolReceipt(localStorage,uid,'collective-enquiry',attemptKey);
  if(pending){
   const prior=await withRequestDeadline(()=>supabase.from('messages').select('id,conversation_id,sender_id,body,client_token').eq('client_token',pending).eq('sender_id',uid).maybeSingle(),9000,'Could not verify the earlier enquiry.');
   if(prior.error)throw prior.error;
   if(prior.data){
    const thread=await readThread();
    if(thread.error||!thread.data||thread.data.customer_id!==uid||thread.data.tradesperson_id!==offer.tradesperson_id||prior.data.conversation_id!==thread.data.id||prior.data.sender_id!==uid||prior.data.client_token!==pending||prior.data.body!==body)throw Error('Earlier message receipt did not match. Do not resend blindly.');
    try{clearToolReceipt(localStorage,uid,'collective-enquiry',attemptKey,pending);}catch{}
    if(owner.current===uid&&selectedRef.current===id){setEnquiry(null);openMessages();}return;
   }
  }
  const [group,member,latest]=await Promise.all([groupRead(id),memberRead(id),withRequestDeadline(()=>supabase.from('trade_collective_offers').select(OFFER_FIELDS).eq('id',offer.id).eq('collective_id',id).maybeSingle(),9000,'Could not verify this offer.')]);
  if(group.error||!collectiveOpen(group.data as Group)||member.error||!member.data||latest.error||!collectiveOfferExact(latest.data,offer)||latest.data?.status!=='active')throw Error('The group or offer has changed. Refresh and review again.');
  const [who,pro]=await Promise.all([
   supabase.from('profiles').select('first_name,last_name').eq('id',uid).maybeSingle(),
   supabase.from('tradesperson_profiles').select('display_name,primary_trade').eq('user_id',offer.tradesperson_id).maybeSingle()
  ]);
  if(who.error||pro.error||!pro.data)throw Error('Could not confirm the recipient.');
  const participant=pair;
  const before=await readThread();if(before.error)throw before.error;
  let conversation=before.data;
  if(!conversation){
   const customerName=[who.data?.first_name,who.data?.last_name].filter(Boolean).join(' ')||'Customer';
   const res=await withRequestDeadline(()=>supabase.from('conversations').upsert({...participant,customer_display_name:customerName,tradesperson_display_name:pro.data?.display_name||'Tradesperson',tradesperson_trade:pro.data?.primary_trade||selected.trade},{onConflict:'customer_id,tradesperson_id',ignoreDuplicates:true}),9000,'Could not confirm the conversation.').catch(()=>null);
   const found=await readThread();if(found.error||!found.data)throw res?.error||found.error||Error('Conversation unavailable.');
   conversation=found.data;
  }
  if(!conversation||conversation.customer_id!==uid||conversation.tradesperson_id!==offer.tradesperson_id)throw Error('Could not confirm the conversation recipient.');
  const value={conversation_id:conversation.id,sender_id:uid,body};
  // The live messages.id is bigint, generated by the server. Use the
  // existing unique client_token UUID for exact retries, never a UUID as id.
  const legacy=peekToolReceipt(localStorage,uid,'messages',value);
  const messageId=pending??legacy??startToolReceipt(localStorage,uid,'collective-enquiry',attemptKey,makeClientWriteId),expected={client_token:messageId,...value};
  const fields='id,conversation_id,sender_id,body,client_token';
  const read=()=>withRequestDeadline(()=>supabase.from('messages').select(fields).eq('client_token',messageId).eq('conversation_id',value.conversation_id).eq('sender_id',uid).maybeSingle(),9000,'Could not verify the enquiry.');
  const match=(row:any)=>row?.id!=null&&Object.entries(expected).every(([key,v])=>row[key]===v);
  const prior=await read();if(prior.error)throw prior.error;
  if(prior.data&&!match(prior.data))throw Error('The saved attempt has different details. Refresh before retrying.');
  if(!prior.data)await confirmedWrite({write:()=>supabase.from('messages').insert(expected).select(fields).maybeSingle(),verify:read,matches:match});
  try{clearToolReceipt(localStorage,uid,legacy&&!pending?'messages':'collective-enquiry',legacy&&!pending?value:attemptKey,messageId);}catch{/* Exact sent receipt remains available. */}
  if(owner.current===uid&&selectedRef.current===id){setEnquiry(null);openMessages();}
 });
 const back=()=>saving?undefined:enquiry?setEnquiry(null):screen==='detail'?(setSelectedId(null),setScreen('list')):screen==='create'?setScreen('list'):goBack();
 return <View style={s.root}><View style={s.head}>
  <MotionPressable style={s.back} onPress={back}><ArrowLeft size={22} color={C.ink}/></MotionPressable>
  <View style={{flex:1}}><Text style={s.eyebrow}>NEIGHBOURHOOD BOOKING</Text>
   <Text style={s.heading}>{screen==='create'?'Start a group':screen==='detail'?'Collective details':'Tradarr Collective'}</Text></View>
  {screen==='list'?<MotionPressable style={s.new} onPress={()=>setScreen('create')}><Plus size={18} color="#FFFFFF"/><Text style={s.newText}>New</Text></MotionPressable>:null}</View>
  {loading?<ActivityIndicator size="large" color={C.teal} style={{marginTop:60}}/>:
  <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"
   refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{void load(true)}} tintColor={C.teal}/>}>
   {loadError?<View style={s.card}><Text style={s.note} accessibilityRole="alert">{loadError} Displayed records may be out of date.</Text><MotionPressable onPress={()=>void load(true)} style={s.secondary}><Text style={s.secondaryText}>Refresh Collectives</Text></MotionPressable></View>:null}
   {screen==='list'?<>
    <WorkspaceSummary kind="group" kicker="Collective · neighbourhood work" title="Better together." description="Bring neighbours with similar work together and review genuine group-price offers." metrics={[{value:filtered.length,label:'Groups shown'}]}/>
    <MotionPressable onPress={()=>setScreen('create')} style={s.primary}><Plus size={18} color="#FFFFFF"/><Text style={s.primaryText}>Start a neighbourhood group</Text></MotionPressable>
    <Text style={s.section}>Find existing Collectives</Text>
    <TextInput value={filter} onChangeText={setFilter} style={s.input} placeholder="Find by area or service, e.g. LE4 gutters"
      placeholderTextColor="#97A1A1"/>
    <View style={s.chips}>{([['all','All relevant'],['open','Open groups'],['mine','My groups']] as const).map(([key,label])=><MotionPressable key={key} accessibilityLabel={label} accessibilityState={{selected:groupFilter===key}} style={[s.chip,groupFilter===key&&s.chipActive]} onPress={()=>setGroupFilter(key)}><Text style={s.chipText}>{label}</Text></MotionPressable>)}</View>{limited?<Text style={s.note}>Only recent and loaded membership groups are listed.</Text>:null}
    <Text style={s.note}>Only broad local areas and total household counts appear. No other household's name, address or membership list is shown.</Text>
    {filtered.length?filtered.map(x=><MotionPressable key={x.id} onPress={()=>{setEnquiry(null);setSelectedId(x.id);setScreen('detail')}} style={s.group}>
      <View style={s.groupIcon}><Users color={C.teal} size={23}/></View><View style={{flex:1}}>
       <Text style={s.groupTitle}>{x.service}</Text>
       <Text style={s.groupMeta}>{x.area_label} · {x.trade}</Text>
       <Text style={s.count}>{x.member_count} / {x.target_homes} household target · {groupStatus(x,clock)}</Text>{groupProgress(x,clock).valid?<RecordProgress done={Math.min(x.member_count,x.target_homes)} total={x.target_homes}/>:null}
      </View><ChevronRight size={20} color={C.teal}/></MotionPressable>):
     <View style={s.empty}><Users size={31} color={C.teal}/>
       <Text style={s.groupTitle}>No nearby groups found</Text>
       <Text style={s.note}>Start one for a service such as gutter cleaning or garden maintenance, then invite neighbours.</Text></View>}
   </>:screen==='create'?<>
     <Text style={s.intro}>Start with a common service and a broad neighbourhood or outward postcode. Do not enter individual property addresses.</Text>
     <View style={s.card}><Text style={s.label}>Trade</Text>
      <View style={s.chips}>{trades.map(t=><MotionPressable key={t} onPress={()=>setTrade(t)} style={[s.chip,trade===t&&s.chipActive]}>
       <Text style={[s.chipText,trade===t&&s.chipTextActive]}>{t}</Text></MotionPressable>)}</View>
      <Field label="Service everyone needs *" value={service} onChange={setService} placeholder="e.g. Annual gutter clearing"/>
      <Field label="Broad area *" value={area} onChange={setArea} placeholder="e.g. Leicester LE4 or Queniborough"/>
      <Field label="Preferred time window (optional)" value={window} onChange={setWindow} placeholder="e.g. Within the next month"/>
      <Field label="Target households (2–25)" value={target} onChange={setTarget} placeholder="5"/>
      <Text style={s.note}>Your participation is verified when creating a group. Groups stay open up to 30 days unless closed earlier.</Text>
      <MotionPressable disabled={saving||!uid} onPress={()=>{if(createReview){create();return;}try{validateCustomerCollective({trade,service,area,window,target},uid);setCreateReview(true);}catch(e){Alert.alert('Check group details',errorText(e));}}} style={s.primary}>
       {saving?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>{createReview?'Confirm and create Collective':'Review Collective'}</Text>}</MotionPressable>{createReview?<Text style={s.note}>Review the public service, broad location and household target above. Nothing is booked or paid for.</Text>:null}</View>
    </>:selected?<><View style={s.hero}><Text style={s.heroMini}>LOCAL GROUP WORK</Text><Text style={s.heroTitle}>{selected.service}</Text>
      <Text style={s.heroSub}>{selected.trade} · {selected.area_label}</Text>
      {selected.desired_window?<Text style={s.heroSub}>Preferred timing: {selected.desired_window}</Text>:null}</View>
     <View style={s.card}><Text style={s.cardTitle}>Building local interest</Text>
      <View style={s.row}><Text style={s.memberNumber}>{selected.member_count}</Text>
       <Text style={s.memberTarget}>of {selected.target_homes} households targeted</Text></View>
      <View style={s.progress}><View style={[s.progressFill,{width:(progress?.percent??0)+'%'}]}/></View>
      <Text style={s.note}>The target is a planning goal, not a guaranteed discount. Each property will need its own agreed scope and quote.</Text>
      <Text style={s.meta}>{groupStatus(selected,clock)} · Closes {date(selected.closes_at)}</Text><Text style={s.note}>{progress?.valid?(progress.remaining===0?'Household goal reached; quotes still need agreement.':progress.remaining+' more households to reach the planning goal.'):'Household count unavailable; refresh before relying on it.'}</Text>
      {joined?<View style={s.joined}><Check size={17} color={C.teal}/><Text style={s.joinedText}>You're part of this Collective</Text></View>:
       collectiveOpen(selected,clock)?
       <MotionPressable disabled={saving} onPress={()=>{void join()}} style={s.primary}>
        {saving?<ActivityIndicator color="#FFFFFF"/>:<><UserPlus size={18} color="#FFFFFF"/><Text style={s.primaryText}>Join this group</Text></>}</MotionPressable>:
       <Text style={s.meta}>This group is closed to new members.</Text>}
      <MotionPressable disabled={!collectiveOpen(selected,clock)} onPress={()=>{void invite()}} style={s.secondary}><Copy size={17} color={C.teal}/>
       <Text style={s.secondaryText}>Share with neighbours</Text></MotionPressable>
     </View>
     <Text style={s.section}>Offers from tradespeople</Text>
     {joined?<>{offerLoading?<ActivityIndicator color={C.teal}/>:offerError?<Text style={s.note} accessibilityRole="alert">{offerError}</Text>:null}{offerLimited?<Text style={s.note}>Only recent loaded offers are displayed.</Text>:null}{offersFor.length?<Text style={s.note}>{offersFor.length} active offers to review. Compare written scope, VAT, mandatory charges, availability and qualifications; the lowest advertised number may not be the lowest final price.</Text>:null}{offersFor.length&&!offerLoading&&!offerError?<View style={s.card}><Text style={s.cardTitle}>Advertised per-home prices</Text><Text style={s.note}>{offerReview.includedCount} with applicable VAT stated included{offerReview.lowest!==null?' · '+money(offerReview.lowest/100)+(offerReview.highest!==offerReview.lowest?' to '+money(offerReview.highest!/100):''):''}</Text><Text style={s.note}>{offerReview.unconfirmed} VAT unconfirmed · {offerReview.unavailable} price unavailable{offerReview.conflicts?' · conflicting records need refresh':''}{!offerReview.complete?' · loaded offers only':''}. Compare scope and mandatory charges, not just this range.</Text></View>:null}{offersFor.length?offersFor.map(o=><View key={o.id} style={s.card}>
      <View style={s.row}><View style={{flex:1}}>
       <Text style={s.cardTitle}>{names[o.tradesperson_id]||'Tradarr professional'}</Text>
       <Text style={s.meta}>Indicative per-home offer · {o.includes_vat?'Includes any applicable VAT':'VAT not included or not confirmed — ask for full price'}</Text></View>
       <Text style={s.money}>{collectiveCustomerOffer(o).priceKnown?money(o.price_per_home):'Price unavailable'}</Text></View>
      <Text style={s.terms}>{o.terms}</Text>{enquiry?.offer.id===o.id?<View style={s.card}><Text style={s.cardTitle}>Review message</Text><Text style={s.terms}>{enquiry.body}</Text><MotionPressable style={s.primary} disabled={saving} onPress={sendEnquiry}><Text style={s.primaryText}>Confirm and send enquiry</Text></MotionPressable><MotionPressable style={s.secondary} disabled={saving} onPress={()=>setEnquiry(null)}><Text style={s.secondaryText}>Cancel enquiry</Text></MotionPressable></View>:null}
      <Text style={s.meta}>{collectiveCustomerOffer(o).dateState}</Text>
      <MotionPressable disabled={saving||!!enquiry||!collectiveOpen(selected,clock)||!collectiveCustomerOffer(o).canEnquire} onPress={()=>contact(o)} style={s.primary}>
       {saving?<ActivityIndicator color="#FFFFFF"/>:<><MessageCircle size={18} color="#FFFFFF"/>
        <Text style={s.primaryText}>Review enquiry about this offer</Text></>}</MotionPressable>
     </View>):<View style={s.empty}><Users color={C.teal} size={29}/>
       <Text style={s.groupTitle}>No trader offers yet</Text><Text style={s.note}>Interested tradespeople can submit real prices once they see the local group. Share the group to help it grow.</Text></View>}</>:
     <View style={s.empty}><ShieldCheck size={28} color={C.teal}/><Text style={s.note}>Join the group to see its tradesperson offers.</Text></View>}
     <View style={s.tip}><ShieldCheck color={C.teal} size={20}/><Text style={s.tipText}>No discount is promised. Offers are indicative until a tradesperson confirms each home's scope, price, qualifications and booking.</Text></View>
     {joined&&selected.organiser_id!==uid?<MotionPressable onPress={()=>{void leave()}} style={s.leave}>
      <XCircle color={C.coralDark} size={17}/><Text style={s.leaveText}>Leave this group</Text></MotionPressable>:null}
     {selected.organiser_id===uid&&selected.status==='open'?<MotionPressable onPress={()=>{void close()}} style={s.leave}>
      <XCircle size={17} color={C.coralDark}/><Text style={s.leaveText}>Close this group</Text></MotionPressable>:null}
    </>:null}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},head:{padding:17,flexDirection:'row',alignItems:'center',...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},heading:{color:C.ink,marginTop:4,...toolInterface.title},
 new:{backgroundColor:C.darkTeal,paddingHorizontal:15,flexDirection:'row',alignItems:'center',gap:5,...toolInterface.smallAction},
 newText:{fontSize:13,fontWeight:'600',color:'#FFFFFF'},page:{padding:19,paddingBottom:45,...toolInterface.content},
 hero:{backgroundColor:C.darkTeal,padding:23,gap:9,...toolInterface.hero},
 heroTitle:{fontSize:22,fontWeight:'600',color:'#FFFFFF',lineHeight:29},heroSub:{fontSize:12,lineHeight:20,color:'#D5E9E4'},
 heroMini:{fontSize:10,letterSpacing:.4,fontWeight:'500',color:'#C8E6E0'},
 section:{color:C.ink,marginTop:24,marginBottom:13,...toolInterface.section},
 primary:{backgroundColor:C.darkTeal,marginTop:13,
  flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,paddingHorizontal:12,...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 input:{color:C.ink,...toolInterface.input},
 field:{marginBottom:14},label:{color:C.ink,marginBottom:8,...toolInterface.label},
 card:{padding:19,backgroundColor:'#FFFFFF',marginTop:12,...theme.shadow,...toolInterface.panel},
 cardTitle:{color:C.ink,...toolInterface.section},
 chips:{flexDirection:'row',gap:6,flexWrap:'wrap',marginBottom:15},
 chip:{paddingHorizontal:12,paddingVertical:9,borderRadius:17,borderWidth:1,borderColor:C.line},
 chipActive:{backgroundColor:C.tealTint,borderColor:C.teal},
 chipText:{fontSize:12,fontWeight:'500',color:C.muted},chipTextActive:{color:C.teal},
 intro:{color:C.muted,fontSize:12,lineHeight:20,marginBottom:13},
 note:{fontSize:11,color:C.muted,lineHeight:18,marginTop:10},
 empty:{padding:22,backgroundColor:'#FFFFFF',alignItems:'center',gap:9,marginTop:10,...toolInterface.panel},
 group:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#FFFFFF',
  padding:15,marginTop:11,...theme.shadow,...toolInterface.panel},
 groupIcon:{height:43,width:43,borderRadius:15,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 groupTitle:{color:C.ink,...toolInterface.section},groupMeta:{fontSize:11,color:C.muted,marginTop:6},
 count:{fontSize:11,color:C.teal,fontWeight:'500',marginTop:7},
 row:{flexDirection:'row',gap:10,alignItems:'center'},memberNumber:{fontSize:31,fontWeight:'600',color:C.teal},
 memberTarget:{fontSize:12,color:C.muted},
 progress:{height:8,borderRadius:10,backgroundColor:'#E4ECE9',marginTop:15,overflow:'hidden'},
 progressFill:{height:8,backgroundColor:C.teal,borderRadius:10},
 meta:{fontSize:11,color:C.muted,lineHeight:18,marginTop:8},
 joined:{padding:12,borderRadius:16,backgroundColor:C.tealTint,flexDirection:'row',gap:9,alignItems:'center',marginTop:15},
 joinedText:{fontSize:12,fontWeight:'600',color:C.teal},
 secondary:{alignItems:'center',justifyContent:'center',flexDirection:'row',
  gap:8,backgroundColor:C.tealTint,marginTop:9,...toolInterface.secondary},
 secondaryText:{fontSize:12,color:C.teal,fontWeight:'600'},
 money:{fontSize:20,fontWeight:'600',color:C.ink},
 terms:{fontSize:12,lineHeight:20,color:C.ink,marginTop:12},
 tip:{padding:15,borderRadius:18,backgroundColor:C.tealTint,marginTop:17,flexDirection:'row',gap:9},
 tipText:{flex:1,fontSize:11,lineHeight:18,color:C.teal},
 leave:{flexDirection:'row',alignItems:'center',gap:7,alignSelf:'center',padding:15,marginTop:12},
 leaveText:{fontSize:12,fontWeight:'600',color:C.coralDark}
});
