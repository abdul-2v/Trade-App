import {toolInterface} from './ToolInterface';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Animated,BackHandler,Easing,Image,Keyboard,Modal,ScrollView,Share,StyleSheet,Text,TextInput,View} from 'react-native';
import {requireNativeModule} from 'expo';
import ReceiptPhotoOcr from './ReceiptPhotoOcr';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import {ArrowLeft,ArrowRight,Camera,Check,CheckCircle2,FileText,Image as ImageIcon,Plus,Receipt,ScanLine,ZoomIn,ZoomOut,ShieldCheck,X} from 'lucide-react-native';
import {FadeSlideIn,MotionPressable,useAppForeground,useReducedMotion} from './Motion';
import {ModalSafeArea,usePhoneViewport} from './PhoneLayout';
import {theme} from './theme';
import {supabase} from './lib/supabase';
import {makeClientWriteId} from './lib/confirmedWrite.mjs';
import {parseProfitPence,saveProfitExpense,validProfitDate} from './lib/nativeProfitTools.mjs';
import {parseReceipt,receiptReview,receiptItemReconciliation,scanExpenseDescription,type ReceiptCategory,type ReceiptDraft,type ReceiptObservation} from './lib/receiptScanner.mjs';
import {receiptReviewSummary} from './lib/receiptReviewSummary.mjs';
import {needsSecondReceiptReading,compareReceiptReadings} from './lib/receiptCandidateReview.mjs';
import {receiptExpenseMatches} from './lib/receiptExpenseMatch.mjs';
import {filterReceiptArchive,type ReceiptArchiveRecord,type ReceiptArchiveRole} from './lib/receiptArchive.mjs';

const C=theme.colors;
const SAMPLE=['NORTHFIELD TRADE SUPPLIES','Receipt no: DEMO-104','23/12/2026','Copper pipe 18.00','Pipe fittings 7.50','Subtotal 25.50','VAT 5.10','TOTAL £30.60'];
const categoryLabels:Record<ReceiptCategory,string>={materials:'Materials',labour:'Labour',travel:'Travel / fuel',subcontractor:'Subcontractor',other:'Other'};
type Source={kind:'image'|'pdf'|'sample'|'text';uri?:string;name:string;width?:number;height?:number};
type ScannerNative={recognize:(uri:string,isPDF:boolean)=>Promise<ReceiptObservation[]>};
type Phase='idle'|'scanning'|'highlight'|'review'|'saved'|'sampleDone';
type Expense={id:string;tradesperson_id:string;invoice_id:null;quote_id:null;project_label:string;category:ReceiptCategory;description:string;amount:number;spent_on:string};
function nativeScanner():ScannerNative|null{
 try{return requireNativeModule<ScannerNative>('TradarReceiptScanner');}catch{return null;}
}
const pause=(ms:number)=>new Promise<void>(resolve=>setTimeout(resolve,ms));
const formatMoney=(value:number)=>new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(value);
function Field({label,value,onChange,disabled,decimal,placeholder}:{label:string;value:string;onChange:(v:string)=>void;disabled:boolean;decimal?:boolean;placeholder?:string}){
 return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} editable={!disabled} placeholder={placeholder??'Not detected'} placeholderTextColor={C.muted} keyboardType={decimal?'decimal-pad':'default'} style={s.input}/></View>;
}
function ScanFrame({source,observations,phase,manual,progress}:{source:Source|null;observations:ReceiptObservation[];phase:Phase;manual:boolean;progress:number|null}){
 const viewport=usePhoneViewport(),reduce=useReducedMotion(),foreground=useAppForeground();
 const beam=useRef(new Animated.Value(0)).current;
 const active=phase==='scanning';
 const width=Math.min(viewport.width-66,240),height=Math.max(175,Math.min(275,viewport.height*.34));
 const actualW=source?.width||width,actualH=source?.height||height;
 const scale=Math.min(width/actualW,height/actualH);
 const imageW=actualW*scale,imageH=actualH*scale;
 useEffect(()=>{
  beam.setValue(0);
  if(!active||reduce||!foreground)return;
  const loop=Animated.loop(Animated.sequence([
   Animated.timing(beam,{toValue:1,duration:1350,easing:Easing.inOut(Easing.quad),useNativeDriver:true,isInteraction:false}),
   Animated.timing(beam,{toValue:0,duration:1350,easing:Easing.inOut(Easing.quad),useNativeDriver:true,isInteraction:false})
  ]));loop.start();return()=>loop.stop();
 },[active,reduce,foreground,beam]);
 const hasPhoto=source?.kind==='image'&&source.uri;
 return <View style={[s.stage,{minHeight:height+106}]}>
  <View style={s.status}><View style={[s.statusDot,active&&{backgroundColor:'#F59B75'}]}/><Text style={s.stageStatus}>{phase==='scanning'?'Reading document':phase==='highlight'?'Text recognised':phase==='review'?(manual?'Document selected':'Review extracted details'):'Ready to scan'}</Text></View>
  <FadeSlideIn key={source?.uri??source?.kind??"empty"}><View style={[s.scanFrame,{width,height}]}>
   <View pointerEvents="none" style={[s.corner,s.topLeft]}/><View pointerEvents="none" style={[s.corner,s.topRight]}/><View pointerEvents="none" style={[s.corner,s.bottomLeft]}/><View pointerEvents="none" style={[s.corner,s.bottomRight]}/>
   {!source?<View style={s.emptyPreview}><ScanLine size={44} strokeWidth={1.45} color="#9AD9CD"/><Text style={s.scanTitle}>Scan a document</Text><Text style={s.scanHint}>Receipt or supplier invoice</Text></View>:hasPhoto?<View style={{width:imageW,height:imageH,overflow:'hidden',backgroundColor:'#FFFFFF',borderRadius:3}}>
    <Image source={{uri:source.uri}} resizeMode="contain" style={{width:'100%',height:'100%'}} accessibilityLabel="Selected document"/>
    {phase==='highlight'||phase==='review'?observations.filter(o=>(o.page??0)===0&&typeof o.x==='number'&&typeof o.y==='number'&&typeof o.width==='number'&&typeof o.height==='number').slice(0,60).map((o,index)=><View key={index} pointerEvents="none" style={[s.detected,{left:Math.max(0,Math.min(1,o.x!))*imageW,top:Math.max(0,Math.min(1,o.y!))*imageH,width:Math.max(0,Math.min(1-o.x!,o.width!))*imageW,height:Math.max(0,Math.min(1-o.y!,o.height!))*imageH}]}/>):null}
   </View>:source.kind==='sample'?<View style={s.paper}>{SAMPLE.map((line,i)=><Text key={i} style={[s.paperLine,i===0&&s.paperTitle,i===SAMPLE.length-1&&s.paperTotal,(phase==='highlight'||phase==='review')&&s.paperHighlight]}>{line}</Text>)}</View>:<View style={s.filePreview}><FileText size={56} color={C.teal} strokeWidth={1.4}/><Text numberOfLines={3} style={s.fileName}>{source.name}</Text><Text style={s.fileMeta}>{source.kind==='pdf'?'PDF document':'Pasted document text'}</Text></View>}
   {active&&!reduce?<Animated.View pointerEvents="none" style={[s.beam,{transform:[{translateY:beam.interpolate({inputRange:[0,1],outputRange:[0,height-3]})}]}]}/>:null}
  </View></FadeSlideIn>
  <Text style={s.stageCaption}>{active?(progress===null?'Reading text on your device…':'Reading text · '+Math.round(progress*100)+'%'):phase==='review'&&manual?'Document ready for manual entry':phase==='highlight'||phase==='review'?observations.length+' text segments recognised':'Keep the text clear, flat and well lit.'}</Text>
 </View>;
}

// Read the original at full width on both platforms, with explicit zoom
// controls that remain available on Android (where iOS ScrollView zoom is absent).
function OriginalDocumentViewer({source,observations,onClose}:{source:Source;observations:ReceiptObservation[];onClose:()=>void}){
 const viewport=usePhoneViewport(),[zoom,setZoom]=useState(1),[markText,setMarkText]=useState(false),[failed,setFailed]=useState(false);
 const [size,setSize]=useState({w:source.width||0,h:source.height||0});
 const [width,setWidth]=useState(Math.max(240,viewport.width-24));
 const imageWidth=width*zoom,imageHeight=size.w>0&&size.h>0?imageWidth*size.h/size.w:imageWidth;
 const boxes=observations.filter(o=>(o.page??0)===0&&[o.x,o.y,o.width,o.height].every(n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1)&&o.width!>0&&o.height!>0);
 useEffect(()=>{if(size.w||!source.uri||typeof Image.getSize!=='function')return;let active=true;Image.getSize(source.uri,(w,h)=>{if(active&&w>0&&h>0)setSize({w,h})},()=>{});return()=>{active=false;};},[source.uri,size.w]);
 return <Modal visible presentationStyle="fullScreen" animationType="fade" onRequestClose={onClose} accessibilityViewIsModal>
  <ModalSafeArea style={s.viewerRoot}>
   <View style={s.viewerHeader}><View style={{flex:1,minWidth:0}}><Text style={s.viewerTitle}>Original document</Text><Text numberOfLines={1} style={s.viewerHint}>{source.name}</Text></View><MotionPressable onPress={onClose} accessibilityLabel="Close original document" style={s.viewerButton}><X size={23} color="#FFFFFF"/></MotionPressable></View>
   <View style={s.viewerControls}>
    <MotionPressable onPress={()=>setZoom(z=>Math.max(1,z-.5))} disabled={zoom<=1} accessibilityLabel="Zoom out original" style={s.viewerButton}><ZoomOut size={21} color="#FFFFFF"/></MotionPressable>
    <MotionPressable onPress={()=>setZoom(1)} accessibilityLabel="Reset original zoom" style={s.viewerButton}><Text style={s.viewerHint}>{Math.round(zoom*100)}%</Text></MotionPressable>
    <MotionPressable onPress={()=>setZoom(z=>Math.min(4,z+.5))} disabled={zoom>=4} accessibilityLabel="Zoom in original" style={s.viewerButton}><ZoomIn size={21} color="#FFFFFF"/></MotionPressable>
    {boxes.length?<MotionPressable onPress={()=>setMarkText(v=>!v)} accessibilityLabel="Toggle recognised text highlights" accessibilityState={{selected:markText}} style={[s.viewerButton,markText&&{backgroundColor:'#287869'}]}><Text style={s.viewerHint}>{markText?'Hide text marks':'Show text marks'}</Text></MotionPressable>:null}
   </View>
   <View style={{flex:1,minHeight:0}} onLayout={event=>{const w=event.nativeEvent.layout.width;if(w>0)setWidth(Math.max(1,w-16));}}>
    {failed?<View style={{padding:20}}><Text style={s.viewerHint}>The original image is unavailable. Return to the extracted details.</Text></View>:<ScrollView nestedScrollEnabled style={{flex:1}} contentContainerStyle={{padding:8}}>
     <ScrollView horizontal nestedScrollEnabled contentContainerStyle={{width:imageWidth}}>
      <View style={{width:imageWidth,height:imageHeight,backgroundColor:'#FFFFFF',position:'relative'}}>
       <Image accessibilityLabel="Original receipt or invoice image" source={{uri:source.uri}} resizeMode="contain" style={{width:imageWidth,height:imageHeight}} onError={()=>setFailed(true)} onLoad={event=>{const src=event.nativeEvent.source;if(src.width>0&&src.height>0)setSize({w:src.width,h:src.height});}}/>
       {markText&&size.w>0?boxes.slice(0,500).map((o,i)=><View key={i} pointerEvents="none" style={[s.detected,{left:o.x!*imageWidth,top:o.y!*imageHeight,width:Math.min(o.width!,1-o.x!)*imageWidth,height:Math.min(o.height!,1-o.y!)*imageHeight}]}/>):null}
      </View>
     </ScrollView>
    </ScrollView>}
   </View><Text style={s.viewerFooter}>Scroll to inspect small print. Zoom in to verify amounts against the original.</Text>
  </ModalSafeArea>
 </Modal>;
}
type ScannerProps={userId:string;role?:ReceiptArchiveRole;goBack:()=>void;openExpenses:()=>void};
export default function ReceiptScannerScreen(props:ScannerProps){
 // A different identity starts a fresh workspace, even if navigation reuses the screen.
 return <ReceiptScannerWorkspace key={props.userId+':'+(props.role??'trade')} {...props}/>;
}
function ReceiptScannerWorkspace({userId,role='trade',goBack,openExpenses}:ScannerProps){
 const customer=role==='customer';
 const reduce=useReducedMotion();
 const [scanner]=useState(nativeScanner);
 const [phase,setPhase]=useState<Phase>('idle'),[source,setSource]=useState<Source|null>(null);
 const [observations,setObservations]=useState<ReceiptObservation[]>([]),[draft,setDraft]=useState<ReceiptDraft|null>(null);
 const [costAmount,setCostAmount]=useState(''),[costDate,setCostDate]=useState(''),[confirmedPaid,setConfirmedPaid]=useState(false),[error,setError]=useState(''),[choosing,setChoosing]=useState(false);
 const [pasteOpen,setPasteOpen]=useState(false),[pasted,setPasted]=useState(''),[showText,setShowText]=useState(false);
 const [saving,setSaving]=useState(false),[pending,setPending]=useState<Expense|null>(null),[saved,setSaved]=useState<Expense|null>(null);
 const [duplicateReview,setDuplicateReview]=useState<{ids:string[];approved:boolean}|null>(null);
 const [manual,setManual]=useState(false),[progress,setProgress]=useState<number|null>(null);
 const [archive,setArchive]=useState<ReceiptArchiveRecord[]>([]),[archiveQuery,setArchiveQuery]=useState(''),[archivePage,setArchivePage]=useState(0),[archiveOpen,setArchiveOpen]=useState(false),[archiveBusy,setArchiveBusy]=useState(false),[archiveNotice,setArchiveNotice]=useState(''),[archiveSaved,setArchiveSaved]=useState<ReceiptArchiveRecord|null>(null),[archiveDirty,setArchiveDirty]=useState(false),[archiveSelected,setArchiveSelected]=useState<ReceiptArchiveRecord|null>(null);
 const archiveRepo=useRef<typeof import('./lib/nativeReceiptArchive')|null>(null),archiveAttempt=useRef<{id:string;createdAt:string}|null>(null),archiveRevision=useRef(0);
 const [originalViewer,setOriginalViewer]=useState<{source:Source;observations:ReceiptObservation[]}|null>(null);
 const [photoJob,setPhotoJob]=useState<{token:number;base64:string;kind:'image'|'pdf'}|null>(null);
 const photoPending=useRef<{token:number;resolve:(lines:ReceiptObservation[])=>void;reject:(error:Error)=>void}|null>(null);
 const lock=useRef(false),pickerLock=useRef(false),generation=useRef(0),mounted=useRef(true);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current+=1;photoPending.current?.reject(new Error('Scan cancelled'));photoPending.current=null;};},[]);
 useEffect(()=>{let active=true;const revision=archiveRevision.current;void import('./lib/nativeReceiptArchive').then(async repo=>{archiveRepo.current=repo;const records=await repo.readReceiptArchive(userId,role);if(active&&revision===archiveRevision.current)setArchive(records);}).catch(()=>{/* Archive is optional until a person chooses to use it. */});return()=>{active=false;};},[userId,role]);
 const finishPhoto=(token:number,lines:ReceiptObservation[]|null,message?:string)=>{
  const pendingPhoto=photoPending.current;
  if(!pendingPhoto||pendingPhoto.token!==token)return;
  photoPending.current=null;setPhotoJob(null);setProgress(null);
  if(lines)pendingPhoto.resolve(lines);else pendingPhoto.reject(new Error(message??'Unable to read this photo.'));
 };
 const cancelPhoto=()=>{if(photoPending.current)finishPhoto(photoPending.current.token,null,'Scan cancelled');};
 const readPhoto=(token:number,base64:string,kind:'image'|'pdf'='image')=>new Promise<ReceiptObservation[]>((resolve,reject)=>{
  photoPending.current={token,resolve,reject};setPhotoJob({token,base64,kind});
 });
 const busy=phase==='scanning'||phase==='highlight'||choosing;
 const disabled=saving||archiveBusy||!!pending;
 const reset=()=>{if(lock.current)return;setOriginalViewer(null);archiveAttempt.current=null;setArchiveSaved(null);setArchiveDirty(false);setArchiveNotice('');generation.current+=1;cancelPhoto();setManual(false);setProgress(null);setPhase('idle');setSource(null);setObservations([]);setDraft(null);setCostAmount('');setCostDate('');setConfirmedPaid(false);setDuplicateReview(null);setError('');setPasteOpen(false);setPasted('');setShowText(false);setPending(null);setSaved(null);};
 const enterManually=()=>{
  if(!source||source.kind==='sample'||source.kind==='text')return;
  generation.current+=1;cancelPhoto();setProgress(null);setObservations([]);
  setDraft({...parseReceipt([]),kind:source.kind==='pdf'?'invoice':'receipt'});setCostAmount('');setCostDate('');setConfirmedPaid(false);setDuplicateReview(null);
  setManual(true);setError('');setPhase('review');
 };
 const back=()=>{
  if(lock.current)return;
  if(pending){Alert.alert('Save not confirmed','Retry this expense before leaving so it is not recorded twice.',[{text:'Stay',style:'cancel'},{text:'Leave anyway',style:'destructive',onPress:goBack}]);return;}
  if(phase==='idle'||phase==='saved'||phase==='sampleDone'){goBack();return;}
  Alert.alert('Discard this scan?','The current document has not been saved.',[{text:'Keep reviewing',style:'cancel'},{text:'Discard',style:'destructive',onPress:reset}]);
 };
 useEffect(()=>{const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{back();return true;});return()=>subscription.remove();});
 const run=async(next:Source,provided?:ReceiptObservation[],photoBase64?:string|null)=>{
  const token=++generation.current;archiveAttempt.current=null;setArchiveSaved(null);setArchiveDirty(false);setArchiveNotice('');
  const current=()=>mounted.current&&generation.current===token;
  cancelPhoto();Keyboard.dismiss();setError('');setSource(next);setObservations([]);setDraft(null);setCostAmount('');setCostDate('');setConfirmedPaid(false);setDuplicateReview(null);setPasteOpen(false);setShowText(false);setManual(false);setProgress(null);
  const manualReview=(message:string)=>{
   if(!current())return;
   setObservations([]);setDraft({...parseReceipt([]),kind:next.kind==='pdf'?'invoice':'receipt'});setCostAmount('');setCostDate('');setConfirmedPaid(false);
   setManual(true);setPhase('review');setError(message);
  };
  const fallbackData=async()=>{
   if(photoBase64)return photoBase64;
   if(!next.uri||!current())return '';
   try{
    const {File}=await import('expo-file-system');const local=new File(next.uri);
    if(!local.exists||local.size<4||local.size>15*1024*1024)return '';
    if(next.kind==='pdf'){const data=await local.base64();return data.startsWith('JVBERi0')?data:'';}
    const data=await local.base64();if(data.startsWith('/9j/'))return data;
    // Convert non-JPEG photos for local OCR only; keep the original attachment.
    const {manipulateAsync,SaveFormat}=await import('expo-image-manipulator');
    const longest=Math.max(next.width||0,next.height||0);
    const actions=longest>3600?[{resize:next.width!>=next.height!?{width:3600}:{height:3600}}]:[];
    const converted=await manipulateAsync(next.uri,actions,{compress:.92,format:SaveFormat.JPEG,base64:true});
    try{if(converted.uri!==next.uri)new File(converted.uri).delete();}catch{/* Cache only. */}
    return converted.base64||'';
   }catch{return '';}
  };
  const nativeThenFallback=async()=>{
   let primary:ReceiptObservation[]=[];
   try{primary=await scanner!.recognize(next.uri!,next.kind==='pdf');}catch{/* Native failure can use the local WebView reader. */}
   if(!current())return primary;
   if(!needsSecondReceiptReading(primary))return primary;
   const data=await fallbackData();if(!data||!current())return primary;
   if(current())setProgress(null);
   try{const alternate=await readPhoto(token,data,next.kind==='pdf'?'pdf':'image');return compareReceiptReadings(primary,alternate);}
   catch{return primary;}
  };
  if(!provided&&!scanner&&next.kind==='pdf'&&!photoBase64){
   manualReview('The PDF could not be prepared for automatic reading. Enter the details or paste the PDF text below.');return;
  }
  setPhase('scanning');
  try{
   let recognition:Promise<ReceiptObservation[]>;
   if(provided)recognition=Promise.resolve(provided);
   else if(scanner&&next.uri)recognition=nativeThenFallback();
   else if(next.kind==='image'&&photoBase64)recognition=readPhoto(token,photoBase64);
   else if(next.kind==='pdf'&&photoBase64)recognition=readPhoto(token,photoBase64,'pdf');
   else throw new Error('This photo could not be read automatically. Please enter the details below.');
   const [lines]=await Promise.all([recognition,reduce?Promise.resolve():pause(provided?1700:900)]);
   if(!current())return;
   if(!Array.isArray(lines)||!lines.some(line=>typeof line.text==='string'&&line.text.trim()))throw new Error('No readable text was found. Try a clearer image or paste the text.');
   if(lines.length>1000)throw new Error('This document has too much text. Scan fewer pages at a time.');
   const cleanLines=lines.filter(line=>typeof line.text==='string'&&line.text.trim());
   const result=parseReceipt(cleanLines);
   setObservations(cleanLines);setPhase('highlight');
   if(!reduce)await pause(650);
   if(!current())return;
   setDraft(result);setCostAmount(result.paymentUncertain?'':result.kind==='invoice'?result.paidAmount:result.paidAmount||result.total);setCostDate(result.paymentDateUncertain?'':result.paymentDate||(result.kind==='receipt'?result.date:''));setConfirmedPaid(false);setPhase('review');
  }catch(e){if(current()){
   const message=e instanceof Error?e.message:'Unable to read that document.';
   if(next.kind==='image'||next.kind==='pdf')manualReview(message.includes('kept')?message:message+' Your document has been kept.');
   else{setPhase('idle');setSource(null);setError(message);}
  }}
 };
 const select=async(kind:'camera'|'photo'|'pdf')=>{
  if(pickerLock.current||busy||disabled)return;
  pickerLock.current=true;setChoosing(true);setError('');
  try{
   if(kind==='pdf'){
    const result=await DocumentPicker.getDocumentAsync({type:'application/pdf',copyToCacheDirectory:true,multiple:false});
    if(result.canceled||!mounted.current)return;
    const file=result.assets[0];
    if(file.size&&file.size>15*1024*1024){setError('Choose a PDF up to 15 MB and five pages.');return;}
    let base64:string|undefined;
    if(!scanner){try{const {File}=await import('expo-file-system');const local=new File(file.uri);if(local.size>=5&&local.size<=15*1024*1024){const data=await local.base64();if(data.startsWith('JVBERi0'))base64=data;}}catch{/* Manual entry remains available. */}}
    if(!mounted.current)return;void run({kind:'pdf',uri:file.uri,name:file.name},undefined,base64);
   }else{
    if(kind==='camera'){
     const permission=await ImagePicker.requestCameraPermissionsAsync();
     if(!mounted.current)return;
     if(!permission.granted){setError('Camera access is required. You can choose a photo instead.');return;}
    }
    const options:ImagePicker.ImagePickerOptions={mediaTypes:['images'],quality:.85,base64:!scanner};
    const result=kind==='camera'?await ImagePicker.launchCameraAsync(options):await ImagePicker.launchImageLibraryAsync(options);
    if(result.canceled||!mounted.current)return;
    const file=result.assets[0];
    if(file.fileSize&&file.fileSize>15*1024*1024){setError('Choose an image up to 15 MB.');return;}
    void run({kind:'image',uri:file.uri,name:file.fileName??'Receipt photo',width:file.width,height:file.height},undefined,file.base64);
   }
  }catch{if(mounted.current)setError('The document could not be opened. Try another file.');}
  finally{pickerLock.current=false;if(mounted.current)setChoosing(false);}
 };
 const change=<K extends keyof ReceiptDraft,>(key:K,value:ReceiptDraft[K])=>{
  if(disabled)return;
  setDraft(old=>old?{...old,[key]:value,...(key==='total'?{rounding:'',grossBeforeRounding:''}:{})}:old);if(archiveSaved)setArchiveDirty(true);setConfirmedPaid(false);setDuplicateReview(null);setError('');
 };
 const save=async()=>{
  if(customer||lock.current||!mounted.current||!userId||!draft||!source||source.kind==='sample'||(pending&&pending.tradesperson_id!==userId))return;
  const cents=parseProfitPence(costAmount,{positive:true}),total=parseProfitPence(draft.total,{positive:true}),vat=draft.vat.trim()?parseProfitPence(draft.vat):null;
  if(!pending&&draft.unsupported){setError('This scan appears to be a credit, refund or quote. It cannot be recorded as a new positive expense.');return;}
  if(!pending&&!confirmedPaid){setError('Confirm the actual payment amount and date before recording an expense.');return;}
  if(!pending&&(!draft.supplier.trim()||!validProfitDate(draft.date)||!validProfitDate(costDate)||draft.currency!=='GBP'||cents===null||total===null||cents>total||(draft.vat.trim()&&(vat===null||vat>total)))){
   setError('Confirm supplier, document date and actual paid date (YYYY-MM-DD), GBP and a positive total. Cost and VAT must not exceed the total.');return;
  }
  let attempted=!!pending;
  const payload=pending??{id:makeClientWriteId(),tradesperson_id:userId,invoice_id:null,quote_id:null,project_label:'Scanned document',category:draft.category,description:scanExpenseDescription(draft),amount:(cents??0)/100,spent_on:costDate};
  lock.current=true;setSaving(true);setError('');Keyboard.dismiss();
  try{
   const auth=await supabase.auth.getUser();
   if(auth.error||auth.data?.user?.id!==userId||!mounted.current)throw new Error('Reconnect to the same account before saving.');
   if(!pending){
    const check=await supabase.from('trade_job_costs').select('id,description').eq('tradesperson_id',userId).eq('spent_on',payload.spent_on).eq('amount',payload.amount).limit(101);
    if(!mounted.current)return;
    if(check.error||!Array.isArray(check.data)||check.data.length>=101)throw new Error('Could not reliably check matching expenses. Review Job profit before recording this cost.');
    const candidates=receiptExpenseMatches(draft,check.data);
    if(candidates.same.length){setError('A payment with this supplier and document reference already exists for this date and amount. Check Job profit before recording it again.');return;}
    if(candidates.possible.length&&(!duplicateReview?.approved||JSON.stringify(duplicateReview.ids)!==JSON.stringify(candidates.possible))){
     setDuplicateReview({ids:candidates.possible,approved:false});setError('A similar payment already exists. Check the original receipts before recording a separate transaction.');return;
    }
    const currentAuth=await supabase.auth.getUser();
    if(!mounted.current)return;
    if(currentAuth.error||currentAuth.data?.user?.id!==userId)throw Error('Reconnect to the same account before saving.');
    setPending(payload);
   }
   attempted=true;
   const confirmed=await saveProfitExpense<Expense>(
    ()=>supabase.from('trade_job_costs').insert(payload).select('*').single(),
    ()=>supabase.from('trade_job_costs').select('*').eq('id',payload.id).eq('tradesperson_id',userId).maybeSingle(),payload);
   if(!mounted.current)return;
   setSaved(confirmed);setPending(null);if(archiveSaved)setArchiveDirty(true);setPhase('saved');
  }catch(e){if(mounted.current)setError(attempted?'Save was not confirmed. Retry the same expense.':e instanceof Error?e.message:'Save was not confirmed. Retry the same expense.');}
  finally{lock.current=false;if(mounted.current)setSaving(false);}
 };
 const saveDocument=async()=>{
  if(lock.current||archiveSaved&&!archiveDirty||!mounted.current||!draft||!source||source.kind==='sample'||!userId)return;
  lock.current=true;archiveRevision.current++;setArchiveBusy(true);setArchiveNotice('');Keyboard.dismiss();const scanVersion=generation.current;
  const attempt=archiveAttempt.current??{id:makeClientWriteId(),createdAt:new Date().toISOString()};archiveAttempt.current=attempt;
  try{const repo=archiveRepo.current??await import('./lib/nativeReceiptArchive');archiveRepo.current=repo;
   const result=archiveSaved?{record:await repo.updateReceiptArchive(userId,role,archiveSaved.id,draft,saved?.id),reused:false}:await repo.persistReceiptArchive(userId,role,{...attempt,draft,source:{kind:source.kind,name:source.name,uri:source.uri,width:source.width,height:source.height},expenseId:saved?.id});
   if(!mounted.current||scanVersion!==generation.current)return;setArchiveSaved(result.record);setArchiveDirty(result.reused);setArchive(old=>[result.record,...old.filter(r=>r.id!==result.record.id)]);setArchiveOpen(true);setArchiveNotice(result.reused?'This original is already saved. Choose Update saved details to replace its reviewed details.':'Document and reviewed details saved privately on this device.');
  }catch(e){if(mounted.current)setArchiveNotice(e instanceof Error?e.message:'The document could not be saved. Please try again.');}
  finally{lock.current=false;if(mounted.current)setArchiveBusy(false);}
 };
 const openOriginal=async(record:ReceiptArchiveRecord)=>{try{const repo=archiveRepo.current??await import('./lib/nativeReceiptArchive');const uri=repo.receiptArchiveUri(userId,role,record);if(record.source.kind==='image'&&uri){if(mounted.current)setOriginalViewer({source:{...record.source,uri},observations:[]});return;}await repo.openReceiptArchive(userId,role,record);}catch(e){if(mounted.current)setArchiveNotice(e instanceof Error?e.message:'Could not open the original document.');}};
 const reopenDocument=(record:ReceiptArchiveRecord)=>{if(lock.current||pending)return;generation.current++;archiveAttempt.current=null;setSaved(null);setPasteOpen(false);setPasted('');setShowText(false);setOriginalViewer(null);setArchiveSaved(record);setArchiveDirty(false);setArchiveSelected(null);setArchiveNotice('');setDraft(record.draft);const uri=archiveRepo.current?.receiptArchiveUri(userId,role,record)??undefined;setSource({...record.source,uri});setObservations([]);setManual(true);setCostAmount(record.draft.paymentUncertain?'':record.draft.kind==='invoice'?record.draft.paidAmount:record.draft.paidAmount||record.draft.total);setCostDate(record.draft.paymentDateUncertain?'':record.draft.paymentDate||(record.draft.kind==='receipt'?record.draft.date:''));setConfirmedPaid(false);setDuplicateReview(null);setError('');setPhase('review');};
 const removeDocument=(record:ReceiptArchiveRecord)=>Alert.alert('Delete this saved document?','Its saved local copy and extracted details will be removed. Any separately recorded expense is unchanged.',[{text:'Keep',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>{void (async()=>{try{const repo=archiveRepo.current??await import('./lib/nativeReceiptArchive');archiveRevision.current++;await repo.deleteReceiptArchive(userId,role,record.id);if(mounted.current){setArchive(old=>old.filter(r=>r.id!==record.id));setArchiveSelected(null);setArchiveNotice('Saved document deleted.');}}catch(e){if(mounted.current)setArchiveNotice(e instanceof Error?e.message:'Could not delete the saved document.');}})();}}]);
 const shareDocument=async(record:ReceiptArchiveRecord)=>{const d=record.draft;const lines=[d.supplier||record.source.name,d.kind==='invoice'?'Invoice details':'Receipt details',d.reference?'Reference: '+d.reference:'',d.date?'Document date: '+d.date:'',d.total?'Document total: '+(d.currency||'Currency unconfirmed')+' '+d.total:'',d.subtotal?'Subtotal: '+d.subtotal:'',d.vat?'VAT: '+d.vat:'',...d.items.slice(0,20).map(i=>i.name+' — '+i.amount),'Extracted from a document; check against the original.'];try{await Share.share({message:lines.filter(Boolean).join('\n')});}catch{if(mounted.current)setArchiveNotice('Could not open sharing.');}};
 const exportDocuments=async(records:ReceiptArchiveRecord[])=>{
  if(lock.current||!records.length)return;lock.current=true;setArchiveBusy(true);setArchiveNotice('');
  try{const repo=archiveRepo.current??await import('./lib/nativeReceiptArchive');await repo.shareReceiptArchiveCsv(userId,role,records.map(r=>r.id),()=>mounted.current);}
  catch(e){if(mounted.current)setArchiveNotice(e instanceof Error?e.message:'Could not export your document register.');}
  finally{lock.current=false;if(mounted.current)setArchiveBusy(false);}
 };
 const visibleArchive=filterReceiptArchive(archive,archiveQuery),archivePageCount=Math.max(1,Math.ceil(visibleArchive.length/6)),currentArchivePage=Math.min(archivePage,archivePageCount-1);
 const archivePanel=<View style={s.reviewSheet}>
  <MotionPressable onPress={()=>{setArchiveOpen(!archiveOpen);setArchiveSelected(null);}} accessibilityLabel={archiveOpen?'Hide saved documents':'Show saved documents'} style={s.sectionHead}><View style={{flex:1}}><Text style={s.sheetTitle}>Saved documents · {archive.length}</Text><Text style={s.hint}>Private on this device, separate from any payment.</Text></View><Text style={s.secondaryText}>{archiveOpen?'Hide':'Show'}</Text></MotionPressable>
  {archiveOpen?<>{archiveSelected?<View style={s.itemSummary}>
   <MotionPressable onPress={()=>setArchiveSelected(null)} style={s.textButton}><ArrowLeft size={17} color={C.teal}/><Text style={s.secondaryText}>All saved documents</Text></MotionPressable>
   <Text style={s.sheetTitle}>{archiveSelected.draft.supplier||archiveSelected.source.name}</Text><Text style={s.hint}>{archiveSelected.draft.kind==='invoice'?'Invoice':'Receipt'} · {archiveSelected.draft.date||'Date not confirmed'}{archiveSelected.draft.reference?' · '+archiveSelected.draft.reference:''}</Text>
   <Text style={s.itemTotal}>{archiveSelected.draft.total?(archiveSelected.draft.currency==='GBP'?'£':archiveSelected.draft.currency+' ')+archiveSelected.draft.total:'Total not confirmed'}</Text>
   {archiveSelected.draft.subtotal||archiveSelected.draft.vat?<Text style={s.hint}>Subtotal {archiveSelected.draft.subtotal||'Not confirmed'} · VAT {archiveSelected.draft.vat||'Not confirmed'}</Text>:null}
   {archiveSelected.draft.paidAmount||archiveSelected.draft.balanceDue?<Text style={s.hint}>Printed payment {archiveSelected.draft.paidAmount||'Not confirmed'} · Outstanding {archiveSelected.draft.balanceDue||'Not confirmed'}</Text>:null}
   {archiveSelected.expenseId?<Text style={s.hint}>A separate business expense was recorded.</Text>:null}
   {archiveSelected.attachment&&archiveSelected.source.kind==='image'&&archiveRepo.current?.receiptArchiveUri(userId,role,archiveSelected)?<MotionPressable onPress={()=>void openOriginal(archiveSelected)} accessibilityLabel="Open saved receipt image"><Image source={{uri:archiveRepo.current.receiptArchiveUri(userId,role,archiveSelected)!}} resizeMode="contain" style={{height:190,width:'100%',backgroundColor:C.white,borderRadius:9}}/></MotionPressable>:null}
   {archiveSelected.attachment?<MotionPressable onPress={()=>void openOriginal(archiveSelected)} style={s.secondary}><FileText size={18} color={C.teal}/><Text style={s.secondaryText}>Open original {archiveSelected.source.kind==='pdf'?'PDF':'image'}</Text></MotionPressable>:<Text style={s.hint}>Saved from pasted text; no original file.</Text>}
   {archiveSelected.draft.items.length?<Text style={s.label}>Line items · {archiveSelected.draft.items.length}</Text>:null}
   {archiveSelected.draft.items.map((item,i)=><View key={i} style={s.itemRow}><Text style={[s.hint,{flex:1}]}>{item.name}{item.quantity?' · Qty '+item.quantity:''}</Text><Text style={s.label}>{item.amount}</Text></View>)}
   <MotionPressable onPress={()=>reopenDocument(archiveSelected)} style={s.secondary}><Text style={s.secondaryText}>Edit saved details</Text></MotionPressable>
   {archiveSelected.draft.warnings.length?<Text style={s.hint}>{archiveSelected.draft.warnings.join(' ')}</Text>:null}
   <View style={s.actionRow}><MotionPressable onPress={()=>void shareDocument(archiveSelected)} style={[s.secondary,s.half]}><Text style={s.secondaryText}>Share details</Text></MotionPressable><MotionPressable onPress={()=>removeDocument(archiveSelected)} style={[s.secondary,s.half]}><Text style={s.secondaryText}>Delete document</Text></MotionPressable></View>
  </View>:<>
   <TextInput accessibilityLabel="Find saved documents" value={archiveQuery} onChangeText={v=>{setArchiveQuery(v);setArchivePage(0);}} placeholder="Find supplier, reference or date" style={s.input}/>
   {visibleArchive.length?<MotionPressable onPress={()=>void exportDocuments(visibleArchive)} disabled={archiveBusy} style={s.secondary}><FileText size={19} color={C.teal}/><Text style={s.secondaryText}>Export {visibleArchive.length} document{visibleArchive.length===1?'':'s'} as CSV</Text></MotionPressable>:null}
   {visibleArchive.length?<Text style={s.hint}>Exports the matching reviewed details, not original images or a confirmed payment ledger.</Text>:null}
   {visibleArchive.slice(currentArchivePage*6,currentArchivePage*6+6).map(record=><MotionPressable key={record.id} accessibilityLabel={'View saved document '+(record.draft.supplier||record.source.name)} onPress={()=>{setArchiveSelected(record);setArchiveNotice('');}} style={s.archiveRow}><FileText size={23} color={C.teal}/><View style={{flex:1}}><Text style={s.label}>{record.draft.supplier||record.source.name}</Text><Text style={s.hint}>{record.draft.kind==='invoice'?'Invoice':'Receipt'} · {record.draft.date||record.createdAt.slice(0,10)}</Text></View><Text style={s.label}>{record.draft.total?(record.draft.currency==='GBP'?'£':record.draft.currency+' ')+record.draft.total:'Review'}</Text><ArrowRight size={17} color={C.teal}/></MotionPressable>)}
   {!visibleArchive.length?<Text style={s.hint}>{archive.length?'No matching documents.':'Scan a receipt or invoice and choose Save document to keep it here.'}</Text>:null}
   {archivePageCount>1?<View style={s.actionRow}><MotionPressable onPress={()=>setArchivePage(currentArchivePage-1)} disabled={currentArchivePage===0} style={s.secondary}><Text style={s.secondaryText}>Previous</Text></MotionPressable><Text style={s.hint}>{currentArchivePage+1} / {archivePageCount}</Text><MotionPressable onPress={()=>setArchivePage(currentArchivePage+1)} disabled={currentArchivePage===archivePageCount-1} style={s.secondary}><Text style={s.secondaryText}>Next</Text></MotionPressable></View>:null}
  </>}</>:null}
  {archiveNotice?<Text accessibilityRole="alert" style={s.hint}>{archiveNotice}</Text>:null}
 </View>;
 const archiveSaveButton=<><MotionPressable disabled={archiveBusy||saving||!!pending||!!archiveSaved&&!archiveDirty} onPress={()=>void saveDocument()} style={s.secondary}>{archiveBusy?<ActivityIndicator color={C.teal}/>:<FileText size={19} color={C.teal}/>}<Text style={s.secondaryText}>{archiveSaved?(archiveDirty?'Update saved details':'Document saved'):'Save document'}</Text></MotionPressable>{archiveNotice?<Text style={s.hint} accessibilityRole="alert">{archiveNotice}</Text>:null}</>;
 const itemsCheck=draft?receiptItemReconciliation(draft.items,draft.subtotal,draft.total):null;
 const reviewSummary=draft?receiptReviewSummary(draft,role):null;
 const openCurrentPdf=async()=>{
  if(!source?.uri||source.kind!=='pdf'||busy)return;
  try{const {File}=await import('expo-file-system');const file=new File(source.uri);
   if(!file.exists)throw Error('The original PDF is no longer available.');
   if(!mounted.current)return;
   if(await file.canPreview({mimeType:'application/pdf'})){if(mounted.current)await file.preview({title:source.name,mimeType:'application/pdf'});return;}
   const Sharing=await import('expo-sharing');if(!await Sharing.isAvailableAsync())throw Error('PDF preview is not available on this device.');
   if(mounted.current)await Sharing.shareAsync(file.uri,{mimeType:'application/pdf',dialogTitle:'Open original PDF'});
  }catch(e){if(mounted.current)setError(e instanceof Error?e.message:'Could not open the original PDF.');}
 };
 const paste=()=>{
  if(busy||disabled||lock.current)return;
  if(!pasted.trim()){setError('Paste the receipt or invoice text first.');return;}
  const lines=pasted.split(/\r?\n/).map(text=>({text}));
  // Correcting an archived document must never start a new document or copy
  // its original again. Parse into the existing review draft, then save explicitly.
  if(archiveSaved&&source&&draft){
   if(lines.length>1000){setError('This document has too much text. Paste fewer pages at a time.');return;}
   try{
    const cleanLines=lines.filter(line=>line.text.trim());
    const result=parseReceipt(cleanLines);
    Keyboard.dismiss();setDraft(result);setObservations(cleanLines);
    setCostAmount(result.paymentUncertain?'':result.kind==='invoice'?result.paidAmount:result.paidAmount||result.total);
    setCostDate(result.paymentDateUncertain?'':result.paymentDate||(result.kind==='receipt'?result.date:''));
    setConfirmedPaid(false);setDuplicateReview(null);setArchiveDirty(true);setArchiveNotice('');
    setPasteOpen(false);setPasted('');setShowText(false);setError('');
   }catch(e){setError(e instanceof Error?e.message:'Unable to read that document. Your previous details have been kept.');}
   return;
  }
  void run(source?.kind==='image'||source?.kind==='pdf'?source:{kind:'text',name:'Document text'},lines);
 };
 return <View style={s.root}>
  {originalViewer?<OriginalDocumentViewer source={originalViewer.source} observations={originalViewer.observations} onClose={()=>setOriginalViewer(null)}/>:null}
  {photoJob?<ReceiptPhotoOcr key={photoJob.token} base64={photoJob.base64} kind={photoJob.kind}
   onResult={lines=>finishPhoto(photoJob.token,lines)} onError={message=>finishPhoto(photoJob.token,null,message)}
   onProgress={value=>{if(generation.current===photoJob.token)setProgress(value);}}/>:null}
  <View style={s.header}><MotionPressable accessibilityLabel="Back" onPress={back} disabled={saving||archiveBusy} style={s.back}><ArrowLeft size={24} color={C.ink}/></MotionPressable><View style={{flex:1,minWidth:0}}><Text style={s.headerTitle}>Receipt & invoice reader</Text><Text style={s.headerSub}>{customer?'Scan and keep your household documents':'Scan and record business expenses'}</Text></View></View>
  <ScrollView style={{flex:1}} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
   {phase==='sampleDone'?<FadeSlideIn><View style={s.success}><View style={s.successIcon}><Check size={38} color="#FFFFFF" strokeWidth={2.5}/></View><Text style={s.successTitle}>Sample complete</Text><FadeSlideIn delay={120}><View style={s.savedCard}><View style={s.savedGlyph}><Receipt size={26} color={C.teal}/></View><View style={{flex:1,minWidth:0}}><Text style={s.savedName}>{draft?.supplier}</Text><Text style={s.savedDate}>Example only · not saved</Text></View><Text style={s.savedAmount}>£{draft?.total}</Text></View></FadeSlideIn><FadeSlideIn delay={230}><Text style={s.successHint}>No real expenses have been created.</Text><MotionPressable onPress={reset} style={s.primary}><Text style={s.primaryText}>Scan your own document</Text><ArrowRight size={20} color="#FFFFFF"/></MotionPressable></FadeSlideIn></View></FadeSlideIn>:phase==='saved'&&saved?<FadeSlideIn><View style={s.success}>
    <View style={s.successIcon}><Check size={38} color="#FFFFFF" strokeWidth={2.5}/></View><Text style={s.successTitle}>Added to expenses</Text>
    <FadeSlideIn delay={120}><View style={s.savedCard}><View style={s.savedGlyph}><Receipt size={26} color={C.teal}/></View><View style={{flex:1,minWidth:0}}><Text style={s.savedName}>{draft?.supplier}</Text><Text style={s.savedDate}>{saved.spent_on}</Text></View><Text style={s.savedAmount}>{formatMoney(saved.amount)}</Text></View></FadeSlideIn>
    <FadeSlideIn delay={230}><Text style={s.successHint}>Saved as an unassigned business expense in Job profit & expenses.</Text><MotionPressable onPress={openExpenses} style={s.primary}><Text style={s.primaryText}>View expenses</Text><ArrowRight size={20} color="#FFFFFF"/></MotionPressable><View style={{backgroundColor:C.white,borderRadius:12,padding:8,marginTop:8}}>{archiveSaveButton}</View><MotionPressable onPress={reset} style={s.secondary}><Text style={s.secondaryText}>Scan another document</Text></MotionPressable></FadeSlideIn>
   </View></FadeSlideIn>:<>
    <ScanFrame source={source} phase={phase} observations={observations} manual={manual} progress={progress}/>
    {source?.kind==='image'&&source.uri&&!busy?<MotionPressable accessibilityLabel="Inspect original document" onPress={()=>setOriginalViewer({source,observations})} style={s.secondary}><ZoomIn size={20} color={C.teal}/><Text style={s.secondaryText}>Inspect original · zoom in</Text></MotionPressable>:null}
    {source?.kind==='pdf'&&source.uri&&!busy?<MotionPressable accessibilityLabel="Open original PDF" onPress={()=>void openCurrentPdf()} style={s.secondary}><FileText size={20} color={C.teal}/><Text style={s.secondaryText}>Open original PDF</Text></MotionPressable>:null}
    {phase==='idle'?<View style={s.actions}>
     {choosing?<ActivityIndicator color={C.teal}/>:null}
     <MotionPressable onPress={()=>void select('camera')} disabled={choosing} style={s.primary}><Camera size={21} color="#FFFFFF"/><Text style={s.primaryText}>Take a photo</Text></MotionPressable>
     <View style={s.actionRow}><MotionPressable disabled={choosing} onPress={()=>void select('photo')} style={[s.secondary,s.half]}><ImageIcon size={20} color={C.teal}/><Text style={s.secondaryText}>Choose photo</Text></MotionPressable><MotionPressable disabled={choosing} onPress={()=>void select('pdf')} style={[s.secondary,s.half]}><FileText size={20} color={C.teal}/><Text style={s.secondaryText}>Upload PDF</Text></MotionPressable></View>
     {!scanner?<Text style={s.hint}>Photo and PDF scanning may need an internet connection to download the reading engine. Your document stays on this device.</Text>:null}
     <View style={s.actionRow}><MotionPressable disabled={choosing} onPress={()=>void run({kind:'sample',name:'Example receipt'},SAMPLE.map(text=>({text})))} style={[s.textButton,s.half]}><Text style={s.secondaryText}>Try a sample</Text></MotionPressable><MotionPressable disabled={choosing} onPress={()=>{setPasteOpen(!pasteOpen);setError('');}} style={[s.textButton,s.half]}><Text style={s.secondaryText}>{pasteOpen?'Hide text input':'Paste text'}</Text></MotionPressable></View>
     {pasteOpen?<View style={s.paste}><TextInput multiline accessibilityLabel="Document text" placeholder="Paste receipt or invoice text…" value={pasted} onChangeText={setPasted} maxLength={20000} style={s.pasteInput}/><MotionPressable onPress={paste} style={s.primary}><Text style={s.primaryText}>Read text</Text></MotionPressable></View>:null}
     <View style={s.privacy}><ShieldCheck size={18} color={C.teal}/><Text style={s.hint}>{customer?'Documents are read on your device. Save a private copy for your own records.':'Documents are read on your device. Only confirmed expense details sync to your account.'}</Text></View>
     {archivePanel}
    </View>:busy?<View style={s.loadingSheet}><View style={s.sectionHead}><ActivityIndicator color={C.teal}/><Text style={s.sheetTitle}>{phase==='highlight'?'Organising details':'Reading document'}</Text></View>
     {['Supplier','Date','Line items','Total'].map((label,i)=><View key={label} style={s.skeletonRow}><Text style={s.label}>{label}</Text><View style={[s.skeleton,{width:65+i*9}]}/></View>)}
     {source?.kind==='image'||source?.kind==='pdf'?<MotionPressable onPress={enterManually} style={s.secondary}><Text style={s.secondaryText}>Enter details manually</Text></MotionPressable>:null}
     <MotionPressable onPress={reset} style={s.textButton}><Text style={s.secondaryText}>Cancel scan</Text></MotionPressable>
    </View>:draft?<FadeSlideIn><View style={s.reviewSheet}>
     <View style={s.sectionHead}><CheckCircle2 size={24} color={C.teal}/><View style={{flex:1}}><Text style={s.sheetTitle}>{source?.kind==='sample'?'Sample preview':manual?'Enter document details':'Review details'}</Text><Text style={s.hint}>{manual?'Your document is selected. Enter or paste its details below.':'Check the extracted values before saving.'}</Text></View></View>
     {reviewSummary?<View style={s.smartReview}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8}}><Text style={s.smartTitle}>{reviewSummary.issues.length?'Review first':'Ready for your review'}</Text><Text style={s.smartCount}>{reviewSummary.present}/{reviewSummary.total} core fields</Text></View>
      {reviewSummary.issues.slice(0,4).map((issue,i)=><Text key={i} style={s.smartIssue}>• {issue}</Text>)}
      <Text style={s.smartMeta}>{reviewSummary.arithmetic} · {reviewSummary.items}</Text>
      <Text style={s.smartMeta}>{reviewSummary.payment}</Text>
      <Text style={s.smartMeta}>Fields present are not an OCR accuracy score or proof of payment.</Text>
     </View>:null}
     {manual?<><MotionPressable onPress={()=>{setPasteOpen(!pasteOpen);}} style={s.secondary}><Text style={s.secondaryText}>{pasteOpen?'Hide text input':'Paste text from this document'}</Text></MotionPressable>{pasteOpen?<View style={s.paste}><TextInput multiline accessibilityLabel="Document text" placeholder="Paste receipt or invoice text…" value={pasted} onChangeText={setPasted} maxLength={20000} style={s.pasteInput}/><MotionPressable onPress={paste} style={s.primary}><Text style={s.primaryText}>Read text</Text></MotionPressable></View>:null}</>:null}
     <View style={s.actionRow}>{(['receipt','invoice'] as const).map(k=><MotionPressable key={k} onPress={()=>change('kind',k)} disabled={disabled} accessibilityState={{selected:draft.kind===k}} style={[s.pill,draft.kind===k&&s.pillSelected]}><Text style={[s.pillText,draft.kind===k&&s.pillTextSelected]}>{k==='receipt'?'Receipt':'Supplier invoice'}</Text></MotionPressable>)}</View>
     <FadeSlideIn delay={50}><Field label="Supplier" value={draft.supplier} onChange={v=>change('supplier',v)} disabled={disabled}/></FadeSlideIn>
     <FadeSlideIn delay={105}><Field label="Document date (YYYY-MM-DD)" value={draft.date} onChange={v=>change('date',v)} disabled={disabled}/><Field label="Reference (optional)" value={draft.reference} onChange={v=>change('reference',v)} disabled={disabled}/></FadeSlideIn>
     <FadeSlideIn delay={160}><Text style={s.label}>Currency</Text><View style={s.actionRow}>{[...new Set(['GBP','EUR','USD',...(draft.currency&&!['GBP','EUR','USD','Other'].includes(draft.currency)?[draft.currency]:[]),'Other'])].map(currency=><MotionPressable key={currency} onPress={()=>change('currency',currency)} disabled={disabled} accessibilityState={{selected:draft.currency===currency}} style={[s.pill,draft.currency===currency&&s.pillSelected]}><Text style={[s.pillText,draft.currency===currency&&s.pillTextSelected]}>{currency}</Text></MotionPressable>)}</View>
      <Field label="Document total" value={draft.total} onChange={v=>{if(costAmount===draft.total)setCostAmount(v);change('total',v);}} disabled={disabled} decimal/>
      <Field label="Subtotal (optional)" value={draft.subtotal} onChange={v=>change('subtotal',v)} disabled={disabled} decimal/>
      <Field label="VAT (optional)" value={draft.vat} onChange={v=>change('vat',v)} disabled={disabled} decimal/>
      {draft.rounding&&draft.grossBeforeRounding?<Text style={s.hint}>Before rounding: {draft.grossBeforeRounding} · Printed rounding: {draft.rounding} · Final amount: {draft.total}</Text>:null}
      {draft.discount?<Text style={s.hint}>Printed discount: {draft.currency==='GBP'?'£':draft.currency&&draft.currency!=='Other'?draft.currency+' ':''}{draft.discount}. Check how it was applied; the paid amount must still be confirmed.</Text>:null}
      {draft.paidAmount||draft.balanceDue?<Text style={s.hint}>Printed payment: {draft.paidAmount?(draft.currency==='GBP'?'£':draft.currency&&draft.currency!=='Other'?draft.currency+' ':'')+draft.paidAmount:'Not detected'} · Printed outstanding: {draft.balanceDue?(draft.currency==='GBP'?'£':draft.currency&&draft.currency!=='Other'?draft.currency+' ':'')+draft.balanceDue:'Not detected'}</Text>:null}
      {[...draft.warnings,...receiptReview(draft).filter(message=>!customer||!message.includes('sterling expense'))].map((message,i)=><Text key={i} style={s.error}>{message}</Text>)}
      {Object.values(draft.evidence).some(v=>v.length)?<><MotionPressable onPress={()=>setShowText(!showText)} style={s.textButton}><Text style={s.secondaryText}>{showText?'Hide extraction evidence':'Review extraction evidence'}</Text></MotionPressable>{showText?Object.entries(draft.evidence).filter(([,v])=>v.length).map(([key,values])=><Text key={key} style={s.rawText}>{key}: {values.join(' / ')}</Text>):null}</>:null}

     </FadeSlideIn>
     <FadeSlideIn delay={215}>{!customer?<><Text style={s.label}>Expense category</Text><View style={s.actionRow}>{(Object.keys(categoryLabels) as ReceiptCategory[]).map(k=><MotionPressable key={k} disabled={disabled} onPress={()=>change('category',k)} accessibilityState={{selected:draft.category===k}} style={[s.pill,draft.category===k&&s.pillSelected]}><Text style={[s.pillText,draft.category===k&&s.pillTextSelected]}>{categoryLabels[k]}</Text></MotionPressable>)}</View></>:null}
      <View style={s.sectionHead}><Text style={s.sheetTitle}>Line items · {draft.items.length}</Text><MotionPressable disabled={disabled||draft.items.length>=80} onPress={()=>change('items',[...draft.items,{name:'',amount:''}])} style={s.textButton}><Plus size={19} color={C.teal}/><Text style={s.secondaryText}>Add item</Text></MotionPressable></View>
      {itemsCheck?.sum?<View style={s.itemSummary}><Text style={s.label}>Recognised line total</Text><Text style={s.itemTotal}>{draft.currency==='GBP'?'£':''}{itemsCheck.sum}</Text><Text style={s.hint}>{itemsCheck.status==='net'?'Matches printed subtotal':itemsCheck.status==='gross'?'Matches printed gross total':itemsCheck.status==='check'?'Does not match the printed subtotal or total. Check quantities, discounts and missing lines.':'Review against the printed document.'}</Text></View>:null}
      {draft.items.map((item,i)=><View key={i} style={s.itemBlock}>
       <View style={s.itemRow}><TextInput accessibilityLabel={'Item '+(i+1)} editable={!disabled} value={item.name} placeholder="Item" style={[s.input,{flex:1,minWidth:0}]} onChangeText={v=>change('items',draft.items.map((o,j)=>j===i?{...o,name:v}:o))}/><TextInput accessibilityLabel={'Item '+(i+1)+' amount'} editable={!disabled} value={item.amount} keyboardType="decimal-pad" placeholder="0.00" style={[s.input,{width:78}]} onChangeText={v=>change('items',draft.items.map((o,j)=>j===i?{name:o.name,amount:v,source:o.source}:o))}/><MotionPressable accessibilityLabel={'Remove item '+(i+1)} disabled={disabled} onPress={()=>change('items',draft.items.filter((_,j)=>j!==i))} style={s.remove}><X size={18} color={C.muted}/></MotionPressable></View>
       {item.quantity||item.unitPrice||item.vatAmount||item.vatRate?<Text style={s.hint}>{[item.sku&&'SKU '+item.sku,item.quantity&&'Qty '+item.quantity+(item.unitOfMeasure?' '+item.unitOfMeasure:''),item.unitPrice&&'Unit '+(draft.currency==='GBP'?'£':'')+item.unitPrice,item.netAmount&&'Net '+item.netAmount,item.vatRate&&'VAT '+item.vatRate,item.vatAmount&&'VAT amount '+item.vatAmount,item.grossAmount&&'Gross '+item.grossAmount,item.discount&&'Discount '+item.discount].filter(Boolean).join(' · ')}</Text>:null}
       {item.arithmetic==='check'?<Text style={s.error}>Check this line against the document.</Text>:item.arithmetic==='matches'?<Text style={s.itemVerified}>Printed line arithmetic matches</Text>:null}
       {showText&&item.source?<Text selectable style={s.rawText}>{item.source}</Text>:null}
      </View>)}
      {draft.text?<><MotionPressable onPress={()=>setShowText(!showText)} style={s.textButton}><Text style={s.secondaryText}>{showText?'Hide recognised text':'View recognised text'}</Text></MotionPressable>{showText?<Text selectable style={s.rawText}>{draft.text}</Text>:null}</>:null}
     </FadeSlideIn>
     {error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
     {source?.kind==='sample'?<><Text style={s.hint}>This is sample data. It will not be saved to your records.</Text><MotionPressable onPress={()=>{Keyboard.dismiss();setPhase('sampleDone');}} style={s.primary}><Text style={s.primaryText}>Preview save animation</Text></MotionPressable></>:customer?<><Text style={s.hint}>Keep the original and reviewed details in your private document archive. Saving does not mark an invoice paid or change a job.</Text>{archiveSaveButton}<MotionPressable onPress={reset} disabled={archiveBusy} style={s.secondary}><Text style={s.secondaryText}>{archiveSaved?'Scan another document':'Discard and scan another'}</Text></MotionPressable></>:<>
      {archiveSaveButton}
      <Field label="Actual amount paid (£)" value={costAmount} onChange={v=>{setCostAmount(v);setConfirmedPaid(false);setDuplicateReview(null)}} disabled={disabled} decimal/>
      <Field label="Actual payment date (YYYY-MM-DD)" value={costDate} onChange={v=>{setCostDate(v);setConfirmedPaid(false);setDuplicateReview(null)}} disabled={disabled}/>
      <MotionPressable disabled={disabled||draft.unsupported} accessibilityRole="checkbox" accessibilityLabel="Confirm actual paid expense" accessibilityState={{checked:confirmedPaid}} onPress={()=>setConfirmedPaid(!confirmedPaid)} style={[s.secondary,confirmedPaid&&s.pillSelected]}>{confirmedPaid?<Check size={18} color={C.teal}/>:null}<Text style={s.secondaryText}>I checked the original and confirm this amount was paid</Text></MotionPressable>
      {duplicateReview&&!pending?<View style={s.reviewSheet}><Text style={s.hint}>{duplicateReview.ids.length} similar existing payment{duplicateReview.ids.length===1?'':'s'} · same supplier, date and amount.</Text><MotionPressable disabled={saving} accessibilityRole="checkbox" accessibilityLabel="Confirm distinct transaction" accessibilityState={{checked:duplicateReview.approved}} onPress={()=>setDuplicateReview(old=>old?{...old,approved:!old.approved}:old)} style={[s.secondary,duplicateReview.approved&&s.pillSelected]}><Text style={s.secondaryText}>{duplicateReview.approved?'✓ ':''}I checked this is a separate payment</Text></MotionPressable><MotionPressable disabled={saving} onPress={openExpenses} style={s.textButton}><Text style={s.secondaryText}>Review expenses</Text></MotionPressable></View>:null}
      {archiveSaved?.expenseId?<Text style={s.hint}>A separate expense was previously recorded for this document. Confirm only a different actual payment; editing this archive does not change that expense.</Text>:null}
      <Text style={s.hint}>An invoice alone is not evidence of payment. Only record costs actually paid; do not assume printed VAT is reclaimable. Non-GBP documents can be reviewed but not saved as sterling costs.</Text>
      <Text style={s.hint}>Saved expense includes supplier, date, category, amount and a short description. Use Save document to keep the original and reviewed details privately.</Text>
      <MotionPressable onPress={()=>void save()} disabled={saving||!pending&&(!confirmedPaid||!!duplicateReview&&!duplicateReview.approved)||draft.unsupported} style={s.primary}>{saving?<ActivityIndicator color="#FFFFFF"/>:<><Check size={22} color="#FFFFFF"/><Text style={s.primaryText}>{pending?'Retry same expense':'Save expense'}</Text></>}</MotionPressable>
      {!pending?<MotionPressable onPress={reset} disabled={saving} style={s.secondary}><Text style={s.secondaryText}>Discard and scan another</Text></MotionPressable>:null}
     </>}
    </View></FadeSlideIn>:null}
   </>}
   {error&&phase!=='review'?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}
  </ScrollView>
 </View>;
}

const s=StyleSheet.create({
 smartReview:{backgroundColor:'#EEF5F2',borderColor:'#CEDFD8',borderWidth:1,borderRadius:14,padding:12,gap:6},smartTitle:{fontSize:17,color:'#143137',fontWeight:'600'},smartCount:{fontSize:13,color:'#42615C',fontWeight:'500'},smartIssue:{fontSize:14,lineHeight:20,color:'#8E3E24'},smartMeta:{fontSize:13,lineHeight:18,color:'#49615E'},

 viewerRoot:{flex:1,backgroundColor:'#10282E'},viewerHeader:{flexDirection:'row',alignItems:'center',gap:12,padding:16},viewerTitle:{fontSize:21,fontWeight:'600',color:'#FFFFFF'},viewerHint:{color:'#D9E8E8',fontSize:14,fontWeight:'500'},viewerControls:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8,paddingHorizontal:16,paddingBottom:10},viewerButton:{minHeight:44,minWidth:44,paddingHorizontal:12,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:'#29474C'},viewerFooter:{fontSize:13,color:'#D9E8E8',padding:14,textAlign:'center'},

 root:{flex:1,minHeight:0,backgroundColor:C.white},header:{flexDirection:'row',alignItems:'center',paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:C.line,...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},headerTitle:{fontSize:23,fontWeight:'600',letterSpacing:-.5,color:C.ink},headerSub:{fontSize:12,color:C.muted,marginTop:3},
 scroll:{padding:14,paddingBottom:28,gap:13,...toolInterface.content},stage:{backgroundColor:C.darkTeal,padding:16,alignItems:'center',justifyContent:'space-between',gap:15,overflow:'hidden',...toolInterface.hero},
 status:{flexDirection:'row',alignItems:'center',gap:7,backgroundColor:'#20444A',borderRadius:20,paddingHorizontal:12,paddingVertical:7},statusDot:{width:7,height:7,borderRadius:4,backgroundColor:'#8EDACE'},stageStatus:{fontSize:12,fontWeight:'600',color:'#E6F3F1'},scanFrame:{alignItems:'center',justifyContent:'center',position:'relative'},corner:{position:'absolute',width:21,height:21,borderColor:'#B4F0E0',borderWidth:0,zIndex:3},topLeft:{top:0,left:0,borderTopWidth:2,borderLeftWidth:2,borderTopLeftRadius:5},topRight:{top:0,right:0,borderTopWidth:2,borderRightWidth:2,borderTopRightRadius:5},bottomLeft:{bottom:0,left:0,borderBottomWidth:2,borderLeftWidth:2,borderBottomLeftRadius:5},bottomRight:{bottom:0,right:0,borderBottomWidth:2,borderRightWidth:2,borderBottomRightRadius:5},emptyPreview:{alignItems:'center',gap:10,padding:12},scanTitle:{fontSize:18,fontWeight:'600',color:'#FFFFFF',textAlign:'center'},scanHint:{color:'#A9CFCA',fontSize:12,textAlign:'center'},stageCaption:{fontSize:12,color:'#B5D5D0',textAlign:'center'},beam:{position:'absolute',left:0,right:0,top:0,height:3,backgroundColor:'#73F4CD',shadowColor:'#73F4CD',shadowOpacity:.95,shadowRadius:13,shadowOffset:{width:0,height:0},zIndex:4},detected:{position:'absolute',borderWidth:1,borderColor:'#168B71',backgroundColor:'#91E6C645',borderRadius:2},
 paper:{width:'82%',backgroundColor:'#FFFDF7',borderRadius:4,padding:12,gap:8},paperLine:{fontSize:10,color:'#243534'},paperTitle:{fontWeight:'600',fontSize:13},paperTotal:{fontWeight:'600',borderTopWidth:1,borderColor:'#B4BFBA',paddingTop:7},paperHighlight:{backgroundColor:'#DCEFE7'},filePreview:{padding:20,backgroundColor:'#FFFFFF',borderRadius:12,width:'82%',alignItems:'center',gap:11},fileName:{fontSize:13,fontWeight:'600',color:C.ink,textAlign:'center'},fileMeta:{fontSize:11,color:C.muted},
 actions:{gap:10},primary:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,padding:12,backgroundColor:C.teal,marginTop:3,...toolInterface.primary},primaryText:{color:'#FFFFFF',textAlign:'center',flexShrink:1,...toolInterface.primaryText},secondary:{flexDirection:'row',alignItems:'center',justifyContent:'center',padding:9,borderWidth:1,borderColor:C.line,gap:7,backgroundColor:C.white,...toolInterface.secondary},secondaryText:{fontSize:13,color:C.teal,fontWeight:'600',textAlign:'center',flexShrink:1},half:{flex:1,minWidth:120},actionRow:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8,marginBottom:6},textButton:{flexDirection:'row',alignItems:'center',justifyContent:'center',paddingHorizontal:8,minHeight:44,gap:4},privacy:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:4},hint:{fontSize:12,color:C.muted,lineHeight:18,flexShrink:1},paste:{gap:8},pasteInput:{minHeight:115,borderWidth:1,borderColor:C.line,borderRadius:12,padding:12,color:C.ink,textAlignVertical:'top'},
 loadingSheet:{padding:16,gap:9,borderWidth:1,borderColor:C.line,borderRadius:20},reviewSheet:{padding:15,gap:10,backgroundColor:C.white,...toolInterface.panel},sectionHead:{flexDirection:'row',alignItems:'center',gap:9,justifyContent:'space-between'},sheetTitle:{color:C.ink,flexShrink:1,...toolInterface.section},skeletonRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:10,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:C.line},skeleton:{height:10,borderRadius:5,backgroundColor:C.soft},label:{color:C.muted,marginBottom:5,...toolInterface.label},field:{marginBottom:10},input:{color:C.ink,...toolInterface.input},pill:{minHeight:39,paddingHorizontal:12,paddingVertical:8,justifyContent:'center',borderRadius:12,borderWidth:1,borderColor:C.line},pillSelected:{backgroundColor:C.tealTint,borderColor:C.teal},pillText:{fontSize:13,color:C.muted,fontWeight:'600'},pillTextSelected:{color:C.teal},itemSummary:{backgroundColor:C.soft,padding:12,borderRadius:12,gap:3},itemTotal:{fontSize:22,fontWeight:'600',color:C.ink},itemBlock:{paddingBottom:10,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:C.line,gap:4},itemVerified:{fontSize:12,color:C.teal,fontWeight:'500'},itemRow:{flexDirection:'row',alignItems:'center',gap:6,marginBottom:7},remove:{width:44,minHeight:44,alignItems:'center',justifyContent:'center'},archiveRow:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:C.line,minHeight:52},rawText:{fontSize:12,lineHeight:18,backgroundColor:C.soft,padding:12,borderRadius:10,color:C.ink},
 error:{color:'#A63A21',backgroundColor:C.coralTint,padding:12,borderRadius:12,fontSize:13,lineHeight:19},success:{minHeight:360,padding:18,backgroundColor:C.darkTeal,gap:18,justifyContent:'center',...toolInterface.hero},successIcon:{alignSelf:'center',width:66,height:66,borderRadius:33,backgroundColor:'#247E65',alignItems:'center',justifyContent:'center'},successTitle:{color:'#FFFFFF',fontSize:24,fontWeight:'600',textAlign:'center'},savedCard:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:'#FFFFFF',borderRadius:17,padding:13},savedGlyph:{backgroundColor:C.tealTint,borderRadius:13,width:46,height:46,alignItems:'center',justifyContent:'center'},savedName:{fontSize:15,fontWeight:'600',color:C.ink},savedDate:{fontSize:12,color:C.muted,marginTop:4},savedAmount:{fontSize:17,fontWeight:'600',color:C.ink},successHint:{color:'#D1E8E2',fontSize:13,lineHeight:19,textAlign:'center',marginBottom:8}
});
