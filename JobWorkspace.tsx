import React,{useState} from 'react';
import {View,Text,StyleSheet,TextInput,Pressable,ScrollView,Linking,Alert,useWindowDimensions} from 'react-native';
import {MapPin,Clock3,CalendarDays,ChevronRight,Check,MessageCircle,BriefcaseBusiness,Route,Zap,FileText,ArrowLeft,CheckCircle2,UserRound,Wallet,Car,Navigation,Wrench,Flag,HardHat,ClipboardList,ExternalLink,Droplet,KeyRound,Flame,Hammer,ArrowRight,Bookmark} from 'lucide-react-native';
import WorkAreaMapPreview from './WorkAreaMapPreview';
import {activityStage,activityTrade} from './lib/customerActivity';
import {theme} from './theme';
import {stageName,type SandboxRole} from './lib/adminSandbox';
import {inlineModeLabel,type InlineJob} from './lib/inlineTestJobs';
import {stageActions,type StageTool,type JobStage} from './lib/jobStageTools';
import {jobQuoteCopy} from './lib/jobQuoteSignals.mjs';
import {budgetRangeFromIssue,customerBudgetLabel} from './lib/jobBudget.mjs';
import {appointmentWindow,postedBrief} from './lib/jobAppointment.mjs';
import {formatUKDateTime} from './lib/scheduling';
import {coarseJobArea,jobAreaLabel} from './lib/jobsWorkspace.mjs';
export type JobRecord={offerId:string;offerStatus:string;distance:number;eta:number;request:any;quotedPrice?:number|null;routePrice?:number|null;detourMinutes?:number|null};
const c=theme.colors;
const money=(n:number)=>'£'+n.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
export const jobStage=(j:JobRecord):string=>j.request.testJob?.stage|| (['completed','cancelled','expired'].includes(j.request.status)?j.request.status:j.offerStatus==='offered'?'offer':({matched:'matched',accepted:j.request.job_mode==null&&j.request.urgency!=null?'matched':appointmentWindow(j.request).confirmed?'booked':'arrange',searching:'posted',offered:'offer'} as Record<string,string>)[j.request.status]||j.request.status||'posted');
export const jobDisplayStage=(stage:string)=>stage==='arrange'?'Visit to arrange':stage==='matched'?'Matched':stageName(stage);
export const jobBucket=(j:JobRecord)=>['completed','paid','cancelled','expired'].includes(jobStage(j))?'history':j.offerStatus==='offered'?'offers':'active';
export const jobMode=(j:JobRecord,urgent:boolean)=>j.request.testJob?inlineModeLabel(j.request.testJob):urgent?'Urgent call-out':j.request.job_mode==='route'?'On My Way':j.request.job_mode==='street_run'?'Street Run':'Flexible booking';
const price=(j:JobRecord)=>{const raw=j.request.testJob?(j.request.testJob.amountPence==null?null:j.request.testJob.amountPence/100):j.quotedPrice??j.routePrice??j.request.standard_price??null;return raw!==null&&raw!==undefined&&Number.isFinite(Number(raw))?money(Number(raw)):'Price to agree'};
const isActiveAssignment=(j:JobRecord)=>j.offerStatus==='accepted'&&jobBucket(j)==='active';
const place=(j:JobRecord)=>j.request.testJob?.area||(isActiveAssignment(j)?(j.request.exactLocation?'Location in job details':'Location unavailable'):'Location protected');
const timing=(j:JobRecord)=>{const visit=appointmentWindow(j.request);return visit.requested&&!j.request.testJob?(visit.confirmed?'':'Preferred: ')+formatUKDateTime(visit.requested):j.request.testJob?jobStage(j)==='en_route'?'Travelling now':jobStage(j)==='booked'?'Visit agreed':jobStage(j)==='arrived'?'On site':jobStage(j)==='in_progress'?'Work underway':jobBucket(j)==='history'?'Closed record':j.request.testJob.mode==='urgent'?'As soon as possible':'Time to agree':jobStage(j)==='arrange'?'Time to agree':j.request.timing||j.request.urgency||'Time to agree';};
export function jobArrival(j:JobRecord,urgent:boolean){
 const stage=jobStage(j);
 if(stage==='en_route'&&!j.request.testJob){
  const value=j.request.estimated_arrival_minutes;
  if(value!=null&&Number.isFinite(Number(value))&&Number(value)>0)return '~'+Number(value)+' min';
  return urgent&&Number.isFinite(j.eta)&&j.eta>0?'~'+j.eta+' min':null;
 }
 return urgent&&['offer','matched','en_route'].includes(stage)&&Number.isFinite(j.eta)&&j.eta>0?'~'+j.eta+' min':null;
}
export const jobNext=(stage:string):[string,string]=>({
 posted:['Review the request','Check the scope and availability before accepting.'],
 offer:['Respond to the offer','Review the work and accept or decline.'],
 quote:['Quote awaiting decision','Check the proposed scope and price.'],
 visit:['Confirm visit time','Review the appointment and access details.'],
 arrange:['Agree a visit time','The job is accepted, but no visit is confirmed yet.'],
 matched:['Prepare to head out','This urgent request is matched. Update the customer when you are on the way.'],
 booked:['Prepare for the visit','Check your diary, materials and journey before leaving.'],
 en_route:['Share arrival progress','Keep the customer informed and mark arrival when on site.'],
 arrived:['Check scope and access','Agree the work before starting.'],
 in_progress:['Complete the agreed work','Track materials and finish the required checks.'],
 completed:['Handover and invoice','Review finished work and prepare the final paperwork.'],
 invoice:['Review outstanding balance','Check the invoice and any deposit before following up.'],
 paid:['Aftercare','Keep the receipt and review any outstanding snags.'],
 cancelled:['Request closed','No further work is scheduled.'],
 expired:['Offer expired','No booking was confirmed.'],
} as Record<string,[string,string]>)[stage]||['Review job','Check the latest recorded information.'];
const title=(j:JobRecord)=>postedBrief(j.request.issue).title||j.request.trade||'Job';
const stageTone=(stage:string)=>['cancelled','expired'].includes(stage)?{backgroundColor:'#F3E9E5',color:'#944A36'}:['quote','visit','invoice','offer','posted','arrange'].includes(stage)?{backgroundColor:'#FFF0E3',color:'#994924'}:{backgroundColor:'#E1F1E9',color:'#17654C'};
export function JobStatus({stage}:{stage:string}){const tone=stageTone(stage);return <View style={[s.badge,{backgroundColor:tone.backgroundColor}]}><Text style={[s.badgeText,{color:tone.color}]} >{jobDisplayStage(stage)}</Text></View>}
function Meta({Icon,value}:{Icon:typeof MapPin;value:string}){return <View style={s.meta}><Icon size={14} color={c.teal}/><Text style={s.metaText}>{value}</Text></View>}
export function JobBoardCard({job,urgent,onOpen,quoteCount=0,saved=false,onSave}:{job:JobRecord;urgent:boolean;onOpen:()=>void;quoteCount?:number;saved?:boolean;onSave?:()=>void}){
 const stage=jobStage(job),test=!!job.request.testJob;
 const {width,fontScale}=useWindowDimensions();
 const compact=width<365||fontScale>1.2;
 const palette=activityTrade(job.request.trade),TradeIcon=activityIcons[palette.key as keyof typeof activityIcons]||Wrench;
 const progress=activityStage(stage==='arrange'?'visit to arrange':stage);
 const amount=!test&&stage==='offer'?(urgent?'Confirm fee':customerBudgetLabel(budgetRangeFromIssue(job.request.issue),job.request.standard_price)):price(job),arrival=jobArrival(job,urgent)||timing(job);
 const distance=Number.isFinite(job.distance)?job.distance.toFixed(1)+' mi':'Distance unknown';
 const label=jobMode(job,urgent),isUrgent=urgent||label==='Urgent call-out';
 const quote=jobQuoteCopy(quoteCount,'tradesperson');
 const timingText=arrival==='As soon as possible'?'ASAP':arrival;
 const status=jobDisplayStage(stage);
 return <View style={s.listJobCard}>
  <Pressable accessibilityRole="button" accessibilityLabel={'View job: '+title(job)+' · '+status+' · '+amount+' · '+distance+' · '+arrival+(quote?' · '+quote:'')} onPress={onOpen} style={({pressed})=>[s.listJobTap,pressed&&{opacity:.78}]}>
   <View style={s.listJobTop}>
    <View style={[s.listJobIcon,{backgroundColor:palette.bg},compact&&{width:42,height:42}]}><TradeIcon size={24} color={palette.ink}/></View>
    <View style={s.listJobMain}>
     <View style={s.listJobTradeRow}><Text style={[s.listJobTrade,{color:palette.ink}]}>{job.request.trade||'Trade work'}</Text><View style={[s.listJobMode,{backgroundColor:isUrgent?'#E6633E':palette.bg}]}>{isUrgent&&<Zap size={10} color="white"/>}<Text style={[s.listJobModeText,{color:isUrgent?'white':palette.ink}]}>{isUrgent?'Urgent':label==='Flexible booking'?'Flexible':label}</Text></View></View>
     <Text style={s.listJobTitle}>{title(job)}</Text>
     <View style={s.listJobPlace}><MapPin size={12} color={c.muted}/><Text style={s.listJobArea}>{place(job)}</Text>{test&&<Text style={s.activityTest}>TEST</Text>}</View>
    </View>
    <View style={[s.listJobPriceBox,compact&&{maxWidth:78}]}><Text style={[s.listJobPrice,amount==='Price to agree'&&s.listJobUnpriced]}>{amount}</Text>{!test&&stage==='offer'&&!urgent&&<Text style={s.sub}>Budget · not agreed</Text>}</View>
   </View>
   <View style={[s.listJobBottom,compact&&{flexWrap:'wrap'}]}>
    <View style={[s.listJobProgress,compact&&{flexBasis:'100%'}]}><View style={s.listJobStatusRow}><View style={[s.activityStatusDot,{backgroundColor:progress.tone}]}/><Text style={[s.listJobStatus,{color:progress.tone}]}>{status}</Text></View>{progress.step>=0&&<View style={s.listJobSegments} accessibilityLabel={'Stage '+(progress.step+1)+' of 4'}>{[0,1,2,3].map(n=><View key={n} style={[s.listJobSegment,{backgroundColor:n<=progress.step?progress.tone:'#E0E5E3'}]}/>)}</View>}</View>
    <View style={s.listJobFacts}><View style={s.listJobFact}><MapPin size={12} color={c.teal}/><Text style={s.listJobFactText}>{distance}</Text></View><View style={s.listJobFact}><Clock3 size={12} color={c.teal}/><Text style={s.listJobFactText}>{timingText}</Text></View></View>
    <View style={s.listJobArrow}><ArrowRight size={18} color="white"/></View>
   </View>
   {quote&&<Text style={s.listJobNote}>{quote}</Text>}
   {job.detourMinutes!=null&&jobBucket(job)!=='history'&&<Text style={s.listJobNote}>{'+'+job.detourMinutes+' min detour'}</Text>}
  </Pressable>
  {onSave&&<Pressable accessibilityRole="button" accessibilityLabel={(saved?'Remove saved job: ':'Save job: ')+title(job)} accessibilityState={{selected:saved}} onPress={onSave} hitSlop={5} style={[s.listJobSave,saved&&{backgroundColor:'#FBE7DF'}]}><Bookmark size={14} color={saved?c.coralDark:c.teal} fill={saved?c.coralDark:'none'}/></Pressable>}
 </View>;
}
type CustomerActivityJob={id:string;issue:string;trade:string;urgency:string;status:string;quoteCount?:number;testJob?:InlineJob};
const activityIcons={plumbing:Droplet,locksmith:KeyRound,electrical:Zap,heating:Flame,carpentry:Hammer,garden:Wrench,general:Wrench};
function ActivityTimeline({step,tone}:{step:number;tone:string}){
 return <View style={s.activityTimeline} accessibilityLabel={step<0?'Request closed':'Current stage: '+['Posted','Offers','Visit','Done'][step]}>
 {['Posted','Offers','Visit','Done'].map((label,i)=><View key={label} style={s.activityStep}>
  {i<3?<View style={[s.activityConnector,{backgroundColor:i<step?tone:'#E0E5E3'}]}/>:null}
  <View style={[s.activityDot,i<=step&&{backgroundColor:tone,borderColor:tone},i===step&&{borderWidth:3,borderColor:tone+'35',width:17,height:17,borderRadius:9}]}/>
  <Text style={[s.activityStepLabel,i===step&&{color:tone,fontWeight:'800'}]}>{label}</Text>
 </View>)}
 </View>;
}
export function CustomerActivityTile({item,onOpen}:{item:CustomerActivityJob;onOpen:()=>void}){
 const heading=postedBrief(item.issue).title||'Job request';
 const trade=activityTrade(item.trade),stage=activityStage(item.testJob?.stage||item.status,item.quoteCount),Icon=activityIcons[trade.key as keyof typeof activityIcons]||Wrench;
 return <Pressable accessibilityRole="button" accessibilityLabel={'View '+heading+' · '+item.status+(item.quoteCount?' · '+stage.next:'')} onPress={onOpen} style={({pressed})=>[s.activityCard,pressed&&{opacity:.86}]}>
  <View style={s.activityTradeHeader}><View style={[s.activityTradeIcon,{backgroundColor:trade.bg}]}><Icon size={17} color={trade.ink}/></View><Text style={s.activityTradeName}>{item.trade}</Text><View style={s.activityMode}><Text style={[s.activityModeText,/urgent/i.test(item.urgency)&&{color:'#AC4E32'}]}>{item.urgency}</Text></View>{item.testJob?<Text style={s.activityTest}>TEST</Text>:null}</View>
  <View style={s.activityCardBody}><Text style={s.activityTitle}>{heading}</Text>
  {stage.step>=0?<ActivityTimeline step={stage.step} tone={stage.tone}/>:null}
  <View style={s.activityCardFooter}><View style={{flex:1,minWidth:0,gap:3}}><View style={s.activityStatusRow}><View style={[s.activityStatusDot,{backgroundColor:stage.tone}]}/><Text style={[s.activityStatus,{color:stage.tone}]}>{item.status}</Text></View><Text style={s.activityNext}>Next: {stage.next}</Text></View><View style={s.activityArrow}><ArrowRight size={19} color="white"/></View></View></View>
 </Pressable>;
}
export function CustomerDecisionCard({item,onOpen,width}:{item:CustomerActivityJob;onOpen:()=>void;width:number}){
 const stage=activityStage(item.testJob?.stage||item.status,item.quoteCount),trade=activityTrade(item.trade),Icon=activityIcons[trade.key as keyof typeof activityIcons]||Wrench;
 return <Pressable accessibilityRole="button" accessibilityLabel={stage.action+' · '+item.issue} onPress={onOpen} style={({pressed})=>[s.activityDecision,{width},pressed&&{opacity:.86}]}>
  <View style={s.between}><View style={[s.activityDecisionStatus,{backgroundColor:stage.tone+'16'}]}><View style={[s.activityStatusDot,{backgroundColor:stage.tone}]}/><Text style={[s.activityStatus,{color:stage.tone}]}>{item.status}</Text></View>{item.testJob?<Text style={s.activityTest}>TEST</Text>:null}</View>
  <View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={[s.activityDecisionIcon,{backgroundColor:trade.bg}]}><Icon size={20} color={trade.ink}/></View><View style={{flex:1,minWidth:0,gap:3}}><Text style={s.activityTitle}>{postedBrief(item.issue).title||'Job request'}</Text><Text style={s.activityNext}>{item.trade} · {item.urgency}</Text></View></View>
  <View style={{flexDirection:'row',gap:4}}>{[0,1,2,3].map(i=><View key={i} style={{flex:1,height:4,borderRadius:2,backgroundColor:i<=stage.step?stage.tone:'#E3E8E6'}}/>)}</View>
  <View style={s.activityReview}><Text style={s.activityReviewText}>{stage.action}</Text><ArrowRight size={17} color="white"/></View>
 </Pressable>;
}
const milestones=[{label:'Request',stages:['posted','offer','quote','visit','arrange','matched']},{label:'Booked',stages:['booked']},{label:'On site',stages:['en_route','arrived']},{label:'Work',stages:['in_progress']},{label:'Finished',stages:['completed','invoice','paid']}];
function Info({label,value}:{label:string;value:string}){return <View style={s.info}><Text style={s.label}>{label}</Text><Text style={s.infoValue}>{value}</Text></View>}
function DetailMetric({Icon,label,value}:{Icon:typeof MapPin;label:string;value:string}){return <View style={s.detailMetric}><Icon size={18} color={c.teal}/><Text style={[s.metricLabel,{color:c.muted}]}>{label}</Text><Text style={[s.metricValue,{color:c.ink}]}>{value}</Text></View>}
const progressIcons=[ClipboardList,CalendarDays,HardHat,Wrench,Flag];
/** A flat, compact decision view shared by live and test offers. */
const offerZones: {lat:number;lng:number;band:string}[]=[];
function ReviewOfferOverview({job,urgent,contactName,onChat}:{job:JobRecord;urgent:boolean;contactName?:string;onChat?:()=>void}){
 const test=job.request.testJob as InlineJob|undefined;
 const stage=jobStage(job),mode=jobMode(job,urgent);
 const palette=activityTrade(job.request.trade),TradeIcon=activityIcons[palette.key as keyof typeof activityIcons]||Wrench;
 const area=test?test.area:jobAreaLabel(job.request.location_label);
 // Use the existing Leicester city-centre reference for the Leicester fixture.
 // Other fictional examples have no coordinates; live requests use broad grid cells only.
 const approx=test?(test.area==='Leicester'?coarseJobArea(52.6369,-1.1398):null):coarseJobArea(job.request.latitude,job.request.longitude);
 const areaQuery=test?test.area+', UK':approx?approx.lat+','+approx.lng:null;
 const openArea=()=>{if(areaQuery)void Linking.openURL('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(areaQuery)).catch(()=>Alert.alert('Maps unavailable','Please try again.'));};
 const distance=Number.isFinite(job.distance)?job.distance.toFixed(1)+' mi':'Not estimated';
 const budget=job.request.standard_price==null?null:Number(job.request.standard_price);
 const priceLabel=test?'Proposed price':urgent?'Call-out pricing':'Customer budget';
 const priceValue=test?price(job):urgent?'Confirm fee':customerBudgetLabel(budgetRangeFromIssue(job.request.issue),budget);
 const visit=appointmentWindow(job.request);
 const arrival=urgent?'ASAP':timing(job);
 const name=contactName||test?.customer||'Customer';
 const initials=name.trim().split(/\s+/).slice(0,2).map(v=>v[0]).join('').toUpperCase();
 const progress=milestones.findIndex(m=>m.stages.includes(stage));
 const {width,fontScale}=useWindowDimensions();
 const stackMetrics=width<330||fontScale>1.3;
 return <View style={offerStyle.root}>
  <View style={offerStyle.section}>
   <View style={offerStyle.statusRow}><View style={offerStyle.mode}>{urgent?<Zap size={17} color="#B42318" strokeWidth={1.8}/>:<TradeIcon size={16} color={c.teal} strokeWidth={1.8}/>}<Text style={[offerStyle.modeText,urgent&&{color:'#B42318'}]}>{mode}{test?' · Test':''}</Text></View><Text style={offerStyle.status}>{jobDisplayStage(stage)}</Text></View>
   <Text accessibilityRole="header" style={offerStyle.title}>{test?test.title:title(job)}</Text>
   <View style={offerStyle.metaRow}><TradeIcon size={16} color={urgent?c.coralDark:c.teal}/><Text style={offerStyle.meta}>{job.request.trade||'Trade work'}{area?' · '+area:''}</Text></View>
   <View style={[offerStyle.metrics,stackMetrics&&{flexDirection:'column'}]}>
    {([{Icon:Wallet,label:priceLabel,value:priceValue},{Icon:Clock3,label:'Visit',value:arrival},{Icon:Car,label:'Distance',value:distance}]).map(({Icon,label,value},i)=><View key={label} style={[offerStyle.metric,stackMetrics?{flexDirection:'row',alignItems:'center',flex:0,paddingVertical:7,borderLeftWidth:0,borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:c.line}:i>0&&offerStyle.metricDivider]}><Icon size={19} color={c.teal} strokeWidth={1.8}/><View style={{flex:stackMetrics?1:undefined,minWidth:0,gap:3}}><Text style={offerStyle.label}>{label}</Text><Text style={offerStyle.value}>{value}</Text></View></View>)}
   </View>
   {!test&&!urgent?<Text style={offerStyle.caption}>Customer budget, not an agreed price.</Text>:null}
   {urgent&&!test&&jobArrival(job,urgent)?<Text style={offerStyle.caption}>Estimated travel: {jobArrival(job,urgent)}</Text>:null}
   {job.detourMinutes!=null?<Text style={offerStyle.caption}>Estimated detour: +{job.detourMinutes} min</Text>:null}
  </View>
  <View style={offerStyle.section}>
   <Text accessibilityRole="header" style={offerStyle.heading}>Job brief</Text>
   <Text style={offerStyle.body}>{test?.summary||job.request.description||postedBrief(job.request.issue).body||job.request.issue||'No further description has been provided.'}</Text>
   {visit.end?<Text style={offerStyle.caption}>{visit.confirmed?'Confirmed end':'Requested end'} · {formatUKDateTime(visit.end)}</Text>:null}
   {job.request.created_at&&!test?<Text style={offerStyle.caption}>Requested {formatUKDateTime(job.request.created_at)}</Text>:null}
   {test?<Text style={offerStyle.caption}>Ref. {test.id.split(':').slice(-1)[0]}</Text>:null}
  </View>
  <View accessibilityLabel={'Job progress: '+jobDisplayStage(stage)} style={offerStyle.section}>
   {progress>=0&&<Text style={offerStyle.caption}>Step {progress+1} of {milestones.length} · {jobDisplayStage(stage)}</Text>}
   <View style={offerStyle.steps}>
    <View style={offerStyle.stepTrack}/>
    {milestones.map((step,i)=><View key={step.label} style={offerStyle.step}><View style={[offerStyle.dot,i<=progress&&offerStyle.dotActive]}/><Text style={[offerStyle.stepLabel,i===progress&&offerStyle.stepLabelActive]}>{step.label}</Text></View>)}
   </View>
  </View>
  <View style={offerStyle.section}>
   <Text accessibilityRole="header" style={offerStyle.heading}>Location</Text>
   <View style={[offerStyle.locationRow,stackMetrics&&{flexDirection:'column',alignItems:'stretch'}]}>
    {approx?<View style={[offerStyle.map,stackMetrics&&{flex:0,width:'100%'}]} pointerEvents="none"><WorkAreaMapPreview latitude={approx.lat} longitude={approx.lng} showPin={false} demandZones={offerZones} demandRadius={2}/></View>:null}
    <View style={{flex:1,minWidth:0,gap:7}}>
     <View style={offerStyle.metaRow}><MapPin size={16} color={c.teal}/><Text style={offerStyle.locationText}>{area||'Approximate area'}{Number.isFinite(job.distance)?' · '+distance:''}</Text></View>
     <Text style={offerStyle.caption}>{test?'Example travel estimate':'Approximate area · exact address after assignment'}</Text>
     {areaQuery?<Pressable accessibilityRole="button" accessibilityLabel="Area map" onPress={openArea} style={offerStyle.outlineButton}><Text style={offerStyle.buttonText}>Area map</Text><ExternalLink size={14} color={c.teal}/></Pressable>:null}
    </View>
   </View>
  </View>
  <View style={offerStyle.section}>
   <Text accessibilityRole="header" style={offerStyle.heading}>Customer</Text>
   <View style={offerStyle.customerRow}>
    <View style={offerStyle.avatar}><Text style={offerStyle.initials}>{initials}</Text></View>
    <View style={{flex:1,minWidth:0,gap:3}}><Text style={offerStyle.contactName}>{name}</Text>{test?<Text style={offerStyle.caption}>Fictional contact · {test.area}</Text>:!contactName?<Text style={offerStyle.caption}>Contact details not available yet.</Text>:null}</View>
    {onChat?<Pressable accessibilityRole="button" accessibilityLabel="Message customer" onPress={onChat} style={offerStyle.outlineButton}><MessageCircle size={15} color={c.teal}/><Text style={offerStyle.buttonText}>Message</Text></Pressable>:null}
   </View>
   {test&&test.messages.length>0?<View style={offerStyle.conversation}>
    <Text accessibilityRole="header" style={offerStyle.smallHeading}>Recent conversation</Text>
    {test.messages.slice(-3).map((message,index)=><View key={index} style={{gap:5}}><Text style={offerStyle.messageName}>{message.from==='system'?'Job update':message.from==='customer'?test.customer:test.business} · {message.time.includes('T')?new Date(message.time).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):message.time}</Text><View style={[offerStyle.bubble,message.from!=='customer'&&{backgroundColor:'#F0F2F2'}]}><Text style={offerStyle.body}>{message.text}</Text></View></View>)}
   </View>:null}
   {onChat?<Pressable accessibilityRole="button" accessibilityLabel="Open conversation" onPress={onChat} style={offerStyle.linkRow}><MessageCircle size={20} color={c.teal}/><Text style={offerStyle.linkText}>Open conversation</Text><ChevronRight size={18} color={c.teal}/></Pressable>:null}
  </View>
 </View>;
}
const offerStyle=StyleSheet.create({
 root:{backgroundColor:c.white},
 section:{paddingVertical:16,gap:9,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:c.line},
 statusRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:9,flexWrap:'wrap'},
 mode:{flexDirection:'row',alignItems:'center',gap:5,flexShrink:1},
 modeText:{fontSize:13,fontWeight:'600',color:c.teal},
 status:{fontSize:12,color:c.muted,flexShrink:1},
 title:{fontSize:25,lineHeight:31,fontWeight:'700',letterSpacing:-.55,color:c.ink},
 metaRow:{flexDirection:'row',alignItems:'center',gap:6},
 meta:{flexShrink:1,color:c.teal,fontSize:14},
 metrics:{flexDirection:'row',marginTop:9,gap:0},
 metric:{flex:1,minWidth:0,gap:6,paddingRight:9},
 metricDivider:{borderLeftWidth:StyleSheet.hairlineWidth,borderLeftColor:c.line,paddingLeft:12},
 label:{fontSize:12,color:c.muted,lineHeight:16},
 value:{fontSize:15,fontWeight:'700',color:c.ink,lineHeight:19},
 heading:{fontSize:19,fontWeight:'700',letterSpacing:-.25,color:c.ink},
 smallHeading:{fontSize:15,fontWeight:'700',color:c.ink},
 body:{fontSize:14,lineHeight:20,color:c.ink},
 caption:{fontSize:12,lineHeight:17,color:c.muted},
 steps:{flexDirection:'row',alignItems:'flex-start',position:'relative',paddingVertical:4},
 stepTrack:{position:'absolute',left:'10%',right:'10%',top:11,height:1.5,backgroundColor:'#CBD4D3'},
 step:{flex:1,alignItems:'center',gap:6},
 dot:{width:15,height:15,borderRadius:8,borderWidth:1.5,borderColor:'#B2BFBF',backgroundColor:'white'},
 dotActive:{backgroundColor:'#08665F',borderColor:'#08665F'},
 stepLabel:{fontSize:11,color:c.muted,textAlign:'center'},
 stepLabelActive:{fontWeight:'700',color:c.ink},
 locationRow:{flexDirection:'row',alignItems:'center',gap:12},
 map:{flex:1,height:114,overflow:'hidden',borderRadius:10,backgroundColor:'#EEF2F1'},
 locationText:{fontSize:13,fontWeight:'600',color:c.ink,flexShrink:1},
 outlineButton:{alignSelf:'flex-start',minHeight:44,paddingVertical:7,paddingHorizontal:10,borderRadius:8,borderWidth:1,borderColor:'#D8E3DF',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},
 buttonText:{fontSize:12,fontWeight:'700',color:c.teal},
 customerRow:{flexDirection:'row',alignItems:'center',gap:10,flexWrap:'wrap'},
 avatar:{width:46,height:46,borderRadius:23,backgroundColor:'#E4EFEB',alignItems:'center',justifyContent:'center'},
 initials:{color:c.teal,fontSize:16,fontWeight:'600'},
 contactName:{fontSize:16,fontWeight:'700',color:c.ink},
 conversation:{gap:10,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:c.line,paddingTop:14,marginTop:6},
 messageName:{fontSize:12,fontWeight:'600',color:c.teal},
 bubble:{backgroundColor:'#E8F1ED',borderRadius:9,paddingHorizontal:10,paddingVertical:8},
 linkRow:{flexDirection:'row',alignItems:'center',gap:9,minHeight:44},
 linkText:{flex:1,fontSize:14,fontWeight:'600',color:c.teal}
});
export function JobDetailOverview({job,urgent,role='tradesperson',contactName,onChat}:{job:JobRecord;urgent:boolean;role?:SandboxRole;contactName?:string;onChat?:()=>void}){
 const test=job.request.testJob as InlineJob|undefined,stage=jobStage(job),closed=['cancelled','expired'].includes(stage);
 const progress=milestones.findIndex(m=>m.stages.includes(stage));
 const palette=activityTrade(job.request.trade),DetailIcon=activityIcons[palette.key as keyof typeof activityIcons]||Wrench;
 const eta=jobArrival(job,urgent),next=jobNext(stage),arrival=eta||timing(job);
 const distance=Number.isFinite(job.distance)?job.distance.toFixed(1)+' miles':'Not estimated';
 const exact=isActiveAssignment(job)&&!test?job.request.exactLocation:null;
 const hasCoords=!!exact&&Number.isFinite(exact.latitude)&&Number.isFinite(exact.longitude)&&Math.abs(exact.latitude)<=90&&Math.abs(exact.longitude)<=180;
 const location=test?test.area:exact?.addressLabel||(hasCoords?'Shared job location':isActiveAssignment(job)?'Location not loaded. Refresh Jobs to try again.':jobBucket(job)==='history'?'Location not shown for closed jobs.':'Exact location is private until the job is assigned.');
 const mapQuery=hasCoords?exact.latitude+','+exact.longitude:test?test.area+', UK':null;
 const openMap=()=>{if(mapQuery)void Linking.openURL('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(mapQuery)).catch(()=>Alert.alert('Maps unavailable','Please try again.'));};
 if(jobBucket(job)==='offers'&&role==='tradesperson')return <ReviewOfferOverview job={job} urgent={urgent} contactName={contactName} onChat={onChat}/>;
 if(role==='tradesperson')return <ActiveJobOverview job={job} urgent={urgent} contactName={contactName} onChat={onChat}/>;
 return <View style={{gap:10}}>
  <View style={[s.detailHero,{backgroundColor:palette.bg,borderColor:palette.bg}]}>
   <View pointerEvents="none" style={s.referenceWatermark}><DetailIcon size={126} color={palette.ink} strokeWidth={1.3}/></View>
   <View style={s.between}><View style={[s.modePill,urgent&&s.urgentPill]}>{urgent?<Zap size={13} color="white"/>:<BriefcaseBusiness size={13} color="white"/>}<Text style={s.modeText}>{jobMode(job,urgent).toUpperCase()}{test?' · TEST':''}</Text></View><JobStatus stage={stage}/></View>
   <Text style={[s.detailTitle,{color:c.ink}]}>{title(job)}</Text>
   <View style={s.row}><DetailIcon size={15} color={palette.ink}/><Text style={[s.heroSub,{color:palette.ink}]}>{job.request.trade||'Trade work'}</Text><MapPin size={15} color={palette.ink}/><Text style={[s.heroSub,{flexShrink:1,color:c.muted}]}>{test?test.area:hasCoords?'Location shared':isActiveAssignment(job)?'Location unavailable':'Location protected'}</Text></View>
   <View style={s.detailMetrics}><DetailMetric Icon={Wallet} label="Proposed price" value={price(job)}/><DetailMetric Icon={Clock3} label={eta?'Est. arrival':'Visit'} value={arrival}/><DetailMetric Icon={Car} label="Distance" value={distance}/></View>
  </View>
  <View style={s.detailPanel}><View style={s.between}><Text style={s.section}>Job progress</Text>{progress>=0?<Text style={s.stepCount}>Step {progress+1} of 5</Text>:null}</View>{closed?<Text style={s.sub}>{stageName(stage)} · no further work scheduled.</Text>:<View style={s.timeline}><View style={s.track}/>{milestones.map((step,i)=>{const Icon=progressIcons[i];return <View key={step.label} style={s.step}><View style={[s.detailDot,i<=progress&&s.detailDotDone]}>{i<progress?<Check size={19} color="white"/>:<Icon size={19} color={i===progress?'white':'#526A73'}/>}</View><Text style={[s.stepLabel,i===progress&&{color:c.ink,fontWeight:'800'}]}>{step.label}</Text></View>})}</View>}<View style={s.nextInline}><CheckCircle2 size={19} color="#12796A"/><View style={{flex:1,gap:2}}><Text style={s.nextTitle}>{next[0]}</Text><Text style={s.sub}>{next[1]}</Text></View></View></View>
  <View style={s.detailPanel}><View style={s.row}><View style={s.detailIcon}><FileText size={20} color="#08665F"/></View><Text style={s.section}>Job brief</Text></View><Text style={s.body}>{test?.summary||job.request.description||postedBrief(job.request.issue).body||job.request.issue||'No further description has been provided.'}</Text><View style={s.rule}/><View style={s.detailFacts}><Info label="Urgency" value={urgent?'Urgent':job.request.urgency||'Flexible'}/><Info label="Timing" value={timing(job)}/></View>{appointmentWindow(job.request).end?<Info label={appointmentWindow(job.request).confirmed?'Confirmed end':'Requested end'} value={formatUKDateTime(appointmentWindow(job.request).end!)}/>:null}{job.request.created_at?<Info label="Requested" value={formatUKDateTime(job.request.created_at)}/>:null}{test?<Info label="Job reference" value={test.id.split(':').slice(-1)[0]}/>:null}</View>
  <View style={s.detailPanel}><View style={s.between}><View style={[s.row,{flex:1}]}><View style={s.detailIcon}><MapPin size={20} color="#08665F"/></View><View style={{flex:1}}><Text style={s.label}>LOCATION</Text><Text style={s.infoValue}>{location}</Text></View></View>{mapQuery?<Pressable accessibilityRole="button" onPress={openMap} style={s.mapButton}><Text style={s.link}>{test?'Area map':'Open maps'}</Text><ExternalLink size={14} color="#08665F"/></Pressable>:null}</View>{hasCoords?<View style={{height:112,borderRadius:13,overflow:'hidden'}}><WorkAreaMapPreview latitude={exact.latitude} longitude={exact.longitude} showPin demandZones={[]}/></View>:null}<View style={s.travelBar}><Navigation size={19} color="#86DFD1"/><View style={{flex:1}}><Text style={s.metricValue}>{distance}</Text><Text style={s.metricLabel}>{test?'Example travel estimate':urgent?'Estimated travel':'Job travel'}{job.detourMinutes!=null?' · +'+job.detourMinutes+' min detour':''}</Text></View><Text style={s.metricValue}>{eta||''}</Text></View></View>
  {test?<View style={s.detailPanel}><Text style={s.section}>{role==='customer'?'Your tradesperson':'Customer'}</Text><View style={s.row}><View style={s.avatar}><UserRound color={c.teal} size={21}/></View><View style={{flex:1}}><Text style={s.title}>{role==='customer'?test.business:test.customer}</Text><Text style={s.sub}>Fictional contact · {test.area}</Text></View></View>{onChat?<Pressable accessibilityRole="button" onPress={onChat} style={s.secondary}><MessageCircle size={18} color={c.teal}/><Text style={s.link}>Open conversation</Text><ChevronRight size={17} color={c.teal}/></Pressable>:null}{test.messages.length?<View style={s.message}><Text style={s.label}>RECENT CONVERSATION · {test.messages.length} MESSAGES</Text>{test.messages.slice(-3).map((message,index)=><View key={index} style={{gap:3,paddingTop:8,borderTopWidth:index?1:0,borderTopColor:'#DCE7E2'}}><Text style={[s.label,{color:c.teal}]}>{message.from==='system'?'Job update':message.from==='customer'?test.customer:test.business} · {message.time.includes('T')?new Date(message.time).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):message.time}</Text><Text style={s.body}>{message.text}</Text></View>)}</View>:null}</View>:contactName?<View style={s.detailPanel}><Text style={s.section}>Customer</Text><View style={s.row}><View style={s.avatar}><UserRound size={20} color={c.teal}/></View><Text style={s.title}>{contactName}</Text></View>{onChat?<Pressable accessibilityRole="button" onPress={onChat} style={s.secondary}><MessageCircle size={18} color={c.teal}/><Text style={s.link}>Open customer conversation</Text></Pressable>:null}</View>:null}
  {(test?.amountPence!=null||(!test&&price(job)!=='Price to agree'))?<View style={s.detailPanel}><Text style={s.section}>Pricing & payment</Text><Info label={test?'Example job value':'Proposed price'} value={price(job)}/>{test?<><Info label="Deposit recorded" value={money((test.depositPence||0)/100)}/><Info label="Remaining balance" value={money(stage==='paid'?0:Math.max(0,(test.amountPence!-(test.depositPence||0))/100))}/><Text style={s.sub}>Fictional values only. No money has been collected.</Text></>:<Text style={s.sub}>Check the agreed quote and invoice for the final amount.</Text>}</View>:null}
 </View>;
}
/** A compact, stage-aware layout for accepted and historical trade jobs.
 * Never use a request's unassigned coordinates for the private property map.
 */
function ActiveJobHeading({Icon,label}:{Icon:typeof MapPin;label:string}){return <View style={activeStyle.headingRow}><Icon size={20} color={c.teal} strokeWidth={1.8}/><Text accessibilityRole="header" style={activeStyle.heading}>{label}</Text></View>;}
function ActiveJobOverview({job,urgent,contactName,onChat}:{job:JobRecord;urgent:boolean;contactName?:string;onChat?:()=>void}){
 const test=job.request.testJob as InlineJob|undefined,stage=jobStage(job);
 const closed=['cancelled','expired','declined'].includes(stage);
 const progress=milestones.findIndex(m=>m.stages.includes(stage));
 const next=jobNext(stage),eta=jobArrival(job,urgent),visit=appointmentWindow(job.request);
 const palette=activityTrade(job.request.trade),TradeIcon=activityIcons[palette.key as keyof typeof activityIcons]||Wrench;
 const exact=isActiveAssignment(job)&&!test?job.request.exactLocation:null;
 const hasCoords=!!exact&&Number.isFinite(exact.latitude)&&Number.isFinite(exact.longitude)&&Math.abs(exact.latitude)<=90&&Math.abs(exact.longitude)<=180;
 // These are approximate town centres for fictional examples, not property addresses.
 const testCentres:Record<string,{latitude:number;longitude:number}>={Oadby:{latitude:52.60,longitude:-1.08},Leicester:{latitude:52.6369,longitude:-1.1398}};
 const preview=hasCoords?{latitude:exact.latitude,longitude:exact.longitude}:test?testCentres[test.area]:undefined;
 const location=test?test.area:exact?.addressLabel||(hasCoords?'Shared job location':isActiveAssignment(job)?'Location not loaded. Refresh Jobs to try again.':'Location not shown for closed jobs.');
 const mapQuery=hasCoords?exact.latitude+','+exact.longitude:test?test.area+', UK':null;
 const openMap=()=>{if(mapQuery)void Linking.openURL('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(mapQuery)).catch(()=>Alert.alert('Maps unavailable','Please try again.'));};
 const distance=Number.isFinite(job.distance)?job.distance.toFixed(1)+' mi':'Not estimated';
 const name=test?.customer||contactName;
 const initials=name?.trim().split(/\s+/).filter(Boolean).slice(0,2).map(v=>v[0]).join('').toUpperCase()||'C';
 const {width,fontScale}=useWindowDimensions();
 const stacked=width<330||fontScale>1.3;
 const paymentRow=(label:string,value:string,emphasis=false)=><View style={[activeStyle.paymentRow,emphasis&&activeStyle.balance]}><Text style={[activeStyle.paymentLabel,emphasis&&activeStyle.paymentStrong]}>{label}</Text><Text style={[activeStyle.paymentValue,emphasis&&activeStyle.paymentStrong]}>{value}</Text></View>;
 return <View style={activeStyle.root}>
  <View style={activeStyle.section}>
   <View style={offerStyle.statusRow}><Text style={[activeStyle.mode,urgent&&{color:c.coralDark}]}>{(urgent?'Urgent':jobMode(job,urgent)).toUpperCase()}{test?' · TEST':''}</Text><JobStatus stage={stage}/></View>
   <Text accessibilityRole="header" style={activeStyle.title}>{title(job)}</Text>
   <View style={activeStyle.meta}><TradeIcon size={16} color={c.teal}/><Text style={activeStyle.metaText}>{job.request.trade||'Trade work'}</Text><MapPin size={16} color={c.teal}/><Text style={activeStyle.metaText}>{test?test.area:exact?'Location shared':'Location protected'}</Text></View>
   <View style={[activeStyle.metrics,stacked&&{flexDirection:'column'}]}>
    {[{Icon:Wallet,label:'Proposed price',value:price(job)},{Icon:CalendarDays,label:eta?'Est. arrival':'Visit',value:eta||timing(job)},{Icon:Car,label:'Distance',value:distance}].map(({Icon,label,value},i)=><View key={label} style={[activeStyle.metric,stacked?{flexDirection:'row',alignItems:'center',flex:0,paddingVertical:6,borderTopWidth:i?StyleSheet.hairlineWidth:0,borderTopColor:c.line}:i>0&&activeStyle.metricDivider]}><Icon size={19} color={c.teal} strokeWidth={1.8}/><View style={{flex:stacked?1:undefined,minWidth:0,gap:3}}><Text style={activeStyle.caption}>{label}</Text><Text style={activeStyle.value}>{value}</Text></View></View>)}
   </View>
  </View>
  <View style={activeStyle.section}>
   <View style={{flexDirection:'row',alignItems:'center',flexWrap:'wrap',justifyContent:'space-between',gap:6}}><Text accessibilityRole="header" style={activeStyle.heading}>Job progress</Text>{!closed&&progress>=0&&<Text style={activeStyle.caption}>Step {progress+1} of {milestones.length}</Text>}</View>
   {closed?<Text style={activeStyle.body}>{jobDisplayStage(stage)} · no further work scheduled.</Text>:<View accessibilityLabel={'Current job stage: '+jobDisplayStage(stage)} style={activeStyle.timeline}>
    <View style={activeStyle.track}/>{progress>0&&<View style={[activeStyle.track,{right:undefined,width:`${progress*80/(milestones.length-1)}%` as `${number}%`,backgroundColor:'#298058'}]}/>}
    {milestones.map((step,i)=>{const Icon=progressIcons[i];return <View key={step.label} style={activeStyle.step}><View style={[activeStyle.dot,i<progress&&activeStyle.done,i===progress&&activeStyle.current]}>{i<progress?<Check size={19} color="white"/>:<Icon size={19} color={i===progress?'white':c.muted} strokeWidth={1.8}/>}</View><Text style={[activeStyle.stepLabel,i===progress&&{color:c.ink,fontWeight:'700'}]}>{step.label}</Text></View>})}
   </View>}
   <View style={activeStyle.next}><CheckCircle2 size={21} color="#247A59"/><View style={{flex:1,gap:3}}><Text style={activeStyle.nextTitle}>{next[0]}</Text><Text style={activeStyle.body}>{next[1]}</Text></View></View>
  </View>
  <View style={activeStyle.section}>
   <ActiveJobHeading Icon={FileText} label="Job brief"/>
   <Text style={activeStyle.body}>{test?.summary||job.request.description||postedBrief(job.request.issue).body||job.request.issue||'No further description has been provided.'}</Text>
   <View style={activeStyle.facts}><Text style={activeStyle.caption}>Urgency · <Text style={activeStyle.factValue}>{urgent?'Urgent':job.request.urgency||'Flexible'}</Text></Text><Text style={activeStyle.caption}>Timing · <Text style={activeStyle.factValue}>{timing(job)}</Text></Text></View>
   {visit.end?<Text style={activeStyle.caption}>{visit.confirmed?'Confirmed end':'Requested end'} · {formatUKDateTime(visit.end)}</Text>:null}
   {job.request.created_at?<Text style={activeStyle.caption}>Requested · {formatUKDateTime(job.request.created_at)}</Text>:null}
   {test?<Text style={activeStyle.caption}>Reference · <Text style={activeStyle.factValue}>{test.id.split(':').slice(-1)[0]}</Text></Text>:null}
  </View>
  <View style={activeStyle.section}>
   <ActiveJobHeading Icon={MapPin} label="Location"/>
   <View style={offerStyle.statusRow}><Text style={[activeStyle.value,{flexShrink:1}]}>{location}{Number.isFinite(job.distance)?' · '+distance:''}</Text>{mapQuery?<Pressable accessibilityRole="button" accessibilityLabel={test?'Area map':'Open maps'} onPress={openMap} style={activeStyle.mapAction}><Text style={activeStyle.link}>{test?'Area map':'Open maps'}</Text><ExternalLink size={15} color={c.teal}/></Pressable>:null}</View>
   {preview?<View style={activeStyle.map} pointerEvents="none"><WorkAreaMapPreview latitude={preview.latitude} longitude={preview.longitude} showPin={hasCoords} demandZones={offerZones} demandRadius={2}/></View>:null}
   <Text style={activeStyle.caption}>{test?(preview?'Illustrative area centre · example travel estimate':'Example travel estimate'):urgent?'Estimated travel':'Job travel'}{eta?' · '+eta:''}{job.detourMinutes!=null?' · +'+job.detourMinutes+' min detour':''}</Text>
  </View>
  {name||onChat?<View style={activeStyle.section}>
   <ActiveJobHeading Icon={UserRound} label="Customer"/>
   <View style={activeStyle.customer}><View style={offerStyle.avatar}><Text style={offerStyle.initials}>{initials}</Text></View><View style={{flex:1,minWidth:0,gap:3}}><Text style={activeStyle.value}>{name||'Customer'}</Text>{test?<Text style={activeStyle.caption}>Fictional contact · {test.area}</Text>:null}</View>{onChat?<Pressable accessibilityRole="button" accessibilityLabel="Open customer conversation" onPress={onChat} style={activeStyle.messageAction}><MessageCircle size={17} color={c.teal}/><Text style={activeStyle.link}>Message</Text></Pressable>:null}</View>
  </View>:null}
  {test&&test.messages.length>0?<View style={activeStyle.section}><ActiveJobHeading Icon={MessageCircle} label="Recent conversation"/>
   {test.messages.slice(-3).map((message,index)=><View key={index} style={activeStyle.bubble}><Text style={activeStyle.messageName}>{message.from==='system'?'Job update':message.from==='customer'?test.customer:test.business} · {message.time.includes('T')?new Date(message.time).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):message.time}</Text><Text style={activeStyle.body}>{message.text}</Text></View>)}
  </View>:null}
  {(test?.amountPence!=null||(!test&&price(job)!=='Price to agree'))?<View style={activeStyle.section}><ActiveJobHeading Icon={Wallet} label="Pricing & payment"/>{paymentRow(test?'Example job value':'Proposed price',price(job))}{test?<>{paymentRow('Deposit recorded',money((test.depositPence||0)/100))}{paymentRow('Remaining balance',money(stage==='paid'?0:Math.max(0,(test.amountPence!-(test.depositPence||0))/100)),true)}<Text style={activeStyle.caption}>Test values. No money collected.</Text></>:<Text style={activeStyle.caption}>Check the agreed quote and invoice for the final amount.</Text>}</View>:null}
 </View>;
}
const activeStyle=StyleSheet.create({
 root:{backgroundColor:'white'},
 section:{paddingVertical:14,gap:9,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#D5DFDC'},
 title:{fontSize:28,lineHeight:34,fontWeight:'800',letterSpacing:-.65,color:c.ink},
 mode:{fontSize:13,fontWeight:'700',color:c.teal,flexShrink:1},
 meta:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6},metaText:{fontSize:14,color:c.muted,flexShrink:1,marginRight:4},
 metrics:{flexDirection:'row',gap:0,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:'#D5DFDC',paddingTop:12,marginTop:3},
 metric:{flex:1,gap:5,minWidth:0,paddingRight:8},metricDivider:{borderLeftWidth:StyleSheet.hairlineWidth,borderLeftColor:'#D5DFDC',paddingLeft:9},
 caption:{fontSize:12,lineHeight:17,color:c.muted},value:{fontSize:15,lineHeight:20,fontWeight:'700',color:c.ink},
 headingRow:{flexDirection:'row',alignItems:'center',gap:8},heading:{fontSize:19,fontWeight:'700',letterSpacing:-.3,color:c.ink,flexShrink:1},
 body:{fontSize:14,lineHeight:20,color:c.ink},timeline:{flexDirection:'row',position:'relative',alignItems:'flex-start',paddingVertical:3},
 track:{height:1.5,position:'absolute',left:'10%',right:'10%',top:23,backgroundColor:'#D1DAD7'},
 step:{flex:1,minWidth:0,alignItems:'center',gap:6},dot:{width:40,height:40,borderRadius:20,backgroundColor:'#EEF1F0',alignItems:'center',justifyContent:'center'},
 done:{backgroundColor:'#28764C'},current:{backgroundColor:c.darkTeal},stepLabel:{fontSize:11,color:c.muted,textAlign:'center'},
 next:{flexDirection:'row',alignItems:'center',gap:9,padding:11,borderRadius:11,backgroundColor:'#E8F2EC'},nextTitle:{fontSize:15,fontWeight:'700',color:'#17594C'},
 facts:{flexDirection:'row',flexWrap:'wrap',gap:10},factValue:{color:c.ink,fontWeight:'600'},
 map:{height:116,borderRadius:10,overflow:'hidden',backgroundColor:'#E8EFEC'},mapAction:{minHeight:44,flexDirection:'row',alignItems:'center',gap:5},
 link:{fontSize:13,fontWeight:'700',color:c.teal},customer:{flexDirection:'row',alignItems:'center',gap:9,flexWrap:'wrap'},
 messageAction:{minHeight:44,borderRadius:9,borderColor:c.teal,borderWidth:1,paddingHorizontal:10,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:5},
 bubble:{backgroundColor:'#F0F3F2',borderRadius:10,padding:10,gap:4},messageName:{color:c.teal,fontSize:12,fontWeight:'600'},
 paymentRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:12,paddingVertical:3},paymentLabel:{flex:1,fontSize:14,color:c.muted},paymentValue:{fontSize:14,color:c.ink,fontWeight:'600',flexShrink:1,textAlign:'right'},balance:{backgroundColor:'#E8F2EC',padding:9,borderRadius:8},paymentStrong:{color:c.ink,fontWeight:'700',fontSize:15}
});

const checklist:Partial<Record<StageTool,string[]>>={materials:['Confirm measurements and compatibility','Check parts and consumables','Confirm supplier and collection','Check tools and site protection'],rams:['Review access and hazards','Confirm isolation / safe working arrangements','Agree controls before starting'],handover:['Test completed work','Record snags and photos','Confirm customer handover'],scope:['Confirm work included','Agree exclusions','Confirm any changes before starting'],review:['Check work completed','Review any outstanding snags','Record aftercare'],firstFix:['Describe fault','Confirm access details','Record photos when available']};
export function TestJobToolPanel({job,tool,role,onClose}:{job:InlineJob;tool:StageTool;role:SandboxRole;onClose:()=>void}){
 const label=stageActions(role,job.stage as JobStage).find(a=>a.key===tool)?.label||({diary:'Diary',route:'Journey details',quotes:'Quote',invoice:'Invoice'} as Record<string,string>)[tool]||'Job details';
 const [checked,setChecked]=useState<Record<string,boolean>>({});
 const [note,setNote]=useState(job.summary);
 const [amount,setAmount]=useState(job.amountPence==null?'':(job.amountPence/100).toFixed(2));
 const [saved,setSaved]=useState(false);
 const finance=['quotes','invoice','followup'].includes(tool),schedule=['appointment','diary','route'].includes(tool);
 return <View style={{flex:1,backgroundColor:c.proBackground}}><View style={[s.panel,{borderRadius:0,flexDirection:'row',alignItems:'center'}]}><Pressable accessibilityRole="button" accessibilityLabel="Back to job details" onPress={onClose} style={{padding:8}}><ArrowLeft size={22} color={c.ink}/></Pressable><View style={{flex:1}}><Text style={s.label}>TEST · JOB TOOL PREVIEW</Text><Text style={s.title}>{label}</Text></View></View><ScrollView contentContainerStyle={{padding:16,gap:12,paddingBottom:32}} keyboardShouldPersistTaps="handled">
 <View style={s.hero}><Text style={s.heroKicker}>{stageName(job.stage).toUpperCase()}</Text><Text style={s.heroTitle}>{job.title}</Text><Text style={s.heroSub}>{job.customer} · {job.area}</Text></View>
 <View style={s.panel}><Text style={s.section}>{finance?'Job pricing':schedule?'Appointment & travel':'Job information'}</Text>{finance?<><Text style={s.label}>Example total (£)</Text><TextInput accessibilityLabel="Example total" keyboardType="decimal-pad" value={amount} onChangeText={v=>{setAmount(v);setSaved(false)}} style={s.input}/><Info label="Deposit recorded" value={money((job.depositPence||0)/100)}/><Info label="Remaining balance" value={amount.trim()!==''&&Number.isFinite(Number(amount))&&Number(amount)>=0?money(job.stage==='paid'?0:Math.max(0,Number(amount)-(job.depositPence||0)/100)):'Enter a valid amount'}/></>:schedule?<><Info label="Area" value={job.area}/><Info label="Status" value={stageName(job.stage)}/><Info label="Appointment / journey notes" value={job.summary}/></>:<Text style={s.body}>{job.summary}</Text>}</View>
 {checklist[tool]?<View style={s.panel}><Text style={s.section}>Checklist</Text>{checklist[tool]!.map(item=><Pressable accessibilityRole="checkbox" accessibilityState={{checked:!!checked[item]}} key={item} onPress={()=>{setChecked(old=>({...old,[item]:!old[item]}));setSaved(false)}} style={s.secondary}><View style={[s.stepDot,checked[item]&&s.stepDone]}>{checked[item]?<Check size={14} color="white"/>:null}</View><Text style={[s.body,{flex:1}]}>{item}</Text></Pressable>)}</View>:null}
 <View style={s.panel}><Text style={s.section}>Notes</Text><TextInput accessibilityLabel="Example notes" multiline value={note} onChangeText={v=>{setNote(v);setSaved(false)}} style={[s.input,{minHeight:100,textAlignVertical:'top'}]}/><Text style={s.sub}>This interactive example is separate from live documents and schedules.</Text></View>
 <Pressable accessibilityRole="button" onPress={()=>setSaved(true)} style={s.primary}><Text style={{color:'white',fontWeight:'800'}}>{saved?'Preview reviewed':'Review example'}</Text>{saved?<CheckCircle2 size={18} color="white"/>:null}</Pressable>{saved?<Text style={s.sub}>Changes remain in this open preview only; nothing is sent or saved to your business records.</Text>:null}
 </ScrollView></View>;
}
const s=StyleSheet.create({
 listJobCard:{width:'100%',minWidth:0,borderRadius:22,backgroundColor:'white',borderWidth:1,borderColor:'#E4E9E6',shadowColor:'#10272C',shadowOpacity:.05,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:1},
 listJobTap:{padding:13,gap:11,minWidth:0},listJobTop:{flexDirection:'row',alignItems:'flex-start',gap:10,minWidth:0},
 listJobIcon:{width:50,height:50,borderRadius:17,alignItems:'center',justifyContent:'center',flexShrink:0},
 listJobMain:{flex:1,minWidth:0,gap:4},listJobTradeRow:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:5},
 listJobTrade:{fontSize:12,fontWeight:'800'},listJobMode:{flexDirection:'row',alignItems:'center',gap:3,borderRadius:7,paddingHorizontal:6,paddingVertical:3},
 listJobModeText:{fontSize:10,fontWeight:'800'},listJobTitle:{fontSize:16,lineHeight:20,fontWeight:'900',letterSpacing:-.4,color:c.ink},
 listJobPlace:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:4},listJobArea:{fontSize:12,color:c.muted,flexShrink:1},
 listJobPriceBox:{maxWidth:92,flexShrink:0,alignItems:'flex-end',paddingBottom:21},listJobPrice:{fontSize:17,fontWeight:'900',color:c.ink,textAlign:'right',letterSpacing:-.4},
 listJobUnpriced:{fontSize:12,lineHeight:15,color:c.muted,maxWidth:74,letterSpacing:0},
 listJobBottom:{flexDirection:'row',alignItems:'center',gap:7,borderTopWidth:1,borderTopColor:'#E9EEEB',paddingTop:10,minWidth:0},
 listJobProgress:{flex:1,minWidth:74,gap:5},listJobStatusRow:{flexDirection:'row',alignItems:'center',gap:4},listJobStatus:{fontSize:11,lineHeight:14,fontWeight:'800',flexShrink:1},
 listJobSegments:{flexDirection:'row',gap:3,maxWidth:128},listJobSegment:{flex:1,height:4,borderRadius:3},
 listJobFacts:{flexDirection:'row',alignItems:'center',gap:5,flexShrink:1,flexWrap:'wrap',justifyContent:'flex-end',maxWidth:'55%'},
 listJobFact:{flexDirection:'row',alignItems:'center',gap:3,backgroundColor:'#F0F3F1',borderRadius:12,paddingVertical:6,paddingHorizontal:6,maxWidth:'100%'},
 listJobFactText:{fontSize:11,fontWeight:'700',color:c.teal,flexShrink:1},listJobArrow:{width:34,height:34,borderRadius:17,backgroundColor:c.darkTeal,alignItems:'center',justifyContent:'center',flexShrink:0},
 listJobSave:{position:'absolute',right:13,top:43,width:25,height:25,borderRadius:13,backgroundColor:'#F1F5F3',alignItems:'center',justifyContent:'center'},
 listJobNote:{fontSize:11,color:'#926314',fontWeight:'700'},
 referenceTile:{flexBasis:'48%',flexGrow:0,flexShrink:1,minWidth:0,borderRadius:20,backgroundColor:'white',overflow:'hidden',borderWidth:1,borderColor:'#E0E7E3'},referenceFull:{flexBasis:'100%'},referenceHeader:{padding:10,gap:6,overflow:'hidden'},referenceWatermark:{position:'absolute',right:-6,bottom:-9,opacity:.12},referenceTrade:{fontSize:11,fontWeight:'800',flex:1,minWidth:0},referenceMode:{alignSelf:'flex-start',backgroundColor:'#FFFFFFDD',borderRadius:14,paddingHorizontal:7,paddingVertical:4},referenceModeText:{fontSize:10,fontWeight:'800',color:c.teal},referenceTitle:{fontSize:16,lineHeight:21,fontWeight:'900',color:c.ink},referencePrice:{alignSelf:'flex-end',backgroundColor:'white',borderRadius:18,paddingHorizontal:9,paddingVertical:5},referencePriceText:{fontSize:13,fontWeight:'900',color:c.ink},referenceBody:{padding:10,gap:9,flex:1},referenceFacts:{flexDirection:'row',flexWrap:'wrap',gap:5,marginTop:'auto'},referenceFact:{flex:1,minWidth:60,backgroundColor:'#F1F5F3',borderRadius:10,padding:7,gap:3},referenceFactLabel:{fontSize:10,color:c.muted},referenceFactValue:{fontSize:11,fontWeight:'800',color:c.ink},referenceActions:{flexDirection:'row',gap:6,padding:10,paddingTop:0,alignItems:'center'},referenceSave:{width:38,height:38,borderRadius:19,borderWidth:1,borderColor:'#E0E7E3',alignItems:'center',justifyContent:'center'},referenceAction:{flex:1,minWidth:0,minHeight:38,backgroundColor:c.darkTeal,borderRadius:20,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,padding:6},referenceActionText:{fontSize:12,fontWeight:'800',color:'white'},
 activityCard:{backgroundColor:'#FFFFFF',borderRadius:20,overflow:'hidden',borderWidth:1,borderColor:'#E7E9E3',marginBottom:16},activityTradeHeader:{minHeight:48,backgroundColor:"#F5F7F6",paddingHorizontal:12,paddingVertical:8,flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:8},activityTradeIcon:{width:32,height:32,borderRadius:10,backgroundColor:'#FFFFFF',alignItems:'center',justifyContent:'center'},activityTradeName:{flex:1,minWidth:56,fontSize:13,fontWeight:'600',color:"#102A30"},activityMode:{backgroundColor:'#FFFFFFD9',borderRadius:7,paddingHorizontal:6,paddingVertical:4,maxWidth:'49%'},activityModeText:{fontSize:11,fontWeight:'600',color:'#36545A'},activityTest:{fontSize:9,fontWeight:'800',color:'#647976',backgroundColor:'#F1F4F1',paddingHorizontal:6,paddingVertical:4,borderRadius:5},activityCardBody:{padding:16,gap:16},activityTitle:{fontSize:17,lineHeight:23,fontWeight:'600',color:'#102A30'},activityTimeline:{flexDirection:'row',alignItems:'flex-start',paddingTop:3},activityStep:{flex:1,alignItems:'center',gap:5,minWidth:0},activityConnector:{position:'absolute',left:'50%',width:'100%',height:2,top:8},activityDot:{width:12,height:12,borderRadius:6,borderWidth:1.5,borderColor:'#CDD6D3',backgroundColor:'#FFFFFF',marginTop:2},activityStepLabel:{fontSize:11,color:'#6C7D7D',textAlign:'center'},activityCardFooter:{borderTopWidth:1,borderTopColor:'#EEF0EC',paddingTop:12,flexDirection:'row',alignItems:'center',gap:9},activityStatusRow:{flexDirection:'row',alignItems:'center',gap:6},activityStatusDot:{width:7,height:7,borderRadius:4,flexShrink:0},activityStatus:{fontSize:13,lineHeight:18,fontWeight:'600',flexShrink:1},activityNext:{fontSize:13,lineHeight:18,color:'#637574'},activityArrow:{width:40,height:40,borderRadius:20,alignItems:'center',justifyContent:'center',backgroundColor:'#102A30'},activityDecision:{borderRadius:20,backgroundColor:'#FFFFFF',padding:16,gap:12,borderWidth:1,borderColor:'#E5E9E3'},activityDecisionStatus:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:8,paddingVertical:5,borderRadius:12,flexShrink:1},activityDecisionIcon:{width:38,height:38,borderRadius:12,alignItems:'center',justifyContent:'center'},activityReview:{backgroundColor:'#102A30',borderRadius:20,minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,padding:8},activityReviewText:{fontSize:14,fontWeight:'600',color:'#FFFFFF'},
 photoTile:{flexGrow:0,flexShrink:1,flexBasis:'48%',minWidth:0,backgroundColor:'#133941',borderRadius:19,overflow:'hidden',padding:10,gap:8,minHeight:225,borderWidth:1,borderColor:'#244D51'},photoTileCompact:{flexBasis:'100%',minHeight:0,padding:11,gap:7},tileTopCompact:{alignItems:'center',gap:8},tileTags:{flex:1,minWidth:0,alignItems:'flex-end',gap:4},tileTagsCompact:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'flex-end'},tileScope:{gap:4},tileScopeCompact:{flexDirection:'row',alignItems:'baseline',flexWrap:'wrap',justifyContent:'space-between',columnGap:8},tileFacts:{gap:4},tileFactsCompact:{flexDirection:'row',flexWrap:'wrap',columnGap:10},photoArtwork:{position:'absolute',top:0,right:0,bottom:0,left:0,backgroundColor:'#204C51'},artFallback:{position:'absolute',top:0,right:0,bottom:0,left:0,alignItems:'flex-end',justifyContent:'center',paddingRight:14},tileTop:{flexDirection:'row',alignItems:'flex-start',gap:5},tileIcon:{width:32,height:32,borderRadius:11,backgroundColor:'#08776B',alignItems:'center',justifyContent:'center',flexShrink:0},tileMode:{backgroundColor:'#24575A',paddingHorizontal:6,paddingVertical:4,borderRadius:8,maxWidth:'100%'},tileUrgent:{backgroundColor:'#A82F49'},tileModeText:{fontSize:9,fontWeight:'800',color:'white'},tileTitle:{fontSize:16,lineHeight:20,fontWeight:'900',color:'white'},tileTrade:{fontSize:10,fontWeight:'600',color:'#B8DDD7'},tileMeta:{flexDirection:'row',alignItems:'center',gap:4,minWidth:0},tilePlace:{fontSize:11,color:'#E6F3F0',flexShrink:1},tileQuote:{fontSize:11,color:'#FBE0A3',fontWeight:'800'},tilePrice:{fontSize:16,lineHeight:19,fontWeight:'900',color:'white'},tileBottom:{flexDirection:'row',alignItems:'flex-end',gap:4,borderTopWidth:1,borderTopColor:'#FFFFFF35',paddingTop:7},tileMetaText:{fontSize:10,lineHeight:13,fontWeight:'700',color:'#DCEEEB',flexShrink:1},tileArrow:{width:31,height:31,borderRadius:16,backgroundColor:'#08776B',alignItems:'center',justifyContent:'center',flexShrink:0},
 detailHero:{backgroundColor:'#10272F',borderRadius:22,padding:15,gap:12,overflow:'hidden',borderWidth:1,borderColor:'#337D79'},modePill:{flexDirection:'row',alignItems:'center',gap:5,paddingVertical:6,paddingHorizontal:9,backgroundColor:'#24575A',borderRadius:9,flexShrink:1},urgentPill:{backgroundColor:'#A82F49'},modeText:{fontSize:10,fontWeight:'800',color:'white',flexShrink:1},detailTitle:{fontSize:25,lineHeight:30,fontWeight:'900',color:'white'},detailMetrics:{flexDirection:'row',gap:7},detailMetric:{flex:1,minWidth:0,borderWidth:1,borderColor:'#FFFFFF',backgroundColor:'#FFFFFFE8',borderRadius:13,padding:9,gap:4},metricLabel:{color:'#BBDDD9',fontSize:10,fontWeight:'600'},metricValue:{color:'white',fontSize:15,fontWeight:'900'},detailPanel:{backgroundColor:'white',borderRadius:18,padding:13,gap:10,borderWidth:1,borderColor:'#E0E7E7',shadowColor:'#10272F',shadowOpacity:.055,shadowRadius:8,shadowOffset:{width:0,height:3},elevation:1},stepCount:{fontSize:10,fontWeight:'800',color:'#526A73',backgroundColor:'#E8EEEF',paddingHorizontal:9,paddingVertical:5,borderRadius:20},track:{position:'absolute',top:18,left:'10%',right:'10%',height:2,backgroundColor:'#DCE7E7'},detailDot:{width:38,height:38,borderRadius:19,alignItems:'center',justifyContent:'center',backgroundColor:'#E8EEEF'},detailDotDone:{backgroundColor:'#08776B'},nextInline:{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:'#EAF5F0',padding:9,borderRadius:10},nextTitle:{fontSize:12,color:'#14574F',fontWeight:'800'},detailIcon:{backgroundColor:'#E8F4F2',width:34,height:34,borderRadius:11,alignItems:'center',justifyContent:'center'},detailFacts:{flexDirection:'row',flexWrap:'wrap',gap:16},mapButton:{flexDirection:'row',alignItems:'center',gap:5,padding:8,borderWidth:1,borderColor:'#C8E1DC',borderRadius:9},travelBar:{backgroundColor:'#103D46',borderRadius:12,padding:12,flexDirection:'row',alignItems:'center',gap:10},
 card:{backgroundColor:'#FFFFFF',borderRadius:17,padding:13,gap:8,borderWidth:1,borderColor:'#DBE6E2'},row:{flexDirection:'row',alignItems:'center',gap:7,flexWrap:'wrap'},between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'},wrap:{flexDirection:'row',flexWrap:'wrap',gap:10},type:{fontSize:11,fontWeight:'800',color:c.teal},test:{fontSize:9,color:c.muted,fontWeight:'800',letterSpacing:.5},title:{fontSize:17,fontWeight:'900',color:c.ink,flexShrink:1},sub:{fontSize:12,color:c.muted,lineHeight:17},badge:{paddingHorizontal:8,paddingVertical:5,borderRadius:8,maxWidth:'100%'},badgeText:{fontSize:10,fontWeight:'800'},rule:{height:1,backgroundColor:'#E5ECE9'},meta:{flexDirection:'row',alignItems:'center',gap:4,flexShrink:1},metaText:{fontSize:11,color:c.muted,flexShrink:1},price:{fontSize:16,fontWeight:'900',color:c.ink,textAlign:'right'},priceHint:{fontSize:10,color:c.muted,textAlign:'right'},nextPanel:{backgroundColor:'#E2F0E8',borderRadius:17,borderWidth:1,borderColor:'#C5DDD0',padding:14,flexDirection:'row',alignItems:'flex-start',gap:11},nextIcon:{backgroundColor:'#FFFFFF',width:40,height:40,borderRadius:13,alignItems:'center',justifyContent:'center'},link:{fontSize:12,fontWeight:'800',color:c.teal},hero:{backgroundColor:c.darkTeal,borderRadius:22,padding:18,gap:10},heroKicker:{color:'#BCD5D1',fontSize:10,fontWeight:'800',letterSpacing:.8,flexShrink:1},heroTitle:{color:'white',fontSize:26,fontWeight:'900',lineHeight:32},heroSub:{color:'#D0E1DE',fontSize:13},heroMetrics:{flexDirection:'row',gap:15,borderTopWidth:1,borderTopColor:'#3A5B5E',paddingTop:14},heroValue:{color:'white',fontSize:17,fontWeight:'800',marginTop:4},panel:{padding:15,gap:11,backgroundColor:'white',borderRadius:18,borderWidth:1,borderColor:'#E0E9E5'},section:{fontSize:16,fontWeight:'900',color:c.ink},timeline:{flexDirection:'row',justifyContent:'space-between',gap:4},step:{flex:1,alignItems:'center',gap:5},stepDot:{width:26,height:26,borderRadius:13,backgroundColor:'#E8EFED',alignItems:'center',justifyContent:'center'},stepDone:{backgroundColor:c.teal},stepLabel:{fontSize:10,color:c.muted,textAlign:'center'},label:{fontSize:11,color:c.muted,fontWeight:'700'},info:{gap:3},infoValue:{fontSize:14,fontWeight:'700',color:c.ink},body:{fontSize:14,color:c.ink,lineHeight:21},avatar:{width:42,height:42,borderRadius:14,backgroundColor:'#E7F1EC',alignItems:'center',justifyContent:'center'},secondary:{minHeight:44,borderRadius:12,backgroundColor:'#EAF2EF',padding:11,flexDirection:'row',alignItems:'center',gap:9},message:{padding:11,borderRadius:12,backgroundColor:'#F0F4F2',gap:4},input:{borderWidth:1,borderColor:'#D6E2DD',borderRadius:12,padding:12,fontSize:15,color:c.ink,backgroundColor:'#F6F9F8'},primary:{minHeight:48,backgroundColor:c.darkTeal,borderRadius:14,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8}
});

