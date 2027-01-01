import {toolInterface} from './ToolInterface';
import {WorkspaceSummary,RecordProgress} from './ToolWorkspaceSummary';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,RefreshControl,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,CalendarClock,Check,ChevronRight,Home,Plus,ShieldCheck,Trash2,Wrench} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {theme} from './theme';
import {londonToday,validHomeDay,addHomeMonths,homeDateIssue,homeCareSummary} from './lib/homeCare';
import {confirmedWrite,createLatestRequest,createSingleFlight,makeClientWriteId} from './lib/confirmedWrite.mjs';
const C=theme.colors;
type Property={id:string;customer_id:string;label:string;address:string;created_at:string};
type Category='repair'|'service'|'inspection'|'warranty'|'other';
type RecordRow={id:string;customer_id:string;property_id:string;title:string;category:Category;completed_on:string|null;next_due:string|null;notes:string|null;created_at:string};
type CompletedJob={id:string;trade:string;issue:string;completed_at:string|null;status:string};
const categories:Category[]=['repair','service','inspection','warranty','other'];
const format=(s:string|null)=>s&&validHomeDay(s)?new Date(s+'T12:00:00Z').toLocaleDateString('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short',year:'numeric'}):'';
const today=londonToday;
function Field({label,value,set,placeholder,multi,locked=false}:{label:string;value:string;set:(v:string)=>void;placeholder?:string;multi?:boolean;locked?:boolean}){
 return <View style={s.field}><Text style={s.fieldLabel}>{label}</Text>
 <TextInput accessibilityLabel={label} editable={!locked} value={value} onChangeText={set} placeholder={placeholder} placeholderTextColor="#93A0A2"
  style={[s.input,multi&&{minHeight:90}]} multiline={multi} textAlignVertical={multi?'top':'center'}/></View>;
}
export default function CustomerHomePassportScreen({goBack}:{goBack:()=>void}){
 const [uid,setUid]=useState(''),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[refreshing,setRefreshing]=useState(false);
 const [properties,setProperties]=useState<Property[]>([]),[records,setRecords]=useState<RecordRow[]>([]),[jobs,setJobs]=useState<CompletedJob[]>([]);
 const [selectedId,setSelectedId]=useState<string|null>(null),[screen,setScreen]=useState<'list'|'newProperty'|'newRecord'>('list');
 const [propertyName,setPropertyName]=useState(''),[address,setAddress]=useState('');
 const [title,setTitle]=useState(''),[kind,setKind]=useState<Category>('repair'),[completed,setCompleted]=useState(today()),[due,setDue]=useState(''),[notes,setNotes]=useState('');
 const [error,setError]=useState('');
 const [detailsExpanded,setDetailsExpanded]=useState(false);
 const selected=properties.find(p=>p.id===selectedId)||properties[0]||null;
 const currentRecords=records.filter(r=>r.property_id===selected?.id);
 const latest=useRef(createLatestRequest()).current,write=useRef(createSingleFlight()).current,owner=useRef('');
 const pendingProperty=useRef<{id:string;customer_id:string;label:string;address:string}|null>(null),pendingRecord=useRef<{id:string;customer_id:string;property_id:string;title:string;category:Category;completed_on:string|null;next_due:string|null;notes:string|null}|null>(null);
 const care=homeCareSummary(currentRecords);const upcoming=care.upcoming;
 const [recordFilter,setRecordFilter]=useState<Category|'all'>('all');const shownRecords=currentRecords.filter(r=>recordFilter==='all'||r.category===recordFilter);
 const clearOwner=()=>{owner.current='';setUid('');setProperties([]);setRecords([]);setJobs([]);setSelectedId(null);setScreen('list');setPropertyName('');setAddress('');setTitle('');setNotes('');setDue('');setCompleted(today());setKind('repair');setRecordFilter('all');pendingProperty.current=null;pendingRecord.current=null;};
 const load=useCallback(async(refresh=false)=>{
  if(write.busy())return;const current=latest.start();refresh?setRefreshing(true):setBusy(true);
  try{
   let auth;try{auth=await supabase.auth.getUser();}catch{if(current())clearOwner();throw Error('Reconnect to verify your account.');}
   if(!current())return;const id=auth.data.user?.id;if(auth.error||!id){clearOwner();throw Error('Please sign in to manage your home.');}
   if(owner.current!==id){clearOwner();owner.current=id;setUid(id);}
   const [p,r,j,u]=await Promise.allSettled([
    supabase.from('customer_properties').select('*').eq('customer_id',id).order('created_at'),
    supabase.from('customer_home_records').select('*').eq('customer_id',id).order('created_at',{ascending:false}).limit(300),
    supabase.from('jobs').select('id,trade,issue,completed_at,status').eq('customer_id',id).eq('status','completed').order('completed_at',{ascending:false}).limit(30),
    supabase.from('urgent_requests').select('id,trade,issue,status').eq('customer_id',id).eq('status','completed').limit(30)
   ]);
   if(!current())return;
   const good=(x:PromiseSettledResult<any>)=>x.status==='fulfilled'&&!x.value.error;
   if(p.status==='fulfilled'&&good(p))setProperties((p.value.data||[]) as Property[]);
   if(r.status==='fulfilled'&&good(r))setRecords((r.value.data||[]) as RecordRow[]);
   if(j.status==='fulfilled'&&u.status==='fulfilled'&&good(j)&&good(u))setJobs([...(j.value.data||[]).map((x:CompletedJob)=>({...x,id:'job:'+x.id})),...(u.value.data||[]).map((x:Omit<CompletedJob,'completed_at'>)=>({...x,id:'urgent:'+x.id,completed_at:null}))]);
   setError([p,r,j,u].every(good)?'':'Some home records or completed jobs could not refresh. Cached data may be incomplete; refresh before editing.');
  }catch(e){if(current())setError(e instanceof Error?e.message:'Could not load home records.');}
  finally{if(current()){setBusy(false);setRefreshing(false);}}
 },[]);
 useEffect(()=>{void load();return()=>latest.invalidate();},[load]);
 useWorkspaceRefresh(uid,'home-passport',()=>load(true),saving||busy||refreshing);
 const startWrite=()=>{if(!uid||error||busy||refreshing)return null;const release=write.start();if(!release)return null;latest.invalidate();setSaving(true);return()=>{release();setSaving(false);};};
 const createProperty=async()=>{
  if(!propertyName.trim()||!address.trim()){Alert.alert('Property details needed','Enter a name and address.');return;}
  const finish=startWrite();if(!finish)return;
  const draft=pendingProperty.current??{id:makeClientWriteId(),customer_id:uid,label:propertyName.trim(),address:address.trim()};pendingProperty.current=draft;
  try{const table=()=>supabase.from('customer_properties');const saved=await confirmedWrite<Property>({write:()=>table().insert(draft).select('*').single(),verify:()=>table().select('*').eq('id',draft.id).eq('customer_id',uid).maybeSingle(),matches:row=>!!row&&Object.entries(draft).every(([key,value])=>row[key as keyof Property]===value)});if(owner.current!==uid)return;
   setProperties(old=>[...old.filter(p=>p.id!==saved.id),saved]);setSelectedId(saved.id);setPropertyName('');setAddress('');pendingProperty.current=null;setScreen('list');
  }catch{Alert.alert('Could not confirm property','Retry to check the same saved property without creating a duplicate.');}finally{finish();}
 };
 const createRecord=async()=>{
  if(!selected||!title.trim()){Alert.alert('Enter a record title','Describe the repair, service, warranty or inspection.');return;}
  const issue=homeDateIssue(completed.trim(),due.trim());if(issue){Alert.alert('Check the dates',issue);return;}
  const finish=startWrite();if(!finish)return;
  const draft=pendingRecord.current??{id:makeClientWriteId(),customer_id:uid,property_id:selected.id,title:title.trim(),category:kind,completed_on:completed.trim()||null,next_due:due.trim()||null,notes:notes.trim()||null};pendingRecord.current=draft;
  try{const table=()=>supabase.from('customer_home_records');const saved=await confirmedWrite<RecordRow>({write:()=>table().insert(draft).select('*').single(),verify:()=>table().select('*').eq('id',draft.id).eq('customer_id',uid).eq('property_id',draft.property_id).maybeSingle(),matches:row=>!!row&&Object.entries(draft).every(([key,value])=>row[key as keyof RecordRow]===value)});if(owner.current!==uid)return;
   setRecords(old=>[saved,...old.filter(r=>r.id!==saved.id)]);setTitle('');setNotes('');setDue('');setCompleted(today());setKind('repair');setDetailsExpanded(false);pendingRecord.current=null;setScreen('list');
  }catch{Alert.alert('Could not confirm record','Retry to check this same saved record without creating a duplicate.');}finally{finish();}
 };
 const removeRecord=(v:RecordRow)=>Alert.alert('Delete this record?',v.title,[{text:'Cancel',style:'cancel'},
  {text:'Delete',style:'destructive',onPress:async()=>{if(owner.current!==v.customer_id)return;const finish=startWrite();if(!finish)return;try{const table=()=>supabase.from('customer_home_records');await confirmedWrite<{id:string}|null>({write:async()=>{const result=await table().delete().eq('id',v.id).eq('customer_id',uid).eq('property_id',v.property_id).select('id').maybeSingle();return !result.error&&result.data?.id===v.id?{data:null,error:null}:{data:{id:v.id},error:result.error};},verify:()=>table().select('id').eq('id',v.id).eq('customer_id',uid).eq('property_id',v.property_id).maybeSingle(),matches:row=>row===null});setRecords(old=>old.filter(r=>r.id!==v.id));}catch{Alert.alert('Could not confirm deletion','Refresh to check whether the record was removed.');}finally{finish();}}}]);
 const back=()=>{if(write.busy())return;if(pendingProperty.current||pendingRecord.current){Alert.alert('Save not confirmed','Retry the same item, or return to the list and refresh before creating another. The original may already have been saved.',[{text:'Keep draft',style:'cancel'},{text:'Return and refresh',onPress:()=>{pendingProperty.current=null;pendingRecord.current=null;setPropertyName('');setAddress('');setTitle('');setNotes('');setDue('');setCompleted(today());setScreen('list');void load(true);}}]);return;}if(screen!=='list')setScreen('list');else goBack();};
 return <View style={s.root}>
  <View style={s.header}><MotionPressable style={s.back} onPress={back} accessibilityRole="button" accessibilityLabel="Back"><ArrowLeft size={22} color={C.ink}/></MotionPressable>
   <View style={{flex:1}}><Text style={s.overline}>YOUR PROPERTY</Text><Text style={s.heading}>{screen==='newProperty'?'Add property':screen==='newRecord'?'Add home record':'My Home'}</Text></View>
  </View>
  {busy?<ActivityIndicator size="large" color={C.teal} style={{marginTop:60}}/>:
  <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"
   refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>{void load(true)}} tintColor={C.teal}/>}>
   {error?<View style={s.card}><Text style={s.meta}>{error}</Text><MotionPressable disabled={saving||refreshing} style={s.actionTextButton} accessibilityLabel="Refresh home records" onPress={()=>void load(true)}><Text style={s.actionText}>Refresh</Text></MotionPressable></View>:null}
   {screen==='newProperty'?<>
    <Text style={s.intro}>Create a private home profile. This information is only visible to you.</Text>
    <View style={s.card}>
     <Field label="Property name *" locked={saving||!!pendingProperty.current} value={propertyName} set={setPropertyName} placeholder="e.g. Main home, Mum's house"/>
     <Field label="Property address *" locked={saving||!!pendingProperty.current} value={address} set={setAddress} multi placeholder="Street, town and postcode"/>
     <MotionPressable onPress={()=>{void createProperty()}} disabled={saving||!!error||refreshing} style={s.primary}>
      {saving?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>Save property</Text>}</MotionPressable>
    </View>
   </>:screen==='newRecord'?<>
    <Text style={s.intro}>Add a repair, service, inspection or warranty. A future due date will appear in your on-screen reminders.</Text>
    <View style={s.card}>
     <Field label="Record title *" locked={saving||!!pendingRecord.current} value={title} set={setTitle} placeholder="e.g. Boiler annual service"/>
     <Text style={s.fieldLabel}>Category</Text><View style={s.choices}>
      {categories.map(c=><MotionPressable key={c} disabled={saving||!!pendingRecord.current} onPress={()=>setKind(c)} style={[s.chip,kind===c&&s.chipOn]}>
       <Text style={[s.chipText,kind===c&&s.chipTextOn]}>{c[0].toUpperCase()+c.slice(1)}</Text></MotionPressable>)}
     </View>
     <Field label="Work date (YYYY-MM-DD, optional)" locked={saving||!!pendingRecord.current} value={completed} set={setCompleted} placeholder="2026-11-16"/>
     <MotionPressable style={s.moreDetails} onPress={()=>setDetailsExpanded(v=>!v)}
       accessibilityRole="button" accessibilityLabel="Reminders and additional record details"
       accessibilityState={{expanded:detailsExpanded}}>
      <View style={{flex:1}}><Text style={s.moreTitle}>Reminders & further details</Text>
       <Text style={s.moreHint}>Next due date, warranty or work notes · optional</Text></View>
      <ChevronRight size={18} color={C.teal} style={detailsExpanded?{transform:[{rotate:'90deg'}]}:undefined}/>
     </MotionPressable>
     {detailsExpanded&&<View>
      <Field label="Next due (YYYY-MM-DD, optional)" locked={saving||!!pendingRecord.current} value={due} set={setDue} placeholder="2027-11-16"/>
      {validHomeDay(completed)&&!pendingRecord.current?<><Text style={s.meta}>If you know the agreed interval or warranty term, calculate the date from your recorded work date. This is not a prescribed maintenance interval.</Text><View style={s.choices}>{[1,3,6,12,24].map(n=><MotionPressable disabled={saving} key={n} style={s.chip} accessibilityLabel={'Set next due in '+n+' months'} onPress={()=>setDue(addHomeMonths(completed,n))}><Text style={s.chipText}>{n} months</Text></MotionPressable>)}</View></>:null}
      <Field label="Details or warranty notes (optional)" locked={saving||!!pendingRecord.current} value={notes} set={setNotes} multi placeholder="Who did the work, what was replaced, document reference..."/>
     </View>}
     <Text style={s.tiny}>Reminders currently appear inside My Home only. They are not push notifications.</Text>
     <MotionPressable onPress={()=>{void createRecord()}} disabled={saving||!!error||refreshing} style={s.primary}>
      {saving?<ActivityIndicator color="#FFFFFF"/>:<Text style={s.primaryText}>Save home record</Text>}</MotionPressable>
    </View>
   </>:<>
    <WorkspaceSummary kind="home" kicker="Property care" title="Your home, organised." description="Maintenance, repairs and warranties, all attached to the right property." metrics={error?[]:[{value:properties.length,label:'Properties'},{value:currentRecords.length,label:'Property records'},{value:care.overdue.length,label:'Overdue'},{value:care.dueToday.length+care.coming.length,label:'Due within 30 days'}]}/>
    {properties.length?<>
      <Text style={s.section}>Your properties</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs}>
       {properties.map(p=><MotionPressable key={p.id} onPress={()=>setSelectedId(p.id)}
        style={[s.tab,selected?.id===p.id&&s.tabOn]}><Text style={[s.tabText,selected?.id===p.id&&s.tabTextOn]}>{p.label}</Text></MotionPressable>)}
       <MotionPressable onPress={()=>setScreen('newProperty')} style={s.tab}><Plus size={17} color={C.teal}/><Text style={s.tabText}>Add</Text></MotionPressable>
      </ScrollView>
      {selected?<View style={s.propertyCard}><View style={{flex:1}}><Text style={s.propertyTitle}>{selected.label}</Text><Text style={s.meta}>{selected.address}</Text></View>
       <Home size={23} color={C.teal}/></View>:null}
      <View style={s.sectionRow}><Text style={s.section}>Upcoming care</Text><CalendarClock size={21} color={C.teal}/></View>
      {care.undated.length?<Text style={s.meta}>{care.undated.length} records without a due date. Confirm expiry or service timing from your paperwork where applicable.</Text>:null}
      {upcoming.length?upcoming.map(r=><View key={r.id} style={s.due}>
       <View style={{flex:1}}><Text style={s.recordTitle}>{r.title}</Text><Text style={s.meta}>{r.next_due&&r.next_due<today()?'Overdue: ':'Due: '}{format(r.next_due)}</Text></View>
       <CalendarClock size={20} color={C.teal}/></View>):<View style={s.smallEmpty}>
        <Text style={s.meta}>No maintenance reminders due in the next 30 days.</Text>
      </View>}
      <View style={s.sectionRow}><Text style={s.section}>Your home records</Text>
        <MotionPressable style={s.actionTextButton} onPress={()=>setScreen('newRecord')}>
         <Plus color={C.teal} size={17}/><Text style={s.actionText}>Add record</Text></MotionPressable></View>
      {currentRecords.length?<View style={s.choices}>{(['all',...categories] as const).map(c=><MotionPressable key={c} accessibilityLabel={'Filter records: '+c} onPress={()=>setRecordFilter(c)} style={[s.chip,recordFilter===c&&s.chipOn]}><Text style={[s.chipText,recordFilter===c&&s.chipTextOn]}>{c==='all'?'All records':c}</Text></MotionPressable>)}</View>:null}
      {shownRecords.length?shownRecords.map(r=><View key={r.id} style={s.record}>
       <View style={s.recordIcon}><Wrench size={20} color={C.teal}/></View>
       <View style={{flex:1}}><Text style={s.recordTitle}>{r.title}</Text>
        <Text style={s.meta}>{r.category} {r.completed_on?'· '+format(r.completed_on):''}</Text>
        {r.notes?<Text style={s.recordNote}>{r.notes}</Text>:null}
        {r.next_due?<Text style={s.next}>Next due: {format(r.next_due)}</Text>:null}</View>
       <MotionPressable onPress={()=>removeRecord(r)} style={{padding:8}} accessibilityRole="button" accessibilityLabel={'Delete '+r.title}>
        <Trash2 color={C.coralDark} size={17}/></MotionPressable>
      </View>):<View style={s.smallEmpty}><Text style={s.meta}>{currentRecords.length?'No records match this category.':'Your records will appear here. Save your first repair or service to get started.'}</Text>
        <MotionPressable style={s.primary} onPress={()=>setScreen('newRecord')}><Plus color="#FFFFFF" size={18}/><Text style={s.primaryText}>Add first record</Text></MotionPressable></View>}
    </>:<View style={s.smallEmpty}><Text style={s.emptyTitle}>Set up your first home</Text>
       <Text style={s.meta}>Add an address to start keeping a secure history of work and reminders.</Text>
       <MotionPressable style={s.primary} onPress={()=>setScreen('newProperty')}><Plus size={18} color="#FFFFFF"/><Text style={s.primaryText}>Add a property</Text></MotionPressable>
    </View>}
    {jobs.length?<><Text style={s.section}>Completed Tradar jobs</Text><Text style={s.intro}>Recent completed requests from this account. They are not automatically assigned to a property.</Text>
     {jobs.slice(0,8).map(j=><View key={j.id} style={s.record}><View style={s.recordIcon}><Check size={19} color={C.teal}/></View>
       <View style={{flex:1}}><Text style={s.recordTitle}>{j.issue}</Text><Text style={s.meta}>{j.trade}{j.completed_at?' · '+new Date(j.completed_at).toLocaleDateString('en-GB'):''}</Text></View>
     </View>)}
    </>:null}
    <View style={s.note}><ShieldCheck color={C.teal} size={21}/><Text style={s.tiny}>Your home records are private. This first version stores notes and maintenance dates, not uploaded certificates or automatic push alerts.</Text></View>
   </>}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},
 moreDetails:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:C.tealTint,borderRadius:14,
  padding:13,marginTop:4,marginBottom:12},
 moreTitle:{fontSize:13,fontWeight:'600',color:C.teal},
 moreHint:{fontSize:11,lineHeight:16,color:C.muted,marginTop:4},
 header:{flexDirection:'row',alignItems:'center',...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 overline:{color:C.teal,...toolInterface.kicker},
 heading: {color:C.ink,marginTop:3,...toolInterface.title},
 page:{padding:19,paddingBottom:44,...toolInterface.content},
 hero:{backgroundColor:C.darkTeal,padding:23,gap:10,...toolInterface.hero},
 heroTitle:{fontSize:22,fontWeight:'600',color:'#FFFFFF'},
 heroText:{fontSize:12,lineHeight:20,color:'#D0E2DF'},
 intro:{fontSize:12,lineHeight:19,color:C.muted,marginBottom:16},
 section:{color:C.ink,marginTop:21,marginBottom:12,...toolInterface.section},
 sectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 tabs:{gap:9,paddingRight:14,marginBottom:14},
 tab:{flexDirection:'row',gap:5,alignItems:'center',paddingHorizontal:15,minHeight:41,borderRadius:21,backgroundColor:'#FFFFFF',borderWidth:1,borderColor:C.line},
 tabOn:{backgroundColor:C.tealTint,borderColor:C.teal},
 tabText:{fontSize:12,color:C.muted,fontWeight:'600'},tabTextOn:{color:C.teal},
 propertyCard:{backgroundColor:'#FFFFFF',padding:18,flexDirection:'row',alignItems:'center',gap:12,...theme.shadow,...toolInterface.panel},
 propertyTitle:{color:C.ink,fontWeight:'600',fontSize:17},
 meta:{color:C.muted,fontSize:12,lineHeight:18,marginTop:5},
 due:{backgroundColor:C.tealTint,borderRadius:19,padding:15,marginBottom:8,flexDirection:'row',alignItems:'center',gap:10},
 record:{backgroundColor:'#FFFFFF',padding:15,marginBottom:9,flexDirection:'row',alignItems:'flex-start',gap:11,...theme.shadow,...toolInterface.panel},
 recordIcon:{width:40,height:40,borderRadius:14,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 recordTitle:{fontWeight:'600',fontSize:14,color:C.ink},
 recordNote:{color:C.ink,fontSize:12,lineHeight:18,marginTop:8},
 next:{color:C.teal,fontSize:12,fontWeight:'600',marginTop:8},
 smallEmpty:{padding:22,borderRadius:22,backgroundColor:'#FFFFFF',gap:13},
 emptyTitle:{color:C.ink,...toolInterface.section},
 card:{backgroundColor:'#FFFFFF',padding:18,...theme.shadow,...toolInterface.panel},
 field:{marginBottom:16},fieldLabel:{color:C.ink,marginBottom:8,...toolInterface.label},
 input:{color:C.ink,...toolInterface.input},
 choices:{flexDirection:'row',gap:7,flexWrap:'wrap',marginBottom:17},
 chip:{borderRadius:16,borderColor:C.line,borderWidth:1,paddingVertical:9,paddingHorizontal:12},
 chipOn:{borderColor:C.teal,backgroundColor:C.tealTint},
 chipText:{color:C.muted,fontWeight:'500',fontSize:12},chipTextOn:{color:C.teal},
 primary:{paddingHorizontal:17,backgroundColor:C.darkTeal,alignItems:'center',justifyContent:'center',
   flexDirection:'row',gap:9,marginTop:10,...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 actionTextButton:{flexDirection:'row',alignItems:'center',gap:5},
 actionText:{color:C.teal,fontWeight:'600',fontSize:13},
 tiny:{fontSize:11,color:C.muted,lineHeight:18},
 note:{padding:14,backgroundColor:C.tealTint,borderRadius:17,flexDirection:'row',gap:10,alignItems:'center',marginTop:18}
});
