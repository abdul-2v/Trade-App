import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,Share,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,Check,CheckCheck,ChevronRight,MapPin,Package,Plus,Share2,ShoppingCart,Trash2} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {DocumentPresetBar} from './SavedWorkLibrary';
import {jobTypes,starterFor,quoteItems,cleanItems,summarize,knownPrice,materialGroups,priorMaterials,type MaterialItem} from './lib/smartMaterials.mjs';
import {watchWorkspace} from './lib/workspaceSync';
const C=theme.colors;
type Item=MaterialItem;
type SourceQuote={id:string;title:string;customer_address:string|null;items:unknown[];quote_no:number};
const makeId=()=>Date.now()+'-'+Math.random().toString(36).slice(2);
type Kit={id:string;tradesperson_id:string;name:string;job_address:string|null;items:Item[];created_at:string;updated_at:string};
const pounds=(n:number)=>'£'+Number(n||0).toFixed(2);
const number=(s:string)=>Number(s.replace(',','.'));
function Field({label,value,set,placeholder}:{label:string;value:string;set:(v:string)=>void;placeholder?:string}){
 return <View style={s.field}><Text style={s.label}>{label}</Text><TextInput value={value} onChangeText={set}
 placeholder={placeholder} placeholderTextColor="#8D9C9C" style={s.input}/></View>;
}
export default function TradeMaterialsScreen({goBack,openMerchants,openProfit,initialKitId}:{
 goBack:()=>void;openMerchants:()=>void;openProfit:()=>void;initialKitId?:string|null;
}){
 const [uid,setUid]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [kits,setKits]=useState<Kit[]>([]),[selectedId,setSelectedId]=useState<string|null>(initialKitId||null);
 const [creating,setCreating]=useState(true),[adding,setAdding]=useState(false);
 const [showJobAddress,setShowJobAddress]=useState(false);
 const [showPartExtras,setShowPartExtras]=useState(false);
 const [project,setProject]=useState(''),[address,setAddress]=useState('');
 const [starterItems,setStarterItems]=useState<Item[]>([]);
 const [sources,setSources]=useState<SourceQuote[]>([]);
 const [sourceMode,setSourceMode]=useState<'job'|'quote'|null>(null);
 const [editing,setEditing]=useState<string|null>(null);
 const editRevision=useRef<string|null>(null);
 const scroll=useRef<React.ElementRef<typeof ScrollView>>(null);
 const [filter,setFilter]=useState<'all'|'needed'|'review'>('all');
 const [part,setPart]=useState(''),[qty,setQty]=useState('1'),[unit,setUnit]=useState('each'),[cost,setCost]=useState(''),[merchant,setMerchant]=useState('');
 const [busyId,setBusyId]=useState<string|null>(null);
 const selected=kits.find(k=>k.id===selectedId)||null;
 const total=(items:Item[])=>summarize(items).total;
 const remaining=(items:Item[])=>summarize(items).remaining;
 const past=useMemo(()=>priorMaterials(kits.filter(k=>k.id!==selectedId),part),[kits,selectedId,part]);
 useEffect(()=>{let alive=true;(async()=>{
  const {data:a}=await supabase.auth.getUser();const id=a.user?.id;if(!id||!alive){if(alive)setLoading(false);return;}
  setUid(id);const {data,error}=await supabase.from('trade_material_kits').select('*').eq('tradesperson_id',id).order('created_at',{ascending:false}).limit(100);
  if(!alive)return;if(error)Alert.alert('Could not load materials',error.message);
  setKits((data||[]) as Kit[]);setLoading(false);
 })().catch(e=>{if(alive){Alert.alert('Materials error',String(e));setLoading(false)}});return()=>{alive=false};},[]);
 useEffect(()=>{if(!uid)return;return watchWorkspace(uid,async(active)=>{const [k,q]=await Promise.all([supabase.from('trade_material_kits').select('*').eq('tradesperson_id',uid).order('updated_at',{ascending:false}).limit(100),supabase.from('trade_quotes').select('id,title,customer_address,items,quote_no').eq('tradesperson_id',uid).order('created_at',{ascending:false}).limit(50)]);if(!active())return;if(!k.error)setKits((k.data||[]) as Kit[]);if(!q.error)setSources((q.data||[]) as SourceQuote[]);});},[uid]);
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
  setStarterItems(rehydrated);setShowJobAddress(true);setSourceMode(null);setSelectedId(null);setCreating(true);setAdding(false);
 };
 const create=async()=>{
  if(!uid||saving)return;
  if(!project.trim()){Alert.alert('Name your job','Enter a job or project name first.');return;}
  let items:Item[];try{items=cleanItems(starterItems)}catch(e:any){Alert.alert('Check materials',e.message);return;}
  setSaving(true);
  const {data,error}=await supabase.from('trade_material_kits').insert({tradesperson_id:uid,name:project.trim(),job_address:address.trim()||null,items}).select('*').single();
  setSaving(false);if(error||!data){Alert.alert('Could not create list',error?.message||'Try again.');return;}
  const row=data as Kit;setKits(old=>[row,...old]);setSelectedId(row.id);setCreating(false);setProject('');setAddress('');setStarterItems([]);
 };
 const updateItems=async(kit:Kit,items:Item[])=>{
  if(busyId)return false;let clean:Item[];try{clean=cleanItems(items)}catch(e:any){Alert.alert('Check materials',e.message);return false;}setBusyId(kit.id);
  const {data,error}=await supabase.from('trade_material_kits').update({items:clean,updated_at:new Date().toISOString()})
   .eq('id',kit.id).eq('tradesperson_id',uid).eq('updated_at',kit.updated_at).select('*').single();
  setBusyId(null);
  if(error||!data){Alert.alert('Could not save materials',error?.message||'The list may have changed. Reopen the latest version.');return false;}
  setKits(old=>old.map(k=>k.id===kit.id?data as Kit:k));return true;
 };
 const addPart=async()=>{
  if(!selected||busyId)return;
  if(editing&&editRevision.current!==selected.updated_at){Alert.alert('List changed','The list changed on another device. Reopen this material to edit the latest version.');return;}
  if(!part.trim()||!Number.isFinite(number(qty))||number(qty)<=0||number(qty)>10000
    ||(cost.trim()!==''&&(!Number.isFinite(number(cost))||number(cost)<0||number(cost)>1000000))){
   Alert.alert('Check item','Enter a part name, a positive quantity and a valid estimated unit price.');return;
  }
  const item:Item={id:editing||makeId(),name:part.trim(),qty:number(qty),
   unit,unit_cost:cost.trim()?Math.round(number(cost)*100)/100:0,merchant:merchant.trim(),done:editing?!!selected.items.find(i=>i.id===editing)?.done:false,price_known:cost.trim()!=='',quantity_confirmed:true};
  if(!editing&&selected.items.length>=150){Alert.alert('List limit','Use a separate list for more than 150 materials.');return;}
  if(await updateItems(selected,editing?selected.items.map(i=>i.id===editing?item:i):[...selected.items,item])){
   setPart('');setQty('1');setCost('');setMerchant('');setUnit('each');setAdding(false);setEditing(null);
  }
 };
 const remove=(kit:Kit)=>Alert.alert('Delete materials list?',kit.name,[{text:'Cancel',style:'cancel'},
  {text:'Delete',style:'destructive',onPress:async()=>{
   const {error}=await supabase.from('trade_material_kits').delete().eq('id',kit.id).eq('tradesperson_id',uid);
   if(error){Alert.alert('Could not delete',error.message);return;}
   setKits(old=>old.filter(k=>k.id!==kit.id));setSelectedId(null);
  }}]);
 const share=async(kit:Kit)=>{
  const text=[kit.name,kit.job_address||'', 'MATERIALS CHECKLIST',...kit.items.map(i=>
   (i.done?'✓ ':'□ ')+i.qty+' '+i.unit+' '+i.name+(i.merchant?' · '+i.merchant:'')
  )].filter(Boolean).join('\n');
  try{await Share.share({message:text})}catch(e){Alert.alert('Could not share list',String(e))}
 };
 const topSummary=useMemo(()=>({lists:kits.filter(k=>!k.items.length||k.items.some(i=>!i.done)).length,items:kits.reduce((n,k)=>n+k.items.filter(i=>!i.done).length,0),...summarize(kits.flatMap(k=>k.items))}),[kits]);
 return <View style={s.root}>
  <View style={s.header}><MotionPressable style={s.back} onPress={selected?()=>{setSelectedId(null);setAdding(false)}:goBack}>
  <ArrowLeft size={23} color={C.ink}/></MotionPressable><View style={{flex:1}}>
  <Text style={s.eyebrow}>BUSINESS TOOLS</Text><Text style={s.title}>{selected?'Job materials':'Materials planner'}</Text></View>
  {!selected?<MotionPressable onPress={()=>{setCreating(true);scroll.current?.scrollTo({y:0,animated:true});}} style={s.new}><Plus size={20} color="#FFFFFF"/><Text style={s.newText}>New</Text></MotionPressable>:null}</View>
  {loading?<ActivityIndicator size="large" color={C.teal} style={{marginTop:65}}/>:
  <ScrollView ref={scroll} automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
  {!selected?<>
   <Text style={s.explain}>Plan, price, track and buy materials for each job.</Text>
   <DocumentPresetBar ownerId={uid} scope="document" documentKind="material-kit"
      snapshot={materialsSetup} onApply={applyMaterialsSetup}/>
   <View style={s.statRow}><View style={s.stat}><Text style={s.statNumber}>{topSummary.lists}</Text><Text style={s.statLabel}>Active lists</Text></View>
    <View style={s.stat}><Text style={s.statNumber}>{topSummary.items}</Text><Text style={s.statLabel}>To buy</Text></View><View style={s.stat}><Text style={s.statNumber}>{pounds(topSummary.total)}</Text><Text style={s.statLabel}>Priced estimate</Text></View></View>
   {creating?<View style={s.card}><Text style={s.cardTitle}>Build a smart materials list</Text><Text style={s.small}>Start from a job type, quote or saved setup. Review quantities and costs before ordering.</Text>
   <Field label="Job / project name *" value={project} set={setProject} placeholder="e.g. Kitchen radiator installation"/>
   <MotionPressable style={s.extraToggle} onPress={()=>setShowJobAddress(v=>!v)} accessibilityRole="button"
      accessibilityLabel="Job address optional" accessibilityState={{expanded:showJobAddress}}>
      <Text style={s.extraToggleText}>+ Add job address (optional)</Text></MotionPressable>
   {showJobAddress?<Field label="Job address (optional)" value={address} set={setAddress} placeholder="Street or postcode"/>:null}
   <View style={s.units}>{(['job','quote'] as const).map(mode=><MotionPressable key={mode} style={[s.unit,sourceMode===mode&&s.unitOn]} onPress={()=>setSourceMode(sourceMode===mode?null:mode)}><Text style={s.unitText}>{mode==='job'?'From job type':'From quote'}</Text></MotionPressable>)}</View>
   {sourceMode==='job'?jobTypes.map(t=><MotionPressable key={t.id} style={s.sourceRow} onPress={()=>{setStarterItems(starterFor(t.id,makeId));if(!project.trim())setProject(t.label);setSourceMode(null);}}><Text style={s.listTitle}>{t.label}</Text></MotionPressable>):null}
   {sourceMode==='quote'?<>{sources.filter(q=>q.items.some(i=>i&&typeof i==='object'&&(i as {kind?:string}).kind==='material')).map(q=><MotionPressable key={q.id} style={s.sourceRow} onPress={()=>{setStarterItems(quoteItems(q,makeId));setProject(q.title);setAddress(q.customer_address||'');setShowJobAddress(true);setSourceMode(null);}}><Text style={s.listTitle}>{q.title}</Text><Text style={s.small}>Quote {q.quote_no} · quantities only, purchase costs not imported</Text></MotionPressable>)}{!sources.some(q=>q.items.some(i=>i&&typeof i==='object'&&(i as {kind?:string}).kind==='material'))?<Text style={s.small}>No saved quotes with materials yet.</Text>:null}</>:null}
   {starterItems.length>0?<Text style={s.explain}>{starterItems.length} suggested materials will be added. Check every quantity and enter purchase costs in the list.</Text>:null}
   <MotionPressable onPress={create} disabled={saving} style={s.primary}>
    {saving?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>Build materials list</Text>}</MotionPressable></View>:null}
   {topSummary.unknown>0?<Text style={s.small}>{topSummary.unknown} unpriced items excluded from estimates.</Text>:null}
   <Text style={s.section}>Your job lists</Text>
   {kits.length?kits.map(kit=><MotionPressable key={kit.id} style={s.listCard}
    onPress={()=>{setSelectedId(kit.id);setEditing(null);setAdding(false);setCreating(false);setFilter('all');scroll.current?.scrollTo({y:0,animated:false})}}>
    <View style={s.listIcon}><Package size={23} color={C.teal}/></View><View style={{flex:1}}>
    <Text style={s.listTitle}>{kit.name}</Text><Text style={s.listSubtitle}>{summarize(kit.items).ready}/{kit.items.length} ready · {pounds(remaining(kit.items))} priced remaining</Text><View style={s.progress}><View style={[s.progressFill,{width:(summarize(kit.items).percent+'%') as `${number}%`}]}/></View><Text style={s.small}>{summarize(kit.items).unknown} prices missing · {summarize(kit.items).unconfirmed} quantities to check</Text>
    {kit.job_address?<Text style={s.small}>{kit.job_address}</Text>:null}</View><ChevronRight size={21} color={C.teal}/></MotionPressable>):
    <View style={s.empty}><ShoppingCart size={33} color={C.teal}/><Text style={s.emptyTitle}>No shopping lists yet</Text>
    <Text style={s.emptySub}>Start one for your next job. Keep parts, quantities and preferred suppliers together.</Text>
    <MotionPressable style={s.primary} onPress={()=>setCreating(true)}><Plus size={19} color="#FFFFFF"/><Text style={s.primaryText}>Create first list</Text></MotionPressable></View>}
   <MotionPressable style={s.mapAction} onPress={openMerchants}><MapPin size={19} color={C.teal}/><Text style={s.mapText}>Open nearby merchants map</Text><ChevronRight size={19} color={C.teal}/></MotionPressable>
  </>:<>
   <DocumentPresetBar ownerId={uid} scope="document" documentKind="material-kit"
     snapshot={materialsSetup} onApply={applyMaterialsSetup}/>
   <View style={s.hero}><Text style={s.heroSmall}>JOB MATERIALS</Text><Text style={s.heroTitle}>{selected.name}</Text>
    {selected.job_address?<Text style={s.heroAddress}>{selected.job_address}</Text>:null}
    <View style={s.heroRow}><View><Text style={s.heroMetric}>{selected.items.filter(i=>i.done).length}/{selected.items.length}</Text><Text style={s.heroLabel}>Bought</Text></View>
     <View><Text style={s.heroMetric}>{pounds(remaining(selected.items))}</Text><Text style={s.heroLabel}>Still to buy (est.)</Text></View></View></View>
   <View style={s.actions}><MotionPressable onPress={()=>{setEditing(null);setPart('');setQty('1');setCost('');setMerchant('');setUnit('each');setAdding(x=>!x)}} style={s.mainAction}>
     <Plus size={18} color="#FFFFFF"/><Text style={s.mainActionText}>Add a part</Text></MotionPressable>
    <MotionPressable onPress={()=>share(selected)} style={s.altAction}><Share2 size={18} color={C.teal}/><Text style={s.altActionText}>Share</Text></MotionPressable></View>
   {adding?<View style={s.card}><Text style={s.cardTitle}>{editing?'Review material':'What do you need?'}</Text>
    <Field label="Part or material *" value={part} set={setPart} placeholder="e.g. 15mm copper pipe"/>
    {past.length>0&&<><Text style={s.label}>Previously priced materials</Text>{past.map((p,i)=><MotionPressable key={i} style={s.sourceRow} onPress={()=>{setPart(p.name);setUnit(p.unit);setCost(String(p.unit_cost));setMerchant(p.merchant);setShowPartExtras(true);}}><Text style={s.listTitle}>{p.name}</Text><Text style={s.small}>{pounds(p.unit_cost)} / {p.unit} · previous estimate, verify current cost</Text></MotionPressable>)}</>}
    <Field label="Quantity" value={qty} set={setQty}/>
    <MotionPressable style={s.extraToggle} onPress={()=>setShowPartExtras(v=>!v)} accessibilityRole="button"
      accessibilityLabel="Optional material price and supplier" accessibilityState={{expanded:showPartExtras}}>
      <Text style={s.extraToggleText}>+ Add price & supplier (optional)</Text></MotionPressable>
    {showPartExtras?<Field label="Est. unit price (£)" value={cost} set={setCost} placeholder="Optional"/>:null}
    <Text style={s.label}>Unit</Text><View style={s.units}>{Array.from(new Set(['each','metre','box','pack','roll','litre','kg','m²',unit])).map(x=>
     <MotionPressable key={x} onPress={()=>setUnit(x)} style={[s.unit,unit===x&&s.unitOn]}>
      <Text style={[s.unitText,unit===x&&s.unitTextOn]}>{x}</Text></MotionPressable>)}</View>
    {showPartExtras?<Field label="Preferred supplier (optional)" value={merchant} set={setMerchant} placeholder="e.g. Screwfix"/>:null}
    <MotionPressable onPress={addPart} disabled={busyId!==null} style={s.primary}>
      {busyId?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>{editing?'Save material':'Add to checklist'}</Text>}</MotionPressable></View>:null}
   <Text style={s.section}>Your checklist</Text><View style={s.units}>{(['all','needed','review'] as const).map(f=><MotionPressable key={f} onPress={()=>setFilter(f)} style={[s.unit,filter===f&&s.unitOn]}><Text style={s.unitText}>{f==='all'?'All materials':f==='needed'?'To buy':'Needs review'}</Text></MotionPressable>)}</View>
   {selected.items.length?materialGroups(selected.items.filter(i=>filter==='all'||(filter==='needed'?!i.done:!knownPrice(i)||i.quantity_confirmed===false))).map(group=><View key={group.name}><Text style={s.label}>{group.name} · {group.ready}/{group.count} ready</Text>{group.items.map(item=><View style={s.itemRow} key={item.id}>
    <MotionPressable onPress={()=>updateItems(selected,selected.items.map(i=>i.id===item.id?{...i,done:!i.done}:i))}
      style={[s.check,item.done&&s.checkOn]} disabled={busyId!==null} accessibilityRole="checkbox"
      accessibilityState={{checked:item.done}} accessibilityLabel={'Mark '+item.name+' as '+(item.done?'needed':'bought')}>
      {item.done?<Check size={19} color="#FFFFFF"/>:null}</MotionPressable>
    <MotionPressable style={{flex:1,minWidth:0}} onPress={()=>{setEditing(item.id);editRevision.current=selected.updated_at;setPart(item.name);setQty(String(item.qty));setUnit(item.unit);setCost(knownPrice(item)?String(item.unit_cost):'');setMerchant(item.merchant);setShowPartExtras(true);setAdding(true);scroll.current?.scrollTo({y:0,animated:true});}} accessibilityRole="button" accessibilityLabel={'Edit '+item.name}><Text style={[s.itemName,item.done&&{textDecorationLine:'line-through',color:C.muted}]}>{item.name}</Text>
      <Text style={s.itemDetail}>{item.qty} {item.unit}{item.quantity_confirmed===false?' · confirm quantity':''}{item.merchant?' · '+item.merchant:''}</Text><Text style={s.small}>Edit material</Text></MotionPressable>
    <Text style={[s.itemMoney,{maxWidth:'25%',textAlign:'right'}]}>{knownPrice(item)?pounds(item.qty*item.unit_cost):'Unpriced'}</Text>
    <MotionPressable onPress={()=>updateItems(selected,selected.items.filter(i=>i.id!==item.id))}
      style={{padding:8}} disabled={busyId!==null}><Trash2 size={17} color={C.coralDark}/></MotionPressable>
   </View>)}</View>):<View style={s.empty}><CheckCheck size={32} color={C.teal}/><Text style={s.emptyTitle}>Add the parts for this job</Text>
    <Text style={s.emptySub}>Tick parts off as you buy them so nothing gets missed.</Text></View>}
   <View style={s.totalCard}><View style={s.totalRow}><Text style={s.totalLabel}>Full list estimate</Text><Text style={s.totalValue}>{pounds(total(selected.items))}</Text></View>
    <View style={s.totalRow}><Text style={s.totalLabel}>Remaining estimate</Text><Text style={s.totalValue}>{pounds(remaining(selected.items))}</Text></View>
    <Text style={s.fine}>{summarize(selected.items).unknown} items have no price. Totals exclude them. Prices are your estimates, not live merchant quotes. Purchasing an item doesn't automatically record a business expense.</Text></View>
   <MotionPressable onPress={openMerchants} style={s.mapAction}><MapPin size={19} color={C.teal}/><Text style={s.mapText}>Find nearby merchants</Text><ChevronRight size={18} color={C.teal}/></MotionPressable>
   <MotionPressable onPress={openProfit} style={s.mapAction}><ShoppingCart size={19} color={C.teal}/><Text style={s.mapText}>Record actual costs in Job Profit</Text><ChevronRight size={18} color={C.teal}/></MotionPressable>
   <MotionPressable onPress={()=>remove(selected)} style={s.delete}><Trash2 size={17} color={C.coralDark}/><Text style={s.deleteText}>Delete this list</Text></MotionPressable>
  </>}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 sourceRow:{padding:11,borderRadius:12,backgroundColor:C.tealTint,marginBottom:7},progress:{height:6,backgroundColor:'#D9E6E2',borderRadius:4,marginTop:8},progressFill:{height:6,backgroundColor:C.teal,borderRadius:4},
 root:{flex:1,backgroundColor:C.proBackground},
 extraToggle:{paddingVertical:12,paddingHorizontal:14,borderRadius:13,backgroundColor:C.tealTint,alignSelf:'flex-start',marginBottom:12},
 extraToggleText:{fontSize:12,color:C.teal,fontWeight:'800'},header:{flexDirection:'row',gap:9,alignItems:'center',paddingHorizontal:17,paddingVertical:12},
 back:{width:44,height:44,borderRadius:24,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.5,color:C.teal},title:{fontSize:23,fontWeight:'800',color:C.ink,marginTop:3},
 new:{flexShrink:0,backgroundColor:C.darkTeal,borderRadius:24,flexDirection:'row',alignItems:'center',gap:6,minHeight:44,paddingHorizontal:15},
 newText:{color:'#FFFFFF',fontWeight:'800'},page:{paddingHorizontal:20,paddingTop:8,paddingBottom:40},
 explain:{color:C.muted,lineHeight:20,fontSize:13,marginBottom:18},
 statRow:{flexDirection:'row',gap:11,marginBottom:15},stat:{flex:1,minWidth:0,padding:10,backgroundColor:'#FFFFFF',borderRadius:22,...theme.shadow},
 statNumber:{fontSize:16,fontWeight:'800',color:C.ink},statLabel:{color:C.muted,fontSize:11,marginTop:7},
 section:{color:C.ink,fontSize:19,fontWeight:'800',marginTop:19,marginBottom:13},
 card:{backgroundColor:'#FFFFFF',padding:17,borderRadius:23,marginBottom:15,...theme.shadow},
 cardTitle:{color:C.ink,fontSize:16,fontWeight:'800',marginBottom:14},
 field:{marginBottom:13},label:{color:C.ink,fontSize:12,fontWeight:'800',marginBottom:8},
 input:{minHeight:48,borderRadius:13,backgroundColor:'#F9FBFA',borderWidth:1,borderColor:C.line,paddingHorizontal:13,color:C.ink,fontSize:14},
 primary:{borderRadius:25,backgroundColor:C.darkTeal,minHeight:52,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,marginTop:12,paddingHorizontal:12},
 primaryText:{color:'#FFFFFF',fontWeight:'800',fontSize:14},
 listCard:{backgroundColor:'#FFFFFF',padding:17,flexDirection:'row',alignItems:'center',gap:13,borderRadius:23,marginBottom:11,...theme.shadow},
 listIcon:{width:46,height:46,borderRadius:16,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 listTitle:{fontSize:16,fontWeight:'800',color:C.ink},listSubtitle:{fontSize:12,color:C.muted,marginTop:5,lineHeight:17},
 small:{fontSize:11,color:C.muted,marginTop:4},empty:{backgroundColor:'#FFFFFF',borderRadius:24,padding:25,alignItems:'center',gap:10},
 emptyTitle:{fontSize:17,fontWeight:'800',color:C.ink},emptySub:{textAlign:'center',color:C.muted,fontSize:12,lineHeight:19},
 mapAction:{minHeight:54,borderRadius:20,paddingHorizontal:15,marginTop:16,backgroundColor:C.tealTint,flexDirection:'row',alignItems:'center',gap:10},
 mapText:{flex:1,color:C.teal,fontWeight:'800',fontSize:13},
 hero:{backgroundColor:C.darkTeal,borderRadius:25,padding:22,marginBottom:15},
 heroSmall:{fontSize:10,color:'#B7D8D5',fontWeight:'800',letterSpacing:1.2},
 heroTitle:{color:'#FFFFFF',fontSize:23,fontWeight:'800',marginTop:6},
 heroAddress:{fontSize:12,color:'#D3E1DF',marginTop:6},
 heroRow:{flexDirection:'row',justifyContent:'space-between',gap:20,marginTop:24},
 heroMetric:{fontSize:22,color:'#FFFFFF',fontWeight:'800'},heroLabel:{fontSize:11,color:'#B7D8D5',marginTop:4},
 actions:{flexDirection:'row',gap:10,marginBottom:8},
 mainAction:{flex:1,backgroundColor:C.darkTeal,borderRadius:18,minHeight:50,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},
 mainActionText:{color:'#FFFFFF',fontWeight:'800',fontSize:13},
 altAction:{width:105,backgroundColor:C.tealTint,borderRadius:18,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6},
 altActionText:{color:C.teal,fontWeight:'800',fontSize:12},
 two:{flexDirection:'row',gap:9},units:{flexDirection:'row',gap:7,flexWrap:'wrap',marginBottom:14},
 unit:{paddingHorizontal:11,paddingVertical:9,borderRadius:15,borderColor:C.line,borderWidth:1},
 unitOn:{backgroundColor:C.tealTint,borderColor:C.teal},
 unitText:{fontSize:11,color:C.muted,fontWeight:'800'},unitTextOn:{color:C.teal},
 itemRow:{backgroundColor:'#FFFFFF',borderRadius:18,flexDirection:'row',alignItems:'center',gap:11,padding:13,marginBottom:9},
 check:{width:31,height:31,borderWidth:2,borderColor:'#A1BAB6',borderRadius:11,alignItems:'center',justifyContent:'center'},
 checkOn:{backgroundColor:C.teal,borderColor:C.teal},
 itemName:{fontSize:14,fontWeight:'800',color:C.ink},itemDetail:{fontSize:11,color:C.muted,marginTop:5},
 itemMoney:{fontWeight:'800',fontSize:12,color:C.ink},
 totalCard:{borderRadius:22,padding:18,backgroundColor:'#FFFFFF',marginTop:15},
 totalRow:{flexDirection:'row',justifyContent:'space-between',paddingVertical:8},
 totalLabel:{fontSize:12,color:C.muted},totalValue:{fontSize:16,fontWeight:'800',color:C.ink},
 fine:{fontSize:10,color:C.muted,lineHeight:16,marginTop:8},
 delete:{alignSelf:'center',flexDirection:'row',alignItems:'center',gap:7,padding:15,marginTop:10},
 deleteText:{color:C.coralDark,fontSize:12,fontWeight:'800'}
});
