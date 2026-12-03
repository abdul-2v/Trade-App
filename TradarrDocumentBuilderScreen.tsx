import {useSwipeActions} from './SwipeNavigation';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import type {ScrollViewInstance} from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {WebView} from 'react-native-webview';
import {ArrowLeft,ArrowRight,ClipboardCheck,Eye,FileText,Printer,ShieldCheck} from 'lucide-react-native';

import {theme} from './theme';
import {FormFlowSteps,FormFlowFooter,useInlineDocumentFooter,DocumentPreviewRegion} from './PremiumFormFlow';
import {DocumentPresetBar} from './SavedWorkLibrary';
import DocumentComposerOverview from './DocumentComposerOverview';
import {supabase} from './lib/supabase';
import {watchWorkspace} from './lib/workspaceSync';
import {listDrafts,readDraft,saveDraft,deleteDraft,type DraftMeta} from './lib/documentDrafts.mjs';

import {templates,common,note,clauses,signatureLabels,restoreValues,validateDocument,documentCategories,documentCategory,documentFieldText,paymentProgress,cleanDraftValues,VERSION,type Role,type DocTemplate,type DocField} from './lib/professionalDocuments.mjs';
import {tradarrDocumentHtml} from './lib/professionalDocumentHtml.mjs';
const localDate=()=>{const x=new Date();return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
export default function TradarrDocumentBuilderScreen({role,goBack}:{role:Role;goBack:()=>void}){
 const [selectedId,setSelectedId]=useState('');
 const [category,setCategory]=useState('');
 const [ownerId,setOwnerId]=useState('');
 const [showDrafts,setShowDrafts]=useState(false);
 const [drafts,setDrafts]=useState<DraftMeta[]>([]);
 const [draft,setDraft]=useState<DraftMeta|null>(null);
 const [draftBusy,setDraftBusy]=useState(false);
 const [draftNotice,setDraftNotice]=useState('');
 const [dirty,setDirty]=useState(false);
 const operation=useRef(false);
 const [autoPaused,setAutoPaused]=useState(false);
 useEffect(()=>{let alive=true;supabase.auth.getUser().then(({data})=>{if(alive)setOwnerId(data.user?.id||'')}).catch(()=>{});return()=>{alive=false};},[]);
 useEffect(()=>{
  if(!ownerId||!showDrafts)return;
  return watchWorkspace(ownerId,async(isActive)=>{
   try{const rows=await listDrafts(supabase,ownerId,role);if(isActive()){setDrafts(rows);setDraftNotice('');}}
   catch(e:any){if(isActive())setDraftNotice(e.message||'Could not load saved drafts.');}
  });
 },[ownerId,role,showDrafts]);
 const [fieldStep,setFieldStep]=useState(0);
 const formScrollRef=useRef<ScrollViewInstance>(null);
 const inlineFooter=useInlineDocumentFooter();
 useEffect(()=>{formScrollRef.current?.scrollTo({y:0,animated:false});},[fieldStep,selectedId,category,showDrafts]);
 const [values,setValues]=useState<Record<string,string>>({date:localDate()});
 const valuesRef=useRef(values);valuesRef.current=values;
 const [preview,setPreview]=useState(false);
 const [working,setWorking]=useState(false);
 const [error,setError]=useState('');
 const available=templates[role];
 const visible=role==='tradesperson'&&category?available.filter(t=>documentCategory(t.id)===category):available;
 const selected=available.find(template=>template.id===selectedId);
 const html=useMemo(()=>selected?tradarrDocumentHtml(selected,values):'', [selected,values]);
 const open=(id:string)=>{setDraft(null);setDirty(false);setAutoPaused(false);setDraftNotice('');setSelectedId(id);setValues({date:localDate()});setError('');setPreview(false);setFieldStep(-1)};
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
 const validate=()=>{const issues=validateDocument(selected,values);setError(issues.join('\n'));return !issues.length;};
 const exportPdf=async()=>{
  if(!selected||working||!validate())return;
  setWorking(true);
  try{
   if(Platform.OS==='web'){await Print.printAsync({html});return;}
   const file=await Print.printToFileAsync({html});
   if(await Sharing.isAvailableAsync()){
    await Sharing.shareAsync(file.uri,{mimeType:'application/pdf',UTI:'com.adobe.pdf',dialogTitle:'Save or share '+selected.title});
   }else await Print.printAsync({html});
  }catch(e:any){Alert.alert('Unable to export PDF',e?.message||'Please try again.');}
  finally{setWorking(false);}
 };
 const advance=()=>{
  if(!selected)return;
  const group=selected.groups[fieldStep];
  const issues=validateDocument(selected,values,group);
  if(issues.length){setError(issues.join('\n'));return;}
  setError('');
  if(fieldStep<selected.groups.length-1)setFieldStep(v=>v+1);
  else if(validate())setPreview(true);
 };
 const goBackOne=()=>{
  if(operation.current)return;
  if(preview){setPreview(false);return;}
  if(selectedId&&fieldStep>=0){setFieldStep(-1);return;}
  if(selectedId){const leave=()=>{setSelectedId('');setDraft(null);setDirty(false);setDraftNotice('');};
   if(dirty)Alert.alert('Leave unsaved changes?','Save your private draft first if you want to keep these edits.',[{text:'Keep editing',style:'cancel'},{text:'Discard edits',style:'destructive',onPress:leave}]);else leave();return;}
  if(showDrafts){setShowDrafts(false);setDraftNotice('');return;}if(category){setCategory('');return;}goBack();
 };
 useSwipeActions(draftBusy||working?{}:{
  back:()=>{if(operation.current)return;if(!preview&&selected&&fieldStep>0){setError('');setFieldStep(v=>v-1);}else goBackOne();},
  forward:!preview&&selected?(fieldStep<0?()=>{setError('');setFieldStep(Math.max(0,selected.groups.findIndex(g=>validateDocument(selected,values,g).length)))}:advance):undefined
 },20,preview);
 if(preview&&selected)return <View style={sx.root}>
  <DocumentPreviewRegion kind="summary" style={sx.top}><Pressable onPress={goBackOne} style={sx.back} accessibilityRole="button" accessibilityLabel="Back to editing"><ArrowLeft size={19} color={theme.colors.teal}/></Pressable>
   <View style={{flex:1}}><Text style={sx.eyebrow}>FULL DOCUMENT PREVIEW</Text><Text style={sx.topTitle}>{selected.title}</Text></View>
  </DocumentPreviewRegion>
  <View style={sx.paper}><WebView originWhitelist={['*']} source={{html}} javaScriptEnabled={false} style={{flex:1,backgroundColor:'#FFFFFF'}} /></View>
  <DocumentPreviewRegion kind="actions" style={sx.bottom}>
   {!!error&&<Text style={sx.error}>{error}</Text>}
   <Pressable onPress={()=>void exportPdf()} disabled={working} style={[sx.primary,working&&{opacity:.6}]} accessibilityRole="button" accessibilityLabel="Save or share PDF">
    {working?<ActivityIndicator color="#FFFFFF"/>:<Printer size={18} color="#FFFFFF"/>}
    <Text style={sx.primaryText}>{working?'Preparing PDF…':'Save or share PDF'}</Text>
   </Pressable>
   <Pressable onPress={()=>setPreview(false)} style={sx.edit} accessibilityRole="button"><Text style={sx.editText}>Edit document</Text></Pressable>
   <Text style={sx.fine}>Preview only — nothing is sent. {draft?'Saved draft revision '+draft.revision+(dirty?' · unsaved edits':''):'Use Save private draft to keep an editable copy.'}</Text>
  </DocumentPreviewRegion>
 </View>;
 const sectionFooter=selected&&fieldStep>=0&&<FormFlowFooter active={fieldStep} total={selected.groups.length}
    onPrevious={()=>setFieldStep(v=>Math.max(0,v-1))}
    onNext={advance} primaryLabel={fieldStep===selected.groups.length-1?'Preview document':'Continue'}
    preview={()=>{if(validate())setPreview(true)}}
    />;
 return <View style={sx.root}><ScrollView ref={formScrollRef} style={{flex:1}} contentContainerStyle={[sx.content,{paddingBottom:30}]} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}>
  <Pressable onPress={goBackOne} style={sx.backLabel} accessibilityRole="button" accessibilityLabel={selected?'Back to documents':'Back to tools'}>
   <ArrowLeft color={theme.colors.teal} size={19}/><Text style={sx.backText}>{selected||category?'Documents':'Tools'}</Text>
  </Pressable>
  <Text style={sx.eyebrow}>{role==='customer'?'CUSTOMER DOCUMENTS':'BUSINESS DOCUMENTS'}</Text>
  <Text style={sx.heading}>{selected?selected.title:'Create documents'}</Text>
  <Text style={sx.lead}>{selected?selected.intro:'Choose a document, fill in the sections and preview the A4 layout before export.'}</Text>
  {!selected&&!showDrafts&&!category?<Pressable onPress={()=>setShowDrafts(true)} style={[sx.tile,{marginBottom:13}]} accessibilityRole="button"><View style={sx.tileIcon}><ClipboardCheck size={22} color={theme.colors.teal}/></View><View style={{flex:1}}><Text style={sx.tileTitle}>My saved drafts</Text><Text style={sx.tileSubtitle}>Resume private documents on app or website</Text></View><ArrowRight size={18} color={theme.colors.teal}/></Pressable>:null}
  {!selected&&showDrafts?<View style={sx.tiles}><Text style={sx.eyebrow}>RECENT SAVED DRAFTS · UP TO 100</Text>{!ownerId?<Text style={sx.noticeText}>Sign in to save documents.</Text>:null}{draftNotice?<Text style={sx.noticeText}>{draftNotice}</Text>:null}{drafts.map(row=><View key={row.id} style={sx.tile}><Pressable disabled={draftBusy} style={{flex:1}} onPress={()=>void reopen(row)} accessibilityRole="button"><Text style={sx.tileTitle}>{row.title}</Text><Text style={sx.tileSubtitle}>{available.find(t=>t.id===row.template_id)?.title||row.template_id} · Revision {row.revision}</Text></Pressable><Pressable disabled={draftBusy} onPress={()=>removeDraft(row)} accessibilityRole="button" accessibilityLabel={'Delete '+row.title}><Text style={{color:theme.colors.coralDark,fontWeight:'800',padding:8}}>Delete</Text></Pressable></View>)}{!drafts.length?<Text style={sx.noticeText}>No saved drafts yet. Create a document and choose Save private draft.</Text>:null}</View>:!selected?<View style={sx.tiles}>{role==='tradesperson'&&!category?documentCategories.map(name=><Pressable key={name} onPress={()=>setCategory(name)} accessibilityRole="button" style={sx.tile}><View style={sx.tileIcon}><FileText color={theme.colors.teal} size={22}/></View><View style={{flex:1}}><Text style={sx.tileTitle}>{name}</Text><Text style={sx.tileSubtitle}>{available.filter(t=>documentCategory(t.id)===name).length} specialist documents</Text></View><ArrowRight color={theme.colors.teal} size={18}/></Pressable>):visible.map(template=><Pressable key={template.id} onPress={()=>open(template.id)}
   accessibilityRole="button" accessibilityLabel={'Create '+template.title} style={sx.tile}>
   <View style={sx.tileIcon}><FileText color={theme.colors.teal} size={22}/></View>
   <View style={{flex:1}}><Text style={sx.tileTitle}>{template.title}</Text><Text style={sx.tileSubtitle}>{template.subtitle}</Text></View>
   <ArrowRight size={18} color={theme.colors.teal}/>
  </Pressable>)}</View>:
  <View style={{gap:9}}>
   {fieldStep===-1?<View style={sx.draftPanel}><View style={{flex:1,minWidth:0}}><Text style={sx.groupTitle}>Private draft</Text><Text style={sx.draftHint}>{draft?'Revision '+draft.revision+(dirty?' · unsaved edits':' · saved'):'Save progress and resume later.'}</Text></View><Pressable disabled={draftBusy} style={[sx.draftButton,draftBusy&&{opacity:.6}]} onPress={()=>void saveCurrent()} accessibilityRole="button"><Text style={sx.primaryText}>{draftBusy?'Saving…':'Save private draft'}</Text></Pressable>{draft?<Pressable disabled={draftBusy} style={sx.copyButton} onPress={()=>void saveCurrent(true)} accessibilityRole="button"><Text style={sx.secondaryText}>Save separate copy</Text></Pressable>:null}{draftNotice?<Text accessibilityRole="alert" style={[sx.noticeText,{flexBasis:'100%'}]}>{draftNotice}</Text>:null}</View>:null}
   {fieldStep>=0&&draft?<Text accessibilityRole="alert" style={sx.progressHelper}>{autoPaused?'Auto-save paused. Return to All sections to retry or save a separate copy.':draftBusy?'Saving private draft…':dirty?'Changes pending auto-save.':'Private draft saved automatically.'}</Text>:null}
   {payment?<View style={sx.group}><Text style={sx.groupTitle}>Payment reconciliation</Text><Text style={sx.progressHelper}>Total £{payment.total.toFixed(2)} · Allocated £{payment.allocated.toFixed(2)} · {payment.remaining<0?'Overallocated':'Unallocated'} £{Math.abs(payment.remaining).toFixed(2)}. {payment.fixed?'Fixed-price stages must reconcile.':'Estimated amounts may change only by agreement.'}</Text></View>:null}
   {fieldStep===-1?<DocumentComposerOverview title={selected.title} hideIntro compact
    description={selected.intro}
    sections={selected.groups.map(group=>({
     title:group.title,detail:group.fields.slice(0,3).map(f=>f.label).join(' · '),
     label:group.fields.filter(f=>String(values[f.key]||'').trim()).length+' fields completed',
     done:!validateDocument(selected,values,group).length
    }))}
    onEdit={i=>{setError('');setFieldStep(i)}} onPreview={()=>{if(validate())setPreview(true)}}
    onSave={()=>{void exportPdf()}} saveLabel="Save PDF" saving={working}
    renderSetups={close=><DocumentPresetBar initiallyOpen ownerId={ownerId} scope="document"
     documentKind={selected.id} snapshot={values} onApply={payload=>{
      if(payload&&typeof payload==='object'){if(operation.current)return;setValues(restoreValues(selected,payload,localDate()));setDirty(true);setDraft(null);setFieldStep(-1);setError('');close();}
     }}/>}
    note="Tap any section to edit. PDF export is separate from sharing with customers."/>:null}
   {fieldStep>=0&&(selected.groups.length<=5?<FormFlowSteps labels={selected.groups.map(g=>g.title)} active={fieldStep} onSelect={setFieldStep} subtitle="Focus on one group of details at a time."/>:<View style={sx.group}><Text style={sx.eyebrow}>SECTION {fieldStep+1} OF {selected.groups.length}</Text><Text style={sx.groupTitle}>{selected.groups[fieldStep].title}</Text><Pressable onPress={()=>setFieldStep(-1)} accessibilityRole="button" style={sx.secondary}><Text style={sx.secondaryText}>All sections</Text></Pressable></View>)}
   {selected.groups.filter((_,i)=>i===fieldStep).map((group,i)=><View style={sx.group} key={group.title}>
    <View style={sx.groupHead}><Text style={sx.groupIndex}>{String(fieldStep+1).padStart(2,'0')}</Text><Text style={[sx.groupTitle,{flex:1,minWidth:0}]}>{group.title}</Text></View>
    {group.fields.map(field=><View style={sx.field} key={field.key}>
     <Text style={sx.fieldLabel}>{field.label}{field.required?' *':''}</Text>
     {field.options?<View style={{gap:7}}>{field.options.map(option=><Pressable key={option} accessibilityRole="button" accessibilityState={{selected:values[field.key]===option}} onPress={()=>update(field.key,option)} style={[sx.input,{justifyContent:'center'},values[field.key]===option&&{borderColor:theme.colors.teal,backgroundColor:theme.colors.tealTint}]}><Text style={{color:theme.colors.ink,fontWeight:values[field.key]===option?'800':'500'}}>{option}</Text></Pressable>)}</View>:<TextInput style={[sx.input,field.multi&&sx.multi]} value={values[field.key]||''}
      onChangeText={v=>update(field.key,v)} placeholder={field.hint|| (field.date?'YYYY-MM-DD':'Enter details')}
      placeholderTextColor="#859a95" keyboardType={field.amount?'decimal-pad':'default'} autoCapitalize={field.date?'none':'sentences'}
      multiline={!!field.multi} textAlignVertical={field.multi?'top':'center'} maxLength={field.multi?4000:500}/>}
    </View>)}
   </View>)}
   {!!error&&<Text style={sx.error}>{error}</Text>}
   <Text style={sx.progressHelper}>Only the completed details appear in the final PDF. You can preview the document at any time.</Text>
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
 draftPanel:{backgroundColor:'#FFFFFF',padding:11,borderRadius:15,borderWidth:1,borderColor:theme.colors.line,flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},draftHint:{fontSize:11,lineHeight:15,color:theme.colors.muted,marginTop:3},draftButton:{backgroundColor:theme.colors.darkTeal,borderRadius:15,minHeight:44,paddingHorizontal:11,paddingVertical:8,justifyContent:'center',alignItems:'center',maxWidth:'55%'},copyButton:{flexBasis:'100%',minHeight:39,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:theme.colors.tealTint},
 root:{flex:1,backgroundColor:theme.colors.proBackground},
 content:{paddingHorizontal:13,paddingTop:9,paddingBottom:30},
 progressHelper:{fontSize:11,lineHeight:17,color:theme.colors.muted,paddingHorizontal:4,marginVertical:8},
 top:{flexDirection:'row',alignItems:'center',gap:13,padding:17,backgroundColor:theme.colors.proBackground},
 back:{width:42,height:42,borderRadius:22,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 backLabel:{flexDirection:'row',gap:8,alignItems:'center',alignSelf:'flex-start',paddingVertical:8,marginBottom:8},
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
