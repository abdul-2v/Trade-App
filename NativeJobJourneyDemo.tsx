import React,{useEffect,useState} from 'react';
import {BackHandler,Pressable,ScrollView,StatusBar,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {SafeAreaProvider,SafeAreaView,initialWindowMetrics} from 'react-native-safe-area-context';
import {ArrowLeft,BriefcaseBusiness,Check,ChevronRight,ClipboardList,MapPin,ShieldCheck} from 'lucide-react-native';
import JobStageActions from './JobStageActions';
import {balance,demoJob as job,gbp,stages,subtotal,total,vat,stageActions,type JobRole,type JobStage,type StageTool} from './lib/jobStageTools';
const scope='Remove the dripping tap, fit its replacement and new connectors, and test for leaks. Cabinet repairs are excluded.';
const access='Clear the cupboard beneath the sink. Use the front entrance. The stopcock location will be confirmed on arrival.';
const handover='Tested hot and cold flow and checked both connector joints. No drips observed at handover.';
const customerName=(role:JobRole)=>role==='customer'?job.trade:job.customer;
const roleStage:Record<JobStage,[string,string]> = {
 posted:['Your brief is ready for nearby tradespeople. No appointment is booked.','A new plumbing request is waiting to be matched.'],
 offer:['Cedar Plumbing is interested in the work. This is not yet a booking.','The kitchen tap job is in your offers. Check the scope before taking it on.'],
 quote:['Check the work included and price before deciding.','You sent the itemised proposal. The customer has not yet approved it.'],
 visit:['The suggested time is not booked. Check whether it works for you.','You proposed a visit time. It stays unconfirmed until the customer agrees.'],
 booked:['The appointment is confirmed. You can check access notes before the visit.','This visit is confirmed in your diary. Check the supply list before you set out.'],
 en_route:['Cedar Plumbing is on the way. The ETA is an example, not live GPS.','The customer can see the example ETA. Check access and your diary before arrival.'],
 arrived:['Your tradesperson has arrived. Check the work agreed before they begin.','Check isolation and site access with the customer before starting.'],
 in_progress:['The work is underway. You can check what was agreed and what will be handed over.','Keep the materials checklist and risk notes up to date while you work.'],
 completed:['The tradesperson marked the repair complete. Check the handover and aftercare.','Handover checks are ready to share. Prepare the final bill when you are ready.'],
 invoice:['The deposit has cleared. Review the bill and the remaining balance.','This invoice is awaiting the final balance. Any follow-up would be reviewed first.'],
 paid:['The job is paid in full. Keep the receipt and check the aftercare notes.','The ledger records the full payment. The job remains visible in completed work.'],
 cancelled:['You closed the request before work started. No payment was taken.','This request was withdrawn before the visit. Nothing is booked or payable.'],
 expired:['The offer expired before an appointment was confirmed. No payment was taken.','The response window ended. Reuse the brief if the customer requests it again.'],
};
type Detail={heading:string;summary:string;items:[string,string][]};
function detailFor(action:StageTool,stage:JobStage,role:JobRole):Detail{
 const isQuote=action==='quotes',isPaid=stage==='paid',isDraft=stage==='posted'||stage==='offer'||stage==='expired'||stage==='completed';
 switch(action){
  case 'firstFix':return {heading:'FirstFix repair brief',summary:'Describe the symptom before arranging the visit.',items:[['Problem','Kitchen mixer tap drips from the spout when turned off.'],['Pattern','Intermittent; first noticed three days ago.'],['Access',access],['Photos','No images shared in this preview.']]};
  case 'request':case 'offers':return {heading:action==='request'?'Job brief':'Job offer',summary:scope,items:[['Trade','Plumber'],['Location',job.location+' · example area only'],['Other party',customerName(role)],['State',stages.find(x=>x[0]===stage)![1]]]};
  case 'appointment':case 'diary':return {heading:action==='diary'?'Diary appointment':'Appointment',summary:'Check what is booked and what still needs confirming.',items:stage==='cancelled'?[['Status','Closed · no appointment'],['Location',job.location]]:[['Slot',job.slot],['Status',stage==='visit'?'Proposed · not confirmed':'Confirmed'],['Access',access]]};
  case 'scope':return {heading:'Job scope',summary:scope,items:[['Included','Tap replacement, two connectors, new seals and leak test.'],['Excluded','Cabinet repairs or replacement pipework.'],['Handover','Demonstrate operation and revisit only if a fault returns.']]};
  case 'route':return {heading:'Journey and ETA',summary:'Example ETA only. Nothing in this preview requests GPS or a route.',items:[['Estimated arrival',job.estimate],['Area',job.location],['Access',access]]};
  case 'materials':return {heading:'Materials checklist',summary:'Parts linked to the kitchen tap job.',items:[['2 × flexible connectors','Ready · '+gbp(job.parts)+' each'],['Replacement mixer tap','Customer supplied · check fit'],['Seal kit','Ready · included in labour'],['Purchasing','This is a checklist, not an order.']]};
  case 'handover':case 'rams':case 'review':return {heading:action==='rams'?'Job paperwork':action==='review'?'Review and aftercare':'Handover and snags',
   summary:action==='rams'?'Example risk assessment for this job.':stage==='in_progress'?'Prepare handover checks; the work has not been marked complete.':handover,
   items:action==='rams'?[['Before work','Agree where to isolate the water and keep the work area clear.'],['During work','Protect cupboard surfaces; dry any spills.'],['Before handover','Check both joints and show the customer how the tap operates.']]:[['Leak test',stage==='in_progress'?'To do':'Passed in this example'],['Open snags','None recorded in this example'],['Aftercare','If a leak returns, stop using the tap and contact the installer.']]};
  case 'followup':return {heading:'Follow-up review',summary:isPaid?'Payment recorded. No payment reminder due.':'Balance due. Review the job and message before contacting the customer.',items:[['Job',job.reference],['Outstanding',gbp(isPaid?0:balance)],['Next action',isPaid?'Keep receipt for the customer':'Review a reminder draft'],['Delivery','Nothing has been sent.']]};
  case 'quotes':case 'invoice':return {heading:isQuote?'Itemised quote':isPaid?'Invoice and receipt':'Invoice breakdown',
   summary:isQuote?(isDraft?'Draft estimate · not sent':stage==='quote'?'Awaiting the customer’s decision':'Quote accepted · scope and price agreed'):isPaid?'Paid in full in this example.':isDraft?'Review before issuing the bill.':'Deposit received; final balance due.',
   items:[['Labour',gbp(job.labour)],['2 connectors · '+gbp(job.parts)+' each',gbp(job.parts*job.quantity)],
    ['Subtotal',gbp(subtotal)],['VAT · 20%',gbp(vat)],['Total',gbp(total)],
    [isQuote?'Proposed deposit':'Deposit',gbp(job.deposit)],[isPaid&&!isQuote?'Final payment':'Remaining balance',gbp(balance)],
    ...((isPaid&&!isQuote)?[['Outstanding',gbp(0)] as [string,string]]:[])]};
 }
}
function Journey(){
 const [role,setRole]=useState<JobRole>('customer');
 const [stage,setStage]=useState<JobStage>('posted');
 const [focus,setFocus]=useState<StageTool|null>(null);
 const [picker,setPicker]=useState(true);
 const {width,fontScale}=useWindowDimensions();
 const stacked=width<350||fontScale>1.25;
 const stageIndex=stages.findIndex(entry=>entry[0]===stage),phase=stages[stageIndex];
 const phaseLabel=roleStage[stage][role==='customer'?0:1];
 const orderedStages=stages.filter(item=>item[0]!=='cancelled'&&item[0]!=='expired');
 const planned=stageIndex>=stages.findIndex(item=>item[0]==='visit')&&stageIndex<orderedStages.length;
 const advanced=stageIndex<orderedStages.length-1?orderedStages[stageIndex+1]:null;
 const disabledProgress=stage==='cancelled'||stage==='expired';
 const detail=focus?detailFor(focus,stage,role):null;
 const actions=Object.fromEntries(stageActions(role,stage).map(a=>[a.key,()=>setFocus(a.key)]));
 const close=()=>focus?setFocus(null):setPicker(true);
 useEffect(()=>{
  if(picker)return;
  const subscription=BackHandler.addEventListener('hardwareBackPress',()=>{close();return true;});
  return ()=>subscription.remove();
 },[focus,picker]);
 const skin=role==='customer'?s.customer:s.trade;
 return <SafeAreaView style={[s.root,skin]}>
  <StatusBar barStyle="dark-content"/>
  <View style={s.header}>
   {!picker?<Pressable style={s.back} accessibilityRole="button" accessibilityLabel={focus?'Back to example job':'Back to example stages'} onPress={close}><ArrowLeft size={23} color="#193D40"/></Pressable>:null}
   <View style={s.stretch}><Text style={s.kicker}>TRADARR / PREVIEW</Text><Text style={s.headline}>{detail?detail.heading:picker?'Job journeys':'Job details'}</Text></View>
  </View>
  <ScrollView key={detail?.heading??(picker?'stages':stage)} style={s.stretch} contentContainerStyle={s.body} showsVerticalScrollIndicator>
   <View style={s.safety}><ShieldCheck size={18} color="#245758"/><Text style={s.safetyCopy}>Fictional data. No messages, marketplace updates or payments.</Text></View>
   <View style={[s.switcher,stacked&&s.column]}>
    {(['customer','tradesperson'] as const).map(view=><Pressable key={view} accessibilityRole="tab" accessibilityState={{selected:role===view}}
     onPress={()=>{setRole(view);setFocus(null)}} style={[s.tab,role===view&&s.tabOn]}><Text style={[s.tabCopy,role===view&&s.tabCopyOn]}>{view==='customer'?'Customer':'Tradesperson'}</Text></Pressable>)}
   </View>
   {picker?<><View style={s.hero}><Text style={s.heroLabel}>SAMPLE WORKSPACE · {job.reference}</Text><Text style={s.heroTitle}>{job.title}</Text>
    <Text style={s.heroBody}>Open a stage, then switch roles to see the same job from the other side.</Text></View>
    <Text style={s.section}>Choose a stage</Text>
    <View style={[s.stageGrid,stacked&&s.column]}>
     {stages.map(([id,title,description],index)=><Pressable key={id} accessibilityRole="button" accessibilityLabel={'Preview '+title}
       style={[s.stageCard,stacked&&s.stageCardStack]} onPress={()=>{setStage(id);setPicker(false);setFocus(null)}}>
      <View style={s.number}><Text style={s.numberCopy}>{String(index+1).padStart(2,'0')}</Text></View>
      <View style={s.stretch}><Text style={s.itemTitle}>{title}</Text><Text style={s.subcopy}>{description}</Text></View><ChevronRight size={18} color="#245758"/>
     </Pressable>)}
    </View></>:detail?<><View style={s.hero}><Text style={s.heroLabel}>{job.reference} · {phase[1].toUpperCase()}</Text>
    <Text style={s.heroTitle}>{detail.heading}</Text><Text style={s.heroBody}>{detail.summary}</Text></View>
    <View style={s.paper}>{detail.items.map(([label,value])=><View key={label} style={s.detailRow}>
      <Text style={s.detailKicker}>{label}</Text><Text style={s.itemTitle}>{value}</Text>
    </View>)}</View>
    <Pressable accessibilityRole="button" style={s.primary} onPress={()=>setFocus(null)}><Text style={s.primaryCopy}>{'Return to '+job.reference}</Text><ChevronRight size={18} color="#FFFFFF"/></Pressable>
   </>:<><View style={s.hero}><Text style={s.heroLabel}>{job.reference} · {phase[1].toUpperCase()}</Text><Text style={s.heroTitle}>{job.title}</Text><Text style={s.heroBody}>{phaseLabel}</Text></View>
    <View style={s.paper}>
      <View style={s.identity}><MapPin size={18} color="#245758"/><Text style={s.identityCopy}>{job.location} · Plumbing</Text></View>
      <View style={s.identity}><BriefcaseBusiness size={18} color="#245758"/><Text style={s.identityCopy}>{role==='customer'?'Tradesperson: ':'Customer: '}{stage==='posted'&&role==='customer'?'Not assigned':customerName(role)}</Text></View>
      {planned?<View style={s.identity}><ClipboardList size={18} color="#245758"/><Text style={s.identityCopy}>{job.slot}</Text></View>:null}
      {stage==='en_route'?<Text style={s.itemTitle}>{job.estimate} · example ETA</Text>:null}
    </View>
    <JobStageActions role={role} stage={stage} actions={actions} demo/>
    <View style={s.paper}><Text style={s.section}>Job timeline</Text>
     {disabledProgress?<Text style={s.subcopy}>No further stages are active for this request.</Text>:orderedStages.map(([id,title],index)=><View key={id} style={s.timeline}>
      <View style={[s.dot,index<=stageIndex&&s.dotOn]}>{index<=stageIndex?<Check size={13} color="#FFFFFF"/>:null}</View>
      <Text style={[s.subcopy,index===stageIndex&&s.timelineCurrent]}>{title}{index===stageIndex?' · current':''}</Text></View>)}
    </View>
    {advanced?<Pressable style={s.primary} accessibilityRole="button" accessibilityLabel={'View next stage: '+advanced[1]} onPress={()=>setStage(advanced[0])}><Text style={s.primaryCopy}>Next: {advanced[1]}</Text><ChevronRight size={18} color="#FFFFFF"/></Pressable>:null}
   </>}
  </ScrollView>
 </SafeAreaView>;
}
export default function NativeJobJourneyDemo(){return <SafeAreaProvider initialMetrics={initialWindowMetrics}><Journey/></SafeAreaProvider>;}
const s=StyleSheet.create({
 root:{flex:1},customer:{backgroundColor:'#F5F2EC'},trade:{backgroundColor:'#F3F5F4'},
 header:{paddingHorizontal:18,paddingTop:12,paddingBottom:8,flexDirection:'row',gap:11,alignItems:'center'},
 back:{minHeight:48,minWidth:48,borderRadius:15,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},
 headline:{color:'#0C1F24',fontSize:27,fontWeight:'800'},kicker:{fontSize:11,letterSpacing:1.45,fontWeight:'800',color:'#245758'},stretch:{flex:1,minWidth:0},
 body:{padding:16,gap:11},safety:{flexDirection:'row',alignItems:'center',gap:9,padding:11,backgroundColor:'#E8F1ED',borderRadius:13},
 safetyCopy:{flex:1,minWidth:0,color:'#234E48',fontSize:12,fontWeight:'700'},
 switcher:{flexDirection:'row',gap:8,padding:5,backgroundColor:'#E5EEEB',borderRadius:15},column:{flexDirection:'column'},
 tab:{flexGrow:1,minHeight:48,justifyContent:'center',alignItems:'center',paddingHorizontal:10,borderRadius:11},tabOn:{backgroundColor:'#245758'},
 tabCopy:{fontSize:14,fontWeight:'800',color:'#245758'},tabCopyOn:{color:'#FFFFFF'},
 hero:{backgroundColor:'#0F2A30',borderRadius:23,padding:18,gap:9},heroLabel:{color:'#BDE6D4',fontSize:11,fontWeight:'800',letterSpacing:1.2},
 heroTitle:{fontSize:27,fontWeight:'800',color:'#FFFFFF'},heroBody:{color:'#D9EBE5',fontSize:14,lineHeight:21},
 section:{fontSize:18,fontWeight:'800',color:'#0C1F24'},stageGrid:{flexDirection:'row',flexWrap:'wrap',gap:8},
 stageCard:{flexDirection:'row',flexBasis:220,flexGrow:1,alignItems:'center',gap:8,backgroundColor:'#FFFFFF',borderRadius:16,padding:10,minHeight:60},
 stageCardStack:{flexBasis:'auto',width:'100%'},number:{height:30,width:30,borderRadius:9,alignItems:'center',justifyContent:'center',backgroundColor:'#DAEBE4'},
 numberCopy:{fontSize:10,fontWeight:'800',color:'#245758'},paper:{padding:14,gap:12,borderRadius:18,backgroundColor:'#FFFFFF'},
 detailRow:{gap:5,paddingBottom:7,borderBottomWidth:1,borderBottomColor:'#E6EFEA'},detailKicker:{fontSize:12,fontWeight:'800',color:'#52646A'},
 itemTitle:{fontSize:14,fontWeight:'800',color:'#0C1F24'},subcopy:{fontSize:12,color:'#52646A'},
 identity:{flexDirection:'row',alignItems:'center',gap:8},identityCopy:{flex:1,minWidth:0,fontSize:13,color:'#244646'},
 timeline:{flexDirection:'row',alignItems:'center',gap:9},timelineCurrent:{fontWeight:'800',color:'#245758'},
 dot:{width:22,height:22,borderRadius:12,backgroundColor:'#DDE9E6',justifyContent:'center',alignItems:'center'},dotOn:{backgroundColor:'#245758'},
 primary:{minHeight:48,backgroundColor:'#245758',borderRadius:14,padding:12,flexDirection:'row',alignItems:'center',gap:10},
 primaryCopy:{flex:1,minWidth:0,color:'#FFFFFF',fontWeight:'800',fontSize:14},
});
