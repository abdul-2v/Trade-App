import {useSwipeActions} from './SwipeNavigation';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,BackHandler,Keyboard,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import type {ScrollViewInstance} from 'react-native';
import * as Print from 'expo-print';
import {Directory,File,Paths} from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import {WebView} from 'react-native-webview';
import {ArrowLeft,ArrowRight,ClipboardCheck,FileText,Printer,Search,ShieldCheck} from 'lucide-react-native';

import {theme} from './theme';
import {FormFlowSteps,FormFlowFooter,useInlineDocumentFooter,DocumentPreviewRegion} from './PremiumFormFlow';
import {DocumentPresetBar} from './SavedWorkLibrary';
import DocumentComposerOverview from './DocumentComposerOverview';
import NativeDocumentEntry from './NativeDocumentEntry';
import {supabase} from './lib/supabase';
import {watchWorkspace} from './lib/workspaceSync';
import {listDrafts,readDraft,saveDraft,deleteDraft,type DraftMeta} from './lib/documentDrafts.mjs';

import {templates,note,restoreValues,validateDocument,documentCategories,documentCategory,paymentProgress,cleanDraftValues,VERSION,type Role} from './lib/professionalDocuments.mjs';
import {tradarrDocumentHtml} from './lib/professionalDocumentHtml.mjs';
import {documentEntryColumns,documentGuide,documentPdfName,documentPrompt,documentProgress,documentReview,featuredJobDocuments} from './lib/nativeDocumentGuide.mjs';
const localDate=()=>{const x=new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
export type NativeDocumentKind =
 'job'|'inspection'|'completion'|'variation'|'service'|'guarantee'|'domestic-contract'|'maintenance-contract'|
 'callout-contract'|'commercial-work-order'|'early-start'|'cancellation-notice'|'risk-assessment'|'method-statement'|
 'construction-plan'|'payment-receipt'|'timesheet'|'materials-schedule'|'certificate-register'|'plumbing-contract'|
 'electrical-contract'|'roofing-contract'|'decorating-contract'|'kitchen-bath-contract'|'landscape-contract'|
 'plumbing-spec'|'electrical-spec'|'roofing-spec'|'decorating-spec'|'kitchen-bath-spec'|'landscape-spec'|
 'brief'|'snagging'|'condition'|'handover';
const A4_WIDTH=210*72/25.4,A4_HEIGHT=297*72/25.4; // Expo defaults to US Letter.
const browseAliases:Record<string,string>={
 'risk-assessment':'RAMS hazards safety',
 'method-statement':'RAMS safe system of work',
 'payment-receipt':'proof of payment',
 'brief':'scope of work',
 'snagging':'defects punch list',
 'variation':'change order extra work',
 'completion':'handover completed work',
};
const searchWords=(text:string)=>text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().split(/ +/).filter(Boolean);
const startingValues=(id?:string):Record<string,string>=>id==='variation'?{date:localDate(),approval:'Pending'}:{date:localDate()};
export default function TradarrDocumentBuilderScreen({role,goBack,initialKind,jobTitle}:{role:Role;goBack:()=>void;initialKind?:NativeDocumentKind;jobTitle?:string}){
 const [selectedId,setSelectedId]=useState(()=>templates[role].some(t=>t.id===initialKind)?initialKind??'':'');
 const [category,setCategory]=useState('');
 const [browseQuery,setBrowseQuery]=useState('');
 const [ownerId,setOwnerId]=useState('');
 const [showDrafts,setShowDrafts]=useState(false);
 const [drafts,setDrafts]=useState<DraftMeta[]>([]);
 const [draft,setDraft]=useState<DraftMeta|null>(null);
 const [draftBusy,setDraftBusy]=useState(false);
 const [draftNotice,setDraftNotice]=useState('');
 const [draftsLoaded,setDraftsLoaded]=useState(false);
 const [draftRetry,setDraftRetry]=useState(0);
 const [draftLoadFailed,setDraftLoadFailed]=useState(false);
 const [authChecked,setAuthChecked]=useState(false);
 const [dirty,setDirty]=useState(false);
 const operation=useRef(false);
 const [autoPaused,setAutoPaused]=useState(false);
 useEffect(()=>{let alive=true;supabase.auth.getUser().then(({data})=>{if(alive){setOwnerId(data.user?.id||'');setAuthChecked(true)}}).catch(()=>{if(alive)setAuthChecked(true)});return()=>{alive=false};},[]);
 useEffect(()=>{
  if(!ownerId||!showDrafts)return;
  return watchWorkspace(ownerId,async(isActive)=>{
   try{const rows=await listDrafts(supabase,ownerId,role);if(isActive()){setDrafts(rows);setDraftsLoaded(true);setDraftLoadFailed(false);}}
   catch(e:any){if(isActive()){setDraftsLoaded(true);setDraftLoadFailed(true);}}
  });
 },[ownerId,role,showDrafts,draftRetry]);
 const [fieldStep,setFieldStep]=useState(-1);
 const formScrollRef=useRef<ScrollViewInstance>(null);
 const inlineFooter=useInlineDocumentFooter();
 useEffect(()=>{formScrollRef.current?.scrollTo({y:0,animated:false});},[fieldStep,selectedId,category,showDrafts]);
 const [values,setValues]=useState<Record<string,string>>(()=>({...startingValues(selectedId),...(jobTitle?{title:jobTitle.slice(0,160)}:{})}));
 const valuesRef=useRef(values);valuesRef.current=values;
 const [preview,setPreview]=useState(false);
 const [working,setWorking]=useState(false);
 const [exportMessage,setExportMessage]=useState('');
 const [previewFailed,setPreviewFailed]=useState(false);
 const [previewAttempt,setPreviewAttempt]=useState(0);
 const webPreview=useRef<HTMLIFrameElement>(null);
 const exporting=useRef(false);
 const incompleteEntries=useRef(new Set<string>());
 const [error,setError]=useState('');
 const available=templates[role];
 const searchTerms=searchWords(browseQuery);
 const searching=searchTerms.length>0;
 const visible=role==='tradesperson'&&category?available.filter(t=>documentCategory(t.id)===category):available;
 const matches=searching?available.filter(t=>{
  const index=searchWords([t.id,t.title,t.subtitle,documentCategory(t.id),browseAliases[t.id]??''].join(' '));
  return searchTerms.every(term=>index.some(word=>word.startsWith(term)));
 }):[];
 const selected=available.find(template=>template.id===selectedId);
 const html=useMemo(()=>preview&&selected?tradarrDocumentHtml(selected,values):'', [preview,selected,values]);
 const sections=useMemo(()=>selected?documentProgress(selected,values):[],[selected,values]);
 const featured=featuredJobDocuments.flatMap(id=>available.filter(t=>t.id===id));
 const open=(id:string)=>{setDraft(null);setDirty(false);setAutoPaused(false);setDraftNotice('');setSelectedId(id);setValues(startingValues(id));setError('');setExportMessage('');setPreview(false);setFieldStep(-1)};
 const update=(key:string,value:string)=>{setValues(v=>({...v,[key]:value}));setDirty(true);setDraftNotice('');setError('')};
 const payment=paymentProgress(selected,values);
 const saveCurrent=async(copy=false)=>{
  if(!selected||operation.current)return;
  if(!ownerId){setDraftNotice('Your account is not ready. Sign in or reconnect before saving.');return;}
  operation.current=true;setDraftBusy(true);setDraftNotice('');
  try{
   const saved=await saveDraft(supabase,ownerId,role,selected,values,copy?null:draft);
   setDraft(saved);setAutoPaused(false);setDirty(valuesRef.current!==values);setDraftNotice('Private draft saved · revision '+saved.revision+(valuesRef.current!==values?' · later edits still unsaved':''));
  }catch(e:any){setAutoPaused(true);setDraftNotice(e.message||'Could not save draft. Your edits remain open.');}
  finally{operation.current=false;setDraftBusy(false);}
 };
 // Auto-save only after the user first creates a private cloud draft. Revision checks prevent overwrites.
 useEffect(()=>{
  if(!draft||!dirty||draftBusy||autoPaused||!ownerId||!selected)return;
  const timer=setTimeout(()=>{void saveCurrent()},1200);
  return()=>clearTimeout(timer);
 },[draft,dirty,draftBusy,autoPaused,ownerId,values,selectedId]);
 const reopen=async(row:DraftMeta)=>{
  if(!ownerId||operation.current)return;
  operation.current=true;setDraftBusy(true);setDraftNotice('');
  try{const saved=await readDraft(supabase,ownerId,role,row.id);const t=available.find(x=>x.id===saved.template_id);
   if(!t)throw Error('This template is unavailable in this app version.');
   setDraft(saved);setAutoPaused(false);setValues(cleanDraftValues(t,saved.payload));setSelectedId(t.id);setFieldStep(-1);setPreview(false);setDirty(false);setError('');
   setDraftNotice(saved.template_version===VERSION?'Saved draft opened.':'Template updated — review all sections before exporting.');
  }catch(e:any){setDraftNotice(e.message||'Could not open draft.');}
  finally{operation.current=false;setDraftBusy(false);}
 };
 const removeDraft=(row:DraftMeta)=>Alert.alert('Delete private draft?','This removes the editable saved copy from your account. Exported PDFs are unaffected.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:async()=>{
  if(operation.current)return;operation.current=true;setDraftBusy(true);
  try{await deleteDraft(supabase,ownerId,role,row);setDrafts(old=>old.filter(x=>x.id!==row.id));setDraftNotice('Draft deleted.');}catch(e:any){setDraftNotice(e.message||'Unable to delete.');}
  finally{operation.current=false;setDraftBusy(false);}
 }}]);
 const entryGuard=()=>{
  if(!incompleteEntries.current.size)return true;
  setError('Add or cancel the open entry before leaving this section.');
  formScrollRef.current?.scrollTo({y:0,animated:true});
  return false;
 };
 const editSection=(index:number)=>{
  if(index===fieldStep||!entryGuard())return;
  setError('');setFieldStep(index);
 };
 const reviewDocument=()=>{
  if(!selected||!entryGuard())return;
  Keyboard.dismiss();
  const review=documentReview(selected,values);
  if(review.errors.length){
   setError(review.errors.join('\n'));setFieldStep(review.section);
   formScrollRef.current?.scrollTo({y:0,animated:true});
   return;
  }
  setError('');setExportMessage('');setPreviewFailed(false);setPreviewAttempt(0);setPreview(true);
 };
 const exportPdf=async()=>{
  if(!selected||exporting.current||!html||validateDocument(selected,values).length)return;
  exporting.current=true;setWorking(true);setExportMessage('');
  try{
   if(Platform.OS==='web'){
    const page=webPreview.current?.contentWindow;
    if(!page||webPreview.current?.contentDocument?.readyState!=='complete')throw new Error('Preview not ready');
    page.focus();page.print();setExportMessage('Use Save as PDF in the print dialog if your browser offers it.');return;
   }
   const file=await Print.printToFileAsync({html,width:A4_WIDTH,height:A4_HEIGHT});
   if(!file.uri||!Number.isFinite(file.numberOfPages)||file.numberOfPages<1)throw new Error('No PDF pages were generated. Please retry.');
   if(!(await Sharing.isAvailableAsync())){
    await Print.printAsync({uri:file.uri});
    setExportMessage('Printing options opened. Availability of Save as PDF depends on your device.');return;
   }
   let uri=file.uri;
   // Naming is optional. If the OS cannot move the temporary PDF, still offer the generated file.
   try{
    const folder=new Directory(Paths.cache,'tradarr-pdf-'+Date.now()+'-'+Math.random().toString(36).slice(2,9));
    folder.create();
    const named=new File(folder,documentPdfName(values.title?.trim()||selected.title));
    await new File(file.uri).move(named);
    uri=named.uri;
   }catch{/* the original Expo print file remains the fallback */}
   await Sharing.shareAsync(uri,{mimeType:'application/pdf',UTI:'com.adobe.pdf',dialogTitle:'Save or share '+selected.title});
   setExportMessage('PDF prepared. If you closed the share menu without saving, tap again and choose where to keep it.');
  }catch{
   setExportMessage('Could not export the PDF. Your document is still open. Try again.');
  }finally{exporting.current=false;setWorking(false);}
 };
 const advance=()=>{
  if(!selected||!entryGuard())return;
  const group=selected.groups[fieldStep];
  const issues=validateDocument(selected,values,group);
  if(issues.length){setError(issues.join('\n'));formScrollRef.current?.scrollTo({y:0,animated:true});return;}
  Keyboard.dismiss();
  if(fieldStep<selected.groups.length-1)editSection(fieldStep+1);
  else reviewDocument();
 };
 const goBackOne=()=>{
  if(operation.current||exporting.current)return;
  if(preview){setPreview(false);return;}
  if(selectedId&&fieldStep>=0){editSection(-1);return;}
  if(selectedId){const leave=()=>{setSelectedId('');setDraft(null);setDirty(false);setDraftNotice('');};
   if(dirty)Alert.alert('Leave unsaved changes?','Save your private draft first if you want to keep these edits.',[{text:'Keep editing',style:'cancel'},{text:'Discard edits',style:'destructive',onPress:leave}]);else leave();return;}
  if(showDrafts){setShowDrafts(false);setDraftNotice('');return;}if(category){setCategory('');return;}goBack();
 };
 const backHandler=useRef(goBackOne);backHandler.current=goBackOne;
 useEffect(()=>{
  if(Platform.OS!=='android')return;
  const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{backHandler.current();return true;});
  return ()=>subscription.remove();
 },[]);
 useSwipeActions(draftBusy||working?{}:{
  back:()=>{if(operation.current)return;if(!preview&&selected&&fieldStep>0){editSection(fieldStep-1);}else goBackOne();},
  forward:!preview&&selected?(fieldStep<0?()=>editSection(Math.max(0,sections.findIndex(g=>!g.done))):advance):undefined
 },20,preview);
 if(preview&&selected)return <View style={sx.root}>
  <DocumentPreviewRegion kind="summary" style={sx.top}><Pressable onPress={goBackOne} disabled={working} style={sx.back} accessibilityRole="button" accessibilityLabel="Back to editing"><ArrowLeft size={19} color={theme.colors.teal}/></Pressable>
   <View style={{flex:1}}><Text style={sx.eyebrow}>FULL DOCUMENT PREVIEW</Text><Text style={sx.topTitle}>{selected.title}</Text></View>
  </DocumentPreviewRegion>
  <View style={sx.paper}>{previewFailed?<View style={sx.previewFallback}>
   <Text accessibilityRole="alert" style={sx.error}>Could not display the PDF preview.</Text>
   <Pressable onPress={()=>{setPreviewFailed(false);setPreviewAttempt(i=>i+1);}} style={sx.secondary} accessibilityRole="button"><Text style={sx.secondaryText}>Reload preview</Text></Pressable>
  </View>:Platform.OS==='web'?React.createElement('iframe',{
   ref:webPreview,srcDoc:html,title:selected.title+' preview',sandbox:'allow-same-origin allow-modals',
   style:{width:'100%',height:'100%',border:0,backgroundColor:'#FFFFFF'},
  }):<WebView key={previewAttempt} originWhitelist={['*']} source={{html}} javaScriptEnabled={false} onError={()=>setPreviewFailed(true)} style={{flex:1,backgroundColor:'#FFFFFF'}} />}</View>
  <DocumentPreviewRegion kind="actions" style={sx.bottom}>
   {exportMessage?<Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={sx.exportNotice}>{exportMessage}</Text>:null}
   <Pressable onPress={()=>void exportPdf()} disabled={working} style={[sx.primary,working&&{opacity:.6}]} accessibilityRole="button" accessibilityLabel="Save or share PDF">
    {working?<ActivityIndicator color="#FFFFFF"/>:<Printer size={18} color="#FFFFFF"/>}
    <Text style={sx.primaryText}>{working?'Preparing PDF…':'Save or share PDF'}</Text>
   </Pressable>
   <Pressable onPress={goBackOne} disabled={working} style={sx.edit} accessibilityRole="button"><Text style={sx.editText}>Edit document</Text></Pressable>
   <Text style={sx.fine}>Preview only — nothing is sent. {draft?'Saved draft revision '+draft.revision+(dirty?' · unsaved edits':''):'Use Save private draft to keep an editable copy.'}</Text>
  </DocumentPreviewRegion>
 </View>;
 const sectionFooter=selected&&fieldStep>=0&&<FormFlowFooter active={fieldStep} total={selected.groups.length}
    onPrevious={()=>editSection(Math.max(0,fieldStep-1))}
    onNext={advance} primaryLabel={fieldStep===selected.groups.length-1?'Preview document':'Continue'}
    preview={reviewDocument}
    />;
 return <View style={sx.root}><ScrollView ref={formScrollRef} style={{flex:1}} contentContainerStyle={[sx.content,{paddingBottom:30}]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>
  <Pressable onPress={goBackOne} style={sx.backLabel} accessibilityRole="button" accessibilityLabel={selected?(fieldStep>=0?'Back to all sections':'Back to documents'):showDrafts||category?'Back to documents':'Back to tools'}>
   <ArrowLeft color={theme.colors.teal} size={19}/><Text style={sx.backText}>{selected?(fieldStep>=0?'All sections':'Documents'):showDrafts||category?'Documents':'Tools'}</Text>
  </Pressable>
  <Text style={sx.eyebrow}>{role==='customer'?'CUSTOMER DOCUMENTS':'BUSINESS DOCUMENTS'}</Text>
  <Text style={sx.heading}>{selected?selected.title:'Create documents'}</Text>
  <Text style={sx.lead}>{selected?documentGuide(selected,fieldStep).purpose:'Choose the paperwork you need, record the job details and review the A4 PDF before exporting.'}</Text>
  {!selected&&!showDrafts&&!category?<Pressable onPress={()=>{setDraftsLoaded(false);setDraftLoadFailed(false);setShowDrafts(true)}} style={[sx.tile,{marginBottom:13}]} accessibilityRole="button"><View style={sx.tileIcon}><ClipboardCheck size={22} color={theme.colors.teal}/></View><View style={{flex:1}}><Text style={sx.tileTitle}>My saved drafts</Text><Text style={sx.tileSubtitle}>Resume private documents on app or website</Text></View><ArrowRight size={18} color={theme.colors.teal}/></Pressable>:null}
  {!selected&&!showDrafts&&!category?<View style={sx.searchPanel}>
   <Text style={sx.searchHeading}>Find the right template</Text>
   <View style={sx.searchRow}>
    <Search color={theme.colors.teal} size={18}/>
    <TextInput style={sx.searchInput} value={browseQuery} onChangeText={setBrowseQuery} accessibilityLabel="Search document templates"
     placeholder={role==='customer'?'Try brief or snag list':'Try receipt or RAMS'} placeholderTextColor={theme.colors.muted}
     autoCorrect={false} returnKeyType="search" maxLength={80}/>
   </View>
   {browseQuery?<Pressable onPress={()=>setBrowseQuery('')} accessibilityRole="button" accessibilityLabel="Clear template search" style={sx.searchReset}><Text style={sx.editText}>Clear search</Text></Pressable>:null}
  </View>:null}
  {!selected&&!showDrafts&&!category&&searching?<Text style={sx.resultCount} accessibilityLiveRegion="polite">
   {matches.length+' '+(matches.length===1?'template':'templates')+' found'}
  </Text>:null}
  {!selected&&!showDrafts&&!category&&!searching&&featured.length>0?<View style={sx.tiles}>
   <Text style={sx.eyebrow}>JOB DOCUMENT TEMPLATES</Text>
   {featured.map(template=><Pressable key={template.id} onPress={()=>open(template.id)} accessibilityRole="button" accessibilityLabel={'Create '+template.title} style={sx.tile}>
    <View style={sx.tileIcon}><FileText color={theme.colors.teal} size={22}/></View>
    <View style={sx.tileCopy}><Text style={sx.tileTitle}>{template.title}</Text><Text style={sx.tileSubtitle}>{template.subtitle}</Text></View>
    <ArrowRight size={18} color={theme.colors.teal}/>
   </Pressable>)}
   <Text style={[sx.eyebrow,{marginTop:8,marginBottom:12}]}>BROWSE ALL DOCUMENTS</Text>
  </View>:null}
  {!selected&&showDrafts?<View style={sx.tiles}><Text style={sx.eyebrow}>RECENT SAVED DRAFTS · UP TO 100</Text>{!authChecked||ownerId&&!draftsLoaded?<ActivityIndicator color={theme.colors.teal} accessibilityLabel="Loading saved drafts"/>:null}{authChecked&&!ownerId?<Text style={sx.noticeText}>Sign in to access private drafts.</Text>:null}{draftNotice?<Text style={sx.noticeText}>{draftNotice}</Text>:null}
   {draftLoadFailed?<View style={sx.validation}><Text accessibilityRole="alert" style={sx.error}>Could not load private drafts. Check your connection and retry.</Text><Pressable onPress={()=>{setDraftLoadFailed(false);setDraftsLoaded(false);setDraftRetry(retry=>retry+1);}} style={sx.secondary} accessibilityRole="button"><Text style={sx.secondaryText}>Retry loading drafts</Text></Pressable></View>:null}
   {drafts.map(row=><View key={row.id} style={sx.tile}><Pressable disabled={draftBusy} style={{flex:1}} onPress={()=>void reopen(row)} accessibilityRole="button"><Text style={sx.tileTitle}>{row.title}</Text><Text style={sx.tileSubtitle}>{available.find(t=>t.id===row.template_id)?.title||row.template_id} · Revision {row.revision}</Text></Pressable><Pressable disabled={draftBusy} onPress={()=>removeDraft(row)} accessibilityRole="button" accessibilityLabel={'Delete '+row.title}><Text style={{color:theme.colors.coralDark,fontWeight:'800',padding:8}}>Delete</Text></Pressable></View>)}{draftsLoaded&&ownerId&&!draftLoadFailed&&!draftNotice&&!drafts.length?<Text style={sx.noticeText}>No saved drafts yet. Create a document and choose Save private draft.</Text>:null}</View>:!selected?<View style={sx.tiles}>{role==='tradesperson'&&!category&&!searching?documentCategories.map(name=><Pressable key={name} onPress={()=>setCategory(name)} accessibilityRole="button" style={sx.tile}><View style={sx.tileIcon}><FileText color={theme.colors.teal} size={22}/></View><View style={{flex:1}}><Text style={sx.tileTitle}>{name}</Text><Text style={sx.tileSubtitle}>{available.filter(t=>documentCategory(t.id)===name).length} specialist documents</Text></View><ArrowRight color={theme.colors.teal} size={18}/></Pressable>):(category||!searching?visible:matches).map(template=><Pressable key={template.id} onPress={()=>open(template.id)}
   accessibilityRole="button" accessibilityLabel={'Create '+template.title} style={sx.tile}>
   <View style={sx.tileIcon}><FileText color={theme.colors.teal} size={22}/></View>
   <View style={{flex:1}}><Text style={sx.tileTitle}>{template.title}</Text><Text style={sx.tileSubtitle}>{template.subtitle}</Text></View>
   <ArrowRight size={18} color={theme.colors.teal}/>
  </Pressable>)}{searching&&!category&&!matches.length?<View style={sx.emptySearch}>
   <Text style={sx.tileTitle}>No matching templates</Text>
   <Text style={sx.tileSubtitle}>Try a shorter term, or clear search to browse the catalogue.</Text>
  </View>:null}</View>:
  <View style={{gap:9}}>
   {!!error&&<View style={sx.validation}><Text accessibilityRole="header" style={sx.groupTitle}>Review required</Text><Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={sx.error}>{error}</Text></View>}
   {fieldStep===-1?<Pressable onPress={()=>{const next=sections.findIndex(g=>!g.done);if(next<0)reviewDocument();else editSection(next);}} style={sx.primary} accessibilityRole="button"><Text style={sx.primaryText}>{sections.every(g=>g.done)?'Review document':(draft||dirty)?'Continue document':'Start document'}</Text><ArrowRight size={18} color="#FFFFFF"/></Pressable>:null}
   {fieldStep===-1?<View style={sx.draftPanel}><View style={{flex:1,minWidth:0}}><Text style={sx.groupTitle}>Private draft</Text><Text style={sx.draftHint}>{draft?'Revision '+draft.revision+(dirty?' · unsaved edits':' · saved'):'Save progress and resume later.'}</Text></View><Pressable disabled={draftBusy} style={[sx.draftButton,draftBusy&&{opacity:.6}]} onPress={()=>void saveCurrent()} accessibilityRole="button"><Text style={sx.primaryText}>{draftBusy?'Saving…':'Save private draft'}</Text></Pressable>{draft?<Pressable disabled={draftBusy} style={sx.copyButton} onPress={()=>void saveCurrent(true)} accessibilityRole="button"><Text style={sx.secondaryText}>Save separate copy</Text></Pressable>:null}{draftNotice?<Text accessibilityRole="alert" style={[sx.noticeText,{flexBasis:'100%'}]}>{draftNotice}</Text>:null}</View>:null}
   {fieldStep>=0&&draft?<Text accessibilityRole="alert" style={sx.progressHelper}>{autoPaused?'Auto-save paused. Return to All sections to retry or save a separate copy.':draftBusy?'Saving private draft…':dirty?'Changes pending auto-save.':'Private draft saved automatically.'}</Text>:null}
   {payment?<View style={sx.group}><Text style={sx.groupTitle}>Payment reconciliation</Text><Text style={sx.progressHelper}>Total £{payment.total.toFixed(2)} · Allocated £{payment.allocated.toFixed(2)} · {payment.remaining<0?'Overallocated':'Unallocated'} £{Math.abs(payment.remaining).toFixed(2)}. {payment.fixed?'Fixed-price stages must reconcile.':'Estimated amounts may change only by agreement.'}</Text></View>:null}
   {fieldStep===-1?<DocumentComposerOverview title={selected.title} hideIntro compact
    description={selected.intro}
    sections={selected.groups.map((group,i)=>({
     title:group.title,detail:group.fields.slice(0,3).map(f=>f.label).join(' · '),
     label:sections[i].status,
     done:sections[i].done
    }))}
    onEdit={editSection} onPreview={reviewDocument}
    renderSetups={close=><DocumentPresetBar initiallyOpen ownerId={ownerId} scope="document"
     documentKind={selected.id} snapshot={values} onApply={payload=>{
      if(!payload||typeof payload!=='object'||operation.current)return;
      const apply=()=>{setValues(restoreValues(selected,payload,localDate()));setDirty(true);setDraft(null);setAutoPaused(false);setDraftNotice('');setFieldStep(-1);setError('');close();};
      if(dirty||draft)Alert.alert('Use a saved setup?','This starts a separate document from the setup. Any unsaved changes in this editor will be replaced.',[{text:'Keep editing',style:'cancel'},{text:'Use setup',onPress:apply}]);else apply();
     }}/>}
    note="Tap any section to edit. The finished PDF is available after review."/>:null}
   {fieldStep>=0&&(selected.groups.length<=5?<FormFlowSteps labels={selected.groups.map(g=>g.title)} active={fieldStep} onSelect={editSection} subtitle={documentGuide(selected,fieldStep).section}/>:<View style={sx.group}><Text style={sx.eyebrow}>SECTION {fieldStep+1} OF {selected.groups.length}</Text><Text style={sx.groupTitle}>{selected.groups[fieldStep].title}</Text><Pressable onPress={()=>editSection(-1)} accessibilityRole="button" style={sx.secondary}><Text style={sx.secondaryText}>All sections</Text></Pressable></View>)}
   {selected.groups.filter((_,i)=>i===fieldStep).map(group=><View style={sx.group} key={group.title}>
    <View style={sx.groupHead}><Text style={sx.groupIndex}>{String(fieldStep+1).padStart(2,'0')}</Text><Text style={[sx.groupTitle,{flex:1,minWidth:0}]}>{group.title}</Text></View>
    {selected.groups.length>5?<Text style={sx.sectionHint}>{documentGuide(selected,fieldStep).section}</Text>:null}
    {group.fields.map(field=>{const columns=documentEntryColumns(selected,field);return <View style={sx.field} key={field.key}>
     <Text style={sx.fieldLabel}>{field.label}{field.required?' *':''}</Text>
     {field.options?<View style={{gap:7}}>{field.options.map(option=><Pressable key={option} accessibilityRole="button" accessibilityState={{selected:values[field.key]===option}} onPress={()=>update(field.key,option)} style={[sx.input,{justifyContent:'center'},values[field.key]===option&&{borderColor:theme.colors.teal,backgroundColor:theme.colors.tealTint}]}><Text style={{color:theme.colors.ink,fontWeight:values[field.key]===option?'800':'500'}}>{option}</Text></Pressable>)}
     {!field.required&&values[field.key]?<Pressable accessibilityRole="button" accessibilityLabel={'Clear '+field.label} onPress={()=>update(field.key,'')} style={sx.edit}><Text style={sx.editText}>Clear selection</Text></Pressable>:null}
     </View>:<TextInput style={[sx.input,field.multi&&sx.multi]} accessibilityLabel={field.label+(field.required?', required':'')} value={values[field.key]||''}
      onChangeText={v=>update(field.key,v)} placeholder={documentPrompt(selected,field)}
      placeholderTextColor="#6B8078" keyboardType={field.amount?'decimal-pad':field.key==='traderEmail'?'email-address':field.key==='traderPhone'?'phone-pad':'default'} autoCapitalize={field.date||field.amount||field.key==='traderEmail'?'none':'sentences'}
      autoCorrect={!(field.date||field.amount||field.key==='traderEmail')}
      multiline={!!field.multi} textAlignVertical={field.multi?'top':'center'} maxLength={field.multi?4000:500}/>}
     {columns.length?<NativeDocumentEntry label={field.label} value={values[field.key]??''} columns={columns}
      onChange={value=>update(field.key,value)} onEditing={editing=>{if(editing)incompleteEntries.current.add(field.key);else incompleteEntries.current.delete(field.key);}}/>:null}
    </View>;})}
   </View>)}
   <Text style={sx.progressHelper}>Fields marked * are required. Optional fields left blank do not appear in the PDF.</Text>
  </View>}
  <View style={sx.notice}><ShieldCheck color={theme.colors.teal} size={18}/><Text style={sx.noticeText}>
   {selected?note(selected.id)+' ':''}These documents do not replace official certificates. No electronic signature is implied. Choose Save private draft once to enable automatic revision saving. PDF export does not send anything.
  </Text></View>
 {inlineFooter&&sectionFooter}
 </ScrollView>
 {!inlineFooter&&sectionFooter}
 </View>;
}
const sx=StyleSheet.create({
 searchPanel:{backgroundColor:'#FFFFFF',borderWidth:1,borderColor:theme.colors.line,borderRadius:18,padding:12,marginBottom:12,gap:7},
 searchHeading:{fontFamily:theme.font.heading,fontWeight:'800',fontSize:14,color:theme.colors.ink},
 searchRow:{flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:11,borderRadius:12,backgroundColor:theme.colors.proBackground},
 searchInput:{flex:1,minWidth:0,minHeight:48,paddingVertical:9,paddingHorizontal:0,fontFamily:theme.font.body,fontSize:14,color:theme.colors.ink},
 searchReset:{minHeight:48,alignSelf:'flex-start',justifyContent:'center',paddingHorizontal:5,paddingVertical:5},
 resultCount:{color:theme.colors.teal,fontWeight:'700',marginVertical:8},
 emptySearch:{backgroundColor:'#FFFFFF',padding:15,borderWidth:1,borderColor:theme.colors.line,borderRadius:18},
 exportNotice:{fontSize:12,lineHeight:17,color:theme.colors.ink},
 validation:{backgroundColor:'#FFF3F1',padding:13,borderRadius:12,gap:7},
 previewFallback:{padding:16,gap:10},tileCopy:{flex:1,minWidth:0},sectionHint:{fontSize:12,lineHeight:17,color:theme.colors.muted,marginBottom:15},
 draftPanel:{backgroundColor:'#FFFFFF',padding:11,borderRadius:15,borderWidth:1,borderColor:theme.colors.line,flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},draftHint:{fontSize:11,lineHeight:15,color:theme.colors.muted,marginTop:3},draftButton:{backgroundColor:theme.colors.darkTeal,borderRadius:15,minHeight:44,paddingHorizontal:11,paddingVertical:8,justifyContent:'center',alignItems:'center',maxWidth:'55%'},copyButton:{flexBasis:'100%',minHeight:39,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:theme.colors.tealTint},
 root:{flex:1,backgroundColor:theme.colors.proBackground},
 content:{paddingHorizontal:13,paddingTop:9,paddingBottom:30},
 progressHelper:{fontSize:11,lineHeight:17,color:theme.colors.muted,paddingHorizontal:4,marginVertical:8},
 top:{flexDirection:'row',alignItems:'center',gap:13,padding:17,backgroundColor:theme.colors.proBackground},
 back:{width:42,height:42,borderRadius:22,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 backLabel:{flexDirection:'row',gap:8,alignItems:'center',alignSelf:'flex-start',minHeight:48,paddingVertical:8,marginBottom:4},
 backText:{fontFamily:theme.font.heading,color:theme.colors.teal,fontSize:13,fontWeight:'800'},
 eyebrow:{fontFamily:theme.font.heading,fontSize:10,letterSpacing:1.2,fontWeight:'800',color:theme.colors.teal},
 heading:{fontFamily:theme.font.heading,fontSize:23,fontWeight:'800',color:theme.colors.ink,letterSpacing:-.7,marginTop:6},
 topTitle:{fontFamily:theme.font.heading,fontSize:20,fontWeight:'800',color:theme.colors.ink,marginTop:3},
 lead:{fontFamily:theme.font.body,color:theme.colors.muted,fontSize:12,lineHeight:17,marginTop:6,marginBottom:10},
 tiles:{gap:12},
 tile:{flexDirection:'row',alignItems:'center',gap:13,minHeight:76,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:theme.colors.line,borderRadius:20,padding:12},
 tileIcon:{width:44,height:44,borderRadius:14,backgroundColor:theme.colors.tealTint,alignItems:'center',justifyContent:'center'},
 tileTitle:{fontFamily:theme.font.heading,color:theme.colors.ink,fontSize:14,fontWeight:'800'},
 tileSubtitle:{fontFamily:theme.font.body,color:theme.colors.muted,fontSize:12,lineHeight:18,marginTop:5},
 group:{backgroundColor:'#FFFFFF',padding:17,borderRadius:21,borderWidth:1,borderColor:theme.colors.line},
 groupHead:{flexDirection:'row',gap:9,alignItems:'center',marginBottom:20},
 groupIndex:{paddingHorizontal:10,paddingVertical:7,backgroundColor:theme.colors.tealTint,color:theme.colors.teal,borderRadius:9,fontSize:11,fontWeight:'800'},
 groupTitle:{fontFamily:theme.font.heading,color:theme.colors.ink,fontSize:15,fontWeight:'800'},
 field:{marginBottom:14},fieldLabel:{color:theme.colors.ink,fontSize:12,fontWeight:'700',marginBottom:8},
 input:{borderWidth:1,borderColor:'#dce7e1',backgroundColor:'#fafcfb',borderRadius:12,minHeight:47,paddingHorizontal:13,paddingVertical:10,
  fontFamily:theme.font.body,fontSize:14,color:theme.colors.ink},
 multi:{minHeight:95},error:{color:'#AB493B',fontSize:12,lineHeight:18,marginBottom:9},
 primary:{minHeight:55,backgroundColor:theme.colors.darkTeal,borderRadius:20,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10,paddingHorizontal:15},
 primaryText:{fontFamily:theme.font.heading,color:'#FFFFFF',fontSize:14,fontWeight:'800'},
 secondary:{minHeight:51,backgroundColor:theme.colors.tealTint,borderRadius:18,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,paddingHorizontal:15},
 secondaryText:{fontFamily:theme.font.heading,color:theme.colors.teal,fontWeight:'800',fontSize:13},
 notice:{flexDirection:'row',gap:10,alignItems:'flex-start',borderRadius:15,backgroundColor:theme.colors.tealTint,padding:14,marginTop:23},
 noticeText:{flex:1,fontSize:11,lineHeight:17,color:theme.colors.muted},
 paper:{flex:1,marginHorizontal:13,backgroundColor:'#FFFFFF',borderRadius:15,overflow:'hidden',borderWidth:1,borderColor:theme.colors.line,...theme.shadow},
 bottom:{paddingHorizontal:18,paddingTop:13,paddingBottom:14,gap:8},
 edit:{padding:8,alignItems:'center'},editText:{color:theme.colors.teal,fontSize:13,fontWeight:'800'},
 fine:{fontSize:10,textAlign:'center',color:theme.colors.muted}
});
