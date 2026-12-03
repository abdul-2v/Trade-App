import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Modal,ScrollView,StyleSheet,Text,View} from 'react-native';
import {ModalSafeArea} from './PhoneLayout';
import {MotionPressable,useReducedMotion} from './Motion';
import {theme} from './theme';
import {supabase} from './lib/supabase';
import {createSingleFlight} from './lib/confirmedWrite.mjs';
import {clearInvoicePayment,confirmInvoicePayment,newInvoicePayment,PAYMENT_FIELDS,persistInvoicePayment,readPendingInvoicePayment} from './lib/invoicePayment.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';

type Props={invoiceId:string;ownerId:string;remaining:number;paidOn:string;onClose:()=>void;onConfirmed:()=>void;onReload:()=>void};

export default function InvoicePaymentModal({invoiceId,ownerId,remaining,paidOn,onClose,onConfirmed,onReload}:Props){
 const reduced=useReducedMotion();
 const [initial]=useState(()=>{
  try{
   const pending=readPendingInvoicePayment(localStorage,ownerId,invoiceId);
   return {attempt:pending??newInvoicePayment(ownerId,invoiceId,remaining,paidOn),pending:Boolean(pending),error:''};
  }catch{return {attempt:null,pending:false,error:'This device could not open the payment securely. Close and refresh your invoices.'};}
 });
 const [checking,setChecking]=useState(initial.pending);
 const [error,setError]=useState(initial.error);
 const [busy,setBusy]=useState(false);
 const [terminal,setTerminal]=useState(false);
 const live=useRef(true),flight=useRef(createSingleFlight());
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 const dismiss=()=>{if(!flight.current.busy())onClose();};
 const submit=async()=>{
  if(!initial.attempt||terminal)return;
  const release=flight.current.start();
  if(!release)return;
  const attempt=initial.attempt;
  setError('');setBusy(true);
  try{
   const {data,error:authError}=await withRequestDeadline(()=>supabase.auth.getUser(),9000,'Could not check the signed-in account.');
   if(authError||data.user?.id!==attempt.tradesperson_id)throw new Error('Sign in to the same account before checking this payment.');
   if(!live.current)return;
   const recoverFirst=persistInvoicePayment(localStorage,attempt);
   const result=await confirmInvoicePayment({
    attempt,recoverFirst,
    write:()=>withRequestDeadline(()=>supabase.from('trade_invoice_payments')
     .insert(attempt).select(PAYMENT_FIELDS).maybeSingle(),9000,'Payment acknowledgement timed out.'),
    read:()=>withRequestDeadline(()=>supabase.from('trade_invoice_payments')
     .select(PAYMENT_FIELDS).eq('id',attempt.id).eq('invoice_id',attempt.invoice_id)
     .eq('tradesperson_id',attempt.tradesperson_id).maybeSingle(),9000,'Payment confirmation timed out.'),
   });
   if(result==='confirmed'||result==='rejected'){
    try{clearInvoicePayment(localStorage,attempt);}catch{/* The retained identifier is still safe to check. */}
   }
   if(!live.current)return;
   if(result==='confirmed'){onConfirmed();return;}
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
     {initial.attempt?<Text style={s.body}>
      {checking?'Check whether Tradarr recorded ':'Record that you received '}
      {'£'+initial.attempt.amount.toFixed(2)}{checking?' for this invoice.':' in full? This will not take a card or bank payment. Use the website to record partial payments.'}
     </Text>:null}
     {error?<Text style={s.error} accessibilityRole="alert" accessibilityLiveRegion="polite">{error}</Text>:null}
     {initial.attempt&&!terminal?<MotionPressable disabled={busy} onPress={()=>void submit()} style={s.primary}
       accessibilityLabel={checking?'Check payment':'Record payment'} accessibilityState={{busy,disabled:busy}}>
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
 title:{fontSize:18,color:C.ink,fontWeight:'800'},
 body:{color:C.muted,fontSize:13,lineHeight:20},
 error:{color:C.ink,backgroundColor:'#FFF0E9',borderRadius:12,padding:10,fontSize:13,lineHeight:20},
 primary:{minHeight:48,paddingHorizontal:12,paddingVertical:8,borderRadius:20,backgroundColor:C.darkTeal,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8},
 primaryText:{color:'#FFFFFF',fontSize:14,fontWeight:'800',flexShrink:1,textAlign:'center'},
 secondary:{minHeight:44,padding:8,borderRadius:16,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 secondaryText:{color:C.teal,fontSize:13,fontWeight:'800',textAlign:'center'}
});
