import {toolInterface} from './ToolInterface';
import {WorkspaceSummary,type WorkspaceKind} from './ToolWorkspaceSummary';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Linking,ScrollView,Share,StyleSheet,Text,TextInput,View} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {File} from 'expo-file-system';
import {ArrowLeft,BriefcaseBusiness,Check,ChevronRight,ClipboardCheck,Lightbulb,RefreshCw,ShieldCheck,Trash2} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {buildQuoteScope,quoteHourlyLabour,formatQuoteScope,restoreQuoteScope,readLocalToolDraft,saveLocalToolDraft,addCivilDays,addCivilMonths,isSameReminder,quoteFollowUps,checklistProgress,vaultStatus,filterVaultDocuments,radarDeadline,recordedCostSummary,formatCivilDay,londonDay,reminderGroup,validateServiceReminder,CHECKLIST_STAGES,formatChecklistTask,readChecklistTask,STARTER_TASKS,startToolReceipt,clearToolReceipt,peekToolReceipt,vaultFileFingerprint,vaultFileMatches,vaultPathMatches,civilUKDay,invoiceCollections,quotePerformance,validateCrewTime,crewCostPence,bookingProfileFields,bookingContactCard,saveBookingContactDraft,knownNonnegative,validateRadarPrefs,saveRadarPreferences,radarMatches,GROWTH_EXAMPLES,validateGrowthTemplate,renderGrowthMessage,findDiaryOpenings,diaryScheduleIssues,londonClock,type SmartGridDraft,type ChecklistStage} from './lib/businessSuiteWorkflows.mjs';
import {confirmedWrite,createLatestRequest,createSingleFlight,makeClientWriteId} from './lib/confirmedWrite.mjs';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
import {ukSlotToISO,formatUKDateTime} from './lib/scheduling';

export type {SmartGridDraft} from './lib/businessSuiteWorkflows.mjs';
export type QuoteDraftFromSuite={title:string;scope:string;labour:number|null;materials:number|null;markup:number|null;included?:string;excluded?:string;assumptions?:string};
export type BusinessFeature='radar'|'quoteStudio'|'assistant'|'smartDiary'|
 'commandCentre'|'moneyHub'|'crewOps'|'repeatEngine'|'bookingProfile'|
 'documentVault'|'insights'|'growthKit';

type R=Record<string,any>;
type RadarOffer={id:string;kind:'standard'|'urgent';sourceId:string;distance:number|null;value:number|null;offeredAt:string;job:R};

const C=theme.colors;
const titles:Record<BusinessFeature,string>={
 radar:'Opportunity Radar',quoteStudio:'Smart Quote Studio',assistant:'Business Assistant',
 smartDiary:'Smart Diary & Gap Filler',commandCentre:'Job Command Centre',
 moneyHub:'Money Hub',crewOps:'Crew Operations',repeatEngine:'Repeat Customer Engine',
 bookingProfile:'Business Booking Profile',documentVault:'Document Vault',
 insights:'Business Insights',growthKit:'Growth Toolkit'
};
const subtitles:Record<BusinessFeature,string>={
 radar:'Match real work to your trade and area',quoteStudio:'Prepare better scopes and reusable quotes',
 assistant:'Understand what your business records suggest',
 smartDiary:'Spot possible booking gaps in your diary',
 commandCentre:'Keep job checklists in one place',
 moneyHub:'Track invoices, money due and job costs',
 crewOps:'Record agreed helper hours alongside Crew',
 repeatEngine:'Keep track of legitimate service follow-ups',
 bookingProfile:'Prepare a shareable business contact profile',
 documentVault:'Store and retrieve private trade documents',
 insights:'See your actual business performance',
 growthKit:'Save reusable customer communication drafts'
};
const definitions:Record<BusinessFeature,string[]>={
 radar:['job_offers','urgent_request_offers','trade_suite_radar_prefs'],
 quoteStudio:['trade_suite_templates'],
 assistant:['trade_quotes','trade_invoices','trade_appointments','trade_customers','trade_job_costs'],
 smartDiary:['trade_appointments','trade_working_hours','trade_grid_slots'],
 commandCentre:['jobs','urgent_requests','trade_suite_job_tasks'],
 moneyHub:['trade_invoices','trade_job_costs','trade_quotes'],
 crewOps:['crew_requests','trade_suite_crew_hours'],
 repeatEngine:['trade_customers','trade_suite_reminders'],
 bookingProfile:['tradesperson_profiles','trade_suite_booking_profile'],
 documentVault:['trade_suite_documents'],
 insights:['trade_quotes','trade_invoices','trade_job_costs','jobs','urgent_requests','trade_customers','trade_appointments'],
 growthKit:['trade_suite_templates','trade_customers','tradesperson_profiles']
};
const ownerField:Record<string,string>={
 job_offers:'tradesperson_id',urgent_request_offers:'tradesperson_id',
 trade_quotes:'tradesperson_id',trade_invoices:'tradesperson_id',trade_appointments:'tradesperson_id',
 trade_customers:'tradesperson_id',trade_job_costs:'tradesperson_id',trade_working_hours:'tradesperson_id',
 trade_grid_slots:'tradesperson_id',tradesperson_profiles:'user_id',
 jobs:'accepted_tradesperson_id',urgent_requests:'accepted_tradesperson_id',
 crew_requests:'owner_id',trade_suite_radar_prefs:'tradesperson_id',
 trade_suite_templates:'tradesperson_id',trade_suite_reminders:'tradesperson_id',
 trade_suite_job_tasks:'tradesperson_id',trade_suite_crew_hours:'tradesperson_id',
 trade_suite_booking_profile:'tradesperson_id',trade_suite_documents:'tradesperson_id'
};
const pound=(v:any)=>'£'+(Number(v)||0).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
const shortDate=(x:any)=>x?new Date(String(x)).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'';
const num=(x:any)=>Number.isFinite(Number(x))?Number(x):0;
const err=(x:any)=>x?.message||String(x||'Please try again');
function Input({label,value,onChange,multiline=false,placeholder,number=false}:{
 label:string;value:string;onChange:(v:string)=>void;multiline?:boolean;placeholder?:string;number?:boolean
}){return <View style={sx.field}><Text style={sx.label}>{label}</Text>
 <TextInput value={value} onChangeText={onChange} placeholder={placeholder}
  accessibilityLabel={label} placeholderTextColor="#819391" multiline={multiline} textAlignVertical={multiline?'top':'center'}
  keyboardType={number?'decimal-pad':'default'} style={[sx.input,multiline&&{minHeight:95}]}/></View>}
function Btn({label,onPress,secondary=false,disabled=false}:{
 label:string;onPress:()=>void;secondary?:boolean;disabled?:boolean
}){return <MotionPressable onPress={onPress} disabled={disabled}
 accessibilityRole="button" accessibilityLabel={label}
 style={[sx.button,secondary&&sx.secondary,disabled&&{opacity:.5}]}>
 <Text style={[sx.buttonText,secondary&&{color:C.teal}]}>{label}</Text>
 </MotionPressable>}
function Pill({label,active,onPress}:{label:string;active:boolean;onPress:()=>void}){
 return <MotionPressable accessibilityRole="button" accessibilityState={{selected:active}}
 onPress={onPress} style={[sx.pill,active&&{backgroundColor:C.darkTeal}]}>
  <Text style={[sx.pillText,active&&{color:'#FFFFFF'}]}>{label}</Text>
 </MotionPressable>
}
function Card({children}:{children:React.ReactNode}){return <View style={sx.card}>{children}</View>}
function Empty({children}:{children:string}){return <View style={sx.empty}>
  <View style={sx.emptyIcon}><ClipboardCheck size={22} color={C.teal}/></View>
  <Text style={sx.emptyTitle}>Nothing here yet</Text>
  <Text style={[sx.muted,{textAlign:'center'}]}>{children}</Text>
 </View>}
function Metric({label,value}:{label:string;value:string|number}){return <View style={sx.metric}>
 <Text style={sx.metricValue}>{value}</Text><Text style={sx.muted}>{label}</Text></View>}

export default function TradeBusinessSuiteScreen({feature,goBack,openTool,openQuoteDraft,openGridDraft,openInvoicePreview}:{
 feature:BusinessFeature;goBack:()=>void;openTool:(screen:string)=>void;
 openQuoteDraft:(draft:QuoteDraftFromSuite)=>void;openGridDraft?:(draft:SmartGridDraft)=>void;openInvoicePreview?:(invoiceId:string)=>void;
}){
 const [uid,setUid]=useState('');
 const [rows,setRows]=useState<Record<string,R[]>>({});
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [problem,setProblem]=useState('');
 const [refreshing,setRefreshing]=useState(false);
 const [tradeFilter,setTradeFilter]=useState('');
 const [maxMiles,setMaxMiles]=useState('15');
 const [minValue,setMinValue]=useState('0');
 const [radarKind,setRadarKind]=useState<'all'|'standard'|'urgent'>('all');
 const [radarOrder,setRadarOrder]=useState<'newest'|'nearest'>('newest');
 const [radarUnknown,setRadarUnknown]=useState(true);
 const [radarFilterOpen,setRadarFilterOpen]=useState(false);
 const [radarDirty,setRadarDirty]=useState(false);
 const [scopeTitle,setScopeTitle]=useState('');
 const [scopeBody,setScopeBody]=useState('');
 const [scopeExcluded,setScopeExcluded]=useState('');
 const [scopeAssumptions,setScopeAssumptions]=useState('');
 const [localQuoteOwner,setLocalQuoteOwner]=useState('');
 const [quoteStep,setQuoteStep]=useState<'scope'|'pricing'|'library'>('scope');
 const [workflowError,setWorkflowError]=useState('');
 const requests=useRef(createLatestRequest()),operation=useRef(createSingleFlight());
 const dataOwner=useRef('');
 const [labour,setLabour]=useState('');
 const [labourHours,setLabourHours]=useState(''),[labourRate,setLabourRate]=useState('');
 const hourlyEstimate=quoteHourlyLabour(labourHours,labourRate);
 const [materials,setMaterials]=useState('');
 const [markup,setMarkup]=useState('0');
 const [question,setQuestion]=useState<'quotes'|'money'|'customers'>('quotes');
 const [collectionTab,setCollectionTab]=useState<'overdue'|'soon'|'later'|'received'|'review'>('overdue');
 const [insightDays,setInsightDays]=useState(30);
 const [selectedJob,setSelectedJob]=useState<{id:string;kind:'standard'|'urgent';title:string}|null>(null);
 const [taskTitle,setTaskTitle]=useState('');
 const [taskStage,setTaskStage]=useState<ChecklistStage>('Before visit');
 const [taskFilter,setTaskFilter]=useState<'all'|'open'|'done'>('all');
 const [diaryMinutes,setDiaryMinutes]=useState(60),[diaryBuffer,setDiaryBuffer]=useState(15);
 const [diaryClock,setDiaryClock]=useState(()=>Date.now());
 const [customerId,setCustomerId]=useState('');
 const [reminderTitle,setReminderTitle]=useState('');
 const [reminderDate,setReminderDate]=useState('');
 const [reminderNote,setReminderNote]=useState('');
 const [repeatOwner,setRepeatOwner]=useState('');
 const [repeatView,setRepeatView]=useState<'due'|'soon'|'later'|'done'|'new'>('due');
 const [customerSearch,setCustomerSearch]=useState('');
 const [hoursApp,setHoursApp]=useState('');
 const [hoursDate,setHoursDate]=useState(londonDay);
 const [crewPeriod,setCrewPeriod]=useState<'week'|'all'>('week');
 const [hoursCount,setHoursCount]=useState('');
 const [hoursRate,setHoursRate]=useState('');
 const [hoursNote,setHoursNote]=useState('');
 const [businessHeadline,setBusinessHeadline]=useState('');
 const [businessServices,setBusinessServices]=useState('');
 const [bookingNotes,setBookingNotes]=useState('');
 const [bookingOwner,setBookingOwner]=useState(''),[bookingPanel,setBookingPanel]=useState<'edit'|'preview'>('edit');
 const [includePublicPhone,setIncludePublicPhone]=useState(false),[bookingDirty,setBookingDirty]=useState(false);
 const sharingCard=useRef(createSingleFlight());
 const [documentLabel,setDocumentLabel]=useState('');
 const [documentKind,setDocumentKind]=useState('other');
 const [documentExpiry,setDocumentExpiry]=useState('');
 const [vaultFilter,setVaultFilter]=useState('all');
 const [vaultSearch,setVaultSearch]=useState(''),[vaultPeriod,setVaultPeriod]=useState('all');
 const [chosen,setChosen]=useState<{name:string;uri:string;size:number}|null>(null);
 const [templateType,setTemplateType]=useState<'follow_up'|'review'|'general'>('follow_up');
 const [templateTitle,setTemplateTitle]=useState('');
 const [templateBody,setTemplateBody]=useState('');
 const [growthOwner,setGrowthOwner]=useState(''),[growthView,setGrowthView]=useState<'compose'|'library'|'preview'>('compose');
 const [growthCustomer,setGrowthCustomer]=useState(''),[growthJob,setGrowthJob]=useState(''),[growthBusiness,setGrowthBusiness]=useState('');
 const [growthPermission,setGrowthPermission]=useState(false);
 const growthSharing=useRef(createSingleFlight());
 const [radarItems,setRadarItems]=useState<RadarOffer[]>([]);

 const list=(name:string)=>rows[name]||[];
 const showTools=!loading&&(!problem||Object.keys(rows).length>0||(['quoteStudio','repeatEngine','bookingProfile','growthKit'].includes(feature)&&!!uid));
 const refresh=useCallback(async()=>{
  const current=requests.current.start();
  setRefreshing(true);
  try {
  const {data:{user},error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),10000,'Could not reach your account. Try again when connected.');
  if(!current())return;
  if(authError||!user){
   if(authError?.name==='AuthRetryableFetchError')throw authError;
   dataOwner.current='';setProblem('Please sign in as a tradesperson.');setUid('');setRows({});setRadarItems([]);setSelectedJob(null);setLoading(false);return;
  }
  const id=user.id;
  if(dataOwner.current!==id){dataOwner.current=id;setRows({});setRadarItems([]);setSelectedJob(null);setTaskTitle('');setTradeFilter('');setMaxMiles('15');setMinValue('0');setRadarKind('all');setRadarDirty(false);setVaultSearch('');setVaultPeriod('all');}
  setUid(id);
  const names=definitions[feature];
  const result=await withRequestDeadline(()=>Promise.all(names.map(async table=>{
   const columns=feature==='bookingProfile'&&table==='tradesperson_profiles'?
    'user_id,business_name,display_name,primary_trade,public_phone':
    feature==='growthKit'&&table==='tradesperson_profiles'?'user_id,business_name,display_name':
    feature==='radar'&&table==='job_offers'?'id,job_id,status,distance_miles,quoted_price,route_price,offered_at':
    feature==='radar'&&table==='urgent_request_offers'?'id,request_id,status,distance_miles,offered_at':'*';
   let req=supabase.from(table).select(columns).limit(250);
   if(ownerField[table])req=req.eq(ownerField[table],id);
   if(feature==='radar'&&['job_offers','urgent_request_offers'].includes(table))req=req.eq('status','offered').order('offered_at',{ascending:false});
   if(['moneyHub','assistant','insights'].includes(feature)&&['trade_quotes','trade_invoices','trade_job_costs'].includes(table))req=req.order('created_at',{ascending:false});
   if(table==='trade_suite_crew_hours')req=req.order('worked_on',{ascending:false});
   if(['assistant','insights'].includes(feature)&&table==='trade_appointments')req=req.gte('starts_at',new Date().toISOString()).eq('status','scheduled').order('starts_at');
   if(table==='trade_suite_documents')req=req.order('created_at',{ascending:false});
   if(feature==='smartDiary'&&['trade_appointments','trade_grid_slots'].includes(table)){
    const now=new Date(),horizon=new Date(now.getTime()+15*86400000);
    req=req.gt('ends_at',new Date(now.getTime()-30*60000).toISOString()).lt('starts_at',horizon.toISOString()).order('starts_at');
   }
   const response=await req;
   return {table,data:(response.data||[]) as R[],error:response.error};
  })),12000,'Could not refresh your tools. Try again when connected.');
  if(!current())return;
  const failed=result.find(x=>x.error);
  if(failed){setProblem('Could not refresh these records. Try again when connected.');setLoading(false);return;}
  const next:Record<string,R[]>={};
  result.forEach(x=>{next[x.table]=x.data;});
  if(feature==='crewOps'){
   const ownIds=(next.crew_requests||[]).map(row=>row.id);
   const chunks=Array.from({length:Math.ceil(ownIds.length/60)},(_,i)=>ownIds.slice(i*60,(i+1)*60));
   const applications=await withRequestDeadline(()=>Promise.all(chunks.map(async ids=>{
    const response=await supabase.from('crew_applications').select('id,request_id,worker_id,status')
     .in('request_id',ids).eq('status','accepted').limit(250);
    if(response.error)throw response.error;
    return response.data||[];
   })),12000,'Could not load accepted Crew members.');
   if(!current())return;
   next.crew_applications=applications.flat();
   const workerIds=[...new Set(next.crew_applications.map(row=>row.worker_id))];
   if(workerIds.length){
    const profiles=await withRequestDeadline(()=>supabase.from('crew_profiles').select('user_id,display_name').in('user_id',workerIds.slice(0,100)),9000,'Crew names could not be loaded.').catch(()=>null);
    if(!current())return;
    next.crew_profiles=profiles?.data||[];
   }
  }
  if(['moneyHub','assistant','insights'].includes(feature)){
   const invoiceIds=(next.trade_invoices||[]).filter(row=>['sent','paid'].includes(row.status)).map(row=>row.id);
   const chunks=Array.from({length:Math.ceil(invoiceIds.length/60)},(_,i)=>invoiceIds.slice(i*60,(i+1)*60));
   const found=await withRequestDeadline(()=>Promise.all(chunks.map(async ids=>{
    const payments:R[]=[];
    for(let page=0;page<8;page++){
     const response=await supabase.from('trade_invoice_payments').select('id,invoice_id,amount')
      .eq('tradesperson_id',id).in('invoice_id',ids).order('id').range(page*250,page*250+249);
     if(response.error)throw response.error;
     payments.push(...(response.data||[]));
     if((response.data||[]).length<250)return payments;
    }
    throw Error('Too many payment records to calculate a reliable balance here.');
   })),12000,'Could not read the payment ledger.');
   if(!current())return;
   next.trade_invoice_payments=found.flat();
  }
  if(feature==='radar'){
   const flexible=(next.job_offers||[]).map(x=>({id:x.id,kind:'standard' as const,sourceId:x.job_id,
    distance:knownNonnegative(x.distance_miles),value:knownNonnegative(x.quoted_price??x.route_price),offeredAt:x.offered_at}));
   const urgent=(next.urgent_request_offers||[]).map(x=>({id:x.id,kind:'urgent' as const,sourceId:x.request_id,
    distance:knownNonnegative(x.distance_miles),value:null,offeredAt:x.offered_at}));
   const loadOffers=async(table:'jobs'|'urgent_requests',ids:string[])=>{
    const chunks=Array.from({length:Math.ceil(ids.length/60)},(_,i)=>ids.slice(i*60,(i+1)*60));
    const result=await Promise.all(chunks.map(async sourceIds=>{
     const response=table==='jobs'?
      await supabase.from('jobs').select('id,trade,issue,status,flexible_deadline,requested_end').in('id',sourceIds):
      await supabase.from('urgent_requests').select('id,trade,issue,status').in('id',sourceIds);
     if(response.error)throw response.error;
     return (response.data||[]) as R[];
    }));
    return new Map(result.flat().map(row=>[row.id,row]));
   };
   const [jobDetails,urgentDetails]=await withRequestDeadline(()=>Promise.all([
    loadOffers('jobs',flexible.map(x=>x.sourceId)),loadOffers('urgent_requests',urgent.map(x=>x.sourceId))
   ]),12000,'Could not read matched job details.');
   if(!current())return;
   const mapped:RadarOffer[]=[];
   for(const item of [...flexible,...urgent]){
    const job=(item.kind==='standard'?jobDetails:urgentDetails).get(item.sourceId);
    // A stale offered row is not a current offer if its source already closed.
    if(!job||(item.kind==='standard'?!['posted','offered'].includes(job.status):job.status!=='searching'))continue;
    if(item.kind==='standard'&&[job.flexible_deadline,job.requested_end].some(d=>d&&Date.parse(d)<=Date.now()))continue;
    mapped.push({...item,job});
   }
   setRadarItems(mapped);
  }
  setRows(next);setProblem('');setLoading(false);
  } catch(e) {
  if(current()&&['quoteStudio','repeatEngine','bookingProfile','growthKit'].includes(feature)&&!dataOwner.current){
   const session=await withRequestDeadline(()=>supabase.auth.getSession(),2000,'Sign in to restore your draft.').catch(()=>null);
   const id=session?.data.session?.user.id;
   if(id&&current()){dataOwner.current=id;setUid(id);}
  }
  if(current()){setProblem('Could not refresh your tools. Try again when connected.');setLoading(false);}
 }
  finally {if(current())setRefreshing(false);}
 },[feature]);
 useEffect(()=>{setRows({});setLoading(true);void refresh();return()=>requests.current.invalidate();},[refresh]);
 useWorkspaceRefresh(uid,'business-suite-'+feature,refresh,busy||loading||refreshing,true);
 useEffect(()=>{
  let timer:ReturnType<typeof setTimeout>|undefined;
  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
   if((session?.user.id||'')===dataOwner.current)return;
   requests.current.invalidate();dataOwner.current='';setUid('');setRows({});setRadarItems([]);setRadarDirty(false);radarBaseline.current=undefined;bookingBaseline.current=undefined;setSelectedJob(null);setGrowthPermission(false);setIncludePublicPhone(false);setLoading(true);
   // Leave auth callback before querying Supabase again.
   if(timer)clearTimeout(timer);timer=setTimeout(()=>void refresh(),0);
  });
  return()=>{if(timer)clearTimeout(timer);subscription.unsubscribe();};
 },[refresh]);
 const run=async(action:()=>Promise<void>)=>{
  const release=operation.current.start();if(!release)return;
  setBusy(true);setWorkflowError('');
  try{await action();await refresh();}
  catch(e){setWorkflowError(err(e));}
  finally{release();setBusy(false);}
 };
 const changeExisting=async(table:string,id:string,changes:R)=>{
  const saved=await confirmedWrite<R>({
   write:()=>withRequestDeadline(()=>supabase.from(table).update(changes)
    .eq('id',id).eq('tradesperson_id',uid).select('*').maybeSingle(),9000,'Change not confirmed yet. Try again when connected.'),
   verify:()=>withRequestDeadline(()=>supabase.from(table).select('*')
    .eq('id',id).eq('tradesperson_id',uid).maybeSingle(),9000,'Change not confirmed yet.'),
   matches:row=>!!row&&row.id===id&&row.tradesperson_id===uid&&Object.entries(changes).every(([field,value])=>row[field]===value),
  });
  if(dataOwner.current===uid)setRows(old=>({...old,[table]:(old[table]||[]).map(row=>row.id===id?saved:row)}));
 };
 const confirmDelete=(title:string,action:()=>Promise<void>)=>{
  Alert.alert(title,'This cannot be undone.',[
   {text:'Cancel',style:'cancel'},
   {text:'Delete',style:'destructive',onPress:()=>void run(action)}
  ]);
 };
 const quotes=list('trade_quotes');
 const invoices=list('trade_invoices');
 const appointments=list('trade_appointments');
 const customers=list('trade_customers');
 const costs=list('trade_job_costs');
 const tasks=list('trade_suite_job_tasks');
 const radarBaseline=useRef<R|null|undefined>(undefined);
 const radarPrefs=(()=>{try{return validateRadarPrefs({trade:tradeFilter,miles:maxMiles,minimum:minValue,urgent:radarKind==='urgent'});}catch{return null;}})();
 const filteredRadar=radarPrefs?radarMatches(radarItems.filter(x=>radarDeadline(x,diaryClock).kind!=='ended'),{kind:radarKind,trade:radarPrefs.trade_filter,
  miles:radarPrefs.max_distance_miles,minimum:radarPrefs.minimum_job_value,
  allowUnknownDistance:radarUnknown,sort:radarOrder}):[];
 useEffect(()=>{
  const prefs=(rows.trade_suite_radar_prefs||[])[0];
  if(feature!=='radar'||radarDirty||!Object.hasOwn(rows,'trade_suite_radar_prefs'))return;
  radarBaseline.current=prefs||null;
  if(!prefs)return;
  setTradeFilter(prefs.trade_filter||'');setMaxMiles(String(prefs.max_distance_miles||15));setMinValue(String(prefs.minimum_job_value||0));
  setRadarKind(previous=>prefs.urgent_only?'urgent':previous==='standard'?'standard':'all');
 },[feature,rows,radarDirty]);
 const today=londonDay();
 const waitingQuotes=quotes.filter(x=>x.status==='sent');
 const collection=invoiceCollections(invoices as Array<R&{id:string;status:string}>,
  list('trade_invoice_payments') as Array<R&{id:string;invoice_id:string;amount:unknown}>,today);
 const totalCosts=recordedCostSummary(costs);
 const recentQuotes=quotePerformance(quotes,addCivilDays(today,1-insightDays)||today,today);
 const previousQuotes=quotePerformance(quotes,addCivilDays(today,1-2*insightDays)||today,addCivilDays(today,-insightDays)||today);
 const followUps=quoteFollowUps(quotes,today);
 const vaultDocs=list('trade_suite_documents');
 const vaultVisible=filterVaultDocuments(vaultDocs,{category:vaultFilter,search:vaultSearch,status:vaultPeriod,today});
 const collectionLimited=invoices.length>=250;
 const viewInvoice=(invoiceId:string)=>openInvoicePreview?openInvoicePreview(invoiceId):openTool('tradeInvoices');
 const shareText=async(title:string,body:string)=>{
  await Share.share({title,message:body});
 };
 const saveRadar=()=>void run(async()=>{
  const saved=await saveRadarPreferences(supabase,uid,radarBaseline.current,{trade:tradeFilter,miles:maxMiles,minimum:minValue,urgent:radarKind==='urgent'});
  if(dataOwner.current===uid){radarBaseline.current=saved;setRows(old=>({...old,trade_suite_radar_prefs:[saved]}));setTradeFilter(saved.trade_filter||'');setMaxMiles(String(saved.max_distance_miles));setMinValue(String(saved.minimum_job_value));setRadarKind(v=>saved.urgent_only?'urgent':v==='standard'?'standard':'all');setRadarDirty(false);setRadarFilterOpen(false);}
 });
 const quoteInputs={title:scopeTitle,included:scopeBody,excluded:scopeExcluded,assumptions:scopeAssumptions,labour,materials,markup};
 const quotePreview=(()=>{try{return buildQuoteScope(quoteInputs);}catch{return null;}})();
 useEffect(()=>{
  if(!uid||feature!=='quoteStudio'||uid===localQuoteOwner)return;
  const draft=readLocalToolDraft(localStorage,uid,'quote');
  setScopeTitle(draft?.title||'');setScopeBody(draft?.included||'');setScopeExcluded(draft?.excluded||'');
  setScopeAssumptions(draft?.assumptions||'');setLabour(draft?.labour||'');setLabourHours('');setLabourRate('');setMaterials(draft?.materials||'');setMarkup(draft?.markup||'0');
  setLocalQuoteOwner(uid);
 },[feature,uid,localQuoteOwner]);
 useEffect(()=>{
  if(feature==='quoteStudio'&&uid&&uid===localQuoteOwner)saveLocalToolDraft(localStorage,uid,'quote',quoteInputs);
 },[feature,uid,localQuoteOwner,scopeTitle,scopeBody,scopeExcluded,scopeAssumptions,labour,materials,markup]);
 const createWorkflowRow=async(table:string,values:R)=>{
  if(!uid)throw new Error('Sign in before saving.');
  const {data,error}=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not verify your account. Your draft is still here.');
  if(error||data.user?.id!==uid)throw new Error('Could not verify your account. Your draft is still here.');
  const id=startToolReceipt(localStorage,uid,table,values,makeClientWriteId);
  const saved=await confirmedWrite<R>({
   write:()=>withRequestDeadline(()=>supabase.from(table).insert({id,tradesperson_id:uid,...values}).select('*').maybeSingle(),9000,'Save not confirmed yet. Try again when connected.'),
   verify:()=>withRequestDeadline(()=>supabase.from(table).select('*').eq('id',id).eq('tradesperson_id',uid).maybeSingle(),9000,'Save not confirmed yet.'),
   matches:row=>!!row&&row.id===id&&row.tradesperson_id===uid&&Object.entries(values).every(([field,value])=>row[field]===value)
  });
  try{clearToolReceipt(localStorage,uid,table,values,id);}catch{/* Reusing the retained ID is still safe. */}
  if(dataOwner.current===uid)setRows(old=>({...old,[table]:[...(old[table]||[]).filter(row=>row.id!==id),saved]}));
 };
 const saveQuoteTemplate=()=>void run(async()=>{
  const draft=buildQuoteScope(quoteInputs);
  await createWorkflowRow('trade_suite_templates',{category:'quote',title:draft.title,body:formatQuoteScope(draft)});
  setQuoteStep('library');
 });
 const handoffQuote=(share=false)=>{
  setWorkflowError('');
  try{
   const draft=buildQuoteScope(quoteInputs);
   if(share)void shareText('Draft quote',formatQuoteScope(draft)).catch(e=>setWorkflowError(err(e)));
   else openQuoteDraft(draft);
  }catch(e){setWorkflowError(err(e));}
 };
 useEffect(()=>{
  if(!['smartDiary','radar'].includes(feature))return;
  setDiaryClock(Date.now());
  const timer=setInterval(()=>setDiaryClock(Date.now()),60000);
  return()=>clearInterval(timer);
 },[feature]);
 const workingHours=list('trade_working_hours'),gridSlots=list('trade_grid_slots');
 const datedAppointments=appointments.filter(x=>x.status==='scheduled'&&Date.parse(x.ends_at)>diaryClock);
 const diaryIncomplete=appointments.length>=250||gridSlots.length>=250;
 const diaryIssues=feature==='smartDiary'?diaryScheduleIssues({workingHours,appointments,gridSlots}):[];
 const gaps=feature==='smartDiary'&&!diaryIncomplete&&!problem?findDiaryOpenings({
  now:new Date(diaryClock),workingHours,appointments,gridSlots,minimum:diaryMinutes,buffer:diaryBuffer,horizon:14
 },ukSlotToISO):[];
 const jobOptions=[...list('jobs').map(x=>({id:x.id,kind:'standard' as const,title:x.issue||x.trade||'Marketplace job'})),
 ...list('urgent_requests').map(x=>({id:x.id,kind:'urgent' as const,title:x.issue||x.trade||'Urgent callout'}))];
 const tasksFor=(job:{id:string;kind:'standard'|'urgent'})=>tasks.filter(t=>t.job_id===job.id&&t.job_kind===job.kind);
 const selectedTasks=selectedJob?tasksFor(selectedJob):[];
 const selectedTaskCount=selectedTasks.filter(t=>t.is_done).length;
 const taskProgress=checklistProgress(selectedTasks);
 const checkChecklistJob=async(job:NonNullable<typeof selectedJob>)=>{
  const auth=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not verify your account.');
  if(auth.error||auth.data.user?.id!==uid||dataOwner.current!==uid)throw Error('Sign in to the same account before changing a checklist.');
  const current=await withRequestDeadline(()=>supabase.from(job.kind==='urgent'?'urgent_requests':'jobs').select('id,status,accepted_tradesperson_id').eq('id',job.id).eq('accepted_tradesperson_id',uid).maybeSingle(),9000,'Could not verify the assigned job.');
  if(current.error||!current.data||current.data.id!==job.id||current.data.accepted_tradesperson_id!==uid||['cancelled','expired'].includes(current.data.status))throw Error('This job is no longer assigned or available. Refresh before changing its checklist.');
 };
 const writeChecklistTask=async(job:NonNullable<typeof selectedJob>,title:string)=>{
  await checkChecklistJob(job);
  const existing=await withRequestDeadline(()=>supabase.from('trade_suite_job_tasks').select('id,title,job_id,job_kind,tradesperson_id').eq('tradesperson_id',uid).eq('job_id',job.id).eq('job_kind',job.kind).limit(501),9000,'Could not check existing checklist items.');
  if(existing.error||(existing.data||[]).length>=501)throw Error('The existing checklist could not be fully checked. Refresh before adding tasks.');
  const values={job_id:job.id,job_kind:job.kind,title,is_done:false};
  if(existing.data?.some((r:R)=>r.tradesperson_id===uid&&r.job_id===job.id&&r.job_kind===job.kind&&String(r.title).trim().toLowerCase()===title.trim().toLowerCase())){const pending=peekToolReceipt(localStorage,uid,'trade_suite_job_tasks',values);if(pending)try{clearToolReceipt(localStorage,uid,'trade_suite_job_tasks',values,pending);}catch{}return;}
  await createWorkflowRow('trade_suite_job_tasks',values);
 };
 const addTask=()=>void run(async()=>{
  if(!selectedJob)throw new Error('Choose a job first.');
  const title=formatChecklistTask(taskStage,taskTitle);
  if(selectedTasks.some(t=>String(t.title).trim().toLowerCase()===title.toLowerCase()))throw Error('This task is already on the checklist.');
  await writeChecklistTask(selectedJob,title);setTaskTitle('');
 });
 const addStarterChecklist=()=>void run(async()=>{
  if(!selectedJob)throw new Error('Choose a job first.');
  const titles=new Set(selectedTasks.map(t=>t.title));
  const missing=STARTER_TASKS.map(t=>formatChecklistTask(t.stage,t.title)).filter(title=>!titles.has(title));
  if(!missing.length)return;
  try{
   for(const title of missing)await writeChecklistTask(selectedJob,title);
  }catch(e){await refresh();throw e;}
 });
 const setTaskDone=(task:R)=>void run(async()=>{
  if(!selectedJob||task.job_id!==selectedJob.id||task.job_kind!==selectedJob.kind||task.tradesperson_id!==uid)throw Error('Select your own assigned job checklist.');
  await checkChecklistJob(selectedJob);
  const wanted=!task.is_done,fields='id,title,job_id,job_kind,tradesperson_id,is_done,created_at';
  const read=()=>withRequestDeadline(()=>supabase.from('trade_suite_job_tasks').select(fields).eq('id',task.id).eq('tradesperson_id',uid).maybeSingle(),9000,'Task status could not be verified.');
  const match=(r:R|null)=>!!r&&r.id===task.id&&r.tradesperson_id===uid&&r.job_id===task.job_id&&r.job_kind===task.job_kind&&r.title===task.title;
  const before=await read();if(before.error||!match(before.data))throw Error('Task changed. Refresh before updating.');
  if(before.data!.is_done===wanted)return;
  if(before.data!.is_done!==task.is_done)throw Error('Task status changed. Refresh before updating.');
  await confirmedWrite<R>({write:()=>withRequestDeadline(()=>supabase.from('trade_suite_job_tasks').update({is_done:wanted}).eq('id',task.id).eq('tradesperson_id',uid).eq('job_id',task.job_id).eq('job_kind',task.job_kind).eq('title',task.title).eq('is_done',task.is_done).select(fields).maybeSingle(),9000,'Task status not confirmed.'),verify:read,matches:r=>match(r)&&r!.is_done===wanted});
 });
 const acceptedCrew=list('crew_applications').filter(x=>x.status==='accepted'&&
  list('crew_requests').some(r=>r.id===x.request_id&&r.owner_id===uid));
 const selectedCrew=acceptedCrew.find(a=>a.id===hoursApp);
 const crewLabel=(a:R)=>{
  const request=list('crew_requests').find(r=>r.id===a.request_id);
  const worker=list('crew_profiles').find(p=>p.user_id===a.worker_id);
  return (worker?.display_name||'Accepted team member')+' · '+(request?.title||'Crew request');
 };
 const allCrewLogs=list('trade_suite_crew_hours'),startWeek=addCivilDays(today,-6)||today;
 const visibleCrewLogs=allCrewLogs.filter(row=>crewPeriod==='all'||(String(row.worked_on)>=startWeek&&String(row.worked_on)<=today));
 const crewTotals=visibleCrewLogs.reduce((totals,row)=>({
  hundredths:totals.hundredths+Math.round(num(row.hours)*100),
  pence:totals.pence+(row.hourly_cost===null?0:crewCostPence(row.hours,row.hourly_cost)),
  missing:totals.missing+(row.hourly_cost===null?1:0),
 }),{hundredths:0,pence:0,missing:0});
 const logHours=()=>void run(async()=>{
  if(!selectedCrew)throw new Error('Select an accepted Crew member.');
  const row=validateCrewTime({applicationId:selectedCrew.id,date:hoursDate,hours:hoursCount,rate:hoursRate,note:hoursNote},today);
  const applicant=await withRequestDeadline(()=>supabase.from('crew_applications').select('id,request_id,worker_id,status').eq('id',selectedCrew.id).maybeSingle(),9000,'Could not verify the Crew member.');
  if(applicant.error||!applicant.data||applicant.data.status!=='accepted'||applicant.data.request_id!==selectedCrew.request_id)throw Error('This member is no longer available for this request. Refresh Crew.');
  const requestId=applicant.data.request_id;
  const request=await withRequestDeadline(()=>supabase.from('crew_requests').select('id,owner_id').eq('id',requestId).eq('owner_id',uid).maybeSingle(),9000,'Could not verify your Crew request.');
  if(request.error||!request.data)throw Error('Could not verify your Crew request.');
  const prior=await withRequestDeadline(()=>supabase.from('trade_suite_crew_hours').select('id,hours,worked_on,application_id,hourly_cost,note').eq('tradesperson_id',uid).eq('application_id',row.application_id).eq('worked_on',row.worked_on).limit(250),9000,'Could not check the recorded hours.');
  if(prior.error||!prior.data||prior.data.length>=250)throw Error('Could not safely verify the existing hours.');
  const receipt=peekToolReceipt(localStorage,uid,'trade_suite_crew_hours',row);
  const other=prior.data.filter(x=>x.id!==receipt);
  if(other.some(x=>!Number.isFinite(Number(x.hours))||Number(x.hours)<=0||Number(x.hours)>24))throw Error('The existing hours need review before recording more.');
  if(other.reduce((n,x)=>n+Math.round(Number(x.hours)*100),0)+Math.round(row.hours*100)>2400)throw Error('The total for this member and assignment on that date exceeds 24 hours. Review the earlier logs.');
  await createWorkflowRow('trade_suite_crew_hours',row);
  setHoursCount('');setHoursNote('');
  if(row.worked_on<startWeek)setCrewPeriod('all');
 });
 const reminders=list('trade_suite_reminders');
 const reminderQueue=(group:'due'|'soon'|'later'|'done')=>reminders.filter(r=>reminderGroup(r,today)===group)
  .sort((a,b)=>String(a.due_on).localeCompare(String(b.due_on)));
 const matchingCustomers=customers.filter(c=>!customerSearch.trim()||String(c.name||'').toLowerCase().includes(customerSearch.trim().toLowerCase()));
 useEffect(()=>{
  if(!uid||feature!=='repeatEngine'||uid===repeatOwner)return;
  const draft=readLocalToolDraft(localStorage,uid,'repeat');
  setCustomerId(draft?.customerId||'');setReminderTitle(draft?.title||'');setReminderDate(draft?.date||'');setReminderNote(draft?.note||'');
  setRepeatOwner(uid);
 },[feature,uid,repeatOwner]);
 useEffect(()=>{
  if(feature==='repeatEngine'&&uid&&uid===repeatOwner)saveLocalToolDraft(localStorage,uid,'repeat',
   {customerId,title:reminderTitle,date:reminderDate,note:reminderNote});
 },[feature,uid,repeatOwner,customerId,reminderTitle,reminderDate,reminderNote]);
 const addReminder=()=>void run(async()=>{
  if(!customers.some(c=>c.id===customerId))throw new Error('Choose an available customer.');
  const reminder=validateServiceReminder({customerId,title:reminderTitle,date:reminderDate,note:reminderNote});
  const matching=await withRequestDeadline(()=>supabase.from('trade_suite_reminders').select('id,customer_id,title,due_on,status').eq('tradesperson_id',uid).eq('customer_id',customerId).eq('due_on',reminder.due_on).limit(250),9000,'Could not check for an existing reminder.');
  if(matching.error||!matching.data||matching.data.length>=250)throw Error('Could not safely check for a duplicate reminder.');
  const same=matching.data.find(row=>isSameReminder(row,reminder));
  const pending=peekToolReceipt(localStorage,uid,'trade_suite_reminders',reminder);
  if(same&&same.id!==pending)throw Error('A reminder for this customer, title and date already exists. Check the reminder queue.');
  await createWorkflowRow('trade_suite_reminders',reminder);
  setReminderTitle('');setReminderNote('');setReminderDate('');
  setRepeatView(reminderGroup(reminder,today));
 });
 const bookingBaseline=useRef<R|null|undefined>(undefined);
 const bookingProfile=list('tradesperson_profiles')[0];
 const bookingDraft={headline:businessHeadline,services:businessServices,instructions:bookingNotes};
 const bookingCard=(()=>{try{return bookingContactCard(bookingProfile,bookingDraft,includePublicPhone);}catch{return null;}})();
 useEffect(()=>{
  if(!uid||feature!=='bookingProfile'||uid===bookingOwner)return;
  const local=readLocalToolDraft(localStorage,uid,'booking');
  if(!local&&loading)return;
  const saved=(rows.trade_suite_booking_profile||[])[0];
  const preferLocal=local?.unsaved==='yes'||!Object.hasOwn(rows,'trade_suite_booking_profile');
  if(preferLocal){try{const parsed=local?.baseline?JSON.parse(local.baseline):undefined;bookingBaseline.current=parsed===null||parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:undefined;}catch{bookingBaseline.current=undefined;}}
  else bookingBaseline.current=saved||null;
  setBusinessHeadline((preferLocal?local?.headline:saved?.headline)||'');
  setBusinessServices((preferLocal?local?.services:saved?.services)||'');
  setBookingNotes((preferLocal?local?.instructions:saved?.booking_instructions)||'');
  setBookingDirty(local?.unsaved==='yes');setIncludePublicPhone(local?.phone==='yes');setBookingOwner(uid);
 },[uid,feature,bookingOwner,rows,loading]);
 useEffect(()=>{
  if(feature!=='bookingProfile'||uid!==bookingOwner||bookingDirty||!Object.hasOwn(rows,'trade_suite_booking_profile'))return;
  const saved=(rows.trade_suite_booking_profile||[])[0];
  setBusinessHeadline(saved?.headline||'');setBusinessServices(saved?.services||'');setBookingNotes(saved?.booking_instructions||'');
 },[feature,uid,bookingOwner,bookingDirty,rows]);
 useEffect(()=>{
  if(feature==='bookingProfile'&&uid&&uid===bookingOwner)saveLocalToolDraft(localStorage,uid,'booking',
   {...bookingDraft,phone:includePublicPhone?'yes':'no',unsaved:bookingDirty?'yes':'no',baseline:bookingBaseline.current===undefined?'':JSON.stringify(bookingBaseline.current)});
 },[uid,feature,bookingOwner,businessHeadline,businessServices,bookingNotes,includePublicPhone,bookingDirty]);
 const reloadBooking=()=>{
  const saved=(rows.trade_suite_booking_profile||[])[0];if(!Object.hasOwn(rows,'trade_suite_booking_profile')){setWorkflowError('Refresh to verify the saved contact draft.');return;}
  bookingBaseline.current=saved||null;
  setBusinessHeadline(saved?.headline||'');setBusinessServices(saved?.services||'');setBookingNotes(saved?.booking_instructions||'');
  setBookingDirty(false);setWorkflowError('');
 };
 const saveBooking=()=>void run(async()=>{
  const saved=await saveBookingContactDraft(supabase,uid,bookingBaseline.current,bookingDraft);
  if(dataOwner.current!==uid)return;
  bookingBaseline.current=saved;
  setBusinessHeadline(saved.headline||'');setBusinessServices(saved.services||'');setBookingNotes(saved.booking_instructions||'');
  setRows(old=>({...old,trade_suite_booking_profile:[saved]}));setBookingDirty(false);setBookingPanel('preview');
 });
 const shareBooking=async()=>{
  const release=sharingCard.current.start();
  if(!release)return;
  setWorkflowError('');
  try{
   if(!bookingCard?.shareable)throw Error(bookingCard?.reason||'Check your draft before sharing.');
   const auth=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not verify your account.');
   if(auth.error||auth.data.user?.id!==uid)throw Error('Sign in to the same business account.');
   const latest=await withRequestDeadline(()=>supabase.from('tradesperson_profiles').select('user_id,business_name,display_name,primary_trade,public_phone').eq('user_id',uid).maybeSingle(),9000,'Could not check public business details.');
   if(latest.error||!latest.data||bookingContactCard(latest.data,bookingDraft,includePublicPhone).text!==bookingCard.text){void refresh();throw Error('Public business details changed or could not be checked. Review the latest contact card before sharing.');}
   await shareText('Trade business contact details',bookingCard.text);
  }catch(e){setWorkflowError(err(e));}
  finally{release();}
 };
 const pickDocument=async()=>{
  try{
   const p=await DocumentPicker.getDocumentAsync({type:['application/pdf','image/jpeg','image/png',
    'image/webp','application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
    multiple:false,copyToCacheDirectory:true});
   if(p.canceled||!p.assets?.length)return;
   const v=p.assets[0];if(v.size&&v.size>10*1024*1024)throw Error('Maximum file size: 10 MB.');
   setChosen({name:v.name,uri:v.uri,size:v.size||0});if(!documentLabel)setDocumentLabel(v.name.slice(0,140));
  }catch(e){Alert.alert('Document',err(e));}
 };
 const submitDocument=()=>void run(async()=>{
  const label=documentLabel.trim(),expiry=documentExpiry.trim()?civilUKDay(documentExpiry):null;
  if(!chosen||!uid||label.length<3||label.length>140)throw new Error('Choose a document and enter a name between 3 and 140 characters.');
  if(documentExpiry.trim()&&!expiry)throw new Error('Enter a real expiry date in YYYY-MM-DD format.');
  const lower=chosen.name.toLowerCase();
  const ext=lower.endsWith('.pdf')?'pdf':lower.endsWith('.jpg')||lower.endsWith('.jpeg')?'jpg':
    lower.endsWith('.png')?'png':lower.endsWith('.webp')?'webp':lower.endsWith('.docx')?'docx':'';
  if(!ext)throw new Error('PDF, JPG, PNG, WebP and DOCX only.');
  const auth=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not verify your account.');
  if(auth.error||auth.data.user?.id!==uid)throw new Error('Sign in to the same business account to store this document.');
  const mime:Record<string,string>={pdf:'application/pdf',jpg:'image/jpeg',png:'image/png',
   webp:'image/webp',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
  const file=new File(chosen.uri);if(file.size<8||file.size>10*1024*1024)throw new Error('File must be 8 bytes to 10 MB.');
  const bytes=await file.bytes();
  if(bytes.length<8||bytes.length>10*1024*1024)throw new Error('File size is not permitted.');
  const source={label,category:documentKind,expiry_date:expiry,fileFingerprint:vaultFileFingerprint(bytes),ext};
  const table='trade_suite_documents';
  const pending=peekToolReceipt(localStorage,uid,table,source);
  const id=pending??startToolReceipt(localStorage,uid,table,source,makeClientWriteId);
  const path=uid+'/'+id+'.'+ext;
  const values={object_path:path,label,category:documentKind,expiry_date:expiry};
  const bucket=supabase.storage.from('tradarr-trade-vault');
  const storedObject=async()=>{
   const {data,error}=await withRequestDeadline(()=>bucket.exists(path),9000,'File storage could not be checked.');
   const status=error&&'status' in error?Number(error.status):0;
   if(error&&status!==400&&status!==404)throw error;
   return data===true;
  };
  const problem='Upload not confirmed. Keep this file and its details, then tap Store document privately when connected.';
  let stored=false;
  try{
   if(pending)stored=await storedObject();
   if(!stored){
    try{
     const response=await withRequestDeadline(()=>bucket.upload(path,bytes,{contentType:mime[ext],upsert:false}),18000,problem);
     stored=!response.error;
    }catch{/* The upload could have succeeded before the connection dropped. */}
    if(!stored)stored=await storedObject();
   }
  }catch{throw Error(problem);}
  if(!stored)throw Error(problem);
  // Metadata can already be committed when its reply is lost. Never delete
  // a file because metadata confirmation could not be received.
  const saved=await confirmedWrite<R>({
   write:()=>withRequestDeadline(()=>supabase.from(table).insert({id,tradesperson_id:uid,...values}).select('*').maybeSingle(),9000,problem),
   verify:()=>withRequestDeadline(()=>supabase.from(table).select('*').eq('id',id).eq('tradesperson_id',uid).maybeSingle(),9000,problem),
   matches:row=>!!row&&row.id===id&&row.tradesperson_id===uid&&Object.entries(values).every(([field,value])=>row[field]===value)
  }).catch(()=>{throw Error('Document save not confirmed. Retry with the same file and details; the stored file has not been removed.');});
  try{clearToolReceipt(localStorage,uid,table,source,id);}catch{/* A retained receipt still reconciles to the same row. */}
  if(dataOwner.current!==uid)return;
  setRows(old=>({...old,[table]:[...(old[table]||[]).filter(row=>row.id!==id),saved]}));
  setChosen(null);setDocumentLabel('');setDocumentExpiry('');
  Alert.alert('Stored privately','Your document is only visible to this business account.');
 });
 const deleteDocument=(d:R)=>confirmDelete('Delete private document?',async()=>{
  if(!uid||!vaultPathMatches(d,uid))throw Error('Could not verify this document path.');
  const auth=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not verify your account.');
  if(auth.error||auth.data.user?.id!==uid)throw Error('Sign in to the same business account to delete the document.');
  const table='trade_suite_documents';
  const current=await withRequestDeadline(()=>supabase.from(table).select('id,tradesperson_id,object_path').eq('id',d.id).eq('tradesperson_id',uid).maybeSingle(),9000,'Document ownership could not be checked.');
  if(current.error||current.data&&(!vaultPathMatches(current.data,uid)||current.data.object_path!==d.object_path))throw Error('Document path changed. Refresh before deleting.');
  try{await withRequestDeadline(()=>supabase.from(table).delete().eq('id',d.id).eq('tradesperson_id',uid).eq('object_path',d.object_path),9000,'Document removal not confirmed.');}
  catch{/* Recheck before touching the binary. */}
  const check=await withRequestDeadline(()=>supabase.from(table).select('id').eq('id',d.id).eq('tradesperson_id',uid).maybeSingle(),9000,'Document removal not confirmed.');
  if(check.error||check.data)throw Error('Document removal not confirmed. The original file is intact.');
  setRows(old=>({...old,[table]:(old[table]||[]).filter(row=>row.id!==d.id)}));
  try{
   const removal=await withRequestDeadline(()=>supabase.storage.from('tradarr-trade-vault').remove([d.object_path]),9000,'File cleanup not confirmed.');
   if(removal.error)throw removal.error;
  }catch{throw Error('Removed from your Vault list, but private file cleanup could not be confirmed.');}
 });
 const changeDelete=async(table:string,id:string)=>{
  const {error}=await supabase.from(table).delete().eq('id',id).eq('tradesperson_id',uid);
  if(error)throw error;
 };
 const growthProfile=list('tradesperson_profiles')[0];
 const growthPreview=renderGrowthMessage(templateBody,{customer:growthCustomer,job:growthJob,
  business:growthBusiness||growthProfile?.business_name||growthProfile?.display_name||''});
 useEffect(()=>{
  if(!uid||feature!=='growthKit'||uid===growthOwner)return;
  const draft=readLocalToolDraft(localStorage,uid,'growth');
  const category=draft?.category;
  setTemplateType(category==='review'||category==='general'?category:'follow_up');
  setTemplateTitle(draft?.title||'');setTemplateBody(draft?.body||'');
  setGrowthCustomer('');setGrowthJob('');setGrowthBusiness('');setGrowthPermission(false);setGrowthOwner(uid);
 },[uid,feature,growthOwner]);
 useEffect(()=>{
  if(uid&&uid===growthOwner&&feature==='growthKit')saveLocalToolDraft(localStorage,uid,'growth',
   {category:templateType,title:templateTitle,body:templateBody});
 },[uid,feature,growthOwner,templateType,templateTitle,templateBody]);
 const loadGrowthTemplate=(draft:{category:typeof templateType;title:string;body:string})=>{
  setTemplateType(draft.category);setTemplateTitle(draft.title);setTemplateBody(draft.body);
  setGrowthPermission(false);setWorkflowError('');setGrowthView('compose');
 };
 const templateSave=()=>void run(async()=>{
  const draft=validateGrowthTemplate({category:templateType,title:templateTitle,body:templateBody});
  await createWorkflowRow('trade_suite_templates',draft);setGrowthView('library');
 });
 const shareGrowth=async()=>{
  const release=growthSharing.current.start();
  if(!release)return;
  setWorkflowError('');
  try{
   if(!growthPreview.ready||!growthPermission)throw Error('Fill in the preview and confirm this person can be contacted.');
   await shareText(templateTitle.trim()||'Customer message draft',growthPreview.text);
  }catch(e){setWorkflowError(err(e));}
  finally{release();}
 };
 const insightsContent=()=>{
  if(problem)return [];
  const futureVisits=appointments.filter(a=>a.status==='scheduled'&&Date.parse(a.starts_at)>Date.now());
  const upcoming=futureVisits.length;
  const missingAddress=futureVisits.filter(a=>!String(a.address??'').trim()).length;
  const cards:Array<{label:string;detail:string;route:string}>=[];
  if(collection.review.length)cards.push({label:'Reconcile invoice records',detail:collection.review.length+' records have conflicting or incomplete amounts. Check the original payment records before chasing a customer.',route:'tradeInvoices'});
  if(collection.overdue.length)cards.push({label:'Review overdue invoices',detail:pound(collection.overduePence/100)+' outstanding across '+collection.overdue.length+' overdue invoices.',route:'tradeInvoices'});
  if(followUps.expired.length)cards.push({label:'Review expired quotations',detail:followUps.expired.length+' sent quotations are past their validity date. Check scope and pricing before reissuing.',route:'tradeQuotes'});
  if(followUps.expiring.length)cards.push({label:'Check quotations nearing expiry',detail:followUps.expiring.length+' quotations expire within seven UK calendar days. Review responses and agree any extension.',route:'tradeQuotes'});
  if(followUps.waiting.length)cards.push({label:'Review older sent quotations',detail:followUps.waiting.length+' sent quotations are at least seven days old, excluding quotes already flagged for expiry. Review before any legitimate follow-up.',route:'tradeQuotes'});
  if(waitingQuotes.length&&!followUps.expired.length&&!followUps.expiring.length&&!followUps.waiting.length)cards.push({label:'Review sent quotations',detail:waitingQuotes.length+' quotations still await a decision.',route:'tradeQuotes'});
  const unlinkedCosts=costs.filter(c=>!c.invoice_id&&!c.quote_id).length;
  if(unlinkedCosts)cards.push({label:'Review unassigned costs',detail:unlinkedCosts+' loaded cost entries have no linked job. Keep overheads separate from job-specific costs.',route:'tradeProfit'});
  if(missingAddress)cards.push({label:'Confirm appointment addresses',detail:missingAddress+' upcoming visits have no address recorded. Confirm location or access instructions in the diary before travelling.',route:'tradeDiary'});
  if(totalCosts.review)cards.push({label:'Check cost amount records',detail:totalCosts.review+' cost entries could not be included in the total. Review the recorded amounts.',route:'tradeProfit'});
  if(upcoming)cards.push({label:'Prepare upcoming jobs',detail:upcoming+' scheduled visits ahead. Review the diary and agree any changes before travelling.',route:'tradeDiary'});
  if(!cards.length)cards.push({label:'Keep customer records ready',detail:'Nothing urgent stands out in the records loaded. Keep customer and job details current.',route:'tradeCustomers'});
  return cards;
 };
 const workspaceMetrics:Partial<Record<BusinessFeature,{label:string;value:number|string}[]>>={
  quoteStudio:[{label:'Saved templates',value:list('trade_suite_templates').filter(t=>t.category==='quote').length}],
  assistant:[{label:'Invoices loaded',value:invoices.length},{label:'Quotes awaiting response',value:waitingQuotes.length},{label:'Appointments loaded',value:appointments.length}],
  smartDiary:[{label:'Scheduled visits loaded',value:appointments.filter(a=>a.status==='scheduled').length},{label:'Published slots loaded',value:gridSlots.length}],
  commandCentre:[{label:'Tasks recorded',value:tasks.length}],
  moneyHub:[{label:'Invoices loaded',value:invoices.length},{label:'Overdue invoices',value:collection.overdue.length}],
  crewOps:[{label:'Crew requests loaded',value:list('crew_requests').length},{label:'Hours records',value:list('trade_suite_crew_hours').length}],
  repeatEngine:[{label:'Reminders recorded',value:reminders.length},{label:'Customers loaded',value:customers.length}],
  documentVault:[{label:'Documents loaded',value:list('trade_suite_documents').length}],
  insights:[{label:'Quotes loaded',value:quotes.length},{label:'Customers loaded',value:customers.length}],
  growthKit:[{label:'Templates loaded',value:list('trade_suite_templates').length}]
 };
 const workspaceKind:Record<BusinessFeature,WorkspaceKind>={radar:'slots',quoteStudio:'documents',assistant:'insights',smartDiary:'diary',commandCentre:'project',moneyHub:'finance',crewOps:'group',repeatEngine:'customers',bookingProfile:'customers',documentVault:'documents',insights:'insights',growthKit:'documents'};
 return <View style={sx.root}>
  <View style={sx.header}>
   <MotionPressable onPress={goBack} accessibilityRole="button" accessibilityLabel="Back to Tools" style={sx.back}>
    <ArrowLeft color={C.ink} size={22}/></MotionPressable>
   <View style={{flex:1}}><Text style={sx.eyebrow}>TRADAR BUSINESS TOOLS</Text>
    <Text style={sx.title}>{titles[feature]}</Text>
    </View>
   <MotionPressable onPress={()=>void refresh()} accessibilityRole="button" accessibilityLabel="Refresh" style={sx.back}>
    {refreshing?<ActivityIndicator color={C.teal} size="small"/>:
     <RefreshCw color={C.teal} size={21}/>}</MotionPressable>
  </View>
  <ScrollView automaticallyAdjustKeyboardInsets style={{flex:1}} contentContainerStyle={sx.page} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
   {loading?<ActivityIndicator size="large" color={C.teal}/>:null}
   {workflowError&&!['quoteStudio','commandCentre','repeatEngine','documentVault','crewOps','bookingProfile','growthKit'].includes(feature)?<Card><Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text></Card>:null}
   {problem?<Card><Text style={sx.warning} accessibilityRole="alert">{problem} {Object.keys(rows).length?'Displayed records may be out of date.':''}</Text><Btn label="Try again" secondary onPress={()=>void refresh()}/></Card>:null}
   {showTools&&Object.entries(rows).some(([table,items])=>table!=='trade_invoice_payments'&&items.length>=250)?<Text style={sx.warning}>One or more lists are limited to loaded records. Review the corresponding full tool for the complete account.</Text>:null}
   {showTools&&!['radar','bookingProfile'].includes(feature)?<WorkspaceSummary kind={workspaceKind[feature]} kicker="Business workspace" title={titles[feature]} description={subtitles[feature]} metrics={problem?[]:workspaceMetrics[feature]||[]}/>:null}
   {showTools&&feature==='radar'?<>
    <WorkspaceSummary kind="slots" kicker="Live offers to your account" title="Opportunity Radar" description="Review actual offers by type, distance and advertised value. Open Jobs to respond." metrics={problem?[]:[{label:'Matching offers',value:filteredRadar.length},{label:'Loaded offers',value:radarItems.length}]}/>
    <View style={sx.wrap}>{([['all','All offers'],['urgent','Urgent'],['standard','Flexible / scheduled']] as const).map(([key,label])=>
     <Pill key={key} label={label} active={radarKind===key} onPress={()=>{setRadarDirty(true);setRadarKind(key);}}/>)}</View>
    <View style={sx.wrap}><Pill label="Newest first" active={radarOrder==='newest'} onPress={()=>setRadarOrder('newest')}/>
     <Pill label="Nearest first" active={radarOrder==='nearest'} onPress={()=>setRadarOrder('nearest')}/>
     <Pill label={radarFilterOpen?'Hide filters':'Set filters'} active={radarFilterOpen} onPress={()=>setRadarFilterOpen(v=>!v)}/></View>
    {radarFilterOpen?<Card><Text style={sx.heading}>Narrow your offers</Text>
     <Input label="Trade (leave blank for all)" value={tradeFilter} onChange={v=>{setRadarDirty(true);setTradeFilter(v);}} placeholder="Plumbing"/>
     <Input label="Maximum distance (miles)" value={maxMiles} onChange={v=>{setRadarDirty(true);setMaxMiles(v);}} number/>
     <Input label="Minimum advertised job value (£)" value={minValue} onChange={v=>{setRadarDirty(true);setMinValue(v);}} number/>
     <Pill label="Include unknown distances" active={radarUnknown} onPress={()=>setRadarUnknown(v=>!v)}/>
     <Text style={sx.muted}>Trade, distance, minimum value and Urgent can be saved. The current sort and unknown-distance toggle are for this screen only.</Text>
     <Btn label="Reload saved filters" secondary onPress={()=>{setRadarDirty(false);void refresh();}}/>
     <Btn label="Save Radar preferences" onPress={saveRadar} disabled={busy}/>
    </Card>:null}
    {!radarPrefs?<Text style={sx.warning}>Enter valid filters: distance 1–100 miles and a non-negative minimum value.</Text>:null}
    {filteredRadar.map(x=><Card key={x.kind+x.id}><Text style={sx.cardTitle}>{x.job.issue||'New '+x.kind+' work'}</Text>
      <Text style={sx.muted}>{x.job.trade||'Trade offer'} · {x.kind==='urgent'?'Urgent':'Flexible / scheduled'} · {x.distance===null?'Distance not shared':x.distance.toFixed(1)+' mi'}</Text>
      <Text style={sx.pillText}>{x.value===null?'Value not quoted':'Indicative offer value: '+pound(x.value)}</Text>
      <Text style={sx.muted}>{x.distance===null?'Distance unknown: confirm travel before accepting.':'Within your selected distance. '+(radarPrefs?.trade_filter?'Trade matches your filter.':'')} {radarDeadline(x,diaryClock).kind==='open'?'Published deadline: '+(radarDeadline(x,diaryClock).minutes||0)+' min remaining.':radarDeadline(x,diaryClock).kind==='review'?'Deadline unavailable; confirm in Jobs.':''}</Text>
      <Btn label="Review in Jobs" secondary onPress={()=>openTool('tradeJobs')}/></Card>)}
    {radarPrefs&&!filteredRadar.length?<Card>
     <Text style={sx.cardTitle}>{radarItems.length?'No offers meet these filters':'No new offers yet'}</Text>
     <Text style={sx.muted}>{radarItems.length?'Try different trade, distance or value settings.':'No current offer is addressed to your account. Check back in Jobs.'}</Text>
     {radarItems.length?<Btn label="Clear filters" secondary onPress={()=>{
      setRadarDirty(true);setTradeFilter('');setMaxMiles('100');setMinValue('0');setRadarKind('all');setRadarUnknown(true);
     }}/>:null}
    </Card>:null}
    <Btn label="Open full job marketplace" onPress={()=>openTool('tradeJobs')}/>
   </>:null}
   {showTools&&feature==='quoteStudio'&&localQuoteOwner===uid?<>
    <View style={sx.bookingPreview}>
     <Text style={sx.bookingPreviewEyebrow}>QUOTE WORKBENCH</Text>
     <Text style={sx.bookingPreviewName}>{quotePreview?.subtotal!=null?pound(quotePreview.subtotal):'Build your price'}</Text>
     <Text style={sx.bookingPreviewBody}>Separate scope from price. Review everything in Quotes before issuing.</Text>
    </View>
    <View style={sx.wrap}>{([['scope','1. Scope'],['pricing','2. Pricing'],['library','Saved templates']] as const).map(([key,label])=>
     <Pill key={key} label={label} active={quoteStep===key} onPress={()=>setQuoteStep(key)}/>)}</View>
    {quoteStep==='scope'?<Card><Text style={sx.heading}>What have you agreed?</Text>
     <Input label="Project or template name" value={scopeTitle} onChange={setScopeTitle} placeholder="Bathroom installation"/>
     <Input label="Work included" value={scopeBody} onChange={setScopeBody} multiline placeholder="Remove existing units, fit replacements and make good"/>
     <Input label="Not included (optional)" value={scopeExcluded} onChange={setScopeExcluded} multiline placeholder="Tiles supplied separately"/>
     <Input label="Customer to confirm (optional)" value={scopeAssumptions} onChange={setScopeAssumptions} placeholder="Confirm access and preferred fixtures"/>
     <Btn label="Continue to pricing" onPress={()=>setQuoteStep('pricing')}/>
    </Card>:null}
    {quoteStep==='pricing'?<Card><Text style={sx.heading}>Build a pre-VAT estimate</Text>
     <Input label="Labour estimate (£)" value={labour} onChange={setLabour} number/>
     <View style={sx.summary}><Text style={sx.smallBody}>Optional labour calculation</Text><Input label="Total chargeable hours" value={labourHours} onChange={setLabourHours} number/><Input label="Agreed selling rate per hour (£)" value={labourRate} onChange={setLabourRate} number/>{hourlyEstimate!==null?<><Text style={sx.heading}>{pound(hourlyEstimate)} pre-VAT labour estimate</Text><Btn label="Use calculated labour estimate" secondary onPress={()=>setLabour(hourlyEstimate.toFixed(2))}/></>:<Text style={sx.muted}>Enter chargeable hours and your own rate. No market rate is assumed.</Text>}</View>
     <Input label="Materials cost (£)" value={materials} onChange={setMaterials} number/>
     <Input label="Materials markup (%)" value={markup} onChange={setMarkup} number/>
     {quotePreview?<View style={sx.summary}><Text style={sx.heading}>{quotePreview.subtotal!==null?pound(quotePreview.subtotal)+' estimated subtotal':quotePreview.knownSubtotal===null?'Scope only · no complete price':'Partial estimate · '+pound(quotePreview.knownSubtotal)+' priced'}</Text>
      <Text style={sx.muted}>Labour {quotePreview.labour===null?'not entered':pound(quotePreview.labour)} · Materials selling price {quotePreview.materialsSelling===null?'not entered':pound(quotePreview.materialsSelling)}</Text><Text style={sx.muted}>Leave a cost blank if unknown; enter 0 only when genuinely no charge. Unpriced lines must be completed or deliberately removed in the quote builder. Markup on material cost is not the same as whole-job gross margin. Use the full quote builder to compare against all estimated costs.</Text>
     </View>:<Text style={sx.muted}>Complete the project scope and use valid amounts to see the estimate.</Text>}
     {workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
     <Btn label="Continue in full quote builder" onPress={()=>handoffQuote()}/>
     <Btn label="Save as quote template" secondary onPress={saveQuoteTemplate} disabled={busy}/>
     <Btn label="Share draft scope" secondary onPress={()=>handoffQuote(true)}/>
    </Card>:null}
    {quoteStep==='library'?<>
     {workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
     {list('trade_suite_templates').filter(x=>x.category==='quote').map(t=>{
      const draft=restoreQuoteScope(t.title,t.body);
      return <Card key={t.id}>
       <Text style={sx.cardTitle}>{draft.title}</Text>
       <Text style={sx.smallBody} numberOfLines={4}>{draft.scope}</Text>
       <Text style={sx.muted}>Labour {draft.labour===null?'not entered':pound(draft.labour)} · Materials {draft.materials===null?'not entered':pound(draft.materials)} · Markup {draft.markup===null?'not entered':draft.markup+'%'}</Text>
       <Btn label="Use template in full quote" onPress={()=>openQuoteDraft(draft)}/>
       <Btn label="Copy or share" secondary onPress={()=>void shareText(t.title,t.body).catch(e=>setWorkflowError(err(e)))}/>
       <Btn label="Delete template" secondary onPress={()=>confirmDelete('Delete template?',()=>changeDelete('trade_suite_templates',t.id))}/>
      </Card>;
     })}
     {!list('trade_suite_templates').some(x=>x.category==='quote')?<Empty>No saved quote scopes yet.</Empty>:null}
    </>:null}
    <Btn label="Open Quotes without draft" secondary onPress={()=>openTool('tradeQuotes')}/>
   </>:null}
   {showTools&&feature==='assistant'?<>
    <Card><View style={sx.iconHeading}><Lightbulb color={C.teal} size={25}/><Text style={sx.heading}>Based on your real records</Text></View>
     <Text style={sx.muted}>The assistant currently provides calculated business guidance. It does not invent an AI answer, access private customer messages or take actions on your behalf.</Text>
     <View style={sx.wrap}>{([
      ['quotes','Quotations'],['money','Money'],['customers','Customers']] as const)
      .map(([id,label])=><Pill key={id} label={label} active={question===id} onPress={()=>setQuestion(id)}/>)}</View>
     {question==='quotes'?<Text style={sx.smallBody}>{waitingQuotes.length} quotations currently awaiting a decision. Review outstanding estimates and confirm scope before sending.</Text>:null}
     {question==='money'?<Text style={sx.smallBody}>{pound(collection.outstandingPence/100)} known outstanding on issued invoices after recorded payments. {pound(collection.recordedPence/100)} is in the payment ledger. These figures are not bank-verified. {collection.review.length?collection.review.length+' invoice records need reconciliation and are excluded.':''}</Text>:null}
     {question==='customers'?<Text style={sx.smallBody}>{customers.length} customer contacts and {appointments.filter(x=>x.status==='scheduled'&&new Date(x.starts_at)>new Date()).length} future appointments are recorded. Check for legitimate service follow-ups.</Text>:null}
     <Btn label={question==='quotes'?'Review quotes':question==='money'?'View invoices':'Open customer book'}
       onPress={()=>openTool(question==='quotes'?'tradeQuotes':question==='money'?'tradeInvoices':'tradeCustomers')}/>
    </Card>
    <Card><Text style={sx.heading}>Suggested priorities</Text>
     {insightsContent().map(item=><View key={item.label} style={sx.line}>
       <Text style={sx.smallBody}>{item.detail}</Text>
       <Btn label={item.label} secondary onPress={()=>openTool(item.route)}/>
      </View>)}
     <Btn label="Open profit tracker" secondary onPress={()=>openTool('tradeProfit')}/>
     <Text style={sx.muted}>Suggestions use your own saved records, not generative AI. Nothing is sent or changed automatically.</Text>
    </Card>
   </>:null}
   {showTools&&feature==='smartDiary'?<>
    <View style={sx.bookingPreview}>
     <Text style={sx.bookingPreviewEyebrow}>NEXT 14 DAYS · UK TIME</Text>
     <Text style={sx.bookingPreviewName}>{gaps.length} possible {gaps.length===1?'opening':'openings'}</Text>
     <Text style={sx.bookingPreviewBody}>{datedAppointments.length} scheduled visits · {workingHours.filter(x=>x.enabled).length} working days in your weekly schedule</Text>
    </View>
    <Card><Text style={sx.heading}>Find time for another job</Text>
     <Text style={sx.label}>Minimum job length</Text><View style={sx.wrap}>{[60,90,120].map(min=>
      <Pill key={min} label={min+' min'} active={diaryMinutes===min} onPress={()=>setDiaryMinutes(min)}/>)}</View>
     <Text style={sx.label}>Travel buffer on each appointment</Text><View style={sx.wrap}>{[0,15,30].map(min=>
      <Pill key={min} label={min+' min buffer'} active={diaryBuffer===min} onPress={()=>setDiaryBuffer(min)}/>)}</View>
     <Text style={sx.muted}>Uses your saved working hours, scheduled visits and Grid openings. The buffer is your estimate, not live traffic. Nothing is booked or published here.</Text>
     <Btn label="Edit working hours" secondary onPress={()=>openTool('tradeHours')}/>
    </Card>
    {diaryIssues.length?<Text style={sx.warning}>{diaryIssues.join(' ')} Review the diary before suggesting new openings.</Text>:diaryIncomplete?<Empty>Your schedule has too many records to safely calculate openings here. Review the full diary instead.</Empty>:
     !workingHours.some(x=>x.enabled)?<Empty>Set working hours before looking for spare time. Tradar won’t guess when you’re open.</Empty>:
     !gaps.length?<Empty>No opening matches these settings. Try a shorter job or review your saved diary.</Empty>:null}
    {gaps.length?<Card><Text style={sx.heading}>{gaps.length} matching openings in the next 14 days</Text><Text style={sx.muted}>{Math.floor(gaps.reduce((n,g)=>n+g.minutes,0)/60)} hours of matching free windows in total, before unrecorded travel, breaks or other work. Next: {formatUKDateTime(gaps[0].startsAt)}.</Text></Card>:null}
    {gaps.slice(0,14).map(g=><Card key={g.startsAt}>
     <Text style={sx.cardTitle}>{formatUKDateTime(g.startsAt)}–{londonClock(g.endsAt)}</Text>
     <Text style={sx.muted}>{g.minutes} min free · review a {g.duration} min opening</Text>
     <Btn label={openGridDraft?'Review this Grid opening':'Open Grid to review'} secondary
      onPress={()=>openGridDraft?openGridDraft({date:g.date,time:g.time,duration:g.duration}):openTool('tradeGrid')}/>
    </Card>)}
    <Btn label="Open full diary" onPress={()=>openTool('tradeDiary')}/>
    <Btn label="Plan On My Way / Street Run" secondary onPress={()=>openTool('tradeRoutes')}/>
   </>:null}
   {showTools&&feature==='commandCentre'?<>
    <View style={sx.bookingPreview}>
     <Text style={sx.bookingPreviewEyebrow}>JOB CHECKLISTS</Text>
     <Text style={sx.bookingPreviewName}>{selectedJob?selectedJob.title:'From arrival to handover'}</Text>
     <Text style={sx.bookingPreviewBody}>{selectedJob?selectedTaskCount+' of '+selectedTasks.length+' tasks complete':'Choose an accepted job to turn the agreed work into a clear checklist.'}</Text>
     {selectedJob&&taskProgress.next?<Text style={sx.bookingPreviewBody}>Next: {taskProgress.next.stage} · {taskProgress.next.title}</Text>:null}
     {selectedJob&&selectedTasks.length?<View accessibilityRole="progressbar" accessibilityValue={{min:0,max:selectedTasks.length,now:selectedTaskCount}}
       style={sx.progressTrack}><View style={[sx.progressFill,{width:(selectedTaskCount/selectedTasks.length*100)+'%' as `${number}%`}]}/></View>:null}
    </View>
    {!selectedJob?<>
     <Text style={sx.heading}>Your accepted jobs</Text>
     {!jobOptions.length?<Empty>No accepted marketplace jobs yet. New jobs will appear here when you accept customer work.</Empty>:null}
     {jobOptions.map(j=>{
      const entries=tasksFor(j);
      return <MotionPressable accessibilityRole="button" accessibilityLabel={'Open checklist for '+j.title}
       key={j.kind+j.id} style={sx.card} onPress={()=>{setSelectedJob(j);setTaskFilter('all');}}>
       <View style={sx.row}><BriefcaseBusiness color={C.teal} size={22}/><View style={{flex:1,minWidth:0}}>
        <Text style={sx.cardTitle}>{j.title}</Text><Text style={sx.muted}>{j.kind==='urgent'?'Urgent callout':'Marketplace job'} · {entries.filter(t=>t.is_done).length}/{entries.length} complete</Text>
       </View><ChevronRight color={C.teal} size={20}/></View>
      </MotionPressable>;
     })}
    </>:<>
     <View style={sx.wrap}>{taskProgress.stages.map(stage=><Text key={stage.stage} style={sx.pillText}>{stage.stage}: {stage.done}/{stage.total}</Text>)}</View>
     <Btn label="Change job" secondary onPress={()=>{setSelectedJob(null);setTaskTitle('');}}/>
     {workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
     <View style={sx.wrap}>{([['all','All tasks'],['open','To do'],['done','Done']] as const).map(([key,label])=>
      <Pill key={key} label={label} active={taskFilter===key} onPress={()=>setTaskFilter(key)}/>)}</View>
     {([...CHECKLIST_STAGES,'Existing tasks'] as const).map(stage=>{
      const group=selectedTasks.filter(t=>readChecklistTask(t.title).stage===stage&&(taskFilter==='all'||(taskFilter==='done')===Boolean(t.is_done)));
      if(!group.length)return null;
      return <Card key={stage}><Text style={sx.heading}>{stage}</Text>
       {group.map(t=>{
        const parsed=readChecklistTask(t.title);
        return <View key={t.id} style={sx.row}>
         <MotionPressable onPress={()=>setTaskDone(t)} disabled={busy} accessibilityRole="checkbox" accessibilityState={{checked:Boolean(t.is_done)}}
          accessibilityLabel={parsed.title} style={sx.checkTouch}>
          <View style={[sx.check,t.is_done&&{backgroundColor:C.teal}]}>{t.is_done?<Check color="#FFFFFF" size={16}/>:null}</View>
         </MotionPressable>
         <Text style={[sx.smallBody,{flex:1,minWidth:0},t.is_done&&{textDecorationLine:'line-through'}]}>{parsed.title}</Text>
         <MotionPressable accessibilityLabel={'Delete '+parsed.title} style={sx.checkTouch}
          onPress={()=>confirmDelete('Delete job task?',()=>changeDelete('trade_suite_job_tasks',t.id))}><Trash2 color={C.muted} size={18}/></MotionPressable>
        </View>;
       })}
      </Card>;
     })}
     {!selectedTasks.length?<Empty>Add your own tasks or start from an editable six-step checklist.</Empty>:null}
     <Card><Text style={sx.heading}>Add a next action</Text>
      <View style={sx.wrap}>{CHECKLIST_STAGES.map(stage=><Pill key={stage} label={stage} active={taskStage===stage} onPress={()=>setTaskStage(stage)}/>)}</View>
      <Input label="New checklist task" value={taskTitle} onChange={setTaskTitle} placeholder="Photograph finished work"/>
      {workflowError?<Text style={sx.warning}>{workflowError}</Text>:null}
      <Btn label="Add task" onPress={addTask} disabled={busy}/>
      {STARTER_TASKS.some(t=>!selectedTasks.some(saved=>saved.title===formatChecklistTask(t.stage,t.title)))?
       <Btn label="Add missing starter tasks" secondary onPress={addStarterChecklist} disabled={busy}/>:null}
     </Card>
    </>}
    <Btn label="Open Jobs" secondary onPress={()=>openTool('tradeJobs')}/>
   </>:null}
   {showTools&&feature==='moneyHub'?<>
    <View style={sx.bookingPreview}>
     <Text style={sx.bookingPreviewEyebrow}>COLLECTIONS · RECORDED BALANCES</Text>
     <Text style={sx.bookingPreviewName}>{pound(collection.outstandingPence/100)} known outstanding</Text>
     <Text style={sx.bookingPreviewBody}>{pound(collection.overduePence/100)} overdue · {pound(collection.recordedPence/100)} logged as received</Text>
    </View>
    {collectionLimited?<Text style={sx.warning}>Showing the latest {invoices.length} invoices. These are not full-business totals.</Text>:null}
    {collection.review.length>0?<Text style={sx.warning}>{collection.review.length} invoice records need reconciliation and are excluded from the totals below.</Text>:null}
    {collection.paidStatusGapPence>0?<Text style={sx.muted}>{pound(collection.paidStatusGapPence/100)} marked paid but missing a matching ledger entry.</Text>:null}
    <View style={sx.wrap}>{([['overdue','Overdue'],['soon','Due in 7 days'],['later','Later'],['received','Received'],['review','Needs review']] as const).map(([key,label])=>
     <Pill key={key} label={label} active={collectionTab===key} onPress={()=>setCollectionTab(key)}/>)}</View>
    {collection[collectionTab].slice(0,25).map(row=><Card key={row.id}>
     <Text style={sx.cardTitle}>{row.invoice.customer_name||'Customer'} · {row.review?'Check balance':pound((collectionTab==='received'?row.recordedPence:row.remainingPence??0)/100)}</Text>
     <Text style={sx.muted}>{row.dueDay?'Due '+formatCivilDay(row.dueDay):'No due date saved'} · Invoice total {row.totalPence===null?'Not available':pound(row.totalPence/100)}</Text>
     {row.review?<Text style={sx.warning}>{row.review}</Text>:null}{row.daysOverdue>0?<Text style={sx.smallBody}>{row.daysOverdue} days overdue</Text>:null}{row.recordedPence>0&&!row.review&&collectionTab!=='received'?<Text style={sx.smallBody}>{pound(row.recordedPence/100)} already logged as received</Text>:null}
     {row.paidStatusGapPence>0?<Text style={sx.warning}>{pound(row.paidStatusGapPence/100)} marked paid on the invoice without a matching ledger entry.</Text>:null}
     <Btn label={openInvoicePreview?'Open invoice':'Open Invoices'} secondary onPress={()=>viewInvoice(row.id)}/>
    </Card>)}
    {!collection[collectionTab].length?<Empty>No invoices in this queue.</Empty>:null}
    {collection[collectionTab].length>25?<Text style={sx.muted}>Showing 25 of {collection[collectionTab].length} in this queue.</Text>:null}
    {collection.overdue.length?<Card><Text style={sx.heading}>Overdue ageing</Text>{collection.ageing.filter(r=>r.count).map(r=><Text key={r.label} style={sx.smallBody}>{r.label} · {r.count} invoice{r.count===1?'':'s'} · {pound(r.pence/100)}</Text>)}</Card>:null}
    <Card><Text style={sx.heading}>Payment records are not bank balances</Text>
     <Text style={sx.muted}>Part payments reduce the balance. Marked-paid amounts without an entry are kept separate and do not count as cash received here.</Text>
     <Btn label="Open Invoices" onPress={()=>openTool('tradeInvoices')}/>
     <Btn label="Open job costs" secondary onPress={()=>openTool('tradeProfit')}/>
    </Card>
   </>:null}
   {showTools&&feature==='crewOps'?<>
    <View style={sx.bookingPreview}>
     <Text style={sx.bookingPreviewEyebrow}>CREW TIME & AGREED COSTS</Text>
     <Text style={sx.bookingPreviewName}>{(crewTotals.hundredths/100).toLocaleString('en-GB')} hours · {pound(crewTotals.pence/100)}</Text>
     <Text style={sx.bookingPreviewBody}>{crewPeriod==='week'?'Last 7 UK days':'Loaded logs'} · {acceptedCrew.length} accepted team members · cost estimate, not payroll</Text>
    </View>
    <Card><Text style={sx.heading}>Log a completed shift</Text>
     <Text style={sx.label}>Accepted member and job</Text>
     <View style={sx.wrap}>{acceptedCrew.map(a=><Pill key={a.id} label={crewLabel(a)}
       active={hoursApp===a.id} onPress={()=>setHoursApp(a.id)}/>)}</View>
     {!acceptedCrew.length?<Text style={sx.muted}>Accept a team member in Crew before logging time.</Text>:null}
     <View style={sx.wrap}><Pill label="Today" active={hoursDate===today} onPress={()=>setHoursDate(today)}/>
      <Pill label="Yesterday" active={hoursDate===addCivilDays(today,-1)} onPress={()=>setHoursDate(addCivilDays(today,-1)||today)}/></View>
     <Input label="Date (YYYY-MM-DD)" value={hoursDate} onChange={setHoursDate}/>
     {selectedCrew?<Text style={sx.muted}>{allCrewLogs.filter(x=>x.application_id===hoursApp&&x.worked_on===hoursDate).reduce((n,x)=>n+Number(x.hours||0),0).toFixed(2)} hours already loaded for this assignment and date. Enter actual worked hours, not elapsed time including unpaid breaks.</Text>:null}
     <Input label="Hours worked" value={hoursCount} onChange={setHoursCount} number placeholder="e.g. 7.5"/>
     <Input label="Agreed hourly cost (£, optional)" value={hoursRate} onChange={setHoursRate} number/>
     <Input label="Internal note (optional)" value={hoursNote} onChange={setHoursNote} multiline/>
     {workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
     <Btn label="Save work hours" onPress={logHours} disabled={busy||!selectedCrew}/>
     <Btn label="Open Tradar Crew" secondary onPress={()=>openTool('tradeCrew')}/>
    </Card>
    <View style={sx.wrap}><Pill label="Last 7 days" active={crewPeriod==='week'} onPress={()=>setCrewPeriod('week')}/>
     <Pill label="All loaded logs" active={crewPeriod==='all'} onPress={()=>setCrewPeriod('all')}/></View>
    {crewTotals.missing>0?<Text style={sx.muted}>{crewTotals.missing} entries have no rate and are excluded from the cost estimate.</Text>:null}
    {visibleCrewLogs.map(x=>{
     const application=acceptedCrew.find(a=>a.id===x.application_id);
     return <Card key={x.id}><Text style={sx.cardTitle}>{formatCivilDay(x.worked_on)} · {x.hours} hours</Text>
      {application?<Text style={sx.muted}>{crewLabel(application)}</Text>:null}
      <Text style={sx.muted}>{x.hourly_cost==null?'No rate recorded':'Estimated labour cost: '+pound(crewCostPence(x.hours,x.hourly_cost)/100)}</Text>
      {x.note?<Text style={sx.smallBody}>{x.note}</Text>:null}
      <Btn label="Remove log" secondary onPress={()=>confirmDelete('Delete hours record?',()=>changeDelete('trade_suite_crew_hours',x.id))}/>
     </Card>;
    })}
    {!visibleCrewLogs.length?<Empty>No logged hours in this period.</Empty>:null}
   </>:null}
   {showTools&&feature==='repeatEngine'&&repeatOwner===uid?<>
    <View style={sx.bookingPreview}>
     <Text style={sx.bookingPreviewEyebrow}>SERVICE FOLLOW-UPS</Text>
     <Text style={sx.bookingPreviewName}>{reminderQueue('due').length} due · {reminderQueue('soon').length} next 7 days</Text>
     <Text style={sx.bookingPreviewBody}>Stay ahead of repeat work. Reminders stay private and nothing is sent to a customer automatically.</Text>
    </View>
    <View style={sx.wrap}>{([['due','Due'],['soon','Next 7 days'],['later','Later'],['done','Completed'],['new','Schedule new']] as const).map(([key,label])=>
     <Pill key={key} label={label} active={repeatView===key} onPress={()=>setRepeatView(key)}/>)}</View>
    {repeatView!=='new'&&workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
    {repeatView==='new'?<Card><Text style={sx.heading}>Schedule a service follow-up</Text>
     <Input label="Find a customer" value={customerSearch} onChange={setCustomerSearch} placeholder="Search name"/>
     <View style={sx.wrap}>{matchingCustomers.slice(0,14).map(c=><Pill key={c.id} label={c.name} active={customerId===c.id} onPress={()=>setCustomerId(c.id)}/>)}</View>
     {customers.some(c=>c.id===customerId)?<Text style={sx.muted}>Selected: {customers.find(c=>c.id===customerId)?.name}</Text>:null}
     {!customers.length?<Btn label="Add customer first" secondary onPress={()=>openTool('tradeCustomers')}/>:null}
     <View style={sx.wrap}>{['Annual service','Maintenance check','Warranty follow-up'].map(label=>
      <Pill label={label} active={reminderTitle===label} key={label} onPress={()=>setReminderTitle(label)}/>)}</View>
     <Input label="Reminder" value={reminderTitle} onChange={setReminderTitle} placeholder="Annual boiler service"/>
     <View style={sx.wrap}>{[7,30,90].map(days=>{
      const date=addCivilDays(today,days)||'';
      return <Pill key={days} label={'In '+days+' days'} active={reminderDate===date} onPress={()=>setReminderDate(date)}/>;
     })}</View>
     <View style={sx.wrap}>{[3,6,12].map(months=><Pill key={months} label={'In '+months+' months'} active={reminderDate===addCivilMonths(today,months)} onPress={()=>setReminderDate(addCivilMonths(today,months)||'')}/>)}</View>
     <Text style={sx.muted}>Choose the interval agreed with the customer. These are calendar shortcuts, not statutory deadlines.</Text>
     <Input label="Due date (YYYY-MM-DD)" value={reminderDate} onChange={setReminderDate}/>
     <Input label="Internal notes (optional)" value={reminderNote} onChange={setReminderNote} multiline/>
     {workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
     <Btn label="Save service reminder" onPress={addReminder} disabled={busy||!customers.length}/>
    </Card>:<>
     {reminderQueue(repeatView).map(x=>{
      const customer=customers.find(a=>a.id===x.customer_id);
      return <Card key={x.id}>
       <Text style={sx.cardTitle}>{x.title}</Text>
       <Text style={sx.muted}>{customer?.name||'Customer'} · {formatCivilDay(x.due_on)} {x.due_on<today&&x.status==='due'?'· Overdue':''}</Text>
       {x.note?<Text style={sx.smallBody}>{x.note}</Text>:null}
       {x.status==='due'?<>
         <Btn label="Prepare manual reminder message" secondary onPress={()=>Alert.alert('Review contact permission','Only continue if this message is appropriate and you are permitted to contact this customer. Nothing is sent automatically.',[{text:'Cancel',style:'cancel'},{text:'Prepare message',onPress:()=>void shareText('Service reminder',
          'Hello '+(customer?.name||'')+', just a reminder about '+x.title+'. Please contact us if you would like to arrange a suitable appointment.').catch(e=>setWorkflowError(err(e)))}])}/>
         <Btn label="Mark as completed" secondary disabled={busy} onPress={()=>void run(()=>changeExisting('trade_suite_reminders',x.id,{status:'done'}))}/>
       </>:<Btn label="Reopen reminder" secondary disabled={busy} onPress={()=>void run(()=>changeExisting('trade_suite_reminders',x.id,{status:'due'}))}/>}
       {x.status==='done'&&customer?<><Text style={sx.label}>Plan another follow-up from the recorded due date</Text><View style={sx.wrap}>{[3,6,12].map(months=><Pill key={months} label={months+' months after due date'} active={false} onPress={()=>{setCustomerId(x.customer_id);setReminderTitle(x.title);setReminderDate(addCivilMonths(x.due_on,months)||'');setReminderNote('');setRepeatView('new');}}/>)}</View><Text style={sx.muted}>Review the suggested date and choose Save. No recurring message or reminder is created automatically.</Text></>:null}
       <Btn label="Delete reminder" secondary onPress={()=>confirmDelete('Delete reminder?',()=>changeDelete('trade_suite_reminders',x.id))}/>
      </Card>;
     })}
     {!reminderQueue(repeatView).length?<Empty>Nothing in this reminder queue. Schedule a follow-up when the customer needs one.</Empty>:null}
    </>}
    <Text style={sx.muted}>Promotional or rebooking messages may be direct marketing. Check permission and honour opt-outs before contacting anyone.</Text>
   </>:null}
   {showTools&&feature==='bookingProfile'&&bookingOwner===uid?<>
    <View style={sx.bookingPreview}>
     <Text style={sx.bookingPreviewEyebrow}>BUSINESS CONTACT CARD</Text>
     <Text style={sx.bookingPreviewName}>{bookingCard?.name||'Introduce your business'}</Text>
     <Text style={sx.bookingPreviewBody}>A private, editable text card to share yourself. This is not a published booking page or a booking link.</Text>
    </View>
    <View style={sx.wrap}><Pill label="Edit contact card" active={bookingPanel==='edit'} onPress={()=>{setWorkflowError('');setBookingPanel('edit');}}/>
     <Pill label="Preview share text" active={bookingPanel==='preview'} onPress={()=>{setWorkflowError('');setBookingPanel('preview');}}/></View>
    {bookingPanel==='edit'?<Card>
     <Text style={sx.heading}>Tell customers what you do</Text>
     <Input label="Headline" value={businessHeadline} onChange={value=>{setBookingDirty(true);setBusinessHeadline(value);}} placeholder="Your reliable local plumber"/>
     <Input label="Services offered" value={businessServices} onChange={value=>{setBookingDirty(true);setBusinessServices(value);}} multiline placeholder="Bathrooms, repairs, heating…"/>
     <Input label="Customer-facing contact instructions" value={bookingNotes} onChange={value=>{setBookingDirty(true);setBookingNotes(value);}} multiline placeholder="Message us with your postcode and a few suitable times."/>
     {bookingCard?.availablePhone?<Pill label={includePublicPhone?'Public phone included':'Include public phone'}
      active={includePublicPhone} onPress={()=>setIncludePublicPhone(old=>!old)}/>:null}
     <Text style={sx.label}>Contact card readiness</Text>
     <Text style={sx.muted}>{[bookingCard?.name?'Business name ready':'Add your business name in Profile',businessServices.trim().length>=3?'Services described':'Describe your services',includePublicPhone&&bookingCard?.phone||bookingNotes.trim().length>=5?'Contact route ready':'Add contact instructions or choose public phone',businessHeadline.trim()?'Headline ready':'Optional: add a clear headline'].join(' · ')}</Text>
     <Text style={sx.muted}>Only what appears in Preview share text goes to your share sheet. Do not include private job or customer details.</Text>
     {workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
     <Btn label="Reload saved contact draft" secondary onPress={()=>Alert.alert('Reload draft?','Replace editable text with the latest loaded saved contact card?',[{text:'Cancel',style:'cancel'},{text:'Reload',onPress:reloadBooking}])}/>
     <Btn label="Save private contact card" onPress={saveBooking} disabled={busy}/>
    </Card>:<Card>
     <Text style={sx.heading}>What customers will see</Text>
     <Text style={sx.smallBody} selectable>{bookingCard?.text||'Add your business details to preview the card.'}</Text>
     {bookingCard?.reason?<Text style={sx.warning}>{bookingCard.reason}</Text>:null}
     {workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
     <Btn label="Copy or share contact text" onPress={()=>void shareBooking()} disabled={!bookingCard?.shareable}/>
     <Btn label="Back to editing" secondary onPress={()=>setBookingPanel('edit')}/>
    </Card>}
    <Btn label="Edit public tradesperson profile" secondary onPress={()=>openTool('tradeProfile')}/>
   </>:null}
   {showTools&&feature==='documentVault'?<>
    <View style={sx.bookingPreview}>
     <Text style={sx.bookingPreviewEyebrow}>PRIVATE BUSINESS FILES</Text>
     <Text style={sx.bookingPreviewName}>{list('trade_suite_documents').length} stored documents</Text>
     <Text style={sx.bookingPreviewBody}>Keep evidence, receipts and warranties ready without making them public.</Text>
    </View>
    <Card><Text style={sx.heading}>Upload a private business document</Text>
     <Text style={sx.muted}>PDF, JPG, PNG, WebP or Word (.docx), up to 10 MB. Files are private to your business account and not automatically published as verified evidence.</Text>
     <Btn label={chosen?'Selected: '+chosen.name:'Choose file'} secondary onPress={()=>void pickDocument()}/>
     <Input label="Document name" value={documentLabel} onChange={setDocumentLabel}/>
     <Text style={sx.label}>Document category</Text>
     <View style={sx.wrap}>{['insurance','qualification','receipt','warranty','other'].map(x=><Pill key={x}
      label={x} active={documentKind===x} onPress={()=>setDocumentKind(x)}/>)}</View>
     <Input label="Expiry date, if any (YYYY-MM-DD)" value={documentExpiry} onChange={setDocumentExpiry}/>
     {workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
     <Btn label="Store document privately" onPress={submitDocument} disabled={busy||!chosen}/>
    </Card>
    <Text style={sx.heading}>Your document vault</Text>
    <Text style={sx.muted}>{vaultDocs.filter(d=>vaultStatus(d,today)==='expired').length} expired · {vaultDocs.filter(d=>vaultStatus(d,today)==='soon').length} due within 30 days. Dates are manually recorded, not independently verified.</Text>
    <Input label="Find document by name" value={vaultSearch} onChange={setVaultSearch}/>
    <View style={sx.wrap}>{([['all','Any expiry'],['expired','Expired'],['soon','Next 30 days'],['current','Later expiry'],['noExpiry','No expiry entered'],['review','Check date']] as const).map(([key,label])=><Pill key={key} label={label} active={vaultPeriod===key} onPress={()=>setVaultPeriod(key)}/>)}</View>
    <View style={sx.wrap}>{['all','insurance','qualification','receipt','warranty','other'].map(category=>
     <Pill key={category} label={category==='all'?'All files':category.charAt(0).toUpperCase()+category.slice(1)}
      active={vaultFilter===category} onPress={()=>setVaultFilter(category)}/>)}</View>
    {vaultVisible.map(d=><Card key={d.id}>
     <Text style={sx.cardTitle}>{d.label}</Text>
     <Text style={sx.muted}>{d.category} · Added {shortDate(d.created_at)}</Text>
     {d.expiry_date?<Text style={['expired','review','soon'].includes(vaultStatus(d,today))?sx.warning:sx.muted}>{vaultStatus(d,today)==='expired'?'Expired':vaultStatus(d,today)==='review'?'Check expiry date:':'Expires'} {formatCivilDay(d.expiry_date)}</Text>:null}
     <Btn label="Open private document" secondary onPress={()=>void run(async()=>{
      const auth=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not verify your account.');
      if(auth.error||auth.data.user?.id!==uid||!vaultPathMatches(d,uid))throw Error('Could not verify this document.');
      const current=await withRequestDeadline(()=>supabase.from('trade_suite_documents').select('id,tradesperson_id,object_path').eq('id',d.id).eq('tradesperson_id',uid).maybeSingle(),9000,'Could not verify this document.');
      if(current.error||!current.data||!vaultPathMatches(current.data,uid)||current.data.object_path!==d.object_path)throw Error('Document changed. Refresh before opening.');
      const {data,error}=await withRequestDeadline(()=>supabase.storage.from('tradarr-trade-vault').createSignedUrl(d.object_path,120),9000,'Could not open this document. Try again when connected.');
      if(error||!data?.signedUrl)throw Error(error?.message||'Could not access document.');
      await Linking.openURL(data.signedUrl);
     })}/>
     <Btn label="Delete document" secondary onPress={()=>deleteDocument(d)}/>
    </Card>)}
    {!vaultVisible.length?<Empty>No private documents match these filters.</Empty>:null}
   </>:null}
   {showTools&&feature==='insights'?<>
    <View style={sx.bookingPreview}>
     <Text style={sx.bookingPreviewEyebrow}>BUSINESS INSIGHTS</Text>
     <Text style={sx.bookingPreviewName}>Know what needs attention</Text>
     <Text style={sx.bookingPreviewBody}>Quote decisions, recorded collections and the next business action.</Text>
    </View>
    <Card><Text style={sx.heading}>Quote performance by creation date</Text>
     <View style={sx.wrap}>{[30,90].map(days=><Pill key={days} label={days+' days'} active={insightDays===days} onPress={()=>setInsightDays(days)}/>)}</View>
     <View style={sx.metrics}>
      <Metric label="Awaiting decision" value={recentQuotes.awaiting}/>
      <Metric label="Accepted or converted" value={recentQuotes.won}/>
      <Metric label="Declined" value={recentQuotes.declined}/>
      <Metric label="Win rate of decided quotes" value={recentQuotes.winRate===null?'—':recentQuotes.winRate+'%'}/>
     </View>
     {quotes.length<250?<View style={sx.summary}><Text style={sx.smallBody}>Previous {insightDays} days: {previousQuotes.issued} issued · {previousQuotes.won} accepted/converted · {previousQuotes.winRate===null?'no decisions':previousQuotes.winRate+'% decision win rate'}</Text><Text style={sx.muted}>Current-period figures are not a forecast. Open quotations may later be accepted or declined.</Text></View>:null}
     <Text style={sx.muted}>Uses the current status of quotes created in the period. Drafts and unanswered quotes do not count against the win rate.</Text>
     {quotes.length>=250?<Text style={sx.warning}>Only the latest {quotes.length} quotation records are shown.</Text>:null}
     <Btn label="Open Quotes" secondary onPress={()=>openTool('tradeQuotes')}/>
    </Card>
    <Card><Text style={sx.heading}>Collections snapshot</Text>
     <View style={sx.metrics}>
      <Metric label="Payments logged" value={pound(collection.recordedPence/100)}/>
      <Metric label="Outstanding" value={pound(collection.outstandingPence/100)}/>
      <Metric label="Overdue" value={pound(collection.overduePence/100)}/>
      <Metric label="Loaded recorded costs" value={pound(totalCosts.pence/100)}/>
     </View>
     {collectionLimited?<Text style={sx.warning}>Limited to the latest {invoices.length} invoices.</Text>:null}
     {totalCosts.review?<Text style={sx.warning}>{totalCosts.review} costs excluded because their recorded amounts need review.</Text>:null}
     <Text style={sx.muted}>The collections snapshot is for the invoices loaded, not the selected quote period. It isn’t tax reporting or bank reconciliation.</Text>
     <Btn label="Open Invoices" secondary onPress={()=>openTool('tradeInvoices')}/>
    </Card>
    <Card><Text style={sx.heading}>Recommended next steps</Text>
     {insightsContent().map(item=><View style={sx.line} key={item.label}>
      <Text style={sx.smallBody}>{item.detail}</Text><Btn label={item.label} secondary onPress={()=>openTool(item.route)}/>
     </View>)}
     <Btn label="Open profit tracker" secondary onPress={()=>openTool('tradeProfit')}/>
    </Card>
   </>:null}
   {showTools&&feature==='growthKit'&&growthOwner===uid?<>
    <View style={sx.bookingPreview}>
     <Text style={sx.bookingPreviewEyebrow}>CUSTOMER COMMUNICATIONS</Text>
     <Text style={sx.bookingPreviewName}>Write once, personalise each time</Text>
     <Text style={sx.bookingPreviewBody}>Save a reusable message, fill in this customer’s details and review the finished text before sharing it yourself.</Text>
    </View>
    <View style={sx.wrap}>{([['compose','Write'],['library','Saved templates'],['preview','Personalise & preview']] as const).map(([key,label])=>
     <Pill key={key} label={label} active={growthView===key} onPress={()=>{setGrowthPermission(false);setWorkflowError('');setGrowthView(key);}}/>)}</View>
    {growthView==='compose'?<Card>
     <Text style={sx.heading}>Build the reusable version</Text>
     <View style={sx.wrap}>{GROWTH_EXAMPLES.map(item=><Pill key={item.title}
      label={item.title} active={templateTitle===item.title} onPress={()=>loadGrowthTemplate(item)}/>)}</View>
     <Text style={sx.label}>Template type</Text>
     <View style={sx.wrap}>{(['follow_up','review','general'] as const).map(x=>
      <Pill key={x} label={x==='follow_up'?'Follow-up':x==='review'?'Review request':'General'}
       active={templateType===x} onPress={()=>{setTemplateType(x);setGrowthPermission(false);}}/>)}</View>
     <Input label="Template name" value={templateTitle} onChange={setTemplateTitle} placeholder="Quote follow-up"/>
     <Input label="Message text" value={templateBody} onChange={v=>{setTemplateBody(v);setGrowthPermission(false);}} multiline
      placeholder="Hi {{customer}}, thanks for discussing {{job}}…"/>
     <Text style={sx.muted}>Add optional fields where you want them filled: {'{{customer}}'}, {'{{job}}'} or {'{{business}}'}.</Text>
     {workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
     <Btn label="Personalise this message" onPress={()=>{setGrowthPermission(false);setGrowthView('preview');}}/>
     <Btn label="Save message template" secondary onPress={templateSave} disabled={busy}/>
    </Card>:null}
    {growthView==='library'?<>
     {list('trade_suite_templates').filter(t=>t.category!=='quote').map(t=><Card key={t.id}>
      <Text style={sx.cardTitle}>{t.title}</Text><Text style={sx.muted}>{String(t.category).replace('_',' ')}</Text>
      <Text style={sx.smallBody} numberOfLines={4}>{t.body}</Text>
      <Btn label="Load template" onPress={()=>loadGrowthTemplate({category:t.category,title:t.title,body:t.body})}/>
      <Btn label="Delete template" secondary onPress={()=>confirmDelete('Delete template?',()=>changeDelete('trade_suite_templates',t.id))}/>
     </Card>)}
     {!list('trade_suite_templates').some(t=>t.category!=='quote')?<Empty>No saved growth templates yet.</Empty>:null}
    </>:null}
    {growthView==='preview'?<Card>
     <Text style={sx.heading}>Review one customer message</Text>
     <Input label="Customer name for this message" value={growthCustomer} onChange={v=>{setGrowthPermission(false);setGrowthCustomer(v);}}/>
     <View style={sx.wrap}>{customers.slice(0,8).map(c=><Pill key={c.id} label={c.name} active={growthCustomer===c.name}
      onPress={()=>{setGrowthPermission(false);setGrowthCustomer(c.name);}}/>)}</View>
     <Input label="Job or quote for this message" value={growthJob} onChange={v=>{setGrowthPermission(false);setGrowthJob(v);}}/>
     <Input label="Business sign-off" value={growthBusiness} onChange={v=>{setGrowthPermission(false);setGrowthBusiness(v);}}
      placeholder={growthProfile?.business_name||growthProfile?.display_name||'Your business name'}/>
     <View style={sx.summary}><Text style={sx.smallBody} selectable>{growthPreview.text||'Write your message first.'}</Text></View>
     {growthPreview.missing.length?<Text style={sx.warning}>Fill in these fields or remove them from the template: {growthPreview.missing.join(', ')}.</Text>:null}
     <Pill label={growthPermission?'Contact permission confirmed':'I am allowed to contact this customer'}
      active={growthPermission} onPress={()=>setGrowthPermission(v=>!v)}/>
     {workflowError?<Text style={sx.warning} accessibilityRole="alert">{workflowError}</Text>:null}
     <Btn label="Copy or share finished message" disabled={!growthPreview.ready||!growthPermission} onPress={()=>void shareGrowth()}/>
     <Text style={sx.muted}>Customer and job details entered here are not saved into the reusable template. Tradar doesn’t send or schedule messages from this screen.</Text>
    </Card>:null}
    <Text style={sx.warning}>Review invitations and promotional follow-ups may count as marketing. Check permission and honour opt-outs.</Text>
   </>:null}
   <View style={sx.footer}><ShieldCheck color={C.teal} size={19}/>
    <Text style={[sx.muted,{flex:1}]}>Your business records stay private to your signed-in tradesperson account. No subscription restrictions have been added.</Text>
   </View>
  </ScrollView>
 </View>;
}

const sx=StyleSheet.create({
 root:{flex:1,backgroundColor:C.proBackground},
 header:{flexDirection:'row',alignItems:'center',...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},
 title:{color:C.ink,marginTop:3,marginBottom:4,...toolInterface.title},
 page:{paddingBottom:120,gap:13,...toolInterface.content},
 card:{backgroundColor:'#FFFFFF',padding:16,gap:11,...toolInterface.panel},
 heading:{fontSize:18,fontWeight:'600',color:C.ink},
 cardTitle:{color:C.ink,...toolInterface.section},
 muted:{fontSize:12,lineHeight:19,color:C.muted},
 smallBody:{fontSize:13,lineHeight:20,color:C.ink},
 warning:{fontSize:12,color:'#9A4E34',lineHeight:19},
 field:{gap:6,marginBottom:3},
 label:{color:C.ink,...toolInterface.label},
 input:{color:C.ink,...toolInterface.input},
 button:{paddingHorizontal:14,paddingVertical:13,backgroundColor:C.teal,
 justifyContent:'center',alignItems:'center',marginTop:3,...toolInterface.primary},
 secondary:{backgroundColor:C.tealTint},
 buttonText:{color:'#FFFFFF',textAlign:'center',...toolInterface.primaryText},
 pill:{borderRadius:30,paddingHorizontal:12,paddingVertical:9,backgroundColor:'#E9F0EE'},
 pillText:{fontSize:12,fontWeight:'500',color:C.teal},
 wrap:{flexDirection:'row',flexWrap:'wrap',gap:6,marginVertical:4},
 empty:{backgroundColor:'#EDF3F0',paddingHorizontal:22,paddingVertical:25,
   borderRadius:20,alignItems:'center',gap:7},
 emptyIcon:{height:45,width:45,borderRadius:15,backgroundColor:'#DCEBE6',
   alignItems:'center',justifyContent:'center',marginBottom:4},
 emptyTitle:{color:C.ink,...toolInterface.section},
 bookingPreview:{backgroundColor:C.darkTeal,borderRadius:20,padding:18,gap:7},
 bookingPreviewEyebrow:{fontSize:10,color:'#B5DBD5',fontWeight:'500',letterSpacing:.4},
 bookingPreviewName:{fontSize:20,fontWeight:'600',color:'#FFFFFF'},
 bookingPreviewTrade:{fontSize:13,fontWeight:'600',color:'#C9E1DB'},
 bookingPreviewBody:{fontSize:13,color:'#E4F0EB',lineHeight:19},
 line:{borderBottomWidth:1,borderBottomColor:'#EDF0EE',paddingBottom:10,gap:5},
 row:{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:5},
 checkTouch:{width:44,height:44,alignItems:'center',justifyContent:'center'},
 progressTrack:{height:7,borderRadius:5,backgroundColor:'#FFFFFF3D',overflow:'hidden'},
 progressFill:{height:7,borderRadius:5,backgroundColor:'#C2E4DA'},
 check:{width:25,height:25,borderWidth:1.5,borderColor:C.teal,borderRadius:7,alignItems:'center',justifyContent:'center'},
 summary:{backgroundColor:'#F0F5F2',borderRadius:15,padding:14,gap:6},
 iconHeading:{flexDirection:'row',gap:10,alignItems:'center'},
 metrics:{flexDirection:'row',flexWrap:'wrap',gap:9},
 metric:{backgroundColor:'#DCEEE6',borderRadius:19,padding:15,width:'48%',gap:5,borderColor:'#E6EEEA',borderWidth:1},
 metricValue:{fontWeight:'600',fontSize:21,color:C.ink},
 footer:{marginTop:14,flexDirection:'row',gap:10,backgroundColor:'#EDF3EF',padding:16,borderRadius:17}
});
