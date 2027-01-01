import {firstFixSafetyCue} from './lib/firstFixSafetyCue.mjs';
import {toolInterface} from './ToolInterface';
import {firstFixCategories,firstFixPrompts,firstFixShareStarter,firstFixDescription,firstFixAppearances,firstFixPatterns,firstFixEmergency,firstFixSafeCategory,firstFixPhotoPath,firstFixPhotoPaths,firstFixImageType} from './lib/firstFixGuidance';
import {WorkspaceSummary,RecordProgress} from './ToolWorkspaceSummary';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Image,Linking,ScrollView,Share,StyleSheet,Text,TextInput,View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {ArrowLeft,Camera,ChevronRight,ClipboardCheck,FileText,Plus,MapPin,Phone,ShieldAlert,Trash2,Wrench} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {confirmedWrite,makeClientWriteId} from './lib/confirmedWrite.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
const C=theme.colors;
const BUCKET='tradarr-firstfix';
const deadline=<T,>(work:()=>PromiseLike<T>)=>withRequestDeadline(work,12000,'Could not confirm the repair brief request.');
class StalePhotoEdit extends Error {}
type Brief={id:string;customer_id:string;trade:string;title:string;symptoms:string;appliance_model:string|null;
 access_notes:string|null;photo_paths:string[];created_at:string;updated_at:string};
const catalog=firstFixCategories;
type Trade='Plumber'|'Heating'|'Electrician'|'Builder'|'Locksmith'|'Carpenter'|'Roofer'|'Multi-trade'|'Mechanic'|'Engineer'|'Gas Engineer'|'Handyman'|'Painter & Decorator'|'Plasterer'|'Tiler'|'Bricklayer'|'Landscaper'|'Groundworker'|'Glazier'|'Flooring Fitter'|'Drainage Engineer'|'HVAC Engineer'|'Welder'|'Joiner'|'Appliance Repair'|'Other';
type Hazard='gas'|'immediate'|null;
const trades=Object.keys(catalog) as Trade[];
const neutralSearch:Record<Trade,string>={Plumber:'Plumbing repair',Heating:'Heating repair',Electrician:'Electrical repair',Builder:'Building repair',Locksmith:'Lock repair',Carpenter:'Carpentry repair',Roofer:'Roof repair',"Multi-trade":"Multi-trade work","Mechanic":"Mechanic work","Engineer":"Engineer work","Gas Engineer":"Gas Engineer work","Handyman":"Handyman work","Painter & Decorator":"Painter & Decorator work","Plasterer":"Plasterer work","Tiler":"Tiler work","Bricklayer":"Bricklayer work","Landscaper":"Landscaper work","Groundworker":"Groundworker work","Glazier":"Glazier work","Flooring Fitter":"Flooring Fitter work","Drainage Engineer":"Drainage Engineer work","HVAC Engineer":"HVAC Engineer work","Welder":"Welder work","Joiner":"Joiner work","Appliance Repair":"Appliance Repair work","Other":"Other repair"};
const fieldProjection='id,customer_id,trade,title,symptoms,appliance_model,access_notes,photo_paths,created_at,updated_at';
const appearances=firstFixAppearances;
const patterns=firstFixPatterns;
// UK referral sources: gov.uk/guidance/999-and-112-the-uks-national-emergency-numbers and nationalgas.com/emergency-response.
const dangerNumbers={gas:firstFixEmergency.gas.number,immediate:firstFixEmergency.immediate.number} as const;
type LeaveGuard=React.RefObject<((leave:()=>void)=>void)|null>;

function Field({label,value,onChange,multi,placeholder,maxLength,editable}:{label:string;value:string;onChange:(v:string)=>void;multi?:boolean;placeholder?:string;maxLength:number;editable:boolean}){
 return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} editable={editable} maxLength={maxLength} value={value} onChangeText={onChange} multiline={multi}
  textAlignVertical={multi?'top':'center'} placeholder={placeholder} placeholderTextColor={C.muted}
  style={[s.input,multi&&{minHeight:104}]}/></View>;
}
function Chips({names,value,choose,disabled}:{names:readonly string[];value:string;choose:(next:string)=>void;disabled?:boolean}){
 return <View style={s.tradeChips}>{names.map(name=><MotionPressable key={name} disabled={disabled} accessibilityRole="radio" accessibilityState={{checked:value===name}} accessibilityLabel={name} style={[s.chip,value===name&&s.chipOn]} onPress={()=>choose(name)}>
  <Text style={[s.chipText,value===name&&s.chipTextOn]}>{name}</Text>
 </MotionPressable>)}</View>;
}
function decodeBase64(input:string):ArrayBuffer{
 const raw=input.replace(/\s/g,'');
 const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 if(raw.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(raw))throw new Error('The photo could not be read.');
 const bytes=new Uint8Array(Math.floor(raw.length*3/4)-(raw.endsWith('==')?2:raw.endsWith('=')?1:0));
 let at=0;
 for(let i=0;i<raw.length;i+=4){
  const a=chars.indexOf(raw[i]),b=chars.indexOf(raw[i+1]);
  const c=raw[i+2]==='='?0:chars.indexOf(raw[i+2]),d=raw[i+3]==='='?0:chars.indexOf(raw[i+3]);
  if(a<0||b<0||c<0||d<0)throw new Error('Invalid photo data.');
  const value=(a<<18)|(b<<12)|(c<<6)|d;
  bytes[at++]=(value>>16)&255;
  if(raw[i+2]!=='=')bytes[at++]=(value>>8)&255;
  if(raw[i+3]!=='=')bytes[at++]=value&255;
 }
 return bytes.buffer as ArrayBuffer;
}
export default function CustomerFirstFixScreen({goBack,onUseBrief,leaveGuard,jobBrief}:{goBack:()=>void;onUseBrief:(trade:string,summary:string)=>void;leaveGuard?:LeaveGuard;jobBrief?:{title:string;trade:string}|null}){
 const [uid,setUid]=useState(''),[rows,setRows]=useState<Brief[]>([]),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false);
 const [loadError,setLoadError]=useState(''),[reloadKey,setReloadKey]=useState(0),[saveError,setSaveError]=useState('');
 const [creating,setCreating]=useState(Boolean(jobBrief)),[selectedId,setSelectedId]=useState<string|null>(null);
 const [showMoreDetails,setShowMoreDetails]=useState(false),[dirty,setDirty]=useState(false);
 const [trade,setTrade]=useState<Trade>(trades.includes(jobBrief?.trade as Trade)?jobBrief!.trade as Trade:'Plumber'),[title,setTitle]=useState((jobBrief?.title||'').slice(0,120)),[symptoms,setSymptoms]=useState('');
 const [kind,setKind]=useState(''),[where,setWhere]=useState(''),[started,setStarted]=useState(''),[pattern,setPattern]=useState('');
 const [hazard,setHazard]=useState<Hazard>(null),[safetyReviewed,setSafetyReviewed]=useState('');
 const safetyCue=firstFixSafetyCue(title,symptoms),safetyPending=safetyCue.flags.length>0&&safetyReviewed!==safetyCue.key;
 const [preview,setPreview]=useState(false),[publicText,setPublicText]=useState('');
 const [model,setModel]=useState(''),[access,setAccess]=useState(''),[photoUrls,setPhotoUrls]=useState<Record<string,string>>({});
 const writeLock=useRef(false),owner=useRef(''),authEpoch=useRef(0);
 const draftId=useRef<string|null>(null);
 const selected=rows.find(r=>r.id===selectedId)||null;
 const launchRead=()=>{setBusy(true);setLoadError('');setSaveError('');setReloadKey(n=>n+1);};
 const resetDraft=()=>{
  draftId.current=null;
  setTrade('Plumber');setTitle('');setSymptoms('');setKind('');setWhere('');setStarted('');setPattern('');
  setHazard(null);setSafetyReviewed('');setModel('');setAccess('');setDirty(false);setSaveError('');setShowMoreDetails(false);
 };
 const change=(setter:(v:string)=>void)=>(v:string)=>{if(!writeLock.current){setter(v);setDirty(true);setSaveError('');}};
 const requestLeave=(leave:()=>void)=>{
  if(writeLock.current)return;
  if(dirty||preview&&!!publicText.trim())Alert.alert('Discard unsaved changes?','Your saved briefs are unchanged.',[
   {text:'Keep editing',style:'cancel'},{text:'Discard changes',style:'destructive',onPress:()=>{if(!writeLock.current)leave();}}
  ]);else leave();
 };
 useEffect(()=>{
  if(!leaveGuard)return;leaveGuard.current=requestLeave;
  return()=>{if(leaveGuard.current===requestLeave)leaveGuard.current=null;};
 },[dirty,preview,publicText,leaveGuard]);
 useEffect(()=>{let active=true;const epoch=authEpoch.current;(async()=>{
  try{
   const {data:a,error:authError}=await deadline(()=>supabase.auth.getUser());const id=a.user?.id;
   if(!active||epoch!==authEpoch.current)return;
   if(!id){
    owner.current='';setUid('');setRows([]);setSelectedId(null);
    setLoadError(authError&&authError.name!=='AuthSessionMissingError'?'Could not verify your account. Check your connection.':'Sign in to see your private repair briefs.');
    return;
   }
   owner.current=id;
   const {data,error}=await deadline(()=>supabase.from('customer_firstfix_briefs').select(fieldProjection).eq('customer_id',id)
    .order('created_at',{ascending:false}).limit(100));
   if(!active||epoch!==authEpoch.current)return;
   if(error)throw error;
   setUid(id);setRows((data||[]) as Brief[]);
  }catch{if(active&&authEpoch.current===epoch)setLoadError('Could not load your repair briefs. Check your connection and try again.');}
  finally{if(active&&authEpoch.current===epoch)setBusy(false);}
 })();return()=>{active=false};},[reloadKey]);
 useEffect(()=>{
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event==='INITIAL_SESSION'||session?.user?.id===owner.current)return;
   authEpoch.current++;owner.current='';setUid('');setRows([]);setSelectedId(null);setPhotoUrls({});setPreview(false);setPublicText('');setCreating(false);resetDraft();setBusy(false);setSaving(false);
   setLoadError('Your account changed. Reload FirstFix to see its own private briefs.');
  });
  return()=>{owner.current='';authEpoch.current++;subscription.unsubscribe();};
 },[]);
 useWorkspaceRefresh(uid,'firstfix-briefs',async()=>{if(!writeLock.current&&!creating&&!preview&&!dirty)setReloadKey(n=>n+1);},saving||busy||creating||preview||dirty);
 const currentOwner=()=>!!uid&&owner.current===uid;
 useEffect(()=>{let active=true;const paths=selected?.photo_paths||[];setPhotoUrls({});
  (async()=>{const entries=await Promise.all(paths.filter(path=>firstFixPhotoPath(uid,path)).map(async path=>{
   const {data}=await supabase.storage.from(BUCKET).createSignedUrl(path,300);
   return [path,data?.signedUrl||''] as const;
  }));if(active&&currentOwner())setPhotoUrls(Object.fromEntries(entries));})().catch(()=>{if(active&&currentOwner())setPhotoUrls({})});
  return()=>{active=false};
 },[uid,selected?.id,selected?.photo_paths.join('|')]);
 const save=async()=>{
  if(writeLock.current||!currentOwner()||hazard)return;
  if(safetyPending){setSaveError('Review the emergency reminder before saving this as a routine repair.');return;}
  const observation=symptoms.trim();
  if(title.trim().length<3||observation.length<8){setSaveError('Add a repair title (at least 3 characters) and describe what you observed (at least 8 characters).');return;}
  let description:string;
  try{description=firstFixDescription({observation,trade,kind,where,started,pattern,hazard});}
  catch(error){setSaveError(error instanceof Error?error.message:'Check your repair details.');return;}
  writeLock.current=true;setSaving(true);setSaveError('');
  let differentBrief=false;
  try{
   const id=draftId.current??(draftId.current=makeClientWriteId());
   const fields={id,customer_id:uid,trade,title:title.trim(),symptoms:description,
    appliance_model:model.trim()||null,access_notes:access.trim()||null};
   const table=()=>supabase.from('customer_firstfix_briefs');
   const matches=(row:Brief|null)=>!!row&&Object.entries(fields).every(([key,value])=>row[key as keyof typeof fields]===value);
   const saved=await confirmedWrite<Brief>({
    write:()=>deadline(()=>table().insert(fields).select(fieldProjection).single()),
    verify:async()=>{
     const receipt=await deadline(()=>table().select(fieldProjection).eq('id',id).eq('customer_id',uid).maybeSingle());
     differentBrief=!!(!receipt.error&&receipt.data&&!matches(receipt.data));
     return receipt;
    },
    matches
   });
   if(!currentOwner())return;
   setRows(old=>[saved,...old.filter(row=>row.id!==id)]);setSelectedId(id);setCreating(false);resetDraft();
  }catch{if(currentOwner())setSaveError(differentBrief
   ?'An earlier version of this brief was saved. Your edits are still here. Copy anything you want to keep, then go back to reload the list.'
   :'Could not confirm the repair brief. Your notes are still here. Reconnect and retry this same draft.');}
  finally{writeLock.current=false;setSaving(false);}
 };
 const startMap=(brief:Brief)=>{
  if(writeLock.current||!currentOwner())return;
  if(!trades.includes(brief.trade as Trade))return;
  const group=brief.trade as Trade;
  const choices:readonly string[]=catalog[group];
  const label=firstFixSafeCategory(group,brief.symptoms);
  onUseBrief(group,label&&(choices.includes(label)||['Fault or damage','Maintenance or servicing','Installation or repair','Other issue'].includes(label))?label:neutralSearch[group]);
 };
 const callForHelp=(issue:Exclude<Hazard,null>)=>{
  const number=dangerNumbers[issue];
  void Linking.openURL('tel:'+number.replace(/\s/g,'')).catch(()=>Alert.alert('Could not open the dialler','Call '+number+' directly.'));
 };
 const changePhotos=async(brief:Brief,paths:string[])=>{
  if(!currentOwner()||!firstFixPhotoPaths(uid,paths))throw Error('Choose up to three private photos belonging to your account.');
  const {data,error}=await deadline(()=>supabase.from('customer_firstfix_briefs').update({
   photo_paths:paths,updated_at:new Date(Math.max(Date.now(),Date.parse(brief.updated_at)+1)).toISOString()
  }).eq('id',brief.id).eq('customer_id',uid).eq('updated_at',brief.updated_at).select(fieldProjection).maybeSingle());
  if(error)throw error;
  if(!currentOwner())throw Error('Your account changed. Reopen the brief.');
  if(!data)throw new StalePhotoEdit('The brief changed on another device. Refresh before trying again.');
  if(data.id!==brief.id||data.customer_id!==uid||!Array.isArray(data.photo_paths)||data.photo_paths.length!==paths.length||paths.some((p,i)=>data.photo_paths[i]!==p))throw Error('The photo update was not confirmed.');
  setRows(old=>old.map(r=>r.id===brief.id?data as Brief:r));
 };
 const discardFiles=async(paths:string[])=>{
  if(!currentOwner())return false;
  const own=paths.filter(path=>firstFixPhotoPath(uid,path));
  if(!own.length)return true;
  try{return !(await deadline(()=>supabase.storage.from(BUCKET).remove(own))).error;}catch{return false;}
 };
 const uploadPhoto=async()=>{
  if(!selected||!currentOwner()||writeLock.current||selected.photo_paths.length>=3)return;
  writeLock.current=true;setSaving(true);setSaveError('');
  try{
   const permissions=await ImagePicker.requestMediaLibraryPermissionsAsync();
   if(!currentOwner())return;
   if(!permissions.granted){setSaveError('Allow photo library access to attach an image.');return;}
   const picked=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsEditing:false,quality:0.55,base64:true});
   if(!currentOwner()||picked.canceled||!picked.assets?.[0])return;
   const data=picked.assets[0].base64;
   if(!data){setSaveError('Your device did not return image data. Try another image.');return;}
   if(data.length>6*1024*1024){setSaveError('Choose a JPEG or PNG under 4 MB.');return;}
   const binary=decodeBase64(data);
   const bytes=new Uint8Array(binary);
   const mime=firstFixImageType(bytes);
   if(binary.byteLength>4*1024*1024||!mime){setSaveError('Choose a JPEG or PNG under 4 MB.');return;}
   const path=uid+'/'+makeClientWriteId()+(mime==='image/png'?'.png':'.jpg');
   const uploaded=await deadline(()=>supabase.storage.from(BUCKET).upload(path,binary,{contentType:mime,upsert:false}));
   if(uploaded.error)throw uploaded.error;
   if(!currentOwner())return;
   // A transport failure can hide a committed update. Verify the current row before cleaning up.
   try{await changePhotos(selected,[...selected.photo_paths,path]);}
   catch(writeError){
    if(writeError instanceof StalePhotoEdit){
     // The conditional update explicitly matched no rows. This unique upload
     // cannot have been linked by that update.
     await discardFiles([path]);
    }else{
     const {data:latest,error}=await deadline(()=>supabase.from('customer_firstfix_briefs').select(fieldProjection)
      .eq('id',selected.id).eq('customer_id',uid).maybeSingle());
     if(currentOwner()&&!error&&latest?.customer_id===uid&&latest?.photo_paths.includes(path)){setRows(old=>old.map(r=>r.id===selected.id?latest as Brief:r));return;}
     // An absent path does not prove a timed-out write cannot commit later.
     // Keep the private binary rather than risking a broken attachment.
    }
    throw Error('Could not confirm the attachment');
   }
  }catch{if(currentOwner())setSaveError('Could not confirm the photo attachment. Refresh the brief before retrying.');}
  finally{writeLock.current=false;setSaving(false);}
 };
 const removePhoto=(path:string)=>Alert.alert('Remove this photo?','It will be removed from the repair brief.',[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:async()=>{
  if(!selected||!currentOwner()||writeLock.current)return;
  writeLock.current=true;setSaving(true);setSaveError('');
  try{
   await changePhotos(selected,selected.photo_paths.filter(x=>x!==path));
   if(!await discardFiles([path])&&currentOwner())setSaveError('The photo was detached, but could not be deleted from storage.');
  }catch{if(currentOwner())setSaveError('Could not confirm the photo removal. Refresh the brief before retrying.');}
  finally{writeLock.current=false;setSaving(false);}
 }}]);
 const deleteBrief=(v:Brief)=>Alert.alert('Delete repair brief?',v.title,[{text:'Cancel',style:'cancel'},
  {text:'Delete',style:'destructive',onPress:async()=>{
   if(!currentOwner()||writeLock.current)return;
   writeLock.current=true;setSaving(true);setSaveError('');
   try{
    const result=await deadline(()=>supabase.from('customer_firstfix_briefs').delete().eq('id',v.id).eq('customer_id',uid).eq('updated_at',v.updated_at).select('id').maybeSingle()).catch(()=>null);
    if(!currentOwner())return;
    if(!result||result.error||!result.data){
     const receipt=await deadline(()=>supabase.from('customer_firstfix_briefs').select('id').eq('id',v.id).eq('customer_id',uid).maybeSingle());
     if(!currentOwner())return;
     if(receipt.error||receipt.data){setSaveError('Could not delete this version. Refresh the brief before retrying.');return;}
    }
    setRows(old=>old.filter(x=>x.id!==v.id));setSelectedId(null);
    if(!await discardFiles(v.photo_paths)&&currentOwner())setSaveError('The brief was deleted, but one or more photos could not be removed from storage.');
   }catch{if(currentOwner())setSaveError('Could not confirm deletion. Refresh the list before retrying.');}
   finally{writeLock.current=false;setSaving(false);}
  }}]);
 const back=()=>{
  if(preview){requestLeave(()=>{setPreview(false);setPublicText('');});return;}
  if(creating){requestLeave(()=>{const mayHaveSaved=!!draftId.current;resetDraft();setCreating(false);if(mayHaveSaved)launchRead();});return;}
  if(selected){requestLeave(()=>{setSelectedId(null);setSaveError('');});return;}
  requestLeave(goBack);
 };
 return <View style={s.root}><View style={s.head}>
  <MotionPressable accessibilityLabel="Go back" style={s.back} onPress={back} disabled={saving}><ArrowLeft size={22} color={C.ink}/></MotionPressable>
  <View style={{flex:1,minWidth:0}}><Text style={s.eyebrow}>FIRSTFIX</Text><Text style={s.heading}>{preview?'Review sharing':selected?'Repair brief':creating?'Prepare a repair':'Arrive ready'}</Text></View></View>
  {busy?<ActivityIndicator size="large" color={C.teal} style={{marginTop:60}}/>:
   <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
   {loadError?<View style={s.card}><Text style={s.cardTitle}>{loadError}</Text><MotionPressable accessibilityLabel="Retry loading briefs" style={s.outline} onPress={launchRead}><Text style={s.outlineText}>Try again</Text></MotionPressable></View>:
   preview&&selected?<><View style={s.card}><Text style={s.cardTitle}>Write what you want to share</Text>
    <Text style={s.meta}>Only this text will go to your device’s share sheet. Your saved notes, address, appliance details and photos are not copied. Nothing is sent until you choose how to share.</Text>
    <MotionPressable accessibilityLabel="Use a general repair message" disabled={saving||!!publicText.trim()||!trades.includes(selected.trade as Trade)} style={s.outline} onPress={()=>{const safeCategory=firstFixSafeCategory(selected.trade,selected.symptoms);setPublicText(firstFixShareStarter(selected.trade,safeCategory));}}><Text style={s.outlineText}>Use a general repair message</Text></MotionPressable>
    <Field label="Text to share" value={publicText} onChange={setPublicText} multi maxLength={1200} editable={!saving} placeholder="e.g. The kitchen tap has been dripping since Monday."/>
    <MotionPressable accessibilityLabel="Open share sheet" style={[s.primary,!publicText.trim()&&s.disabled]} disabled={!publicText.trim()||saving} onPress={async()=>{
     try{await Share.share({message:publicText.trim()});}catch{Alert.alert('Could not share','Your text is still here. Try again.');}
    }}><FileText size={18} color={C.white}/><Text style={s.primaryText}>Open share sheet</Text></MotionPressable>
   </View></>:
   !selected&&!creating?<><WorkspaceSummary kind="repair" kicker="FirstFix · repair preparation" title="Get the repair details ready." description="Record symptoms and keep photos private until you choose to share." metrics={[{value:rows.length,label:'Saved briefs'},{value:rows.reduce((n,b)=>n+b.photo_paths.length,0),label:'Saved photos'}]}/><MotionPressable accessibilityLabel="Prepare a repair brief" style={s.primary} onPress={()=>{resetDraft();setCreating(true);}}>
     <Plus size={18} color={C.white}/><Text style={s.primaryText}>Prepare a repair brief</Text></MotionPressable>
    <Text style={s.section}>Your repair briefs</Text>
    {saveError?<Text style={s.errorText} accessibilityLiveRegion="polite">{saveError}</Text>:null}
    {rows.length?rows.map(v=><MotionPressable key={v.id} accessibilityLabel={'Open repair brief '+v.title} style={s.listRow} onPress={()=>{setSelectedId(v.id);setSaveError('');}}>
      <View style={s.iconBox}><Wrench size={21} color={C.teal}/></View><View style={{flex:1,minWidth:0}}>
      <Text style={s.cardTitle}>{v.title}</Text><Text style={s.meta}>{v.trade} · {v.photo_paths.length} photos</Text></View>
      <ChevronRight size={19} color={C.teal}/></MotionPressable>):
     <View style={s.empty}><ClipboardCheck size={31} color={C.teal}/><Text style={s.meta}>No briefs yet. Start with the issue you need fixing.</Text></View>}
    </>:creating?<><View style={s.card}><Text style={s.cardTitle}>Is there a safety emergency?</Text>
      <Text style={s.meta}>FirstFix does not diagnose faults or arrange an emergency response.</Text>
      <View style={s.tradeChips}>
       <MotionPressable accessibilityLabel="Suspected gas or carbon monoxide" disabled={saving} accessibilityRole="radio" accessibilityState={{checked:hazard==='gas'}} style={[s.chip,hazard==='gas'&&s.chipOn]} onPress={()=>setHazard('gas')}><Text style={s.chipText}>Suspected gas or carbon monoxide</Text></MotionPressable>
       <MotionPressable accessibilityLabel="Fire or immediate danger" disabled={saving} accessibilityRole="radio" accessibilityState={{checked:hazard==='immediate'}} style={[s.chip,hazard==='immediate'&&s.chipOn]} onPress={()=>setHazard('immediate')}><Text style={s.chipText}>Fire or immediate danger</Text></MotionPressable>
      </View>
      {hazard?<><View style={s.warning}><ShieldAlert size={21} color={C.teal}/><Text style={s.warningText}>{firstFixEmergency[hazard].message}</Text></View>
       <MotionPressable accessibilityLabel={'Call '+dangerNumbers[hazard]} style={s.primary} onPress={()=>callForHelp(hazard)}><Phone size={18} color={C.white}/><Text style={s.primaryText}>Call {dangerNumbers[hazard]}</Text></MotionPressable>
       <MotionPressable accessibilityLabel="Return to routine repair" style={s.outline} onPress={()=>setHazard(null)}><Text style={s.outlineText}>Return to routine repair</Text></MotionPressable></>:null}
     </View>
     {!hazard?<><Text style={s.section}>Which trade?</Text>
      <Chips names={trades} value={trade} disabled={saving} choose={v=>{if(writeLock.current)return;setTrade(v as Trade);setKind('');setDirty(true);}}/>
      <View style={s.card}>
       <Text style={s.label}>Issue category (optional)</Text><Chips names={catalog[trade]} value={kind} choose={change(setKind)} disabled={saving}/>
       <Field label="Repair title" value={title} onChange={change(setTitle)} maxLength={160} editable={!saving} placeholder="e.g. Leaking radiator valve"/>
       <View style={s.extraToggle}><View style={{flex:1,minWidth:0}}><Text style={s.extraToggleTitle}>Helpful details for {trade.toLowerCase()} work</Text>{firstFixPrompts(trade).map(prompt=><Text key={prompt} style={s.extraToggleSub}>• {prompt}</Text>)}<Text style={s.extraToggleSub}>Only report what you already know or can see safely. Never recreate a fault to complete this brief.</Text></View></View>
       <Field label="What did you observe?" value={symptoms} onChange={change(setSymptoms)} multi maxLength={900} editable={!saving} placeholder="Describe what happened and what is affected. Only record what you can safely see."/>
       {safetyCue.flags.length?<View style={s.warning}><ShieldAlert size={21} color={C.teal}/><View style={{flex:1,gap:7}}><Text style={s.warningText}>Your wording mentions a possible emergency. This is a text reminder, not a diagnosis. Do not wait for Tradar if there is current danger.</Text>{safetyCue.flags.map(flag=><View key={flag}><Text style={s.meta}>{firstFixEmergency[flag].message}</Text><MotionPressable accessibilityRole="button" accessibilityLabel={'Review emergency help '+flag} onPress={()=>setHazard(flag)}><Text style={s.extraToggleTitle}>Emergency help · {firstFixEmergency[flag].number}</Text></MotionPressable></View>)}<MotionPressable accessibilityRole="checkbox" accessibilityLabel="Reviewed: not a current emergency" accessibilityState={{checked:!safetyPending}} disabled={saving} onPress={()=>{setSafetyReviewed(safetyPending?safetyCue.key:'');setSaveError('');}}><Text style={s.extraToggleTitle}>{safetyPending?'○':'✓'} I reviewed this; it is historical, resolved or unrelated, not a current emergency.</Text></MotionPressable><Text style={s.meta}>This choice is not a safety assessment. If you are unsure, seek emergency help first.</Text></View></View>:null}
       <Field label="Room or area (optional)" value={where} onChange={change(setWhere)} maxLength={100} editable={!saving} placeholder="e.g. Upstairs bathroom"/>
       <Text style={s.label}>When did it start?</Text><Chips names={appearances} value={started} choose={change(setStarted)} disabled={saving}/>
       <Text style={s.label}>How often does it happen?</Text><Chips names={patterns} value={pattern} choose={change(setPattern)} disabled={saving}/>
       <MotionPressable style={s.extraToggle} onPress={()=>setShowMoreDetails(v=>!v)} accessibilityRole="button"
         accessibilityLabel="Add helpful optional details" accessibilityState={{expanded:showMoreDetails}}>
        <View style={{flex:1,minWidth:0}}><Text style={s.extraToggleTitle}>Add private details</Text><Text style={s.extraToggleSub}>Appliance model and site information</Text></View>
        <ChevronRight size={18} color={C.teal} style={showMoreDetails?{transform:[{rotate:'90deg'}]}:undefined}/>
       </MotionPressable>
       {showMoreDetails?<View>
        <Field label="Appliance make / model (optional)" value={model} onChange={change(setModel)} maxLength={160} editable={!saving} placeholder="Only if already known"/>
        <Field label="Private access or site notes (optional)" value={access} onChange={change(setAccess)} multi maxLength={600} editable={!saving} placeholder="e.g. Parking restrictions. Do not add door codes."/>
       </View>:null}
       <Text style={s.meta}>The brief is private. Save it before adding photos. Do not include passwords, access codes or payment details.</Text>
      </View>
      {saveError?<Text style={s.errorText} accessibilityLiveRegion="polite">{saveError}</Text>:null}
      <MotionPressable accessibilityLabel="Save repair brief" disabled={saving} style={s.primary} onPress={save}>
       {saving?<ActivityIndicator color={C.white}/>:<><FileText size={19} color={C.white}/><Text style={s.primaryText}>Save repair brief</Text></>}</MotionPressable></>:null}
    </>:selected?<><View style={s.hero}><Text style={s.overline}>PRIVATE REPAIR BRIEF</Text>
      <Text style={s.heroTitle}>{selected.title}</Text><Text style={s.heroText}>{selected.trade} · Not sent to anyone</Text></View>
     <View style={s.card}><Text style={s.cardTitle}>What you observed</Text><Text style={s.body}>{selected.symptoms}</Text>
      {selected.appliance_model?<><Text style={s.cardTitle}>Make / model</Text><Text style={s.body}>{selected.appliance_model}</Text></>:null}
      {selected.access_notes?<><Text style={s.cardTitle}>Private access notes</Text><Text style={s.body}>{selected.access_notes}</Text></>:null}</View>
     <View style={s.card}><Text style={s.cardTitle}>Your photos · {selected.photo_paths.length}/3</Text>
      <Text style={s.meta}>Images stay private to your account. Only take photos if it is safe to do so.</Text>
      <View style={s.photoGrid}>{selected.photo_paths.map((path,index)=><View key={path} style={s.photo}>
        {photoUrls[path]?<Image accessibilityLabel={'Repair photo '+(index+1)} source={{uri:photoUrls[path]}} style={s.photoImage}/>:<Camera size={25} color={C.muted}/>}
        <MotionPressable accessibilityLabel={'Remove repair photo '+(index+1)} onPress={()=>removePhoto(path)} disabled={saving} style={s.photoDelete}>
         <Trash2 size={15} color={C.coralDark}/></MotionPressable></View>)}</View>
      {selected.photo_paths.length<3?<MotionPressable accessibilityLabel="Add a photo" disabled={saving} style={s.outline} onPress={uploadPhoto}>
       {saving?<ActivityIndicator color={C.teal}/>:<><Camera size={18} color={C.teal}/><Text style={s.outlineText}>Add a photo</Text></>}</MotionPressable>:null}
     </View>
     <MotionPressable accessibilityLabel="Find a trade on the map" onPress={()=>startMap(selected)} disabled={saving||!trades.includes(selected.trade as Trade)}
      style={s.primary}><MapPin size={18} color={C.white}/><Text style={s.primaryText}>Find a trade on the map</Text></MotionPressable>
     <Text style={s.intro}>Opens the map with the selected repair category, not this brief. It does not contact anyone, send a job request or book work.</Text>
     <MotionPressable accessibilityLabel="Write text to share" onPress={()=>{setPublicText('');setPreview(true);}} disabled={saving} style={s.outline}>
       <FileText size={18} color={C.teal}/><Text style={s.outlineText}>Write text to share</Text></MotionPressable>
     {saveError?<><Text style={s.errorText} accessibilityLiveRegion="polite">{saveError}</Text><MotionPressable accessibilityLabel="Refresh repair brief" style={s.outline} disabled={saving} onPress={launchRead}><Text style={s.outlineText}>Refresh brief</Text></MotionPressable></>:null}
     <MotionPressable accessibilityLabel="Delete repair brief" style={s.delete} disabled={saving} onPress={()=>deleteBrief(selected)}><Trash2 size={16} color={C.coralDark}/><Text style={s.deleteText}>Delete brief</Text></MotionPressable>
    </>:null}
   </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},
 extraToggle:{flexDirection:'row',alignItems:'center',padding:13,gap:10,backgroundColor:C.tealTint,borderRadius:15,marginBottom:14},
 extraToggleTitle:{fontSize:13,fontWeight:'600',color:C.teal},
 extraToggleSub:{fontSize:11,lineHeight:17,color:C.muted,marginTop:4},head:{flexDirection:'row',alignItems:'center',padding:18,...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},heading:{color:C.ink,marginTop:4,...toolInterface.title},
 page:{padding:19,paddingBottom:45,...toolInterface.content},hero:{backgroundColor:C.darkTeal,padding:22,gap:10,...toolInterface.hero},
 overline:{color:'#C4E4DD',...toolInterface.kicker},
 heroTitle:{fontSize:22,color:'#FFFFFF',fontWeight:'600',lineHeight:29},
 heroText:{fontSize:12,color:'#D3E5E0',lineHeight:20},
 section:{color:C.ink,marginTop:24,marginBottom:12,...toolInterface.section},
 primary:{paddingHorizontal:15,marginTop:17,backgroundColor:C.darkTeal,
  flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9,...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 tradeChips:{flexDirection:'row',flexWrap:'wrap',gap:7,marginVertical:10},
 chip:{minHeight:44,justifyContent:'center',paddingHorizontal:13,paddingVertical:10,borderRadius:18,borderWidth:1,borderColor:C.line,backgroundColor:'#FFFFFF'},
 chipOn:{backgroundColor:C.tealTint,borderColor:C.teal},
 chipText:{fontSize:12,fontWeight:'500',color:C.muted},chipTextOn:{color:C.teal},
 intro:{fontSize:12,lineHeight:19,color:C.muted,marginBottom:13},
 card:{backgroundColor:'#FFFFFF',padding:18,marginTop:13,...theme.shadow,...toolInterface.panel},
 field:{marginBottom:15},label:{color:C.ink,marginBottom:7,...toolInterface.label},
 input:{color:C.ink,...toolInterface.input},
 cardTitle:{color:C.ink,marginBottom:9,...toolInterface.section},meta:{fontSize:12,color:C.muted,lineHeight:19,marginTop:4},
 body:{fontSize:13,lineHeight:20,color:C.ink,marginBottom:15},
 listRow:{padding:15,backgroundColor:'#FFFFFF',borderRadius:21,marginBottom:10,flexDirection:'row',alignItems:'center',gap:12,...theme.shadow},
 iconBox:{width:43,height:43,backgroundColor:C.tealTint,borderRadius:14,alignItems:'center',justifyContent:'center'},
 empty:{backgroundColor:'#FFFFFF',padding:25,alignItems:'center',gap:9,...toolInterface.panel},
 warning:{marginTop:13,padding:15,backgroundColor:C.tealTint,borderRadius:17,flexDirection:'row',gap:10,alignItems:'flex-start'},
 warningText:{fontSize:11,color:C.teal,lineHeight:18,flex:1},
 photoGrid:{flexDirection:'row',flexWrap:'wrap',gap:10,marginTop:15},
 photo:{width:88,height:88,borderRadius:13,backgroundColor:'#EEF3F1',overflow:'hidden',alignItems:'center',justifyContent:'center'},
 photoImage:{width:88,height:88},photoDelete:{position:'absolute',right:0,top:0,backgroundColor:'#FFFFFF',padding:7,borderBottomLeftRadius:10},
 outline:{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',
  backgroundColor:C.tealTint,marginTop:11,...toolInterface.secondary},
 outlineText:{fontSize:12,fontWeight:'600',color:C.teal},disabled:{opacity:.5},errorText:{color:C.coralDark,fontSize:13,lineHeight:20,marginVertical:12},
 delete:{padding:15,alignSelf:'center',flexDirection:'row',gap:8,alignItems:'center',marginTop:12},
 deleteText:{color:C.coralDark,fontWeight:'600',fontSize:12}
});
