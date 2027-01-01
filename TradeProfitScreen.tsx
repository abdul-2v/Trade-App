import {profitLabourScenario} from './lib/profitLabourScenario.mjs';
import {toolInterface} from './ToolInterface';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,ChevronDown,Plus,Receipt,Trash2,Wallet,TrendingUp,AlertCircle} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {createLatestRequest,makeClientWriteId} from './lib/confirmedWrite.mjs';
import {ukDate} from './lib/nextWorkflows.mjs';
import {parseProfitPence,profitSpendFor,saveProfitExpense,sumProfitPence,targetMarginPrice,validProfitDate,netDocumentPence,sumNetDocumentPence,profitReceiptSummary} from './lib/nativeProfitTools.mjs';
const C=theme.colors;
type CostKind='materials'|'labour'|'travel'|'subcontractor'|'other';
type Cost={id:string;tradesperson_id:string;invoice_id:string|null;quote_id:string|null;project_label:string|null;category:CostKind;description:string;amount:number;spent_on:string};
type Invoice={id:string;invoice_no:number;customer_name:string;subtotal:number|string;discount_amount?:number|string|null;vat_amount:number|string;total:number|string;status:string;quote_id:string|null};
type Quote={id:string;invoice_id:string|null;quote_no:number;title:string;customer_name:string;subtotal:number|string;vat_amount:number|string;total:number|string;status:string};
type Payment={id:string;invoice_id:string;amount:number|string};
type Link={key:string;label:string;subtitle:string;revenue:number|null;invoiceId:string|null;quoteId:string|null;carryQuote:boolean;status:string};
const currency=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
const pounds=(pence:number|null)=>pence===null?'—':currency.format(pence/100);
const dateToday=()=>ukDate();
const kindNames:Record<CostKind,string>={materials:'Materials',labour:'Labour / hired help',travel:'Travel / fuel',subcontractor:'Subcontractor',other:'Other'};
const listLimits={costs:500,invoices:100,quotes:100,payments:500};
function Entry({name,value,onChange,placeholder,decimal,disabled}:{name:string;value:string;onChange:(v:string)=>void;placeholder?:string;decimal?:boolean;disabled?:boolean}){
 return <View style={s.field}><Text style={s.label}>{name}</Text><TextInput accessibilityLabel={name} editable={!disabled} keyboardType={decimal?'decimal-pad':'default'} value={value} onChangeText={onChange}
 placeholder={placeholder} placeholderTextColor="#8C9999" style={s.input}/></View>;
}
export default function TradeProfitScreen({goBack}:{goBack:()=>void}){
 const [uid,setUid]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [loadError,setLoadError]=useState(''),[writeError,setWriteError]=useState('');
 const [costs,setCosts]=useState<Cost[]>([]),[invoices,setInvoices]=useState<Invoice[]>([]),[quotes,setQuotes]=useState<Quote[]>([]),[payments,setPayments]=useState<Payment[]>([]),[paymentReadError,setPaymentReadError]=useState(false);
 const [limited,setLimited]=useState({costs:false,invoices:false,quotes:false,payments:false});
 const [selected,setSelected]=useState(''),[showPicker,setShowPicker]=useState(false),[adding,setAdding]=useState(false),[visibleOptions,setVisibleOptions]=useState(12),[visibleCosts,setVisibleCosts]=useState(20),[visibleUnassigned,setVisibleUnassigned]=useState(20);
 const [category,setCategory]=useState<CostKind>('materials'),[description,setDescription]=useState(''),[amount,setAmount]=useState(''),[spentOn,setSpentOn]=useState(dateToday);
 const [target,setTarget]=useState('30'),[scenarioExtra,setScenarioExtra]=useState(''),[pending,setPending]=useState<Cost|null>(null);
 const [scenarioHours,setScenarioHours]=useState(''),[scenarioRate,setScenarioRate]=useState('');
 const lock=useRef(false),currentUser=useRef(''),reads=useRef(createLatestRequest());
 const resetDraft=()=>{setPending(null);setWriteError('');setDescription('');setAmount('');setSpentOn(dateToday());setCategory('materials');};
 const load=useCallback(async()=>{
  if(lock.current)return;
  const isCurrent=reads.current.start();
  setLoading(true);setLoadError('');
  try{
   const {data:a,error:authError}=await supabase.auth.getUser();
   if(!isCurrent())return;
   const id=a?.user?.id;
   if(authError||!id)throw new Error('Sign in or reconnect to load your job costs.');
   currentUser.current=id;setUid(id);
   const [c,i,q,p]=await Promise.all([
    supabase.from('trade_job_costs').select('*').eq('tradesperson_id',id).order('spent_on',{ascending:false}).order('id').limit(listLimits.costs+1),
    supabase.from('trade_invoices').select('id,invoice_no,customer_name,subtotal,discount_amount,vat_amount,total,status,quote_id').eq('tradesperson_id',id).order('created_at',{ascending:false}).order('id').limit(listLimits.invoices+1),
    supabase.from('trade_quotes').select('id,quote_no,title,customer_name,subtotal,vat_amount,total,status,invoice_id').eq('tradesperson_id',id).order('created_at',{ascending:false}).order('id').limit(listLimits.quotes+1),
    Promise.resolve(supabase.from('trade_invoice_payments').select('id,invoice_id,amount').eq('tradesperson_id',id).order('paid_on',{ascending:false}).order('id').limit(listLimits.payments+1)).catch(()=>({data:null,error:true})),
   ]);
   if(!isCurrent()||currentUser.current!==id)return;
   if(c.error||i.error||q.error)throw new Error('Could not load costs, invoices and quotes together. Try again before relying on these figures.');
   setLimited({costs:(c.data?.length??0)>listLimits.costs,invoices:(i.data?.length??0)>listLimits.invoices,quotes:(q.data?.length??0)>listLimits.quotes,payments:(p.data?.length??0)>listLimits.payments});
   setPaymentReadError(!!p.error||!Array.isArray(p.data));setPayments(p.error?[]:(p.data||[]).slice(0,listLimits.payments) as Payment[]);
   setCosts((c.data||[]).slice(0,listLimits.costs) as Cost[]);setInvoices((i.data||[]).slice(0,listLimits.invoices) as Invoice[]);setQuotes((q.data||[]).slice(0,listLimits.quotes) as Quote[]);
  }catch(e){if(isCurrent())setLoadError(e instanceof Error?e.message:'Job profit could not load. Try again.');}
  finally{if(isCurrent())setLoading(false);}
 },[]);
 useEffect(()=>{
  void load();
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   const next=session?.user?.id??'';
   if(event==='INITIAL_SESSION'||next===currentUser.current)return;
   currentUser.current=next;reads.current.invalidate();setUid('');setScenarioExtra('');setScenarioHours('');setScenarioRate('');setCosts([]);setInvoices([]);setQuotes([]);setPayments([]);setPaymentReadError(false);setSelected('');setAdding(false);resetDraft();setLoading(false);setLoadError('Your account changed. Reload to open its job costs.');
  });
  return()=>{reads.current.invalidate();currentUser.current='';subscription.unsubscribe();};
 },[load]);
 const options:Link[]=useMemo(()=>{
  const canonicalByQuote=new Map(quotes.map(q=>[q.id,q.invoice_id]));
  const occurrences=new Map<string,number>();
  for(const invoice of invoices)if(invoice.quote_id)occurrences.set(invoice.quote_id,(occurrences.get(invoice.quote_id)??0)+1);
  return [
   ...invoices.map(i=>({key:'i:'+i.id,label:'Invoice '+String(i.invoice_no).padStart(5,'0'),
    subtitle:i.customer_name+' · '+i.status,revenue:i.status==='void'?null:netDocumentPence(i),invoiceId:i.id,quoteId:i.quote_id,status:i.status,
    carryQuote:!!i.quote_id&&(canonicalByQuote.get(i.quote_id)===i.id||(!canonicalByQuote.get(i.quote_id)&&occurrences.get(i.quote_id)===1&&!limited.invoices))})),
   ...quotes.filter(q=>!occurrences.has(q.id)&&!q.invoice_id).map(q=>({key:'q:'+q.id,label:'Quote '+String(q.quote_no).padStart(5,'0'),
    subtitle:q.customer_name+' · '+q.title,revenue:netDocumentPence(q),invoiceId:null,quoteId:q.id,carryQuote:true,status:'estimate'}))
  ];
 },[invoices,quotes,limited.invoices]);
 const focus=options.find(o=>o.key===selected)||options[0]||null;
 useEffect(()=>{setScenarioExtra('');setScenarioHours('');setScenarioRate('');},[focus?.key]);
 const linked=profitSpendFor(focus,costs);
 const unassigned=costs.filter(row=>!row.invoice_id&&!row.quote_id);
 const spent=limited.costs?null:sumProfitPence(linked,'amount');
 const revenue=focus?.revenue??null;
 const contribution=revenue!==null&&spent!==null&&linked.length?revenue-spent:null;
 const margin=contribution!==null&&revenue!==null&&revenue>0?100*contribution/revenue:null;
 const needed=spent===null?null:targetMarginPrice(spent,target);
 const labourScenario=focus?.status==='void'||!linked.length?null:profitLabourScenario({revenuePence:revenue,recordedPence:spent,otherCost:scenarioExtra,marginPercent:target,remainingHours:scenarioHours,hourlyCost:scenarioRate});
 const scenario=labourScenario?.state==='ready'?labourScenario.scenario:null;
 const issued=invoices.filter(i=>i.status==='sent'||i.status==='paid');
 const totals={
  invoiced:limited.invoices?null:sumNetDocumentPence(issued),
  collected:limited.invoices?null:sumNetDocumentPence(issued.filter(i=>i.status==='paid')),
  recorded:limited.costs?null:sumProfitPence(costs,'amount'),
 };
 const receiptSummary=profitReceiptSummary(invoices,payments,!paymentReadError&&!limited.invoices&&!limited.payments);
 const readOwned=(id:string,owner:string)=>supabase.from('trade_job_costs').select('*').eq('id',id).eq('tradesperson_id',owner).maybeSingle();
 const stillOwner=async(owner:string)=>{
  const {data,error}=await supabase.auth.getUser();
  return !error&&currentUser.current===owner&&data?.user?.id===owner;
 };
 const add=async()=>{
  if(lock.current||!uid||!focus)return;
  const cents=parseProfitPence(amount,{positive:true});
  if(!pending&&(!description.trim()||Array.from(description.trim()).length>300||cents===null)){setWriteError('Enter an expense description (up to 300 characters) and an amount from £0.01 to £1,000,000, using no more than two decimals.');return;}
  if(!pending&&!validProfitDate(spentOn)){setWriteError('Enter a real date in YYYY-MM-DD, no later than today.');return;}
  const payload=pending??{id:makeClientWriteId(),tradesperson_id:uid,invoice_id:focus.invoiceId,quote_id:focus.invoiceId?null:focus.quoteId,
   project_label:focus.subtitle,category,description:description.trim(),amount:(cents??0)/100,spent_on:spentOn};
  if(payload.tradesperson_id!==uid)return;
  lock.current=true;setSaving(true);setWriteError('');
  try{
   if(!await stillOwner(uid)){setWriteError('Reconnect to the same account before saving.');return;}
   setPending(payload);
   const confirmed=await saveProfitExpense<Cost>(
    ()=>supabase.from('trade_job_costs').insert(payload).select('*').single(),
    ()=>readOwned(payload.id,uid),payload);
   if(currentUser.current!==uid)return;
   setCosts(old=>[confirmed,...old.filter(c=>c.id!==confirmed.id)]);setAdding(false);resetDraft();
  }catch{if(currentUser.current===uid)setWriteError('Saving wasn’t confirmed. Retry this same expense to prevent duplicates.');}
  finally{lock.current=false;setSaving(false);}
 };
 const remove=(row:Cost)=>{
  if(!uid||lock.current||pending)return;
  Alert.alert('Remove cost entry?',row.description,[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:async()=>{
   if(lock.current||row.tradesperson_id!==uid)return;
   lock.current=true;setSaving(true);
   try{
    if(!await stillOwner(uid))throw new Error();
    let confirmed=false;
    try{
     const r=await supabase.from('trade_job_costs').delete().eq('id',row.id).eq('tradesperson_id',uid).select('id,tradesperson_id').maybeSingle();
     confirmed=!r.error&&r.data?.id===row.id&&r.data?.tradesperson_id===uid;
    }catch{/* Reconcile a missing response below. */}
    if(!confirmed){
     const check=await readOwned(row.id,uid);
     confirmed=!check.error&&check.data===null&&await stillOwner(uid);
    }
    if(!confirmed)throw new Error();
    if(currentUser.current===uid)setCosts(old=>old.filter(c=>c.id!==row.id));
   }catch{if(currentUser.current===uid)Alert.alert('Removal not confirmed','Try removing this same expense again.');}
   finally{lock.current=false;setSaving(false);}
  }}]);
 };
 return <View style={s.root}>
 <View style={s.header}><MotionPressable accessibilityLabel="Back" style={s.back} onPress={()=>pending?Alert.alert('Expense not confirmed','Retry this expense before leaving to avoid entering it twice.',[{text:'Stay',style:'cancel'},{text:'Leave anyway',onPress:goBack}]):goBack()}><ArrowLeft color={C.ink} size={23}/></MotionPressable>
 <View style={{flex:1}}><Text style={s.eyebrow}>BUSINESS TOOLS</Text><Text style={s.title}>Job profit</Text></View></View>
 {loading?<ActivityIndicator color={C.teal} size="large" style={{marginTop:65}}/>:loadError?<View style={s.page}><Text accessibilityRole="alert" style={s.explain}>{loadError}</Text><MotionPressable onPress={load} style={s.primary}><Text style={s.primaryText}>Reload job costs</Text></MotionPressable></View>:<ScrollView automaticallyAdjustKeyboardInsets refreshControl={<RefreshControl refreshing={false} onRefresh={()=>{if(!pending&&!saving)void load();}}/>} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
 <Text style={s.explain}>Know what a job is really worth. Record your actual material, labour and travel costs against each quote or invoice.</Text>
 {Object.values(limited).some(Boolean)?<Text accessibilityRole="alert" style={s.helper}>Only recent records are shown. Totals that could be incomplete are hidden.</Text>:null}
 <View style={s.stats}>
  <View style={[s.stat,{backgroundColor:"#DCEEE6"}]}><Text style={s.statLabel}>Issued invoices net of discount, ex VAT</Text><Text style={s.statAmount}>{pounds(totals.invoiced)}</Text></View>
  <View style={[s.stat,{backgroundColor:"#FBE7DF"}]}><Text style={s.statLabel}>Recorded costs</Text><Text style={s.statAmount}>{pounds(totals.recorded)}</Text></View>
 </View>
 <View style={s.collectNote}><Wallet size={20} color={C.teal}/><Text style={s.collectText}>Marked paid (ex VAT): <Text style={{fontWeight:'600'}}>{pounds(totals.collected)}</Text>. Invoice status only. This is not a payment-ledger cash total.</Text></View>
 <View style={s.collectNote}><Receipt size={20} color={C.teal}/><View style={{flex:1}}><Text style={s.collectText}>Recorded payment receipts (gross): <Text style={{fontWeight:'600'}}>{pounds(receiptSummary.recordedPence)}</Text>.</Text>{receiptSummary.review?<Text style={s.helper}>Payment records are incomplete or need review. Refresh before relying on receipts.</Text>:receiptSummary.unrecordedPaidPence?<Text style={s.helper}>{pounds(receiptSummary.unrecordedPaidPence)} marked paid has no matching recorded receipt amount. Do not treat it as recorded cash.</Text>:<Text style={s.helper}>Amounts recorded in Tradar, not independently bank verified.</Text>}</View></View>
 {unassigned.length?<><Text style={s.section}>Unassigned expenses</Text>
 <Text style={[s.helper,{marginBottom:10}]}>Business costs not assigned to a particular quote or invoice, including scanned receipts.</Text>
 {unassigned.slice(0,visibleUnassigned).map(row=><View style={s.expense} key={row.id}>
  <View style={s.expenseIcon}><Receipt size={20} color={C.teal}/></View><View style={{flex:1,minWidth:0}}>
  <Text style={s.expenseTitle}>{row.description}</Text><Text style={s.expenseSub}>{kindNames[row.category]} · {row.spent_on}</Text></View>
  <Text style={s.expensePrice}>{pounds(parseProfitPence(row.amount))}</Text>
  <MotionPressable accessibilityLabel={'Remove expense: '+row.description} disabled={!!pending||saving} onPress={()=>remove(row)} style={{padding:8}}><Trash2 size={17} color={C.coralDark}/></MotionPressable>
 </View>)}
 {visibleUnassigned<unassigned.length?<MotionPressable style={s.pickerRow} onPress={()=>setVisibleUnassigned(n=>n+20)}><Text>Show more unassigned expenses</Text></MotionPressable>:null}</>:null}
 {options.length?<>
 <Text style={s.section}>Which job are you checking?</Text>
 <MotionPressable disabled={!!pending||saving} onPress={()=>setShowPicker(!showPicker)} style={s.picker}><View style={{flex:1}}>
 <Text style={s.pickerTitle}>{focus?.label}</Text><Text style={s.pickerSub}>{focus?.subtitle}</Text></View>
 <ChevronDown size={21} color={C.teal}/></MotionPressable>
 {showPicker?<View style={s.pickerList}>{options.slice(0,visibleOptions).map(o=><MotionPressable key={o.key} disabled={!!pending||saving}
 onPress={()=>{setSelected(o.key);setScenarioExtra('');setScenarioHours('');setScenarioRate('');setShowPicker(false);setAdding(false);setVisibleCosts(20);resetDraft()}} style={s.pickerRow}>
 <Text style={s.pickerTitle}>{o.label}</Text><Text style={s.pickerSub}>{o.subtitle}</Text></MotionPressable>)}{visibleOptions<options.length?<MotionPressable style={s.pickerRow} onPress={()=>setVisibleOptions(n=>n+12)}><Text>Show more jobs</Text></MotionPressable>:null}</View>:null}
 <View style={s.profitPanel}>
 <Text style={s.panelOver}>JOB CONTRIBUTION · BEFORE OVERHEADS & TAX</Text>
 <Text style={[s.heroValue,contribution!==null&&contribution<0&&{color:'#F7B49F'}]}>{contribution!==null?pounds(contribution):limited.costs?'Incomplete cost history':focus?.status==='void'?'Invoice voided':!linked.length?'Add costs to calculate':'Contribution unavailable'}</Text>
 <View style={s.profitSplit}><View><Text style={[s.miniLabel,{color:'#BBD5D1'}]}>{focus?.status==='estimate'||focus?.status==='draft'?'Projected net sales ex VAT':'Issued net sales ex VAT'}</Text><Text style={s.miniValue}>{pounds(revenue)}</Text></View>
 <View><Text style={[s.miniLabel,{color:'#BBD5D1'}]}>Costs entered</Text><Text style={s.miniValue}>{pounds(spent)}</Text></View>
 <View><Text style={[s.miniLabel,{color:'#BBD5D1'}]}>Gross margin*</Text><Text style={s.miniValue}>{margin===null||!linked.length?'—':margin.toFixed(1)+'%'}</Text></View></View>
 <Text style={s.panelFoot}>*Estimated, only as complete as your entered costs. Excludes unrecorded expenses, overheads and tax. Quotes and drafts show potential revenue, not earned income.</Text>
 {focus?.invoiceId&&focus.quoteId&&!focus.carryQuote?<Text style={s.panelFoot}>Quote costs aren’t counted here because this invoice couldn’t be confirmed as the linked invoice.</Text>:null}
 </View>
 <View style={s.sectionRow}><Text style={s.section}>Job expenses</Text>
 <MotionPressable disabled={!!pending||saving} onPress={()=>{setAdding(!adding);if(adding)resetDraft();}} style={s.addSmall}><Plus size={16} color={C.teal}/><Text style={s.addSmallText}>Add cost</Text></MotionPressable></View>
 {adding?<View style={s.card}>
  <Text style={s.cardTitle}>Record an actual job cost</Text>
  <View style={s.kinds}>{(Object.keys(kindNames) as CostKind[]).map(k=><MotionPressable key={k}
   disabled={!!pending||saving} onPress={()=>setCategory(k)} style={[s.kind,category===k&&s.kindOn]}>
   <Text style={[s.kindText,category===k&&s.kindTextOn]}>{kindNames[k]}</Text></MotionPressable>)}</View>
  <Entry name="What was the expense?" disabled={!!pending||saving} value={description} onChange={setDescription} placeholder="e.g. 15mm copper pipe"/>
  <View style={s.two}><View style={{flex:1}}><Entry name="Cost (£)" decimal disabled={!!pending||saving} value={amount} onChange={setAmount} placeholder="26.50"/></View>
   <View style={{flex:1}}><Entry name="Date (YYYY-MM-DD)" disabled={!!pending||saving} value={spentOn} onChange={setSpentOn}/></View></View>
  <Text style={s.helper}>Enter the cost ex VAT if you reclaim VAT; otherwise include non-recoverable VAT. Record each cost only once.</Text>
  {writeError?<Text accessibilityRole="alert" style={s.helper}>{writeError}</Text>:null}
  <MotionPressable onPress={add} disabled={saving} style={s.primary}>
   {saving?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>{pending?'Retry same expense':'Save expense'}</Text>}</MotionPressable>
 </View>:null}
 {linked.length?linked.slice(0,visibleCosts).map(row=><View style={s.expense} key={row.id}>
  <View style={s.expenseIcon}><Receipt size={20} color={C.teal}/></View><View style={{flex:1}}>
  <Text style={s.expenseTitle}>{row.description}</Text><Text style={s.expenseSub}>{kindNames[row.category]} · {row.spent_on}</Text></View>
  <Text style={s.expensePrice}>{pounds(parseProfitPence(row.amount))}</Text>
  <MotionPressable accessibilityLabel={'Remove expense: '+row.description} disabled={!!pending||saving} onPress={()=>remove(row)} style={{padding:8}}><Trash2 size={17} color={C.coralDark}/></MotionPressable>
 </View>):<View style={s.empty}><Receipt size={30} color={C.teal}/><Text style={s.emptyTitle}>No costs entered for this job</Text>
 <Text style={s.emptyText}>Add materials, travel and labour to see a more useful job contribution figure.</Text></View>}
 {visibleCosts<linked.length?<MotionPressable style={s.pickerRow} onPress={()=>setVisibleCosts(n=>n+20)}><Text>Show more costs</Text></MotionPressable>:null}
 <View style={s.marginCard}><View style={{flexDirection:'row',alignItems:'center',gap:9,marginBottom:9}}>
  <TrendingUp size={21} color={C.teal}/><Text style={s.cardTitle}>Margin check</Text></View>
 <Text style={s.helper}>Use actual costs to see the sales price required for your target gross margin.</Text>
 <View style={{flexDirection:'row',alignItems:'center',gap:12,marginTop:11}}>
 <View style={{width:96}}><Entry decimal name="Target %" value={target} onChange={setTarget}/></View>
 <View style={{flex:1}}><Text style={s.miniLabel}>Required price ex VAT</Text><Text style={s.marginPrice}>{pounds(needed)}</Text></View></View>
 <Text style={s.helper}>Enter 0% to 99.99% and record costs to calculate an indicative price, rounded up to the next penny.</Text>
 <Text style={s.section}>What if costs rise?</Text>
 <Entry decimal name="Additional expected cost (£)" value={scenarioExtra} onChange={setScenarioExtra} placeholder="Other costs, optional · not saved"/>
 <View style={s.two}><View style={{flex:1}}><Entry decimal name="Remaining labour hours (optional)" value={scenarioHours} onChange={setScenarioHours}/></View><View style={{flex:1}}><Entry decimal name="Hourly labour cost (£, optional)" value={scenarioRate} onChange={setScenarioRate}/></View></View>
 <Text style={s.helper}>Only add future labour not already recorded. Enter both hours and cost, or leave both blank to omit labour. Blank other costs are omitted from this scenario, not known to be zero.</Text>
 {labourScenario?.state==='ready'&&labourScenario.hasLabour?<Text style={s.helper}>Additional labour {pounds(labourScenario.labourPence)} · other costs {pounds(labourScenario.otherPence)}{labourScenario.maxHoursHundredths!==null?' · conservative total additional labour limit at this rate: '+(labourScenario.maxHoursHundredths/100).toFixed(2)+' h':''}</Text>:null}
 {scenario?<View style={{gap:7}}><Text style={s.helper}>Projected costs {pounds(scenario.projected)} · contribution {pounds(scenario.contribution)}</Text><Text style={s.helper}>Projected margin {scenario.margin===null?'Not available':scenario.margin.toFixed(1)+'%'} · target price {pounds(scenario.required)}</Text>{scenario.headroom!==null?<Text style={[s.helper,{color:scenario.headroom<0?'#B65332':C.teal}]}>{scenario.headroom<0?pounds(-scenario.headroom)+' above target cost ceiling':pounds(scenario.headroom)+' cost headroom at this target'}</Text>:null}</View>:<Text style={s.helper}>Add recorded costs and use valid figures. To forecast labour, enter both hours and hourly cost.</Text>}
 <Text style={s.helper}>Scenario only. Does not change the quote, invoice or recorded expense. Include any unrecorded costs you expect; excludes overheads and tax unless you enter them.</Text></View>
 </>:<View style={s.empty}><AlertCircle size={32} color={C.teal}/><Text style={s.emptyTitle}>Start by creating a quote or invoice</Text>
 <Text style={s.emptyText}>Job profit links your income and expenses, so create an estimate or invoice first. Then come back to track the costs.</Text></View>}
 </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.proBackground},header:{flexDirection:'row',alignItems:'center',paddingVertical:15,...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},title:{color:C.ink,marginTop:3,...toolInterface.title},
 page:{paddingTop:8,paddingBottom:40,...toolInterface.content},explain:{color:C.muted,lineHeight:20,fontSize:13,marginBottom:18},
 stats:{flexDirection:'row',gap:11,marginBottom:12},stat:{flex:1,backgroundColor:'#FFFFFF',padding:16,...theme.shadow,...toolInterface.panel},
 statLabel:{fontSize:12,color:C.muted},statAmount:{fontWeight:'600',fontSize:20,color:C.ink,marginTop:8},
 collectNote:{flexDirection:'row',gap:11,alignItems:'center',backgroundColor:C.tealTint,padding:14,borderRadius:16},
 collectText:{fontSize:12,color:C.teal,lineHeight:18,flex:1},
 section:{color:C.ink,marginTop:23,marginBottom:12,...toolInterface.section},
 picker:{backgroundColor:'#FFFFFF',borderRadius:19,padding:16,flexDirection:'row',alignItems:'center',gap:10,...theme.shadow},
 pickerTitle:{color:C.ink,fontWeight:'600',fontSize:14},pickerSub:{color:C.muted,fontSize:12,marginTop:5},
 pickerList:{backgroundColor:'#FFFFFF',borderRadius:18,marginTop:5},
 pickerRow:{padding:13,borderBottomWidth:1,borderColor:C.line},
 profitPanel:{backgroundColor:C.darkTeal,borderRadius:27,marginTop:16,padding:21},
 panelOver:{color:'#B7DAD6',fontSize:10,fontWeight:'500',letterSpacing:.4},
 heroValue:{color:'#FFFFFF',fontSize:28,fontWeight:'600',marginTop:9},
 profitSplit:{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:9,marginTop:19},
 miniLabel:{color:C.muted,fontSize:11},miniValue:{color:'#FFFFFF',fontSize:14,fontWeight:'600',marginTop:5},
 panelFoot:{fontSize:10,color:'#BAD0CF',lineHeight:16,marginTop:19},
 sectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},addSmall:{flexDirection:'row',gap:4,alignItems:'center',marginTop:17},
 addSmallText:{color:C.teal,fontWeight:'600',fontSize:13},
 card:{backgroundColor:'#FFFFFF',padding:18,marginBottom:13,...theme.shadow,...toolInterface.panel},
 cardTitle:{color:C.ink,...toolInterface.section},
 kinds:{flexDirection:'row',flexWrap:'wrap',gap:7,marginTop:16,marginBottom:15},
 kind:{borderRadius:17,paddingHorizontal:11,paddingVertical:9,borderColor:C.line,borderWidth:1},
 kindOn:{borderColor:C.teal,backgroundColor:C.tealTint},kindText:{color:C.muted,fontSize:11,fontWeight:'600'},kindTextOn:{color:C.teal},
 field:{marginBottom:12},label:{color:C.ink,marginBottom:7,...toolInterface.label},
 input:{color:C.ink,...toolInterface.input},
 two:{flexDirection:'row',gap:10},helper:{fontSize:11,color:C.muted,lineHeight:18},
 primary:{backgroundColor:C.darkTeal,marginTop:17,alignItems:'center',justifyContent:'center',...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 expense:{backgroundColor:'#FFFFFF',borderRadius:19,padding:14,marginBottom:9,flexDirection:'row',alignItems:'center',gap:9},
 expenseIcon:{width:38,height:38,borderRadius:13,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 expenseTitle:{fontWeight:'600',color:C.ink,fontSize:13},expenseSub:{fontSize:11,color:C.muted,marginTop:4},
 expensePrice:{fontWeight:'600',color:C.ink,fontSize:13},
 empty:{alignItems:'center',padding:26,backgroundColor:'#FFFFFF',gap:10,...toolInterface.panel},
 emptyTitle:{textAlign:'center',color:C.ink,...toolInterface.section},
 emptyText:{fontSize:12,lineHeight:19,textAlign:'center',color:C.muted},
 marginCard:{backgroundColor:C.tealTint,borderRadius:24,padding:17,marginTop:19},
 marginPrice:{fontWeight:'600',fontSize:23,color:C.teal,marginTop:4}
});
