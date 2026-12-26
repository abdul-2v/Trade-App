import {toolInterface} from './ToolInterface';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {lineAmount} from './lib/documentMoney.mjs';
import {DocumentPreviewRegion} from './PremiumFormFlow';
import {ActivityIndicator,Alert,AppState,Platform,RefreshControl,ScrollView,StyleSheet,Text,View} from 'react-native';
import {ArrowLeft,CalendarDays,CheckCircle2,ChevronRight,FileText,RefreshCw,Share2,ShieldCheck} from 'lucide-react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {WebView} from 'react-native-webview';
import {invoiceHtml} from './lib/tradarrInvoicePdf';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {createLatestRequest} from './lib/confirmedWrite.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
import {watchWorkspace} from './lib/workspaceSync';

type Line={kind?:string;description:string;quantity:number;unit_price:number;unit?:string};
type Invoice={
 invoice_details?:{companyNumber?:string;jobReference?:string;purchaseOrder?:string;workAddress?:string;workStartDate?:string;paymentTerms?:string;bankName?:string;accountName?:string;sortCode?:string;accountNumber?:string;paymentReference?:string};
 discount_amount?:number;deposit_requested?:number;business_legal_name?:string|null;
 id:string;invoice_no:number;source:string;status:'sent'|'paid';created_at:string;
 tradesperson_id:string;app_job_id:string|null;urgent_request_id:string|null;quote_id:string|null;
 business_name:string;business_address:string;business_email:string|null;business_phone:string|null;
 vat_number:string|null;customer_name:string;customer_address:string;customer_email:string|null;
 description:string|null;items:Line[];invoice_date:string;service_date:string;due_date:string;
 vat_rate:number;subtotal:number;vat_amount:number;total:number;payment_details:string|null;notes:string|null;
};
const C=theme.colors;
const money=(value:number)=>'£'+Number(value||0).toFixed(2);
const date=(value:string|null)=>value?new Date(value+'T12:00:00').toLocaleDateString('en-GB',
 {day:'numeric',month:'short',year:'numeric'}):'—';
const invNo=(n:number)=>'INV-'+String(n).padStart(5,'0');
export default function CustomerInvoicesScreen({goBack,openActivity,jobTarget,initialRecordId}:{
 goBack:()=>void;openActivity:()=>void;jobTarget?:import('./lib/jobStageTools').JobDocumentTarget|null;initialRecordId?:string|null
}){
 const [rows,setRows]=useState<Invoice[]>([]);
 const [loading,setLoading]=useState(true);
 const [refreshing,setRefreshing]=useState(false);
 const [error,setError]=useState('');
 const [selectedId,setSelectedId]=useState<string|null>(null);
 const [sharing,setSharing]=useState(false);
 const [pdfPreview,setPdfPreview]=useState(false);
 const chosen=rows.find(x=>x.id===selectedId)||null;
 const reads=useRef(createLatestRequest()).current,live=useRef(true);
 const owner=useRef<string|null>(null),[workspaceOwner,setWorkspaceOwner]=useState<string|null>(null);
 const openedRecord=useRef<string|null>(null);
 const load=useCallback(async(refresh=false)=>{
  const latest=reads.start(),mayApply=()=>live.current&&latest();
  if(refresh)setRefreshing(true);else setLoading(true);
  try{
   const {data:auth,error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),10000,'Could not verify your sign-in.');
   if(!mayApply())return;
   if(!auth.user&&(!authError||authError.name==='AuthSessionMissingError')){
    owner.current=null;setWorkspaceOwner(null);setRows([]);setSelectedId(null);setPdfPreview(false);
    setError('Sign in to view your issued invoices.');return;
   }
   if(authError||!auth.user)throw authError??new Error('Sign in to view your issued invoices.');
   const customerId=auth.user.id;
   if(owner.current!==customerId){
    owner.current=customerId;setWorkspaceOwner(customerId);setRows([]);setSelectedId(null);setPdfPreview(false);openedRecord.current=null;
   }
   // RLS permits both our own outgoing invoices and invoices for our assigned
   // customer jobs. Exclude the sender's own rows in the customer workspace.
   // Never filter trade_invoices.customer_id: it identifies a private address-book row.
   const scoped=()=>{
    const query=supabase.from('trade_invoices').select('*').eq('source','app').in('status',['sent','paid']).neq('tradesperson_id',customerId);
    return jobTarget?query.eq(jobTarget.kind==='job'?'app_job_id':'urgent_request_id',jobTarget.id):query;
   };
   const [result,exact]=await withRequestDeadline(()=>Promise.all([
    scoped().order('created_at',{ascending:false}).order('id',{ascending:false}).limit(100),
    initialRecordId?scoped().eq('id',initialRecordId).maybeSingle():Promise.resolve(null)
   ]),15000,'Connection timed out. Pull down to retry.');
   if(!mayApply())return;
   if(result.error)throw result.error;
   const next=(result.data||[]) as Invoice[];
   // A notification can refer to an older document beyond the bounded list.
   const focused=exact&&!exact.error?exact.data as Invoice|null:null;
   if(focused&&!next.some(row=>row.id===focused.id))next.push(focused);
   setRows(next);setSelectedId(previous=>previous&&next.some(row=>row.id===previous)?previous:null);
   if(initialRecordId&&openedRecord.current!==initialRecordId){
    const target=next.find(row=>row.id===initialRecordId);
    if(target){openedRecord.current=initialRecordId;setSelectedId(target.id);setPdfPreview(false);}
    else{setError('That invoice is no longer available or could not be checked. Pull down to retry.');return;}
   }
   setError('');
  }catch(e:any){if(mayApply())setError(e?.message||'Could not load invoices. Check your connection and retry.');}
  finally{if(mayApply()){setLoading(false);setRefreshing(false);}}
 },[jobTarget?.kind,jobTarget?.id,initialRecordId,reads]);
 useEffect(()=>{
  live.current=true;void load();
  const listener=AppState.addEventListener('change',state=>{if(state==='active'&&!owner.current)void load(true);});
  return()=>{live.current=false;reads.invalidate();listener.remove();};
 },[load,reads]);
 useEffect(()=>{
  if(!workspaceOwner)return;
  return watchWorkspace(workspaceOwner,async(active)=>{if(active())await load(true);});
 },[workspaceOwner,load]);
 const totalDue=useMemo(()=>rows.filter(x=>x.status==='sent').reduce((n,x)=>n+Number(x.total),0),[rows]);
 const share=async(doc:Invoice)=>{
  if(sharing)return;
  setSharing(true);
  try{
   if(Platform.OS==='web')await Print.printAsync({html:invoiceHtml(doc,doc.status==='paid'?Number(doc.total):null)});
   else{
    const file=await Print.printToFileAsync({html:invoiceHtml(doc,doc.status==='paid'?Number(doc.total):null)});
    if(await Sharing.isAvailableAsync())await Sharing.shareAsync(file.uri,{
      mimeType:'application/pdf',UTI:'com.adobe.pdf',dialogTitle:'Save or share '+invNo(doc.invoice_no)
    });
    else await Print.printAsync({html:invoiceHtml(doc,doc.status==='paid'?Number(doc.total):null)});
   }
  }catch(e:any){Alert.alert('Unable to export invoice',e?.message||'Please retry.');}
  finally{setSharing(false);}
 };
 return <View style={s.root}>
  <View style={s.header}>
   <MotionPressable onPress={pdfPreview?()=>setPdfPreview(false):selectedId?()=>setSelectedId(null):goBack}
     style={s.back} accessibilityRole="button" accessibilityLabel="Back">
    <ArrowLeft size={22} color={C.ink}/>
   </MotionPressable>
   <View style={{flex:1}}>
    <Text style={s.overline}>YOUR JOB RECORDS</Text>
    <Text style={s.heading}>{pdfPreview?'Invoice preview':chosen?'Invoice details':jobTarget?'Invoices for this job':'Invoices & receipts'}</Text>
   </View>
  </View>
  {loading?<View style={s.loading}><ActivityIndicator color={C.teal} size="large"/>
    <Text style={s.muted}>Loading your issued invoices…</Text></View>:
   chosen&&pdfPreview?<View style={{flex:1}}>
     <View style={{flex:1,marginHorizontal:12,marginTop:10,borderRadius:14,overflow:'hidden',backgroundColor:'#FFFFFF',borderWidth:1,borderColor:C.line}}>
      <WebView source={{html:invoiceHtml(chosen,chosen.status==='paid'?Number(chosen.total):null)}}
       originWhitelist={['*']} javaScriptEnabled={false} showsVerticalScrollIndicator={false}
       style={{flex:1,backgroundColor:'#FFFFFF'}}/>
     </View>
     <DocumentPreviewRegion kind="actions" style={{paddingHorizontal:18,paddingTop:12,paddingBottom:16}}>
     <MotionPressable style={s.primary} disabled={sharing} onPress={()=>{void share(chosen)}}
        accessibilityRole="button" accessibilityLabel="Save or share invoice PDF">
       {sharing?<ActivityIndicator color="#FFFFFF"/>:<Share2 color="#FFFFFF" size={18}/>}
       <Text style={s.primaryText}>{sharing?'Preparing PDF…':'Save or share PDF'}</Text>
      </MotionPressable>
      <MotionPressable onPress={()=>setPdfPreview(false)} accessibilityRole="button"
        style={{padding:12,alignItems:'center'}}><Text style={{color:C.teal,fontWeight:'600'}}>Back to invoice details</Text></MotionPressable>
     </DocumentPreviewRegion>
    </View>:
   <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{void load(true)}} tintColor={C.teal}/>}>
    {error?<View style={s.error}>
      <Text style={s.errorText}>{error}</Text>
      <MotionPressable onPress={()=>{void load(true)}} style={s.retry} accessibilityRole="button">
       <RefreshCw size={15} color={C.teal}/><Text style={s.link}>Try again</Text>
      </MotionPressable>
     </View>:null}
    {!chosen?<>
     <View style={s.hero}>
      <FileText size={28} color="#C5E4DD"/>
      <Text style={s.heroTitle}>Your invoices, in one place.</Text>
      <Text style={s.heroSub}>See invoices issued for your Tradarr bookings. Download a PDF and keep the job paperwork together.</Text>
     </View>
     <View style={s.stats}>
      <View style={s.stat}><Text style={s.statNumber}>{rows.length}</Text><Text style={s.statLabel}>Issued invoices</Text></View>
      <View style={s.stat}><Text style={s.statNumber}>{money(totalDue)}</Text><Text style={s.statLabel}>Marked unpaid</Text></View>
     </View>
     <Text style={s.section}>Your documents</Text>
     {rows.length?rows.map(doc=><MotionPressable key={doc.id}
      onPress={()=>setSelectedId(doc.id)} accessibilityRole="button" style={s.card}
      accessibilityLabel={'View invoice '+invNo(doc.invoice_no)}>
       <View style={{flex:1,gap:5}}>
        <Text style={s.overline}>{invNo(doc.invoice_no)}</Text>
        <Text style={s.cardTitle} numberOfLines={2}>{doc.business_name}</Text>
        <Text style={s.muted}>Issued {date(doc.invoice_date)} · Due {date(doc.due_date)}</Text>
        <Text style={[s.status,doc.status==='paid'&&s.statusPaid]}>
         {doc.status==='paid'?'Marked paid':'Issued · unpaid'}
        </Text>
       </View>
       <View style={{alignItems:'flex-end',gap:12}}>
        <Text style={s.amount}>{money(doc.total)}</Text><ChevronRight size={19} color={C.teal}/>
       </View>
      </MotionPressable>):
      <View style={s.empty}><FileText color={C.teal} size={34}/>
       <Text style={s.cardTitle}>No issued invoices yet</Text>
       <Text style={[s.muted,{textAlign:'center'}]}>When a tradesperson issues an invoice for your Tradarr job, it will appear here. Drafts and invoices sent outside Tradarr are not included.</Text>
       <MotionPressable style={s.primary} onPress={openActivity}>
        <Text style={s.primaryText}>View my jobs</Text>
       </MotionPressable>
      </View>}
    </>:<>
     <View style={s.card}>
      <Text style={s.overline}>{invNo(chosen.invoice_no)}</Text>
      <Text style={s.cardTitle}>{chosen.business_name}</Text>
      <Text style={s.muted}>{chosen.status==='paid'?'Tradesperson marked this invoice paid':'Issued · not marked paid; partial payments may have been recorded'}</Text>
      <Text style={s.bigTotal}>{money(chosen.total)}</Text>
      <View style={s.metaRow}><CalendarDays size={16} color={C.teal}/>
       <Text style={s.muted}>Issued {date(chosen.invoice_date)} · Due {date(chosen.due_date)}</Text>
      </View>
      <View style={s.divider}/>
      <Text style={s.section}>Invoice items</Text>
      {(Array.isArray(chosen.items)?chosen.items:[]).map((line,i)=>
       <View key={i} style={s.line}>
        <View style={{flex:1}}>
         <Text style={s.lineName}>{line.description}</Text>
         <Text style={s.muted}>{line.quantity} {line.unit||''} × {money(line.unit_price)}</Text>
        </View>
        <Text style={s.lineAmount}>{money(lineAmount(line))}</Text>
       </View>)}
      <View style={s.totals}><Text style={s.muted}>Subtotal</Text><Text style={s.lineAmount}>{money(chosen.subtotal)}</Text></View>
      {Number(chosen.discount_amount||0)>0?<View style={s.totals}><Text style={s.muted}>Discount</Text><Text style={s.lineAmount}>−{money(Number(chosen.discount_amount))}</Text></View>:null}
      <View style={s.totals}><Text style={s.muted}>VAT ({chosen.vat_rate}%)</Text><Text style={s.lineAmount}>{money(chosen.vat_amount)}</Text></View>
      <View style={s.totals}><Text style={s.totalLabel}>Total</Text><Text style={s.bigTotalSmall}>{money(chosen.total)}</Text></View>
     </View>
     <View style={s.card}>
      <Text style={s.section}>Business & billing details</Text>
      <Text style={s.muted}>{chosen.business_name}{'\n'}{chosen.business_address}</Text>
      <Text style={[s.muted,{marginTop:8}]}>Billed to {chosen.customer_name}{'\n'}{chosen.customer_address}</Text>
      {chosen.payment_details?<View style={s.payment}><Text style={s.lineName}>Payment instructions</Text>
       <Text style={s.muted}>{chosen.payment_details}</Text></View>:null}
      {chosen.notes?<Text style={[s.muted,{marginTop:10}]}>{chosen.notes}</Text>:null}
     </View>
      <MotionPressable style={[s.primary,{backgroundColor:C.tealTint,marginBottom:12}]} onPress={()=>setPdfPreview(true)}
       accessibilityRole="button" accessibilityLabel="Preview invoice PDF before sharing">
       <FileText color={C.teal} size={18}/><Text style={[s.primaryText,{color:C.teal}]}>Preview invoice</Text>
     </MotionPressable>
     <MotionPressable style={s.primary} disabled={sharing} onPress={()=>{void share(chosen)}}
      accessibilityRole="button" accessibilityLabel="Download or share invoice PDF">
      {sharing?<ActivityIndicator color="#FFFFFF"/>:<Share2 color="#FFFFFF" size={18}/>}
      <Text style={s.primaryText}>{sharing?'Preparing PDF…':'Save or share invoice PDF'}</Text>
     </MotionPressable>
     <View style={s.footer}><ShieldCheck color={C.teal} size={18}/>
      <Text style={[s.muted,{flex:1}]}>Only invoices linked to your own jobs are shown. “Paid” reflects the tradesperson’s record, not a payment processed by Tradarr.</Text>
     </View>
    </>}
   </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},
 header:{flexDirection:'row',alignItems:'center',...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 overline:{textTransform:'uppercase',color:C.teal,...toolInterface.kicker},
 heading:{color:C.ink,marginTop:3,...toolInterface.title},
 page:{paddingTop:8,paddingBottom:100,gap:13,...toolInterface.content},
 loading:{paddingTop:85,alignItems:'center',gap:14},
 hero:{backgroundColor:C.darkTeal,padding:22,gap:10,...toolInterface.hero},
 heroTitle:{fontSize:20,fontWeight:'600',color:'#FFFFFF'},
 heroSub:{fontSize:12,lineHeight:19,color:'#D5E9E4'},
 muted:{fontSize:12,lineHeight:19,color:C.muted},
 section:{color:C.ink,marginBottom:4,...toolInterface.section},
 stats:{flexDirection:'row',gap:9},
 stat:{flex:1,backgroundColor:'#FFFFFF',padding:15,gap:6,...toolInterface.panel},
 statNumber:{fontSize:19,fontWeight:'600',color:C.teal},
 statLabel:{fontSize:11,color:C.muted},
 card:{backgroundColor:'#FFFFFF',padding:17,flexDirection:'row',gap:12,justifyContent:'space-between',alignItems:'flex-start',...theme.shadow,...toolInterface.panel},
 cardTitle:{color:C.ink,...toolInterface.section},
 amount:{fontSize:18,fontWeight:'600',color:C.ink},
 status:{fontSize:11,fontWeight:'500',color:'#9A6210',backgroundColor:'#FFF5E4',
  paddingHorizontal:10,paddingVertical:7,overflow:'hidden',borderRadius:12,alignSelf:'flex-start'},
 statusPaid:{color:'#14744B',backgroundColor:'#E5F5ED'},
 empty:{alignItems:'center',backgroundColor:'#FFFFFF',padding:25,gap:12,...toolInterface.panel},
 primary:{backgroundColor:C.darkTeal,paddingHorizontal:22,
  flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 bigTotal:{fontSize:31,fontWeight:'600',color:C.ink,marginVertical:13},
 bigTotalSmall:{fontSize:19,fontWeight:'600',color:C.ink},
 metaRow:{flexDirection:'row',alignItems:'center',gap:9},
 divider:{height:1,backgroundColor:'#E7EFEB',marginVertical:14},
 line:{flexDirection:'row',gap:12,paddingVertical:11,borderBottomWidth:1,borderBottomColor:'#E7EFEB'},
 lineName:{fontSize:12,fontWeight:'600',color:C.ink,flexWrap:'wrap'},
 lineAmount:{fontSize:12,fontWeight:'600',color:C.ink},
 totals:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:11},
 totalLabel:{fontSize:15,fontWeight:'500',color:C.ink},
 payment:{marginTop:12,padding:14,borderRadius:14,backgroundColor:'#EFF6F3',gap:7},
 footer:{flexDirection:'row',gap:9,padding:12,alignItems:'flex-start'},
 error:{borderRadius:14,backgroundColor:'#FFF2E7',padding:14,gap:8},
 errorText:{fontSize:12,color:'#8C4C22'},
 retry:{flexDirection:'row',alignItems:'center',gap:6,paddingVertical:5},
 link:{fontSize:12,color:C.teal,fontWeight:'600'}
});
