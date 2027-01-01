import {toolInterface} from './ToolInterface';
import {useSwipeActions} from './SwipeNavigation';
import {recordPence,sumRecordedPayments} from './lib/invoiceLedger.mjs';
import {linePence,documentPricePence,documentQuantity,documentPercentPence,documentTotalsFit,civilDocumentDate,ukDocumentToday,offsetDocumentDate} from './lib/documentMoney.mjs';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import type {ScrollViewInstance} from 'react-native';
import { ArrowLeft, Check, ChevronRight, FileText, Plus, RefreshCw, Share2, Trash2 } from 'lucide-react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { WebView } from 'react-native-webview';
import { MotionPressable } from './Motion';
import { supabase } from './lib/supabase';
import {watchWorkspace} from './lib/workspaceSync';
import { theme } from './theme';
import {formatTradeQuantity,hasInvalidTradeQuantity,unitOptionLabel} from './lib/documentUnits';
import {invoiceHtml} from './lib/tradarrInvoicePdf';
import {FormFlowSteps,FormFlowFooter,useInlineDocumentFooter,DocumentPreviewRegion} from './PremiumFormFlow';
import {SavedWorkLibrary,SaveWorkPreset,DocumentPresetBar,type WorkHistory,type WorkLine} from './SavedWorkLibrary';
import InvoiceComposerOverview from './InvoiceComposerOverview';
import InvoicePaymentModal from './InvoicePaymentModal';
import {readPendingInvoicePayment} from './lib/invoicePayment.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
import type {VoiceDraft} from './NextWorkflowScreen';

function invoicePaymentTotals(rows:Array<{id:string;invoice_id:string;amount:unknown}>):Record<string,number>|null{
 const groups=new Map<string,Array<{id:string;amount:unknown}>>(),seen=new Map<string,string>();
 for(const p of rows){if(!p.invoice_id||!p.id||seen.has(p.id)&&seen.get(p.id)!==p.invoice_id)return null;seen.set(p.id,p.invoice_id);const group=groups.get(p.invoice_id)||[];group.push(p);groups.set(p.invoice_id,group);}
 const result:Record<string,number>={};
 for(const [id,group] of groups){const cents=sumRecordedPayments(group);if(cents===null)return null;result[id]=cents/100;}
 return result;
}
type InvoiceLineKind = 'labour' | 'material' | 'other';
type LineItem = { kind?: InvoiceLineKind; description: string; quantity: number; unit_price: number; unit?: string };
type EditableLine = { kind: InvoiceLineKind; description: string; quantity: string; unit_price: string; unit: string };
const labelForKind = (kind: InvoiceLineKind) => kind === 'labour' ? 'Labour' : kind === 'material' ? 'Materials' : 'Other charges';
type InvoiceCustomerDetails = { source_kind: 'job' | 'urgent'; source_id: string; customer_name: string; billing_address: string };
type SavedCustomer = { id: string; name: string; email: string | null; address: string | null };
type AppJob = {
  key: string; id: string; kind: 'job' | 'urgent'; customer_id: string;
  trade: string; issue: string; customerName: string; address: string; suggestedPrice: number;
};
type Invoice = {
  id: string; invoice_no: number; tradesperson_id: string; quote_id?: string|null;
  source: 'external' | 'app'; app_job_id: string | null; urgent_request_id: string | null;
  business_name: string; business_legal_name: string | null; business_address: string;
  business_email: string | null; business_phone: string | null; vat_number: string | null;
  customer_name: string; customer_email: string | null; customer_address: string;
  description: string | null; items: LineItem[];
  invoice_date: string; service_date: string; due_date: string;
  vat_rate: number; subtotal: number; vat_amount: number; total: number;
  payment_details: string | null; notes: string | null;
  status: 'draft' | 'sent' | 'paid' | 'void'; created_at: string;
  discount_amount?: number; deposit_requested?: number;
  invoice_details?: {companyNumber?:string;jobReference?:string;purchaseOrder?:string;workAddress?:string;workStartDate?:string;paymentTerms?:string;bankName?:string;accountName?:string;sortCode?:string;accountNumber?:string;paymentReference?:string};
};

const money = (n: number) => '£' + Number(n || 0).toFixed(2);
const dateToday=()=>ukDocumentToday();
const datePlusDays=(days:number)=>offsetDocumentDate(dateToday(),days);
const invoiceNumber=(n:number)=>'INV-'+String(n).padStart(5,'0');
const dateFromInvoice=(value:string,days:number)=>offsetDocumentDate(civilDocumentDate(value)?value:dateToday(),days);
const safe = (v: unknown) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
const htmlText = (v: unknown) => safe(v).replace(/\n/g, '<br/>');
const validDate=civilDocumentDate;
const invoiceStatusLabel = (status: Invoice['status']) =>
  status === 'draft' ? 'READY TO SEND' :
  status === 'sent' ? 'SENT · UNPAID' :
  status === 'paid' ? 'PAID' : 'VOID';


function Field({ label, value, onChange, placeholder, multi, numeric, required }: {
  label: string; value: string; onChange: (v: string) => void;
  placeholder?: string; multi?: boolean; numeric?: boolean; required?: boolean;
}) {
  return <View style={s.field}><Text style={s.fieldLabel}>{label}{required ? ' *' : ''}</Text>
    <TextInput style={[s.input, multi && s.multiInput]} value={value} onChangeText={onChange}
      placeholder={placeholder || ''} placeholderTextColor="#8B9B9C"
      keyboardType={numeric ? 'decimal-pad' : 'default'} multiline={multi} textAlignVertical={multi ? 'top' : 'center'}
      autoCapitalize={numeric ? 'none' : 'sentences'} />
  </View>;
}
function Pill({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return <MotionPressable onPress={onPress} style={[s.pill, active && s.pillActive]}>
    <Text style={[s.pillText, active && s.pillTextActive]}>{label}</Text>
  </MotionPressable>;
}

export default function TradeInvoicesScreen({ goBack, initialPreviewId, initialCreate=false, initialVoiceDraft, jobTarget, onCreateOpened, returnFromPreview=false }: { goBack: () => void; initialPreviewId?: string | null; initialCreate?:boolean; initialVoiceDraft?:VoiceDraft|null; jobTarget?:import('./lib/jobStageTools').JobDocumentTarget|null; onCreateOpened?:()=>void;returnFromPreview?:boolean }) {
  const handledCreate=useRef(false);
  const preserveVoiceLines=useRef(false);
  const [loading, setLoading] = useState(true);
  const [loadAttempt,setLoadAttempt]=useState(0);
  const [readIssue,setReadIssue]=useState('');
  const [listReady,setListReady]=useState(false);
  const [ledgerReady,setLedgerReady]=useState(false);
  const [focusedLedgerReady,setFocusedLedgerReady]=useState(false);
  const [checkingBalance,setCheckingBalance]=useState<string|null>(null);
  const paymentCheck=useRef(false);
  const invoiceAccount=useRef('');
  const retryLoad=()=>{setLoading(true);setReadIssue('');setLoadAttempt(attempt=>attempt+1);};

  const [saving, setSaving] = useState(false);
  const [sharing, setSharing] = useState<string | null>(null);
  const [screen, setScreen] = useState<'list' | 'create' | 'draftPreview' | 'preview'>('list');
  const [formStep,setFormStep]=useState(0);
  const formScrollRef=useRef<ScrollViewInstance>(null);
 const inlineFooter=useInlineDocumentFooter();
  const [expandedUnitLine,setExpandedUnitLine]=useState<number|null>(null);
  const [showBusinessDetails,setShowBusinessDetails]=useState(false);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [workHistory,setWorkHistory]=useState<WorkHistory[]>([]);
  const [editingDraftId,setEditingDraftId]=useState<string|null>(null);
  const [jobs, setJobs] = useState<AppJob[]>([]);
  const [savedCustomers, setSavedCustomers] = useState<SavedCustomer[]>([]);
  const [customerBookOpen, setCustomerBookOpen] = useState(false);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [userId, setUserId] = useState('');
  const [paymentInvoice,setPaymentInvoice]=useState<{id:string;remaining:number;total:number}|null>(null);
  const completedPayments=useRef(new Map<string,number>());
  const [source, setSource] = useState<'external' | 'app'>('external');
  const [selectedJob, setSelectedJob] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [companyNumber,setCompanyNumber]=useState('');
  const [jobReference,setJobReference]=useState('');
  const [purchaseOrder,setPurchaseOrder]=useState('');
  const [workAddress,setWorkAddress]=useState('');
  const [workStartDate,setWorkStartDate]=useState('');
  const [paymentTerms,setPaymentTerms]=useState('');
  const [bankName,setBankName]=useState('');
  const [accountName,setAccountName]=useState('');
  const [sortCode,setSortCode]=useState('');
  const [accountNumber,setAccountNumber]=useState('');
  const [paymentReference,setPaymentReference]=useState('');
  const [vatNumber, setVatNumber] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [description, setDescription] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(dateToday());
  const [serviceDate, setServiceDate] = useState(dateToday());
  const [dueDate, setDueDate] = useState(datePlusDays(14));
  const [vatRate, setVatRate] = useState(0);
  const [discountInput, setDiscountInput] = useState('0');
  const [depositInput, setDepositInput] = useState('0');
  const [paymentTotals, setPaymentTotals] = useState<Record<string,number>>({});
  const [paymentDetails, setPaymentDetails] = useState('');
  const [includePaymentDetails, setIncludePaymentDetails] = useState(false);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<EditableLine[]>([{ kind: 'labour', description: '', quantity: '1', unit_price: '', unit: 'job' }]);

  const breakdown = useMemo(() => {
    const pence = { labour: 0, material: 0, other: 0 };
    lines.forEach(line => { pence[line.kind] += linePence(line); });
    return { labour: pence.labour / 100, material: pence.material / 100, other: pence.other / 100 };
  }, [lines]);
  const subtotalPence=lines.reduce((sum,line)=>sum+linePence(line),0);
  const subtotal=subtotalPence/100;
  const discountPence=documentPricePence(discountInput.trim()||'0',999999999999);
  const enteredDiscount=discountPence===null?NaN:discountPence/100;
  const appliedDiscountPence=discountPence===null?0:Math.min(subtotalPence,discountPence);
  const discount=appliedDiscountPence/100,netPence=Math.max(0,subtotalPence-appliedDiscountPence),net=netPence/100;
  const vatPence=documentPercentPence(netPence,vatRate*100)??0,vat=vatPence/100,total=(netPence+vatPence)/100;

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const { data: auth,error:authError } = await supabase.auth.getUser();
        const user = auth.user;
        if (!alive) return;
        const nextOwner=!authError?user?.id||'':'';
        if(invoiceAccount.current!==nextOwner){
          invoiceAccount.current=nextOwner;
          setUserId(nextOwner);setInvoices([]);setPaymentTotals({});setListReady(false);
          setLedgerReady(false);setFocusedLedgerReady(false);setSelectedInvoiceId(null);setPaymentInvoice(null);
          completedPayments.current.clear();
        }
        if(authError)throw authError;
        if(!user){
          setUserId('');setInvoices([]);setPaymentTotals({});setListReady(false);
          setLedgerReady(false);setFocusedLedgerReady(false);setReadIssue('Sign in to view your invoices.');
          return;
        }
        setUserId(user.id);
        const [saved, profile, business, regular, urgent, customerDetails, privateCustomers, invoicePayments, previousQuotes] = await Promise.all([
          (jobTarget?supabase.from('trade_invoices').select('*').eq('tradesperson_id', user.id)
            .eq(jobTarget.kind==='job'?'app_job_id':'urgent_request_id',jobTarget.id):
            supabase.from('trade_invoices').select('*').eq('tradesperson_id', user.id))
            .order('created_at', { ascending: false }).limit(100),
          supabase.from('profiles').select('first_name, last_name, phone').eq('id', user.id).maybeSingle(),
          supabase.from('tradesperson_profiles').select('business_name, display_name, public_phone, primary_trade').eq('user_id', user.id).maybeSingle(),
          (()=>{const query=supabase.from('jobs').select('id,customer_id,trade,issue,location_label,standard_price,route_price,job_mode,status').eq('accepted_tradesperson_id', user.id);
            return (jobTarget?.kind==='job'?query.eq('id',jobTarget.id):query).order('created_at', { ascending: false }).limit(30);})(),
          (()=>{const query=supabase.from('urgent_requests').select('id,customer_id,trade,issue,location_label,status').eq('accepted_tradesperson_id', user.id);
            return (jobTarget?.kind==='urgent'?query.eq('id',jobTarget.id):query).order('created_at', { ascending: false }).limit(30);})(),
          supabase.rpc('trade_invoice_customer_details'),
          supabase.from('trade_customers').select('id,name,email,address').eq('tradesperson_id', user.id).order('name'),
          supabase.from('trade_invoice_payments').select('id,invoice_id,amount').eq('tradesperson_id',user.id).limit(500),
          supabase.from('trade_quotes').select('id,items,created_at,status').eq('tradesperson_id',user.id).order('created_at',{ascending:false}).limit(100),
        ]);
        if (!alive) return;
        if(saved.error){
          setReadIssue('Check your connection and try loading invoices again.');
        }else{
          setReadIssue('');
          setListReady(true);
        }
        const latestDocs=(saved.data||[]) as Invoice[];
        let docs=latestDocs;
        let focusTotal:number|undefined;
        if(initialPreviewId){
          const [exact,paidForInvoice]=await Promise.all([
            supabase.from('trade_invoices').select('*').eq('tradesperson_id',user.id).eq('id',initialPreviewId).maybeSingle(),
            supabase.from('trade_invoice_payments').select('id,amount').eq('tradesperson_id',user.id).eq('invoice_id',initialPreviewId).limit(1000)
          ]);
          if(!alive)return;
          if(!exact.error&&exact.data&&!paidForInvoice.error){
            const focused=exact.data as Invoice;
            docs=[...latestDocs.filter(doc=>doc.id!==focused.id),focused];
            const cents=paidForInvoice.data&&paidForInvoice.data.length<1000?sumRecordedPayments(paidForInvoice.data):null;
            if(cents!==null)focusTotal=cents/100;
          }else{
            Alert.alert('Could not open this invoice','The invoice or its payment history could not be verified.');
          }
        }
        setFocusedLedgerReady(focusTotal!==undefined);
        if(!saved.error||focusTotal!==undefined){
          setInvoices(current=>saved.error?[...current.filter(doc=>doc.id!==initialPreviewId),...docs]:docs);
          setWorkHistory([...(docs||[]).map(d=>({...d,_kind:'invoice'})),...(previousQuotes.data||[]).map(d=>({...d,_kind:'quote'}))]);
        }
        const totals=!invoicePayments.error&&invoicePayments.data&&invoicePayments.data.length<500?invoicePaymentTotals(invoicePayments.data):null;
        setLedgerReady(totals!==null&&docs.every(doc=>recordPence(doc.total)!==null&&(totals[doc.id]||0)<=Number(doc.total)));
        if (totals) {
          if(initialPreviewId&&focusTotal!==undefined)totals[initialPreviewId]=focusTotal;
          setPaymentTotals(totals);
        }else if(initialPreviewId&&focusTotal!==undefined){
          setPaymentTotals({[initialPreviewId]:focusTotal});
        }
        setSavedCustomers((privateCustomers.data || []) as SavedCustomer[]);
        if (initialPreviewId && focusTotal!==undefined) {
          setSelectedInvoiceId(initialPreviewId);
          setScreen('preview');
        }
        const last = latestDocs[0];
        setBusinessName(last?.business_name || business.data?.business_name || business.data?.display_name || '');
        setLegalName(last?.business_legal_name || [profile.data?.first_name, profile.data?.last_name].filter(Boolean).join(' '));
        setBusinessAddress(last?.business_address || '');
        setBusinessEmail(last?.business_email || user.email || '');
        setBusinessPhone(last?.business_phone || business.data?.public_phone || profile.data?.phone || '');
        setVatNumber(last?.vat_number || '');
        setPaymentDetails(last?.payment_details || '');
        setCompanyNumber(last?.invoice_details?.companyNumber || '');
        setPaymentTerms(last?.invoice_details?.paymentTerms || '');
        setBankName(last?.invoice_details?.bankName || '');
        setAccountName(last?.invoice_details?.accountName || '');
        setSortCode(last?.invoice_details?.sortCode || '');
        setAccountNumber(last?.invoice_details?.accountNumber || '');
        const raw: AppJob[] = [
          ...(regular.data || []).map(j => ({ key: 'job:' + j.id, id: j.id, kind: 'job' as const,
            customer_id: j.customer_id, trade: j.trade, issue: j.issue, customerName: '',
            address: j.location_label || '', suggestedPrice: Number(j.job_mode === 'route' ? j.route_price : j.standard_price) || 0 })),
          ...(urgent.data || []).map(j => ({ key: 'urgent:' + j.id, id: j.id, kind: 'urgent' as const,
            customer_id: j.customer_id, trade: j.trade, issue: j.issue, customerName: '',
            address: j.location_label || '', suggestedPrice: 0 })),
        ];
        // Customer details are supplied only for jobs accepted by this tradesperson.
        // The secure RPC avoids exposing unrelated customer profiles via RLS.
        const byJob = new Map<string, InvoiceCustomerDetails>(
          ((customerDetails.data || []) as InvoiceCustomerDetails[]).map(p => [p.source_kind + ':' + p.source_id, p])
        );
        for (const job of raw) {
          const details = byJob.get(job.key);
          if (details) {
            job.customerName = details.customer_name || '';
            job.address = details.billing_address || job.address;
          }
        }
        if (alive) setJobs(raw);
      } catch (e) {
        if(alive){setReadIssue('Your invoices could not be loaded. Check your connection and try again.');setLedgerReady(false);setFocusedLedgerReady(false);}
      } finally { if (alive) setLoading(false); }
    };
    load();
    return () => { alive = false; };
  }, [loadAttempt]);

  // Only refresh server records. Never reset fields in an invoice being edited.
  useEffect(()=>{
    if(!userId||loading)return;
    return watchWorkspace(userId,async(isActive)=>{
      const [saved,quotes,payments,exact,exactPayments]=await Promise.all([
        supabase.from('trade_invoices').select('*').eq('tradesperson_id',userId).order('created_at',{ascending:false}).limit(100),
        supabase.from('trade_quotes').select('id,items,created_at,status').eq('tradesperson_id',userId).order('created_at',{ascending:false}).limit(100),
        supabase.from('trade_invoice_payments').select('id,invoice_id,amount').eq('tradesperson_id',userId).limit(500),
        initialPreviewId?supabase.from('trade_invoices').select('*').eq('tradesperson_id',userId).eq('id',initialPreviewId).maybeSingle():Promise.resolve(null),
        initialPreviewId?supabase.from('trade_invoice_payments').select('id,amount').eq('tradesperson_id',userId).eq('invoice_id',initialPreviewId).limit(1000):Promise.resolve(null),
      ]);
      if(!isActive())return;
      setReadIssue(saved.error?'Showing the last available records, if any.':'');
      if(!saved.error)setListReady(true);
      const totals=!payments.error&&payments.data&&payments.data.length<500?invoicePaymentTotals(payments.data):null;
      const exactCents=exactPayments&&!exactPayments.error&&exactPayments.data&&exactPayments.data.length<1000?sumRecordedPayments(exactPayments.data):null;
      setLedgerReady(totals!==null&&!saved.error&&((saved.data||[]) as Invoice[]).every(doc=>recordPence(doc.total)!==null&&(totals[doc.id]||0)<=Number(doc.total)));
      setFocusedLedgerReady(exactCents!==null);
      if(!saved.error)setInvoices(current=>{
        const loaded=(saved.data||[]) as Invoice[];
        const fresh=initialPreviewId&&exact&&!exact.error?loaded.filter(doc=>doc.id!==initialPreviewId):loaded;
        const focused=exact&&!exact.error?exact.data as Invoice|null:initialPreviewId?current.find(doc=>doc.id===initialPreviewId):null;
        // The normal list is capped at 100. Fetch the focused invoice separately
        // on workspace refresh instead of relying on that bounded list.
        const records=focused&&!fresh.some(doc=>doc.id===focused.id)?[...fresh,focused]:fresh;
        return records.map(doc=>doc.status==='sent'&&completedPayments.current.has(doc.id)?{...doc,status:'paid'}:doc);
      });
      if(!saved.error&&!quotes.error)setWorkHistory([...(saved.data||[]).map(d=>({...d,_kind:'invoice'})),...(quotes.data||[]).map(d=>({...d,_kind:'quote'}))]);
      if(totals){completedPayments.current.forEach((value,id)=>{totals[id]=Math.max(totals[id]||0,value);});
                setPaymentTotals(previous=>{
          if(!initialPreviewId)return totals;
          const focusedTotal=exactCents!==null?exactCents/100:previous[initialPreviewId];
          return focusedTotal==null?totals:{...totals,[initialPreviewId]:Math.max(focusedTotal,completedPayments.current.get(initialPreviewId)||0)};
        });}

    });
  },[userId,loading]);

  const relevantInvoices=jobTarget?invoices.filter(doc=>
    (jobTarget.kind==='job'?doc.app_job_id:doc.urgent_request_id)===jobTarget.id):invoices;
  const relevantJobs=jobTarget?jobs.filter(job=>jobTarget.id===job.id&&jobTarget.kind===job.kind):jobs;
  const pickJob = (job: AppJob) => {
    setSelectedCustomerId(null);
    setSelectedJob(job.key);
    setCustomerName(job.customerName || '');
    setCustomerAddress(job.address || '');
    setWorkAddress(job.address || '');
    if(!preserveVoiceLines.current){setDescription(job.issue);
    setLines([{ kind: 'labour', description: job.issue, quantity: '1', unit_price: job.suggestedPrice ? String(job.suggestedPrice) : '', unit: 'job' }]);}
  };
  const startNew = () => {
    preserveVoiceLines.current=false;
    setEditingDraftId(null);
    setSource('external'); setSelectedJob(null); setSelectedCustomerId(null); setCustomerBookOpen(false); setCustomerName(''); setCustomerAddress('');
    setCustomerEmail(''); setDescription(''); setNotes('');
    setJobReference('');setPurchaseOrder('');setWorkAddress('');setWorkStartDate('');setPaymentReference('');
    setIncludePaymentDetails(false); setSelectedInvoiceId(null);
    setInvoiceDate(dateToday()); setServiceDate(dateToday()); setDueDate(datePlusDays(14));
    setLines([{ kind: 'labour', description: '', quantity: '1', unit_price: '', unit: 'job' }]);
    setDiscountInput('0');setDepositInput('0');
    setFormStep(-1);setExpandedUnitLine(null);setShowBusinessDetails(!businessName.trim()||!businessAddress.trim());
    if(jobTarget){
      setSource('app');
      const job=jobs.find(candidate=>candidate.id===jobTarget.id&&candidate.kind===jobTarget.kind);
      if(job)pickJob(job);else setDescription(jobTarget.title);
    }
    setScreen('create');
  };
  // Wait for business defaults, then consume a new-draft shortcut exactly once.
  useEffect(()=>{
    if(!initialCreate||loading||!userId||!listReady||handledCreate.current)return;
    handledCreate.current=true;
    if(!initialPreviewId&&screen==='list'){
      startNew();
      if(initialVoiceDraft?.lines.length){preserveVoiceLines.current=true;setDescription(initialVoiceDraft.description);setLines(initialVoiceDraft.lines.map(line=>({kind:line.kind,description:line.description,quantity:String(line.quantity),unit_price:String(line.unit_price),unit:line.unit})));}
    }
    onCreateOpened?.();
  },[initialCreate,loading,userId,listReady,initialPreviewId,screen,initialVoiceDraft]);
  const changeLine = (index: number, patch: Partial<EditableLine>) =>
    setLines(existing => existing.map((item, i) => i === index ? { ...item, ...patch } : item));
  const addLine = (kind: InvoiceLineKind, description = '') => {
    const newLine: EditableLine = { kind, description, quantity: '1', unit_price: '', unit: kind === 'labour' ? 'job' : 'each' };
    setLines(existing => {
      // Adding a task should replace the empty starter row, not leave a blank
      // required line that blocks creating the invoice.
      if (existing.length === 1 && !existing[0].description.trim() && !existing[0].unit_price.trim()) {
        return [newLine];
      }
      return [...existing, newLine];
    });
  };

  const editableFrom=(doc:Invoice)=>{
    preserveVoiceLines.current=false;
    const locked=doc.status!=='draft'||!!doc.quote_id;
    setEditingDraftId(locked?null:doc.id);
    setSelectedInvoiceId(null);
    setSource(locked?'external':doc.source);
    setSelectedJob(!locked&&doc.source==='app'?
      (doc.app_job_id?'job:'+doc.app_job_id:doc.urgent_request_id?'urgent:'+doc.urgent_request_id:null):null);
    setSelectedCustomerId(locked?null:(doc as any).customer_id||null);
    setCustomerName(doc.customer_name||'');setCustomerAddress(doc.customer_address||'');setCustomerEmail(doc.customer_email||'');
    setBusinessName(doc.business_name||'');setLegalName(doc.business_legal_name||'');
    setBusinessAddress(doc.business_address||'');setBusinessEmail(doc.business_email||'');setBusinessPhone(doc.business_phone||'');
    setVatNumber(doc.vat_number||'');setVatRate(Number(doc.vat_rate)||0);
    setDescription(doc.description||'');setNotes(locked?'Correction based on '+invoiceNumber(doc.invoice_no)+(doc.notes?'\n'+doc.notes:''):doc.notes||'');
    setInvoiceDate(locked?dateToday():doc.invoice_date);setServiceDate(doc.service_date||dateToday());
    setDueDate(locked?datePlusDays(14):doc.due_date);
    setDiscountInput(String(doc.discount_amount||0));setDepositInput(String(doc.deposit_requested||0));
    setPaymentDetails(doc.payment_details||'');
    setIncludePaymentDetails(!!(doc.payment_details||doc.invoice_details?.bankName||doc.invoice_details?.accountName));
    const d=doc.invoice_details||{};
    setCompanyNumber(d.companyNumber||'');setJobReference(d.jobReference||'');setPurchaseOrder(d.purchaseOrder||'');
    setWorkAddress(d.workAddress||'');setWorkStartDate(d.workStartDate||'');setPaymentTerms(d.paymentTerms||'');
    setBankName(d.bankName||'');setAccountName(d.accountName||'');setSortCode(d.sortCode||'');
    setAccountNumber(d.accountNumber||'');setPaymentReference(d.paymentReference||'');
    setLines((doc.items||[]).length?(doc.items||[]).map(line=>({kind:line.kind||'other',description:line.description,
      quantity:String(line.quantity),unit_price:String(line.unit_price),unit:line.unit||'item'})):
       [{kind:'labour',description:'',quantity:'1',unit_price:'',unit:'job'}]);
    setFormStep(-1);setShowBusinessDetails(false);setScreen('create');
    if(locked)Alert.alert('New corrected invoice','The original issued invoice is protected. This is a new editable draft with a new invoice number when saved. The original remains in your records.');
  };
  const addSavedBundle=(items:WorkLine[])=>setLines(old=>{
    const valid=old.filter(v=>v.description.trim()||v.unit_price.trim());
    return [...valid,...items.map(line=>({kind:line.kind||'other',description:line.description,quantity:String(line.quantity),unit_price:String(line.unit_price),unit:line.unit||'item'}))];
  });
  const addSavedLine=(line:WorkLine)=>addSavedBundle([line]);
  const invoiceSetup={
    businessName,legalName,businessAddress,businessEmail,businessPhone,companyNumber,vatNumber,
    customerName,customerAddress,customerEmail,description,invoiceDate,serviceDate,dueDate,
    vatRate,discountInput,depositInput,paymentDetails,includePaymentDetails,notes,
    invoiceDetails:{companyNumber,jobReference,purchaseOrder,workAddress,workStartDate,paymentTerms,
     bankName,accountName,sortCode,accountNumber,paymentReference},
    lines
  };
  const applyInvoiceSetup=(v:any)=>{
    if(!v||typeof v!=='object')return;
    setBusinessName(String(v.businessName||''));setLegalName(String(v.legalName||''));
    setBusinessAddress(String(v.businessAddress||''));setBusinessEmail(String(v.businessEmail||''));
    setBusinessPhone(String(v.businessPhone||''));setVatNumber(String(v.vatNumber||''));
    setCustomerName(String(v.customerName||''));setCustomerAddress(String(v.customerAddress||''));
    setCustomerEmail(String(v.customerEmail||''));setDescription(String(v.description||''));
    setVatRate([0,5,20].includes(Number(v.vatRate))?Number(v.vatRate):0);
    setDiscountInput(String(v.discountInput||'0'));setDepositInput(String(v.depositInput||'0'));
    setPaymentDetails(String(v.paymentDetails||''));setIncludePaymentDetails(Boolean(v.includePaymentDetails));
    setNotes(String(v.notes||''));
    const d=v.invoiceDetails||{};
    setCompanyNumber(String(d.companyNumber||''));setJobReference(String(d.jobReference||''));
    setPurchaseOrder(String(d.purchaseOrder||''));setWorkAddress(String(d.workAddress||''));
    setWorkStartDate(String(d.workStartDate||''));setPaymentTerms(String(d.paymentTerms||''));
    setBankName(String(d.bankName||''));setAccountName(String(d.accountName||''));
    setSortCode(String(d.sortCode||''));setAccountNumber(String(d.accountNumber||''));
    setPaymentReference(String(d.paymentReference||''));
    if(Array.isArray(v.lines)&&v.lines.length)setLines(v.lines.slice(0,100).map((line:any)=>({
      kind:['labour','material','other'].includes(line.kind)?line.kind:'other',
      description:String(line.description||''),quantity:String(line.quantity||1),
      unit_price:String(line.unit_price??''),unit:String(line.unit||'item')})));
    // Reset dates for new invoices. Presets never silently reissue a previous date or number.
    setInvoiceDate(dateToday());setServiceDate(dateToday());setDueDate(datePlusDays(14));
    setEditingDraftId(null);setSource('external');setSelectedJob(null);setSelectedCustomerId(null);
    setFormStep(-1);
  };
  const sharePdf = async (doc: Invoice) => {
    if (sharing) return;
    setSharing(doc.id);
    try {
      const html = invoiceHtml(doc,verifiedBalance(doc)?paymentTotals[doc.id]||0:null);
      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
      } else {
        const file = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: 'Share ' + invoiceNumber(doc.invoice_no) });
        } else {
          await Print.printAsync({ html });
        }
      }
    } catch (error) { Alert.alert('Could not open PDF', String(error)); }
    finally { setSharing(null); }
  };

  const createInvoice = async () => {
    if (!userId || saving) return;
    if (!businessName.trim() || !businessAddress.trim() || !customerName.trim() || !customerAddress.trim()) {
      Alert.alert('Complete the invoice', 'Business name and address, plus customer name and address, are required.'); return;
    }
    if (workStartDate && (!validDate(workStartDate) || workStartDate>serviceDate)) {
      Alert.alert('Check work dates','The work start date must be valid and no later than the completion date.');return;
    }
    if (![invoiceDate, serviceDate, dueDate].every(validDate)||dueDate<invoiceDate) {
      Alert.alert('Check dates', 'Use real dates in YYYY-MM-DD format, with the due date on or after the invoice date.'); return;
    }
    if (!Number.isFinite(enteredDiscount) || enteredDiscount < 0 || enteredDiscount > subtotal) {
      Alert.alert('Invalid discount','The discount must be between £0 and the subtotal.');return;
    }
    const depositPence=documentPricePence(depositInput.trim()||'0',999999999999);
    const requestedDeposit=depositPence===null?NaN:depositPence/100;
    if (!Number.isFinite(requestedDeposit) || requestedDeposit<0 || requestedDeposit>total) {
      Alert.alert('Invalid deposit','A deposit must be between £0 and the invoice total.');return;
    }
    if (vatRate && !vatNumber.trim()) {
      Alert.alert('VAT registration needed', 'Only VAT-registered businesses should charge VAT. Enter your VAT number or select No VAT.'); return;
    }
    const items = lines.map(l => ({
      kind: l.kind, description: l.description.trim(), quantity: documentQuantity(l.quantity)??0,
      unit_price:(documentPricePence(l.unit_price)??-100)/100, unit:l.unit
    }));
    if (!items.length || items.some(l => !l.description || hasInvalidTradeQuantity(l.quantity,l.unit) ||
      !Number.isFinite(l.unit_price) || l.unit_price < 0 || l.unit_price > 1000000 || l.quantity > 100000)) {
      Alert.alert('Check the breakdown','Give each line a clear description, valid quantity and price. A fixed-price job must have quantity 1; choose a per-item unit for multiple radiators or valves.'); return;
    }
    if(!documentTotalsFit(subtotal,discount,vat,total,requestedDeposit)){Alert.alert('Invoice total too large','Split the work into appropriately sized documents.');return;}
    if (!total && !items.some(l => l.unit_price > 0)) {
      Alert.alert('Enter a charge', 'Add at least one priced item.'); return;
    }
    const job = jobs.find(j => j.key === selectedJob);
    if (source === 'app' && !job) { Alert.alert('Select a job', 'Choose one of your accepted Tradarr jobs, or select Outside Tradarr.'); return; }
    setSaving(true);
    try {
      const payload = {
        tradesperson_id: userId, invoice_no: 0, customer_id: source === 'external' ? selectedCustomerId : null,
        source, app_job_id: source === 'app' && job?.kind === 'job' ? job.id : null,
        urgent_request_id: source === 'app' && job?.kind === 'urgent' ? job.id : null,
        business_name: businessName.trim(), business_legal_name: legalName.trim() || null,
        business_address: businessAddress.trim(), business_email: businessEmail.trim() || null,
        business_phone: businessPhone.trim() || null, vat_number: vatRate ? vatNumber.trim() : null,
        customer_name: customerName.trim(), customer_address: customerAddress.trim(), customer_email: customerEmail.trim() || null,
        description: description.trim() || null, items, invoice_date: invoiceDate, service_date: serviceDate, due_date: dueDate,
        vat_rate: vatRate, subtotal, discount_amount: discount,
         deposit_requested:Math.round(requestedDeposit*100)/100,vat_amount: vat, total,
        payment_details: includePaymentDetails ? paymentDetails.trim() || null : null,
        invoice_details:{companyNumber:companyNumber.trim(),jobReference:jobReference.trim(),purchaseOrder:purchaseOrder.trim(),workAddress:workAddress.trim(),workStartDate:workStartDate.trim(),paymentTerms:paymentTerms.trim(),
          bankName:includePaymentDetails?bankName.trim():'',accountName:includePaymentDetails?accountName.trim():'',sortCode:includePaymentDetails?sortCode.trim():'',
          accountNumber:includePaymentDetails?accountNumber.trim():'',paymentReference:includePaymentDetails?paymentReference.trim():''},
        notes: notes.trim() || null, status: 'draft' as const,
      };
      const { data, error } = editingDraftId?
        await supabase.from('trade_invoices').update({
          ...Object.fromEntries(Object.entries(payload).filter(([key])=>!['invoice_no','tradesperson_id','source','app_job_id','urgent_request_id'].includes(key))),
          updated_at:new Date().toISOString()
        }).eq('id',editingDraftId).eq('tradesperson_id',userId).eq('status','draft').is('quote_id',null).select('*').single():
        await supabase.from('trade_invoices').insert(payload).select('*').single();
      if (error || !data) throw new Error(error?.message || 'Could not save invoice');
      const doc = data as Invoice;
      setInvoices(old => editingDraftId?old.map(x=>x.id===doc.id?doc:x):[doc,...old]);
      setEditingDraftId(null);
      setSelectedInvoiceId(doc.id);
      setScreen('preview');
    } catch (e) { Alert.alert('Could not create invoice', String(e)); }
    finally { setSaving(false); }
  };
  const setStatus = async (doc: Invoice, status: Invoice['status']) => {
    const { data, error } = await supabase.from('trade_invoices').update({ status, updated_at: new Date().toISOString() })
      .eq('id', doc.id).eq('tradesperson_id', userId).select('*').single();
    if (error || !data) { Alert.alert('Could not update invoice', error?.message || 'Please try again.'); return; }
    setInvoices(old => old.map(item => item.id === doc.id ? data as Invoice : item));
  };
  const refreshPaymentInvoice=async(id:string)=>{
    try{
     const [invoice,ledger,allLedger]=await Promise.all([
      withRequestDeadline(()=>supabase.from('trade_invoices')
       .select('*').eq('id',id).eq('tradesperson_id',userId).maybeSingle(),9000,'Invoice refresh timed out.'),
      withRequestDeadline(()=>supabase.from('trade_invoice_payments')
       .select('id,amount').eq('invoice_id',id).eq('tradesperson_id',userId).limit(1000),9000,'Payment balance refresh timed out.'),
      withRequestDeadline(()=>supabase.from('trade_invoice_payments').select('id,invoice_id,amount').eq('tradesperson_id',userId).limit(500),9000,'Payment history refresh timed out.'),
     ]);
     if(invoiceAccount.current!==userId)return;
     const amount=!ledger.error&&ledger.data&&ledger.data.length<1000?sumRecordedPayments(ledger.data):null;
     const allTotals=!allLedger.error&&allLedger.data&&allLedger.data.length<500?invoicePaymentTotals(allLedger.data):null;
     if(allTotals&&amount!==null&&recordPence(allTotals[id]||0)===amount&&recordPence(invoice.data?.total)!==null&&amount<=recordPence(invoice.data?.total)!&&invoices.every(doc=>recordPence(doc.total)!==null&&(allTotals[doc.id]||0)<=Number(doc.total))){allTotals[id]=amount/100;setPaymentTotals(allTotals);setLedgerReady(true);}else setLedgerReady(false);
     if(amount!==null){setPaymentTotals(old=>({...old,[id]:Math.max(amount/100,completedPayments.current.get(id)||0)}));if(id===initialPreviewId)setFocusedLedgerReady(true);}
     else {setLedgerReady(false);if(id===initialPreviewId)setFocusedLedgerReady(false);}
     if(!invoice.error&&invoice.data){
      const latest=invoice.data as Invoice;
      setInvoices(old=>old.map(row=>row.id===id?
       latest.status==='sent'&&completedPayments.current.has(id)?{...latest,status:'paid'}:latest:row));
     }
    }catch{/* A confirmed ledger entry must not be reported as a failed write because refresh failed. */}
  };
  const verifiedBalance=(doc:Invoice)=>(ledgerReady||(initialPreviewId===doc.id&&focusedLedgerReady))&&recordPence(doc.total)!==null&&recordPence(paymentTotals[doc.id]||0)!==null&&(paymentTotals[doc.id]||0)<=Number(doc.total);
  const pendingPayment=(doc:Invoice)=>{try{return Boolean(userId&&readPendingInvoicePayment(localStorage,userId,doc.id));}catch{return false;}};
  const recordRemainingPayment=async(doc:Invoice)=>{
    if(!userId||paymentCheck.current||(!pendingPayment(doc)&&(doc.status!=='sent'||completedPayments.current.has(doc.id))))return;
    paymentCheck.current=true;setCheckingBalance(doc.id);
    try{
      const {data:auth,error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Account check timed out.');
      if(authError||auth.user?.id!==userId||invoiceAccount.current!==userId)throw Error('Account unavailable');
      const pending=readPendingInvoicePayment(localStorage,userId,doc.id);
      if(pending){setPaymentInvoice({id:doc.id,remaining:0,total:Number(doc.total)});return;}
      const [invoice,ledger]=await Promise.all([
        withRequestDeadline(()=>supabase.from('trade_invoices').select('*').eq('id',doc.id).eq('tradesperson_id',userId).maybeSingle(),9000,'Invoice balance refresh timed out.'),
        withRequestDeadline(()=>supabase.from('trade_invoice_payments').select('id,amount').eq('invoice_id',doc.id).eq('tradesperson_id',userId).limit(1000),9000,'Payment balance refresh timed out.'),
      ]);
      const latest=invoice.data as Invoice|null,total=recordPence(latest?.total);
      const received=ledger.error||!ledger.data||ledger.data.length>=1000?null:sumRecordedPayments(ledger.data);
      if(invoice.error||!latest||latest.id!==doc.id||latest.status!=='sent'||total===null||received===null||received>total)throw Error('Unverified balance');
      if(invoiceAccount.current!==userId)return;
      setInvoices(old=>old.map(row=>row.id===latest.id?latest:row));setPaymentTotals(old=>({...old,[doc.id]:received/100}));
      const remaining=(total-received)/100;
      if(remaining<=0){Alert.alert('No balance remaining','This invoice has no outstanding balance.');return;}
      setPaymentInvoice({id:doc.id,remaining,total:total/100});
    }catch{
      Alert.alert('Could not verify invoice balance','Check your connection and refresh the invoice before recording a payment.');
    }finally{paymentCheck.current=false;setCheckingBalance(null);}
  };
  const paymentConfirmed=(id:string,total:number,amount:number,remaining:number)=>{
    // For a new full-balance entry the server has atomically marked it paid.
    // Partial/recovered attempts require exact readback; do not add to a
    // realtime snapshot which may already include this payment.
    if(remaining>0&&recordPence(amount)===recordPence(remaining)){
      completedPayments.current.set(id,total);
      setPaymentTotals(old=>({...old,[id]:Math.max(old[id]||0,total)}));
      setInvoices(old=>old.map(row=>row.id===id&&row.status==='sent'?{...row,status:'paid'}:row));
    }else {setLedgerReady(false);setFocusedLedgerReady(false);}
    setPaymentInvoice(null);void refreshPaymentInvoice(id);
    Alert.alert('Payment recorded',money(amount)+' was recorded against this invoice. No money was charged by the app.');
  };
  const draftInvoice:Invoice={
    id:'draft-preview',invoice_no:0,tradesperson_id:userId,source,app_job_id:null,urgent_request_id:null,
    business_name:businessName||'Business name',business_legal_name:legalName||null,
    business_address:businessAddress||'Business address',business_email:businessEmail||null,business_phone:businessPhone||null,
    vat_number:vatRate?vatNumber||null:null,customer_name:customerName||'Customer name',
    customer_address:customerAddress||'Billing address',customer_email:customerEmail||null,
    description:description||null,
    items:lines.map(line=>({kind:line.kind,description:line.description||'Description',quantity:documentQuantity(line.quantity)??0,
      unit_price:(documentPricePence(line.unit_price)??0)/100,unit:line.unit})),
    invoice_date:invoiceDate,service_date:serviceDate,due_date:dueDate,
    vat_rate:vatRate,subtotal,discount_amount:discount,vat_amount:vat,total,
    deposit_requested:(documentPricePence(depositInput.trim()||'0',999999999999)??0)/100,
    payment_details:includePaymentDetails?paymentDetails||null:null,notes:notes||null,
    invoice_details:{companyNumber,jobReference,purchaseOrder,workAddress,workStartDate,paymentTerms,
      bankName:includePaymentDetails?bankName:'',accountName:includePaymentDetails?accountName:'',sortCode:includePaymentDetails?sortCode:'',
      accountNumber:includePaymentDetails?accountNumber:'',paymentReference:includePaymentDetails?paymentReference:''},
    status:'draft',created_at:new Date().toISOString()
  };
  useEffect(()=>{if(screen==='create')formScrollRef.current?.scrollTo({y:0,animated:false});},[formStep,screen]);
  const changeFormStep=(index:number)=>{setFormStep(Math.min(3,Math.max(0,index)));};
  const goForward=()=>{
    if(formStep===0&&(!businessName.trim()||!businessAddress.trim()||!customerName.trim()||!customerAddress.trim())){
      setShowBusinessDetails(true);
      Alert.alert('Finish the people and property details','Add the trading name, business address, customer name and billing address before continuing.');
      return;
    }
    if(formStep===1){
      if(!validDate(invoiceDate)||!validDate(serviceDate)||!validDate(dueDate)){
        Alert.alert('Check the dates','Enter valid invoice, work and payment due dates.');return;
      }
      if(!lines.length||lines.some(l=>!l.description.trim()||hasInvalidTradeQuantity(documentQuantity(l.quantity)??0,l.unit)||documentPricePence(l.unit_price)===null)){
        Alert.alert('Check the work breakdown','Each labour task or material needs a description, valid quantity and price.');return;
      }
    }
    if(formStep<3)changeFormStep(formStep+1);else setScreen('draftPreview');
  };
  const selectedInvoice = invoices.find(i => i.id === selectedInvoiceId) || null;
  const paid = relevantInvoices.filter(i => i.status === 'paid').reduce((n, i) => n + (recordPence(i.total)??0), 0)/100;
  const outstanding = relevantInvoices.filter(i => i.status === 'sent').reduce((n, i) =>
    n + Math.max(0,(recordPence(i.total)??0)-(recordPence(paymentTotals[i.id]||0)??0)),0)/100;
  useSwipeActions(saving?{}:{
   back:()=>{if(screen==='list'){goBack();return;}if(screen==='draftPreview'){setScreen('create');return;}if(screen==='preview'){if(returnFromPreview)goBack();else setScreen('list');return;}
    if(formStep>0)setFormStep(v=>v-1);else if(formStep===0)setFormStep(-1);else Alert.alert('Leave invoice?','Unsaved changes may be lost.',[{text:'Keep editing',style:'cancel'},{text:'Leave',style:'destructive',onPress:()=>setScreen('list')}]);},
   forward:screen==='create'?(formStep<0?()=>setFormStep(0):goForward):undefined
  },20,screen==='draftPreview'||screen==='preview');
 const sectionFooter=formStep>=0&&<FormFlowFooter active={formStep} total={4} onPrevious={()=>setFormStep(-1)}
        onNext={()=>setFormStep(-1)} primaryLabel="Done · Back to overview"
        amount={money(total)} preview={()=>setScreen('draftPreview')}/>;
  return <View style={s.root}>
    <View style={s.header}>
      <MotionPressable style={s.back} onPress={screen === 'draftPreview' ? () => setScreen('create') : screen === 'create' ? () => formStep>=0?setFormStep(-1):setScreen('list') : screen === 'preview' ? (returnFromPreview?goBack:() => setScreen('list')) : goBack}
        accessibilityRole="button" accessibilityLabel="Back">
        <ArrowLeft size={23} color={theme.colors.ink} />
      </MotionPressable>
      <View style={{ flex: 1 }}><Text style={s.eyebrow}>BUSINESS TOOLS</Text>
        <Text style={s.title}>{screen === 'create' ? (editingDraftId?'Edit invoice draft':'New invoice') : screen === 'draftPreview' ? 'Preview draft' : screen === 'preview' ? 'Invoice preview' : 'Invoices'}</Text></View>
      {screen === 'list' ? <MotionPressable style={s.addTop} onPress={startNew} accessibilityRole="button" accessibilityLabel="Create invoice">
        <Plus color="#FFFFFF" size={21} /><Text style={s.addTopText}>New</Text></MotionPressable> : null}
    </View>

    {loading ? <ActivityIndicator style={{ marginTop: 60 }} size="large" color={theme.colors.teal} /> :
      screen === 'list' ? <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <View style={s.workspaceHero}>
          <View style={s.workspaceKicker}><FileText size={17} color="#D0E6E2"/><Text style={s.workspaceLabel}>BILLING DESK</Text></View>
          <Text style={s.workspaceTitle}>{jobTarget?.title||'From finished job to invoice'}</Text>
          <Text style={s.workspaceCopy}>Bill for labour and parts, preview the PDF and keep track of what’s still owed.</Text>
          <MotionPressable style={[s.workspaceAction,!listReady&&{opacity:.65}]} onPress={startNew} disabled={!listReady} accessibilityRole="button" accessibilityState={{disabled:!listReady}}>
            <Plus size={20} color={theme.colors.darkTeal}/><Text style={s.workspaceActionText}>Create an invoice</Text><ChevronRight size={18} color={theme.colors.darkTeal}/>
          </MotionPressable>
        </View>
        {readIssue?<View style={s.readNotice}>
          <Text style={s.readNoticeTitle}>{listReady?'Could not refresh invoices':'Invoice records unavailable'}</Text>
          <Text style={s.helper} accessibilityLiveRegion="polite">{readIssue}</Text>
          <MotionPressable onPress={retryLoad} style={[s.action,s.retryAction]} accessibilityRole="button" accessibilityLabel="Retry loading invoices">
            <RefreshCw size={16} color={theme.colors.teal}/><Text style={s.actionText}>Retry</Text>
          </MotionPressable>
        </View>:null}
        {listReady?<><Text style={s.section}>Payment overview</Text>
        <View style={s.statRow}>
          <View style={[s.stat,{backgroundColor:"#DCEEE6"}]}><Text style={s.statLabel}>Marked paid</Text><Text style={s.statNumber}>{money(paid)}</Text></View>
          <View style={[s.stat,{backgroundColor:"#FBE7DF"}]}><Text style={s.statLabel}>Sent · outstanding</Text><Text style={s.statNumber}>{ledgerReady?money(outstanding):'Unavailable'}</Text></View>
        </View>{relevantInvoices.length>=100?<Text style={s.helper}>Latest 100 invoices only. These are not full-business totals.</Text>:null}{!ledgerReady?<Text style={s.helper} accessibilityLiveRegion="polite">The payment history could not be verified. The outstanding total is hidden until it can be verified.</Text>:null}</>:null}
        <Text style={s.section}>Your invoices</Text>
        {!relevantInvoices.length ? listReady&&!readIssue?<View style={s.empty}><FileText color={theme.colors.teal} size={35} />
          <Text style={s.emptyTitle}>{jobTarget?'No invoices linked to this job':'No invoices yet'}</Text>
          <Text style={s.emptySub}>{jobTarget?'Create an invoice for this job, then preview it before sharing.':'Create your first invoice for a Tradarr job or a private customer.'}</Text></View>:null :
          relevantInvoices.map(doc => <View key={doc.id} style={s.invoiceCard}>
            <View style={s.invoiceHeader}>
              <View style={{ flex: 1 }}><Text style={s.invoiceNo}>{invoiceNumber(doc.invoice_no)}</Text>
                <Text style={s.invoiceCustomer} numberOfLines={2}>{doc.customer_name}</Text>
                <Text style={s.invoiceMeta}>{doc.invoice_date} · Due {doc.due_date}</Text>
                {doc.status==='sent' && verifiedBalance(doc) && (paymentTotals[doc.id]||0)>0 ?
                  <Text style={s.invoiceMeta}>Received {money(paymentTotals[doc.id])} · Balance {money(Math.max(0,Number(doc.total)-(paymentTotals[doc.id]||0)))}</Text> : null}</View>
              <View style={{ alignItems: 'flex-end', gap: 7 }}><Text style={s.invoiceTotal}>{money(doc.total)}</Text>
                <Text style={[s.status, doc.status === 'paid' && s.paidStatus]}>{invoiceStatusLabel(doc.status)}</Text></View>
            </View>
            <View style={s.cardActions}>
              <MotionPressable style={[s.action, s.previewAction]} onPress={() => {
                setSelectedInvoiceId(doc.id);
                setScreen('preview');
              }} accessibilityRole="button" accessibilityLabel={'View invoice ' + invoiceNumber(doc.invoice_no)}>
                <FileText size={17} color={theme.colors.teal} /><Text style={s.actionText}>View</Text>
              </MotionPressable>
              <MotionPressable style={s.action} onPress={() => sharePdf(doc)} disabled={sharing === doc.id}>
                <Share2 size={17} color={theme.colors.teal} /><Text style={s.actionText}>{sharing === doc.id ? 'Opening…' : 'Share PDF'}</Text>
              </MotionPressable>
              <MotionPressable style={s.action} onPress={()=>editableFrom(doc)} accessibilityRole="button" accessibilityLabel={doc.status==='draft'&&!doc.quote_id?'Edit invoice':'Make corrected invoice'}>
               <FileText size={17} color={theme.colors.teal}/><Text style={s.actionText}>{doc.status==='draft'&&!doc.quote_id?'Edit':'Revise'}</Text>
              </MotionPressable>
              {doc.status === 'draft' ? <MotionPressable style={s.action} onPress={() => setStatus(doc, 'sent')}>
                <Check size={17} color={theme.colors.teal} /><Text style={s.actionText}>Mark sent</Text></MotionPressable> : null}
              {(doc.status === 'sent'||pendingPayment(doc)) ? <MotionPressable style={s.action} accessibilityRole="button" accessibilityLabel={pendingPayment(doc)?'Check payment':'Record payment'} accessibilityState={{busy:checkingBalance===doc.id}} disabled={checkingBalance!==null} onPress={() => void recordRemainingPayment(doc)}>
                <Check size={17} color={theme.colors.teal} /><Text style={s.actionText}>{checkingBalance===doc.id?'Checking balance…':pendingPayment(doc)?'Check payment':'Record payment'}</Text></MotionPressable> : null}
            </View>
          </View>)}
      </ScrollView> : screen === 'preview' ? (
        selectedInvoice ? <View style={s.previewRoot}>
          <DocumentPreviewRegion kind="summary" style={s.previewInfo}>
            <View style={{ flex: 1 }}>
              <Text style={s.previewInvoiceNo}>{invoiceNumber(selectedInvoice.invoice_no)} · {invoiceStatusLabel(selectedInvoice.status)}</Text>
              <Text style={s.previewCustomer}>{selectedInvoice.customer_name}</Text>
            </View>
            <View><Text style={s.previewAmount}>{money(selectedInvoice.total)}</Text>
              {verifiedBalance(selectedInvoice)&&(paymentTotals[selectedInvoice.id]||0)>0?<Text style={s.invoiceMeta}>Balance {money(Math.max(0,Number(selectedInvoice.total)-(paymentTotals[selectedInvoice.id]||0)))}</Text>:null}
            </View>
          </DocumentPreviewRegion>
          <View style={s.previewPaper}>
            <WebView
              source={{ html: invoiceHtml(selectedInvoice,verifiedBalance(selectedInvoice)?paymentTotals[selectedInvoice.id]||0:null) }}
              style={s.previewWeb}
              originWhitelist={['*']}
              javaScriptEnabled={false}
              showsVerticalScrollIndicator={false}
            />
          </View>
          <DocumentPreviewRegion kind="actions" style={s.previewActions}>
            <MotionPressable style={s.previewShare} onPress={() => sharePdf(selectedInvoice)}
              disabled={sharing === selectedInvoice.id} accessibilityRole="button" accessibilityLabel="Share invoice PDF">
              {sharing === selectedInvoice.id ? <ActivityIndicator color="#FFFFFF" /> : <Share2 size={20} color="#FFFFFF" />}
              <Text style={s.previewShareText}>{sharing === selectedInvoice.id ? 'Preparing PDF…' : 'Share PDF'}</Text>
            </MotionPressable>
            <MotionPressable style={s.previewMarkSent} onPress={()=>editableFrom(selectedInvoice)}
              accessibilityRole="button" accessibilityLabel={selectedInvoice.status==='draft'&&!selectedInvoice.quote_id?'Edit invoice draft':'Create corrected invoice'}>
              <FileText size={18} color={theme.colors.teal}/>
              <Text style={s.previewMarkSentText}>{selectedInvoice.status==='draft'&&!selectedInvoice.quote_id?'Edit all fields':'Create corrected invoice'}</Text>
            </MotionPressable>
            {(selectedInvoice.status==='sent'||pendingPayment(selectedInvoice))?<MotionPressable style={s.previewMarkSent} onPress={()=>void recordRemainingPayment(selectedInvoice)} disabled={checkingBalance!==null} accessibilityRole="button" accessibilityLabel={pendingPayment(selectedInvoice)?'Check payment':'Record payment'}><Check size={18} color={theme.colors.teal}/><Text style={s.previewMarkSentText}>{checkingBalance===selectedInvoice.id?'Checking balance…':pendingPayment(selectedInvoice)?'Check payment':'Record payment'}</Text></MotionPressable>:null}
            {selectedInvoice.status === 'draft' ? <MotionPressable style={s.previewMarkSent} onPress={() => setStatus(selectedInvoice, 'sent')}
              accessibilityRole="button" accessibilityLabel="Mark invoice as sent">
              <Check size={18} color={theme.colors.teal} /><Text style={s.previewMarkSentText}>Mark sent</Text>
            </MotionPressable> : null}
            <Text style={s.previewHint}>Mark sent after you actually deliver it to the customer.</Text>
          </DocumentPreviewRegion>
        </View> : <View style={s.previewMissing}>
          <Text style={s.emptyTitle}>Invoice unavailable</Text>
          <MotionPressable onPress={() => setScreen('list')} style={s.heroButton}>
            <Text style={s.heroButtonText}>Back to invoices</Text>
          </MotionPressable>
        </View>
      ) : screen==='draftPreview' ? <View style={s.previewRoot}>
         <DocumentPreviewRegion kind="summary" style={s.previewInfo}>
          <View style={{flex:1}}>
           <Text style={s.previewInvoiceNo}>DRAFT · NOT SAVED</Text>
           <Text style={s.previewCustomer}>{customerName||'Customer name'}</Text>
          </View><Text style={s.previewAmount}>{money(total)}</Text>
         </DocumentPreviewRegion>
         <View style={s.previewPaper}>
          <WebView source={{html:invoiceHtml(draftInvoice)}} style={s.previewWeb}
             originWhitelist={['*']} javaScriptEnabled={false} showsVerticalScrollIndicator={false}/>
         </View>
         <DocumentPreviewRegion kind="actions" style={s.previewActions}>
          <MotionPressable style={s.previewShare} onPress={createInvoice} disabled={saving}
            accessibilityRole="button" accessibilityLabel="Save invoice draft">
           {saving?<ActivityIndicator color="#FFFFFF"/>:<Check size={20} color="#FFFFFF"/>}
           <Text style={s.previewShareText}>{saving?'Saving…':'Save invoice draft'}</Text>
          </MotionPressable>
          <MotionPressable style={s.previewMarkSent} onPress={()=>setScreen('create')}
             accessibilityRole="button" accessibilityLabel="Back to edit invoice">
            <ArrowLeft size={18} color={theme.colors.teal}/><Text style={s.previewMarkSentText}>Back to editing</Text>
          </MotionPressable>
          <Text style={s.previewHint}>Preview only. Nothing is saved or sent until you choose Save invoice draft.</Text>
         </DocumentPreviewRegion>
        </View> : <View style={{flex:1}}>
        <ScrollView key={formStep===-1?'invoice-overview':`invoice-section-${formStep}`}
         ref={formScrollRef} automaticallyAdjustKeyboardInsets contentContainerStyle={[s.page,{paddingBottom:inlineFooter?22:135}]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {formStep===-1&&<InvoiceComposerOverview title={editingDraftId?'Edit your invoice':'Build your invoice'}
         description="Everything in one place. Add the details, preview and create your invoice."
         sections={[
          {title:'Customer & business',label:customerName||'Add customer',
           detail:'Customer, address, job source and business details',
           done:!!customerName.trim()&&!!customerAddress.trim()&&!!businessName.trim()&&!!businessAddress.trim()},
          {title:'Work & materials',label:lines.filter(l=>l.description.trim()).length+' itemised entries',
           detail:'Labour, materials, quantity and rates',done:lines.some(l=>l.description.trim()&&l.unit_price.trim())},
          {title:'Payment details',label:dueDate,detail:'VAT, bank details and payment terms',done:!!dueDate},
          {title:'Review & create',label:money(total),detail:'Check the A4 document before saving',done:total>0},
         ]}
         amount={money(total)} onEdit={changeFormStep} onPreview={()=>setScreen('draftPreview')}
         onSave={()=>void createInvoice()} saving={saving}
         renderWorkLibrary={close=><SavedWorkLibrary initiallyOpen ownerId={userId}
            history={workHistory} onAdd={line=>{addSavedLine(line);close();}} onAddBundle={items=>{addSavedBundle(items);close();}}/>}
         renderInvoiceSetups={close=><DocumentPresetBar initiallyOpen ownerId={userId}
            scope="invoice" snapshot={invoiceSetup}
            onApply={preset=>{applyInvoiceSetup(preset);close();}}/>}
        />}
        {formStep>=0&&<FormFlowSteps labels={['People','Work','Payment','Review']} active={formStep} onSelect={changeFormStep}
         subtitle={['Who is the work for?','What was done, and when?','VAT, terms and how to pay','Check the details before saving'][formStep]}/>}
        {formStep===0&&<>
        <DocumentPresetBar ownerId={userId} scope="invoice" snapshot={invoiceSetup} onApply={applyInvoiceSetup}/>
        <Text style={s.flowIntro}>Start with the customer. Your business details are remembered, so you only need to change them when necessary.</Text>
        <Text style={s.section}>Where was the job from?</Text>
        <View style={s.pillRow}>
          {!jobTarget&&<Pill label="My own customer" active={source === 'external'} onPress={() => {
            if(editingDraftId){Alert.alert('Linked source is locked','The existing invoice keeps its original source and job. Save a new invoice to use a different job.');return;}
            setSource('external');setSelectedJob(null);
          }} />}
          <Pill label="Tradarr job" active={source === 'app'} onPress={() => {
            if(editingDraftId){Alert.alert('Linked source is locked','The existing invoice keeps its original source and job. Save a new invoice to use a different job.');return;}
            setSource('app');
          }} />
        </View>
        {editingDraftId?<Text style={s.helper}>Invoice job source and linked booking cannot be changed after the draft is created. All other draft details remain editable.</Text>:null}
        {source === 'app' ? <View style={s.card}>
          <Text style={s.cardTitle}>Choose an accepted job</Text>
          {!relevantJobs.length ? <Text style={s.small}>{jobTarget?'This job could not be verified as accepted. Go back and refresh Jobs before invoicing.':'No accepted app jobs yet. You can invoice outside work instead.'}</Text> :
            relevantJobs.map(job => <MotionPressable key={job.key} onPress={() => {
             if(editingDraftId){Alert.alert('Original job is protected','To change the linked Tradarr job, create a new invoice instead.');return;}
             pickJob(job);
            }}
              style={[s.jobChoice, selectedJob === job.key && s.jobSelected]}>
              <View style={{ flex: 1 }}><Text style={s.jobTitle}>{job.trade} · {job.kind === 'urgent' ? 'Urgent callout' : 'Booking'}</Text>
                <Text style={s.small} numberOfLines={2}>{job.issue}</Text></View>
              {selectedJob === job.key ? <Check size={18} color={theme.colors.teal} /> : <ChevronRight size={18} color={theme.colors.muted} />}
            </MotionPressable>)}
          <Text style={s.helper}>Job details are suggested automatically. Check the customer's full billing address before creating the invoice.</Text>
        </View> : null}

        <MotionPressable style={s.businessCompact} onPress={()=>setShowBusinessDetails(v=>!v)} accessibilityRole="button"
          accessibilityLabel="Edit business details" accessibilityState={{expanded:showBusinessDetails}}>
          <View style={{flex:1}}><Text style={s.compactOverline}>ISSUED BY</Text>
           <Text style={s.compactTitle}>{businessName||'Add your business details'}</Text>
           <Text style={s.compactCaption} numberOfLines={1}>{businessAddress||'Business address required'}</Text>
          </View><Text style={s.compactAction}>{showBusinessDetails?'Done':'Edit'}</Text>
        </MotionPressable>
        {showBusinessDetails?<View style={s.card}>
          <Field label="Trading / business name" value={businessName} onChange={setBusinessName} required />
          <Field label="Legal name (if different)" value={legalName} onChange={setLegalName} />
          <Field label="Business address" value={businessAddress} onChange={setBusinessAddress} multi required />
          <Field label="Business email" value={businessEmail} onChange={setBusinessEmail} />
          <Field label="Business phone" value={businessPhone} onChange={setBusinessPhone} />
          <Field label="Company registration number (if limited)" value={companyNumber} onChange={setCompanyNumber} placeholder="Optional" />
          <Text style={s.helper}>These details will be remembered from your latest invoice.</Text>
        </View>:null}

        <Text style={s.section}>Bill to</Text>
        {source === 'external' ? <View style={{ marginBottom: 10 }}>
          <MotionPressable onPress={() => setCustomerBookOpen(v => !v)} style={s.customerPicker}
            accessibilityRole="button" accessibilityLabel="Choose customer from saved customer book">
            <Text style={s.customerPickerLabel}>{selectedCustomerId ? savedCustomers.find(c => c.id === selectedCustomerId)?.name : 'Choose saved customer (optional)'}</Text>
            <ChevronRight size={18} color={theme.colors.teal} />
          </MotionPressable>
          {customerBookOpen ? <View style={s.customerPickerList}>
            <MotionPressable style={s.customerPickerRow} onPress={() => { setSelectedCustomerId(null); setCustomerBookOpen(false); }}>
              <Text style={s.customerPickerText}>Enter new customer</Text>
            </MotionPressable>
            {savedCustomers.map(customer => <MotionPressable key={customer.id} style={s.customerPickerRow}
              onPress={() => { setSelectedCustomerId(customer.id); setCustomerName(customer.name);
                setCustomerAddress(customer.address || ''); setCustomerEmail(customer.email || ''); setCustomerBookOpen(false); }}>
              <Text style={s.customerPickerText}>{customer.name}</Text>
            </MotionPressable>)}
          </View> : null}
        </View> : null}
        <View style={s.card}>
          <Field label="Customer name / company" value={customerName} onChange={setCustomerName} required />
          <Field label="Billing address" value={customerAddress} onChange={setCustomerAddress} multi required />
          <Field label="Customer email (optional)" value={customerEmail} onChange={setCustomerEmail} />
          <Field label="Job / project reference (optional)" value={jobReference} onChange={setJobReference}/>
          <Field label="Customer purchase order (optional)" value={purchaseOrder} onChange={setPurchaseOrder}/>
          <Field label="Work address (if different)" value={workAddress} onChange={setWorkAddress} multi/>
          <Field label="Work summary (optional)" value={description} onChange={setDescription} multi placeholder="e.g. Replaced leaking kitchen tap" />
        </View>

        </>}
        {formStep===1&&<>
        <SavedWorkLibrary ownerId={userId} history={workHistory} onAdd={addSavedLine} onAddBundle={addSavedBundle}/>
        <Text style={s.section}>Dates</Text>
        <View style={s.card}>
          <Field label="Invoice date (YYYY-MM-DD)" value={invoiceDate} onChange={setInvoiceDate} required />
          <Field label="Work start date (optional, YYYY-MM-DD)" value={workStartDate} onChange={setWorkStartDate}/>
          <Field label="Date work was completed (YYYY-MM-DD)" value={serviceDate} onChange={setServiceDate} required />
          <Field label="Payment due (YYYY-MM-DD)" value={dueDate} onChange={setDueDate} required />
          <Text style={[s.unitsLabel,{marginTop:6,marginBottom:10}]}>Quick payment terms</Text>
          <View style={s.pillRow}>{[0,7,14,30].map(days=><Pill key={days} label={days===0?'On receipt':days+' days'}
           active={dueDate===dateFromInvoice(invoiceDate,days)} onPress={()=>setDueDate(dateFromInvoice(invoiceDate,days))}/>)}</View>
        </View>

        <Text style={s.section}>Work breakdown</Text>
        <Text style={s.explainer}>Itemise each job separately. For example, add “Fix radiator” and “Replace valve” as two labour tasks, then add any parts underneath.</Text>
        <View style={s.addWorkRow}>
          <MotionPressable style={s.addWorkButton} onPress={() => addLine('labour')} accessibilityRole="button" accessibilityLabel="Add a labour task">
            <Plus size={18} color={theme.colors.teal} /><Text style={s.addWorkText}>Add labour task</Text>
          </MotionPressable>
          <MotionPressable style={s.addWorkButton} onPress={() => addLine('material')} accessibilityRole="button" accessibilityLabel="Add a material">
            <Plus size={18} color={theme.colors.teal} /><Text style={s.addWorkText}>Add material</Text>
          </MotionPressable>
        </View>
        {lines.map((item, i) => <View style={s.workCard} key={i}>
          <View style={s.workCardHead}>
            <View style={[s.kindIcon, item.kind === 'material' && s.materialIcon]}>
              <Text style={s.kindEmoji}>{item.kind === 'material' ? '◈' : item.kind === 'labour' ? '⚒' : '＋'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.workCardTitle}>{labelForKind(item.kind)} · {lines.slice(0, i + 1).filter(l => l.kind === item.kind).length}</Text>
              <Text style={s.workCardSub}>{item.kind === 'labour' ? 'Describe the actual task completed' : item.kind === 'material' ? 'Specify the part or material used' : 'Other charge'}</Text>
            </View>
            {lines.length > 1 ? <MotionPressable onPress={() => setLines(old => old.filter((_, j) => j !== i))}
              accessibilityRole="button" accessibilityLabel={'Remove ' + (item.description || labelForKind(item.kind))}>
              <Trash2 size={18} color={theme.colors.coralDark} />
            </MotionPressable> : null}
          </View>
          <Field label={item.kind === 'labour' ? 'Work carried out' : item.kind === 'material' ? 'Material / part' : 'Charge description'}
            value={item.description} onChange={v => changeLine(i, { description: v })}
            placeholder={item.kind === 'labour' ? 'e.g. Fit new radiator / replace valve' : 'e.g. TRV valve, 15mm copper pipe'} required />
          <MotionPressable style={s.compactUnitsHeader} onPress={()=>setExpandedUnitLine(v=>v===i?null:i)} accessibilityRole="button">
             <Text style={s.compactUnitsLabel}>CHARGE BY</Text>
             <Text style={s.compactUnitsValue}>Per {item.unit==='each'?'item':item.unit}</Text>
             <ChevronRight size={17} color={theme.colors.teal} style={expandedUnitLine===i?{transform:[{rotate:'90deg'}]}:undefined}/>
          </MotionPressable>
          {expandedUnitLine===i&&<View style={s.unitsRow}>
            <Text style={s.unitsLabel}>Select a unit</Text>
            {(item.kind === 'labour' ? ['job','hour','day','radiator','valve','item'] : item.kind === 'material'
                ? ['item','metre','radiator','valve','box','pack'] : ['job','item','hour']).map(unit =>
              <Pill key={unit} label={unitOptionLabel(unit)}
                active={item.unit === unit || (item.unit === 'each' && unit === 'item')} onPress={() => {changeLine(i, { unit, quantity: unit==='job'?'1':item.quantity });setExpandedUnitLine(null);}} />)}
          </View>}
          <View style={s.twoCols}><View style={{ flex: 1 }}>
            <Field label={item.unit === 'hour' ? 'Hours' : item.unit === 'metre' ? 'Metres' : 'Quantity'} numeric
              value={item.quantity} onChange={v => changeLine(i, { quantity: v })} required />
          </View><View style={{ flex: 1 }}>
            <Field label={'Price per ' + (item.unit === 'each' ? 'item' : item.unit) + ' (£)'}
              numeric value={item.unit_price} onChange={v => changeLine(i, { unit_price: v })} placeholder="0.00" required />
          </View></View>
          <SaveWorkPreset ownerId={userId} line={{kind:item.kind,description:item.description,quantity:documentQuantity(item.quantity)??0,
             unit_price:item.unit_price,unit:item.unit}}/>
          <View style={s.lineTotalBar}><Text style={s.lineTotalLabel}>{formatTradeQuantity(item.quantity,item.unit)}</Text>
             <Text style={s.lineTotal}>{money(linePence(item) / 100)}</Text></View>
           {item.unit==='job'&&documentQuantity(item.quantity)!==1?
             <Text style={{fontSize:11,color:theme.colors.coralDark,marginTop:6}}>Use 1 job for a fixed price, or select a per-item unit for multiple items.</Text>:null}
        </View>)}
        <MotionPressable style={s.addOther} onPress={() => addLine('other')} accessibilityRole="button">
          <Plus size={16} color={theme.colors.teal} /><Text style={s.addSmallText}>Add call-out fee or other charge</Text>
        </MotionPressable>
        <View style={s.workSummary}>
          <Text style={s.workSummaryTitle}>Itemised breakdown</Text>
          <View style={s.totalRow}><Text style={s.totalLabel}>Labour · {lines.filter(l => l.kind === 'labour').length} tasks</Text><Text style={s.totalLabel}>{money(breakdown.labour)}</Text></View>
          <View style={s.totalRow}><Text style={s.totalLabel}>Materials · {lines.filter(l => l.kind === 'material').length} items</Text><Text style={s.totalLabel}>{money(breakdown.material)}</Text></View>
          {breakdown.other > 0 ? <View style={s.totalRow}><Text style={s.totalLabel}>Other charges</Text><Text style={s.totalLabel}>{money(breakdown.other)}</Text></View> : null}
        </View>

        </>}
        {formStep===2&&<>
        <Text style={s.section}>Discount & deposit</Text>
        <View style={s.card}>
          <Text style={s.helper}>A fixed discount reduces the amount charged and VAT is calculated after the discount.</Text>
          <Field label="Discount (£)" numeric value={discountInput} onChange={setDiscountInput} placeholder="0.00" />
          <Field label="Deposit requested (£)" numeric value={depositInput} onChange={setDepositInput} placeholder="0.00" />
          <Text style={s.helper}>A deposit request is included in the total and is not collected automatically.</Text>
        </View>
        <Text style={s.section}>VAT</Text>
        <View style={s.card}>
          <Text style={s.small}>Only add VAT if your business is VAT registered.</Text>
          <View style={s.pillRow}>
            {[0, 5, 20].map(rate => <Pill key={rate} label={rate === 0 ? 'No VAT' : rate + '% VAT'}
              active={vatRate === rate} onPress={() => setVatRate(rate)} />)}
          </View>
          {vatRate > 0 ? <Field label="VAT registration number" value={vatNumber} onChange={setVatNumber} required /> : null}
        </View>

        <Text style={s.section}>Payment & notes</Text>
        <View style={s.card}>
          <View style={s.optionalToggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.cardTitle}>Include bank details?</Text>
              <Text style={s.helper}>Optional. Leave off to create an invoice without bank information.</Text>
            </View>
            <Switch value={includePaymentDetails} onValueChange={setIncludePaymentDetails}
              accessibilityLabel="Include payment details on invoice"
              trackColor={{ false: '#DCE6E4', true: '#A9CEBF' }}
              thumbColor={includePaymentDetails ? theme.colors.teal : '#FFFFFF'} />
          </View>
          {includePaymentDetails ? <View style={{ marginTop: 16 }}>
            <Field label="Bank name (optional)" value={bankName} onChange={setBankName}/>
            <Field label="Account name (optional)" value={accountName} onChange={setAccountName}/>
            <Field label="Sort code (optional)" value={sortCode} onChange={setSortCode} placeholder="00-00-00"/>
            <Field label="Account number (optional)" value={accountNumber} onChange={setAccountNumber}/>
            <Field label="Payment reference (optional)" value={paymentReference} onChange={setPaymentReference} placeholder="Uses invoice number if blank"/>
            <Field label="Bank transfer details (optional)" value={paymentDetails} onChange={setPaymentDetails} multi
              placeholder="Account name, sort code, account number, reference" />
          </View> : null}
          <View style={{ marginTop: 12 }}>
            <Field label="Payment terms (optional)" value={paymentTerms} onChange={setPaymentTerms} multi placeholder="e.g. Payment due within 14 days, as agreed"/>
            <Field label="Additional notes (optional)" value={notes} onChange={setNotes} multi />
          </View>
        </View>
        </>}
        {formStep===3&&<>
         <View style={s.reviewHero}><Text style={s.reviewOverline}>READY FOR YOUR REVIEW</Text>
          <Text style={s.reviewHeading}>One last look.</Text>
          <Text style={s.reviewText}>The invoice isn't saved or sent yet. Review the information and open the full A4 preview before creating it.</Text>
         </View>
         <View style={s.card}>
          <Text style={s.reviewLabel}>CUSTOMER</Text><Text style={s.reviewMain}>{customerName||'Not entered'}</Text>
          <Text style={s.reviewMuted}>{customerAddress||'No billing address'}</Text>
          <Text style={[s.reviewLabel,{marginTop:20}]}>WORK & PAYMENT</Text>
          <Text style={s.reviewMain}>{lines.filter(l=>l.description.trim()).length} itemised entries</Text>
          <Text style={s.reviewMuted}>Work completed {serviceDate} · Due {dueDate}</Text>
          <MotionPressable style={s.reviewEdit} onPress={()=>setFormStep(1)} accessibilityRole="button">
            <Text style={s.reviewEditText}>Edit the work breakdown</Text><ChevronRight size={17} color={theme.colors.teal}/>
          </MotionPressable>
         </View>
        <View style={s.totalCard}><View style={s.totalRow}><Text style={s.totalLabel}>Subtotal</Text><Text style={s.totalLabel}>{money(subtotal)}</Text></View>
          {discount>0?<View style={s.totalRow}><Text style={s.totalLabel}>Discount</Text><Text style={s.totalLabel}>−{money(discount)}</Text></View>:null}
          {vatRate > 0 ? <View style={s.totalRow}><Text style={s.totalLabel}>VAT ({vatRate}%)</Text><Text style={s.totalLabel}>{money(vat)}</Text></View> : null}
          <View style={s.totalRow}><Text style={s.totalTitle}>Total due</Text><Text style={s.totalNumber}>{money(total)}</Text></View>
        </View>
         <Text style={s.reviewMuted}>Your invoice number is assigned when you save the draft. Sharing is separate.</Text>
        </>}
       {inlineFooter&&sectionFooter}
 </ScrollView>
       {!inlineFooter&&sectionFooter}
      </View>}
      {paymentInvoice&&<InvoicePaymentModal key={paymentInvoice.id} invoiceId={paymentInvoice.id} ownerId={userId}
       remaining={paymentInvoice.remaining} paidOn={dateToday()} onClose={()=>setPaymentInvoice(null)}
       onConfirmed={amount=>paymentConfirmed(paymentInvoice.id,paymentInvoice.total,amount,paymentInvoice.remaining)}
       onReload={()=>{void refreshPaymentInvoice(paymentInvoice.id);}}/>}
  </View>;
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.proBackground },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.colors.proBackground ,...toolInterface.header},
  back: { alignItems: 'center', justifyContent: 'center' ,...toolInterface.back},
  eyebrow: { color: theme.colors.teal ,...toolInterface.kicker},
  title: { color: theme.colors.ink, marginTop: 3 ,...toolInterface.title},
  addTop: { backgroundColor: theme.colors.darkTeal, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', gap: 6 ,...toolInterface.smallAction},
  addTopText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  page: { paddingTop: 8, paddingBottom: 35 ,...toolInterface.content},
  flowIntro:{fontSize:12,color:theme.colors.muted,lineHeight:18,marginBottom:16},
  businessCompact:{flexDirection:'row',alignItems:'center',gap:12,padding:16,borderRadius:19,backgroundColor:'#FFFFFF',
    borderWidth:1,borderColor:theme.colors.line,marginTop:20,marginBottom:12},
  compactOverline:{fontSize:10,fontWeight:'500',letterSpacing:.4,color:theme.colors.teal},
  compactUnitsHeader:{flexDirection:'row',alignItems:'center',gap:8,minHeight:43,paddingHorizontal:12,borderRadius:12,backgroundColor:theme.colors.tealTint,marginBottom:10},
  compactUnitsLabel:{fontSize:10,fontWeight:'500',letterSpacing:.6,color:theme.colors.muted},
  compactUnitsValue:{flex:1,fontSize:12,fontWeight:'600',color:theme.colors.teal,textAlign:'right'},
  compactTitle:{fontSize:17,fontWeight:'600',color:theme.colors.ink,marginTop:5},
  compactCaption:{fontSize:11,color:theme.colors.muted,marginTop:4},
  compactAction:{color:theme.colors.teal,fontWeight:'600',fontSize:13},
  reviewHero:{backgroundColor:theme.colors.tealTint,borderRadius:21,padding:23,marginVertical:8},
  reviewOverline:{fontSize:10,color:theme.colors.teal,fontWeight:'500',letterSpacing:.4},
  reviewHeading:{fontSize:26,fontWeight:'600',color:theme.colors.ink,marginTop:6},
  reviewText:{color:theme.colors.muted,fontSize:13,lineHeight:21,marginTop:7},
  reviewLabel:{fontSize:10,color:theme.colors.teal,fontWeight:'500',letterSpacing:.4},
  reviewMain:{fontSize:17,fontWeight:'600',color:theme.colors.ink,marginTop:6},
  reviewMuted:{fontSize:12,color:theme.colors.muted,lineHeight:20,marginTop:6},
  reviewEdit:{flexDirection:'row',alignItems:'center',gap:8,marginTop:16},
  reviewEditText:{color:theme.colors.teal,fontSize:12,fontWeight:'600'},

  explainer: { color: theme.colors.muted, lineHeight: 21, fontSize: 13, marginBottom: 18 },
  statRow: { flexDirection: 'row', flexWrap:'wrap', gap: 12, marginBottom: 16 },
  stat: { flexGrow:1, flexBasis:124, minWidth:0, backgroundColor: '#FFFFFF', padding: 17, ...theme.shadow ,...toolInterface.panel},
  statLabel: { color: theme.colors.muted, fontSize: 12 },
  statNumber: { color: theme.colors.ink, fontSize: 20, fontWeight: '600', marginTop: 7 },
  heroButton: { flexDirection: 'row', backgroundColor: theme.colors.darkTeal, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 19, gap: 10, marginBottom: 8 ,...toolInterface.primary},
  heroButtonText: { color: '#FFFFFF', flex: 1, textAlign: 'center' ,...toolInterface.primaryText},
  workspaceHero:{backgroundColor:theme.colors.darkTeal,padding:18,gap:11,...toolInterface.hero},
  workspaceKicker:{flexDirection:'row',alignItems:'center',gap:8},workspaceLabel:{flex:1,color:'#D0E6E2',fontWeight:'500',fontSize:11,letterSpacing:.4},
  workspaceTitle:{fontSize:24,fontWeight:'600',color:'#FFFFFF'},workspaceCopy:{fontSize:14,color:'#D0E6E2',lineHeight:21},
  workspaceAction:{flexDirection:'row',alignItems:'center',gap:10,padding:12,marginTop:3,minHeight:48,backgroundColor:'#FFFFFF',borderRadius:16},
  workspaceActionText:{flex:1,minWidth:0,fontSize:15,fontWeight:'600',color:theme.colors.darkTeal},
  section: { color: theme.colors.ink, marginTop: 22, marginBottom: 12 ,...toolInterface.section},
  readNotice:{backgroundColor:'#FFFFFF',padding:14,gap:7,...toolInterface.panel},
  readNoticeTitle:{fontWeight:'600',fontSize:16,color:theme.colors.ink},
  retryAction:{alignSelf:'flex-start',minHeight:48},
  empty: { backgroundColor: '#FFFFFF', padding: 28, alignItems: 'center', marginTop: 5, ...theme.shadow ,...toolInterface.panel},
  emptyTitle: { color: theme.colors.ink, marginTop: 13 ,...toolInterface.section},
  emptySub: { color: theme.colors.muted, lineHeight: 21, textAlign: 'center', marginTop: 7 },
  invoiceCard: { backgroundColor: '#FFFFFF', padding: 17, marginBottom: 12, ...theme.shadow ,...toolInterface.panel},
  invoiceHeader: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  invoiceNo: { color: theme.colors.teal, fontWeight: '500', fontSize: 12 },
  invoiceCustomer: { color: theme.colors.ink, fontWeight: '600', fontSize: 16, marginTop: 5 },
  invoiceMeta: { fontSize: 11, marginTop: 6, color: theme.colors.muted },
  invoiceTotal: { fontSize: 17, fontWeight: '600', color: theme.colors.ink },
  status: { backgroundColor: theme.colors.tealTint, paddingHorizontal: 8, paddingVertical: 5, borderRadius: 11, fontSize: 10, overflow: 'hidden', color: theme.colors.teal, fontWeight: '500' },
  paidStatus: { color: '#14744B', backgroundColor: '#E4F4EC' },
  previewAction: { backgroundColor: '#D8EAE5' },
  previewDraftButton:{backgroundColor:theme.colors.tealTint,borderWidth:1,borderColor:'#C5DBD7'},
  customerPicker: { minHeight: 47, borderRadius: 16, backgroundColor: theme.colors.tealTint, paddingHorizontal: 15, flexDirection: 'row', alignItems: 'center', gap: 10 },
  customerPickerLabel: { color: theme.colors.teal, fontWeight: '500', fontSize: 13, flex: 1 },
  customerPickerList: { backgroundColor: '#FFFFFF', marginTop: 6, paddingHorizontal: 10, borderRadius: 16, maxHeight: 200 },
  customerPickerRow: { paddingVertical: 12, borderBottomWidth: 1, borderColor: theme.colors.line },
  customerPickerText: { color: theme.colors.ink, fontSize: 13, fontWeight: '600' },
  optionalToggleRow: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  previewRoot: { flex: 1, backgroundColor: theme.colors.proBackground },
  previewInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 21, paddingVertical: 13, gap: 15 },
  previewInvoiceNo: { fontSize: 11, fontWeight: '600', color: theme.colors.teal },
  previewCustomer: { fontSize: 15, fontWeight: '600', color: theme.colors.ink, marginTop: 3 },
  previewAmount: { fontSize: 19, fontWeight: '600', color: theme.colors.ink },
  previewPaper: { flex: 1, marginHorizontal: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.colors.line, borderRadius: 17, overflow: 'hidden', ...theme.shadow },
  previewWeb: { flex: 1, backgroundColor: '#FFFFFF' },
  previewActions: { paddingHorizontal: 18, paddingTop: 13, paddingBottom: 10, backgroundColor: theme.colors.proBackground },
  previewShare: { paddingHorizontal: 19, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: theme.colors.darkTeal ,...toolInterface.primary},
  previewShareText: { color: '#FFFFFF' ,...toolInterface.primaryText},
  previewMarkSent: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 9, padding: 8 },
  previewMarkSentText: { color: theme.colors.teal, fontSize: 13, fontWeight: '600' },
  previewHint: { color: theme.colors.muted, fontSize: 10, textAlign: 'center', marginTop: 5 },
  previewMissing: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  cardActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, borderTopWidth: 1, borderTopColor: theme.colors.line, paddingTop: 12, marginTop: 14 },
  action: { flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: theme.colors.tealTint, paddingHorizontal: 12,...toolInterface.primary},
  actionText: { color: theme.colors.teal, fontWeight: '600', fontSize: 12 },
  pillRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 8 },
  pill: { paddingHorizontal: 14, paddingVertical: 11, borderRadius: 22, borderWidth: 1, borderColor: '#DCE5E2', backgroundColor: '#FFFFFF' },
  pillActive: { borderColor: theme.colors.teal, backgroundColor: theme.colors.tealTint },
  pillText: { fontWeight: '500', fontSize: 12, color: theme.colors.muted },
  pillTextActive: { color: theme.colors.teal },
  card: { backgroundColor: '#FFFFFF', padding: 17, marginBottom: 12, ...theme.shadow ,...toolInterface.panel},
  cardTitle: { color: theme.colors.ink, marginBottom: 11 ,...toolInterface.section},
  field: { marginBottom: 13 },
  fieldLabel: { color: theme.colors.ink, marginBottom: 7 ,...toolInterface.label},
  input: { color: theme.colors.ink,...toolInterface.input},
  multiInput: { minHeight: 74 },
  helper: { color: theme.colors.muted, fontSize: 11, lineHeight: 17, marginTop: 7 },
  small: { color: theme.colors.muted, fontSize: 12, lineHeight: 18, marginBottom: 8 },
  jobChoice: { paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderColor: theme.colors.line },
  jobSelected: { backgroundColor: '#F0F6F4', borderRadius: 12, paddingHorizontal: 8 },
  jobTitle: { fontSize: 13, fontWeight: '600', color: theme.colors.ink },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  addSmall: { flexDirection: 'row', gap: 4, alignItems: 'center', marginTop: 12 },
  addSmallText: { color: theme.colors.teal, fontSize: 13, fontWeight: '600' },
  twoCols: { flexDirection: 'row', gap: 12 },
  lineTotal: { color: theme.colors.teal, textAlign: 'right', fontWeight: '600', fontSize: 13 },
  totalCard: { backgroundColor: '#FFFFFF', borderRadius: 24, padding: 20, marginTop: 10, marginBottom: 20, ...theme.shadow },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  totalLabel: { color: theme.colors.muted, fontSize: 13 },
  totalTitle: { color: theme.colors.ink, fontSize: 18, fontWeight: '600' },
  totalNumber: { color: theme.colors.teal, fontSize: 24, fontWeight: '600' },
  addWorkRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  addWorkButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 53, gap: 5, backgroundColor: theme.colors.tealTint, borderRadius: 17, borderWidth: 1, borderColor: '#C7DCDA', paddingHorizontal: 8 },
  addWorkText: { color: theme.colors.teal, fontSize: 13, fontWeight: '600' },
  workCard: { backgroundColor: '#FFFFFF', padding: 17, marginBottom: 13, ...theme.shadow ,...toolInterface.panel},
  workCardHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 },
  kindIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: theme.colors.tealTint },
  materialIcon: { backgroundColor: theme.colors.coralTint },
  kindEmoji: { fontSize: 22, color: theme.colors.teal, fontWeight: '600' },
  workCardTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '600' },
  workCardSub: { color: theme.colors.muted, fontSize: 11, marginTop: 4 },
  unitsRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  unitsLabel: { color: theme.colors.muted, fontSize: 12, fontWeight: '500', marginRight: 2 },
  lineTotalBar: { marginTop: 2, borderTopWidth: 1, borderTopColor: theme.colors.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12 },
  lineTotalLabel: { color: theme.colors.muted, fontSize: 12 },
  addOther: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, paddingVertical: 13, marginBottom: 7 },
  workSummary: { backgroundColor: theme.colors.tealTint, borderRadius: 21, padding: 17, marginTop: 10, marginBottom: 10 },
  workSummaryTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: '600', marginBottom: 6 },
});