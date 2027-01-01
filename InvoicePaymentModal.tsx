import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Modal,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ModalSafeArea} from './PhoneLayout';
import {MotionPressable,useReducedMotion} from './Motion';
import {theme} from './theme';
import {supabase} from './lib/supabase';
import {createSingleFlight} from './lib/confirmedWrite.mjs';
import {clearInvoicePayment,confirmInvoicePayment,newInvoicePayment,parsePaymentAmount,PAYMENT_FIELDS,persistInvoicePayment,readPendingInvoicePayment} from './lib/invoicePayment.mjs';
import {recordPence,sumRecordedPayments} from './lib/invoiceLedger.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';

type Props={invoiceId:string;ownerId:string;remaining:number;paidOn:string;onClose:()=>void;onConfirmed:(amount:number)=>void;onReload:()=>void};

export default function InvoicePaymentModal({invoiceId,ownerId,remaining,paidOn,onClose,onConfirmed,onReload}:Props){
 const reduced=useReducedMotion();
 const [initial]=useState(()=>{
  try{
   const pending=readPendingInvoicePayment(localStorage,ownerId,invoiceId);
   return {attempt:pending,pending:Boolean(pending),error:''};
  }catch{return {attempt:null,pending:false,error:'This device could not open the payment securely. Close and refresh your invoices.'};}
 });
 const [checking,setChecking]=useState(initial.pending);
 const [amountText,setAmountText]=useState(remaining>0?remaining.toFixed(2):''),[attempt,setAttempt]=useState(initial.attempt);
 const parsedAmount=parsePaymentAmount(amountText,remaining);
 const [error,setError]=useState(initial.error);
 const [busy,setBusy]=useState(false);
 const [terminal,setTerminal]=useState(false);
 const live=useRef(true),flight=useRef(createSingleFlight());
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const dismiss=()=>{if(!flight.current.busy())onClose();};
 const submit=async()=>{
  if(terminal||(!attempt&&parsedAmount===null)||initial.error)return;
  const release=flight.current.start();
  if(!release)return;
  setError('');setBusy(true);
  try{
   const payment=attempt??newInvoicePayment(ownerId,invoiceId,parsedAmount!,paidOn);
   const {data,error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not check the signed-in account.');
   if(authError||data.user?.id!==payment.tradesperson_id)throw new Error('Sign in to the same account before checking this payment.');
   if(!live.current)return;
   if(!attempt){
    const [invoice,ledger]=await Promise.all([
     withRequestDeadline(()=>supabase.from('trade_invoices').select('id,status,total').eq('id',invoiceId).eq('tradesperson_id',ownerId).maybeSingle(),9000,'Invoice balance refresh timed out.'),
     withRequestDeadline(()=>supabase.from('trade_invoice_payments').select('id,amount').eq('invoice_id',invoiceId).eq('tradesperson_id',ownerId).limit(1000),9000,'Payment balance refresh timed out.'),
    ]);
    const total=recordPence(invoice.data?.total),received=ledger.error||!ledger.data||ledger.data.length>=1000?null:sumRecordedPayments(ledger.data);
    if(invoice.error||invoice.data?.id!==invoiceId||invoice.data?.status!=='sent'||total===null||received===null||total-received!==recordPence(remaining)){setTerminal(true);onReload();throw Error('Your invoice balance changed or could not be verified. Reopen it before recording payment.');}
   }
   if(!live.current)return;
   const recoverFirst=persistInvoicePayment(localStorage,payment);
   setAttempt(payment);
   const result=await confirmInvoicePayment({
    attempt:payment,recoverFirst,
    write:()=>withRequestDeadline(()=>supabase.from('trade_invoice_payments')
     .insert(payment).select(PAYMENT_FIELDS).maybeSingle(),9000,'Payment acknowledgement timed out.'),
    read:()=>withRequestDeadline(()=>supabase.from('trade_invoice_payments')
     .select(PAYMENT_FIELDS).eq('id',payment.id).eq('invoice_id',payment.invoice_id)
     .eq('tradesperson_id',payment.tradesperson_id).maybeSingle(),9000,'Payment confirmation timed out.'),
   });
   if(result==='confirmed'||result==='rejected'){
    try{clearInvoicePayment(localStorage,payment);}catch{/* The retained identifier is still safe to check. */}
   }
   if(!live.current)return;
   if(result==='confirmed'){onConfirmed(payment.amount);return;}
   if(result==='rejected'){
    setTerminal(true);onReload();
    setError('The invoice did not accept this payment. Close and review the latest balance before trying again.');
   }else if(result==='conflict'){
    setTerminal(true);
    setError('The saved payment could not be matched. Close and verify the payment history before recording anything else.');
   }else{
    setChecking(true);
    setError('Payment not confirmed yet. Check again when you are connected. That checks the same entry and will not record a second payment.');
   }
  }catch(cause){
   if(live.current)setError(cause instanceof Error?cause.message:'Could not check the payment. Try again.');
  }finally{release();if(live.current)setBusy(false);}
 };
 return <Modal visible animationType={reduced?'none':'fade'} transparent onRequestClose={dismiss}>
  <ModalSafeArea style={s.overlay}>
   <ScrollView contentContainerStyle={s.position} keyboardShouldPersistTaps="handled">
    <View style={s.card} accessibilityViewIsModal>
     <Text style={s.title}>{checking?'Check payment record':'Confirm payment received'}</Text>
     {checking&&attempt?<Text style={s.body}>Check whether Tradarr recorded £{attempt.amount.toFixed(2)} for this invoice.</Text>:<><Text style={s.body}>Outstanding balance: £{remaining.toFixed(2)}. Record money you have already received. This does not take a card or bank payment.</Text><Text style={s.body}>Amount received (£)</Text><TextInput accessibilityLabel="Amount received" keyboardType="decimal-pad" value={amountText} onChangeText={setAmountText} editable={!busy&&!terminal&&!attempt} style={s.input}/><MotionPressable disabled={busy||terminal||!!attempt} onPress={()=>setAmountText(remaining.toFixed(2))} style={s.secondary}><Text style={s.secondaryText}>Use full remaining balance</Text></MotionPressable>{parsedAmount===null?<Text style={s.error}>Enter an amount above £0 and no more than the outstanding balance.</Text>:null}</>}
     {error?<Text style={s.error} accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Text>:null}
     {!initial.error&&!terminal?<MotionPressable disabled={busy||(!attempt&&parsedAmount===null)} onPress={()=>void submit()} style={s.primary}
       accessibilityLabel={checking?'Check payment':'Record payment'} accessibilityState={{busy,disabled:busy||(!attempt&&parsedAmount===null)}}>
       {busy?<ActivityIndicator size="small" color="#FFFFFF"/>:null}
       <Text style={s.primaryText}>{busy?'Checking…':checking?'Check payment':'Record payment'}</Text>
     </MotionPressable>:null}
     <MotionPressable disabled={busy} onPress={dismiss} style={s.secondary}
       accessibilityLabel={checking||terminal?'Close payment':'Cancel payment'}>
      <Text style={s.secondaryText}>{checking||terminal?'Close':'Cancel'}</Text>
     </MotionPressable>
    </View>
   </ScrollView>
  </ModalSafeArea>
 </Modal>;
}

const C=theme.colors;
const s=StyleSheet.create({
 overlay:{backgroundColor:'#0C1F2477'},
 position:{flexGrow:1,justifyContent:'center',padding:20},
 card:{alignSelf:'center',width:'100%',maxWidth:420,padding:19,gap:12,borderRadius:22,backgroundColor:'#FFFFFF',...theme.shadow},
 title:{fontSize:18,color:C.ink,fontWeight:'600'},
 body:{color:C.muted,fontSize:13,lineHeight:20},
 input:{minHeight:48,borderWidth:1,borderColor:C.line,borderRadius:12,padding:12,color:C.ink,fontSize:17},
 error:{color:C.ink,backgroundColor:'#FFF0E9',borderRadius:12,padding:10,fontSize:13,lineHeight:20},
 primary:{minHeight:48,paddingHorizontal:12,paddingVertical:8,borderRadius:20,backgroundColor:C.darkTeal,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},
 primaryText:{color:'#FFFFFF',fontSize:14,fontWeight:'600',flexShrink:1,textAlign:'center'},
 secondary:{minHeight:44,padding:8,borderRadius:16,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 secondaryText:{color:C.teal,fontSize:13,fontWeight:'600',textAlign:'center'}
});
