import {toolInterface} from './ToolInterface';
import {WorkspaceSummary,RecordProgress} from './ToolWorkspaceSummary';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,ArrowDown,ArrowUp,BriefcaseBusiness,Check,ChevronRight,ClipboardList,Plus,Trash2,Users} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import {makeClientWriteId} from './lib/confirmedWrite.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {oneJobTrades,oneJobTemplates,oneJobStatuses,oneJobIssue,sameOneJobFields,moveOneJobStage,stageDateLabel,oneJobScheduleInsights,oneJobStageView,buildOneJobStage,oneJobBudgetInsights,stageMoneyText,stageDateFromISO,removeOneJobStageAndLinks,type OneJobProject,type OneJobDraft,type OneJobStage} from './lib/customerOneJob';

const C=theme.colors;
const projectFields='id,customer_id,title,address,brief,stages,updated_at';
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,9);
const emptyDraft=():OneJobDraft=>({title:'',address:'',brief:'',stages:[]});
const toDraft=(p:OneJobProject):OneJobDraft=>({title:p.title,address:p.address||'',brief:p.brief||'',stages:p.stages.map(oneJobStageView)});
const stageOrder=Object.entries(oneJobStatuses) as Array<[OneJobStage['status'],string]>;
const deadline=<T,>(work:()=>PromiseLike<T>)=>withRequestDeadline(work,12000,'Could not confirm the project request.');
type LeaveGuard=React.RefObject<((leave:()=>void)=>void)|null>;

function Field({label,value,onChange,placeholder,multiline,maxLength,editable,numeric=false}:{label:string;value:string;onChange:(v:string)=>void;placeholder?:string;multiline?:boolean;maxLength:number;editable:boolean;numeric?:boolean}){
 return <View style={s.field}><Text style={s.label}>{label}</Text>
  <TextInput accessibilityLabel={label} multiline={multiline} textAlignVertical={multiline?'top':'center'} value={value} onChangeText={onChange}
   editable={editable} keyboardType={numeric?'decimal-pad':'default'} maxLength={maxLength} style={[s.input,multiline&&{minHeight:88}]} placeholder={placeholder} placeholderTextColor={C.muted}/></View>;
}

export default function CustomerOneJobScreen({goBack,onFindTrade,leaveGuard}:{goBack:()=>void;onFindTrade:(trade:string,task:string)=>void;leaveGuard?:LeaveGuard}){
 const [uid,setUid]=useState(''),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 const [loadError,setLoadError]=useState(''),[saveError,setSaveError]=useState('');
 const [reloadKey,setReloadKey]=useState(0);
 const [projects,setProjects]=useState<OneJobProject[]>([]),[selectedId,setSelectedId]=useState<string|null>(null);
 const [editor,setEditor]=useState<{id:string;base:OneJobProject|null;draft:OneJobDraft}|null>(null);
 const [dirty,setDirty]=useState(false);
 const [activeStage,setActiveStage]=useState<string|null>(null);
 const busy=useRef(false),owner=useRef(''),authEpoch=useRef(0);
 const selected=projects.find(p=>p.id===selectedId)||null;
 const draft=editor?.draft;
 const schedule=oneJobScheduleInsights(draft?.stages??selected?.stages??[]);
 const budget=oneJobBudgetInsights(draft?.stages??selected?.stages??[]);
 const loadAgain=()=>{setLoading(true);setSaveError('');setReloadKey(n=>n+1);};
 useEffect(()=>{
  let active=true;const epoch=authEpoch.current;
  async function load(){
   setLoadError('');
   try{
    const {data:a,error:authError}=await deadline(()=>supabase.auth.getUser());
    if(!active||epoch!==authEpoch.current)return;
    if(!a.user){
     owner.current='';setUid('');setProjects([]);setSelectedId(null);
     setLoadError(authError&&authError.name!=='AuthSessionMissingError'?'Could not confirm your account. Check your connection.':'Sign in to view your private projects.');
     return;
    }
    owner.current=a.user.id;
    const {data,error}=await deadline(()=>supabase.from('customer_onejob_projects').select(projectFields).eq('customer_id',a.user!.id)
     .order('updated_at',{ascending:false}).limit(100));
    if(!active||epoch!==authEpoch.current)return;
    if(error)throw error;
    setUid(a.user.id);
    setProjects(((data||[]) as OneJobProject[]).map(p=>({...p,stages:(Array.isArray(p.stages)?p.stages:[]).map(oneJobStageView)})));
   }catch{
    if(active&&epoch===authEpoch.current)setLoadError('Could not load your projects. Check your connection and try again.');
   }finally{if(active&&epoch===authEpoch.current)setLoading(false);}
  }
  void load();
  return()=>{active=false;};
 },[reloadKey]);
 useEffect(()=>{
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event==='INITIAL_SESSION'||session?.user?.id===owner.current)return;
   authEpoch.current++;owner.current='';setUid('');setProjects([]);setSelectedId(null);setEditor(null);setDirty(false);setActiveStage(null);setSaving(false);setLoading(false);setSaveError('');
   setLoadError('Your account changed. Reload OneJob to open its own projects.');
  });
  return()=>{owner.current='';authEpoch.current++;subscription.unsubscribe();};
 },[]);
 useWorkspaceRefresh(uid,'onejob-projects',async()=>{if(!editor&&!busy.current)setReloadKey(n=>n+1);},!!editor||dirty||saving||loading);
 const currentOwner=()=>!!uid&&owner.current===uid;
 const requestLeave=(leave:()=>void)=>{
  if(busy.current)return;
  if(dirty)Alert.alert('Discard unsaved changes?','Your last saved project is not affected.',[
   {text:'Keep editing',style:'cancel'},{text:'Discard changes',style:'destructive',onPress:()=>{if(!busy.current)leave();}}
  ]);
  else leave();
 };
 useEffect(()=>{
  if(!leaveGuard)return;
  leaveGuard.current=requestLeave;
  return()=>{if(leaveGuard.current===requestLeave)leaveGuard.current=null;};
 },[dirty,leaveGuard]);
 const closeEditor=()=>{setEditor(null);setActiveStage(null);setDirty(false);setSaveError('');};
 const openEditor=(base:OneJobProject|null,stageId:string|null=null)=>{
  if(busy.current)return;
  setEditor({id:base?.id??makeClientWriteId(),base,draft:base?toDraft(base):emptyDraft()});setDirty(false);setSaveError('');setActiveStage(stageId);
 };
 const back=()=>editor?requestLeave(closeEditor):selected?requestLeave(()=>{setSelectedId(null);setSaveError('');}):requestLeave(goBack);
 const patch=(update:(d:OneJobDraft)=>OneJobDraft)=>{
  if(busy.current)return;
  setEditor(old=>old?{...old,draft:update(old.draft)}:old);setDirty(true);setSaveError('');
 };
 const updateStage=(id:string,fields:Partial<OneJobStage>)=>patch(d=>({...d,stages:d.stages.map(x=>x.id===id?{...x,...fields}:x)}));
 const chooseTemplate=(template:typeof oneJobTemplates[number])=>{
  const apply=()=>{patch(d=>({...d,title:template.name,stages:template.stages.map(([trade,task])=>({id:newId(),trade,task,status:'planned'}))}));setActiveStage(null);};
  if(draft&&(draft.title.trim()||draft.stages.length))Alert.alert('Replace the title and stages?','This keeps your address and project brief.',[
   {text:'Cancel',style:'cancel'},{text:'Use template',onPress:apply}
  ]);
  else apply();
 };
 const addStage=()=>{
  if(!draft||draft.stages.length>=20||busy.current)return;
  const id=newId();
  patch(d=>({...d,stages:d.stages.length<20?[...d.stages,{id,trade:'Plumber',task:'',status:'planned'}]:d.stages}));
  setActiveStage(id);
 };
 const removeStage=(stage:OneJobStage)=>Alert.alert('Remove this stage?',(stage.task||'Untitled stage')+' — dependencies pointing here will also be cleared.',[
  {text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>{
   if(busy.current)return;
   patch(d=>({...d,stages:removeOneJobStageAndLinks(d.stages,stage.id)}));if(activeStage===stage.id)setActiveStage(null);
  }}
 ]);
 const save=async()=>{
  if(!editor||!currentOwner()||busy.current||loading)return;
  const {id,base,draft:next}=editor;
  const issue=oneJobIssue(next);
  if(issue){setSaveError(issue);return;}
  const fields={title:next.title.trim(),address:next.address.trim()||null,brief:next.brief.trim()||null,
   stages:next.stages.map(buildOneJobStage)};
  busy.current=true;setSaving(true);setSaveError('');
  try{
   const matches=(row:OneJobProject|null)=>Boolean(row&&row.id===id&&row.customer_id===uid&&sameOneJobFields(row,fields));
   const table=()=>supabase.from('customer_onejob_projects');
   const result=await deadline(()=>base
    ?table().update({...fields,updated_at:new Date(Math.max(Date.now(),Date.parse(base.updated_at)+1)).toISOString()})
      .eq('id',id).eq('customer_id',uid).eq('updated_at',base.updated_at).select(projectFields).maybeSingle()
    :table().insert({...fields,id,customer_id:uid}).select(projectFields).single()).catch(()=>null);
   if(!currentOwner())return;
   let saved=result&&!result.error&&matches(result.data)?result.data as OneJobProject:null;
   if(!saved){
    // The save may have committed before the connection dropped. Read only
    // this exact owner's project; retrying a new draft uses the same UUID.
    const receipt=await deadline(()=>table().select(projectFields).eq('id',id).eq('customer_id',uid).maybeSingle());
    if(!currentOwner())return;
    if(receipt.error)throw receipt.error;
    if(matches(receipt.data))saved=receipt.data as OneJobProject;
    else if(receipt.data ? (!base||receipt.data.updated_at!==base.updated_at) : Boolean(base)){
     setSaveError('This project changed or was removed on another device. Your edits are still here. Copy anything you want to keep before loading the latest version.');return;
    }else throw new Error('The project save was not confirmed.');
   }
   if(currentOwner()){const view={...saved,stages:saved.stages.map(oneJobStageView)};setProjects(old=>[view,...old.filter(x=>x.id!==view.id)]);setSelectedId(view.id);closeEditor();}
  }catch{if(currentOwner())setSaveError('Could not save the project. Your edits are still here. Check your connection and try again.');}
  finally{busy.current=false;setSaving(false);}
 };
 const deleteProject=(p:OneJobProject)=>Alert.alert('Delete this saved project?',p.title,[{text:'Cancel',style:'cancel'},
  {text:'Delete',style:'destructive',onPress:async()=>{
   if(!currentOwner()||busy.current)return;
   busy.current=true;setSaving(true);setSaveError('');
   try{
    const result=await deadline(()=>supabase.from('customer_onejob_projects').delete().eq('id',p.id).eq('customer_id',uid)
     .eq('updated_at',p.updated_at).select('id').maybeSingle()).catch(()=>null);
    if(!currentOwner())return;
    if(!result||result.error||!result.data){
     const receipt=await deadline(()=>supabase.from('customer_onejob_projects').select('id,updated_at').eq('id',p.id).eq('customer_id',uid).maybeSingle());
     if(!currentOwner())return;
     if(receipt.error||receipt.data){setSaveError('This project changed or deletion could not be confirmed. Refresh your projects before trying again.');return;}
    }
    setProjects(old=>old.filter(v=>v.id!==p.id));setSelectedId(null);
   }catch{if(currentOwner())setSaveError('Could not delete this project. Check your connection and try again.');}
   finally{busy.current=false;setSaving(false);}
  }}]);
 const startStage=(stage:OneJobStage)=>{
  if(busy.current)return;
  if(!stage.trade){Alert.alert('Choose a trade','Edit this stage to choose its trade before looking for someone.');return;}
  onFindTrade(stage.trade,stage.task);
 };
 const refresh=()=>requestLeave(()=>{closeEditor();loadAgain();});
 const nextStage=selected?.stages.find(x=>x.status!=='done');
 const completed=selected?.stages.filter(x=>x.status==='done').length||0;
 const stageEditor=(x:OneJobStage,index:number)=><View key={x.id} style={s.card}>
   <MotionPressable accessibilityRole="button" accessibilityLabel={'Edit stage '+(index+1)} accessibilityState={{expanded:activeStage===x.id}} onPress={()=>setActiveStage(id=>id===x.id?null:x.id)} style={s.row}>
    <View style={s.stageNumber}><Text style={s.stageNumberText}>{index+1}</Text></View><View style={{flex:1,minWidth:0}}><Text style={s.projectTitle}>{x.task||'Untitled stage'}</Text><Text style={s.meta}>{x.trade||'Trade not chosen'} · {oneJobStatuses[x.status]}</Text></View><ChevronRight color={C.teal} size={20}/>
   </MotionPressable>
   {activeStage===x.id?<View style={{marginTop:12}}>
    <Text style={s.label}>Trade</Text>
    <View style={s.options}>{oneJobTrades.map(trade=><MotionPressable accessibilityRole="radio" accessibilityLabel={trade} accessibilityState={{checked:x.trade===trade}} disabled={saving} key={trade} style={[s.chip,x.trade===trade&&s.chipOn]} onPress={()=>updateStage(x.id,{trade})}><Text style={[s.chipText,x.trade===trade&&s.chipTextOn]}>{trade}</Text></MotionPressable>)}</View>
    <Field label="Stage task" value={x.task} onChange={task=>updateStage(x.id,{task})} placeholder="e.g. Fit sockets and test" maxLength={220} editable={!saving}/>
    <Field label="Target date / planned start (DD/MM/YYYY)" value={x.targetDate||''} onChange={targetDate=>updateStage(x.id,{targetDate})} placeholder="e.g. 24/01/2027" maxLength={10} editable={!saving}/>
    <Text style={s.label}>Planning links (optional)</Text>
    <Text style={s.meta}>If you enter a duration, the target date is the assumed start of this scenario. Use the calendar days agreed with the trades; no drying or safety interval is suggested by Tradar.</Text>
    <Field label="Duration (calendar days, optional)" value={String(x.durationDays??'')} onChange={durationDays=>updateStage(x.id,{durationDays})} maxLength={3} numeric editable={!saving} placeholder="1–365 days"/>
    <Text style={s.label}>This stage depends on</Text><View style={s.options}>{[{id:'',task:'No dependency'},...(draft?.stages||[]).filter(y=>y.id!==x.id)].map(y=><MotionPressable accessibilityRole="radio" accessibilityLabel={'Depends on '+(y.task||'Untitled stage')} accessibilityState={{checked:(x.dependsOnId||'')===y.id}} key={y.id||'none'} disabled={saving} style={[s.chip,(x.dependsOnId||'')===y.id&&s.chipOn]} onPress={()=>updateStage(x.id,{dependsOnId:y.id,waitDays:y.id?(x.waitDays??'0'):null})}><Text style={[s.chipText,(x.dependsOnId||'')===y.id&&s.chipTextOn]}>{y.task||'Untitled stage'}</Text></MotionPressable>)}</View>
    {!!x.dependsOnId&&<Field label="Wait days after predecessor (0 if none)" value={String(x.waitDays??'')} onChange={waitDays=>updateStage(x.id,{waitDays})} maxLength={3} numeric editable={!saving} placeholder="Enter only agreed waiting days"/>}
    {x.status==='done'&&<Field label="Actual completed date (DD/MM/YYYY, optional)" value={x.completedOn||''} onChange={completedOn=>updateStage(x.id,{completedOn})} maxLength={10} editable={!saving} placeholder="Actual work completion"/>}
    <Field label="Private stage note (optional)" value={x.note||''} onChange={note=>updateStage(x.id,{note})} placeholder="e.g. Finish first fix before the tiles go down" multiline maxLength={600} editable={!saving}/>
    <View><Field label="Planned cost (£, optional)" value={String(x.estimate??'')} onChange={estimate=>updateStage(x.id,{estimate})} maxLength={12} numeric editable={!saving} placeholder="Leave blank if unknown"/><Field label="Recorded spend (£, optional)" value={String(x.spent??'')} onChange={spent=>updateStage(x.id,{spent})} maxLength={12} numeric editable={!saving} placeholder="Leave blank if unknown"/></View><Text style={s.label}>Status (your record)</Text>
    <View style={s.options}>{stageOrder.map(([status,name])=><MotionPressable accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{checked:x.status===status}} disabled={saving} key={status} onPress={()=>updateStage(x.id,{status,...(status!=='done'?{completedOn:undefined}:{})})} style={[s.chip,x.status===status&&s.chipOn]}><Text style={[s.chipText,x.status===status&&s.chipTextOn]}>{name}</Text></MotionPressable>)}</View>
    <View style={s.actions}>
     <MotionPressable style={[s.stageSecondary,index===0&&s.disabled]} accessibilityLabel="Move stage up" disabled={index===0||saving} onPress={()=>patch(d=>({...d,stages:moveOneJobStage(d.stages,index,-1)}))}><ArrowUp size={17} color={C.teal}/><Text style={s.outlineText}>Move up</Text></MotionPressable>
     <MotionPressable style={[s.stageSecondary,index===(draft?.stages.length||0)-1&&s.disabled]} accessibilityLabel="Move stage down" disabled={index===(draft?.stages.length||0)-1||saving} onPress={()=>patch(d=>({...d,stages:moveOneJobStage(d.stages,index,1)}))}><ArrowDown size={17} color={C.teal}/><Text style={s.outlineText}>Move down</Text></MotionPressable>
     <MotionPressable style={s.delete} accessibilityLabel="Remove this stage" disabled={saving} onPress={()=>removeStage(x)}><Trash2 size={18} color={C.coralDark}/><Text style={s.deleteText}>Remove</Text></MotionPressable>
    </View>
   </View>:null}
 </View>;
 return <View style={s.root}>
  <View style={s.header}><MotionPressable disabled={saving} onPress={back} style={s.back} accessibilityRole="button" accessibilityLabel="Go back"><ArrowLeft color={C.ink} size={22}/></MotionPressable>
   <View style={{flex:1,minWidth:0}}><Text style={s.eyebrow}>ONEJOB</Text><Text style={s.heading}>{draft?(editor?.base?'Edit project':'New project'):selected?'Project plan':'Organise the whole job'}</Text></View></View>
  {loading?<ActivityIndicator size="large" color={C.teal} style={{marginTop:60}}/>:
   loadError?<View style={s.errorCard}>
     <ClipboardList size={31} color={C.coralDark}/><Text style={s.heading}>Could not load your projects</Text><Text style={s.meta}>{loadError}</Text>
     <MotionPressable onPress={loadAgain} style={s.primary} accessibilityRole="button" accessibilityLabel="Retry loading projects"><Text style={s.primaryText}>Try again</Text></MotionPressable>
   </View>:
  <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
   {draft?<><Text style={s.intro}>Put stages in the order they need to happen. Set a target date and keep handover notes for your own reference.</Text>
     {!editor?.base?<><Text style={s.section}>Quick project templates</Text><View style={s.options}>
      {oneJobTemplates.map(t=><MotionPressable key={t.name} onPress={()=>chooseTemplate(t)} disabled={saving} accessibilityLabel={t.name} style={s.template}><Text style={s.templateText}>{t.name}</Text><Text style={s.templateSub}>{t.stages.length} trade stages</Text></MotionPressable>)}
     </View></>:null}
     <View style={s.card}><Field label="Project name" value={draft.title} onChange={title=>patch(d=>({...d,title}))} maxLength={160} editable={!saving} placeholder="e.g. Bathroom refurbishment"/>
      <Field label="Property address (optional)" value={draft.address} onChange={address=>patch(d=>({...d,address}))} maxLength={300} editable={!saving}/>
      <Field label="Private project brief (optional)" value={draft.brief} onChange={brief=>patch(d=>({...d,brief}))} multiline maxLength={1500} editable={!saving} placeholder="e.g. Replace old suite and retile the room"/>
      <Text style={s.meta}>This is your private plan. Do not add door codes or payment details. Only the chosen stage task is put into trade search; review it before sending anything.</Text>
     </View>
     <Text style={s.section}>Trade stages ({draft.stages.length}/20)</Text>
     {!draft.stages.length?<Text style={s.intro}>Add at least one stage so you know what to arrange first.</Text>:null}
     {draft.stages.length>0?<View style={s.card}><Text style={s.cardTitle}>Plan checks</Text><Text style={s.meta}>{schedule.undated.length} open stages without dates · {schedule.overdue.length} target dates passed · {schedule.dueToday.length} targets today</Text>{schedule.orderConflicts.map((c,i)=><Text key={i} style={s.errorText}>Check order: {c.later.task||'Later stage'} has an earlier target than {c.earlier.task||'the preceding stage'}. Parallel work may be fine; confirm with both trades.</Text>)}</View>:null}
     {draft.stages.length?<View style={s.card}><Text style={s.cardTitle}>Project costs · your records</Text><Text style={s.meta}>Known planned costs: {budget.knownEstimate?stageMoneyText(budget.estimatedPence/100):"Not recorded"} · recorded spend: {budget.knownSpent?stageMoneyText(budget.spentPence/100):"Not recorded"}</Text><Text style={s.meta}>{budget.missingEstimate} stage estimates not recorded · {budget.missingSpent} spend amounts not recorded</Text>{budget.invalidRecords?<Text style={s.errorText}>Review invalid amounts.</Text>:null}{budget.headroom!==null?<Text style={s.meta}>{budget.headroom<0?'Over entered budget: ':'Remaining entered budget: '}{stageMoneyText(Math.abs(budget.headroom)/100)}</Text>:<Text style={s.meta}>Remaining budget is unavailable until all stages have amounts. Unknown values are not treated as zero.</Text>}</View>:null}
     {draft.stages.map(stageEditor)}
     <MotionPressable accessibilityLabel="Add stage to project" style={[s.outline,draft.stages.length>=20&&s.disabled]} disabled={saving||draft.stages.length>=20} onPress={addStage}><Plus size={17} color={C.teal}/><Text style={s.outlineText}>Add stage to project</Text></MotionPressable>
     {saveError?<Text style={s.errorText} accessibilityLiveRegion="polite">{saveError}</Text>:null}
     {saveError.startsWith('This project changed')?<MotionPressable accessibilityLabel="Load latest project" style={s.outline} onPress={refresh}><Text style={s.outlineText}>Load latest project</Text></MotionPressable>:null}
     <MotionPressable accessibilityLabel="Save project plan" disabled={saving} style={s.primary} onPress={save}>{saving?<ActivityIndicator color={C.white}/>:<Text style={s.primaryText}>Save project plan</Text>}</MotionPressable>
    </>:selected?<><View style={s.hero}><Text style={s.heroLabel}>PROJECT WORKSPACE</Text><Text style={s.heroTitle}>{selected.title}</Text>
     {selected.address?<Text style={s.heroSub}>{selected.address}</Text>:null}
     {selected.brief?<Text style={s.heroSub}>{selected.brief}</Text>:null}
     <Text style={s.heroSub}>{completed} of {selected.stages.length} stages complete</Text>
     {selected.stages.length>0?<View accessible accessibilityRole="progressbar" accessibilityLabel="Project progress"
      accessibilityValue={{min:0,max:selected.stages.length,now:completed}} style={s.progress}>
       <View style={[s.progressFill,{width:(100*completed/selected.stages.length+'%') as `${number}%`}]}/>
     </View>:null}
    </View>
    <MotionPressable accessibilityLabel="Edit project plan" style={s.primary} disabled={saving} onPress={()=>openEditor(selected)}><Text style={s.primaryText}>Edit project plan</Text></MotionPressable>
    {selected.stages.some(stage=>stage.status!=='done')?<View style={s.card}><Text style={s.cardTitle}>Schedule attention</Text><Text style={s.meta}>{schedule.overdue.length} target dates passed · {schedule.dueToday.length} due today · {schedule.undated.length} to date</Text>{schedule.earliest?<Text style={s.meta}>Earliest open target: {schedule.earliest.task} · {stageDateLabel(schedule.earliest.targetDate)}</Text>:null}{schedule.orderConflicts.map((c,i)=><Text key={i} style={s.errorText}>Check order: {c.later.task} has an earlier target than {c.earlier.task}. Confirm whether they can overlap.</Text>)}<Text style={s.meta}>{schedule.booked} manually marked booked · {schedule.requested} enquiries. Targets are reminders in your plan, not confirmations.</Text></View>:null}
    {schedule.dependencyPlan.issues.length>0?<View style={s.card}><Text style={s.cardTitle}>Review stage dependencies</Text>{schedule.dependencyPlan.issues.map(issue=><Text key={issue} style={s.errorText}>{issue}</Text>)}</View>:schedule.dependencyPlan.rows.some(r=>r.durationDays!==null||r.dependsOnId)?<View style={s.card}><Text style={s.cardTitle}>Planned stage timing</Text><Text style={s.meta}>Based only on your entered dates, durations and dependencies. No stage dates are automatically moved or booked.</Text>{schedule.dependencyPlan.rows.filter(r=>r.durationDays!==null||r.dependsOnId).map(r=><View key={r.id}><Text style={s.projectTitle}>{selected.stages.find(x=>x.id===r.id)?.task||'Stage'}</Text>{r.dependsOnId?<Text style={s.meta}>After {r.predecessorTitle}{r.waitingOnCompletion?' · not yet marked complete':''}</Text>:null}{r.earliestStart?<Text style={s.meta}>Earliest linked start {stageDateFromISO(r.earliestStart)} · {r.dependencyBasis}</Text>:null}{r.unresolvedReason?<Text style={s.errorText}>{r.unresolvedReason}</Text>:null}{r.conflict?<Text style={s.errorText}>Entered target is earlier than the linked predecessor allows.</Text>:null}{r.scenarioFinish?<Text style={s.meta}>Scenario finish {stageDateFromISO(r.scenarioFinish)}</Text>:null}</View>)}</View>:null}
    {selected.stages.length?<View style={s.card}><Text style={s.cardTitle}>Project costs · your records</Text><Text style={s.meta}>Known planned costs: {budget.knownEstimate?stageMoneyText(budget.estimatedPence/100):"Not recorded"} · recorded spend: {budget.knownSpent?stageMoneyText(budget.spentPence/100):"Not recorded"}</Text><Text style={s.meta}>{budget.missingEstimate} stage estimates not recorded · {budget.missingSpent} spend amounts not recorded</Text>{budget.invalidRecords?<Text style={s.errorText}>Review invalid amounts.</Text>:null}{budget.headroom!==null?<Text style={s.meta}>{budget.headroom<0?'Over entered budget: ':'Remaining entered budget: '}{stageMoneyText(Math.abs(budget.headroom)/100)}</Text>:<Text style={s.meta}>Remaining budget is unavailable until all stages have amounts. Unknown values are not treated as zero.</Text>}</View>:null}
    <Text style={s.section}>Next step</Text>
    <View style={s.card}>{nextStage?<><Text style={s.cardTitle}>{nextStage.task}</Text><Text style={s.meta}>{oneJobStatuses[nextStage.status]}{stageDateLabel(nextStage.targetDate)?' · Target '+stageDateLabel(nextStage.targetDate):''}</Text>
     <Text style={s.meta}>{nextStage.status==='booked'?'Check the appointment details and mark this stage complete after the work is done.':nextStage.status==='requested'?'If you sent an enquiry, follow up in Messages. Mark the stage as booked only once agreed.':'Find a trade for this task, then keep its status up to date here.'}</Text>
     {nextStage.status==='planned'?<View style={s.actions}><MotionPressable accessibilityLabel="Find trade for next stage" onPress={()=>startStage(nextStage)} disabled={saving} style={s.stagePrimary}><Text style={s.primaryText}>Find a trade</Text><ChevronRight color={C.white} size={16}/></MotionPressable></View>:null}
    </>:<Text style={s.cardTitle}>{selected.stages.length?'All stages marked complete.':'No stages yet. Edit the plan to add one.'}</Text>}</View>
    <Text style={s.section}>Coordinate the work</Text>
    {selected.stages.map((stage,index)=><View key={stage.id} style={s.card}><View style={s.row}><View style={s.stageNumber}><Text style={s.stageNumberText}>{index+1}</Text></View><View style={{flex:1,minWidth:0}}>
     <Text style={s.projectTitle}>{stage.task}</Text><Text style={s.meta}>{stage.trade||'Trade not chosen'}{stageDateLabel(stage.targetDate)?' · Target '+stageDateLabel(stage.targetDate):''}</Text><Text style={s.status}>{oneJobStatuses[stage.status]||'To arrange'}</Text></View>{stage.status==='done'?<Check size={21} color={C.teal}/>:null}</View>
     {schedule.overdue.some(x=>x.id===stage.id)?<Text style={s.errorText}>Target date passed · check your plan</Text>:schedule.dueToday.some(x=>x.id===stage.id)?<Text style={s.status}>Target today</Text>:null}
     {stage.note?<Text style={s.meta}>Private note: {stage.note}</Text>:null}
     <View style={s.actions}>
      {stage.status!=='done'&&stage.status!=='booked'?<MotionPressable accessibilityLabel={'Find trade for '+stage.task} style={s.stageSecondary} onPress={()=>startStage(stage)} disabled={saving}><Text style={s.outlineText}>Find {stage.trade.toLowerCase()}</Text><ChevronRight color={C.teal} size={16}/></MotionPressable>:null}
      <MotionPressable accessibilityLabel={'Update '+stage.task} style={s.stageSecondary} onPress={()=>openEditor(selected,stage.id)} disabled={saving}><Text style={s.outlineText}>Update stage</Text></MotionPressable>
     </View>
    </View>)}
    <Text style={s.intro}>Statuses are your own notes, not confirmed bookings. Opening the map does not send a request or change the plan.</Text>
    {saveError?<Text style={s.errorText} accessibilityLiveRegion="polite">{saveError}</Text>:null}
    {saveError.startsWith('This project changed')?<MotionPressable accessibilityLabel="Load latest project" style={s.outline} onPress={refresh}><Text style={s.outlineText}>Load latest project</Text></MotionPressable>:null}
    <MotionPressable accessibilityLabel="Delete project" onPress={()=>deleteProject(selected)} disabled={saving} style={s.delete}><Trash2 color={C.coralDark} size={16}/><Text style={s.deleteText}>Delete project</Text></MotionPressable>
   </>:<><WorkspaceSummary kind="project" kicker="OneJob · multi-trade planning" title="One project. Every trade in order." description="Break work into stages and keep track of what has been arranged." metrics={loadError?[]:[{value:projects.length,label:'Projects'},{value:projects.reduce((n,p)=>n+p.stages.filter(x=>x.status==='done').length,0),label:'Stages completed'},{value:projects.reduce((n,p)=>n+p.stages.filter(x=>x.status!=='done').length,0),label:'Stages remaining'}]}/>
    <MotionPressable accessibilityLabel="Plan a multi-trade project" style={s.primary} onPress={()=>openEditor(null)}><Plus size={18} color={C.white}/><Text style={s.primaryText}>Plan a multi-trade project</Text></MotionPressable>
    <Text style={s.section}>Your projects</Text>
    {projects.length?projects.map(p=><MotionPressable key={p.id} accessibilityLabel={'Open project '+p.title} onPress={()=>setSelectedId(p.id)} style={s.project}><View style={s.projectIcon}><BriefcaseBusiness color={C.teal} size={23}/></View><View style={{flex:1,minWidth:0}}>
     <Text style={s.projectTitle}>{p.title}</Text><Text style={s.meta}>{p.stages.filter(x=>x.status==='done').length}/{p.stages.length} stages completed</Text><RecordProgress done={p.stages.filter(x=>x.status==='done').length} total={p.stages.length}/></View><ChevronRight size={20} color={C.teal}/></MotionPressable>):
     <View style={s.empty}><ClipboardList size={31} color={C.teal}/><Text style={s.meta}>No multi-trade projects yet. Use a bathroom or kitchen template or build your own.</Text></View>}
   </>}
  </ScrollView>}
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},header:{padding:18,flexDirection:'row',alignItems:'center',...toolInterface.header},
 back:{alignItems:'center',justifyContent:'center',...toolInterface.back},
 eyebrow:{color:C.teal,...toolInterface.kicker},heading:{color:C.ink,marginTop:4,...toolInterface.title},
 page:{paddingTop:8,paddingBottom:50,...toolInterface.content},
 hero:{backgroundColor:C.darkTeal,padding:23,gap:9,...toolInterface.hero},
 heroLabel:{color:'#B7DCD5',fontWeight:'500',letterSpacing:.4,fontSize:10},
 progress:{height:8,borderRadius:8,backgroundColor:'#31545A',marginTop:9,overflow:'hidden'},
 progressFill:{height:'100%',borderRadius:8,backgroundColor:'#BDE6D4'},
 heroTitle:{fontSize:23,fontWeight:'600',color:'#FFFFFF',lineHeight:30},
 heroSub:{fontSize:12,lineHeight:20,color:'#D9E7E4'},
 section:{color:C.ink,marginTop:23,marginBottom:12,...toolInterface.section},
 primary:{backgroundColor:C.darkTeal,alignItems:'center',justifyContent:'center',
  flexDirection:'row',gap:10,marginTop:18,paddingHorizontal:15,...toolInterface.primary},
 primaryText:{color:'#FFFFFF',...toolInterface.primaryText},
 intro:{fontSize:12,color:C.muted,lineHeight:19,marginTop:10,marginBottom:10},
 project:{padding:16,backgroundColor:'#FFFFFF',marginBottom:11,flexDirection:'row',alignItems:'center',gap:12,...theme.shadow,...toolInterface.panel},
 projectIcon:{width:46,height:46,borderRadius:16,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 projectTitle:{fontSize:15,color:C.ink,fontWeight:'600'},meta:{fontSize:11,color:C.muted,lineHeight:18,marginTop:5},
 empty:{backgroundColor:'#FFFFFF',padding:24,alignItems:'center',gap:9,...toolInterface.panel},
 card:{backgroundColor:'#FFFFFF',padding:17,marginBottom:12,...theme.shadow,...toolInterface.panel},
 field:{marginBottom:12},label:{color:C.ink,marginBottom:8,...toolInterface.label},
 input:{color:C.ink,...toolInterface.input},
 templates:{gap:9,marginBottom:15,paddingRight:20},
 template:{backgroundColor:C.tealTint,padding:15,borderRadius:18,minWidth:173},
 templateText:{fontSize:13,color:C.teal,fontWeight:'600'},templateSub:{fontSize:11,color:C.muted,marginTop:8},
 stage:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:'#FFFFFF',padding:13,marginBottom:8,...toolInterface.hero},
 number:{fontSize:13,color:C.teal,fontWeight:'600'},
 trades:{gap:7,marginTop:10,marginBottom:16},
 chip:{paddingHorizontal:12,paddingVertical:10,borderRadius:18,borderWidth:1,borderColor:C.line},
 chipOn:{backgroundColor:C.tealTint,borderColor:C.teal},
 chipText:{fontSize:12,fontWeight:'500',color:C.muted},chipTextOn:{color:C.teal},
 cardTitle:{color:C.ink,...toolInterface.section},
 outline:{backgroundColor:C.tealTint,flexDirection:'row',gap:8,
  alignItems:'center',justifyContent:'center',...toolInterface.secondary},
 outlineText:{fontSize:12,fontWeight:'600',color:C.teal},
 row:{flexDirection:'row',alignItems:'center',gap:13},
 stageNumber:{width:35,height:35,borderRadius:18,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},
 stageNumberText:{fontWeight:'500',color:C.teal},
 status:{fontSize:11,color:C.teal,fontWeight:'500',marginTop:8},
 actions:{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:16},
 stagePrimary:{flexGrow:1,paddingHorizontal:12,paddingVertical:8,backgroundColor:C.darkTeal,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,...toolInterface.primary},
 stageSecondary:{flexGrow:1,paddingHorizontal:12,paddingVertical:8,backgroundColor:C.tealTint,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5,...toolInterface.secondary},
 delete:{flexDirection:'row',gap:7,alignSelf:'center',marginTop:12,padding:15},
 deleteText:{color:C.coralDark,fontSize:12,fontWeight:'600'},
 options:{flexDirection:'row',flexWrap:'wrap',gap:8,marginBottom:14},disabled:{opacity:.45},errorText:{color:C.coralDark,fontSize:13,lineHeight:20,marginVertical:12},
 errorCard:{margin:19,padding:22,backgroundColor:'#FFFFFF',borderRadius:24,
   alignItems:'center',gap:11,...theme.shadow},
});
