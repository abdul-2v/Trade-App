import {toolInterface} from './ToolInterface';
import {useSwipeActions} from './SwipeNavigation';
import {linePence as pennies,documentPricePence,documentQuantity,documentPercentPence,documentTotalsFit,quoteMarginCoach,civilDocumentDate,ukDocumentToday,offsetDocumentDate} from './lib/documentMoney.mjs';
import {confirmedWrite,createSingleFlight} from './lib/confirmedWrite.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
import {quoteMaterialsPence} from './lib/businessSuiteWorkflows.mjs';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,AppState,Platform,ScrollView,Share,StyleSheet,Text,TextInput,View} from 'react-native';
import type {ScrollViewInstance} from 'react-native';
import {ArrowLeft,ArrowRight,Eye,Check,ChevronRight,FileText,Plus,Send,Share2,Trash2,Users} from 'lucide-react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {WebView} from 'react-native-webview';
import {MotionPressable} from './Motion';
import type {QuoteDraftFromSuite} from './TradeBusinessSuiteScreen';
import {supabase} from './lib/supabase';
import {watchWorkspace} from './lib/workspaceSync';
import {theme} from './theme';
import {formatTradeQuantity,hasInvalidTradeQuantity,unitOptionLabel} from './lib/documentUnits';
import {useInlineDocumentFooter,DocumentPreviewRegion} from './PremiumFormFlow';
import {SavedWorkLibrary,SaveWorkPreset,DocumentPresetBar,type WorkHistory,type WorkLine} from './SavedWorkLibrary';

type Kind='labour'|'material'|'other';
type Line={kind:Kind;description:string;quantity:number;unit_price:number;unit:string};
type DraftLine={kind:Kind;description:string;quantity:string;unit_price:string;unit:string};
type Customer={id:string;name:string;phone:string|null;email:string|null;address:string|null};
type Extra={name:string;price:number};
type DraftExtra={name:string;price:string};
type AppJobRecipient={id:string;customer_id:string;trade:string;issue:string;status:string;job_kind:'job'|'urgent'};
type QuoteDelivery={id:string;quote_id:string;tradesperson_id:string;decision:string;feedback:string|null;customer_id:string;job_id:string|null;urgent_request_id:string|null};
type Quote={
 id:string;tradesperson_id:string;quote_no:number;customer_id:string|null;business_name:string;business_address:string;
 business_email:string|null;business_phone:string|null;vat_number:string|null;
 customer_name:string;customer_address:string;customer_email:string|null;customer_phone:string|null;
 title:string;description:string|null;items:Line[];quote_date:string;valid_until:string;
 vat_rate:number;subtotal:number;vat_amount:number;total:number;notes:string|null;
 scope_included?:string|null;scope_excluded?:string|null;estimated_duration?:string|null;
 deposit_percent?:number;optional_extras?:Extra[];estimated_cost?:number|null;target_margin?:number|null;
 status:'draft'|'sent'|'accepted'|'declined'|'converted';invoice_id:string|null;created_at:string;
};
const C=theme.colors,day=(d:Date)=>ukDocumentToday(d);
const addDays=(days:number)=>offsetDocumentDate(ukDocumentToday(),days);
const offsetQuoteDate=(iso:string,days:number)=>offsetDocumentDate(civilDocumentDate(iso)?iso:ukDocumentToday(),days);
const money=(v:number)=>'£'+Number(v||0).toFixed(2);
const quoteNo=(n:number)=>'QUO-'+String(n).padStart(5,'0');
const niceDate=(input:string)=>new Date(input+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
const validDay=civilDocumentDate;
const safe=(v:unknown)=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c));
const html=(v:unknown)=>safe(v).replace(/\n/g,'<br/>');
const label=(kind:Kind)=>kind==='labour'?'Labour':kind==='material'?'Materials':'Other charges';
const statusName=(v:Quote['status'],delivery?:QuoteDelivery)=>v==='converted'?'INVOICED':delivery?
 delivery.decision==='accepted'?'CUSTOMER ACCEPTED':delivery.decision==='declined'?'CUSTOMER DECLINED':delivery.decision==='changes_requested'?'CHANGES REQUESTED':'AWAITING CUSTOMER':
 v==='draft'?'READY TO SEND':v==='sent'?'SENT':v==='accepted'?'ACCEPTED (MANUAL)':'DECLINED';
function makeQuoteHtml(q:Quote){
 const groups=(['labour','material','other'] as const).map(kind=>{
  const list=(q.items||[]).filter(i=>i.kind===kind);
  if(!list.length)return '';
  return '<tr class="group"><td colspan="5">'+label(kind)+'</td></tr>'+
   list.map(i=>'<tr><td>'+html(i.description)+'</td><td class="right">'+safe(i.quantity)+'</td><td>'+safe(i.unit||'item')+'</td>'+
    '<td class="right">'+money(i.unit_price)+'</td><td class="right amount">'+money(pennies(i)/100)+'</td></tr>').join('');
 }).join('');
 const css=[
 '@page{size:A4;margin:0}','*{box-sizing:border-box}',
 'html,body{margin:0;padding:0;color:#17363D;background:white;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
 '.sheet{width:178mm;max-width:100%;margin:18mm auto 20mm;min-height:250mm}',
 'table{border-collapse:collapse;width:100%;table-layout:fixed}',
 '.head td,.info td{vertical-align:top;padding:0}',
 '.business{font-size:24px;font-weight:800;line-height:1.25;color:#0E3038;margin-bottom:12px;overflow-wrap:anywhere}',
 '.meta{color:#567075;font-size:11px;line-height:1.8;overflow-wrap:anywhere}',
 '.quoteTitle{font-size:29px;font-weight:800;text-align:right;color:#1a3539;letter-spacing:.7px}',
 '.quoteNo{text-align:right;font-size:12px;margin-top:10px;font-weight:800}',
 '.line{height:1px;background:#91aaa2;margin:24px 0 23px}',
 '.info td{width:50%;padding:0 23px 0 0;overflow-wrap:anywhere}',
 '.info td+td{padding-left:20px;padding-right:0}',
 '.label{font-size:10px;font-weight:800;letter-spacing:1.1px;color:#245758;margin-bottom:10px;text-transform:uppercase}',
 '.name{font-size:14px;font-weight:800;color:#18343C;margin-bottom:5px}',
 '.row{font-size:11px;color:#415961;line-height:1.9}',
 '.row b{display:inline-block;min-width:85px;color:#18343C}',
 '.subject{margin:28px 0 20px;padding:17px 19px;border-left:3px solid #245758;background:#F0F6F4;overflow-wrap:anywhere}',
 '.subjectName{font-size:14px;color:#0E3038;font-weight:800}',
 '.subjectText{margin-top:5px;color:#466169;font-size:11px}',
 '.scope{margin:20px 0 24px;overflow-wrap:anywhere}',
 '.scopeTitle{font-weight:800;font-size:12px;color:#245758;margin-bottom:7px}',
 '.scopeText{font-size:11px;line-height:1.7;color:#344C53}',
 '.scopeBox{border-left:3px solid #245758;padding-left:15px;margin-bottom:16px}',
 '.extraBox{margin-top:26px;padding:17px 18px;background:#F2F6F5;border-radius:9px;overflow-wrap:anywhere}',
 '.extraRow{margin-top:9px;font-size:11px;border-bottom:1px solid #DFE7E5;padding-bottom:8px}',
 '.deposit{margin:15px 0 0;font-size:11px;color:#245758;font-weight:800}',
 '.items{margin-top:18px}',
 '.items th{padding:11px 7px;background:#e7efeb;color:#354c4c;text-align:left;font-size:10px}',
 '.items th.right{text-align:right}',
 '.items td{padding:12px 7px;vertical-align:top;border-bottom:1px solid #DFE8E6;font-size:11px;overflow-wrap:anywhere}',
 '.items .group td{background:#f5f8f6;color:#245758;font-weight:800;padding:8px 7px}',
 '.items tr{break-inside:avoid;page-break-inside:avoid}',
 '.right{text-align:right}.amount{font-weight:800;white-space:nowrap}',
 '.totals{width:48%;margin:22px 0 0 auto}',
 '.totals td{padding:8px 0;color:#456068}',
 '.totals td:last-child{text-align:right;font-weight:700}',
 '.totals .grand td{font-size:17px;color:#fff;background:#1d3537;font-weight:800;border-top:0;padding:14px 12px}',
 '.note{padding:17px 19px;margin-top:27px;border-radius:8px;background:#F4F8F7;overflow-wrap:anywhere}',
 '.foot{font-size:9px;color:#87969B;border-top:1px solid #E3EBE9;padding-top:15px;margin-top:35px}',
 '@media screen and (max-width:650px){.sheet{width:100%;margin:0;padding:25px 17px;min-height:0}.business{font-size:21px}.quoteTitle{font-size:23px}.info td{padding-right:8px}.info td+td{padding-left:9px}.items th,.items td{padding-left:7px;padding-right:7px}.items td{font-size:10px}.totals{width:62%}}'
 ].join('');
 return '<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>'+
 '<style>'+css+'</style></head><body><main class="sheet">'+
 '<table class="head"><colgroup><col style="width:62%"/><col style="width:38%"/></colgroup><tr>'+
 '<td><div class="business">'+html(q.business_name)+'</div><div class="meta">'+html(q.business_address)+
 (q.business_email?'<div>'+html(q.business_email)+'</div>':'')+
 (q.business_phone?'<div>'+html(q.business_phone)+'</div>':'')+
 (q.vat_rate&&q.vat_number?'<div>VAT: '+html(q.vat_number)+'</div>':'')+'</div></td>'+
 '<td><div class="quoteTitle">QUOTATION</div><div class="quoteNo">'+(q.quote_no>0?quoteNo(q.quote_no):'DRAFT · NUMBER ON SAVE')+'</div></td></tr></table>'+
 '<div class="line"></div><table class="info"><tr><td><div class="label">Prepared for</div>'+
 '<div class="name">'+html(q.customer_name)+'</div><div class="row">'+html(q.customer_address)+
 (q.customer_email?'<div>'+html(q.customer_email)+'</div>':'')+'</div></td>'+
 '<td><div class="label">Quote details</div><div class="row"><b>Prepared</b>'+safe(niceDate(q.quote_date))+'</div>'+
 '<div class="row"><b>Valid until</b>'+safe(niceDate(q.valid_until))+'</div></td></tr></table>'+
 '<div class="subject"><div class="label">Your project</div><div class="subjectName">'+html(q.title)+'</div>'+
 (q.description?'<div class="subjectText">'+html(q.description)+'</div>':'')+'</div>'+
 '<div class="scope">'+
 (q.scope_included?'<div class="scopeBox"><div class="scopeTitle">Included in our price</div><div class="scopeText">'+html(q.scope_included)+'</div></div>':'')+
 (q.scope_excluded?'<div class="scopeBox"><div class="scopeTitle">What is not included</div><div class="scopeText">'+html(q.scope_excluded)+'</div></div>':'')+
 (q.estimated_duration?'<div class="scopeBox"><div class="scopeTitle">Estimated time on site</div><div class="scopeText">'+html(q.estimated_duration)+'</div></div>':'')+
 '</div>'+
 '<table class="items"><colgroup><col style="width:39%"/><col style="width:12%"/><col style="width:13%"/><col style="width:17%"/><col style="width:19%"/></colgroup>'+
 '<thead><tr><th>Work / material</th><th class="right">Qty</th><th>Unit</th><th class="right">Unit price</th><th class="right">Amount</th></tr></thead><tbody>'+groups+'</tbody></table>'+
 '<table class="totals"><tr><td>Subtotal</td><td>'+money(q.subtotal)+'</td></tr>'+
 (q.vat_rate?'<tr><td>VAT ('+q.vat_rate+'%)</td><td>'+money(q.vat_amount)+'</td></tr>':'')+
 '<tr class="grand"><td>Price for proposed work</td><td>'+money(q.total)+'</td></tr></table>'+
 (Number(q.deposit_percent||0)>0?'<div class="deposit">Proposed deposit ('+safe(q.deposit_percent)+'%): '+money((documentPercentPence(documentPricePence(q.total,999999999999)??0,documentPricePence(q.deposit_percent,10000)??0)??0)/100)+' · not charged automatically</div>':'')+
 ((q.optional_extras||[]).length?'<div class="extraBox"><div class="label">Optional upgrades · not included above</div>'+
 (q.optional_extras||[]).map(e=>'<div class="extraRow">'+html(e.name)+' — +'+money(e.price)+' ex VAT · '+money((Math.round(e.price*100)+Math.round(Math.round(e.price*100)*q.vat_rate/100))/100)+' including selected VAT rate</div>').join('')+
 '<div class="subjectText">Optional upgrades require separate agreement and are not in the total shown above.</div></div>':'')+
 (q.notes?'<div class="note"><div class="label">Additional notes</div>'+html(q.notes)+'</div>':'')+
 '<div class="foot">This quotation is not an invoice or a request for payment. Changes to the agreed scope may require a revised quotation. Created with Tradarr.</div>'+
 '</main></body></html>';
}
function Field({name,value,change,multi,placeholder,numeric,onFocus}:{
 name:string;value:string;change:(v:string)=>void;multi?:boolean;placeholder?:string;
 numeric?:boolean;onFocus?:()=>void;
}){
 return <View style={s.field}><Text style={s.label}>{name}</Text><TextInput value={value} onChangeText={change}
 style={[s.input,multi&&{minHeight:95}]} multiline={multi} textAlignVertical={multi?'top':'center'}
 keyboardType={numeric?'decimal-pad':'default'} onFocus={onFocus}
 placeholder={placeholder} placeholderTextColor="#94A1A4"/></View>;
}
function Pill({name,selected,onPress}:{name:string;selected:boolean;onPress:()=>void}){
 return <MotionPressable onPress={onPress} style={[s.pill,selected&&s.pillOn]}>
 <Text style={[s.pillText,selected&&s.pillTextOn]}>{name}</Text></MotionPressable>;
}
const quoteDeliveryFields='id,quote_id,tradesperson_id,decision,feedback,customer_id,job_id,urgent_request_id';
const documentUuid=(value:unknown)=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
const quoteDeadline=<T,>(work:()=>T|PromiseLike<T>)=>withRequestDeadline(work,10000,'The document service did not respond.');
export default function TradeQuotesScreen({goBack,onInvoiceCreated,onMaterialsCreated,initialDraft,initialCreate=false,onCreateOpened,jobTarget,initialRecordId}:{
 goBack:()=>void;onInvoiceCreated:(invoiceId:string)=>void;onMaterialsCreated:(kitId:string)=>void;
 initialDraft?:QuoteDraftFromSuite|null;
 initialCreate?:boolean;onCreateOpened?:()=>void;jobTarget?:import('./lib/jobStageTools').JobDocumentTarget|null;initialRecordId?:string|null;
}){
 const handledCreate=useRef(false);
 const mounted=useRef(false), writes=useRef(createSingleFlight()), prompt=useRef(false), documentEpoch=useRef(0);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;}},[]);
 const scrollRef=useRef<ScrollViewInstance>(null);
 const inlineFooter=useInlineDocumentFooter();
 const bringBottomIntoView=()=>{setTimeout(()=>scrollRef.current?.scrollToEnd({animated:true}),360);};
 const [uid,setUid]=useState('');
 const [loading,setLoading]=useState(true);
 const [saving,setSaving]=useState(false);
 const [sharing,setSharing]=useState(false);
 const [converting,setConverting]=useState(false);
 const [creatingKit,setCreatingKit]=useState(false);
 const [sendingToApp,setSendingToApp]=useState(false);
 const [appJobs,setAppJobs]=useState<AppJobRecipient[]>([]);
 const [linkedContext,setLinkedContext]=useState<(AppJobRecipient & {customer_name:string;customer_address:string})|null>(null);
 const [deliveries,setDeliveries]=useState<QuoteDelivery[]>([]);
 const [listFilter,setListFilter]=useState<'all'|'awaiting'|'won'>('all');
 const [screen,setScreen]=useState<'list'|'new'|'draftPreview'|'preview'|'send'>('list');
 const [quotes,setQuotes]=useState<Quote[]>([]);
 const [workHistory,setWorkHistory]=useState<WorkHistory[]>([]);
 const [editingQuoteId,setEditingQuoteId]=useState<string|null>(null);
 const [customers,setCustomers]=useState<Customer[]>([]);
 const [selectedId,setSelectedId]=useState<string|null>(null);
 const selectedRef=useRef(selectedId);selectedRef.current=selectedId;
 const [customerId,setCustomerId]=useState<string|null>(null);
 const [showPicker,setShowPicker]=useState(false);
 const [businessName,setBusinessName]=useState('');
 const [businessAddress,setBusinessAddress]=useState('');
 const [businessEmail,setBusinessEmail]=useState('');
 const [businessPhone,setBusinessPhone]=useState('');
 const [vatNumber,setVatNumber]=useState('');
 const [customerName,setCustomerName]=useState('');
 const [customerAddress,setCustomerAddress]=useState('');
 const [customerEmail,setCustomerEmail]=useState('');
 const [customerPhone,setCustomerPhone]=useState('');
 const [title,setTitle]=useState('');
 const [description,setDescription]=useState('');
 const [notes,setNotes]=useState('');
 const [stage,setStage]=useState<'overview'|'scope'|'pricing'|'terms'>('overview');
 useEffect(()=>{if(screen==='new')scrollRef.current?.scrollTo({y:0,animated:false});},[stage,screen]);
 const [expandedUnitLine,setExpandedUnitLine]=useState<number|null>(null);
 const [showBusiness,setShowBusiness]=useState(false);
 const [included,setIncluded]=useState('');
 const [excluded,setExcluded]=useState('');
 const [duration,setDuration]=useState('');
 const [deposit,setDeposit]=useState('0');
 const [extras,setExtras]=useState<DraftExtra[]>([]);
 const [estimateCost,setEstimateCost]=useState('');
 const [targetMargin,setTargetMargin]=useState('30');
 const [quoteDate,setQuoteDate]=useState(day(new Date()));
 const [validUntil,setValidUntil]=useState(addDays(30));
 const [vatRate,setVatRate]=useState(0);
 const [lines,setLines]=useState<DraftLine[]>([{kind:'labour',description:'',quantity:'1',unit_price:'',unit:'job'}]);
 const selected=quotes.find(q=>q.id===selectedId)||null;
 const openedRecord=useRef<string|null>(null);
 useEffect(()=>{if(initialRecordId&&openedRecord.current!==initialRecordId&&quotes.some(q=>q.id===initialRecordId)){openedRecord.current=initialRecordId;setSelectedId(initialRecordId);setScreen('preview');}},[initialRecordId,quotes]);
 const selectedDelivery=deliveries.find(d=>d.quote_id===selectedId);
 const eligibleRecipients=jobTarget?(linkedContext?[linkedContext]:[]):appJobs;
 const awaitingQuotes=quotes.filter(q=>q.status==='sent');
 const wonQuotes=quotes.filter(q=>['accepted','converted'].includes(q.status));
 const displayedQuotes=quotes.filter(q=>listFilter==='all'||listFilter==='awaiting'&&q.status==='sent'||listFilter==='won'&&['accepted','converted'].includes(q.status));
 const valueAwaiting=awaitingQuotes.reduce((n,q)=>n+Number(q.total),0);
 const subtotalPence=useMemo(()=>lines.reduce((sum,l)=>sum+pennies(l),0),[lines]);
 const subtotal=subtotalPence/100,vatPence=documentPercentPence(subtotalPence,vatRate*100)??0,vat=vatPence/100,total=(subtotalPence+vatPence)/100;
 const draftQuote:Quote={
 id:'unsaved-draft',tradesperson_id:uid,quote_no:0,customer_id:customerId,
 business_name:businessName||'Business name',business_address:businessAddress||'Business address',
 business_email:businessEmail||null,business_phone:businessPhone||null,vat_number:vatRate?vatNumber||null:null,
 customer_name:customerName||'Customer name',customer_address:customerAddress||'Job address',
 customer_email:customerEmail||null,customer_phone:customerPhone||null,title:title||'Project title',
 description:description||null,items:lines.map(line=>({kind:line.kind,description:line.description||'Description',
  quantity:documentQuantity(line.quantity)??0,unit_price:(documentPricePence(line.unit_price)??0)/100,unit:line.unit})),
 quote_date:quoteDate,valid_until:validUntil,vat_rate:vatRate,subtotal,vat_amount:vat,total,
 notes:notes||null,scope_included:included||null,scope_excluded:excluded||null,
 estimated_duration:duration||null,deposit_percent:(documentPricePence(deposit.trim()||'0',10000)??0)/100,
 optional_extras:extras.filter(x=>x.name.trim()).map(x=>({name:x.name,price:(documentPricePence(x.price)??0)/100})),
 status:'draft',invoice_id:null,created_at:new Date().toISOString()
};

 const coach=quoteMarginCoach(subtotal,estimateCost,targetMargin);
 const costPreview=coach?.cost??0;
 useEffect(()=>{let alive=true;(async()=>{
  const {data:a}=await supabase.auth.getUser();const id=a.user?.id;
  if(!id||!alive){if(alive)setLoading(false);return}
  setUid(id);
  const [docs,people,profile,last,assignedJobs,urgentJobs,delivered,previousInvoices]=await Promise.all([
   supabase.from('trade_quotes').select('*').eq('tradesperson_id',id).order('created_at',{ascending:false}).limit(100),
   supabase.from('trade_customers').select('id,name,phone,email,address').eq('tradesperson_id',id).order('name'),
   supabase.from('tradesperson_profiles').select('business_name,display_name,public_phone').eq('user_id',id).maybeSingle(),
   supabase.from('trade_invoices').select('business_name,business_address,business_email,business_phone,vat_number')
    .eq('tradesperson_id',id).order('created_at',{ascending:false}).limit(1).maybeSingle(),
   supabase.from('jobs').select('id,customer_id,trade,issue,status').eq('accepted_tradesperson_id',id)
      .in('status',['accepted','en_route','arrived','in_progress','completed']).order('created_at',{ascending:false}).limit(50),
   supabase.from('urgent_requests').select('id,customer_id,trade,issue,status').eq('accepted_tradesperson_id',id)
      .in('status',['matched','en_route','arrived','completed']).order('created_at',{ascending:false}).limit(50),
   supabase.from('trade_customer_proposals').select(quoteDeliveryFields).eq('tradesperson_id',id),
   supabase.from('trade_invoices').select('id,quote_id,items,created_at,status').eq('tradesperson_id',id).order('created_at',{ascending:false}).limit(100),
  ]);
  if(!alive)return;
  if(docs.error)Alert.alert('Unable to load quotes',docs.error.message);
  setQuotes((docs.data||[]) as Quote[]);setCustomers((people.data||[]) as Customer[]);
  setWorkHistory([...(docs.data||[]),...(previousInvoices.data||[])]);
  setAppJobs([
    ...(assignedJobs.data||[]).map(v=>({...v,job_kind:'job' as const})),
    ...(urgentJobs.data||[]).map(v=>({...v,job_kind:'urgent' as const})),
  ]);
  setDeliveries((delivered.data||[]) as QuoteDelivery[]);
  const latest=(docs.data||[])[0] as Quote|undefined;
  setBusinessName(latest?.business_name||last.data?.business_name||profile.data?.business_name||profile.data?.display_name||'');
  setBusinessAddress(latest?.business_address||last.data?.business_address||'');
  setBusinessEmail(latest?.business_email||last.data?.business_email||a.user?.email||'');
  setBusinessPhone(latest?.business_phone||last.data?.business_phone||profile.data?.public_phone||'');
  setVatNumber(latest?.vat_number||last.data?.vat_number||'');
  setLoading(false);
 })().catch(e=>{if(alive){setLoading(false);Alert.alert('Quote error',String(e))}});
 return()=>{alive=false};},[]);
 // Keep customer approvals and learned prices synchronised without resetting an open quote.
 useEffect(()=>{
  if(!uid)return;
  return watchWorkspace(uid,async(isActive)=>{
   // A read started before our mutation can arrive afterwards. Give it one
   // fresh pass so a concurrent customer decision is not dropped with it.
   for(let pass=0;pass<2;pass++){
    const epoch=documentEpoch.current;
    const [q,p,i]=await Promise.all([
     supabase.from('trade_quotes').select('*').eq('tradesperson_id',uid).order('created_at',{ascending:false}).limit(100),
     supabase.from('trade_customer_proposals').select(quoteDeliveryFields).eq('tradesperson_id',uid),
     supabase.from('trade_invoices').select('id,quote_id,items,created_at,status').eq('tradesperson_id',uid).order('created_at',{ascending:false}).limit(100)
    ]);
    if(!isActive())return;
    if(documentEpoch.current!==epoch)continue;
    if(!q.error)setQuotes((q.data||[]) as Quote[]);
    if(!p.error)setDeliveries((p.data||[]) as QuoteDelivery[]);
    if(!q.error&&!i.error)setWorkHistory([...(q.data||[]),...(i.data||[])]);
    return;
   }
  });
 },[uid]);
 const newQuote=()=>{
  setEditingQuoteId(null);
  setCustomerId(null);setCustomerName('');setCustomerEmail('');setCustomerPhone('');setCustomerAddress('');
  setTitle('');setDescription('');setNotes('');setQuoteDate(day(new Date()));setValidUntil(addDays(30));
  setStage('overview');setShowBusiness(false);setIncluded('');setExcluded('');setDuration('');
  setDeposit('0');setExtras([]);setEstimateCost('');setTargetMargin('30');
  setLines([{kind:'labour',description:'',quantity:'1',unit_price:'',unit:'job'}]);setVatRate(0);
  setSelectedId(null);setScreen('new');
 };
 // A Business Suite scope opens a NEW editable quote, never overwriting an
 // existing issued quote or silently sending a document to the customer.
 useEffect(()=>{
  if(loading||!initialDraft)return;
  newQuote();
  setTitle(initialDraft.title);
  setDescription(initialDraft.included!==undefined
   ?(initialDraft.assumptions?'Customer to confirm: '+initialDraft.assumptions:'')
   :initialDraft.scope);
  setIncluded(initialDraft.included??initialDraft.scope);
  setExcluded(initialDraft.excluded??'');
  const lineItems:DraftLine[]=[];
  if(initialDraft.labour>0)lineItems.push({
   kind:'labour',description:'Labour',quantity:'1',
   unit_price:String(initialDraft.labour),unit:'job'
  });
  if(initialDraft.materials>0)lineItems.push({
   kind:'material',description:'Materials incl. estimated markup',
   quantity:'1',unit_price:String(quoteMaterialsPence(initialDraft.materials,initialDraft.markup)/100),
   unit:'item'
  });
  if(lineItems.length)setLines(lineItems);
 },[loading,initialDraft]);
 // A blank shortcut never overwrites an existing Business Suite draft.
 useEffect(()=>{
  if(!initialCreate||loading||!uid||handledCreate.current)return;
  handledCreate.current=true;
  if(!initialDraft&&screen==='list')newQuote();
  if(!initialDraft&&screen==='list'&&jobTarget){setTitle(jobTarget.title.slice(0,160));void supabase.rpc('tradarr_quote_job_context',{p_job:jobTarget.id,p_source:jobTarget.kind}).then(({data,error})=>{if(error||!data){Alert.alert('Could not load linked job',error?.message||'Return to the offer and retry.');return;}setLinkedContext(data);setCustomerId(null);setCustomerName(data.customer_name);setCustomerAddress(data.customer_address);setDescription(data.issue);setIncluded(data.issue);});}
  onCreateOpened?.();
 },[initialCreate,loading,uid,initialDraft,screen,jobTarget]);
 const reviseQuote=(doc:Quote)=>{
   const canEditDraft=doc.status==='draft'&&!deliveries.some(p=>p.quote_id===doc.id);
   setEditingQuoteId(canEditDraft?doc.id:null);
   // A customer-facing quotation is an issued snapshot. Create a new numbered proposal,
   // preserving the original for records rather than silently overwriting it.
   setBusinessName(doc.business_name);setBusinessAddress(doc.business_address);
   setBusinessEmail(doc.business_email||'');setBusinessPhone(doc.business_phone||'');setVatNumber(doc.vat_number||'');
   setCustomerId(doc.customer_id);setCustomerName(doc.customer_name);setCustomerAddress(doc.customer_address);
   setCustomerEmail(doc.customer_email||'');setCustomerPhone(doc.customer_phone||'');
   setTitle(doc.title);setDescription(doc.description||'');setNotes(doc.notes||'');
   setIncluded(doc.scope_included||'');setExcluded(doc.scope_excluded||'');
   setDuration(doc.estimated_duration||'');setDeposit(String(doc.deposit_percent||0));
   setExtras((doc.optional_extras||[]).map(e=>({name:e.name,price:String(e.price)})));
   setEstimateCost(doc.estimated_cost==null?'':String(doc.estimated_cost));
   setTargetMargin(String(doc.target_margin??30));
   setVatRate(doc.vat_rate);setQuoteDate(day(new Date()));setValidUntil(addDays(30));
   setLines((doc.items||[]).map(line=>({kind:line.kind,description:line.description,
     quantity:String(line.quantity),unit_price:String(line.unit_price),unit:line.unit==='each'?'item':line.unit||'item'})));
   setShowBusiness(false);setSelectedId(null);setStage('overview');setScreen('new');
   if(canEditDraft)return;
   Alert.alert('Creating a revised proposal','A new quote number will be issued when you save. The original quotation stays in your records. Review the quantities and units before sharing.');
 };
 const chooseCustomer=(c:Customer|null)=>{
  setCustomerId(c?.id||null);
  if(c){setCustomerName(c.name);setCustomerAddress(c.address||'');setCustomerEmail(c.email||'');setCustomerPhone(c.phone||'');}
  setShowPicker(false);
 };
 const addSuggestedBundle=(items:WorkLine[])=>setLines(old=>[...old.filter(l=>l.description.trim()||l.unit_price.trim()),...items.map(line=>({kind:line.kind||'other',description:line.description,quantity:String(line.quantity),unit_price:String(line.unit_price),unit:line.unit||'item'}))]);
 const addSuggestedLine=(line:WorkLine)=>addSuggestedBundle([line]);
 const quoteSetup={businessName,businessAddress,businessEmail,businessPhone,vatNumber,customerName,customerAddress,
  customerEmail,customerPhone,title,description,notes,included,excluded,duration,deposit,extras,
  estimateCost,targetMargin,vatRate,lines};
 const applyQuoteSetup=(v:any)=>{
  if(!v||typeof v!=='object')return;
  setBusinessName(String(v.businessName||''));setBusinessAddress(String(v.businessAddress||''));
  setBusinessEmail(String(v.businessEmail||''));setBusinessPhone(String(v.businessPhone||''));
  setVatNumber(String(v.vatNumber||''));setCustomerName(String(v.customerName||''));
  setCustomerAddress(String(v.customerAddress||''));setCustomerEmail(String(v.customerEmail||''));
  setCustomerPhone(String(v.customerPhone||''));setTitle(String(v.title||''));setDescription(String(v.description||''));
  setNotes(String(v.notes||''));setIncluded(String(v.included||''));setExcluded(String(v.excluded||''));
  setDuration(String(v.duration||''));setDeposit(String(v.deposit||'0'));
  setExtras(Array.isArray(v.extras)?v.extras.slice(0,15):[]);
  setEstimateCost(String(v.estimateCost||''));setTargetMargin(String(v.targetMargin||'30'));
  setVatRate([0,5,20].includes(Number(v.vatRate))?Number(v.vatRate):0);
  if(Array.isArray(v.lines)&&v.lines.length)setLines(v.lines.slice(0,100).map((l:any)=>({
   kind:['labour','material','other'].includes(l.kind)?l.kind:'other',description:String(l.description||''),
   quantity:String(l.quantity||1),unit_price:String(l.unit_price??''),unit:String(l.unit||'item')})));
  setQuoteDate(day(new Date()));setValidUntil(addDays(30));setEditingQuoteId(null);setCustomerId(null);setStage('overview');
 };
 const addLine=(kind:Kind)=>{setLines(old=>[...old.filter(l=>l.description.trim()||l.unit_price.trim()),{kind,description:'',quantity:'1',unit_price:'',unit:kind==='labour'?'job':kind==='material'?'item':'job'}])};
 const choicesFor=(kind:Kind):string[]=>
   kind==='labour'?['job','hour','day','radiator','valve','room','visit','item']:
   kind==='material'?['item','radiator','valve','metre','box','pack','roll','set']:
   ['job','item','hour','visit'];
 const changeUnit=(index:number,unit:string)=>{
   setLines(old=>old.map((line,i)=>i===index?{...line,unit,quantity:unit==='job'?'1':line.quantity}:line));
 };
 const updateLine=(index:number,patch:Partial<DraftLine>)=>setLines(old=>old.map((l,i)=>i===index?{...l,...patch}:l));
 const saveQuote=async()=>{
  if(saving||!uid)return;
  if(!businessName.trim()||!businessAddress.trim()||!customerName.trim()||!customerAddress.trim()||!title.trim()){
   Alert.alert('Missing details','Business and customer names and addresses, plus a quote title, are required.');return;
  }
  if(!validDay(quoteDate)||!validDay(validUntil)||validUntil<quoteDate){
   Alert.alert('Check quote dates','Use YYYY-MM-DD, and set an expiry after the quote date.');return;
  }
  if(vatRate>0&&!vatNumber.trim()){Alert.alert('VAT number needed','Only VAT-registered businesses should charge VAT. Enter a VAT number or choose No VAT.');return;}
  const items=lines.map(l=>({kind:l.kind,description:l.description.trim(),quantity:documentQuantity(l.quantity)??0,unit_price:(documentPricePence(l.unit_price)??-100)/100,unit:l.unit}));
  if(!items.length||items.some(l=>!l.description||hasInvalidTradeQuantity(l.quantity,l.unit)||
   !Number.isFinite(l.unit_price)||l.unit_price<0||l.unit_price>1000000)||total<=0){
   Alert.alert('Check the quote lines','Add a description and valid price for each line. Fixed-price work must be 1 job. For several radiators or valves, choose the appropriate unit (e.g. 3 radiators).');return;
  }
  if(!documentTotalsFit(subtotal,vat,total)){Alert.alert('Quote total too large','Split large work into appropriately sized documents.');return;}
  if(documentPricePence(deposit.trim()||'0',10000)===null){
   Alert.alert('Check deposit','Enter a percentage between 0 and 100.');return;
  }
  if(estimateCost.trim()&&documentPricePence(estimateCost)===null){
   Alert.alert('Check estimated costs','Enter a valid non-negative cost estimate.');return;
  }
  if(documentPricePence(targetMargin,9000)===null){
   Alert.alert('Check target margin','Choose a target margin from 0 to 90%.');return;
  }
  if(extras.some(e=>!e.name.trim()||documentPricePence(e.price)===null)){
   Alert.alert('Check optional upgrades','Each upgrade needs a name and a valid extra price.');return;
  }
  setSaving(true);
  const payload={tradesperson_id:uid,quote_no:0,customer_id:customerId,
   business_name:businessName.trim(),business_address:businessAddress.trim(),business_email:businessEmail.trim()||null,
   business_phone:businessPhone.trim()||null,vat_number:vatRate?vatNumber.trim():null,
   customer_name:customerName.trim(),customer_address:customerAddress.trim(),customer_email:customerEmail.trim()||null,
   customer_phone:customerPhone.trim()||null,title:title.trim(),description:description.trim()||null,
   items,quote_date:quoteDate,valid_until:validUntil,vat_rate:vatRate,subtotal,vat_amount:vat,total,
   notes:notes.trim()||null,scope_included:included.trim()||null,scope_excluded:excluded.trim()||null,
   estimated_duration:duration.trim()||null,deposit_percent:documentPricePence(deposit.trim()||'0',10000)!/100,
   optional_extras:extras.map(x=>({name:x.name.trim(),price:documentPricePence(x.price)!/100})),
   estimated_cost:estimateCost.trim()?costPreview:null,target_margin:documentPricePence(targetMargin,9000)!/100,status:'draft' as const};
  const {data,error}=editingQuoteId?
    await supabase.from('trade_quotes').update(Object.fromEntries(Object.entries(payload).filter(([k])=>!['quote_no','tradesperson_id','status'].includes(k))))
     .eq('id',editingQuoteId).eq('tradesperson_id',uid).eq('status','draft').select('*').single():
    await supabase.from('trade_quotes').insert(payload).select('*').single();
  setSaving(false);
  if(error||!data){Alert.alert('Could not create quote',error?.message||'Please try again');return;}
  const doc=data as Quote;setQuotes(old=>editingQuoteId?old.map(x=>x.id===doc.id?doc:x):[doc,...old]);setEditingQuoteId(null);setSelectedId(doc.id);setScreen('preview');
 };
 const setStatus=async(q:Quote,status:Quote['status'])=>{
  if(prompt.current||writes.current.busy()||!((q.status==='draft'&&['sent','accepted'].includes(status))||(q.status==='sent'&&['accepted','declined'].includes(status))))return;
  const release=writes.current.start();if(!release)return;
  setSaving(true);
  const quoteRead=()=>quoteDeadline(()=>supabase.from('trade_quotes').select('*').eq('id',q.id).eq('tradesperson_id',uid).maybeSingle());
  const readDelivery=async()=>{
   const {data,error}=await quoteDeadline(()=>supabase.from('trade_customer_proposals').select(quoteDeliveryFields)
    .eq('quote_id',q.id).eq('tradesperson_id',uid).maybeSingle());
   if(error)throw Error('Could not check whether this quotation was delivered. Reconnect and retry.');
   if(data&&(data.quote_id!==q.id||data.tradesperson_id!==uid))throw Error('Quotation delivery could not be verified.');
   return data as QuoteDelivery|null;
  };
  const rememberDelivery=(delivery:QuoteDelivery)=>{
   if(mounted.current){documentEpoch.current++;setDeliveries(old=>[...old.filter(d=>d.quote_id!==q.id),delivery]);}
  };
  try{
   await signedTrade(q);
   const [delivery,latest]=await Promise.all([readDelivery(),quoteRead()]);
   if(!mounted.current||selectedRef.current!==q.id)return;
   if(delivery){
    rememberDelivery(delivery);
    if(!latest.error&&latest.data?.id===q.id&&latest.data.tradesperson_id===uid)setQuotes(old=>old.map(v=>v.id===q.id?latest.data as Quote:v));
    Alert.alert('Customer response required','This quotation was sent inside Tradarr. Its customer decision is authoritative.');return;
   }
   if(latest.error||!latest.data||latest.data.id!==q.id||latest.data.tradesperson_id!==uid||latest.data.status!==q.status)
    throw Error('This quotation changed on another device. Refresh before retrying.');
   const saved=await confirmedWrite<Quote>({
    write:()=>quoteDeadline(()=>supabase.from('trade_quotes').update({status,updated_at:new Date().toISOString()})
     .eq('id',q.id).eq('tradesperson_id',uid).eq('status',q.status).select('*').maybeSingle()),
    verify:quoteRead,matches:row=>!!row&&row.id===q.id&&row.tradesperson_id===uid&&row.status===status,
   });
   if(!mounted.current)return;
   documentEpoch.current++;setQuotes(old=>old.map(v=>v.id===q.id?saved:v));
   // If web delivery raced the manual update, display its real decision rather
   // than promising customer approval from a local status field.
   const racedDelivery=await readDelivery();
   if(racedDelivery){rememberDelivery(racedDelivery);Alert.alert('Quotation sent in Tradarr','Review the customer’s actual decision.');}
  }catch(e:any){if(mounted.current)Alert.alert('Could not update quote',e?.message||'Reconnect and retry.');}
  finally{release();if(mounted.current)setSaving(false);}
 };
 const share=async(q:Quote)=>{
  if(sharing)return;setSharing(true);
  try{
   const markup=makeQuoteHtml(q);
   if(Platform.OS==='web')await Print.printAsync({html:markup});
   else{
    const file=await Print.printToFileAsync({html:markup});
    if(await Sharing.isAvailableAsync())await Sharing.shareAsync(file.uri,{mimeType:'application/pdf',UTI:'com.adobe.pdf',dialogTitle:'Share '+quoteNo(q.quote_no)});
    else await Print.printAsync({html:markup});
   }
  }catch(e){Alert.alert('Unable to share quote',String(e))}
  finally{setSharing(false)}
 };
 const signedTrade=async(q:Quote)=>{
  const {data,error}=await quoteDeadline(()=>supabase.auth.getUser());
  if(error||!mounted.current||!uid||data?.user?.id!==uid||q.tradesperson_id!==uid)throw new Error('Sign in as the quote owner before continuing.');
 };
 const convert=async(q:Quote)=>{
  if(writes.current.busy()||prompt.current)return;
  const delivery=deliveries.find(d=>d.quote_id===q.id);
  if(!q.invoice_id&&delivery&&delivery.decision!=='accepted'){
   Alert.alert('Customer approval required',delivery.decision==='pending'
     ?'The customer must accept this quotation inside Tradarr before it can be invoiced.'
     :'This quotation was not accepted. Prepare a revised quote instead.');
   return;
  }
  if(!q.invoice_id&&q.status==='declined'){
   Alert.alert('Quote declined','A declined quotation cannot become an invoice.');return;
  }
  const release=writes.current.start();if(!release)return;
  setConverting(true);
  try{
   await signedTrade(q);
   if(!mounted.current||selectedRef.current!==q.id)return;
   let invoiceId=documentUuid(q.invoice_id)?q.invoice_id:null;
   let reason:string|undefined;
   if(!invoiceId){
    try{
     const {data,error}=await quoteDeadline(()=>supabase.rpc('tradarr_convert_quote_to_invoice',{p_quote_id:q.id}));
     if(!error&&documentUuid(data))invoiceId=String(data);
     else reason=error?.message;
    }catch{ /* A dropped acknowledgement can still leave an exact linked invoice. */ }
    if(!invoiceId){
     const {data,error}=await quoteDeadline(()=>supabase.from('trade_invoices').select('id,quote_id,tradesperson_id')
      .eq('quote_id',q.id).eq('tradesperson_id',uid).maybeSingle());
     if(!error&&documentUuid(data?.id)&&data?.quote_id===q.id&&data.tradesperson_id===uid)invoiceId=data.id;
    }
   }
   if(!invoiceId)throw new Error(reason||'Invoice creation was not confirmed. Refresh before retrying.');
   if(!mounted.current)return;
   documentEpoch.current++;
   setQuotes(old=>old.map(v=>v.id===q.id?{...v,invoice_id:invoiceId,status:'converted'}:v));
   if(selectedRef.current===q.id)onInvoiceCreated(invoiceId);
  }catch(e:any){if(mounted.current)Alert.alert('Could not confirm invoice',e?.message||'Refresh before retrying.');}
  finally{release();if(mounted.current)setConverting(false);}
 };
 const createMaterials=async(q:Quote)=>{
  if(creatingKit)return;
  const materials=(q.items||[]).filter(i=>i.kind==='material');
  if(!materials.length){Alert.alert('No material items','Add materials to the quote before making a job shopping list.');return;}
  setCreatingKit(true);
  try{
    const existing=await supabase.from('trade_material_kits').select('id').eq('source_quote_id',q.id).eq('tradesperson_id',uid).maybeSingle();
    if(existing.data?.id){onMaterialsCreated(existing.data.id);return;}
    const checklist=materials.map((i,index)=>({
      id:'quote-'+q.id.slice(0,8)+'-'+index,name:i.description,
      qty:Number(i.quantity),unit:i.unit||'each',unit_cost:0,merchant:'',done:false
    }));
    const {data,error}=await supabase.from('trade_material_kits').insert({
      tradesperson_id:uid,source_quote_id:q.id,name:q.title,job_address:q.customer_address,items:checklist
    }).select('id').single();
    if(error||!data){
      const retry=await supabase.from('trade_material_kits').select('id').eq('source_quote_id',q.id).eq('tradesperson_id',uid).maybeSingle();
      if(retry.data?.id){onMaterialsCreated(retry.data.id);return;}
      throw new Error(error?.message||'Could not save checklist.');
    }
    onMaterialsCreated(data.id);
  }catch(e){Alert.alert('Materials checklist',String(e))}
  finally{setCreatingKit(false);}
 };
 const followUp=async(q:Quote)=>{
   try{await Share.share({message:
    'Hi '+q.customer_name+', just checking whether you had any questions about the proposal for '+q.title+
    ' ('+quoteNo(q.quote_no)+'). The quote is valid until '+q.valid_until+
    '. Happy to discuss the scope or any optional upgrades. Thanks!'
   });}catch(e){Alert.alert('Could not share message',String(e))}
 };
 const sendInsideApp=(q:Quote,job:AppJobRecipient)=>{
  if(writes.current.busy()||prompt.current)return;
  prompt.current=true;
  let open=true;
  const dismiss=()=>{if(!open)return false;open=false;prompt.current=false;return true;};
  Alert.alert('Send quote to this customer?',
    'Tradarr will send quote '+quoteNo(q.quote_no)+' ('+money(q.total)+') to the customer on the selected job: '+job.issue+
    '. Check that the name and scope match. This will not take a payment.',
    [{text:'Cancel',style:'cancel',onPress:dismiss},{text:'Send in Tradarr',onPress:async()=>{
      if(!dismiss()||!mounted.current||selectedRef.current!==q.id)return;
      const release=writes.current.start();if(!release)return;
      setSendingToApp(true);
      try{
       await signedTrade(q);
       if(!mounted.current||selectedRef.current!==q.id)return;
       const {data:recipient,error:recipientError}=await quoteDeadline(()=>supabase.rpc('tradarr_quote_job_context',{p_job:job.id,p_source:job.job_kind}));
       if(recipientError||recipient?.id!==job.id||recipient.customer_id!==job.customer_id)throw Error('This job is no longer available for quotation.');
       const payload={quote_id:q.id,tradesperson_id:uid,customer_id:job.customer_id,
        job_id:job.job_kind==='job'?job.id:null,urgent_request_id:job.job_kind==='urgent'?job.id:null};
       const matches=(row:QuoteDelivery|null)=>Boolean(row?.id&&Object.entries(payload).every(([k,v])=>row[k as keyof QuoteDelivery]===v));
       const find=async()=>{
        const {data,error}=await quoteDeadline(()=>supabase.from('trade_customer_proposals').select(quoteDeliveryFields)
         .eq('quote_id',q.id).eq('tradesperson_id',uid).maybeSingle());
        if(error)throw new Error('Could not check whether this quotation was delivered.');
        return data as QuoteDelivery|null;
       };
       let row=await find();
       if(!mounted.current||selectedRef.current!==q.id)return;
       if(!row){
        const {data:latest,error:quoteError}=await quoteDeadline(()=>supabase.from('trade_quotes').select('id,tradesperson_id,status')
         .eq('id',q.id).eq('tradesperson_id',uid).maybeSingle());
        if(quoteError||latest?.id!==q.id||latest.tradesperson_id!==uid||!['draft','sent'].includes(latest.status))
         throw new Error('Only an available draft or shared quote can be sent to a job.');
        if(!mounted.current||selectedRef.current!==q.id)return;
        try{
         const saved=await quoteDeadline(()=>supabase.rpc('tradarr_attach_job_quote',{p_quote:q.id,p_job:job.id,p_source:job.job_kind}));
         if(saved.error)throw saved.error;
         row=await find();
        }catch{ /* Another device or the first attempt may already have delivered it. */ }
        if(!row)row=await find();
       }
       if(!row||!matches(row))throw new Error(row?'This quotation is already linked to another job.':'Delivery not confirmed. Refresh before trying again.');
       if(!mounted.current)return;
       documentEpoch.current++;
       const receipt=row;
       setDeliveries(old=>{const prior=old.find(v=>v.quote_id===q.id);
        return prior?.decision!=='pending'&&prior&&receipt.decision==='pending'?old:[receipt,...old.filter(v=>v.quote_id!==q.id)];});
       // The database trigger records delivery and a customer's response. Never
       // follow the insert with a separate "sent" write that could undo an approval.
       setQuotes(old=>old.map(v=>v.id!==q.id||['converted','accepted','declined'].includes(v.status)?v:
        {...v,status:receipt.decision==='accepted'?'accepted':receipt.decision==='declined'?'declined':'sent'}));
       if(selectedRef.current===q.id){setScreen('preview');Alert.alert('Delivered','The customer can review the quotation in their Quote Centre.');}
      }catch(error:any){if(mounted.current)Alert.alert('Could not confirm delivery',error?.message||'Refresh and try again.');}
      finally{release();if(mounted.current)setSendingToApp(false);}
    }}],{cancelable:true,onDismiss:dismiss});
 };
 const back=()=>screen==='list'?goBack():screen==='draftPreview'?setScreen('new'):screen==='send'?setScreen('preview'):screen==='new'&&stage!=='overview'?setStage(stage==='terms'?'pricing':stage==='pricing'?'scope':'overview'):setScreen('list');
 const swipeStages=['scope','pricing','terms'] as const;
 useSwipeActions(saving||creatingKit||sendingToApp?{}:{
  back:()=>{if(screen==='new'&&stage==='overview'){Alert.alert('Leave quotation?','Unsaved changes may be lost.',[{text:'Keep editing',style:'cancel'},{text:'Leave',style:'destructive',onPress:back}]);return;}
   if(screen==='new'&&stage!=='overview'){const i=swipeStages.indexOf(stage);setStage(i>0?swipeStages[i-1]:'overview');return;}back();},
  forward:screen==='new'?()=>{if(stage==='overview')setStage('scope');else{const i=swipeStages.indexOf(stage);if(i<2)setStage(swipeStages[i+1]);}}:undefined
 },20,screen==='preview'||screen==='draftPreview');
 const sectionFooter=<View style={{backgroundColor:'#FFFFFF',borderRadius:30,marginHorizontal:12,marginBottom:9,padding:9,flexDirection:'row',alignItems:'center',gap:8}}><View style={{flex:1,minWidth:0,paddingLeft:5}}><Text style={{fontSize:10,fontWeight:'600',color:C.muted,letterSpacing:.6}}>RUNNING TOTAL</Text><Text style={{fontSize:19,fontWeight:'600',color:C.ink}}>{money(total)}</Text></View><MotionPressable accessibilityRole="button" accessibilityLabel="Preview quotation" onPress={()=>setScreen('draftPreview')} style={{width:40,height:40,borderRadius:20,backgroundColor:'#EFF3F1',alignItems:'center',justifyContent:'center'}}><Eye size={18} color={C.teal}/></MotionPressable><MotionPressable accessibilityRole="button" disabled={saving} onPress={()=>{if(stage==='terms'){void saveQuote();return;}setStage(stage==='overview'?'scope':stage==='scope'?'pricing':'terms')}} style={{minHeight:44,borderRadius:25,backgroundColor:C.darkTeal,paddingHorizontal:14,flexDirection:'row',alignItems:'center',gap:6,opacity:saving ? .5 : 1}}><Text style={{color:'white',fontSize:13,fontWeight:'600'}}>{stage==='overview'?'Next: Work':stage==='scope'?'Next: Price':stage==='pricing'?'Next: Send':saving?'Saving…':'Save quote'}</Text><ArrowRight size={16} color="white"/></MotionPressable></View>;
 return <View style={s.root}>
  <View style={s.header}><MotionPressable style={s.back} onPress={back}><ArrowLeft size={23} color={C.ink}/></MotionPressable>
   <View style={{flex:1}}><Text style={s.eyebrow}>BUSINESS TOOLS</Text>
    <Text style={s.title}>{screen==='new'?(editingQuoteId?'Edit quote draft':'Plan the work'):screen==='draftPreview'?'Preview quotation':screen==='preview'?'Customer proposal':screen==='send'?'Attach quote to job':'Quotes'}</Text></View>
   {screen==='new'?<Text style={{fontSize:12,color:C.muted,fontWeight:'600'}}>Step {stage==='overview'?1:stage==='scope'?2:stage==='pricing'?3:4}/4</Text>:null}
   {screen==='list'?<MotionPressable style={s.add} onPress={newQuote}><Plus size={19} color="#FFFFFF"/><Text style={s.addText}>New</Text></MotionPressable>:null}
  </View>
  {loading?<ActivityIndicator style={{marginTop:50}} color={C.teal} size="large"/>:
   screen==='list'?<ScrollView contentContainerStyle={s.page}>
    <View style={s.workspaceHero}>
     <View style={s.workspaceKicker}><FileText size={17} color={C.coralText}/><Text style={s.workspaceLabel}>QUOTE PIPELINE</Text></View>
     <Text style={s.workspaceTitle}>Show the work behind the price</Text>
     <Text style={s.workspaceCopy}>Set out the scope, price labour and parts, and offer extras without changing the base quote.</Text>
     <MotionPressable style={s.primary} onPress={newQuote} accessibilityRole="button"><Plus size={20} color="#FFFFFF"/><Text style={s.primaryText}>Plan a new job</Text><ChevronRight size={19} color="#FFFFFF"/></MotionPressable>
    </View>
    <Text style={s.section}>Decisions at a glance</Text>
    <View style={s.pipelineRow}>
       <View style={s.pipelineCard}><Text style={s.pipelineLabel}>Awaiting decision</Text>
         <Text style={s.pipelineValue}>{awaitingQuotes.length}</Text>
         <Text style={s.pipelineHint}>{money(valueAwaiting)} quoted</Text></View>
       <View style={s.pipelineCard}><Text style={s.pipelineLabel}>Won / approved</Text>
         <Text style={s.pipelineValue}>{wonQuotes.length}</Text>
         <Text style={s.pipelineHint}>Includes manually accepted quotes</Text></View>
     </View>
     <Text style={s.section}>Your proposals</Text>
     <View style={s.pills}>
       <Pill name={'All · '+quotes.length} selected={listFilter==='all'} onPress={()=>setListFilter('all')}/>
       <Pill name={'Awaiting · '+awaitingQuotes.length} selected={listFilter==='awaiting'} onPress={()=>setListFilter('awaiting')}/>
       <Pill name={'Won · '+wonQuotes.length} selected={listFilter==='won'} onPress={()=>setListFilter('won')}/>
     </View>
    {displayedQuotes.length?displayedQuotes.map(q=><View key={q.id} style={s.quoteCard}>
     <MotionPressable onPress={()=>{setSelectedId(q.id);setScreen('preview')}} style={s.quoteTop}>
      <View style={{flex:1}}><Text style={s.quoteNo}>{quoteNo(q.quote_no)}</Text><Text style={s.quoteName}>{q.customer_name}</Text>
       <Text style={s.small}>{q.title} · Valid to {q.valid_until}</Text></View>
      <View style={{alignItems:'flex-end',gap:8}}><Text style={s.amount}>{money(q.total)}</Text><Text style={s.status}>{statusName(q.status,deliveries.find(d=>d.quote_id===q.id))}</Text></View>
     </MotionPressable>
     <View style={s.quoteActions}><MotionPressable onPress={()=>{setSelectedId(q.id);setScreen('preview')}} style={s.action}>
      <FileText size={17} color={C.teal}/><Text style={s.actionText}>View</Text></MotionPressable>
      <MotionPressable onPress={()=>share(q)} style={s.action}><Share2 size={17} color={C.teal}/><Text style={s.actionText}>Share PDF</Text></MotionPressable>
       {q.status==='sent'?<MotionPressable onPress={()=>followUp(q)} style={s.action}><Send size={16} color={C.teal}/><Text style={s.actionText}>Follow up</Text></MotionPressable>:null}
     </View>
    </View>):<View style={s.empty}><FileText size={35} color={C.teal}/><Text style={s.emptyTitle}>No quotes yet</Text>
     <Text style={s.intro}>{listFilter==='all'?'Start with your next repair or installation proposal.':'No proposals in this category yet.'}</Text></View>}
   </ScrollView>:
   screen==='draftPreview'?<View style={s.previewRoot}>
  <DocumentPreviewRegion kind="summary" style={s.previewInfo}><View style={{flex:1}}><Text style={s.quoteNo}>DRAFT · NOT SAVED</Text>
    <Text style={s.quoteName}>{customerName||'Customer name'}</Text></View><Text style={s.amount}>{money(total)}</Text>
  </DocumentPreviewRegion>
  <View style={s.previewPaper}><WebView source={{html:makeQuoteHtml(draftQuote)}} originWhitelist={['*']}
   javaScriptEnabled={false} style={{flex:1,backgroundColor:'#FFFFFF'}}/></View>
  <DocumentPreviewRegion kind="actions" style={s.previewBottom}>
   <MotionPressable style={s.primary} onPress={()=>{void saveQuote()}} disabled={saving} accessibilityRole="button" accessibilityLabel="Save quotation draft">
    {saving?<ActivityIndicator color="#FFFFFF"/>:<Check size={19} color="#FFFFFF"/>}
    <Text style={s.primaryText}>{saving?'Saving…':'Save quotation draft'}</Text>
   </MotionPressable>
   <MotionPressable style={s.partsAction} onPress={()=>setScreen('new')} accessibilityRole="button">
    <ArrowLeft size={18} color={C.teal}/><Text style={s.partsActionText}>Back to editing</Text>
   </MotionPressable>
   <Text style={s.previewHint}>Preview only. Nothing has been saved or sent. Private cost estimates and margins are not shown in the PDF.</Text>
  </DocumentPreviewRegion>
 </View>:
 screen==='send'&&selected?<ScrollView contentContainerStyle={s.page}>
    <View style={s.stepBanner}><Text style={s.stepSmall}>SHARE INSIDE TRADARR</Text>
      <Text style={s.stepTitle}>Choose the correct job</Text>
      <Text style={s.stepDesc}>Attach your quote to the job. Live offers can receive a quotation before the job is accepted.</Text>
    </View>
    <View style={s.projectSummary}><Text style={s.projectSummaryTitle}>{selected.title}</Text>
      <Text style={s.projectSummarySub}>{quoteNo(selected.quote_no)} · {money(selected.total)} · Prepared for {selected.customer_name}</Text>
    </View>
    <Text style={s.section}>Linked Tradarr job</Text>
    {eligibleRecipients.length?eligibleRecipients.map(job=><MotionPressable key={job.job_kind+job.id}
       onPress={()=>{void sendInsideApp(selected,job)}} disabled={sendingToApp}
       style={s.sendJobCard} accessibilityRole="button" accessibilityLabel={'Send to '+job.issue}>
       <View style={{flex:1}}><Text style={s.sendJobTitle}>{job.issue}</Text>
       <Text style={s.sendJobMeta}>{job.trade} · {job.job_kind==='urgent'?'Urgent call-out':'Scheduled job'} · {job.status}</Text></View>
       {sendingToApp?<ActivityIndicator color={C.teal}/>:<ChevronRight size={20} color={C.teal}/>}
    </MotionPressable>):
      <View style={s.card}><Text style={s.sectionSub}>{jobTarget?'The linked job is unavailable. Return to the offer and retry.':'No accepted app jobs are linked to this tradesperson account yet. You can still share this PDF externally.'}</Text></View>}
    <Text style={s.helper}>Only select a job belonging to the customer this proposal was prepared for. Sending creates a read-only customer-facing snapshot; your estimated costs and margin are not shared.</Text>
   </ScrollView>:
   screen==='preview'&&selected?<View style={s.previewRoot}>
    <DocumentPreviewRegion kind="summary" style={s.previewInfo}><View style={{flex:1}}><Text style={s.quoteNo}>{quoteNo(selected.quote_no)} · {statusName(selected.status,selectedDelivery)}</Text>
      <Text style={s.quoteName}>{selected.customer_name}</Text></View><Text style={s.amount}>{money(selected.total)}</Text></DocumentPreviewRegion>
    <View style={s.previewPaper}><WebView source={{html:makeQuoteHtml(selected)}} originWhitelist={['*']}
      javaScriptEnabled={false} style={{flex:1,backgroundColor:'#FFFFFF'}}/></View>
    <DocumentPreviewRegion kind="actions" style={s.previewBottom}>
      {selectedDelivery?<View style={s.deliveryStatus}>
        <Text style={s.deliveryStatusTitle}>Sent in Tradarr · {selectedDelivery.decision==='pending'?'Awaiting customer decision':
          selectedDelivery.decision==='accepted'?'Customer accepted':
          selectedDelivery.decision==='declined'?'Customer declined':'Changes requested'}</Text>
        {selectedDelivery.job_id||selectedDelivery.urgent_request_id?
         <Text style={s.deliveryStatusText}>Linked to {selectedDelivery.job_id?'scheduled job':'urgent job'} · {appJobs.find(j=>j.id===(selectedDelivery.job_id||selectedDelivery.urgent_request_id))?.issue||'Tradarr work'}</Text>:null}
        {selectedDelivery.feedback?<Text style={s.deliveryStatusText}>Customer message: {selectedDelivery.feedback}</Text>:null}
      </View>:['draft','sent'].includes(selected.status)?<MotionPressable style={s.sendInApp} onPress={()=>jobTarget&&linkedContext?sendInsideApp(selected,linkedContext):setScreen('send')} accessibilityRole="button">
        <Send color="#FFFFFF" size={18}/><Text style={s.sendInAppText}>Send inside Tradarr</Text><ChevronRight size={19} color="#FFFFFF"/>
      </MotionPressable>:null}
      <MotionPressable style={s.primary} onPress={()=>share(selected)} disabled={sharing}><Share2 size={19} color="#FFFFFF"/>
        <Text style={s.primaryText}>{sharing?'Preparing PDF…':'Share quote PDF'}</Text></MotionPressable>
      <View style={s.statusRow}>
        {!selectedDelivery&&selected.status==='draft'?<MotionPressable style={s.action} disabled={saving} onPress={()=>setStatus(selected,'sent')}><Check size={16} color={C.teal}/><Text style={s.actionText}>Mark sent</Text></MotionPressable>:null}
        {!selectedDelivery&&(selected.status==='sent'||selected.status==='draft')?<MotionPressable style={s.action} disabled={saving} onPress={()=>setStatus(selected,'accepted')}>
         <Check size={16} color={C.teal}/><Text style={s.actionText}>Mark accepted</Text></MotionPressable>:null}
        {!selectedDelivery&&selected.status==='sent'?<MotionPressable style={s.action} disabled={saving} onPress={()=>setStatus(selected,'declined')}>
         <Text style={s.actionText}>Mark declined</Text></MotionPressable>:null}
      </View>
      {selected.status!=='declined'&&(!selectedDelivery||selectedDelivery.decision==='accepted'||!!selected.invoice_id)?
       <MotionPressable style={s.convert} onPress={()=>{void convert(selected)}} disabled={converting}>
       {converting?<ActivityIndicator color={C.teal}/>:<Text style={s.convertText}>{selected.invoice_id?'View linked invoice':'Convert to invoice'}</Text>}
       <ChevronRight size={19} color={C.teal}/></MotionPressable>:null}
      <MotionPressable style={s.partsAction} onPress={()=>reviseQuote(selected)} accessibilityRole="button"
          accessibilityLabel="Create corrected version of this proposal">
         <FileText size={16} color={C.teal}/><Text style={s.partsActionText}>Create a corrected version</Text>
         <ChevronRight size={18} color={C.teal}/>
       </MotionPressable>
       {selected.items.some(i=>i.kind==='material')?<MotionPressable style={s.partsAction} onPress={()=>createMaterials(selected)}
         disabled={creatingKit} accessibilityRole="button" accessibilityLabel="Make a shopping list from quoted materials">
          {creatingKit?<ActivityIndicator color={C.teal}/>:<Plus size={18} color={C.teal}/>}
          <Text style={s.partsActionText}>Make shopping list from this quote</Text><ChevronRight size={18} color={C.teal}/>
        </MotionPressable>:null}
       {selected.status==='sent'?<MotionPressable style={s.partsAction} onPress={()=>followUp(selected)}>
         <Send size={16} color={C.teal}/><Text style={s.partsActionText}>Prepare follow-up message</Text></MotionPressable>:null}
       <Text style={s.previewHint}>In-app decisions update automatically. If you share a PDF separately, only mark it accepted once the customer has agreed.</Text>
    </DocumentPreviewRegion>
   </View>:<View style={{flex:1}}><ScrollView ref={scrollRef} style={{flex:1}}
     contentContainerStyle={[s.page,{paddingBottom:inlineFooter?22:125}]}
     automaticallyAdjustKeyboardInsets={Platform.OS==='ios'}
     keyboardDismissMode={Platform.OS==='ios'?'interactive':'on-drag'}
     keyboardShouldPersistTaps="handled">
    <View style={{flexDirection:'row',alignItems:'center',backgroundColor:'white',borderRadius:25,paddingHorizontal:8,paddingVertical:8,marginBottom:12,gap:4}}>{(['overview','scope','pricing','terms'] as const).map((step,i)=><MotionPressable key={step} accessibilityRole="button" accessibilityState={{selected:stage===step}} onPress={()=>setStage(step)} style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,minHeight:32}}><View style={{width:23,height:23,borderRadius:12,backgroundColor:stage===step?C.darkTeal:'#EFF3F1',alignItems:'center',justifyContent:'center'}}><Text style={{fontSize:11,fontWeight:'600',color:stage===step?'white':C.muted}}>{i+1}</Text></View><Text style={{fontSize:11,fontWeight:stage===step?'600':'500',color:stage===step?C.ink:C.muted}}>{['Customer','Work','Price','Send'][i]}</Text></MotionPressable>)}</View>
    {stage==='overview'?<View style={[s.card,{padding:13,borderRadius:19}]}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6,marginBottom:12}}><Text style={{fontSize:17,fontWeight:'600',color:C.ink}}>Who's it for?</Text><MotionPressable accessibilityRole="button" onPress={()=>setShowPicker(x=>!x)} style={{flexDirection:'row',alignItems:'center',gap:4}}><Users size={14} color={C.teal}/><Text style={{fontSize:12,fontWeight:'600',color:C.teal}}>Customer book ›</Text></MotionPressable></View>
     <View style={{flexDirection:'row',justifyContent:'space-between',gap:5,marginBottom:15}}>{customers.slice(0,4).map((x,i)=><MotionPressable key={x.id} onPress={()=>chooseCustomer(x)} style={{flex:1,alignItems:'center',gap:5}}><View style={{width:40,height:40,borderRadius:20,backgroundColor:customerId===x.id?'#C8E9D7':['#F7E1D7','#E4EBEF','#E1EFE6','#F5E6D6'][i],alignItems:'center',justifyContent:'center',borderWidth:customerId===x.id?1:0,borderColor:C.teal}}><Text style={{fontWeight:'600',color:C.teal}}>{x.name.split(' ').slice(0,2).map(v=>v[0]).join('').toUpperCase()}</Text></View><Text numberOfLines={1} style={{fontSize:10,color:C.ink}}>{x.name.split(' ')[0]}</Text></MotionPressable>)}<MotionPressable accessibilityRole="button" onPress={()=>{chooseCustomer(null);setCustomerName('');setCustomerAddress('');setCustomerEmail('');setCustomerPhone('')}} style={{flex:1,alignItems:'center',gap:5}}><View style={{width:40,height:40,borderRadius:20,borderWidth:1,borderStyle:'dashed',borderColor:'#CFDBD5',alignItems:'center',justifyContent:'center'}}><Plus size={19} color={C.teal}/></View><Text style={{fontSize:10,color:C.ink}}>New</Text></MotionPressable></View>
     {showPicker?<View style={s.options}>{customers.map(x=><MotionPressable key={x.id} onPress={()=>chooseCustomer(x)} style={s.option}><Text style={s.optionText}>{x.name}</Text></MotionPressable>)}</View>:null}
     <Field name="Customer name *" value={customerName} change={setCustomerName} placeholder="e.g. Sarah Williams"/>
     <Field name="Job address *" value={customerAddress} change={setCustomerAddress} placeholder="Street, town, postcode"/>
     <View style={s.two}><View style={{flex:1}}><Field name="Email" value={customerEmail} change={setCustomerEmail} placeholder="Optional"/></View><View style={{flex:1}}><Field name="Phone" value={customerPhone} change={setCustomerPhone} placeholder="Optional"/></View></View>
    </View>:stage==='scope'?<>
      <Text style={s.section}>The job at a glance</Text>
      <View style={s.card}>
        <Field name="Project title *" value={title} change={setTitle} placeholder="e.g. Replace and balance 3 radiators"/>
        <Field name="What does the customer need?" value={description} change={setDescription} multi
          placeholder="Brief description of the problem or installation"/>
        <View style={s.scopeHelper}><Text style={s.scopeHelperTitle}>Make the scope unmistakable</Text>
          <Text style={s.scopeHelperText}>The customer should know exactly what they're agreeing to. These details appear on the proposal, not just your app.</Text></View>
        <Field name="What's included in the price?" value={included} change={setIncluded} multi
          placeholder="e.g. Isolate heating, replace valves, refill and test the system"/>

        <Field name="Estimated time on site" value={duration} change={setDuration} onFocus={bringBottomIntoView}
          placeholder="e.g. 2 days, subject to access"/>
      </View>
    </>:stage==='pricing'?<>
      <View style={s.projectSummary}><Text style={s.projectSummaryTitle}>{title}</Text>
        <Text style={s.projectSummarySub}>For {customerName} · {customerAddress}</Text>
        <MotionPressable onPress={()=>setStage('scope')} style={s.editScope}><Text style={s.editScopeText}>Edit scope</Text><ChevronRight size={16} color={C.teal}/></MotionPressable>
      </View>
      <Text style={s.section}>Build the job price</Text>
      <Text style={s.sectionSub}>Price each labour task and part separately. Only this breakdown goes into the final quote and later invoice.</Text>
    <SavedWorkLibrary ownerId={uid} history={workHistory} onAdd={addSuggestedLine} onAddBundle={addSuggestedBundle}/>
    <View style={s.sectionRow}><Text style={s.section}>Labour & materials</Text></View>
    <View style={s.twoButtons}><MotionPressable style={s.addLine} onPress={()=>addLine('labour')}><Plus size={16} color={C.teal}/><Text style={s.addLineText}>Add labour</Text></MotionPressable>
     <MotionPressable style={s.addLine} onPress={()=>addLine('material')}><Plus size={16} color={C.teal}/><Text style={s.addLineText}>Add material</Text></MotionPressable></View>
    {lines.map((v,i)=><View style={s.card} key={i}>
     <View style={s.sectionRow}><Text style={s.lineTitle}>{label(v.kind)} · {lines.slice(0,i+1).filter(x=>x.kind===v.kind).length}</Text>
      {lines.length>1?<MotionPressable onPress={()=>setLines(old=>old.filter((_,j)=>j!==i))}><Trash2 size={18} color={C.coralDark}/></MotionPressable>:null}</View>
     <Field name="Work or item description *" value={v.description} change={x=>updateLine(i,{description:x})} placeholder="e.g. Fit pipework"/>
     <View style={s.two}><View style={{flex:1}}><Field name="Quantity" numeric value={v.quantity} change={x=>updateLine(i,{quantity:x})}/></View>
      <View style={{flex:1}}><Field name="Price per unit (£)" numeric value={v.unit_price} change={x=>updateLine(i,{unit_price:x})} placeholder="0.00"/></View></View>
     <MotionPressable style={s.compactUnit} onPress={()=>setExpandedUnitLine(x=>x===i?null:i)} accessibilityRole="button">
       <Text style={s.compactUnitLabel}>CHARGE BY</Text><Text style={s.compactUnitName}>Per {v.unit}</Text>
       <ChevronRight size={17} color={C.teal} style={expandedUnitLine===i?{transform:[{rotate:'90deg'}]}:undefined}/>
     </MotionPressable>
     {expandedUnitLine===i?<View style={s.pills}>{choicesFor(v.kind).map(unit=>
      <Pill key={unit} name={unitOptionLabel(unit)} selected={v.unit===unit} onPress={()=>{changeUnit(i,unit);setExpandedUnitLine(null)}}/>)}</View>:null}
     <SaveWorkPreset ownerId={uid} line={{kind:v.kind,description:v.description,quantity:documentQuantity(v.quantity)??0,
       unit_price:(documentPricePence(v.unit_price)??0)/100,unit:v.unit}}/>
     <Text style={s.lineTotal}>Customer sees: {formatTradeQuantity(documentQuantity(v.quantity)??v.quantity,v.unit)} × {documentPricePence(v.unit_price)===null?'Price not entered':money(documentPricePence(v.unit_price)!/100)} = {money(pennies(v)/100)}</Text>
     {v.unit==='job'&&documentQuantity(v.quantity)!==1?<Text style={s.unitWarning}>Fixed-price work must be 1 job. Choose Per radiator, Per valve or Per item for multiple units.</Text>:null}
    </View>)}
    <MotionPressable style={s.extraLine} onPress={()=>addLine('other')}><Plus size={16} color={C.teal}/>
     <Text style={s.extraLineText}>Add call-out fee or other charge</Text></MotionPressable>

      <View style={s.priceCoach}>
        <Text style={s.priceCoachEyebrow}>PRIVATE PRICE CHECK</Text>
        <Text style={s.priceCoachTitle}>Will this job be worth doing?</Text>
        <Text style={s.priceCoachDetail}>Enter your expected cost to complete the work, including materials, paid labour and travel. We'll compare it with what you're charging.</Text>
        <View style={s.two}><View style={{flex:1}}>
          <Field name="Estimated costs (£)" value={estimateCost} change={setEstimateCost} placeholder="e.g. 140.00"/>
        </View><View style={{flex:1}}>
          <Field name="Target margin (%)" value={targetMargin} change={setTargetMargin} placeholder="30"/>
        </View></View>
        <View style={s.priceCoachStats}>
          <View style={{flex:1}}><Text style={s.priceCoachStatLabel}>Current est. margin</Text>
            <Text style={s.priceCoachNumber}>{coach?.margin!=null?coach.margin.toFixed(1)+'%':'—'}</Text></View>
          <View style={{flex:1}}><Text style={s.priceCoachStatLabel}>Price to reach target (ex VAT)</Text>
            <Text style={s.priceCoachNumber}>{coach?.target!=null?money(coach.target):'—'}</Text></View>
        </View>
        {coach?<Text style={s.coachFine}>Estimated contribution {money(coach.contribution)} · {coach.change===null?'Set a valid margin target':coach.change>0?money(coach.change)+' additional ex-VAT sales needed for target':money(-coach.change)+' above target sales price'}</Text>:null}<Text style={s.coachFine}>For your eyes only — never shown in the PDF. This is a calculation based on your own costs, not an externally verified market price or guaranteed profit. Overheads and tax are not included unless you enter them.</Text>
      </View>
      <Text style={s.section}>Let customers choose extras</Text>
      <Text style={s.sectionSub}>Offer upgrades without forcing them into the base price. These appear as optional choices on the proposal.</Text>
      <View style={s.card}>
        {extras.map((extra,index)=><View key={index} style={s.extraEntry}>
          <View style={s.sectionRow}><Text style={s.lineTitle}>Optional upgrade {index+1}</Text>
            <MotionPressable onPress={()=>setExtras(old=>old.filter((_,i)=>i!==index))}><Trash2 size={18} color={C.coralDark}/></MotionPressable></View>
          <Field name="Upgrade description" value={extra.name}
            change={v=>setExtras(old=>old.map((e,i)=>i===index?{...e,name:v}:e))}
            placeholder="e.g. Upgrade to premium thermostatic valves"/>
          <Field name="Additional price excluding VAT (£)" value={extra.price}
            change={v=>setExtras(old=>old.map((e,i)=>i===index?{...e,price:v}:e))} placeholder="50.00"/>{documentPricePence(extra.price)!==null?<Text style={s.coachFine}>Additional price including selected VAT rate: {money((documentPricePence(extra.price)!+Math.round(documentPricePence(extra.price)!*vatRate/100))/100)}</Text>:null}
        </View>)}
        <MotionPressable onPress={()=>setExtras(old=>[...old,{name:'',price:''}])} disabled={extras.length>=15}
          style={s.addExtra}><Plus size={18} color={C.teal}/><Text style={s.addLineText}>Add an optional upgrade</Text></MotionPressable>
      </View>
      </>:<>
      <View style={s.projectSummary}>
       <Text style={s.projectSummaryTitle}>{title||'Your project'}</Text>
       <Text style={s.projectSummarySub}>For {customerName||'your customer'} · {money(total)} proposed price</Text>
       <MotionPressable style={s.editScope} onPress={()=>setStage('pricing')}><Text style={s.editScopeText}>Edit pricing</Text><ChevronRight size={16} color={C.teal}/></MotionPressable>
      </View>
      <DocumentPresetBar ownerId={uid} scope="quote" snapshot={quoteSetup} onApply={applyQuoteSetup}/>
      <Text style={s.section}>Quote validity & terms</Text>
      <View style={s.card}>
        <View style={s.two}><View style={{flex:1}}>
          <Field name="Quote date" value={quoteDate} change={setQuoteDate} placeholder="YYYY-MM-DD"/></View>
          <View style={{flex:1}}><Field name="Valid until" value={validUntil} change={setValidUntil} placeholder="YYYY-MM-DD"/></View></View>
        <Text style={[s.small,{marginBottom:9}]}>Quick validity</Text>
        <View style={s.pills}>{[7,14,30,60].map(days=><Pill key={days} name={days+' days'}
         selected={validUntil===offsetQuoteDate(quoteDate,days)} onPress={()=>setValidUntil(offsetQuoteDate(quoteDate,days))}/>)}</View>
        <Field name="Deposit to request (%)" value={deposit} change={setDeposit} placeholder="0"/>
        <Text style={s.helper}>Deposit is a term on the proposal. Tradarr doesn't automatically charge anyone.</Text>
        <Field name="Other terms / assumptions" value={notes} change={setNotes} multi placeholder="e.g. Price subject to safe access"/>
      </View>
      <Text style={s.section}>VAT</Text><View style={s.card}>
        <Text style={s.small}>Only charge VAT if you are VAT registered. Choose the correct rate for this work.</Text>
        <View style={s.pills}>{[0,5,20].map(rate=><Pill key={rate} name={rate?rate+'% VAT':'No VAT'}
          selected={vatRate===rate} onPress={()=>setVatRate(rate)}/>)}</View>
        {vatRate>0?<Field name="VAT registration number *" value={vatNumber} change={setVatNumber}/>:null}
      </View>
      <MotionPressable style={s.businessToggle} onPress={()=>setShowBusiness(x=>!x)}>
        <View style={{flex:1}}><Text style={s.businessToggleTitle}>Your business details</Text>
          <Text style={s.businessToggleSub}>{businessName&&businessAddress?'Saved from your previous paperwork':'Required to create the proposal'}</Text>
        </View><ChevronRight size={18} color={C.teal} style={showBusiness?{transform:[{rotate:'90deg'}]}:undefined}/></MotionPressable>
      {showBusiness?<View style={s.card}>
        <Field name="Business / trading name *" value={businessName} change={setBusinessName}/>
        <Field name="Business address *" value={businessAddress} change={setBusinessAddress} multi/>
        <Field name="Business email (optional)" value={businessEmail} change={setBusinessEmail}/>
        <Field name="Business phone (optional)" value={businessPhone} change={setBusinessPhone}/>
      </View>:null}
      <View style={s.proposalSummary}>
        <Text style={s.proposalSummaryCaption}>CUSTOMER'S PROPOSED PRICE</Text>
        <Text style={s.proposalSummaryTotal}>{money(total)}</Text>
        <Text style={s.proposalSummaryDetail}>Includes {money(vat)} VAT · optional upgrades excluded</Text>
        <View style={s.summaryDivider}/>
        <Text style={s.proposalSummaryDetail}>Validity: until {validUntil} · Deposit requested: {(documentPricePence(deposit.trim()||'0',10000)??0)/100}%</Text>
      </View>
      <Text style={[s.helper,{textAlign:'center',marginTop:8}]}>Preview your proposal before saving. Nothing is sent automatically.</Text>
    </>}
   {inlineFooter&&sectionFooter}
 </ScrollView>
   {!inlineFooter&&sectionFooter}
   </View>}
 </View>;
}
const s=StyleSheet.create({
 sendJobCard:{minHeight:75,padding:16,backgroundColor:'#FFFFFF',borderRadius:20,marginBottom:10,flexDirection:'row',gap:11,alignItems:'center',...theme.shadow},
 sendJobTitle:{fontSize:14,fontWeight:'600',color:C.ink},
 sendJobMeta:{color:C.muted,fontSize:11,marginTop:5,lineHeight:17},
 sendInApp:{backgroundColor:'#245758',paddingHorizontal:17,marginBottom:7,
  flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,...toolInterface.primary},
 sendInAppText:{fontWeight:'600',fontSize:13,color:'#FFFFFF'},
 deliveryStatus:{padding:12,backgroundColor:C.tealTint,borderRadius:17,marginBottom:9},
 deliveryStatusTitle:{fontSize:12,fontWeight:'600',color:C.teal},
 deliveryStatusText:{fontSize:11,color:C.ink,lineHeight:16,marginTop:5},

 pipelineRow:{flexDirection:'row',flexWrap:'wrap',gap:11,marginTop:17,marginBottom:9},
 pipelineCard:{flexGrow:1,flexBasis:124,minWidth:0,padding:16,backgroundColor:'#FFFFFF',borderRadius:22,...theme.shadow},
 pipelineLabel:{fontSize:11,color:C.muted,lineHeight:17},
 pipelineValue:{fontSize:26,fontWeight:'600',color:C.ink,marginTop:7},
 pipelineHint:{fontSize:11,color:C.muted,marginTop:5,lineHeight:16},
 partsAction:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,padding:10,marginTop:8},
 partsActionText:{fontSize:12,fontWeight:'600',color:C.teal},
 unitWarning:{fontSize:11,lineHeight:17,color:C.coralDark,marginTop:9},

 compactUnit:{flexDirection:'row',alignItems:'center',gap:9,minHeight:44,paddingHorizontal:13,backgroundColor:C.tealTint,borderRadius:13,marginTop:9,marginBottom:10},
 compactUnitLabel:{fontSize:10,fontWeight:'500',color:C.muted,letterSpacing:.6},
 compactUnitName:{flex:1,textAlign:'right',color:C.teal,fontSize:12,fontWeight:'600'},
 stepBanner:{backgroundColor:C.darkTeal,borderRadius:25,padding:22,marginBottom:13},
 stepSmall:{fontSize:10,color:'#B4D6D2',letterSpacing:.4,fontWeight:'500'},
 stepTitle:{fontSize:26,fontWeight:'600',color:'#FFFFFF',marginTop:9},
 stepDesc:{fontSize:13,color:'#D6E5E2',lineHeight:20,marginTop:8},
 stepTrack:{height:5,backgroundColor:'#476266',borderRadius:5,overflow:'hidden',marginTop:18},
 stepFill:{height:5,backgroundColor:'#B4DBCD',borderRadius:5},
 scopeHelper:{backgroundColor:C.tealTint,borderRadius:15,padding:14,marginBottom:16},
 scopeHelperTitle:{color:C.teal,fontSize:13,fontWeight:'600'},
 scopeHelperText:{color:C.muted,fontSize:11,lineHeight:18,marginTop:6},
 sectionSub:{fontSize:12,color:C.muted,lineHeight:19,marginTop:-4,marginBottom:15},
 projectSummary:{backgroundColor:'#F5E6D4',borderRadius:21,padding:17,...theme.shadow},
 projectSummaryTitle:{fontSize:18,fontWeight:'600',color:C.ink},
 projectSummarySub:{fontSize:12,color:C.muted,marginTop:7,lineHeight:18},
 editScope:{flexDirection:'row',alignItems:'center',gap:5,marginTop:10,alignSelf:'flex-start'},
 editScopeText:{color:C.teal,fontSize:12,fontWeight:'600'},
 priceCoach:{backgroundColor:C.tealTint,borderRadius:25,padding:18,marginTop:13},
 priceCoachEyebrow:{fontSize:10,fontWeight:'500',letterSpacing:.4,color:C.teal},
 priceCoachTitle:{fontSize:18,color:C.ink,fontWeight:'600',marginTop:8},
 priceCoachDetail:{fontSize:12,lineHeight:19,color:C.muted,marginTop:8,marginBottom:16},
 priceCoachStats:{flexDirection:'row',gap:12,marginTop:7},
 priceCoachStatLabel:{fontSize:11,color:C.muted,lineHeight:17},
 priceCoachNumber:{fontSize:19,fontWeight:'600',color:C.teal,marginTop:8},
 coachFine:{fontSize:10,color:C.muted,lineHeight:16,marginTop:15},
 extraEntry:{borderBottomColor:C.line,borderBottomWidth:1,marginBottom:15},
 addExtra:{minHeight:47,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,backgroundColor:C.tealTint,borderRadius:16},
 businessToggle:{marginTop:18,marginBottom:11,backgroundColor:'#FFFFFF',borderRadius:21,padding:16,flexDirection:'row',alignItems:'center'},
 businessToggleTitle:{fontSize:15,color:C.ink,fontWeight:'600'},
 businessToggleSub:{fontSize:11,color:C.muted,marginTop:4},
 proposalSummary:{backgroundColor:C.darkTeal,borderRadius:24,padding:22,marginTop:16,marginBottom:18},
 proposalSummaryCaption:{fontSize:10,fontWeight:'500',letterSpacing:.4,color:'#B7D8D4'},
 proposalSummaryTotal:{fontSize:34,fontWeight:'600',color:'#FFFFFF',marginTop:7},
 proposalSummaryDetail:{fontSize:12,color:'#D7E6E4',marginTop:9,lineHeight:18},
 summaryDivider:{height:1,backgroundColor:'#456468',marginTop:16,marginBottom:6},

 root:{flex:1,backgroundColor:C.proBackground},
 header:{flexDirection:'row',alignItems:'center',paddingVertical:15,...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},title:{color:C.ink,marginTop:3,...toolInterface.title},
 add:{flexDirection:'row',paddingHorizontal:16,backgroundColor:C.darkTeal,gap:6,alignItems:'center',...toolInterface.smallAction},addText:{fontSize:13,color:'#FFFFFF',fontWeight:'600'},
 page:{paddingTop:9,paddingBottom:40,...toolInterface.content},intro:{fontSize:13,lineHeight:21,color:C.muted,marginBottom:17},
 workspaceHero:{backgroundColor:'#FFF1E9',borderColor:'#F0D4C6',borderWidth:1,padding:18,gap:10,...toolInterface.hero},
 workspaceKicker:{flexDirection:'row',alignItems:'center',gap:8},
 workspaceLabel:{flex:1,fontSize:11,color:C.coralText,fontWeight:'500',letterSpacing:.4},
 workspaceTitle:{fontSize:24,fontWeight:'600',color:C.ink},workspaceCopy:{fontSize:14,lineHeight:21,color:C.muted},
 section:{color:C.ink,marginTop:20,marginBottom:12,...toolInterface.section},
 primary:{backgroundColor:C.darkTeal,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,paddingHorizontal:18,marginBottom:8,...toolInterface.primary},
 primaryText:{color:'#FFFFFF',flex:1,textAlign:'center',...toolInterface.primaryText},
 quoteCard:{backgroundColor:'#FFFFFF',padding:17,marginBottom:12,...theme.shadow,...toolInterface.panel},
 quoteTop:{flexDirection:'row',gap:11,alignItems:'flex-start'},
 quoteNo:{fontSize:11,fontWeight:'500',color:C.teal},
 quoteName:{fontSize:16,fontWeight:'600',color:C.ink,marginTop:4},
 amount:{fontSize:17,fontWeight:'600',color:C.ink},
 status:{fontSize:10,fontWeight:'500',color:C.teal,backgroundColor:C.tealTint,overflow:'hidden',paddingVertical:6,paddingHorizontal:9,borderRadius:11},
 small:{fontSize:12,color:C.muted,lineHeight:18,marginTop:6},
 quoteActions:{flexDirection:'row',gap:9,marginTop:15,borderTopWidth:1,borderTopColor:C.line,paddingTop:12,flexWrap:'wrap'},
 action:{flexDirection:'row',paddingHorizontal:13,backgroundColor:C.tealTint,alignItems:'center',gap:7,...toolInterface.primary},
 actionText:{fontSize:12,fontWeight:'600',color:C.teal},
 empty:{backgroundColor:'#FFFFFF',padding:26,alignItems:'center',gap:11,...theme.shadow,...toolInterface.panel},
 emptyTitle:{color:C.ink,...toolInterface.section},
 card:{backgroundColor:'#FFFFFF',padding:17,marginBottom:12,...theme.shadow,...toolInterface.panel},
 field:{marginBottom:13},label:{color:C.ink,marginBottom:7,...toolInterface.label},
 input:{color:C.ink,...toolInterface.input},
 picker:{flexDirection:'row',minHeight:46,alignItems:'center',gap:8,backgroundColor:C.tealTint,borderRadius:14,paddingHorizontal:12,marginBottom:14},
 pickerText:{color:C.teal,fontWeight:'600',fontSize:12,flex:1},
 options:{maxHeight:235,backgroundColor:'#F6F9F8',paddingHorizontal:10,borderRadius:14,marginBottom:15},
 option:{paddingVertical:11,borderBottomWidth:1,borderBottomColor:C.line},
 optionText:{color:C.ink,fontSize:13,fontWeight:'600'},
 helper:{color:C.muted,fontSize:11,lineHeight:17},
 two:{flexDirection:'row',gap:11},twoButtons:{flexDirection:'row',gap:10,marginBottom:13},
 addLine:{flex:1,minHeight:49,backgroundColor:C.tealTint,borderRadius:16,borderWidth:1,borderColor:'#C6DCD8',flexDirection:'row',gap:5,alignItems:'center',justifyContent:'center'},
 addLineText:{fontSize:13,fontWeight:'600',color:C.teal},
 sectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:12},
 lineTitle:{color:C.ink,fontSize:15,fontWeight:'600'},
 pills:{flexDirection:'row',gap:8,flexWrap:'wrap',marginBottom:11},
 pill:{borderRadius:19,paddingHorizontal:13,paddingVertical:9,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:C.line},
 pillOn:{backgroundColor:C.tealTint,borderColor:C.teal},
 pillText:{fontSize:12,color:C.muted,fontWeight:'500'},pillTextOn:{color:C.teal},
 lineTotal:{textAlign:'right',fontSize:13,color:C.teal,fontWeight:'600'},
 extraLine:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,padding:13},
 extraLineText:{color:C.teal,fontSize:12,fontWeight:'600'},
 totalCard:{backgroundColor:'#FFFFFF',padding:20,borderRadius:23,marginTop:8,marginBottom:20,...theme.shadow},
 totalRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:8},
 totalLabel:{fontSize:13,color:C.muted},totalTitle:{fontSize:17,fontWeight:'600',color:C.ink},
 totalAmount:{fontSize:23,color:C.teal,fontWeight:'600'},
 previewRoot:{flex:1,backgroundColor:C.proBackground},
 previewInfo:{flexDirection:'row',alignItems:'center',paddingHorizontal:19,paddingVertical:11,gap:12},
 previewPaper:{flex:1,marginHorizontal:12,backgroundColor:'#FFFFFF',borderRadius:16,overflow:'hidden',borderWidth:1,borderColor:C.line,...theme.shadow},
 previewBottom:{paddingHorizontal:16,paddingVertical:10},
 statusRow:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,marginTop:5,flexWrap:'wrap'},
 convert:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,padding:11,marginTop:5},
 convertText:{fontSize:13,fontWeight:'600',color:C.teal},
 previewHint:{color:C.muted,fontSize:10,textAlign:'center',marginTop:5,lineHeight:15}
});
