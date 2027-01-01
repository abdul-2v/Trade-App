import {toolInterface} from './ToolInterface';
import {WorkspaceSummary} from './ToolWorkspaceSummary';
import {ModalSafeArea} from './PhoneLayout';
import {useSwipeActions} from './SwipeNavigation';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Modal,Pressable,ScrollView,Share,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {ArrowLeft,Bookmark,Check,CheckCheck,ChevronRight,Coins,FileText,Layers,MapPin,Package,Plus,Share2,ShoppingCart,Sparkles,Store,Trash2,Wrench,X} from 'lucide-react-native';

import {supabase} from './lib/supabase';
import {theme} from './theme';
import {DocumentPresetBar} from './SavedWorkLibrary';
import {jobTypes,starterFor,quoteItems,cleanItems,summarize,knownPrice,parseMaterialQuantity,materialLinePence,packPurchasePlan,materialGroups,priorMaterials,createMaterialMutationGate,nextMaterialRevision,shoppingChecklist,makeMaterialCreateAttempts,confirmMaterialCreate,type MaterialItem} from './lib/smartMaterials.mjs';
import {parseProfitPence} from './lib/nativeProfitTools.mjs';
import {watchWorkspace} from './lib/workspaceSync';
const C=theme.colors;
type Item=MaterialItem;
type SourceQuote={id:string;title:string;customer_address:string|null;items:unknown[];quote_no:number};
const makeId=()=>Date.now()+'-'+Math.random().toString(36).slice(2);
type SourceJob={id:string;trade:string|null;issue:string|null;location_label:string|null;status:string};
type Kit={source_quote_id?:string|null;id:string;tradesperson_id:string;name:string;job_address:string|null;items:Item[];created_at:string;updated_at:string};
const pounds=(n:number)=>'£'+Number(n||0).toFixed(2);
function Field({label,value,set,placeholder}:{label:string;value:string;set:(v:string)=>void;placeholder?:string}){
 return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={set}
 placeholder={placeholder} placeholderTextColor="#8D9C9C" style={s.input}/></View>;
}
export default function TradeMaterialsScreen({goBack,openMerchants,openProfit,initialKitId,jobTitle}:{
 goBack:()=>void;openMerchants:()=>void;openProfit:()=>void;initialKitId?:string|null;jobTitle?:string;
}){
 const [uid,setUid]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [kits,setKits]=useState<Kit[]>([]),[selectedId,setSelectedId]=useState<string|null>(initialKitId||null);
 const [creating,setCreating]=useState(true),[adding,setAdding]=useState(false);
 const {width,fontScale}=useWindowDimensions();
 const wide=width>=370&&fontScale<=1.15;
 const [notice,setNotice]=useState('');
 const [sourceError,setSourceError]=useState('');
 const [sourceLoading,setSourceLoading]=useState(false);
 const [setupOpen,setSetupOpen]=useState(false);
 const [sourceLabel,setSourceLabel]=useState('');
 const projectRef=useRef<React.ElementRef<typeof TextInput>>(null);
 const gate=useRef(createMaterialMutationGate()).current;
 const quoteSource=useRef<string|null>(null);
 const createAttempts=useRef(makeMaterialCreateAttempts()).current;
 const sourceRequest=useRef(0);
 const [showJobAddress,setShowJobAddress]=useState(true);
 const [showPartExtras,setShowPartExtras]=useState(false);
 const [project,setProject]=useState((jobTitle||'').slice(0,120)),[address,setAddress]=useState('');
 const [starterItems,setStarterItems]=useState<Item[]>([]);
 const [sources,setSources]=useState<SourceQuote[]>([]);
 const [jobs,setJobs]=useState<SourceJob[]>([]);
 const [sourceMode,setSourceMode]=useState<'job'|'quote'|'booking'|null>(null);
 const [editing,setEditing]=useState<string|null>(null);
 const editRevision=useRef<string|null>(null);
 const scroll=useRef<React.ElementRef<typeof ScrollView>>(null);
 const [filter,setFilter]=useState<'all'|'needed'|'review'>('all');
 const [part,setPart]=useState(''),[qty,setQty]=useState('1'),[unit,setUnit]=useState('each'),[cost,setCost]=useState(''),[merchant,setMerchant]=useState('');
 const [busyId,setBusyId]=useState<string|null>(null);
 const [packOpen,setPackOpen]=useState(false),[packSize,setPackSize]=useState(''),[packWaste,setPackWaste]=useState('0'),[packCost,setPackCost]=useState('');
 const packPlan=packPurchasePlan(qty,packSize,packWaste,packCost);
 const resetPack=()=>{setPackOpen(false);setPackSize('');setPackWaste('0');setPackCost('');};
 const selected=kits.find(k=>k.id===selectedId)||null;
 const selectedProgress=selected?summarize(selected.items):null;
 const visibleGroups=materialGroups((selected?.items||[]).filter(i=>filter==='all'||(filter==='needed'?!i.done:!knownPrice(i)||i.quantity_confirmed===false)));
 const total=(items:Item[])=>summarize(items).total;
 const remaining=(items:Item[])=>summarize(items).remaining;
 const past=useMemo(()=>priorMaterials(kits.filter(k=>k.id!==selectedId),part),[kits,selectedId,part]);
 useEffect(()=>{let alive=true;(async()=>{
  const {data:a}=await supabase.auth.getUser();const id=a.user?.id;if(!id||!alive){if(alive)setLoading(false);return;}
  setUid(id);const {data,error}=await supabase.from('trade_material_kits').select('*').eq('tradesperson_id',id).order('created_at',{ascending:false}).limit(100);
  if(!alive)return;if(error)Alert.alert('Could not load materials',error.message);
  setKits((data||[]) as Kit[]);setLoading(false);
 })().catch(e=>{if(alive){Alert.alert('Materials error',String(e));setLoading(false)}});return()=>{alive=false};},[]);
 useEffect(()=>{if(!uid)return;return watchWorkspace(uid,async(active)=>{const token=gate.snapshot();const [k,q]=await Promise.all([supabase.from('trade_material_kits').select('*').eq('tradesperson_id',uid).order('updated_at',{ascending:false}).limit(100),supabase.from('trade_quotes').select('id,title,customer_address,items,quote_no').eq('tradesperson_id',uid).order('created_at',{ascending:false}).limit(50)]);if(!active())return;if(!k.error&&gate.canRefresh(token))setKits((k.data||[]) as Kit[]);if(!q.error)setSources((q.data||[]) as SourceQuote[]);});},[uid,gate]);
 const materialsSetup=selected?{name:selected.name,job_address:selected.job_address||'',items:selected.items}:
  {name:project,job_address:address,items:starterItems};
 const applyMaterialsSetup=(payload:any)=>{
  if(!payload||typeof payload!=='object')return;
  const source=Array.isArray(payload.items)?payload.items.slice(0,150):[];
  const rehydrated:Item[]=source.map((item:any,index:number)=>({
   id:'preset-'+Date.now()+'-'+index,name:String(item.name||'').trim().slice(0,300),
   qty:Math.max(.01,Number(item.qty)||1),unit:String(item.unit||'each').slice(0,30),
   unit_cost:Math.max(0,Number(item.unit_cost)||0),merchant:String(item.merchant||'').slice(0,150),done:false,price_known:knownPrice(item),quantity_confirmed:false
  })).filter((item:Item)=>item.name);
  setProject(String(payload.name||'').slice(0,120));setAddress(String(payload.job_address||'').slice(0,400));
  quoteSource.current=null;setStarterItems(rehydrated);setSourceLabel('Saved setup');setSetupOpen(false);setShowJobAddress(true);setSourceMode(null);setSelectedId(null);setCreating(true);setAdding(false);
 };
 const create=async()=>{
  if(gate.isBusy())return;
  setNotice('');
  if(!project.trim()){setNotice('Enter a job or project name first.');projectRef.current?.focus();return;}
  if(!uid){setNotice('Your account is not ready. Reconnect or sign in, then try again.');return;}
  let items:Item[];try{items=cleanItems(starterItems)}catch(e:any){Alert.alert('Check materials',e.message);return;}
  const sourceQuoteId=quoteSource.current;
  await gate.run(async()=>{setSaving(true);
   const draft={tradesperson_id:uid,name:project.trim(),job_address:address.trim()||null,items,...(sourceQuoteId?{source_quote_id:sourceQuoteId}:{})};
   const {attempt,checkFirst}=createAttempts.prepare(draft);
   const openCreated=(row:Kit)=>{
    createAttempts.forget(attempt);
    setKits(old=>[row,...old.filter(k=>k.id!==row.id)]);openKit(row);
    setProject('');setAddress('');quoteSource.current=null;setStarterItems([]);setSourceLabel('');setSourceMode(null);
   };
   try{
    const data=await confirmMaterialCreate<Kit>({attempt,checkFirst,
     write:()=>supabase.from('trade_material_kits').insert(attempt).select('*').single(),
     verify:()=>supabase.from('trade_material_kits').select('*').eq('id',attempt.id).eq('tradesperson_id',uid).maybeSingle(),
    });
    openCreated(data);
   }catch(e:any){
    if(e?.code==='23505'&&sourceQuoteId){
     // A different draft may already be linked to the quote. The independent
     // one-list-per-quote rule still deliberately opens that quote's list.
     try{
      const {data:existing,error}=await supabase.from('trade_material_kits').select('*')
       .eq('tradesperson_id',uid).eq('source_quote_id',sourceQuoteId).maybeSingle();
      if(!error&&existing){openCreated(existing as Kit);return;}
     }catch{/* The next attempt can safely recheck the same draft. */}
    }
    setNotice('Could not confirm this list. Retry Build smart list without editing to check the same draft. '+(e?.message||''));
   }finally{setSaving(false);}
  });
 };
 const updateItems=async(kit:Kit,items:Item[])=>{
  if(!uid||gate.isBusy())return false;
  let clean:Item[];try{clean=cleanItems(items)}catch(e:any){Alert.alert('Check materials',e.message);return false;}
  return gate.run(async()=>{
   setBusyId(kit.id);
   try{
    const {data,error}=await supabase.from('trade_material_kits').update({items:clean,updated_at:nextMaterialRevision(kit.updated_at)})
     .eq('id',kit.id).eq('tradesperson_id',uid).eq('updated_at',kit.updated_at).select('*').maybeSingle();
    if(error)throw error;
    if(!data){
     const {data:current,error:refreshError}=await supabase.from('trade_material_kits').select('*')
      .eq('id',kit.id).eq('tradesperson_id',uid).maybeSingle();
     if(refreshError)throw refreshError;
     setKits(old=>current?old.map(k=>k.id===kit.id?current as Kit:k):old.filter(k=>k.id!==kit.id));
     Alert.alert('List changed',current?'The latest version is loaded. Review it before trying again.':'This list is no longer available.');
     return false;
    }
    setKits(old=>old.map(k=>k.id===kit.id?data as Kit:k));return true;
   }catch(e:any){Alert.alert('Could not save materials',e?.message||'Reconnect and try again.');return false;}
   finally{setBusyId(null);}
  });
 };
 const addPart=async()=>{
  if(!selected||busyId)return;
  if(editing&&editRevision.current!==selected.updated_at){Alert.alert('List changed','The list changed on another device. Reopen this material to edit the latest version.');return;}
  if(!part.trim()||parseMaterialQuantity(qty)===null
    ||(cost.trim()!==''&&(parseProfitPence(cost)===null))){
   Alert.alert('Check item','Enter a part name, a positive quantity and a valid estimated unit price.');return;
  }
  const item:Item={id:editing||makeId(),name:part.trim(),qty:parseMaterialQuantity(qty)!,
   unit,unit_cost:cost.trim()?(parseProfitPence(cost)??0)/100:0,merchant:merchant.trim(),done:editing?!!selected.items.find(i=>i.id===editing)?.done:false,price_known:cost.trim()!=='',quantity_confirmed:true};
  if(!editing&&selected.items.length>=150){Alert.alert('List limit','Use a separate list for more than 150 materials.');return;}
  if(await updateItems(selected,editing?selected.items.map(i=>i.id===editing?item:i):[...selected.items,item])){
   setPart('');setQty('1');setCost('');setMerchant('');setUnit('each');resetPack();setAdding(false);setEditing(null);
  }
 };
 const remove=(kit:Kit)=>Alert.alert('Delete materials list?',kit.name,[{text:'Cancel',style:'cancel'},
  {text:'Delete',style:'destructive',onPress:()=>void gate.run(async()=>{
   setBusyId(kit.id);
   try{
    const {data,error}=await supabase.from('trade_material_kits').delete().eq('id',kit.id).eq('tradesperson_id',uid)
     .eq('updated_at',kit.updated_at).select('id').maybeSingle();
    if(error)throw error;
    if(!data){Alert.alert('List changed','Reopen the latest materials list before deleting.');return false;}
    setKits(old=>old.filter(k=>k.id!==kit.id));setSelectedId(null);return true;
   }catch(e:any){Alert.alert('Could not delete',e?.message||'Reconnect and try again.');return false;}
   finally{setBusyId(null);}
  })}]);
 const share=async(kit:Kit)=>{
  const text=[kit.name,kit.job_address||'', 'MATERIALS CHECKLIST',...kit.items.map(i=>
   (i.done?'✓ ':'□ ')+i.qty+' '+i.unit+' '+i.name+(i.quantity_confirmed===false?' (confirm quantity)':'')+(i.merchant?' · '+i.merchant:'')
  )].filter(Boolean).join('\n');
  try{await Share.share({message:text})}catch(e){Alert.alert('Could not share list',String(e))}
 };
 const openNew=()=>{if(gate.isBusy())return;setCreating(true);setSelectedId(null);setNotice('');scroll.current?.scrollTo({y:0,animated:false});projectRef.current?.focus();};
 const closeSource=()=>{sourceRequest.current++;setSourceMode(null);setSetupOpen(false);};
 const openSource=async(mode:'job'|'quote'|'booking')=>{
  const request=++sourceRequest.current;
  setSourceMode(mode);setSourceError('');setSourceLoading(mode!=='job');
  if(mode==='job')return;
  try{
   if(!uid)throw Error('Sign in to load your '+(mode==='quote'?'quotes.':'jobs.'));
   if(mode==='booking'){
    const {data,error}=await supabase.from('jobs').select('id,trade,issue,location_label,status')
     .eq('accepted_tradesperson_id',uid).in('status',['accepted','in_progress','completed'])
     .order('created_at',{ascending:false}).limit(50);
    if(error)throw error;
    if(request===sourceRequest.current)setJobs((data||[]) as SourceJob[]);
   }else{
    const {data,error}=await supabase.from('trade_quotes').select('id,title,customer_address,items,quote_no')
     .eq('tradesperson_id',uid).order('created_at',{ascending:false}).limit(50);
    if(error)throw error;
    if(request===sourceRequest.current)setSources((data||[]) as SourceQuote[]);
   }
  }catch(e:any){if(request===sourceRequest.current)setSourceError(e?.message||'Unable to load sources.');}
  finally{if(request===sourceRequest.current)setSourceLoading(false);}
 };
 const useQuote=(q:SourceQuote)=>{
  const existing=kits.find(k=>k.source_quote_id===q.id);
  if(existing){closeSource();openKit(existing);return;}
  let items:Item[];try{items=quoteItems(q,makeId);}catch(e:any){setSourceError(e?.message||'Check quote materials first.');return;}
  if(!items.length){setSourceError('No valid material lines on this quote.');return;}
  quoteSource.current=q.id;setStarterItems(items);setProject(q.title||'Quote materials');setAddress(q.customer_address||'');
  setSourceLabel('Quote '+q.quote_no);closeSource();setNotice('');
 };
 const useJob=(job:SourceJob)=>{
  quoteSource.current=null;
  setProject((job.issue||job.trade||'Job materials').slice(0,120));
  setAddress((job.location_label||'').slice(0,400));setStarterItems([]);setSourceLabel('');closeSource();setNotice('');
 };
 const shareShopping=async(supplier?:string)=>{
  if(!selected)return;
  const message=shoppingChecklist(selected.items,supplier);
  if(!message)return;
  try{await Share.share({message});}catch(e){Alert.alert('Could not share shopping list',String(e));}
 };
 const useStarter=(id:string)=>{const job=jobTypes.find(t=>t.id===id);if(!job)return;quoteSource.current=null;setStarterItems(starterFor(id,makeId));setSourceLabel(job.label);if(!project.trim())setProject(job.label);setSourceMode(null);setNotice('');setCreating(true);};
 const openKit=(kit:Kit)=>{setSelectedId(kit.id);setEditing(null);setAdding(false);setCreating(false);setFilter('all');scroll.current?.scrollTo({y:0,animated:false});};
 const topSummary=useMemo(()=>({lists:kits.filter(k=>!k.items.length||k.items.some(i=>!i.done)).length,items:kits.reduce((n,k)=>n+k.items.filter(i=>!i.done).length,0),...summarize(kits.flatMap(k=>k.items))}),[kits]);
 useSwipeActions(saving||busyId?{}:{
  back:()=>{if(sourceMode||setupOpen){closeSource();return;}
   if(adding){if(part.trim())Alert.alert('Leave material editor?','Unsaved changes may be lost.',[{text:'Keep editing',style:'cancel'},{text:'Leave',style:'destructive',onPress:()=>{setAdding(false);setEditing(null)}}]);else{setAdding(false);setEditing(null);}return;}
   if(selected){setSelectedId(null);setAdding(false);setCreating(true);return;}
   if(project.trim()||starterItems.length||address.trim())Alert.alert('Leave materials planner?','The new list has not been saved.',[{text:'Keep editing',style:'cancel'},{text:'Leave',style:'destructive',onPress:goBack}]);else goBack();}
 },20);
 return <View style={s.root}>
  <View style={s.header}><Pressable style={s.back} onPress={selected?()=>{setSelectedId(null);setAdding(false);setCreating(true)}:goBack} accessibilityRole="button" accessibilityLabel="Back"><ArrowLeft size={21} color={C.ink}/></Pressable>
   <View style={{flex:1,minWidth:0}}><Text style={s.eyebrow}>BUSINESS TOOLS</Text><Text style={s.title}>{selected?'Job materials':'Materials planner'}</Text></View>
   {!selected&&<Pressable onPress={openNew} style={s.new} accessibilityRole="button"><Plus size={17} color="#FFFFFF"/><Text style={s.newText}>New list</Text></Pressable>}
  </View>
  {loading?<ActivityIndicator size="large" color={C.teal} style={{marginTop:30}}/>:
  <ScrollView ref={scroll} automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="always" showsVerticalScrollIndicator={false}>
  {!selected?<>
   <WorkspaceSummary kind="materials" kicker="Materials · job preparation" title="Everything ready for the job." description="Build lists, price supplies and track what still needs buying." metrics={[{value:topSummary.lists,label:'Active lists'},{value:topSummary.items,label:'To buy'},{value:pounds(topSummary.total),label:'Priced estimate'}]}/>
   {topSummary.unknown>0&&<Text style={s.small}>{topSummary.unknown} unpriced items excluded from estimates.</Text>}
   <View style={s.card}>
    <View style={s.cardHead}><View style={s.listIcon}><Sparkles size={22} color={C.teal}/></View><View style={{flex:1,minWidth:0}}><Text style={s.cardTitle}>Build a smart materials list</Text><Text style={s.cardSub}>Create a tailored list from a job type, quote or saved setup.</Text></View></View>
    <View style={[s.two,!wide&&{flexDirection:'column'}]}>
     <View style={{flex:1,minWidth:0}}><Text style={s.label}>Job / project name *</Text><TextInput ref={projectRef} value={project} onChangeText={v=>{setProject(v);setNotice('')}} maxLength={120} placeholder="e.g. Radiator installation" placeholderTextColor="#819492" style={s.input}/></View>
     <View style={{flex:1,minWidth:0}}><Text style={s.label}>Job address (optional)</Text><TextInput value={address} onChangeText={setAddress} maxLength={400} placeholder="e.g. LE1 1AA" placeholderTextColor="#819492" style={s.input}/></View>
    </View>
    <View style={s.sourceChips}>{[{Icon:MapPin,label:'From my jobs',onPress:()=>void openSource('booking')},{Icon:Wrench,label:'From job type',onPress:()=>void openSource('job')},{Icon:FileText,label:'From quote',onPress:()=>void openSource('quote')},{Icon:Bookmark,label:'From saved setup',onPress:()=>setSetupOpen(true)}].map(({Icon,label,onPress})=><Pressable key={label} accessibilityRole="button" onPress={onPress} style={({pressed})=>[s.sourceChip,pressed&&{opacity:.65}]}><Icon size={16} color={C.teal}/><Text style={s.sourceText}>{label}</Text></Pressable>)}</View>
    {starterItems.length>0&&<View style={s.selection}><Text style={s.sourceText}>{sourceLabel||'Selected materials'} · {starterItems.length} items</Text><Text style={s.small}>Confirm quantities and purchase prices before ordering.</Text><Pressable accessibilityRole="button" onPress={()=>{quoteSource.current=null;setStarterItems([]);setSourceLabel('')}}><Text style={s.link}>Clear selection</Text></Pressable></View>}
    {!!notice&&<Text accessibilityRole="alert" style={s.error}>{notice}</Text>}
    <Pressable accessibilityRole="button" onPress={()=>void create()} disabled={saving} style={({pressed})=>[s.primary,pressed&&{opacity:.8},saving&&{opacity:.65}]}>{saving?<ActivityIndicator color="#FFFFFF"/>:<><Text style={s.primaryText}>Build smart list</Text><Sparkles size={18} color="#FFFFFF"/></>}</Pressable>
   </View>
   {kits.length?kits.map(kit=>{const summary=summarize(kit.items);return <Pressable key={kit.id} accessibilityRole="button" accessibilityLabel={'Open '+kit.name} style={s.jobCard} onPress={()=>openKit(kit)}>
    <View style={s.cardHead}><View style={s.listIcon}><Package size={22} color={C.teal}/></View><View style={{flex:1,minWidth:0}}><Text style={s.listTitle}>{kit.name}</Text><Text style={s.cardSub}>Materials list{kit.job_address?' · '+kit.job_address:''}</Text></View><ChevronRight size={19} color={C.teal}/></View>
    <View style={s.totalRow}><Text style={s.label}>{summary.ready} of {summary.count} items ready</Text><Text style={s.label}>{summary.percent}%</Text></View><View style={s.progress}><View style={[s.progressFill,{width:(summary.percent+'%') as `${number}%`}]}/></View>
    {materialGroups(kit.items).map(group=><View key={group.name} style={s.groupRow}><Text style={s.groupLabel}>{group.name}</Text><Text style={s.small}>{group.ready}/{group.count} ready</Text></View>)}
    <View style={s.totalRow}><Text style={s.totalLabel}>Priced subtotal</Text><Text style={s.totalValue}>{pounds(summary.total)}</Text></View>
    {!!(summary.unknown||summary.unconfirmed)&&<Text style={s.small}>{summary.unknown} unpriced · {summary.unconfirmed} quantities to check</Text>}
   </Pressable>}):<View style={s.jobCard}><View style={s.cardHead}><View style={s.listIcon}><Package size={22} color={C.teal}/></View><View style={{flex:1,minWidth:0}}><Text style={s.listTitle}>Your job lists</Text><Text style={s.cardSub}>No lists yet. Build one above to see grouped materials, costs and progress.</Text></View></View><Pressable accessibilityRole="button" onPress={openNew} style={s.inlineAction}><Plus size={16} color={C.teal}/><Text style={s.link}>Create first list</Text></Pressable></View>}
   <View style={s.card}><View style={s.cardHead}><View style={s.listIcon}><Store size={22} color={C.teal}/></View><View style={{flex:1,minWidth:0}}><Text style={s.listTitle}>Nearby merchants</Text><Text style={s.cardSub}>Find local suppliers on the live merchant map. Check current prices and stock with the merchant.</Text></View></View><Pressable accessibilityRole="button" style={s.inlineAction} onPress={openMerchants}><MapPin size={17} color={C.teal}/><Text style={[s.link,{flex:1}]}>Open nearby merchants</Text><ChevronRight size={18} color={C.teal}/></Pressable></View>
   <View style={s.card}><View style={s.cardHead}><View style={s.listIcon}><Bookmark size={22} color={C.teal}/></View><View style={{flex:1,minWidth:0}}><Text style={s.listTitle}>Reusable setups</Text><Text style={s.cardSub}>Start from common jobs or your own saved materials.</Text></View></View><View style={s.sourceChips}>{jobTypes.slice(0,3).map(t=><Pressable key={t.id} accessibilityRole="button" onPress={()=>{useStarter(t.id);scroll.current?.scrollTo({y:0,animated:true})}} style={s.sourceChip}><Text style={s.sourceText}>{t.label}</Text></Pressable>)}<Pressable accessibilityRole="button" onPress={()=>void openSource('job')} style={s.sourceChip}><Text style={s.sourceText}>+ {jobTypes.length-3} more</Text></Pressable></View><Pressable accessibilityRole="button" onPress={()=>setSetupOpen(true)} style={s.inlineAction}><Bookmark size={17} color={C.teal}/><Text style={s.link}>My saved setups</Text></Pressable></View>
  </>:<>
   <DocumentPresetBar ownerId={uid} scope="document" documentKind="material-kit"
     snapshot={materialsSetup} onApply={applyMaterialsSetup}/>
   <View style={s.hero}><Text style={s.heroSmall}>JOB MATERIALS</Text><Text style={s.heroTitle}>{selected.name}</Text>
    {selected.job_address?<Text style={s.heroAddress}>{selected.job_address}</Text>:null}
    <View style={s.heroRow}><View><Text style={s.heroMetric}>{selectedProgress?.ready||0}/{selected.items.length}</Text><Text style={s.heroLabel}>Ready to go</Text></View>
     <View><Text style={s.heroMetric}>{pounds(remaining(selected.items))}</Text><Text style={s.heroLabel}>Known cost to buy</Text></View></View>
    {selectedProgress?.unpricedRemaining?<Text style={s.heroLabel}>{selectedProgress.unpricedRemaining} remaining lines need quantity or price confirmation.</Text>:null}{selectedProgress?.count?<View accessible accessibilityRole="progressbar" accessibilityLabel="Materials ready"
     accessibilityValue={{min:0,max:selectedProgress.count,now:selectedProgress.ready}} style={s.heroProgress}>
      <View style={[s.heroProgressFill,{width:(selectedProgress.percent+'%') as `${number}%`}]}/>
    </View>:null}</View>
   <View style={s.actions}><Pressable onPress={()=>{setEditing(null);setPart('');setQty('1');setCost('');setMerchant('');setUnit('each');resetPack();setAdding(x=>!x)}} style={s.mainAction}>
     <Plus size={18} color="#FFFFFF"/><Text style={s.mainActionText}>Add a part</Text></Pressable>
    <Pressable onPress={()=>share(selected)} style={s.altAction}><Share2 size={18} color={C.teal}/><Text style={s.altActionText}>Share</Text></Pressable></View>
   {adding?<View style={s.card}><Text style={s.cardTitle}>{editing?'Review material':'What do you need?'}</Text>
    <Field label="Part or material *" value={part} set={setPart} placeholder="e.g. 15mm copper pipe"/>
    {past.length>0&&<><Text style={s.label}>Previously priced materials</Text>{past.map((p,i)=><Pressable key={i} style={s.sourceRow} onPress={()=>{setPart(p.name);setUnit(p.unit);setCost(String(p.unit_cost));setMerchant(p.merchant);setShowPartExtras(true);}}><Text style={s.listTitle}>{p.name}</Text><Text style={s.small}>{pounds(p.unit_cost)} / {p.unit} · previous estimate, verify current cost</Text></Pressable>)}</>}
    <Field label="Quantity" value={qty} set={setQty}/>
    <Pressable style={s.extraToggle} accessibilityRole="button" accessibilityLabel="Calculate packs and allowance" accessibilityState={{expanded:packOpen}} onPress={()=>setPackOpen(v=>!v)}><Text style={s.extraToggleText}>{packOpen?'Hide pack calculator':'Calculate packs & allowance'}</Text></Pressable>
    {packOpen?<View style={{gap:7}}><Text style={s.cardSub}>Quantity above is the measured requirement in {unit}. Enter the manufacturer's pack coverage in the same unit, and your own allowance.</Text><Field label="Coverage per pack" value={packSize} set={setPackSize}/><Field label="Extra allowance (%)" value={packWaste} set={setPackWaste}/><Field label="Price per pack (£, optional)" value={packCost} set={setPackCost}/>{packPlan?<><Text style={s.listTitle}>{packPlan.count} whole packs · {Number(packPlan.purchased.toFixed(4))} {unit} purchased</Text><Text style={s.small}>{Number(packPlan.required.toFixed(4))} required with allowance · {Number(packPlan.surplus.toFixed(4))} excess over that requirement{packPlan.total===null?'':' · '+pounds(packPlan.total)}</Text><Pressable onPress={()=>{const oldUnit=unit;setPart(v=>v.trim()+' (pack covers '+packSize+' '+oldUnit+')');setUnit('pack');setQty(String(packPlan.count));setCost(packPlan.unitPrice===null?'':String(packPlan.unitPrice));setShowPartExtras(true);resetPack();}} style={s.inlineAction} accessibilityRole="button" accessibilityLabel="Use calculated pack count"><Check size={16} color={C.teal}/><Text style={s.link}>Use calculated pack count</Text></Pressable></>:<Text style={s.small}>Enter valid coverage and allowance to calculate whole packs.</Text>}<Text style={s.small}>Estimate only: check batch matching, cuts, coverage and supplier stock. No price or waste allowance is assumed.</Text></View>:null}
    <Pressable style={s.extraToggle} onPress={()=>setShowPartExtras(v=>!v)} accessibilityRole="button"
      accessibilityLabel="Optional material price and supplier" accessibilityState={{expanded:showPartExtras}}>
      <Text style={s.extraToggleText}>+ Add price & supplier (optional)</Text></Pressable>
    {showPartExtras?<Field label="Est. unit price (£)" value={cost} set={setCost} placeholder="Optional"/>:null}
    <Text style={s.label}>Unit</Text><View style={s.units}>{Array.from(new Set(['each','metre','box','pack','roll','litre','kg','m²',unit])).map(x=>
     <Pressable key={x} onPress={()=>setUnit(x)} style={[s.unit,unit===x&&s.unitOn]}>
      <Text style={[s.unitText,unit===x&&s.unitTextOn]}>{x}</Text></Pressable>)}</View>
    {showPartExtras?<Field label="Preferred supplier (optional)" value={merchant} set={setMerchant} placeholder="e.g. Screwfix"/>:null}
    <Pressable onPress={addPart} disabled={busyId!==null} style={s.primary}>
      {busyId?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>{editing?'Save material':'Add to checklist'}</Text>}</Pressable></View>:null}
   <Text style={s.section}>Your checklist</Text><View style={s.units}>{(['all','needed','review'] as const).map(f=><Pressable key={f} onPress={()=>setFilter(f)} style={[s.unit,filter===f&&s.unitOn]}><Text style={s.unitText}>{f==='all'?'All materials':f==='needed'?'To buy':'Needs review'}</Text></Pressable>)}</View>
   {visibleGroups.length?visibleGroups.map(group=><View key={group.name}><Text style={s.label}>{group.name} · {group.ready}/{group.count} ready</Text>{group.items.some(i=>!i.done)&&<Pressable accessibilityRole="button" onPress={()=>void shareShopping(group.name)} style={s.inlineAction}><Share2 size={15} color={C.teal}/><Text style={s.link}>Share items to buy for {group.name==='Supplier not assigned'?'unassigned supplier':group.name}</Text></Pressable>}{group.items.map(item=><View style={s.itemRow} key={item.id}>
    <Pressable onPress={()=>updateItems(selected,selected.items.map(i=>i.id===item.id?{...i,done:!i.done}:i))}
      style={[s.check,item.done&&s.checkOn]} disabled={busyId!==null} accessibilityRole="checkbox"
      accessibilityState={{checked:item.done}} accessibilityLabel={'Mark '+item.name+' as '+(item.done?'needed':'bought')}>
      {item.done?<Check size={19} color="#FFFFFF"/>:null}</Pressable>
    <Pressable style={{flex:1,minWidth:0}} onPress={()=>{resetPack();setEditing(item.id);editRevision.current=selected.updated_at;setPart(item.name);setQty(String(item.qty));setUnit(item.unit);setCost(knownPrice(item)?String(item.unit_cost):'');setMerchant(item.merchant);setShowPartExtras(true);setAdding(true);scroll.current?.scrollTo({y:0,animated:true});}} accessibilityRole="button" accessibilityLabel={'Edit '+item.name}><Text style={[s.itemName,item.done&&{textDecorationLine:'line-through',color:C.muted}]}>{item.name}</Text>
      <Text style={s.itemDetail}>{item.qty} {item.unit}{item.quantity_confirmed===false?' · confirm quantity':''}{item.merchant?' · '+item.merchant:''}</Text><Text style={s.small}>Edit material</Text></Pressable>
    <Text style={[s.itemMoney,{maxWidth:'25%',textAlign:'right'}]}>{materialLinePence(item)===null?(item.quantity_confirmed===false?'Confirm qty':'Unpriced'):pounds(materialLinePence(item)!/100)}</Text>
    <Pressable onPress={()=>updateItems(selected,selected.items.filter(i=>i.id!==item.id))}
      style={{padding:8}} disabled={busyId!==null}><Trash2 size={17} color={C.coralDark}/></Pressable>
   </View>)}</View>):<View style={s.empty}><CheckCheck size={32} color={C.teal}/><Text style={s.emptyTitle}>{selected.items.length?(filter==='needed'?'Nothing left to buy':'Nothing left to review'):'Add the parts for this job'}</Text>
    <Text style={s.emptySub}>Tick parts off as you buy them so nothing gets missed.</Text></View>}
   <View style={s.totalCard}><View style={s.totalRow}><Text style={s.totalLabel}>Full list estimate</Text><Text style={s.totalValue}>{pounds(total(selected.items))}</Text></View>
    <View style={s.totalRow}><Text style={s.totalLabel}>Remaining estimate</Text><Text style={s.totalValue}>{pounds(remaining(selected.items))}</Text></View>
    <Text style={s.fine}>{summarize(selected.items).unknown} items have no price. Totals exclude them. Prices are your estimates, not live merchant quotes. Purchasing an item doesn't automatically record a business expense.</Text></View>
   {selected.items.some(i=>!i.done)&&<Pressable accessibilityRole="button" onPress={()=>void shareShopping()} style={s.mapAction}><Share2 size={19} color={C.teal}/><Text style={s.mapText}>Share shopping list by supplier</Text></Pressable>}
   <Pressable onPress={openMerchants} style={s.mapAction}><MapPin size={19} color={C.teal}/><Text style={s.mapText}>Find nearby merchants</Text><ChevronRight size={18} color={C.teal}/></Pressable>
   <Pressable onPress={openProfit} style={s.mapAction}><ShoppingCart size={19} color={C.teal}/><Text style={s.mapText}>Record actual costs in Job Profit</Text><ChevronRight size={18} color={C.teal}/></Pressable>
   <Pressable onPress={()=>remove(selected)} style={s.delete}><Trash2 size={17} color={C.coralDark}/><Text style={s.deleteText}>Delete this list</Text></Pressable>
  </>}
  </ScrollView>}
 <Modal visible={sourceMode!==null||setupOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeSource}><ModalSafeArea style={s.sheet}><View style={s.sheetHeader}><View style={{flex:1,minWidth:0}}><Text style={s.eyebrow}>MATERIALS PLANNER</Text><Text style={s.title}>{setupOpen?'Saved setups':sourceMode==='job'?'Choose a job type':sourceMode==='booking'?'Choose one of your jobs':'Import from quote'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={closeSource} style={s.back}><X size={22} color={C.ink}/></Pressable></View><ScrollView keyboardShouldPersistTaps="always" contentContainerStyle={s.page}>
 {setupOpen?<DocumentPresetBar initiallyOpen ownerId={uid} scope="document" documentKind="material-kit" snapshot={materialsSetup} onApply={applyMaterialsSetup}/>:sourceMode==='job'?jobTypes.map(t=><Pressable accessibilityRole="button" key={t.id} style={s.sourceRow} onPress={()=>useStarter(t.id)}><View style={{flex:1,minWidth:0}}><Text style={s.listTitle}>{t.label}</Text><Text style={s.cardSub}>{t.items.length} suggested items · confirm quantities</Text></View><ChevronRight size={19} color={C.teal}/></Pressable>):sourceLoading?<ActivityIndicator color={C.teal}/>:sourceError?<><Text style={s.error}>{sourceError}</Text><Pressable accessibilityRole="button" onPress={()=>void openSource(sourceMode==='booking'?'booking':'quote')} style={s.primary}><Text style={s.primaryText}>Retry</Text></Pressable></>:sourceMode==='booking'?<>{jobs.length?jobs.map(job=><Pressable accessibilityRole="button" key={job.id} style={s.sourceRow} onPress={()=>useJob(job)}><View style={{flex:1,minWidth:0}}><Text style={s.listTitle}>{job.issue||job.trade||'Job'}</Text><Text style={s.cardSub}>{job.location_label||job.status.replace('_',' ')} · copy job details to a new list</Text></View><ChevronRight size={19} color={C.teal}/></Pressable>):<Text style={s.cardSub}>No accepted, in-progress or completed jobs found. You can still create a list manually.</Text>}</>:<>{sources.filter(q=>Array.isArray(q.items)&&q.items.some(i=>i&&typeof i==='object'&&(i as {kind?:string}).kind==='material')).map(q=><Pressable accessibilityRole="button" key={q.id} style={s.sourceRow} onPress={()=>useQuote(q)}><View style={{flex:1,minWidth:0}}><Text style={s.listTitle}>{q.title}</Text><Text style={s.cardSub}>Quote {q.quote_no} · quantities only</Text></View><ChevronRight size={19} color={C.teal}/></Pressable>)}{!sources.some(q=>Array.isArray(q.items)&&q.items.some(i=>i&&typeof i==='object'&&(i as {kind?:string}).kind==='material'))&&<Text style={s.cardSub}>No saved quotes with materials yet. Add material lines to a quote first.</Text>}</>}
 </ScrollView></ModalSafeArea></Modal>
 </View>;
}
const s=StyleSheet.create({
 sourceRow:{padding:13,borderRadius:13,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:C.line,marginBottom:8,flexDirection:'row',alignItems:'center',gap:10},progress:{height:7,backgroundColor:'#D9E6E2',borderRadius:4,marginTop:0},progressFill:{height:7,backgroundColor:C.teal,borderRadius:4},
 statIcon:{width:25,height:29,borderRadius:8,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},cardHead:{flexDirection:'row',alignItems:'center',gap:9},cardSub:{fontSize:11,lineHeight:15,color:C.muted,marginTop:3},sourceChips:{flexDirection:'row',flexWrap:'wrap',gap:5},sourceChip:{flexGrow:1,flexBasis:90,minHeight:40,paddingHorizontal:7,paddingVertical:6,borderRadius:18,backgroundColor:C.tealTint,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},sourceText:{flexShrink:1,color:C.teal,fontSize:11,fontWeight:'600'},selection:{backgroundColor:C.tealTint,borderRadius:10,padding:9,gap:3},link:{color:C.teal,fontWeight:'600',fontSize:12,flexShrink:1},error:{color:C.coralDark,fontSize:12,lineHeight:18},jobCard:{backgroundColor:'#FFFFFF',borderRadius:15,borderWidth:1,borderColor:C.line,padding:12,gap:7},groupRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,borderBottomWidth:1,borderBottomColor:C.line,paddingVertical:5},groupLabel:{flex:1,minWidth:0,fontSize:12,color:C.ink,fontWeight:'500'},inlineAction:{flexDirection:'row',gap:6,alignItems:'center',paddingVertical:7,minHeight:38},sheet:{flex:1,backgroundColor:C.proBackground},sheetHeader:{flexDirection:'row',alignItems:'center',gap:10,padding:14},
 root:{flex:1,backgroundColor:C.proBackground},
 extraToggle:{paddingVertical:12,paddingHorizontal:14,borderRadius:13,backgroundColor:C.tealTint,alignSelf:'flex-start',marginBottom:12},
 extraToggleText:{fontSize:12,color:C.teal,fontWeight:'600'},header:{flexDirection:'row',alignItems:'center',paddingVertical:8,...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},title:{color:C.ink,marginTop:3,...toolInterface.title},
 new:{flexShrink:0,backgroundColor:C.darkTeal,flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:10,...toolInterface.smallAction},
 newText:{color:'#FFFFFF',fontWeight:'600',fontSize:12},page:{paddingTop:3,paddingBottom:18,gap:8,...toolInterface.content},
 explain:{color:C.muted,lineHeight:18,fontSize:12,marginBottom:0},
 statRow:{flexDirection:'row',gap:6},stat:{flex:1,minWidth:0,padding:8,backgroundColor:'#E2E8ED',borderRadius:14,borderWidth:1,borderColor:C.line,flexDirection:'row',alignItems:'center',gap:5},
 statNumber:{fontSize:14,fontWeight:'600',color:C.ink},statLabel:{color:C.muted,fontSize:10,marginTop:3},
 section:{color:C.ink,marginTop:19,marginBottom:13,...toolInterface.section},
 card:{backgroundColor:'#FFFFFF',padding:12,gap:9,...toolInterface.panel},
 cardTitle:{color:C.ink,...toolInterface.section},
 field:{marginBottom:13},label:{color:C.ink,marginBottom:4,...toolInterface.label},
 input:{color:C.ink,...toolInterface.input},
 primary:{backgroundColor:C.darkTeal,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,marginTop:3,paddingHorizontal:12,...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 listCard:{backgroundColor:'#FFFFFF',padding:17,flexDirection:'row',alignItems:'center',gap:13,marginBottom:11,...theme.shadow,...toolInterface.panel},
 listIcon:{width:34,height:34,borderRadius:10,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 listTitle:{fontSize:14,fontWeight:'600',color:C.ink},listSubtitle:{fontSize:12,color:C.muted,marginTop:5,lineHeight:17},
 small:{fontSize:11,color:C.muted,marginTop:4},empty:{backgroundColor:'#FFFFFF',padding:25,alignItems:'center',gap:10,...toolInterface.panel},
 emptyTitle:{color:C.ink,...toolInterface.section},emptySub:{textAlign:'center',color:C.muted,fontSize:12,lineHeight:19},
 mapAction:{minHeight:54,borderRadius:20,paddingHorizontal:15,marginTop:16,backgroundColor:C.tealTint,flexDirection:'row',alignItems:'center',gap:10},
 mapText:{flex:1,color:C.teal,fontWeight:'600',fontSize:13},
 hero:{backgroundColor:C.darkTeal,padding:22,marginBottom:15,...toolInterface.hero},
 heroSmall:{fontSize:10,color:'#B7D8D5',fontWeight:'500',letterSpacing:.4},
 heroProgress:{height:8,borderRadius:8,marginTop:16,backgroundColor:'#456565',overflow:'hidden'},
 heroProgressFill:{height:'100%',borderRadius:8,backgroundColor:'#BDE6D4'},
 heroTitle:{color:'#FFFFFF',fontSize:23,fontWeight:'600',marginTop:6},
 heroAddress:{fontSize:12,color:'#D3E1DF',marginTop:6},
 heroRow:{flexDirection:'row',justifyContent:'space-between',gap:20,marginTop:24},
 heroMetric:{fontSize:22,color:'#FFFFFF',fontWeight:'600'},heroLabel:{fontSize:11,color:'#B7D8D5',marginTop:4},
 actions:{flexDirection:'row',gap:10,marginBottom:8},
 mainAction:{flex:1,backgroundColor:C.darkTeal,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,...toolInterface.primary},
 mainActionText:{color:'#FFFFFF',...toolInterface.primaryText},
 altAction:{width:105,backgroundColor:C.tealTint,borderRadius:18,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
 altActionText:{color:C.teal,fontWeight:'600',fontSize:12},
 two:{flexDirection:'row',gap:9},units:{flexDirection:'row',gap:7,flexWrap:'wrap',marginBottom:14},
 unit:{paddingHorizontal:11,paddingVertical:9,borderRadius:15,borderColor:C.line,borderWidth:1},
 unitOn:{backgroundColor:C.tealTint,borderColor:C.teal},
 unitText:{fontSize:11,color:C.muted,fontWeight:'600'},unitTextOn:{color:C.teal},
 itemRow:{backgroundColor:'#FFFFFF',borderRadius:18,flexDirection:'row',alignItems:'center',gap:11,padding:13,marginBottom:9},
 check:{width:31,height:31,borderWidth:2,borderColor:'#A1BAB6',borderRadius:11,alignItems:'center',justifyContent:'center'},
 checkOn:{backgroundColor:C.teal,borderColor:C.teal},
 itemName:{fontSize:14,fontWeight:'600',color:C.ink},itemDetail:{fontSize:11,color:C.muted,marginTop:5},
 itemMoney:{fontWeight:'600',fontSize:12,color:C.ink},
 totalCard:{borderRadius:22,padding:18,backgroundColor:'#FFFFFF',marginTop:15},
 totalRow:{flexDirection:'row',justifyContent:'space-between',gap:8,paddingVertical:4},
 totalLabel:{fontSize:12,color:C.muted},totalValue:{fontSize:16,fontWeight:'600',color:C.ink},
 fine:{fontSize:10,color:C.muted,lineHeight:16,marginTop:8},
 delete:{alignSelf:'center',flexDirection:'row',alignItems:'center',gap:7,padding:15,marginTop:10},
 deleteText:{color:C.coralDark,fontSize:12,fontWeight:'600'}
});
