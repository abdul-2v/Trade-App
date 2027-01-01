import {toolInterface} from './ToolInterface';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,Share,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,ArrowRight,RefreshCw} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {theme} from './theme';
import {supabase} from './lib/supabase';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {useSwipeActions} from './SwipeNavigation';
import {ukDate,money,smartDay,invoiceReviewCount,followUps,typicalDurations,homeReviewSummary,homeReminderEvents,homeReminderICS,quoteComparisonInsights,timelineRows,basketComparison,splitBasketPlan,landedBasketPlan,ukAccountingTaxYear,calendarICS} from './lib/nextWorkflows.mjs';
import {linePence} from './lib/documentMoney.mjs';
import {ukSlotToISO} from './lib/scheduling';
import {loadAccountingRange,verifyAccountingOwner} from './lib/accountingRangeRepo.mjs';
import {loadQuoteComparison} from './lib/quoteComparisonRepo.mjs';
import {loadSmartDay} from './lib/smartDayRepo.mjs';
import {loadHomeToolRecords} from './lib/homeToolRepo.mjs';
import {accountingDocumentsCSV,accountingLedgerCSV,accountingOverview,hasFollowUpReview,mergeSupplierPrices,readFollowUpReviews,reviewedDictation,savedSupplierComparison,saveSupplierComparison,searchKindsForTools,searchToolRecords,supplierPricesForItems,updateFollowUpReview,validAccountingRange,type LocalReviews,type ReviewRow,type SupplierObservation} from './lib/nativeWorkflowTools.mjs';
import {learnedBundles,learnedWork} from './lib/learnedWork.mjs';
import {File,Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
type R=Record<string,any>;
type Data=Record<string,R[]>;
export type NextFeature='voice'|'smartDay'|'followUps'|'memory'|'accounting'|'supply'|'search'|'homeHealth'|'warranties'|'timeline'|'quoteIntelligence';
export type VoiceDraft={description:string;lines:Array<{kind:'labour'|'material'|'other';description:string;quantity:number;unit:string;unit_price:number}>};
export const nextTitles:Record<NextFeature,string>={voice:'Tradarr Voice',smartDay:'Smart Day',followUps:'Autopilot review',memory:'Business Memory',accounting:'Accounting Centre',supply:'Merchant comparison',search:'Search business records',homeHealth:'Home Health',warranties:'Digital Warranty',timeline:'Job Timeline',quoteIntelligence:'Quote Intelligence'};
const subtitles:Record<NextFeature,string>={voice:'Dictate work into an editable invoice.',smartDay:'Your real diary, open materials and money due.',followUps:'Review genuine follow-ups before contacting anyone.',memory:'Learn from your own previous work.',accounting:'Export recorded invoices and expenses for your accountant.',supply:'Compare a material basket using prices you confirm.',search:'Find records across your private workspace.',homeHealth:'Maintenance and service dates across your properties.',warranties:'Review your recorded warranties and expiry dates.',timeline:'Your job status, confirmed visits and shared ETA.',quoteIntelligence:'Compare quotations for the same job, not just price.'};
const tradeTables:Record<string,[string,string]>={appointments:['trade_appointments','tradesperson_id'],invoices:['trade_invoices','tradesperson_id'],payments:['trade_invoice_payments','tradesperson_id'],kits:['trade_material_kits','tradesperson_id'],quotes:['trade_quotes','tradesperson_id'],reminders:['trade_suite_reminders','tradesperson_id'],credentials:['trade_credential_submissions','tradesperson_id'],costs:['trade_job_costs','tradesperson_id'],jobs:['jobs','accepted_tradesperson_id'],urgent:['urgent_requests','accepted_tradesperson_id'],customers:['trade_customers','tradesperson_id'],documents:['trade_suite_documents','tradesperson_id']};
const customerTables:Record<string,[string,string]>={records:['customer_home_records','customer_id'],properties:['customer_properties','customer_id'],jobs:['jobs','customer_id'],urgent:['urgent_requests','customer_id'],proposals:['trade_customer_proposals','customer_id']};
const needs:Record<NextFeature,string[]>={voice:[],smartDay:['appointments','invoices','payments','kits'],followUps:['invoices','payments','quotes','reminders','credentials','appointments'],memory:['invoices','quotes','appointments'],accounting:['invoices','costs','payments'],supply:['kits'],search:['jobs','urgent','customers','invoices','quotes','documents','appointments','kits'],homeHealth:['records','properties'],warranties:['records','properties'],timeline:['jobs','urgent'],quoteIntelligence:['proposals']};
const C=theme.colors;
const cap=500;
const todaySnapshot=(now=new Date())=>{
 const today=ukDate(now),next=new Date(today+'T12:00:00Z');next.setUTCDate(next.getUTCDate()+1);
 return {today,start:ukSlotToISO(today,'00:00'),end:ukSlotToISO(next.toISOString().slice(0,10),'00:00')};
};
const orderField:Record<string,string>={appointments:'starts_at',invoices:'invoice_date',payments:'paid_on',reminders:'due_on',credentials:'valid_until',costs:'spent_on',records:'created_at',properties:'created_at',quotes:'created_at',jobs:'created_at',urgent:'created_at',kits:'updated_at',customers:'created_at',documents:'created_at',proposals:'delivered_at'};

const time=(v:any)=>v?new Date(v).toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'}):'';
const date=(v:any)=>v?ukDate(v):'Not recorded';
const arr=(x:any):R[]=>Array.isArray(x)?x:[];
const label=(v:any)=>String(v||'Not recorded').replace(/_/g,' ');
function Button({label,onPress,secondary=false,disabled=false}:{label:string;onPress:()=>void;secondary?:boolean;disabled?:boolean}){return <MotionPressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={[s.button,secondary&&s.outline,disabled&&{opacity:.45}]}><Text style={[s.buttonText,secondary&&{color:C.teal}]}>{label}</Text></MotionPressable>}
function Field({label,value,onChange,multi=false,numeric=false}:{label:string;value:string;onChange:(v:string)=>void;multi?:boolean;numeric?:boolean}){return <View style={{gap:6}}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} multiline={multi} keyboardType={numeric?'decimal-pad':'default'} style={[s.input,multi&&{minHeight:110,textAlignVertical:'top'}]}/></View>}
function Card({children}:{children:React.ReactNode}){return <View style={s.card}>{children}</View>}
function Row({title,detail,onPress}:{title:string;detail?:string;onPress?:()=>void}){const body=<><View style={{flex:1}}><Text style={s.rowTitle}>{title}</Text>{detail?<Text style={s.muted}>{detail}</Text>:null}</View>{onPress?<ArrowRight size={18} color={C.teal}/>:null}</>;return onPress?<MotionPressable accessibilityRole="button" onPress={onPress} style={s.row}>{body}</MotionPressable>:<View style={s.row}>{body}</View>}
function Empty({children}:{children:string}){return <Text style={s.muted}>{children}</Text>}
export default function NextWorkflowScreen({feature,role,goBack,openTool,openVoiceDraft}:{feature:NextFeature;role:'tradesperson'|'customer';goBack:()=>void;openTool:(route:string)=>void;openVoiceDraft?:(draft:VoiceDraft)=>void}){
 const [data,setData]=useState<Data>({}),[loading,setLoading]=useState(feature!=='voice'),[error,setError]=useState(''),[fetchedAt,setFetchedAt]=useState('');
 const [limited,setLimited]=useState<string[]>([]);
 const [query,setQuery]=useState(''),[searchSource,setSearchSource]=useState('all');
 const [voice,setVoice]=useState(''),[draft,setDraft]=useState<VoiceDraft|null>(null),[warnings,setWarnings]=useState<string[]>([]),[draftApproved,setDraftApproved]=useState(false);
 const [from,setFrom]=useState(ukDate().slice(0,4)+'-01-01'),[to,setTo]=useState(ukDate());
 const [applied,setApplied]=useState(()=>({from:ukDate().slice(0,4)+'-01-01',to:ukDate()}));
 const [sharing,setSharing]=useState(false);
 const [selected,setSelected]=useState(''),[merchant,setMerchant]=useState(''),[prices,setPrices]=useState<Record<string,string>>({}),[observations,setObservations]=useState<SupplierObservation[]>([]);
 const [scenarioKey,setScenarioKey]=useState(''),[supplierFees,setSupplierFees]=useState<Record<string,string>>({});
 const [comparisonDirty,setComparisonDirty]=useState(false),[comparisonSaved,setComparisonSaved]=useState(false);
 const [reviewed,setReviewed]=useState<LocalReviews>({}),[showReviewed,setShowReviewed]=useState(false);
 const [dayKey,setDayKey]=useState(ukDate()),[visibleReviews,setVisibleReviews]=useState(25),[visibleKits,setVisibleKits]=useState(24),[visiblePriceLines,setVisiblePriceLines]=useState(20);
 const serial=useRef(0),ownerRef=useRef(''),shareLock=useRef(false);
 const [workspaceUid,setWorkspaceUid]=useState('');
 const load=useCallback(async(silent=false)=>{
  const version=++serial.current;if(!silent)setLoading(true);setError('');
  try{
   let auth;try{auth=await supabase.auth.getUser();}catch{if(version===serial.current){ownerRef.current='';setWorkspaceUid('');setData({});setFetchedAt('');setLimited([]);setSelected('');setReviewed({});setObservations([]);setComparisonSaved(false);setComparisonDirty(false);setPrices({});setMerchant('');setPropertyFilter('all');}throw Error('Reconnect to verify your account.');}const {data:a,error:e}=auth;
   if(version!==serial.current)return;
   if(!a?.user){ownerRef.current='';setWorkspaceUid('');setData({});setFetchedAt('');setLimited([]);setReviewed({});setObservations([]);setComparisonSaved(false);setComparisonDirty(false);setSelected('');setPrices({});setMerchant('');setPropertyFilter('all');
    throw Error(e&&e.status!==401&&e.status!==403?'Could not check your connection. Try again.':'Sign in to view your records.');}
   const uid=a.user.id;
   if(ownerRef.current&&ownerRef.current!==uid){setData({});setFetchedAt('');setLimited([]);setSelected('');setObservations([]);setComparisonSaved(false);setComparisonDirty(false);setMerchant('');setPrices({});setReviewed({});setPropertyFilter('all');}
   ownerRef.current=uid;setWorkspaceUid(uid);
   const definitions=role==='tradesperson'?tradeTables:customerTables;
   const requestNow=new Date(),snapshot=todaySnapshot(requestNow);
   const exactHome=feature==='homeHealth'||feature==='warranties'?await loadHomeToolRecords(supabase,uid):null;
   const entries=await Promise.all(needs[feature].map(async key=>{
    if(exactHome&&key==='records')return [key,exactHome.records,false] as const;
    if(exactHome&&key==='properties')return [key,exactHome.properties,false] as const;
    if(feature==='smartDay'&&key==='appointments'){const verified=await loadSmartDay(supabase,requestNow,uid);return [key,verified.records,false] as const;}
    const d=definitions[key];if(!d)throw Error('This tool is not available for your account.');
    let request=supabase.from(d[0]).select('*').eq(d[1],uid);
    if(feature==='accounting'){
     const field=orderField[key];
     request=request.gte(field,applied.from).lte(field,applied.to);
     if(key==='invoices')request=request.in('status',['sent','paid']);
    }
    if(key==='appointments'&&(feature==='smartDay'||feature==='followUps')){
     if(!snapshot.start||!snapshot.end)throw Error('Could not determine today’s UK diary dates.');
     request=request.eq('status','scheduled').gte('starts_at',snapshot.start).lt('starts_at',snapshot.end);
    }
    if(key==='appointments'&&feature==='memory')request=request.eq('status','completed');
    const {data:r,error}=await request.order(orderField[key]||'id',{ascending:false,nullsFirst:false}).order('id',{ascending:false}).limit(cap+1);
    if(error)throw Error('Could not load '+key+'. '+error.message);return [key,(r||[]).slice(0,cap),(r||[]).length>cap] as const;
   }));
   const next:Data=Object.fromEntries(entries.map(([key,rows])=>[key,rows]));
   const more=entries.filter(e=>e[2]).map(e=>e[0]);
   if(feature==='timeline'){
    const ids=arr(next.jobs).map(x=>x.id);
    if(ids.length){const {data:r,error}=await supabase.from('trade_appointments').select('id,job_id,title,starts_at,ends_at,status').in('job_id',ids).order('starts_at',{ascending:false}).limit(cap+1);if(error)throw Error('Could not load linked visits. '+error.message);next.appointments=(r||[]).slice(0,cap);if((r||[]).length>cap)more.push('appointments');}
   }
   if(version===serial.current){setData(next);setLimited(more);setDayKey(snapshot.today);setFetchedAt(new Date().toISOString());}
  }catch(e:any){if(version===serial.current)setError(e?.message||'Could not load records.');}
  finally{if(version===serial.current)setLoading(false);}
 },[role,feature,applied.from,applied.to]);
 useEffect(()=>{if(feature!=='voice')void load();return()=>{serial.current++;};},[load,feature]);
 useWorkspaceRefresh(feature==='voice'?'':workspaceUid,'next-'+feature,()=>load(true),loading);
 const unsavedComparison=comparisonDirty||Object.values(prices).some(p=>p.trim())||!!scenarioKey&&Object.values(supplierFees).some(p=>p.trim());
 const leave=()=>{if(feature==='voice'&&voice.trim())Alert.alert('Leave voice note?','Your current note has not been transferred to an invoice.',[{text:'Keep editing',style:'cancel'},{text:'Leave',style:'destructive',onPress:goBack}]);else if(feature==='supply'&&unsavedComparison)Alert.alert('Leave comparison?','Unsaved prices or changes will be lost.',[{text:'Keep comparing',style:'cancel'},{text:'Leave',style:'destructive',onPress:goBack}]);else goBack();};
 useSwipeActions({back:leave},20);
 const financeLimited=limited.includes('invoices')||limited.includes('payments');
 const [travelAllowance,setTravelAllowance]=useState(0);
 const [clockNow,setClockNow]=useState(()=>new Date());
 useEffect(()=>{if(!['timeline','homeHealth','warranties','quoteIntelligence','supply','smartDay'].includes(feature))return;setClockNow(new Date());const timer=setInterval(()=>setClockNow(new Date()),60000);return()=>clearInterval(timer);},[feature]);
 const day=useMemo(()=>smartDay({...data,appointments:data.appointments||[],kits:data.kits||[],travelAllowance},clockNow),[data,clockNow,travelAllowance]);
 const dayReady=!!workspaceUid&&!!fetchedAt&&!loading&&!error&&!limited.includes('appointments')&&day.today===dayKey&&day.scheduleComplete;
 const midnightRefresh=useRef('');
 useEffect(()=>{if(feature==='smartDay'&&fetchedAt&&day.today!==dayKey&&!loading&&midnightRefresh.current!==day.today){midnightRefresh.current=day.today;void load();}},[feature,fetchedAt,day.today,dayKey,load,loading]);
 const allJobs=useMemo(()=>timelineRows(data.jobs,data.urgent,data.appointments,clockNow),[data,clockNow]);

 const [quoteSet,setQuoteSet]=useState<{id:string;owner:string;version:string;records:R[]}|null>(null),[quoteSetError,setQuoteSetError]=useState(''),[quoteSetLoading,setQuoteSetLoading]=useState(false);
 useEffect(()=>{
  if(feature!=='quoteIntelligence'||role!=='customer'||!selected||!workspaceUid||!fetchedAt){setQuoteSet(null);setQuoteSetError('');setQuoteSetLoading(false);return;}
  let active=true;setQuoteSet(null);setQuoteSetError('');setQuoteSetLoading(true);
  loadQuoteComparison(supabase,selected).then(result=>{
   if(active&&ownerRef.current===workspaceUid&&result.owner===workspaceUid)setQuoteSet({id:selected,owner:workspaceUid,version:fetchedAt,records:result.records});
  }).catch(e=>{if(active)setQuoteSetError(e.message||'Could not verify same-job quotations.');}).finally(()=>{if(active)setQuoteSetLoading(false);});
  return()=>{active=false;};
 },[feature,role,selected,workspaceUid,fetchedAt]);
 const exactQuoteSet=quoteSet?.id===selected&&quoteSet?.owner===workspaceUid&&quoteSet?.version===fetchedAt?quoteSet.records:[];
 const quoteReview=useMemo(()=>quoteComparisonInsights(exactQuoteSet,selected,clockNow),[exactQuoteSet,selected,clockNow]);
 const quoteRankingBlocked=!exactQuoteSet.length||Boolean(error)||loading||quoteSetLoading;
 const [propertyFilter,setPropertyFilter]=useState('all'),[homeStatus,setHomeStatus]=useState<'all'|'urgent'|'review'|'later'>('all'),[timelineFilter,setTimelineFilter]=useState<'all'|'active'|'past'>('all');
 const propertyRef=useRef(propertyFilter);propertyRef.current=propertyFilter;
 const scopedHomeRecords=useMemo(()=>arr(data.records).filter(r=>propertyFilter==='all'||r.property_id===propertyFilter),[data.records,propertyFilter]);
 const homeReview=useMemo(()=>homeReviewSummary(scopedHomeRecords,clockNow),[scopedHomeRecords,clockNow]);
 const homeRows=(feature==='homeHealth'?homeReview.maintenanceAll:homeReview.warranty).filter(r=>homeStatus==='all'||homeStatus==='urgent'&&['overdue','today','soon'].includes(r.dueKind)||homeStatus==='review'&&['missing','invalid'].includes(r.dueKind)||homeStatus==='later'&&r.dueKind==='later');
 const homeEvents=useMemo(()=>homeReminderEvents(scopedHomeRecords,feature,clockNow),[scopedHomeRecords,feature,clockNow]);
 const homeExportReady=!!workspaceUid&&!!fetchedAt&&!loading&&!error&&!limited.length&&homeEvents.length>0;
 const timelineVisible=allJobs.filter(j=>timelineFilter==='all'||(timelineFilter==='past')===j.closed);
 const kit=arr(data.kits).find(x=>x.id===selected)||arr(data.kits)[0];
 const kitId=String(kit?.id||'');
 const costScenarioScope=workspaceUid&&kitId?workspaceUid+':'+kitId:'';
 const includeOrderCosts=!!costScenarioScope&&scenarioKey===costScenarioScope;
 const items=useMemo(()=>arr(kit?.items).filter(i=>!i.done),[kit]);
 const kitItemsRef=useRef(items);kitItemsRef.current=items;
 useEffect(()=>{
  if(feature!=='supply')return;
  let saved:SupplierObservation[]=[];
  if(workspaceUid&&kitId)try{saved=savedSupplierComparison(localStorage,workspaceUid,kitId,kitItemsRef.current);}catch{}
  setObservations(saved);setPrices({});setMerchant('');setScenarioKey('');setSupplierFees({});setComparisonSaved(saved.length>0);setComparisonDirty(false);setVisiblePriceLines(20);
 },[feature,workspaceUid,kitId]);
 useEffect(()=>{
  if(feature!=='followUps'||!workspaceUid)return;
  try{setReviewed(readFollowUpReviews(localStorage,workspaceUid));}catch{setReviewed({});}
 },[feature,workspaceUid]);
 const activePrices=useMemo(()=>supplierPricesForItems(observations,items),[observations,items]);
 const comparison=useMemo(()=>basketComparison(items,activePrices),[items,activePrices]);
 const split=useMemo(()=>splitBasketPlan(items,activePrices,clockNow.getTime()),[items,activePrices,clockNow]);
 const landed=useMemo(()=>includeOrderCosts?landedBasketPlan(items,activePrices,supplierFees,clockNow.getTime()):null,[includeOrderCosts,items,activePrices,supplierFees,clockNow]);
 const chooseKit=(id:string)=>{
  if(id===kitId)return;
  if(unsavedComparison)Alert.alert('Switch material list?','Unsaved prices or changes on this list will be lost.',[{text:'Stay here',style:'cancel'},{text:'Switch list',style:'destructive',onPress:()=>setSelected(id)}]);
  else setSelected(id);
 };
 const queued=useMemo(()=>followUps({...data,invoices:financeLimited?[]:data.invoices,credentials:arr(data.credentials).filter(c=>c.status==='approved')}),[data,dayKey,financeLimited]);
 const reviewRows=queued.filter(r=>hasFollowUpReview(r,reviewed)===showReviewed);
 const changeReviewTab=(value:boolean)=>{setShowReviewed(value);setVisibleReviews(25);};
 const matchingKits=arr(data.kits).filter(k=>!query.trim()||String(k.name||'').toLowerCase().includes(query.trim().toLowerCase()));
 const markReview=(r:ReviewRow)=>{try{
  if(!workspaceUid||ownerRef.current!==workspaceUid)throw Error('Sign in again to save your review.');
  setReviewed(updateFollowUpReview(localStorage,workspaceUid,r,hasFollowUpReview(r,reviewed)));
 }catch(e:any){Alert.alert('Could not save review',e?.message||'Try again.');}};
 const records=useMemo(()=>searchToolRecords(data,query,searchSource),[data,query,searchSource]);
 const memoryInput=useMemo(()=>[...arr(data.invoices).map(d=>({...d,_kind:'invoice'})),...arr(data.quotes).map(d=>({...d,_kind:'quote'}))],[data.invoices,data.quotes]);
 const memoryQuery=query.trim().toLowerCase();
 const memoryLines=useMemo(()=>learnedWork(memoryInput),[memoryInput]).filter(r=>r.line.description.toLowerCase().includes(memoryQuery)).slice(0,25);
 const memoryBundles=useMemo(()=>learnedBundles(memoryInput),[memoryInput]).filter(r=>r.label.toLowerCase().includes(memoryQuery)).slice(0,6);
 const durations=useMemo(()=>typicalDurations(data.appointments),[data.appointments]);
 const transferMemory=(description:string,lines:VoiceDraft['lines'])=>{
  if(!openVoiceDraft||!lines.length)return;
  Alert.alert('Start an editable invoice?', 'Uses your saved history as a starting point. Choose the customer and check every quantity, current price and VAT before issuing.',[{text:'Cancel',style:'cancel'},{text:'Open invoice editor',onPress:()=>openVoiceDraft({description,lines})}]);
 };
 const recordName=(r:R)=>arr(data.properties).find(p=>p.id===r.property_id)?.label||'Property';
 const makeDraft=()=>{const result=reviewedDictation(voice);setDraft({description:result.description,lines:result.lines} as VoiceDraft);setWarnings(result.warnings);setDraftApproved(false);};
 const periodsMatch=from===applied.from&&to===applied.to;
 const accountingPreflight=useRef(false),accountRangeRef=useRef({from,to});accountRangeRef.current={from,to};
 const accountingReady=periodsMatch&&!loading&&!error&&!limited.length&&!!fetchedAt;
 const totals=feature==='accounting'?accountingOverview(data,applied.from,applied.to):null;
 const accountingExportReady=accountingReady&&!totals?.invalid.length;
 const loadPeriod=()=>{try{
  const period=validAccountingRange(from,to);
  if(periodsMatch){void load();return;}
  setFetchedAt('');setData({});setLimited([]);setLoading(true);setApplied(period);
 }catch(e:any){Alert.alert('Check date range',e?.message||'Use YYYY-MM-DD.');}};
 const shareFile=async({name,body,mime,title,guard}:{name:string;body:string;mime:string;title:string;guard?:()=>Promise<void>})=>{
  if(shareLock.current)return;
  shareLock.current=true;setSharing(true);
  let file:File|undefined;
  try{
   if(!await Sharing.isAvailableAsync())throw Error('File sharing is unavailable on this device.');
   if(guard)await guard();
   file=new File(Paths.cache,name+Date.now()+(mime==='text/csv'?'.csv':'.ics'));file.create();file.write(body);
   if(guard)await guard();
   await Sharing.shareAsync(file.uri,{mimeType:mime,dialogTitle:title});
  }catch(e:any){Alert.alert('Could not share',e?.message||'Try again.');}
  finally{try{file?.delete()}catch{}shareLock.current=false;setSharing(false);}
 };
 const exportCSV=async(ledger=false)=>{
  if(!accountingExportReady||accountingPreflight.current||!workspaceUid)return;
  const owner=workspaceUid,version=serial.current,period={...applied};
  const current=()=>ownerRef.current===owner&&serial.current===version&&accountRangeRef.current.from===period.from&&accountRangeRef.current.to===period.to;
  const guard=async()=>{if(!current())throw Error('The account or accounting period changed. Load it again.');await verifyAccountingOwner(supabase,owner);if(!current())throw Error('The accounting period changed. Load it again.');};
  accountingPreflight.current=true;setSharing(true);
  try{
   const fresh=await loadAccountingRange(supabase,period.from,period.to,owner);
   if(!current())return;
   const latest=accountingOverview(fresh.data,period.from,period.to);
   const changed=fresh.limited.length>0||latest.invalid.length>0||accountingDocumentsCSV(fresh.data.invoices,fresh.data.costs,period.from,period.to)!==accountingDocumentsCSV(data.invoices,data.costs,period.from,period.to)||accountingLedgerCSV(fresh.data.payments,period.from,period.to)!==accountingLedgerCSV(data.payments,period.from,period.to);
   if(changed){setData(old=>({...old,...fresh.data}));setLimited(fresh.limited);setFetchedAt(new Date().toISOString());Alert.alert('Accounting records changed','Review the refreshed records and any warnings before exporting.');return;}
   const kind=ledger?'payments':'invoices-expenses',csv=ledger?accountingLedgerCSV(fresh.data.payments,period.from,period.to):accountingDocumentsCSV(fresh.data.invoices,fresh.data.costs,period.from,period.to);
   await shareFile({name:'tradarr-'+kind+'-',body:'\ufeff'+csv,mime:'text/csv',title:ledger?'Share payment ledger CSV':'Share invoice and expenses CSV',guard});
  }catch(e:any){if(current())Alert.alert('Could not prepare export',e?.message||'Try again.');}
  finally{accountingPreflight.current=false;setSharing(false);}
 };
 const calendarCheck=useRef(false);
 const exportCalendar=async()=>{
  if(!dayReady||!day.visits.length||calendarCheck.current)return;
  const owner=workspaceUid,version=serial.current,today=day.today,now=clockNow;
  const current=()=>ownerRef.current===owner&&serial.current===version&&ukDate()===today;
  const fingerprint=(appointments:R[])=>calendarICS(appointments,new Date(0));
  const guard=async()=>{if(!current())throw Error('Your diary or account changed. Refresh before sharing.');await verifyAccountingOwner(supabase,owner);if(!current())throw Error('Your diary changed. Refresh before sharing.');};
  calendarCheck.current=true;setSharing(true);
  try{
   const fresh=await loadSmartDay(supabase,now,owner);if(!current())return;
   const latest=smartDay({appointments:fresh.records},now);
   if(!latest.scheduleComplete||fingerprint(latest.visits)!==fingerprint(day.visits)){
    setData(old=>({...old,appointments:fresh.records}));setFetchedAt(new Date().toISOString());Alert.alert('Diary changed','Review the refreshed appointments before exporting.');return;
   }
   await shareFile({name:'tradarr-diary-',body:calendarICS(latest.visits),mime:'text/calendar',title:'Share today’s calendar',guard});
  }catch(e:any){if(current())Alert.alert('Could not verify diary',e?.message||'Try again.');}
  finally{calendarCheck.current=false;setSharing(false);}
 };
 const homeExportLock=useRef(false);
 const exportHomeDates=async()=>{
  if(!homeExportReady||homeExportLock.current)return;
  const owner=workspaceUid,version=serial.current,property=propertyFilter,now=clockNow,today=ukDate(now);
  const current=()=>ownerRef.current===owner&&serial.current===version&&propertyRef.current===property&&ukDate()===today;
  const guard=async()=>{if(!current())throw Error('The account, date or property changed. Refresh before sharing.');await verifyAccountingOwner(supabase,owner);if(!current())throw Error('The home record selection changed.');};
  homeExportLock.current=true;setSharing(true);
  try{
   const fresh=await loadHomeToolRecords(supabase,owner);if(!current())return;
   const selectedRecords=fresh.records.filter(r=>property==='all'||r.property_id===property);
   const events=homeReminderEvents(selectedRecords,feature,now);
   if(homeReminderICS(events,new Date(0))!==homeReminderICS(homeEvents,new Date(0))){
    setData(old=>({...old,records:fresh.records,properties:fresh.properties}));setFetchedAt(new Date().toISOString());Alert.alert('Home dates changed','Review the refreshed records before exporting.');return;
   }
   await shareFile({name:'tradar-home-dates-',body:homeReminderICS(events),mime:'text/calendar',title:'Share recorded home dates',guard});
  }catch(e:any){if(current())Alert.alert('Could not verify home dates',e?.message||'Try again.');}
  finally{homeExportLock.current=false;setSharing(false);}
 };
 const addPrices=()=>{try{
  if(!kitId||!workspaceUid)throw Error('Choose a saved material list first.');
  setObservations(mergeSupplierPrices(items,observations,merchant,prices));
  setPrices({});setComparisonDirty(true);
 }catch(e:any){Alert.alert('Check supplier prices',e?.message||'Try again.');}};
 const savePrices=()=>{try{
  if(!workspaceUid||ownerRef.current!==workspaceUid)throw Error('Sign in to save your comparison.');
  const saved=saveSupplierComparison(localStorage,workspaceUid,kitId,items,activePrices);
  setObservations(saved);setComparisonSaved(saved.length>0);setComparisonDirty(false);
 }catch(e:any){Alert.alert('Could not save comparison',e?.message||'Try again.');}};
 const removeSupplier=(name:string)=>{
  setObservations(old=>old.filter(o=>o.merchant!==name));setSupplierFees(old=>{const next={...old};delete next[name];return next;});setComparisonDirty(true);
 };
 const sharePrices=async()=>{
  if(!comparison.length)return;
  try{await Share.share({message:[kit.name,...comparison.map(r=>r.merchant+': '+ money(r.total)+' ('+(r.complete?'complete basket':r.priced+'/'+items.length+' priced')+')'),...(split.complete?['Lowest recent recorded split basket: '+money(split.total),...split.groups.map(g=>g.merchant+': '+money(g.total)+' · '+g.items.map(i=>i.quantity+' '+i.unit+' '+i.name).join('; '))]:[]),...(landed?.status==='ready'?['Order-cost scenario: '+money(landed.total)+' (goods '+money(landed.goods)+' + entered order costs '+money(landed.fees)+')',...landed.groups.map(g=>g.merchant+': '+money(g.total)+' including '+money(g.fee)+' entered order costs')]:[]),'Manually recorded price observations, not live quotes. Base basket excludes delivery and travel; optional scenario includes only explicitly entered fixed order costs. Verify stock and actual checkout.'].join('\n')});}
  catch(e:any){Alert.alert('Could not share comparison',e?.message||'Try again.');}
 };
 const route=(v:string)=>openTool(v);
 return <View style={[s.root,role==='customer'&&{backgroundColor:C.customerBackground}]}>
  <View style={s.header}><MotionPressable accessibilityRole="button" accessibilityLabel="Back to tools" onPress={leave} style={s.back}><ArrowLeft size={23} color={C.teal}/></MotionPressable><View style={{flex:1}}><Text style={s.eyebrow}>{role==='customer'?'YOUR HOME':'BUSINESS TOOLS'}</Text><Text style={s.title}>{nextTitles[feature]}</Text></View>{feature!=='voice'?<MotionPressable accessibilityRole="button" accessibilityLabel="Refresh records" onPress={()=>void load()} style={s.back}><RefreshCw size={20} color={C.teal}/></MotionPressable>:null}</View>
  <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.page}>
  <Text style={s.muted}>{subtitles[feature]}</Text>
  {loading&&!fetchedAt?<ActivityIndicator color={C.teal}/>:null}
  {error?<Card><Text accessibilityRole="alert" style={{color:C.coralDark}}>{error}</Text>{fetchedAt?<Text style={s.muted}>Showing last successful data from this open session, not current records.</Text>:null}<Button label="Retry" onPress={()=>void load()}/></Card>:null}
  {(feature==='voice'||fetchedAt)&&<>
  {feature==='voice'?<>
   <Card>
    <Text style={s.h2}>Tell Tradarr what you did</Text>
    <Text style={s.muted}>Use your phone keyboard’s microphone or type. Try “Fitted a radiator, 180 pounds labour, 95 pounds materials”. Tradarr does not record or upload audio.</Text>
    <Field label="Work note" value={voice} onChange={v=>{setVoice(v.slice(0,4000));setDraft(null);setWarnings([]);setDraftApproved(false)}} multi/>
    <Button label="Prepare invoice draft" onPress={makeDraft} disabled={!voice.trim()}/>
   </Card>
   {draft?<Card>
    <Text style={s.h2}>Review extracted amounts</Text>
    <Text style={s.muted}>{draft.description}</Text>
    {draft.lines.map((l,i)=><View key={i} style={s.rowBlock}><Row title={l.kind==='material'?'Materials':label(l.kind)} detail={l.quantity+' '+l.unit+' × '+money(l.unit_price)+' = '+money(linePence(l)/100)}/><Button label={'Remove extracted line '+(i+1)} secondary onPress={()=>{setDraft(old=>old?{...old,lines:old.lines.filter((_,j)=>j!==i)}:old);setDraftApproved(false);}}/></View>)}
    {warnings.map((w,i)=><Text key={i} style={{color:C.coralDark}}>{w}</Text>)}
    {draft.lines.length?<Text style={s.h2}>Draft subtotal: {money(draft.lines.reduce((n,l)=>n+linePence(l),0)/100)}</Text>:null}
    <Text style={s.muted}>Choose the customer or job, check prices and VAT, and approve in the invoice editor. Nothing is sent.</Text>
    {warnings.length>0&&draft.lines.length>0?<Button label={draftApproved?'Warnings reviewed ✓':'I’ve checked the warnings'} secondary disabled={draftApproved} onPress={()=>setDraftApproved(true)}/>:null}
    <Button label="Continue to invoice editor" disabled={!draft.lines.length||!openVoiceDraft||!!warnings.length&&!draftApproved} onPress={()=>{if(draft.lines.length&&(!warnings.length||draftApproved))openVoiceDraft?.(draft)}}/>
   </Card>:null}
  </>:null}
  {feature==='smartDay'?<>
   <Card>
    <Text style={s.eyebrow}>{day.today}</Text>
    <Text style={s.hero}>{day.visits.length}{limited.includes('appointments')?'+':''} scheduled visits</Text>
    <Text style={s.muted}>{day.openMaterials} open material lines{limited.includes('kits')?' in the loaded lists':''} · {financeLimited?'Invoice balance unavailable in this snapshot':money(day.outstanding)+' known outstanding on sent invoices'}</Text>
    {dayReady&&day.bookedMinutes!==null?<Text style={s.muted}>{Math.floor(day.bookedMinutes/60)}h {day.bookedMinutes%60}m scheduled within today · {day.overlaps.length} overlapping visit{day.overlaps.length===1?'':'s'}</Text>:<Text style={s.muted}>Diary figures unavailable until the current schedule is verified.</Text>}{day.scheduleReviewCount>0?<Text style={s.muted}>{day.scheduleReviewCount} invalid or conflicting appointments need review.</Text>:null}{day.invoiceReviewCount&&!financeLimited?<Text style={s.muted}>{day.invoiceReviewCount} invoice records need reconciliation before their balances can be used.</Text>:null}<Button label="Open diary" onPress={()=>route('bookings')}/>
   </Card>
   <Card>
    <Text style={s.h2}>Today’s schedule</Text>
    {day.visits.length?day.visits.slice(0,30).map(v=><Row key={v.id} title={v.title||'Appointment'} detail={(v.continuesFromPreviousDay?'From yesterday · ':'')+time(v.starts_at||v.when)+' – '+time(v.ends_at||v.endsAt)+(v.continuesIntoNextDay?' next day':'')+' · '+(v.address||'No address recorded')}/>):<Empty>No scheduled visits today in the loaded diary.</Empty>}
    {day.visits.length>30?<Text style={s.muted}>Showing the first 30 visits. Open diary for the full list.</Text>:null}
    {day.visits.length?<><Button secondary label="Export today’s calendar" disabled={sharing||!dayReady} onPress={()=>void exportCalendar()}/><Text style={s.muted}>Import it manually. Visit titles are included; address and notes fields are omitted.</Text></>:null}
   </Card>
   <Card>
    <Text style={s.h2}>Potential gaps</Text><Text style={s.muted}>Allow time for travel and preparation between jobs. This is your planning allowance, not live travel time.</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{[0,15,30,60].map(minutes=><Button key={minutes} secondary={travelAllowance!==minutes} label={minutes===0?'No allowance':minutes+' min'} onPress={()=>setTravelAllowance(minutes)}/>)}</View>{dayReady&&day.overlaps.length?<View style={s.rowBlock}><Text style={s.rowTitle}>Review possible double-bookings</Text>{day.overlaps.slice(0,10).map(v=><Text key={v.id} style={s.muted}>{v.title} · {v.minutes} minutes overlapping</Text>)}</View>:null}
    {!dayReady?<Empty>Verify today’s diary before calculating gaps.</Empty>:day.gaps.length?day.gaps.slice(0,30).map(g=><Row key={g.start} title={time(g.start)+' – '+time(g.end)} detail={g.minutes+' minute gap · '+g.availableMinutes+' minutes after your allowance'}/>):<Empty>No gaps of 30 minutes or more between today’s visits.</Empty>}{dayReady&&day.tightTransitions.length?<><Text style={s.rowTitle}>Tight transitions</Text>{day.tightTransitions.map(g=><Text key={g.start} style={s.muted}>{g.nextTitle}: {g.shortfallMinutes} min less than your allowance.</Text>)}</>:null}
    <Button secondary label="Review route opportunities" onPress={()=>route('routes')}/>
   </Card>
   <Card>
    <Text style={s.h2}>Open materials</Text>
    {day.collectionStops.slice(0,30).map(v=><Row key={v.name} title={v.name} detail={v.count+' outstanding lines'}/>)}
    <Text style={s.muted}>{day.unassignedMaterials} lines without a supplier. Not confirmed stock or collection stops.</Text>
    <Button secondary label="Open materials planner" onPress={()=>route('materials')}/>
   </Card>
  </>:null}
  {feature==='followUps'?<>
   <Card>
    <Text style={s.h2}>Review queue</Text>
    <Text style={s.muted}>Invoices, quotation follow-ups, service reminders, approved credential expiry and today’s visits. Nothing is sent. Review status stays on this device and an updated record can reappear.</Text>
    {financeLimited?<Text style={s.muted}>Invoice follow-ups are hidden because not all invoice or payment records were loaded.</Text>:invoiceReviewCount(data.invoices,data.payments)>0?<Text style={s.muted}>{invoiceReviewCount(data.invoices,data.payments)} invoice records need reconciliation. No payment follow-up is suggested for them.</Text>:null}
    <View style={s.actions}><Button label={'To review ('+queued.filter(r=>!hasFollowUpReview(r,reviewed)).length+')'} secondary={showReviewed} onPress={()=>changeReviewTab(false)}/><Button label={'Reviewed ('+queued.filter(r=>hasFollowUpReview(r,reviewed)).length+')'} secondary={!showReviewed} onPress={()=>changeReviewTab(true)}/></View>
   </Card>
   <Card>
    {!reviewRows.length?<Empty>{showReviewed?'No reviewed records on this device.':'No recorded follow-ups to review in the loaded records.'}</Empty>:null}
    {reviewRows.slice(0,visibleReviews).map(r=><View key={r.id} style={s.rowBlock}>
     <Row title={r.kind+' · '+r.title} detail={r.date+' · '+r.detail} onPress={()=>route(r.route)}/>
     <Button label={showReviewed?'Return '+r.title+' to review':'Mark '+r.title+' reviewed'} secondary disabled={!!error||loading} onPress={()=>markReview(r)}/>
    </View>)}
    {reviewRows.length>visibleReviews?<Button label="Show more follow-ups" secondary onPress={()=>setVisibleReviews(n=>n+25)}/>:null}
   </Card>
  </>:null}
  {feature==='memory'?<>
   <Field label="Search learned work" value={query} onChange={setQuery}/>
   {memoryBundles.length?<Card>
    <Text style={s.h2}>Repeat job bundles</Text>
    <Text style={s.muted}>Recurring line sets are grouped by issued invoices or quote status. Quantities and prices come from the latest matching record, not a market rate.</Text>
    {memoryBundles.map(r=><Row key={r.id} title={r.label} detail={r.lines.length+' lines · '+money(r.subtotal)+' previously · '+r.count+' '+r.sourceLabel+' records'+(r.lastRecorded?' · latest '+date(r.lastRecorded):'')} onPress={openVoiceDraft&&!error&&!loading?()=>transferMemory(r.label,r.lines):undefined}/>)}
   </Card>:null}
   <Card>
    <Text style={s.h2}>Learned line items</Text>
    <Text style={s.muted}>Median prices from previous usable documents. Tap to review an invoice draft with one unit of that item; the price is not a live quote.</Text>
    {memoryLines.map((r,i)=><Row key={r.id} title={r.line.description} detail={money(r.typicalPrice)+' / '+r.line.unit+' · '+r.count+' '+r.sourceLabel+' records'+(r.count>1?' · range '+money(r.minPrice)+'–'+money(r.maxPrice):' · one example only')+(r.lastRecorded?' · latest '+date(r.lastRecorded):'')} onPress={openVoiceDraft&&!error&&!loading?()=>transferMemory(r.line.description,[{...r.line,quantity:1,unit_price:r.typicalPrice}]):undefined}/>)}
    {!memoryLines.length?<Empty>No matching lines in your recorded history.</Empty>:null}
    <Button label="Open invoice work library" secondary onPress={()=>route('invoices')}/>
   </Card>
   <Card>
    <Text style={s.h2}>Typical planned durations</Text>
    {durations.map(r=><Row key={r.title} title={r.title} detail={r.minutes+' minutes · '+r.count+' completed diary entries'}/>)}
    {!durations.length?<Empty>At least two completed appointments with matching titles are needed.</Empty>:null}
    <Text style={s.muted}>Based on scheduled duration, not actual time on site.</Text>
   </Card>
  </>:null}
  {feature==='accounting'?<>
   <Card>
    <Text style={s.h2}>Accounting period</Text>
    <Field label="From (YYYY-MM-DD)" value={from} onChange={setFrom}/>
    <Field label="To (YYYY-MM-DD)" value={to} onChange={setTo}/>
    <View style={s.actions}>{[0,1].map(prior=><Button key={prior} label={prior?'Previous UK tax year':'Current UK tax year'} secondary onPress={()=>{const range=ukAccountingTaxYear(new Date(),prior);if(range){setFrom(range.from);setTo(range.to);}}}/>)}</View><Text style={s.muted}>Date shortcuts only. Use the period your accountant needs.</Text>
    <Button label="Load date range" disabled={sharing||loading} onPress={loadPeriod}/>
    {!periodsMatch?<Text style={s.muted}>Load your new dates before sharing.</Text>:null}
   </Card>
   {totals&&periodsMatch&&accountingReady?<Card>
    <Text style={s.h2}>Recorded in this period</Text>
    <Row title="Invoices issued" detail={money(totals.issued)+' gross · '+totals.invoiceCount+' invoices'}/>
    <Row title="Payments recorded" detail={money(totals.recordedPayments)+' · '+totals.paymentCount+' ledger entries'}/>
    <Row title="Expenses recorded" detail={money(totals.costs)+' gross · '+totals.costCount+' entries'}/>
    {totals.invalid.length?<Text style={s.muted}>{totals.invalid.length} malformed or conflicting records need review. Displayed figures contain valid recorded amounts only; Reconcile these records before exporting.</Text>:null}<Row title="Recorded payments less recorded expenses" detail={money(totals.netRecorded)+' · not taxable profit'}/>{totals.monthly.length>1?<View style={s.rowBlock}><Text style={s.h2}>Monthly record breakdown</Text>{totals.monthly.slice(-12).map(m=><Row key={m.month} title={m.month} detail={'Issued '+money(m.issued)+' · received '+money(m.recordedPayments)+' · expenses '+money(m.costs)}/>)}</View>:null}<Text style={s.muted}>Issued and paid dates are different. Recorded payments are not bank verification; totals are not a VAT return.</Text>
   </Card>:null}
   <Card>
    <Text style={s.h2}>Export for your accountant</Text>
    {limited.length?<Text style={s.muted}>More than {cap} records in this period. Choose a shorter date range before exporting.</Text>:null}
    <Text style={s.muted}>Invoice and expense export uses documented VAT only. Share the separate ledger for payment dates and references.</Text>
    <Button label="Share invoices and expenses CSV" disabled={!accountingExportReady||sharing} onPress={()=>void exportCSV()}/>
    <Button label="Share recorded payment ledger CSV" secondary disabled={!accountingExportReady||sharing} onPress={()=>void exportCSV(true)}/>
    <Button label="Review job costs" secondary onPress={()=>route('profit')}/>
   </Card>
  </>:null}
  {feature==='search'?<>
   <Field label="Search jobs, invoices, customers or documents" value={query} onChange={setQuery}/>
   <View style={s.actions}>
    {[{id:'all',title:'All'},...searchKindsForTools].map(k=><MotionPressable key={k.id} accessibilityRole="button" accessibilityLabel={'Search '+k.title.toLowerCase()} accessibilityState={{selected:searchSource===k.id}} onPress={()=>setSearchSource(k.id)} style={[s.chip,searchSource===k.id&&s.chipPicked]}><Text style={[s.chipText,searchSource===k.id&&{color:C.white}]}>{k.title}</Text></MotionPressable>)}
   </View>
   <Card>
    {query.trim().length<2?<Empty>Enter at least two characters to search your loaded records.</Empty>:records.length?records.map(r=><Row key={r.id} title={r.kind+' · '+r.title} detail={r.detail} onPress={()=>route(r.route)}/>):<Empty>No matches in the loaded records.</Empty>}
    {records.length===60?<Text style={s.muted}>First 60 matches. Narrow the search to see others.</Text>:null}
   </Card>
  </>:null}
  {feature==='supply'?<>
   <Card>
    <Text style={s.h2}>Choose a material list</Text>
    {arr(data.kits).length>24?<Field label="Search material lists" value={query} onChange={v=>{setQuery(v);setVisibleKits(24);}}/>:null}
    {matchingKits.slice(0,visibleKits).map(k=><Row key={k.id} title={(kitId===k.id?'✓ ':'')+k.name} detail={arr(k.items).filter(i=>!i.done).length+' open lines'} onPress={()=>chooseKit(k.id)}/>)}
    {matchingKits.length>visibleKits?<Button label="Show more material lists" secondary onPress={()=>setVisibleKits(n=>n+24)}/>:null}
    {!!kit&&!matchingKits.length?<Empty>No material lists match this search.</Empty>:null}
    {!kit?<Button label="Create a material list" onPress={()=>route('materials')}/>:null}
    {kit&&!items.length?<Empty>All items on this list are complete.</Empty>:null}
   </Card>
   {kit&&items.length?<><Card>
    <Text style={s.h2}>Record supplier prices</Text>
    <Text style={s.muted}>Compare the same spec, pack size and VAT basis. Prices are manually confirmed, not live supplier quotes.</Text>
    <Field label="Supplier name" value={merchant} onChange={setMerchant}/>
    {items.slice(0,visiblePriceLines).map(i=>i.quantity_confirmed===false
     ?<Row key={i.id} title={i.name} detail="Confirm quantity in Materials Planner first."/>
     :<Field key={i.id} label={i.name+' · £ per '+(i.unit||'unit')+' × '+i.qty} value={prices[i.id]||''} onChange={v=>setPrices(old=>({...old,[i.id]:v}))} numeric/>)}
    {items.length>visiblePriceLines?<Button label="Show more material lines" secondary onPress={()=>setVisiblePriceLines(n=>n+20)}/>:null}
    <Button label="Add supplier prices" disabled={!!error||loading||!items.some(i=>i.quantity_confirmed!==false)} onPress={addPrices}/>
    {items.some(i=>i.quantity_confirmed===false)?<Button label="Confirm quantities in Materials Planner" secondary onPress={()=>route('materials')}/>:null}
   </Card><Card>
    <Text style={s.h2}>Basket comparison</Text>
    <Text style={s.muted}>{comparisonDirty?'Changes not saved.':comparisonSaved?'Saved for this material list on this device.':'Save prices on this device only if you want to return to this comparison.'}</Text>
    {comparison.map(r=>{
     const observationsAt=activePrices.filter(p=>p.merchant===r.merchant).map(p=>p.observedAt).sort();
     const oldest=observationsAt[0];const expired=oldest&&Date.now()-Date.parse(oldest)>7*86400000;
     return <View key={r.merchant} style={s.rowBlock}>
      <Row title={r.merchant+' · '+money(r.total)} detail={(r.complete?'Complete basket':r.priced+'/'+items.length+' priced · missing '+r.missing.join(', '))+(oldest?' · oldest price '+date(oldest):'')+(expired?' · verify current prices':'')}/>
      <Button label={'Remove '+r.merchant} secondary onPress={()=>removeSupplier(r.merchant)}/>
     </View>;
    })}
    {!comparison.length?<Empty>Add confirmed prices from at least one supplier.</Empty>:null}
    {comparison.length?<View style={s.rowBlock}><Text style={s.h2}>Lowest recorded split basket</Text>{split.complete?<><Text style={s.hero}>{money(split.total)} · {split.groups.length} supplier{split.groups.length===1?'':'s'}</Text>{split.saving!==null?<Text style={s.muted}>{money(split.saving)} below the cheapest complete single-supplier basket ({split.bestSingle}), before travel or delivery.</Text>:<Text style={s.muted}>No complete single-supplier basket at confirmed recent prices.</Text>}{split.groups.map(g=><View key={g.merchant} style={s.rowBlock}><Text style={s.rowTitle}>{g.merchant} · {money(g.total)}</Text>{g.items.map((i,n)=><Text key={n} style={s.muted}>{i.quantity} {i.unit} {i.name} · {money(i.total)}</Text>)}</View>)}</>:<Text style={s.muted}>Need recent confirmed prices for: {split.missing.join(', ')||'all open items'}.</Text>}{split.stale?<Text style={s.muted}>{split.stale} prices older than 7 days excluded. Reconfirm them before using this plan.</Text>:null}<Text style={s.muted}>Recorded prices only. Check like-for-like product specifications, VAT, stock, delivery and travel before buying.</Text></View>:null}
    {comparison.length?<View style={s.rowBlock}><Text style={s.h2}>Include delivery or collection costs</Text><Text style={s.muted}>Enter one fixed additional cost for placing an order with each supplier, including delivery or a collection cost you choose. Enter 0 only if there is no extra cost. The cheapest items may not be the cheapest order.</Text><Button label={includeOrderCosts?'Hide order cost scenario':'Compare including order costs'} secondary onPress={()=>{setScenarioKey(includeOrderCosts?'':costScenarioScope);if(!includeOrderCosts)setSupplierFees({});}}/>{includeOrderCosts&&landed?<>{landed.status==='too-many'?<Text style={s.muted}>Compare up to 10 suppliers at a time for an exact plan. Remove suppliers you do not want to consider.</Text>:<>{landed.merchants.map(name=><Field key={name} label={name+' · fixed order cost (£)'} value={supplierFees[name]||''} onChange={v=>setSupplierFees(old=>({...old,[name]:v}))} numeric/>)}{landed.status==='ready'?<><Text style={s.hero}>{money(landed.total)} including order costs</Text><Text style={s.muted}>Goods {money(landed.goods)} · entered extras {money(landed.fees)} · {landed.groups.length} supplier{landed.groups.length===1?'':'s'}</Text>{landed.groups.map(g=><View key={g.merchant} style={s.rowBlock}><Text style={s.rowTitle}>{g.merchant} · {money(g.total)}</Text><Text style={s.muted}>{money(g.fee)} fixed order cost</Text>{g.items.map((i,n)=><Text key={n} style={s.muted}>{i.quantity} {i.unit} {i.name} · {money(i.total)}</Text>)}</View>)}</>:<Text style={s.muted}>{landed.status==='missing-fees'?'Enter confirmed fixed order costs for '+landed.missing.join(', '):landed.status==='missing-prices'?'Need recent confirmed prices for '+landed.missing.join(', '):'Add open material items to compare.'}</Text>}</>}<Text style={s.muted}>This scenario stays in this view. It assumes one order per supplier and excludes minimum order rules, product-specific delivery, stock and unentered charges. Check actual checkout before buying.</Text></>:null}</View>:null}
    <Button label="Save prices on this device" disabled={!!error||loading||!comparisonDirty} onPress={savePrices}/>
    <Button label="Share comparison" secondary disabled={!comparison.length} onPress={()=>void sharePrices()}/>
    <Button label="Open supplier map" secondary onPress={()=>route('suppliers')}/>
   </Card></>:null}
  </>:null}
  {feature==='homeHealth'||feature==='warranties'?<Card><Text style={s.h2}>{feature==='homeHealth'?'Your maintenance dates':'Your recorded warranties'}</Text>
    <Text style={s.muted}>{feature==='homeHealth'?homeReview.overdue+' overdue · '+homeReview.maintenance.filter(r=>r.dueKind==='today'||r.dueKind==='soon').length+' due within 90 days · '+homeReview.missingMaintenance+' dates to review':homeReview.expiredWarranty+' recorded expiries passed · '+homeReview.expiringWarranty+' within 30 days · '+homeReview.missingWarranty+' dates to review'}</Text>
    <View style={s.actions}>{[{id:'all',label:'All properties'},...arr(data.properties)].map((p:R)=><MotionPressable key={p.id} accessibilityLabel={'Show records for '+p.label} accessibilityRole="radio" accessibilityState={{checked:propertyFilter===p.id}} style={[s.chip,propertyFilter===p.id&&s.chipPicked]} onPress={()=>{setPropertyFilter(p.id);setHomeStatus('all');}}><Text style={[s.chipText,propertyFilter===p.id&&{color:C.white}]}>{p.label}</Text></MotionPressable>)}</View>
    <View style={s.actions}>{([{id:'all',label:'All dates'},{id:'urgent',label:'Due or passed'},{id:'review',label:'Needs date review'},{id:'later',label:'Later'}] as const).map(f=><MotionPressable key={f.id} accessibilityRole="radio" accessibilityLabel={'Home dates '+f.label} accessibilityState={{checked:homeStatus===f.id}} style={[s.chip,homeStatus===f.id&&s.chipPicked]} onPress={()=>setHomeStatus(f.id)}><Text style={[s.chipText,homeStatus===f.id&&{color:C.white}]}>{f.label}</Text></MotionPressable>)}</View>
    {homeRows.map((r:R)=><Row key={r.id} title={r.title} detail={recordName(r)+' · '+r.dueState+(r.daysUntil!==null?' · '+date(r.next_due)+' · '+(r.daysUntil===0?'Today':Math.abs(r.daysUntil)+(r.daysUntil<0?' days ago':' days away')):'')}/>)}{!homeRows.length?<Empty>No matching property records in this view.</Empty>:null}
    {feature==='homeHealth'&&homeReview.optionalMaintenance>0?<Text style={s.muted}>{homeReview.optionalMaintenance} repair or other history records have no follow-up date requested; they are not counted as missing service dates.</Text>:null}
    <Text style={s.muted}>{feature==='homeHealth'?'Dates come from your records, not an automatic safety or compliance schedule. Confirm any missing dates with the service provider.':'Recorded expiry is not a determination of warranty coverage or consumer rights. Check the original agreement and keep proof of purchase.'}</Text>
    <Button secondary label={'Export next 90 days ('+homeEvents.length+')'} disabled={!homeExportReady||sharing} onPress={()=>void exportHomeDates()}/><Text style={s.muted}>Export all recorded upcoming dates for the selected property, regardless of status filter. Titles only; no address or notes. Import the calendar manually.</Text>
    <Button label="Manage Home Passport records" onPress={()=>route('properties')}/></Card>:null}
  {feature==='timeline'?<Card><Text style={s.h2}>Your jobs</Text><View style={s.actions}>{(['all','active','past'] as const).map(f=><MotionPressable key={f} accessibilityLabel={'Timeline '+f} accessibilityRole="radio" accessibilityState={{checked:timelineFilter===f}} style={[s.chip,timelineFilter===f&&s.chipPicked]} onPress={()=>setTimelineFilter(f)}><Text style={[s.chipText,timelineFilter===f&&{color:C.white}]}>{f==='all'?'All jobs':f==='active'?'Active':'Past'}</Text></MotionPressable>)}</View>{timelineVisible.map(j=><View key={j.key} style={s.rowBlock}><Text style={s.rowTitle}>{j.issue||j.trade||'Job'}</Text><Text style={s.muted}>{j.source==='urgent'?'Urgent request':'Standard request'} · Current status: {label(j.status)}</Text>{j.created_at?<Text style={s.muted}>Requested {date(j.created_at)}</Text>:null}{j.visits.map(v=><Text key={v.id} style={s.muted}>{label(v.status)} · {date(v.starts_at)} {time(v.starts_at)}</Text>)}{j.arrival?<Text style={s.rowTitle}>Estimated arrival around {time(j.arrival)} · {date(j.arrival)}</Text>:null}{j.etaState?<Text style={s.muted}>{j.etaState}</Text>:null}{j.completed_at?<Text style={s.muted}>Completed {date(j.completed_at)}</Text>:null}</View>)}{!timelineVisible.length?<Empty>No matching jobs yet.</Empty>:null}<Text style={s.muted}>Published status and appointment records only. A shared ETA is not a live route estimate.</Text><Button label="Open job activity" onPress={()=>route('jobs')}/></Card>:null}
  {feature==='quoteIntelligence'?<><Card><Text style={s.h2}>Choose a received quotation</Text>{arr(data.proposals).map(p=><Row key={p.id} title={(selected===p.id?'✓ ':'')+(p.document?.business_name||'Business')} detail={p.document?.title||'Quotation'} onPress={()=>setSelected(p.id)}/>)}{!arr(data.proposals).length?<Empty>No delivered quotes yet.</Empty>:null}</Card>{selected?<Card><Text style={s.h2}>Same-job comparison</Text><Text style={s.muted}>{quoteSetLoading?'Checking all current same-job quotations…':quoteSetError|| (quoteRankingBlocked?'Comparison may be incomplete. Refresh or open received quotes to review the full set.':quoteReview.message)}</Text>{!quoteRankingBlocked&&quoteReview.spread!==null?<Text style={s.rowTitle}>Lowest recorded comparable total: {quoteReview.lowest.join(', ')} · spread {money(quoteReview.spread)}</Text>:null}{quoteReview.quotes.map((q:R)=><View key={q.id} style={s.rowBlock}><Text style={s.rowTitle}>{q.title} · {money(q.total)}</Text><Text style={s.muted}>{label(q.decision)} · Subtotal: {money(q.subtotal)} · VAT: {money(q.vat)} · Deposit: {q.deposit===null?'Not stated':q.deposit+'%'}</Text><Text style={s.muted}>{q.reconciled?'Item prices and VAT reconcile.':q.itemSubtotal!==null?'Calculated item subtotal: '+money(q.itemSubtotal)+'. Review the recorded quote.':'Item subtotal could not be verified.'}</Text>{q.illustrativeDeposit!=null?<Text style={s.muted}>If based on total: {money(q.illustrativeDeposit)} deposit. Confirm payment basis.</Text>:null}<Text style={s.muted}>Included: {q.includes||'Not stated'}\nExcluded: {q.excludes||'Not stated'}\nDuration: {q.duration||'Not stated'}\nWarranty: {q.warranty||'Not stated'}\nPayment terms: {q.terms||'Not stated'}\nValid until: {q.validUntil||'Not stated'}</Text>{q.items.map((i:R,n:number)=><Text key={n} style={s.muted}>{i.kind}: {i.description||'Description not stated'} · {i.quantity??'Quantity not stated'} {i.unit} × {money(i.unit_price)} = {money(i.lineTotal)}</Text>)}{q.issues.length?<Text style={s.muted}>Clarify: {q.issues.join(' ')}</Text>:null}</View>)}<Button label="Open received quotes" onPress={()=>route('proposals')}/></Card>:null}</>:null}
  </>}
  {fetchedAt?<Text style={s.fine}>Loaded {time(fetchedAt)} UK time{limited.length?' · some lists show the most recent '+cap+' records':''}. Refresh before making a decision.</Text>:null}
  </ScrollView>
 </View>
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:C.proBackground},header:{flexDirection:'row',alignItems:'center',padding:15,...toolInterface.header},back:{minHeight:44,minWidth:44,alignItems:'center',justifyContent:'center',...toolInterface.back},eyebrow:{color:C.teal,...toolInterface.kicker},title:{color:C.ink,...toolInterface.title},page:{paddingBottom:24,gap:12,...toolInterface.content},card:{backgroundColor:C.white,padding:15,gap:12,...toolInterface.panel},h2:{color:C.ink,...toolInterface.section},hero:{fontSize:26,fontWeight:'600',color:C.ink},muted:{fontSize:13,color:C.muted,lineHeight:19},fine:{fontSize:11,color:C.muted},label:{color:C.ink,...toolInterface.label},input:{padding:12,color:C.ink,...toolInterface.input},row:{flexDirection:'row',gap:8,alignItems:'center',minHeight:48,paddingVertical:8,borderBottomWidth:1,borderColor:C.line},actions:{flexDirection:'row',flexWrap:'wrap',gap:8},chip:{minHeight:44,paddingHorizontal:12,paddingVertical:8,borderRadius:18,justifyContent:'center',backgroundColor:C.tealTint},chipPicked:{backgroundColor:C.darkTeal},chipText:{color:C.teal,fontWeight:'500',fontSize:13},rowBlock:{gap:5,paddingVertical:10,borderBottomWidth:1,borderColor:C.line},rowTitle:{fontSize:15,fontWeight:'600',color:C.ink},button:{backgroundColor:C.darkTeal,padding:12,alignItems:'center',justifyContent:'center',...toolInterface.primary},outline:{backgroundColor:C.tealTint},buttonText:{color:C.white,textAlign:'center',...toolInterface.primaryText}});
