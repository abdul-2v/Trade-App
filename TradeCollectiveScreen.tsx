import {toolInterface} from './ToolInterface';
import CollectiveCostPlanner from './CollectiveCostPlanner';
import {groupProgress,groupStatus,containsCollectivePrivateDetails} from './lib/customerCollectiveIntelligence.mjs';
import {NewGroupOfferScreen} from './CrewManagerScreen';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,RefreshControl,ScrollView,StyleSheet,Switch,Text,TextInput,View} from 'react-native';
import {ArrowLeft,CalendarDays,ChevronRight,Send,Users} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {theme} from './theme';
import {createLatestRequest,makeClientWriteId} from './lib/confirmedWrite.mjs';
import {collectiveOfferExact,collectiveOpen,collectivePence,reviewCollectiveTerms,verifyCollectiveWrite} from './lib/nativeCollectiveTools.mjs';
const C=theme.colors;
type Group={id:string;trade:string;service:string;area_label:string;desired_window:string|null;target_homes:number;member_count:number;status:string;closes_at:string};
type Offer={id:string;collective_id:string;tradesperson_id:string;price_per_home:number;includes_vat:boolean;terms:string;earliest_date:string|null;status:string};
const currency=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
const money=(value:number)=>{const cents=collectivePence(value);return cents===null?'Price unavailable':currency.format(cents/100);};
const GROUP_FIELDS='id,trade,service,area_label,desired_window,target_homes,member_count,status,closes_at';
const OFFER_FIELDS='id,collective_id,tradesperson_id,price_per_home,includes_vat,terms,earliest_date,status';
const vatText=(value:boolean)=>value?'Price includes any applicable VAT':'VAT not included or not confirmed; the full consumer price needs to be agreed';
type Operation={kind:'publish'|'status';value:Offer;previous?:string};
export default function TradeCollectiveScreen({goBack,initialCreate=false}:{goBack:()=>void;initialCreate?:boolean}){
 const [creating,setCreating]=useState(initialCreate);
 const [uid,setUid]=useState(''),[loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false);
 const [groups,setGroups]=useState<Group[]>([]),[offers,setOffers]=useState<Offer[]>([]);
 const [selectedId,setSelectedId]=useState<string|null>(null),[saving,setSaving]=useState(false),[areaFilter,setAreaFilter]=useState('');
 const [price,setPrice]=useState(''),[terms,setTerms]=useState(''),[vat,setVat]=useState(true),[earliest,setEarliest]=useState('');
 const [error,setError]=useState(''),[notice,setNotice]=useState(''),[complete,setComplete]=useState(true),[loadError,setLoadError]=useState('');
 const [review,setReview]=useState<Operation|null>(null),[pending,setPending]=useState<Operation|null>(null);
 const [limit,setLimit]=useState(20),[clock,setClock]=useState(Date.now),[sort,setSort]=useState<'deadline'|'target'>('deadline');
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),60000);return()=>clearInterval(timer);},[]);
 const active=useRef({id:'',selection:null as string|null}),locked=useRef(false),intent=useRef<Operation|null>(null),reads=useRef(createLatestRequest());
 const selected=groups.find(g=>g.id===selectedId)||null;
 const ownOffer=offers.find(o=>o.collective_id===selectedId);
 const clear=()=>{intent.current=null;setPrice('');setTerms('');setEarliest('');setVat(true);setError('');setNotice('');setReview(null);};
 const choose=(id:string|null)=>{if(locked.current||pending)return;active.current.selection=id;setSelectedId(id);clear();};
 const load=useCallback(async(refresh=false)=>{
  if(locked.current)return;
  const current=reads.current.start();
  refresh?setRefreshing(true):setLoading(true);setLoadError('');
  try{
   const {data:a,error:authError}=await supabase.auth.getUser();
   if(!current())return;
   if(authError||!a?.user)throw Error('Sign in or reconnect to see your Collectives.');
   const owner=a.user.id;active.current.id=owner;setUid(owner);
   const [g,o]=await Promise.all([
    supabase.from('trade_collectives').select(GROUP_FIELDS).order('created_at',{ascending:false}).order('id').limit(201),
    supabase.from('trade_collective_offers').select(OFFER_FIELDS).eq('tradesperson_id',owner).order('created_at',{ascending:false}).order('id').limit(201),
   ]);
   if(!current()||active.current.id!==owner)return;
   if(g.error||o.error)throw Error('Could not load groups and offer receipts. Try again.');
   setGroups((g.data||[]).slice(0,200) as Group[]);setOffers((o.data||[]).slice(0,200) as Offer[]);setComplete((g.data?.length??0)<=200&&(o.data?.length??0)<=200);
  }catch(e){if(current())setLoadError(e instanceof Error?e.message:'Could not load Collectives. Try again.');}
  finally{if(current()){setLoading(false);setRefreshing(false);}}
 },[]);
 useEffect(()=>{
  void load();
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   const owner=session?.user?.id??'';
   if(event==='INITIAL_SESSION'||active.current.id===owner)return;
   active.current={id:owner,selection:null};reads.current.invalidate();setCreating(false);setUid('');setSelectedId(null);setGroups([]);setOffers([]);clear();setPending(null);
   setLoading(false);setRefreshing(false);setLoadError('Your account changed. Reload to see its own offers.');
  });
  return()=>{active.current={id:'',selection:null};reads.current.invalidate();subscription.unsubscribe();};
 },[load]);
 useWorkspaceRefresh(uid,'trade-collectives',()=>load(true),saving||loading||refreshing||!!pending);
 const upsertReceipt=(offer:Offer)=>setOffers(old=>[offer,...old.filter(o=>o.id!==offer.id&&o.collective_id!==offer.collective_id)]);
 const exactRead=(value:Offer)=>supabase.from('trade_collective_offers').select(OFFER_FIELDS).eq('id',value.id)
  .eq('collective_id',value.collective_id).eq('tradesperson_id',value.tradesperson_id).maybeSingle();
 const proceed=async(operation:Operation,isRetry=false)=>{
  const {value,previous,kind}=operation;
  const local=()=>active.current.id===value.tradesperson_id&&active.current.selection===value.collective_id;
  if(locked.current||intent.current!==operation||!local())return;
  locked.current=true;reads.current.invalidate();setSaving(true);setLoading(false);setRefreshing(false);setError('');setNotice('');
  const finish=(row:Offer)=>{
   if(!local())return;
   intent.current=null;upsertReceipt(row);setReview(null);setPending(null);
   setNotice(kind==='publish'?'Publication confirmed. Joined households can see your active offer.':row.status==='active'?'Offer restored. Joined households can see it.':'Withdrawal confirmed. This offer is no longer active.');
  };
  try{
   const {data:a,error:authError}=await supabase.auth.getUser();
   if(authError||!local()||a?.user?.id!==value.tradesperson_id)throw Error('Reconnect to the same account before continuing.');
   if(isRetry){
    const previousResult=await exactRead(value);
    if(!previousResult.error&&collectiveOfferExact(previousResult.data,value)){finish(previousResult.data as Offer);return;}
   }
   // Status of a group can change while the review is open. Read only public
   // summary fields; insertion is also checked against current state by RLS.
   if(value.status==='active'){
    const fresh=await supabase.from('trade_collectives').select(GROUP_FIELDS).eq('id',value.collective_id).maybeSingle();
    if(fresh.error)throw Error('Could not confirm whether this group is still open. Retry after reconnecting.');
    if(!collectiveOpen(fresh.data as Group|null)){
     const check=await exactRead(value);
     if(!check.error&&collectiveOfferExact(check.data,value)){finish(check.data as Offer);return;}
     if(local()){
      if(check.error&&isRetry)throw Error('The group closed and the earlier result is not confirmed yet. Retry to check the receipt.');
      intent.current=null;setPending(null);setReview(null);setNotice('This group closed. No new change was sent.');
      setGroups(old=>fresh.data?old.map(g=>g.id===value.collective_id?fresh.data as Group:g):old.filter(g=>g.id!==value.collective_id));
      const own=await supabase.from('trade_collective_offers').select(OFFER_FIELDS)
       .eq('collective_id',value.collective_id).eq('tradesperson_id',value.tradesperson_id).maybeSingle();
      if(local()&&!own.error&&own.data)upsertReceipt(own.data as Offer);
     }
     return;
    }
   }
   if(!local())return;
   setPending(operation);setReview(null);
   const confirmed=await verifyCollectiveWrite<Offer>(
    ()=>kind==='publish'?supabase.from('trade_collective_offers').insert(value).select(OFFER_FIELDS).single()
     :supabase.from('trade_collective_offers').update({status:value.status}).eq('id',value.id)
      .eq('collective_id',value.collective_id).eq('tradesperson_id',value.tradesperson_id).eq('status',previous??'').select(OFFER_FIELDS).maybeSingle(),
    ()=>exactRead(value),value);
   if(confirmed){finish(confirmed);return;}
   // The owner/group unique key can reveal a different offer from another
   // device. Show the actual receipt without claiming it matches this attempt.
   const existing=await supabase.from('trade_collective_offers').select(OFFER_FIELDS)
    .eq('collective_id',value.collective_id).eq('tradesperson_id',value.tradesperson_id).maybeSingle();
   if(!local())return;
   if(!existing.error&&collectiveOfferExact(existing.data,value)){finish(existing.data as Offer);return;}
   if(!existing.error&&existing.data&&(existing.data.id!==value.id||kind==='status'&&existing.data.status!==previous)){
    intent.current=null;upsertReceipt(existing.data as Offer);setPending(null);setNotice('A different offer or status was found. This is your saved receipt, not confirmation of the attempted change.');return;
   }
   setError('The change was not confirmed. Retry the same change to verify it without creating another offer.');
  }catch(e){if(local())setError(e instanceof Error?e.message:'Could not confirm the change. Try again.');}
  finally{locked.current=false;setSaving(false);}
 };
 const submit=()=>{
  if(!selected||!collectiveOpen(selected)||!uid||locked.current||pending||ownOffer)return;
  setError('');setNotice('');
  const result=reviewCollectiveTerms({price,terms,earliest,vat});
  if(result.error||!result.draft){setError(result.error??'Review your offer.');return;}
  if(containsCollectivePrivateDetails(result.draft.terms)){setError('Keep private addresses, full postcodes, phone numbers and emails out of public offer terms.');return;}
  const operation:Operation={kind:'publish',value:{...result.draft,id:makeClientWriteId(),collective_id:selected.id,tradesperson_id:uid,status:'active'}};
  intent.current=operation;setReview(operation);
 };
 const requestStatus=(offer:Offer)=>{
  if(locked.current||pending||offer.tradesperson_id!==uid)return;
  const next=offer.status==='active'?'withdrawn':'active';
  if(next==='active'&&!collectiveOpen(selected))return;
  if(next==='active'&&containsCollectivePrivateDetails(offer.terms)){setError('This saved offer includes private contact or address details and cannot be restored.');return;}
  setError('');setNotice('');const operation:Operation={kind:'status',previous:offer.status,value:{...offer,status:next}};
  intent.current=operation;setReview(operation);
 };
 const back=()=>{
  if(saving)return;
  if(pending){Alert.alert('Change not confirmed','Retry the same change to confirm the saved offer before leaving.',[{text:'Stay',style:'cancel'},{text:'Leave anyway',onPress:()=>{setPending(null);active.current.selection=null;setSelectedId(null);clear();void load(true);}}]);return;}
  if(selectedId){choose(null);return;}
  goBack();
 };
 const groupsToShow=groups.filter(g=>collectiveOpen(g,clock)&&(!areaFilter.trim()||(g.area_label+' '+g.service+' '+g.trade).toLowerCase().includes(areaFilter.trim().toLowerCase())))
 .sort((a,b)=>sort==='target'?(groupProgress(a,clock).remaining??Infinity)-(groupProgress(b,clock).remaining??Infinity)||Date.parse(a.closes_at)-Date.parse(b.closes_at):Date.parse(a.closes_at)-Date.parse(b.closes_at));
 if(creating)return <NewGroupOfferScreen goBack={()=>setCreating(false)} onPublished={()=>{setCreating(false);setNotice('Group offer published.');void load(true)}}/>;
 return <View style={s.root}><View style={s.head}>
  <MotionPressable style={s.back} accessibilityLabel="Back" disabled={saving} onPress={back}>
   <ArrowLeft color={C.ink} size={22}/></MotionPressable>
  <View style={{flex:1}}><Text style={s.eyebrow}>BUSINESS OPPORTUNITIES</Text><Text style={s.heading}>{selectedId?'Collective offer':'Collective groups'}</Text></View>
 </View>
  {loading?<ActivityIndicator color={C.teal} size="large" style={{marginTop:60}}/>:
  loadError&&!pending&&!review?<View style={s.page}><Text accessibilityRole="alert" style={s.meta}>{loadError}</Text><MotionPressable onPress={()=>void load()} style={s.primary}><Text style={s.primaryText}>Reload Collectives</Text></MotionPressable></View>:
  <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"
   refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{if(!pending&&!review)void load(true)}} tintColor={C.teal}/>}>
   {selectedId?<><View style={s.hero}><Text style={s.eyebrowLight}>HOUSEHOLD GROUP WORK</Text><Text style={s.heroTitle}>{selected?.service??'Saved group offer'}</Text>
     <Text style={s.heroText}>{selected?selected.trade+' · '+selected.area_label:'Group details are no longer available.'}</Text>
     {selected?<Text style={s.heroText}>{selected.member_count} interested household{selected.member_count===1?'':'s'} · target {selected.target_homes} · {groupStatus(selected,clock)}</Text>:null}
     {selected?.desired_window?<Text style={s.heroText}>Preferred: {selected.desired_window}</Text>:null}
    </View>
    <View style={s.card}><Text style={s.cardTitle}>Your indicative offer</Text>
     {notice?<Text accessibilityLiveRegion="polite" style={s.meta}>{notice}</Text>:null}
     {error?<Text accessibilityRole="alert" style={s.meta}>{error}</Text>:null}
     {pending?<MotionPressable disabled={saving} style={s.primary} onPress={()=>void proceed(pending,true)}>
      {saving?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>Retry same change</Text>}
     </MotionPressable>:review?<View>
      <Text style={s.description}>{review.kind==='publish'?'Review before publishing':review.value.status==='active'?'Restore this saved offer?':'Withdraw this saved offer?'}</Text>
      <Text style={s.price}>{money(review.value.price_per_home)} per home</Text>{selected&&groupProgress(selected,clock).valid&&review.value.includes_vat?<Text style={s.meta}>If all {selected.member_count} interested households proceed at this price: {currency.format((collectivePence(review.value.price_per_home)||0)*selected.member_count/100)} indicative value. Not confirmed work.</Text>:null}
      <Text style={s.meta}>{vatText(review.value.includes_vat)}{review.value.earliest_date?' · Earliest '+review.value.earliest_date:''}</Text>
      <Text style={s.description}>{review.value.terms}</Text>
      <Text style={s.meta}>{review.value.status==='active'?'Joined households can see an active offer. Confirm final scope, price and dates individually.':'Your saved receipt remains, but this offer will no longer be active.'}</Text>
      <MotionPressable disabled={saving} style={s.primary} onPress={()=>void proceed(review)}><Text style={s.primaryText}>{review.kind==='publish'?'Confirm and publish':review.value.status==='active'?'Confirm restoration':'Confirm withdrawal'}</Text></MotionPressable>
      <MotionPressable disabled={saving} style={s.secondary} onPress={()=>{if(!locked.current){intent.current=null;setReview(null);setError('');}}}><Text style={s.secondaryText}>{review.kind==='publish'?'Edit offer':'Cancel'}</Text></MotionPressable>
     </View>:ownOffer?<><Text style={s.price}>{money(ownOffer.price_per_home)} per home</Text>
       <Text style={s.meta}>{vatText(ownOffer.includes_vat)} · {ownOffer.status==='active'?'Active offer':'Withdrawn offer'}</Text>
       {ownOffer.earliest_date?<Text style={s.meta}>Earliest available: {ownOffer.earliest_date}</Text>:null}
       <Text style={s.description}>{ownOffer.terms}</Text>
       {ownOffer.status==='active'||collectiveOpen(selected)?<MotionPressable disabled={saving} style={s.secondary} onPress={()=>requestStatus(ownOffer)}>
        <Text style={s.secondaryText}>{ownOffer.status==='active'?'Withdraw this offer':'Restore previous offer'}</Text>
       </MotionPressable>:<Text style={s.meta}>This group is no longer open to restored offers.</Text>}
      </>:!collectiveOpen(selected)?
       <Text style={s.meta}>This group is no longer open to new offers.</Text>:
       <><Text style={s.description}>Set a real price per household and explain what is included. Do not claim a saving unless you have a valid comparable standard price.</Text>
         <Text style={s.label}>Indicative price per home (£) *</Text>
         <TextInput accessibilityLabel="Indicative price per home" value={price} onChangeText={setPrice} style={s.input} keyboardType="decimal-pad" placeholder="e.g. 65.00" placeholderTextColor="#95A2A2"/>
         <Text style={s.label}>Included work and conditions *</Text>
         <TextInput accessibilityLabel="Included work and conditions" value={terms} onChangeText={setTerms} style={[s.input,{minHeight:115,textAlignVertical:'top'}]} multiline
           placeholder="e.g. Standard gutter clean for a two-storey home, accessible ladder access, excluding repairs"
           placeholderTextColor="#95A2A2"/>
         <Text style={s.label}>Earliest available date (optional)</Text>
         <TextInput accessibilityLabel="Earliest available date" value={earliest} onChangeText={setEarliest} style={s.input} placeholder="YYYY-MM-DD" placeholderTextColor="#95A2A2"/>
         <View style={s.switchRow}><Text style={[s.meta,{flex:1}]}>Price includes any applicable VAT</Text>
           <Switch value={vat} onValueChange={setVat} trackColor={{true:C.teal}}/></View>
         <MotionPressable disabled={saving} onPress={()=>{void submit()}} style={s.primary}>
          {saving?<ActivityIndicator color="#FFFFFF"/>:<><Send size={18} color="#FFFFFF"/><Text style={s.primaryText}>Review group offer</Text></>}</MotionPressable>
        </>}
    </View>
    {uid&&selected?<CollectiveCostPlanner key={uid+':'+selected.id} advertised={ownOffer?.price_per_home??price} target={selected.target_homes} interested={selected.member_count}/>:null}
    <View style={s.info}><Users size={21} color={C.teal}/><Text style={s.infoText}>Tradarr doesn't share participant identities or exact addresses. Interested households contact you individually, and the final scope, dates and cost must be agreed with each one.</Text></View>
   </>:<>
    <View style={s.hero}><Users color="#D0E8E1" size={27}/><Text style={s.heroTitle}>One local route. Several customers.</Text>
     <Text style={s.heroText}>Find groups of nearby homeowners requesting the same service. Publish your actual per-home offer and arrange work directly with each customer.</Text></View>
    {notice?<Text accessibilityLiveRegion="polite" style={s.meta}>{notice}</Text>:null}
    <MotionPressable style={s.primary} onPress={()=>setCreating(true)}><Text style={s.primaryText}>+ Post a group offer</Text></MotionPressable>
    <Text style={s.section}>Browse service groups</Text>
    <TextInput value={areaFilter} onChangeText={setAreaFilter} style={s.input}
      placeholder="Filter by local area or service" placeholderTextColor="#95A2A2"/><MotionPressable accessibilityLabel="Change group order" style={s.secondary} onPress={()=>setSort(v=>v==='deadline'?'target':'deadline')}><Text style={s.secondaryText}>{sort==='deadline'?'Closing soonest':'Closest to household goal'}</Text></MotionPressable>
    {!complete?<Text style={s.meta}>Only recent groups and offer receipts are shown.</Text>:null}
    {groupsToShow.length?groupsToShow.slice(0,limit).map(g=>
      <MotionPressable key={g.id} style={s.groupCard} onPress={()=>choose(g.id)}>
       <View style={s.groupIcon}><Users size={22} color={C.teal}/></View>
       <View style={{flex:1}}><Text style={s.groupTitle}>{g.service}</Text>
        <Text style={s.meta}>{g.trade} · {g.area_label}</Text>
        <Text style={s.count}>{g.member_count} interested · target {g.target_homes} · {groupProgress(g,clock).valid?(groupProgress(g,clock).remaining===0?'Goal reached':groupProgress(g,clock).remaining+' to goal'):'Count unavailable'}</Text>
        {offers.some(o=>o.collective_id===g.id)?<Text style={s.meta}>Your offer is already recorded</Text>:null}
       </View><ChevronRight color={C.teal} size={19}/>
      </MotionPressable>):
      <View style={s.empty}><CalendarDays color={C.teal} size={30}/>
       <Text style={s.meta}>No matching open neighbourhood groups right now. Try another area or check again later.</Text>
      </View>}
    {groupsToShow.length>limit?<MotionPressable style={s.secondary} onPress={()=>setLimit(n=>n+20)}><Text style={s.secondaryText}>Show more groups</Text></MotionPressable>:null}
    {offers.length?<><Text style={s.section}>Your offer receipts</Text>
     {offers.slice(0,limit).map(o=><MotionPressable key={o.id} style={s.groupCard} onPress={()=>choose(o.collective_id)}>
      <View style={s.groupIcon}><Send color={C.teal} size={21}/></View>
      <View style={{flex:1}}><Text style={s.groupTitle}>{groups.find(g=>g.id===o.collective_id)?.service??'Saved group offer'}</Text>
      <Text style={s.meta}>{money(o.price_per_home)} per home · {o.status==='active'?'Active offer':'Withdrawn offer'}</Text></View>
      <ChevronRight color={C.teal} size={19}/>
     </MotionPressable>)}
     {offers.length>limit?<MotionPressable style={s.secondary} onPress={()=>setLimit(n=>n+20)}><Text style={s.secondaryText}>Show more receipts</Text></MotionPressable>:null}
    </>:null}
   </>}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.proBackground},head:{padding:18,flexDirection:'row',alignItems:'center',...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},
 eyebrowLight:{fontSize:10,letterSpacing:.4,fontWeight:'500',color:'#C7E6DE'},
 heading:{color:C.ink,marginTop:4,...toolInterface.title},
 page:{padding:19,paddingBottom:45,...toolInterface.content},
 hero:{padding:23,backgroundColor:C.darkTeal,gap:10,...toolInterface.hero},
 heroTitle:{fontSize:22,color:'#FFFFFF',fontWeight:'600',lineHeight:28},
 heroText:{fontSize:12,color:'#D7E7E4',lineHeight:19},
 section:{color:C.ink,marginTop:23,marginBottom:12,...toolInterface.section},
 card:{backgroundColor:'#FFFFFF',padding:19,marginTop:15,...theme.shadow,...toolInterface.panel},
 cardTitle:{color:C.ink,...toolInterface.section},
 input:{color:C.ink,marginBottom:12,...toolInterface.input},
 label:{color:C.ink,marginTop:16,marginBottom:8,...toolInterface.label},
 description:{fontSize:12,color:C.muted,lineHeight:19,marginTop:12},
 price:{fontSize:26,fontWeight:'600',color:C.teal,marginTop:15},
 meta:{fontSize:11,color:C.muted,lineHeight:18,marginTop:7},
 switchRow:{flexDirection:'row',alignItems:'center',gap:12,marginTop:12},
 primary:{backgroundColor:C.darkTeal,marginTop:18,paddingHorizontal:13,
  flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 secondary:{backgroundColor:C.tealTint,marginTop:15,alignItems:'center',justifyContent:'center',...toolInterface.secondary},
 secondaryText:{fontSize:12,color:C.teal,fontWeight:'600'},
 groupCard:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#FFFFFF',
  padding:15,marginTop:11,...theme.shadow,...toolInterface.panel},
 groupIcon:{height:43,width:43,borderRadius:15,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 groupTitle:{color:C.ink,...toolInterface.section},count:{fontSize:11,color:C.teal,fontWeight:'500',marginTop:7},
 info:{marginTop:16,backgroundColor:C.tealTint,borderRadius:19,padding:15,flexDirection:'row',gap:10},
 infoText:{flex:1,fontSize:11,color:C.teal,lineHeight:18},
 empty:{padding:24,backgroundColor:'#FFFFFF',alignItems:'center',marginTop:12,gap:9,...toolInterface.panel}
});
