import React,{useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {Alert,AppState,BackHandler,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {ArrowLeft,BriefcaseBusiness,ChevronRight,FlaskConical,MessageCircle,RotateCcw,Send} from 'lucide-react-native';
import {PhoneKeyboardFrame,usePhoneKeyboard} from './PhoneLayout';
import {theme} from './theme';
import JobStageActions from './JobStageActions';
import TradarrAdminGateway from './TradarrAdminGateway';
import {supabase} from './lib/supabase';
import {withRequestDeadline} from './lib/requestDeadline.mjs';
import {makeClientWriteId} from './lib/confirmedWrite.mjs';
import {createSandboxReplication,type SandboxReplication} from './lib/adminSandboxReplication';
import {stageActions,type StageTool} from './lib/jobStageTools';
import {
 advanceSandboxJob,canReplyInSandbox,createSandbox,createSandboxPack,sandboxPacks,sandboxPackId,jobGroup,markSandboxRead,openingDescription,sandboxStages,
 sandboxTransitions,sendSandboxReply,stageName,toExistingJobStage,unreadCount,
 type SandboxJob,type SandboxRole,type SandboxState,type SandboxView
} from './lib/adminSandbox';

const C=theme.colors;
const money=(pence:number)=>'£'+(pence/100).toFixed(2);
const groups=[['all','All stages'],['offers','Offers'],['active','Active'],['past','Past']] as const;
type Group=typeof groups[number][0];
const timeLabel=(time:string)=>time.includes('T')?new Date(time).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):time;
const roleName=(role:SandboxRole)=>role==='customer'?'Customer':'Tradesperson';
export function AdminSandboxEntry({view,onOpen}:{view:SandboxView;onOpen:()=>void}){
 return <Pressable onPress={onOpen} accessibilityRole="button"
  accessibilityLabel={'Open Admin Sandbox '+(view==='jobs'?'Jobs':'Inbox')}
  style={({pressed})=>[s.entry,pressed&&s.pressed]}>
  <FlaskConical color={C.teal} size={20}/>
  <View style={s.fill}><Text style={s.entryTitle}>Admin sandbox</Text>
   <Text style={s.small}>Test {view==='jobs'?'jobs':'messages'} only</Text></View>
  <ChevronRight color={C.teal} size={18}/>
 </Pressable>;
}
function Pill({title,selected,onPress}:{title:string;selected:boolean;onPress:()=>void}){
 return <Pressable accessibilityRole="tab" accessibilityState={{selected}} onPress={onPress}
  style={({pressed})=>[s.pill,selected&&s.pillOn,pressed&&s.pressed]}>
  <Text style={[s.pillText,selected&&s.pillTextOn]}>{title}</Text>
 </Pressable>;
}
function Action({title,onPress,primary=false,disabled=false}:{title:string;onPress:()=>void;primary?:boolean;disabled?:boolean}){
 return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled} accessibilityState={{disabled}}
  style={({pressed})=>[s.action,primary&&s.actionPrimary,disabled&&s.disabled,pressed&&s.pressed]}>
  <Text style={[s.actionText,primary&&s.actionTextPrimary]}>{title}</Text>
 </Pressable>;
}
function StageLabel({stage}:{stage:string}){return <Text style={s.badge}>{stageName(stage)}</Text>;}
function ToolContent({job,tool}:{job:SandboxJob;tool:StageTool}){
 const stage=toExistingJobStage(job.stage);
 const priced=job.amountPence!==null;
 const deposit=job.depositPence??0;
 if(tool==='invoice'||tool==='quotes'||tool==='followup')return <>
  <Text style={s.bodyCopy}>{tool==='quotes'?'Fictional quote for '+job.title:tool==='followup'?'Any balance reminder stays in this sandbox.':'Fictional invoice for '+job.title}</Text>
  <Text style={s.bodyCopy}>{priced?'Total: '+money(job.amountPence!):'No test price recorded.'}</Text>
  {tool!=='quotes'&&priced?<><Text style={s.bodyCopy}>Deposit: {money(deposit)}</Text>
   <Text style={s.bodyCopy}>Outstanding: {money(stage==='paid'?0:Math.max(0,job.amountPence!-deposit))}</Text></>:null}
  <Text style={s.small}>No invoice, payment or reminder leaves this sandbox.</Text>
 </>;
 if(tool==='appointment'||tool==='diary'||tool==='route')return <>
  <Text style={s.bodyCopy}>{stage==='visit'?'Proposed · not confirmed':stage==='cancelled'||stage==='expired'?'Closed · no appointment or travel':tool==='route'?'Arrival update · example only':'Confirmed test appointment'}</Text>
  <Text style={s.bodyCopy}>{job.area} · exact location not stored</Text>
  <Text style={s.small}>Open the fictional thread to see any agreed time or site-access instructions. No live location is shared.</Text>
 </>;
 return <>
  <Text style={s.bodyCopy}>{job.summary}</Text>
  <Text style={s.bodyCopy}>{tool==='materials'?'Confirm job-specific parts in the fictional chat before marking work ready.':
   tool==='handover'||tool==='review'?'Check the fictional handover and any reported snags in this job’s chat.':
   tool==='rams'?'Discuss access, preparation and tidy-up in the fictional thread.':'Use the linked conversation to review the context for this job.'}</Text>
 </>;
}
type Props={role:SandboxRole;view:SandboxView;goBack:()=>void};
type LocalMemory={seen:SandboxState['seen'];drafts:Map<string,string>};
const emptySeen=():SandboxState['seen']=>({customer:{},tradesperson:{}});
export function createLocalSandboxMemory():LocalMemory{return {seen:emptySeen(),drafts:new Map()};}
export default function AdminSandboxSession({userId,role,view,goBack}:Props&{userId:string}){
 const memory=useRef(createLocalSandboxMemory());
 const approvedToken=useRef<string|null>(null);
 const [replication]=useState(()=>{
  const scoped=async<T,>(execute:(token:string)=>PromiseLike<T>)=>{
   const token=approvedToken.current;
   const candidate=await supabase.auth.getSession();
   if(!token||candidate.error||candidate.data.session?.access_token!==token||candidate.data.session.user.id!==userId)
    return {data:null,error:{code:'42501'}};
   // Pin the request to this owner even if the global auth session changes
   // while the SDK schedules the HTTP call. The database rechecks AAL2 + staff.
   return execute(token);
  };
  return createSandboxReplication({
   read:()=>withRequestDeadline(()=>scoped(token=>supabase.rpc('tradarr_admin_sandbox_read')
    .setHeader('Authorization','Bearer '+token)),8500,'Read timed out'),
   write:input=>withRequestDeadline(()=>scoped(token=>supabase.rpc('tradarr_admin_sandbox_write',input)
    .setHeader('Authorization','Bearer '+token)),8500,'Write acknowledgement timed out'),
   id:makeClientWriteId,
  });
 });
 // All sync calls begin only while the same owner is verified in the MFA gate.
 // The replica stays in this screen's memory across a foreground recheck.
 return <TradarrAdminGateway goBack={goBack} expectedUserId={userId} sandbox
  renderApproved={token=>{
   approvedToken.current=token;
   return <ApprovedSandbox initialRole={role} initialView={view} goBack={goBack} memory={memory} replication={replication}/>;
  }}/>;
}
export function ApprovedSandbox({initialRole,initialView,goBack,memory,replication}:{
 initialRole:SandboxRole;initialView:SandboxView;goBack:()=>void;memory:React.RefObject<LocalMemory>;replication:SandboxReplication;
}){
 const shared=useSyncExternalStore(replication.subscribe,replication.getSnapshot,replication.getSnapshot);
 const [,rerenderLocal]=useState(0);
 const [role,setRole]=useState(initialRole);
 const [view,setView]=useState<SandboxView>(initialView);
 const [selected,setSelected]=useState<string|null>(null);
 const [tool,setTool]=useState<StageTool|null>(null);
 const [group,setGroup]=useState<Group>('all');
 const [stageFilter,setStageFilter]=useState<string|null>(null);
 const [filterStages,setFilterStages]=useState(false);
 const [query,setQuery]=useState('');
 const [showPacks,setShowPacks]=useState(false);
 const currentPack=sandboxPackId(shared.jobs);
 const priorPack=useRef(currentPack);
 useEffect(()=>{if(priorPack.current!==currentPack){priorPack.current=currentPack;memory.current.drafts.clear();memory.current.seen=emptySeen();setSelected(null);setTool(null);setQuery('');setGroup('all');setStageFilter(null);}},[currentPack,memory]);
 const chatScroll=useRef<React.ElementRef<typeof ScrollView>>(null);
 const ready=shared.status==='ready'&&!shared.saving&&!shared.pending;
 const draftKey=role+':'+(selected||'');
 const draft=memory.current.drafts.get(draftKey)||'';
 const state:SandboxState={jobs:shared.jobs,seen:memory.current.seen};
 const {width,height,fontScale}=useWindowDimensions();
 const keyboard=usePhoneKeyboard();
 const hideSwitcher=!!(selected&&view==='inbox'&&keyboard.shown&&height-keyboard.height<485);
 const compact=width<350||fontScale>1.3;
 const selectedJob=state.jobs.find(row=>row.id===selected);
 const changeDraft=(input:string)=>{
  if(input)memory.current.drafts.set(draftKey,input);
  else memory.current.drafts.delete(draftKey);
  rerenderLocal(n=>n+1);
 };
 useEffect(()=>{
  let active=true;
  const refresh=()=>{
   if(active&&(!AppState.currentState||AppState.currentState==='active'))void replication.refresh();
  };
  refresh();
  const timer=setInterval(refresh,4000);
  const listener=AppState.addEventListener('change',next=>{if(next==='active')refresh();});
  return()=>{active=false;clearInterval(timer);listener.remove();};
 },[replication]);
 useEffect(()=>{
  if(!selectedJob||view!=='inbox')return;
  const marked=markSandboxRead({jobs:shared.jobs,seen:memory.current.seen},selectedJob.id,role);
  if(marked.seen!==memory.current.seen){
   memory.current.seen=marked.seen;
   rerenderLocal(n=>n+1);
  }
 },[selectedJob,shared.jobs,memory,role,view]);
 const select=(id:string,next:SandboxView)=>{setSelected(id);setTool(null);setView(next);};
 const switchRole=(next:SandboxRole)=>{if(role!==next){setRole(next);setTool(null);}};
 const switchView=(next:SandboxView)=>{
  if(next!==view){setView(next);setSelected(null);setTool(null);setQuery('');}
 };
 const confirmExit=()=>Alert.alert('Leave the admin sandbox?',
  shared.pending?'A save is not confirmed yet. Retry it before leaving to check whether it reached the website.':
  'Confirmed test changes stay synced. Any unsent drafts are discarded when you leave.',
  [{text:'Keep testing',style:'cancel'},{text:'Leave sandbox',onPress:goBack}]);
 const back=()=>{
  if(tool){setTool(null);return;}
  if(selected){setSelected(null);return;}
  confirmExit();
 };
 useEffect(()=>{
  const sub=BackHandler.addEventListener('hardwareBackPress',()=>{back();return true;});
  return()=>sub.remove();
 });
 const loadPack=(id:string,label:string)=>{
  if(!ready)return;
  Alert.alert('Load '+label+'?', 'Replace the 13 current test jobs and chats on both devices? Existing sandbox replies will be removed. Real jobs are unaffected.',[{text:'Cancel',style:'cancel'},{text:'Load scenarios',onPress:()=>{void replication.change(()=>createSandboxPack(id),()=>{memory.current.drafts.clear();memory.current.seen=emptySeen();setSelected(null);setTool(null);setQuery('');setGroup('all');setStageFilter(null);setShowPacks(false);});}}]);
 };
 const reset=()=>{
  if(!ready)return;
  Alert.alert('Reset test jobs and messages?',
   'This restores the original 13 mixed example jobs on this app and the website. Only this admin account’s sandbox changes are removed.',
   [{text:'Cancel',style:'cancel'},{text:'Reset sandbox',style:'destructive',onPress:()=>{void replication.change(createSandbox,()=>{
    memory.current.seen=emptySeen();memory.current.drafts.clear();setSelected(null);setTool(null);setQuery('');setGroup('all');setStageFilter(null);
   });}}]);
 };
 const submit=()=>{
  if(!selectedJob||!canReplyInSandbox(selectedJob)||!draft.trim()||!ready)return;
  const submitted=draft;
  void replication.change(old=>sendSandboxReply(old,selectedJob.id,role,submitted,new Date().toISOString()),()=>{
   // A concurrent edit to the typed draft survives receipt of the older send.
   if(memory.current.drafts.get(draftKey)===submitted)memory.current.drafts.delete(draftKey);
  });
 };
 const unread=state.jobs.reduce((sum,row)=>sum+unreadCount(state,row,role),0);
 const jobs=state.jobs.filter(row=>{
  if(view==='jobs'){
   if(stageFilter&&row.stage!==stageFilter)return false;
   if(group!=='all'&&jobGroup(row.stage)!==group)return false;
  }
  return !query.trim()||[row.title,row.trade,row.id,openingDescription(row,role),
    ...row.messages.slice(-1).map(message=>message.text)].some(value=>value.toLowerCase().includes(query.trim().toLowerCase()));
 });
 const stage=selectedJob&&toExistingJobStage(selectedJob.stage);
 const available=stage?stageActions(role,stage):[];
 return <PhoneKeyboardFrame style={s.root}>
  <View style={s.header}>
   <Pressable accessibilityRole="button" accessibilityLabel={selected?'Back':'Leave admin sandbox'} onPress={back} style={s.iconButton}>
    <ArrowLeft size={22} color={C.ink}/>
   </Pressable>
   <View style={s.fill}><Text style={s.kicker}>ADMIN SANDBOX · TEST DATA</Text>
    <Text style={s.heading}>{tool?available.find(item=>item.key===tool)?.label:view==='jobs'?'Jobs':'Inbox'}</Text></View>
   <Pressable accessibilityRole="button" accessibilityLabel="Reset sandbox" disabled={!ready} accessibilityState={{disabled:!ready}} onPress={reset} style={[s.iconButton,!ready&&s.disabled]}>
    <RotateCcw size={20} color={C.teal}/>
   </Pressable>
  </View>
  <View style={s.banner}><FlaskConical size={18} color={C.teal}/><Text style={s.bannerCopy}>
   Fictional jobs and chats sync with the website. Nothing is sent to real people or charged.
  </Text></View>
  {shared.status!=='ready'||shared.pending||shared.note?<View style={s.syncNotice}>
    <Text accessibilityLiveRegion="polite" style={s.small}>{shared.saving?'Saving to your shared sandbox…':shared.note||
     (shared.status==='loading'?'Loading your shared sandbox…':'Save not confirmed.')}</Text>
    {!shared.saving&&shared.pending&&shared.status!=='denied'?<Action title="Retry save" onPress={()=>{void replication.retry()}}/>:null}
    {!shared.saving&&!shared.pending&&shared.status!=='ready'&&shared.status!=='loading'?<Action title="Retry sync" onPress={()=>{void replication.refresh()}}/>:null}
    {shared.pending&&shared.status==='denied'?<Action title="Check access again" onPress={()=>{void replication.refresh()}}/>:null}
  </View>:null}
  {!hideSwitcher?<><View style={[s.pills,compact&&s.stack]}>{(['customer','tradesperson'] as const).map(item=><Pill key={item}
   title={roleName(item)} selected={role===item} onPress={()=>switchRole(item)}/>)}</View>
  <View style={s.pills}>
   <Pill title="Jobs" selected={view==='jobs'} onPress={()=>switchView('jobs')}/>
   <Pill title={unread?'Messages · '+unread:'Messages'} selected={view==='inbox'} onPress={()=>switchView('inbox')}/>
  </View></>:null}
  {selectedJob&&view==='inbox'?<>
   <View style={s.threadTitle}><View style={s.fill}><Text style={s.title}>{openingDescription(selectedJob,role)}</Text>
    <Text style={s.small}>{selectedJob.id} · {selectedJob.title}</Text></View>
    <Action title="View test job" onPress={()=>select(selectedJob.id,'jobs')}/>
   </View>
   <ScrollView ref={chatScroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.list}
    onContentSizeChange={()=>chatScroll.current?.scrollToEnd({animated:false})}>
    {selectedJob.messages.map((message,index)=>message.from==='system'?
     <Text key={index} style={s.system}>{message.text}</Text>:
     <View key={index} style={[s.bubble,message.from===role?s.outgoing:s.incoming]}>
      <Text style={[s.author,message.from===role&&s.outCopy]}>{message.from===role?'You · '+roleName(role):openingDescription(selectedJob,role)}</Text>
      <Text style={[s.bodyCopy,message.from===role&&s.outCopy]}>{message.text}</Text>
      <Text style={[s.time,message.from===role&&s.outCopy]}>{timeLabel(message.time)}</Text>
     </View>)}
   </ScrollView>
   {canReplyInSandbox(selectedJob)?<View style={s.composer}>
    <TextInput value={draft} onChangeText={changeDraft}
     placeholder="Write a test reply…" placeholderTextColor={C.muted} maxLength={1000} multiline
     style={[s.input,s.fill]} accessibilityLabel="Test reply"/>
    <Pressable disabled={!draft.trim()||!ready} accessibilityRole="button" accessibilityLabel="Send test reply"
     accessibilityState={{disabled:!draft.trim()||!ready}} onPress={submit} style={[s.send,(!draft.trim()||!ready)&&s.disabled]}>
     <Send size={20} color="#FFFFFF"/>
    </Pressable>
   </View>:<Text style={s.system}>This closed test thread is read-only.</Text>}
  </>:<ScrollView key={selectedJob?.id??view} style={s.fill} contentContainerStyle={s.list} keyboardShouldPersistTaps="handled">
   {selectedJob&&stage?<><View style={s.hero}>
    <Text style={s.heroKicker}>{selectedJob.id} · {selectedJob.trade}</Text>
    <Text style={s.heroTitle}>{selectedJob.title}</Text><Text style={s.heroCopy}>{selectedJob.area} · {openingDescription(selectedJob,role)}</Text>
    <StageLabel stage={selectedJob.stage}/>
   </View>
   <View style={s.card}>
    {tool?<ToolContent job={selectedJob} tool={tool}/>:<><Text style={s.title}>Job brief</Text><Text style={s.bodyCopy}>{selectedJob.summary}</Text></>}
    <Action title="Open linked test conversation" primary onPress={()=>select(selectedJob.id,'inbox')}/>
   </View>
   {tool?null:<>
    <JobStageActions role={role} stage={stage} actions={Object.fromEntries(available.map(item=>[item.key,()=>setTool(item.key)]))} demo/>
    <View style={s.card}><Text style={s.title}>Test the next step</Text>
    {sandboxTransitions(selectedJob.stage,role).length?
     sandboxTransitions(selectedJob.stage,role).map(step=><Action key={step.next} title={step.label}
      disabled={!ready} onPress={()=>{void replication.change(old=>advanceSandboxJob(old,selectedJob.id,selectedJob.stage,step.next,role,new Date().toISOString()))}}/>):
     <Text style={s.bodyCopy}>{['paid','cancelled','expired'].includes(stage)?'This job is closed. The conversation remains available for review.':'No test action for this role at the moment. Switch roles to see the other side.'}</Text>}
    </View>
   </>}
   </>:shared.revision===null?null:<>
   <View style={s.card}><Text style={s.title}>Job scenarios</Text><Text style={s.small}>{sandboxPacks.find(pack=>pack.id===currentPack)?.label} · 13 stages per set</Text>
    <Action title={showPacks?'Hide scenario sets':'Choose job type'} disabled={!ready} onPress={()=>setShowPacks(v=>!v)}/>
    {showPacks?<View style={s.filters}>{sandboxPacks.map(pack=><Pill key={pack.id} title={pack.label} selected={currentPack===pack.id} onPress={()=>loadPack(pack.id,pack.label)}/>)}</View>:null}
   </View>
   <TextInput value={query} onChangeText={setQuery} placeholder={view==='jobs'?'Search test jobs':'Search test conversations'}
    placeholderTextColor={C.muted} accessibilityLabel={view==='jobs'?'Search test jobs':'Search test conversations'} style={s.input}/>
   {view==='jobs'?<>
    <View style={s.filters}>{groups.map(([id,label])=><Pill key={id} title={label} selected={group===id}
     onPress={()=>{setGroup(id);setStageFilter(null);}}/>)}</View>
    <Action title={stageFilter?'Stage: '+stageName(stageFilter):'Filter by stage'} onPress={()=>setFilterStages(!filterStages)}/>
    {filterStages?<View style={s.filters}>
     <Pill title="Any stage" selected={!stageFilter} onPress={()=>{setStageFilter(null);setFilterStages(false);}}/>
     {sandboxStages.map(item=><Pill key={item.id} title={item.label} selected={stageFilter===item.id}
      onPress={()=>{setGroup('all');setStageFilter(item.id);setFilterStages(false);}}/>)}
    </View>:null}
   </>:null}
   <Text style={s.kicker}>{jobs.length} {view==='jobs'?'TEST JOBS':'TEST CONVERSATIONS'} · {roleName(role).toUpperCase()} VIEW</Text>
   {jobs.length?jobs.map(job=>{
    const count=unreadCount(state,job,role);
    const latest=job.messages[job.messages.length-1];
    const label=view==='jobs'?job.title:openingDescription(job,role);
    return <Pressable key={job.id} accessibilityRole="button"
     accessibilityLabel={(view==='jobs'?'Open test job ':'Open test conversation for ')+job.title}
     style={({pressed})=>[s.row,pressed&&s.pressed]} onPress={()=>select(job.id,view)}>
     {view==='jobs'?<BriefcaseBusiness color={C.teal} size={21}/>:<MessageCircle color={C.teal} size={21}/>}
     <View style={s.fill}><Text style={s.title}>{label}</Text>
      <Text style={s.small}>{job.id} · {view==='jobs'?job.trade+' · '+job.area:job.title}</Text>
      <StageLabel stage={job.stage}/>
      {view==='inbox'&&latest?<Text style={s.small} numberOfLines={2}>{latest.text}</Text>:null}</View>
     {view==='inbox'&&count?<Text style={s.unread} accessibilityLabel={count+' unread test messages'}>{count}</Text>:<ChevronRight color={C.teal} size={18}/>}
    </Pressable>;
   }):<Text style={s.bodyCopy}>No test results match these filters.</Text>}
   </>}
  </ScrollView>}
 </PhoneKeyboardFrame>;
}

const s=StyleSheet.create({
 root:{flex:1,backgroundColor:C.customerBackground},fill:{flex:1,minWidth:0},stack:{flexDirection:'column'},
 pressed:{opacity:.76},entry:{minHeight:50,flexDirection:'row',alignItems:'center',gap:10,
  borderRadius:15,paddingHorizontal:12,paddingVertical:8,backgroundColor:'#F3EEE3',marginBottom:8},
 entryTitle:{fontWeight:'900',color:C.darkTeal,fontSize:13},
 header:{padding:12,gap:10,flexDirection:'row',alignItems:'center'},heading:{fontWeight:'900',fontSize:24,color:C.ink},
 kicker:{fontSize:10,letterSpacing:1,fontWeight:'900',color:C.teal},iconButton:{width:48,height:48,
  justifyContent:'center',alignItems:'center',borderRadius:14,backgroundColor:'#FFFFFF'},
 banner:{backgroundColor:'#EBF2EC',borderRadius:12,padding:9,marginHorizontal:12,marginBottom:6,gap:7,alignItems:'center',flexDirection:'row'},
 bannerCopy:{flex:1,minWidth:0,color:C.teal,fontWeight:'700',fontSize:12},
 syncNotice:{marginHorizontal:12,padding:8,borderRadius:12,marginBottom:6,gap:6,backgroundColor:'#F3EEE3'},
 pills:{flexDirection:'row',gap:6,marginHorizontal:12,marginBottom:6},
 pill:{minHeight:45,flexGrow:1,flexShrink:1,justifyContent:'center',alignItems:'center',
  paddingHorizontal:9,paddingVertical:7,borderRadius:12,backgroundColor:'#ECF1EE'},
 pillOn:{backgroundColor:C.darkTeal},pillText:{fontSize:13,fontWeight:'800',color:C.teal,textAlign:'center'},pillTextOn:{color:'#FFFFFF'},
 list:{padding:12,gap:9,paddingBottom:24},filters:{flexDirection:'row',flexWrap:'wrap',gap:6},
 input:{minHeight:46,maxHeight:112,borderRadius:13,backgroundColor:'#FFFFFF',borderWidth:1,
  borderColor:'#D1DFDA',padding:10,color:C.ink,fontSize:14},
 row:{backgroundColor:'#FFFFFF',borderRadius:15,padding:12,minHeight:65,gap:9,flexDirection:'row',alignItems:'center'},
 title:{fontSize:16,fontWeight:'800',color:C.ink},small:{fontSize:12,color:C.muted,marginTop:3},
 badge:{color:C.teal,fontWeight:'800',fontSize:12,alignSelf:'flex-start',backgroundColor:'#E2F0E9',
  borderRadius:9,paddingHorizontal:8,paddingVertical:4,marginVertical:5,overflow:'hidden'},
 unread:{color:'#FFFFFF',backgroundColor:C.teal,overflow:'hidden',textAlign:'center',borderRadius:11,minWidth:21,padding:3,fontWeight:'900',fontSize:11},
 hero:{backgroundColor:C.darkTeal,borderRadius:19,padding:15,gap:8},
 heroKicker:{color:'#BDE7D2',fontSize:12,fontWeight:'800'},heroTitle:{color:'#FFFFFF',fontSize:25,fontWeight:'900'},
 heroCopy:{color:'#D0E6DD',fontSize:14},card:{backgroundColor:'#FFFFFF',borderRadius:16,padding:13,gap:10},
 bodyCopy:{fontSize:14,color:C.ink,lineHeight:21},action:{minHeight:44,borderRadius:12,padding:10,
  justifyContent:'center',alignItems:'center',backgroundColor:'#E8F0EC'},actionPrimary:{backgroundColor:C.teal},
 actionText:{fontSize:13,fontWeight:'800',color:C.teal,textAlign:'center'},actionTextPrimary:{color:'#FFFFFF'},
 threadTitle:{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center',paddingHorizontal:12,paddingVertical:7},
 bubble:{padding:10,maxWidth:'85%',gap:4,borderRadius:14},incoming:{alignSelf:'flex-start',backgroundColor:'#FFFFFF'},
 outgoing:{alignSelf:'flex-end',backgroundColor:C.teal},outCopy:{color:'#FFFFFF'},author:{fontSize:12,fontWeight:'800',color:C.teal},
 time:{fontSize:10,color:C.muted},system:{fontSize:12,fontWeight:'800',color:C.teal,textAlign:'center',padding:6},
 composer:{flexDirection:'row',alignItems:'flex-end',gap:8,paddingHorizontal:12,paddingBottom:10},
 send:{width:48,height:48,alignItems:'center',justifyContent:'center',backgroundColor:C.teal,borderRadius:13},disabled:{opacity:.44},
});
