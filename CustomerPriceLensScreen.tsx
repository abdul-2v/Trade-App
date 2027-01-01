import {toolInterface} from './ToolInterface';
import {WorkspaceSummary,RecordProgress} from './ToolWorkspaceSummary';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,BarChart3,ChevronRight,FileText,Plus,Scale,ShieldCheck,Trash2,TrendingUp} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {confirmedWrite,makeClientWriteId} from './lib/confirmedWrite.mjs';
import {VAT_OPTIONS,comparablePrices,priceLensView,buildLensQuote,sameLensQuote,quoteReview,depositLabel,poundText,readAmount,readDeposit,vatLabel,type LensQuote,type VatStatus} from './lib/customerPriceLens';
import {theme} from './theme';
const C=theme.colors;
type Trade='Plumber'|'Electrician'|'Builder'|'Heating'|'Locksmith'|'Carpenter'|'Roofer'|'Multi-trade'|'Mechanic'|'Engineer'|'Gas Engineer'|'Handyman'|'Painter & Decorator'|'Plasterer'|'Tiler'|'Bricklayer'|'Landscaper'|'Groundworker'|'Glazier'|'Flooring Fitter'|'Drainage Engineer'|'HVAC Engineer'|'Welder'|'Joiner'|'Appliance Repair'|'Other';
const tradeOptions:Trade[]=['Plumber','Electrician','Builder','Heating','Locksmith','Carpenter','Roofer','Multi-trade','Mechanic','Engineer','Gas Engineer','Handyman','Painter & Decorator','Plasterer','Tiler','Bricklayer','Landscaper','Groundworker','Glazier','Flooring Fitter','Drainage Engineer','HVAC Engineer','Welder','Joiner','Appliance Repair','Other'];
type Check={id:string;customer_id:string;title:string;trade:string;quotes:LensQuote[];created_at:string;updated_at:string};
type Received={id:string;job_id:string|null;urgent_request_id:string|null;document:{
 business_name?:string;title?:string;total?:number;scope_included?:string|null;scope_excluded?:string|null;
 deposit_percent?:number;vat_rate?:number;vat_amount?:number;quote_no?:number;optional_extras?:unknown[]
};decision:string;delivered_at:string};
type LeaveGuard=React.RefObject<((leave:()=>void)=>void)|null>;
const fields='id,customer_id,title,trade,quotes,created_at,updated_at';
const vatOptions=Object.entries(VAT_OPTIONS) as [VatStatus,string][];
const nextStamp=(stamp:string)=>new Date(Math.max(Date.now(),Date.parse(stamp)+1)).toISOString();
function Field({label,value,change,placeholder,multi,maxLength,numeric,editable}:{label:string;value:string;change:(v:string)=>void;placeholder?:string;multi?:boolean;maxLength:number;numeric?:boolean;editable:boolean}){
 return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} editable={editable} maxLength={maxLength} value={value} onChangeText={change}
  placeholder={placeholder} placeholderTextColor={C.muted} keyboardType={numeric?'decimal-pad':'default'}
  multiline={multi} textAlignVertical={multi?'top':'center'} style={[s.input,multi&&{minHeight:76}]}/></View>;
}
function Terms({included,excluded,vat,deposit}:{included?:string|null;excluded?:string|null;vat:string;deposit:string}){
 return <>
  <Text style={included?s.scope:s.warning}>{included?'Included: '+included:'Included work not stated'}</Text>
  <Text style={excluded?s.scope:s.warning}>{excluded?'Excluded: '+excluded:'Exclusions not stated'}</Text>
  <Text style={s.meta}>VAT: {vat}</Text><Text style={s.meta}>Deposit: {deposit}</Text>
 </>;
}

export default function CustomerPriceLensScreen({goBack,openQuoteCentre,leaveGuard}:{goBack:()=>void;openQuoteCentre:()=>void;leaveGuard?:LeaveGuard}){
 const [uid,setUid]=useState(''),[loading,setLoading]=useState(true),[refreshing,setRefreshing]=useState(false);
 const [checks,setChecks]=useState<Check[]>([]),[received,setReceived]=useState<Received[]>([]);
 const [screen,setScreen]=useState<'list'|'new'|'edit'>('list'),[selectedId,setSelectedId]=useState<string|null>(null);
 const [title,setTitle]=useState(''),[trade,setTrade]=useState<Trade>('Plumber');
 const [name,setName]=useState(''),[amount,setAmount]=useState(''),[included,setIncluded]=useState(''),[excluded,setExcluded]=useState('');
 const [vat,setVat]=useState<VatStatus>('unknown'),[deposit,setDeposit]=useState(''),[confirmedTotal,setConfirmedTotal]=useState(''),[saving,setSaving]=useState(false);
 const [extraQuoteTerms,setExtraQuoteTerms]=useState(false);
 const [loadError,setLoadError]=useState(''),[checkError,setCheckError]=useState(''),[proposalsError,setProposalsError]=useState(''),[writeError,setWriteError]=useState('');
 const [pending,setPending]=useState<'create'|'add'|null>(null);
 const readLock=useRef(false),writeLock=useRef(false),mounted=useRef(false),owner=useRef(''),authEpoch=useRef(0);
 const createId=useRef<string|null>(null),quoteDraft=useRef<LensQuote|null>(null);
 const selected=checks.find(x=>x.id===selectedId)||null;
 const locked=loading||refreshing||saving;
 const canSave=!!uid&&!locked&&!checkError;
 const dirty=screen==='new'?!!title.trim()||trade!=='Plumber':screen==='edit'&&(!!(name.trim()||amount.trim()||included.trim()||excluded.trim()||deposit.trim()||confirmedTotal.trim())||vat!=='unknown');
 const load=useCallback(async(refresh=false)=>{
  if(readLock.current||writeLock.current)return;
  readLock.current=true;const epoch=authEpoch.current;
  refresh?setRefreshing(true):setLoading(true);
  try{
   const {data:user,error}=await supabase.auth.getUser();
   if(!mounted.current||authEpoch.current!==epoch)return;
   const next=user.user?.id||'';
   if(owner.current!==next){
    owner.current=next;setUid(next);setChecks([]);setReceived([]);setSelectedId(null);
    setTitle('');setTrade('Plumber');setName('');setAmount('');setIncluded('');setExcluded('');setDeposit('');setConfirmedTotal('');setVat('unknown');
    setExtraQuoteTerms(false);setWriteError('');setPending(null);createId.current=null;quoteDraft.current=null;setScreen('list');
   }
   if(!next){setLoadError(error&&error.name!=='AuthSessionMissingError'?'Could not verify your account. Check your connection.':'Sign in to view your private comparisons.');return;}
   setLoadError('');
   const [c,r]=await Promise.allSettled([
    supabase.from('customer_price_checks').select(fields).eq('customer_id',next).order('updated_at',{ascending:false}).limit(100),
    supabase.from('trade_customer_proposals').select('id,job_id,urgent_request_id,document,decision,delivered_at')
     .eq('customer_id',next).order('delivered_at',{ascending:false}).limit(100)
   ]);
   if(!mounted.current||authEpoch.current!==epoch||owner.current!==next)return;
   if(c.status==='fulfilled'&&!c.value.error){setChecks((c.value.data||[]) as Check[]);setCheckError('');}
   else setCheckError('Could not refresh your saved comparisons. Try again before editing.');
   if(r.status==='fulfilled'&&!r.value.error){setReceived((r.value.data||[]) as Received[]);setProposalsError('');}
   else setProposalsError('Could not refresh proposals. Your manual comparisons are separate.');
  }catch{if(mounted.current&&authEpoch.current===epoch)setLoadError('Could not load Price Lens. Check your connection and try again.');}
  finally{readLock.current=false;if(mounted.current&&authEpoch.current===epoch){setLoading(false);setRefreshing(false);}}
 },[]);
 useEffect(()=>{
  mounted.current=true;void load();
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event==='INITIAL_SESSION'||session?.user?.id===owner.current)return;
   authEpoch.current++;owner.current='';setUid('');setChecks([]);setReceived([]);setSelectedId(null);
   setTitle('');setTrade('Plumber');setName('');setAmount('');setIncluded('');setExcluded('');setDeposit('');setConfirmedTotal('');setVat('unknown');
   setExtraQuoteTerms(false);setWriteError('');setPending(null);createId.current=null;quoteDraft.current=null;setScreen('list');
   setLoading(false);setRefreshing(false);setLoadError('Your account changed. Reload Price Lens to see its own comparisons.');
  });
  return()=>{mounted.current=false;authEpoch.current++;subscription.unsubscribe();};
 },[load]);
 useWorkspaceRefresh(uid,'price-lens',()=>load(true),locked);
 const beginWrite=()=>{
  if(readLock.current||writeLock.current||!uid||owner.current!==uid||checkError)return false;
  writeLock.current=true;setSaving(true);setWriteError('');return true;
 };
 const finishWrite=()=>{writeLock.current=false;if(mounted.current)setSaving(false);};
 const fetchCheck=(id:string)=>supabase.from('customer_price_checks').select(fields).eq('id',id).eq('customer_id',uid).maybeSingle();
 const currentOwner=()=>mounted.current&&!!uid&&owner.current===uid;
 const updateCheck=(row:Check)=>{if(currentOwner()&&row.customer_id===uid)setChecks(old=>[row,...old.filter(x=>x.id!==row.id)]);};
 const clearDraft=()=>{
  setName('');setAmount('');setIncluded('');setExcluded('');setDeposit('');setConfirmedTotal('');setVat('unknown');setExtraQuoteTerms(false);
  quoteDraft.current=null;setPending(null);
 };
 const create=async()=>{
  if(title.trim().length<3){setWriteError('Enter a job name with at least three characters.');return;}
  if(!beginWrite())return;
  try{
   const id=createId.current??makeClientWriteId();createId.current=id;
   const draft={id,customer_id:uid,title:title.trim(),trade,quotes:[]};
   setPending('create');
   const saved=await confirmedWrite<Check>({
    write:()=>supabase.from('customer_price_checks').insert(draft).select(fields).single(),
    verify:()=>fetchCheck(id),
    matches:row=>row?.id===id&&row.customer_id===uid&&row.title===draft.title&&row.trade===draft.trade&&Array.isArray(row.quotes)&&row.quotes.length===0
   });
   if(!currentOwner())return;
   updateCheck(saved);setSelectedId(saved.id);setScreen('edit');setTitle('');setPending(null);createId.current=null;
  }catch{if(currentOwner())setWriteError('Could not confirm the comparison was created. Retry creation to check the same record without making a duplicate.');}
  finally{finishWrite();}
 };
 const append=async()=>{
  if(!selected||writeLock.current)return;
  const price=readAmount(amount),dep=readDeposit(deposit),final=vat==='excluded'&&confirmedTotal.trim()?readAmount(confirmedTotal):null;
  if(!quoteDraft.current&&vat==='excluded'&&confirmedTotal.trim()&&(final===null||price===null||final<price)){setWriteError('Enter the confirmed total, including VAT and mandatory charges, at least as much as the quoted amount. Leave blank if not confirmed.');return;}
  if(!quoteDraft.current&&(name.trim().length<2||price==null||dep==='invalid')){
   setWriteError('Enter a company name, a positive amount up to £1,000,000 (up to two decimals), and a deposit between 0% and 100% or leave it blank.');return;
  }
  if(selected.quotes.length>=10&&!quoteDraft.current){setWriteError('This comparison already has ten quotations.');return;}
  if(!beginWrite())return;
  try{
   const id=selected.id,retry=!!quoteDraft.current;
   const draft=quoteDraft.current??buildLensQuote({
    id:makeClientWriteId(),name:name.trim(),amount:price!,vat_included:vat==='included'||vat==='not_applicable',vat_status:vat,
    included:included.trim(),excluded:excluded.trim(),deposit_percent:dep as number|null,...(final!=null?{confirmed_total:final}:{})
   });
   quoteDraft.current=draft;setPending('add');
   let base=selected;
   if(retry){
    const latest=await fetchCheck(id);
    if(!currentOwner())return;
    if(latest.error||!latest.data){setWriteError('Could not confirm the quote. Keep the draft and retry once the saved comparison is available.');return;}
    base=latest.data as Check;
    if(base.quotes.some(q=>q.id===draft.id)){
     if(!base.quotes.some(q=>sameLensQuote(q,draft))){setWriteError('A quote with this ID has different details. Refresh the comparison before retrying.');return;}
     updateCheck(base);clearDraft();return;
    }
    if(base.updated_at!==selected.updated_at){
     updateCheck(base);setWriteError('The comparison changed on another device. Review the latest quotes, then retry saving yours.');return;
    }
   }
   if(base.quotes.length>=10){setWriteError('This comparison already has ten quotations. Remove a quote before retrying this draft.');return;}
   const saved=await confirmedWrite<Check>({
    write:()=>supabase.from('customer_price_checks').update({quotes:[...base.quotes,draft],updated_at:nextStamp(base.updated_at)})
     .eq('id',id).eq('customer_id',uid).eq('updated_at',base.updated_at).select(fields).maybeSingle(),
    verify:()=>fetchCheck(id),matches:row=>row?.id===id&&row.customer_id===uid&&row.quotes.some(q=>sameLensQuote(q,draft))
   });
   if(currentOwner()){updateCheck(saved);clearDraft();}
  }catch{if(currentOwner())setWriteError('Could not confirm the quote was saved. Your draft is still here. Retry the same quote to check whether it was saved or whether the list changed.');}
  finally{finishWrite();}
 };
 const deleteQuote=(id:string)=>{
  if(!selected||!canSave)return;
  Alert.alert('Remove this quote?','This removes it from your saved comparison, not the original document.',
   [{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:async()=>{
    if(!beginWrite())return;
    try{
     const saved=await confirmedWrite<Check>({
      write:()=>supabase.from('customer_price_checks').update({quotes:selected.quotes.filter(q=>q.id!==id),updated_at:nextStamp(selected.updated_at)})
       .eq('id',selected.id).eq('customer_id',uid).eq('updated_at',selected.updated_at).select(fields).maybeSingle(),
      verify:()=>fetchCheck(selected.id),matches:row=>row?.id===selected.id&&row.customer_id===uid&&!row.quotes.some(q=>q.id===id)
     });
     if(currentOwner())updateCheck(saved);
    }catch{if(currentOwner())setWriteError('Could not confirm removal. Refresh the comparison and review the latest quotes before retrying.');}
    finally{finishWrite();}
   }}]);
 };
 const deleteCheck=()=>{
  if(!selected||!canSave||pending)return;
  Alert.alert('Delete comparison?',selected.title,[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:async()=>{
   if(!beginWrite())return;
   try{
    await confirmedWrite<{id:string}|null>({
     write:async()=>{
      const result=await supabase.from('customer_price_checks').delete().eq('id',selected.id).eq('customer_id',uid)
       .eq('updated_at',selected.updated_at).select('id').maybeSingle();
      return !result.error&&result.data?.id===selected.id?{data:null,error:null}:{data:{id:selected.id},error:result.error};
     },
     verify:()=>fetchCheck(selected.id),matches:row=>row===null
    });
    if(currentOwner()){setChecks(old=>old.filter(x=>x.id!==selected.id));setSelectedId(null);setScreen('list');clearDraft();}
   }catch{if(currentOwner())setWriteError('Could not confirm deletion. Refresh and check whether the comparison changed before trying again.');}
   finally{finishWrite();}
  }}]);
 };
 const groups=useMemo(()=>{
  const map=new Map<string,Received[]>();
  for(const r of received){
   const key=r.job_id?'job:'+r.job_id:r.urgent_request_id?'urgent:'+r.urgent_request_id:'proposal:'+r.id;
   const curr=map.get(key)||[];curr.push(r);map.set(key,curr);
  }
  return [...map.entries()];
 },[received]);
 const backToList=()=>{setWriteError('');setSelectedId(null);setTitle('');setTrade('Plumber');createId.current=null;clearDraft();setScreen('list');};
 const requestLeave=(leave:()=>void)=>{
  if(writeLock.current)return;
  if(dirty||pending)Alert.alert('Leave this draft?','Check the saved comparison again before repeating an unconfirmed change.',[
   {text:'Keep editing',style:'cancel'},{text:'Leave',style:'destructive',onPress:()=>{if(!writeLock.current){leave();if(pending)void load(true);}}}
  ]);else leave();
 };
 useEffect(()=>{
  if(!leaveGuard)return;leaveGuard.current=requestLeave;
  return()=>{if(leaveGuard.current===requestLeave)leaveGuard.current=null;};
 },[dirty,pending,leaveGuard]);
 const back=()=>requestLeave(screen==='list'?goBack:backToList);
 const comparison=selected?comparablePrices(selected.quotes):null;
 return <View style={s.root}><View style={s.head}><MotionPressable accessibilityLabel="Go back" style={s.back} onPress={back} disabled={saving}><ArrowLeft color={C.ink} size={22}/></MotionPressable><View style={{flex:1,minWidth:0}}>
   <Text style={s.eyebrow}>PRICE INTELLIGENCE</Text><Text style={s.heading}>{screen==='edit'?'Price comparison':screen==='new'?'New price check':'Price Lens'}</Text>
  </View>{screen==='list'&&!loadError?<MotionPressable accessibilityLabel="New price check" disabled={!canSave} onPress={()=>setScreen('new')} style={[s.new,!canSave&&s.disabled]}><Plus color={C.white} size={18}/><Text style={s.newText}>New</Text></MotionPressable>:null}</View>
  {loading?<ActivityIndicator color={C.teal} size="large" style={{marginTop:70}}/>:
  <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"
   refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>void load(true)} tintColor={C.teal}/>}>
  {loadError?<View style={s.errorPanel}><Scale color={C.coralDark} size={28}/><Text style={s.cardTitle}>Price Lens unavailable</Text>
    <Text style={s.meta}>{loadError}</Text><MotionPressable onPress={()=>void load(true)} disabled={refreshing} style={s.primary} accessibilityLabel="Try loading price comparisons again"><Text style={s.primaryText}>Try again</Text></MotionPressable>
  </View>:<>
   {checkError?<View style={s.card}><Text style={s.status} accessibilityLiveRegion="polite">{checkError}</Text><MotionPressable onPress={()=>void load(true)} disabled={refreshing} style={s.primary} accessibilityLabel="Retry saved comparisons"><Text style={s.primaryText}>Refresh saved comparisons</Text></MotionPressable></View>:null}
   {screen==='list'?<>
    <WorkspaceSummary kind="compare" kicker="Price intelligence" title="Compare the actual work, not just the total." description="Review scope, exclusions, VAT and deposits side by side." metrics={[...(!proposalsError?[{value:received.length,label:'Received proposals'}]:[]),...(!checkError?[{value:checks.length,label:'Saved comparisons'}]:[])]}/>
    <Text style={s.section}>Quotes received in Tradar</Text>
    {proposalsError?<View style={s.card}><Text style={s.status} accessibilityLiveRegion="polite">{proposalsError}</Text><MotionPressable onPress={()=>void load(true)} disabled={refreshing} style={s.textAction} accessibilityLabel="Retry proposals"><Text style={s.textActionText}>Retry proposals</Text></MotionPressable></View>:null}
    {groups.length?groups.map(([key,g])=><View key={key} style={s.card}><Text style={s.cardTitle}>{g[0].document?.title||'Tradar job'}</Text>
      <Text style={s.meta}>Original proposals · same job does not guarantee the same scope</Text>
      {g.map(q=><View key={q.id} style={s.quoteDetail}><View style={s.row}><View style={{flex:1,minWidth:0}}><Text style={s.quoteName}>{q.document?.business_name||'Tradesperson'}</Text>
        <Text style={s.meta}>{q.document?.quote_no?'Quote '+q.document.quote_no+' · ':''}{q.decision||'No decision'}</Text></View><Text style={s.price}>{poundText(q.document?.total)}</Text></View>
       <Terms included={q.document?.scope_included} excluded={q.document?.scope_excluded}
         vat={typeof q.document?.vat_amount==='number'&&q.document.vat_amount>=0?(q.document.vat_amount>0?poundText(q.document.vat_amount)+' shown on proposal':'No VAT shown on proposal'):'Not stated'}
         deposit={depositLabel(q.document?.deposit_percent)}/>
       {!!q.document?.optional_extras?.length?<Text style={s.warning}>Optional extras listed. Review the original proposal to see their terms.</Text>:null}
      </View>)}
      <MotionPressable accessibilityLabel="Review original proposals" onPress={openQuoteCentre} style={s.textAction}><Text style={s.textActionText}>Review original proposals</Text><ChevronRight size={17} color={C.teal}/></MotionPressable>
     </View>):!proposalsError?<View style={s.empty}><FileText size={29} color={C.teal}/><Text style={s.meta}>No proposals delivered inside Tradar yet. You can still compare quotes received elsewhere.</Text></View>:null}
    <Text style={s.section}>My saved comparisons</Text>
    {checks.length?checks.map(q=><MotionPressable key={q.id} accessibilityLabel={'Open comparison '+q.title} onPress={()=>{setSelectedId(q.id);setScreen('edit');}} style={s.listCard}>
      <View style={s.iconBox}><BarChart3 color={C.teal} size={22}/></View><View style={{flex:1,minWidth:0}}><Text style={s.quoteName}>{q.title}</Text><Text style={s.meta}>{q.trade} · {q.quotes.length} quotes entered</Text></View><ChevronRight color={C.teal} size={20}/></MotionPressable>):
      <View style={s.empty}><TrendingUp color={C.teal} size={29}/><Text style={s.meta}>Add quotes from two companies to see the differences clearly.</Text><MotionPressable accessibilityLabel="Start a comparison" disabled={!canSave} onPress={()=>setScreen('new')} style={[s.primary,!canSave&&s.disabled]}><Plus size={18} color={C.white}/><Text style={s.primaryText}>Start a comparison</Text></MotionPressable></View>}
   </>:screen==='new'?<>
    <Text style={s.intro}>Compare contractor quotes for the same job. This does not publish prices, send a proposal or book anyone.</Text>
    <View style={s.card}><Field label="Job name" value={title} change={setTitle} maxLength={140} editable={!locked&&!pending} placeholder="e.g. Replace three radiators"/>
     <Text style={s.label}>Trade category</Text><View style={s.chips}>{tradeOptions.map(t=><MotionPressable key={t} accessibilityLabel={t} accessibilityRole="radio" accessibilityState={{checked:trade===t}} disabled={locked||!!pending} onPress={()=>setTrade(t)} style={[s.chip,trade===t&&s.chipSelected]}><Text style={[s.chipText,trade===t&&s.chipTextSelected]}>{t}</Text></MotionPressable>)}</View>
     {writeError?<Text style={s.status} accessibilityLiveRegion="polite">{writeError}</Text>:null}
     <MotionPressable accessibilityLabel="Create price check" onPress={create} disabled={!canSave} style={[s.primary,!canSave&&s.disabled]}>{saving?<ActivityIndicator color={C.white}/>:<Text style={s.primaryText}>{pending==='create'?'Retry creation':'Create price check'}</Text>}</MotionPressable>
    </View>
   </>:selected?<>
    <View style={s.hero}><Text style={s.heroMini}>PRIVATE PRICE CHECK · {selected.trade.toUpperCase()}</Text><Text style={s.heroTitle}>{selected.title}</Text><Text style={s.heroSub}>{selected.quotes.length} quotations recorded</Text></View>
    <View style={s.card}><Text style={s.cardTitle}>Compare quote terms</Text>
     {selected.quotes.map((raw,index)=>{const q=priceLensView(raw),review=quoteReview(raw);return <View key={q.id} style={s.quoteDetail}>
      <View style={s.row}><View style={{flex:1,minWidth:0}}><Text style={s.quoteName}>{q.name||'Unnamed quote'}</Text><Text style={s.meta}>Quote {index+1} · As quoted</Text></View>
       <Text style={s.price}>{poundText(q.amount)}</Text><MotionPressable accessibilityLabel={'Remove quote '+q.name} disabled={!canSave} onPress={()=>deleteQuote(q.id)} style={{padding:10}}><Trash2 color={C.coralDark} size={17}/></MotionPressable></View>
      <Terms included={q.included} excluded={q.excluded} vat={vatLabel(q)} deposit={depositLabel(q.deposit_percent,!q.vat_status)}/>{q.timeframe?<Text style={s.meta}>Timeframe: {q.timeframe}</Text>:null}{q.notes?<Text style={s.meta}>Notes: {q.notes}</Text>:null}
      {review.payable!=null?<Text style={s.scope}>Recorded payable total: {poundText(review.payable/100)}</Text>:null}
      {review.illustrativeDeposit!=null?<Text style={s.meta}>If the deposit is based on the payable total: {poundText(review.illustrativeDeposit/100)} upfront · {poundText((review.payable!-review.illustrativeDeposit)/100)} balance. Confirm the payment basis.</Text>:null}
      {review.missing.length?<View style={s.reviewBox}><Text style={s.extraTitle}>Clarify before agreeing</Text>{review.missing.map(question=><Text key={question} style={s.meta}>• {question}</Text>)}</View>:null}
     </View>;})}
     {comparison&&'difference' in comparison?<View style={s.reviewBox}><Text style={s.extraTitle}>Lowest recorded payable total: {poundText(comparison.lowest)}</Text><Text style={s.scope}>{comparison.cheapest?.join(', ')}{comparison.cheapest&&comparison.cheapest.length>1?' (tie)':''}</Text><Text style={s.scope}>Difference between recorded totals: {poundText(comparison.difference)}</Text></View>:null}
     <Text style={s.noteText}>{comparison?.message}</Text>
     <Text style={s.noteText}>No VAT, deposits, extras or market rates are assumed or added to these totals. A confirmed total is the figure you enter from the trader, not a market estimate.</Text>
    </View>
    <View style={s.card}><Text style={s.cardTitle}>Add a quotation</Text>
     <Field label="Company or tradesperson" value={name} change={setName} maxLength={120} editable={!locked&&!pending} placeholder="e.g. ABC Plumbing"/>
     <Field label="Quoted amount (£)" value={amount} change={setAmount} maxLength={10} numeric editable={!locked&&!pending} placeholder="350.00"/>
     <Field label="What's included?" value={included} change={setIncluded} maxLength={500} editable={!locked&&!pending} multi placeholder="e.g. Supply, fitting and testing"/>
     <MotionPressable onPress={()=>setExtraQuoteTerms(v=>!v)} style={s.extraToggle} accessibilityRole="button" accessibilityLabel="Optional exclusions and deposit terms" accessibilityState={{expanded:extraQuoteTerms}}>
      <View style={{flex:1,minWidth:0}}><Text style={s.extraTitle}>Exclusions & deposit</Text><Text style={s.extraSub}>Record them only if stated in the quote</Text></View><ChevronRight size={18} color={C.teal} style={extraQuoteTerms?{transform:[{rotate:'90deg'}]}:undefined}/>
     </MotionPressable>
     {extraQuoteTerms?<View>
      <Field label="What's not included?" value={excluded} change={setExcluded} maxLength={500} editable={!locked&&!pending} multi placeholder="e.g. Disposal, or 'None' if confirmed"/>
      <Field label="Deposit requested (%)" value={deposit} change={setDeposit} maxLength={6} numeric editable={!locked&&!pending} placeholder="Leave blank if not stated"/>
     </View>:null}
     <Text style={s.label}>VAT treatment</Text><View style={s.chips}>{vatOptions.map(([code,label])=><MotionPressable key={code} accessibilityRole="radio" accessibilityState={{checked:vat===code}} accessibilityLabel={label} disabled={locked||!!pending} onPress={()=>{setVat(code);if(code!=='excluded')setConfirmedTotal('');}} style={[s.chip,vat===code&&s.chipSelected]}><Text style={[s.chipText,vat===code&&s.chipTextSelected]}>{label}</Text></MotionPressable>)}</View>
     {vat==='excluded'?<><Text style={s.noteText}>Enter the trader-confirmed total including VAT and any mandatory charges. Leave blank until confirmed.</Text><Field label="Confirmed payable total (£)" value={confirmedTotal} change={setConfirmedTotal} maxLength={10} numeric editable={!locked&&!pending} placeholder="Only if confirmed by the trader"/></>:null}
     {writeError?<><Text style={s.status} accessibilityLiveRegion="polite">{writeError}</Text><MotionPressable accessibilityLabel="Refresh current comparison" disabled={locked} onPress={()=>void load(true)} style={s.textAction}><Text style={s.textActionText}>Refresh comparison</Text></MotionPressable></>:null}
     <MotionPressable accessibilityLabel="Save quotation" disabled={!canSave||selected.quotes.length>=10&&!pending} onPress={append} style={[s.primary,!canSave&&s.disabled]}>
      {saving?<ActivityIndicator color={C.white}/>:<><Plus size={18} color={C.white}/><Text style={s.primaryText}>{pending==='add'?'Retry saving quotation':'Save quotation'}</Text></>}</MotionPressable>
    </View>
    <View style={s.tip}><ShieldCheck size={21} color={C.teal}/><Text style={s.tipText}>Review scope, quantities, credentials, insurance and warranties before choosing a trade. This tool does not accept or change proposals.</Text></View>
    <MotionPressable accessibilityLabel="Delete comparison" disabled={!canSave||!!pending} onPress={deleteCheck} style={s.delete}><Trash2 color={C.coralDark} size={17}/><Text style={s.deleteText}>Delete comparison</Text></MotionPressable>
   </>:<View style={s.card}><Text style={s.cardTitle}>This comparison is no longer available.</Text><MotionPressable accessibilityLabel="Return to saved comparisons" onPress={back} style={s.textAction}><Text style={s.textActionText}>Return to saved comparisons</Text></MotionPressable></View>}
  </>}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},head:{padding:18,flexDirection:'row',alignItems:'center',...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow: {color:C.teal,...toolInterface.kicker},heading:{color:C.ink,marginTop:3,...toolInterface.title},
 new:{backgroundColor:C.darkTeal,paddingHorizontal:13,alignItems:'center',flexDirection:'row',gap:6,...toolInterface.smallAction},
 newText:{color:'#FFFFFF',fontSize:13,fontWeight:'600'},page:{padding:19,paddingBottom:50,...toolInterface.content},
 hero:{padding:23,backgroundColor:C.darkTeal,gap:10,...toolInterface.hero},
 heroTitle:{fontSize:22,fontWeight:'600',lineHeight:29,color:'#FFFFFF'},
 heroSub:{fontSize:12,color:'#D4E7E3',lineHeight:19},heroMini:{fontSize:10,letterSpacing:.4,fontWeight:'500',color:'#C3E6E0'},
 section:{color:C.ink,marginTop:22,marginBottom:12,...toolInterface.section},
 card:{backgroundColor:'#FFFFFF',padding:18,marginBottom:11,...theme.shadow,...toolInterface.panel},
 reviewBox:{backgroundColor:C.tealTint,borderRadius:12,padding:12,marginTop:9},extraToggle:{flexDirection:'row',alignItems:'center',gap:10,padding:13,backgroundColor:C.tealTint,borderRadius:14,marginBottom:14},
 extraTitle:{fontSize:13,fontWeight:'600',color:C.teal},
 extraSub:{fontSize:11,color:C.muted,lineHeight:16,marginTop:4},
 cardTitle:{color:C.ink,...toolInterface.section},
 listCard:{padding:15,backgroundColor:'#FFFFFF',flexDirection:'row',alignItems:'center',gap:11,marginBottom:10,...theme.shadow,...toolInterface.panel},
 iconBox:{width:43,height:43,borderRadius:15,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 empty:{backgroundColor:'#FFFFFF',padding:21,gap:10,alignItems:'center',...toolInterface.panel},
 meta:{fontSize:11,color:C.muted,lineHeight:18,marginTop:5},
 quoteRow:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:12,borderBottomColor:C.line,borderBottomWidth:1},
 quoteDetail:{paddingVertical:15,borderBottomWidth:1,borderBottomColor:C.line},
 quoteName:{fontSize:13,fontWeight:'600',color:C.ink},price:{fontSize:15,fontWeight:'600',color:C.ink},
 stats:{flexDirection:'row',flexWrap:'wrap',gap:12,paddingTop:11},
 stat:{flex:1,minWidth:100,backgroundColor:C.tealTint,borderRadius:17,padding:13},
 statLabel:{fontSize:10,color:C.teal,fontWeight:'500'},statNumber:{fontSize:19,color:C.ink,fontWeight:'600',marginTop:7},
 statsNote:{fontSize:11,color:C.muted,lineHeight:18,marginTop:3},
 textAction:{marginTop:12,flexDirection:'row',alignItems:'center',gap:7},
 textActionText:{color:C.teal,fontSize:12,fontWeight:'600'},
 intro:{color:C.muted,fontSize:12,lineHeight:19,marginBottom:14},
 field:{marginBottom:14},label:{color:C.ink,marginBottom:7,...toolInterface.label},
 input:{color:C.ink,...toolInterface.input},
 chips:{flexDirection:'row',gap:7,flexWrap:'wrap',marginBottom:15},
 chip:{borderWidth:1,borderColor:C.line,borderRadius:18,paddingHorizontal:12,paddingVertical:9},
 chipSelected:{backgroundColor:C.tealTint,borderColor:C.teal},
 chipText:{fontSize:12,fontWeight:'500',color:C.muted},chipTextSelected:{color:C.teal},
 primary:{backgroundColor:C.darkTeal,marginTop:12,paddingHorizontal:13,
  flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 row:{flexDirection:'row',alignItems:'center',gap:9},scope:{fontSize:12,lineHeight:19,color:C.ink,marginTop:8},
 scopeLabel:{fontWeight:'500',color:C.teal},warning:{fontSize:11,color:C.coralDark,marginTop:7,lineHeight:17},
 noteText:{fontSize:11,color:C.muted,lineHeight:18,marginTop:10},
 switchRow:{flexDirection:'row',alignItems:'center',gap:12,marginTop:8},
 bandRow:{flexDirection:'row',justifyContent:'space-between',gap:7,marginTop:17},bandValue:{fontSize:17,fontWeight:'600',color:C.ink,marginTop:6},
 tip:{padding:14,borderRadius:19,backgroundColor:C.tealTint,flexDirection:'row',gap:11,marginTop:10},
 tipText:{flex:1,fontSize:11,color:C.teal,lineHeight:18},
 delete:{flexDirection:'row',alignItems:'center',gap:8,alignSelf:'center',marginTop:14,padding:14},
 deleteText:{fontSize:12,fontWeight:'600',color:C.coralDark},
 disabled:{opacity:.55},status:{color:C.coralDark,fontSize:12,lineHeight:19,marginVertical:8},errorPanel:{backgroundColor:'#FFFFFF',marginTop:18,borderRadius:23,padding:24,
   gap:13,alignItems:'center',...theme.shadow},
});
