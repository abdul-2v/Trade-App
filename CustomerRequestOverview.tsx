import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,View,useWindowDimensions,Platform} from 'react-native';
import {ArrowRight,CalendarDays,Check,ChevronRight,ClipboardList,Clock3,FileText,MapPin,MessageCircle,ShieldCheck,UserRound,Wallet,Wrench} from 'lucide-react-native';
import {activityStage,activityTrade} from './lib/customerActivity';
import {formatUKDateTime} from './lib/scheduling';
import {stageName} from './lib/adminSandbox';
import type {InlineJob} from './lib/inlineTestJobs';
import type {StageTool} from './lib/jobStageTools';
import {supabase} from './lib/supabase';
import {useWorkspaceRefresh} from './lib/useWorkspaceRefresh';
import {appointmentWindow,postedBrief} from './lib/jobAppointment.mjs';
import {withRequestDeadline} from './lib/requestDeadline.mjs';

export type CustomerDetailTab='overview'|'visit'|'documents'|'more';
const tabs=[['overview','Overview'],['visit','Visit'],['documents','Documents'],['more','More']] as const;
type Props={viewerId:string;tab:CustomerDetailTab;onTab:(tab:CustomerDetailTab)=>void;id:string;title:string;trade:string;timing:string;status:string;rawStatus:string;details:any;test?:InlineJob;demo:boolean;market:boolean;onTool:(tool:StageTool)=>void;onChat?:()=>void;chatBusy?:boolean;onAssurance:()=>void;};
const money=(p:number)=>'£'+(p/100).toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
const date=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))?formatUKDateTime(v):null;
const milestoneLabels=['Request','Offers','Visit','Done'];
function Panel({title,Icon,children}:{title:string;Icon:typeof FileText;children:React.ReactNode}){return <View style={s.panel}><View style={s.heading}><View style={s.icon}><Icon size={19} color="#245C59"/></View><Text style={s.headingText}>{title}</Text></View>{children}</View>}
function Fact({label,value}:{label:string;value:string}){return <View style={s.fact}><Text style={s.caption}>{label}</Text><Text style={s.factValue}>{value}</Text></View>}
function LinkRow({Icon,title,subtitle,onPress}:{Icon:typeof FileText;title:string;subtitle:string;onPress:()=>void}){return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({pressed})=>[s.linkRow,pressed&&{opacity:.7}]}><View style={s.icon}><Icon size={18} color="#245C59"/></View><View style={{flex:1,minWidth:0,gap:3}}><Text style={s.rowTitle}>{title}</Text><Text style={s.caption}>{subtitle}</Text></View><ChevronRight size={18} color="#245C59"/></Pressable>}
export default function CustomerRequestOverview({viewerId,id,title,trade,timing,status,rawStatus,details,test,demo,market,onTool,onChat,chatBusy,onAssurance,tab,onTab}:Props){
 const state=activityStage(test?.stage||(rawStatus==='offered'?'Waiting for tradesperson':rawStatus==='accepted'?status:rawStatus)),tone=activityTrade(trade);
 const {width,fontScale}=useWindowDimensions();
 const stacked=(width-28)/Math.max(1,fontScale)<285;
 const account=!demo&&!test?viewerId:'';
 const scope=account+':'+(market?'job':'urgent')+':'+id;
 const latestScope=useRef(scope);latestScope.current=scope;
 const serial=useRef(0);
 const [history,setHistory]=useState<{scope:string;quotes:number|null;invoices:number|null;pending:number|null}>();
 const counts=account&&history?.scope===scope?history:{quotes:null,invoices:null,pending:null};
 const refresh=useCallback(async()=>{
  if(!account||latestScope.current!==scope)return;
  const attempt=++serial.current;
  const current=()=>serial.current===attempt&&latestScope.current===scope;
  let verified=false;
  try{
   await withRequestDeadline(async()=>{
    const {data,error}=await supabase.auth.getUser();
    if(!current())return;
    if(error||data?.user?.id!==account){setHistory(undefined);return;}
    verified=true;
    const [q,i,p]=await Promise.all([
     supabase.from('trade_customer_proposals').select('id',{count:'exact',head:true}).eq('customer_id',account).eq(market?'job_id':'urgent_request_id',id),
     supabase.from('trade_invoices').select('id',{count:'exact',head:true}).eq('source','app').in('status',['sent','paid']).eq(market?'app_job_id':'urgent_request_id',id),
     supabase.from('trade_customer_proposals').select('id',{count:'exact',head:true}).eq('customer_id',account).eq(market?'job_id':'urgent_request_id',id).eq('decision','pending'),
    ]);
    if(current())setHistory({scope,quotes:q.error?null:q.count,invoices:i.error?null:i.count,pending:p.error?null:p.count});
   },10000,'Job paperwork did not respond.');
  }catch{
   if(current()){
    serial.current++;
    // An unverified session must never retain the previous owner's counts.
    setHistory(verified?{scope,quotes:null,invoices:null,pending:null}:undefined);
   }
  }
 },[account,scope,id,market]);
 useEffect(()=>{void refresh();return()=>{serial.current++;};},[refresh,rawStatus,details?.updated_at]);
 useWorkspaceRefresh(account,'customer-job-paperwork-'+id,refresh);
 const posted=!test?date(details?.created_at):null,updated=!test?date(details?.updated_at):null;
 const visit=appointmentWindow(details||{}),requested=date(visit.requested),ends=date(visit.end);
 const hasAppointment=visit.confirmed&&!test;
 const exampleAmount=test?.amountPence;
 const isClosed=state.step<0;
 const displayStatus=test?stageName(test.stage):status;
 const brief=postedBrief(title);
 const summary=test?.summary||details?.description||brief.body||details?.issue||title;
 const pending=!isClosed&&(counts.pending??0)>0;
 const next=pending?'Review your quotation'+((counts.pending??0)>1?'s':''):test?.stage==='invoice'?'Review the issued example invoice':state.next;
 const decision=!isClosed&&(pending||state.decision);
 const mainAction=()=>{if(pending||test?.stage==='quote'||test?.stage==='invoice')onTool(test?.stage==='invoice'?'invoice':'quotes');else if(test?.stage==='offer')onTool('offers');else onTab(state.step===3?'more':'visit');};
 const activeTravel=!test&&rawStatus==='en_route'&&Number(details?.estimated_arrival_minutes)>0;
 return <View style={{gap:11,marginBottom:12}}>
  <View style={s.hero}><View style={s.heroRing}/><View style={s.heroTop}><View style={[s.tradePill,{backgroundColor:tone.bg}]}><Wrench size={15} color={tone.ink}/><Text style={{color:tone.ink,fontSize:11,fontWeight:'800',flexShrink:1}}>{trade}</Text></View>{test||demo?<Text style={s.test}>TEST / DEMO</Text>:null}</View>
   <Text style={s.heroTitle}>{brief.title||'Job request'}</Text>
   <View style={s.heroMeta}><Clock3 size={15} color="#B5CDCB"/><Text style={s.heroSub}>{timing}</Text>{test?.area?<><MapPin size={15} color="#B5CDCB"/><Text style={s.heroSub}>{test.area}</Text></>:null}</View>
   <View style={s.heroDivider}/><View style={s.heroStatus}><View style={{width:9,height:9,borderRadius:5,backgroundColor:state.step<0?'#E9A48E':'#9ED8C5'}}/><Text style={s.heroStatusText}>{displayStatus}</Text></View>
   <Text style={s.heroSub}>{test?'Example request · no real booking':updated?'Updated '+updated:'Your job workspace'}</Text>
  </View>
  <View style={s.tabBar} accessibilityRole="tablist">{tabs.map(([key,label])=><Pressable key={key} accessibilityRole="tab" accessibilityState={{selected:tab===key}} onPress={()=>onTab(key)} style={[s.tab,stacked&&s.stack,tab===key&&s.tabActive]}><Text style={[s.tabText,tab===key&&s.tabTextActive]}>{label}</Text></Pressable>)}</View>
  {tab==='overview'?<>
  <View style={[s.next,{borderColor:state.tone+'48',backgroundColor:state.tone+'10'}]}><View style={[s.icon,{backgroundColor:'#FFFFFF'}]}><ArrowRight size={19} color={state.tone}/></View><View style={{flex:1,minWidth:0,gap:4}}><Text style={[s.caption,{color:state.tone,fontWeight:'800'}]}>{decision?'NEEDS YOUR DECISION':isClosed?'CLOSED REQUEST':'WHAT HAPPENS NEXT'}</Text><Text style={s.rowTitle}>{next}</Text><Text style={s.caption}>{isClosed?'Keep the request details for your records.':decision?'Review the details before making your decision.':state.waiting?'Responses and booking updates will appear as they are recorded.':'Check the latest appointment and job records.'}</Text>{!isClosed&&(decision||!state.waiting)?<Pressable accessibilityRole="button" onPress={mainAction} style={s.nextButton}><Text style={s.nextButtonText}>{pending?'Review quotes':test?.stage==='invoice'?'Review invoice':state.decision?state.action:state.step===3?'View aftercare':'View visit'}</Text><ArrowRight size={16} color="white"/></Pressable>:null}</View></View>
  <Panel title="Job progress" Icon={ClipboardList}>
   {!isClosed?<View style={s.timeline}>{milestoneLabels.map((label,i)=><View key={label} style={s.step}>{i<3?<View style={[s.connector,{backgroundColor:i<state.step?state.tone:'#DCE6E1'}]}/>:null}<View style={[s.dot,i<=state.step&&{backgroundColor:state.tone,borderColor:state.tone},i===state.step&&{borderWidth:3,borderColor:'#FFFFFF'}]}>{i<state.step?<Check size={13} color="white"/>:null}</View><Text style={[s.caption,{textAlign:'center'},i===state.step&&{color:state.tone,fontWeight:'800'}]}>{label}</Text></View>)}</View>:<Text style={s.caption}>No further steps are scheduled.</Text>}
   <Text style={s.caption}>{isClosed?'Request closed':'Stage '+(state.step+1)+' of 4 · '+displayStatus}</Text>
  </Panel>
  <View style={s.quickRow}>{(!demo||test)?<Pressable accessibilityRole="button" onPress={()=>onTab('documents')} style={[s.quick,stacked&&s.stack]}><FileText size={19} color="#245C59"/><Text style={s.quickTitle}>Paperwork</Text><Text style={s.caption}>{test?'Example records':counts.quotes===null||counts.invoices===null?'View records':(counts.quotes+counts.invoices)+' '+(counts.quotes+counts.invoices===1?'document':'documents')}</Text></Pressable>:null}<Pressable accessibilityRole="button" onPress={()=>onTab('visit')} style={[s.quick,stacked&&s.stack]}><CalendarDays size={19} color="#245C59"/><Text style={s.quickTitle}>Your visit</Text><Text style={s.caption}>{hasAppointment?'Confirmed appointment':activeTravel?'On the way':'View details'}</Text></Pressable>{onChat?<Pressable accessibilityRole="button" onPress={onChat} disabled={chatBusy} accessibilityState={{disabled:!!chatBusy,busy:!!chatBusy}} style={[s.quick,stacked&&s.stack]}><MessageCircle size={19} color="#245C59"/><Text style={s.quickTitle}>Messages</Text><Text style={s.caption}>{chatBusy?'Opening chat…':'Open chat'}</Text></Pressable>:null}</View>
  <Panel title="Your job brief" Icon={FileText}><Text style={s.body}>{String(summary).replace(/^\[TEST\]\s*/,'')}</Text><View style={s.facts}><Fact label="Trade" value={trade}/><Fact label="Booking type" value={timing}/>{test?.area?<Fact label="Area" value={test.area}/>:null}{posted?<Fact label="Submitted" value={posted}/>:null}<Fact label="Request reference" value={test?id.split(':').slice(-1)[0]||id:id}/></View></Panel>
  </>:null}
  {tab==='visit'?<>
  <Panel title="Appointment & arrival" Icon={CalendarDays}><View style={s.facts}><Fact label="Visit status" value={isClosed?'Closed':hasAppointment?'Confirmed appointment':test?test.stage==='visit'?'Time proposed':state.step>=2?'Example visit stage':'Not yet confirmed':requested?'Time requested':'Not yet confirmed'}/><Fact label={hasAppointment?"Confirmed start":"Preferred time"} value={requested||'To be arranged'}/>{ends?<Fact label={hasAppointment?"Confirmed end":"Requested end"} value={ends}/>:null}{activeTravel?<Fact label="Estimated arrival" value={String(details.estimated_arrival_minutes)+' min'}/>:null}</View><Text style={s.caption}>{hasAppointment?'Manage your booking using the appointment controls below.':'A requested or proposed time is not a confirmed booking.'}</Text></Panel>
  {test?<Panel title="Tradesperson & conversation" Icon={UserRound}><View style={s.contact}><View style={s.avatar}><Text style={s.rowTitle}>{test.business.split(' ').slice(0,2).map(w=>w[0]).join('')}</Text></View><View style={{flex:1,gap:3}}><Text style={s.rowTitle}>{test.business}</Text><Text style={s.caption}>{trade} · Fictional contact</Text></View></View>{test.messages.slice(-2).map((m,i)=><View key={i} style={s.message}><Text style={s.caption}>{m.from==='system'?'Job update':m.from==='customer'?'You':test.business} · {m.time.includes('T')?new Date(m.time).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):m.time}</Text><Text style={s.body}>{m.text}</Text></View>)}{onChat?<LinkRow Icon={MessageCircle} title="Open test conversation" subtitle={test.messages.length+' example messages'} onPress={onChat}/>:null}</Panel>:null}
  </>:null}
  {tab==='documents'?<>
  <Panel title="Pricing & paperwork" Icon={Wallet}>
   {exampleAmount!=null?<><View style={s.price}><Text style={s.caption}>ILLUSTRATIVE JOB VALUE</Text><Text style={s.priceText}>{money(exampleAmount)}</Text><View style={s.facts}><Fact label="Example deposit" value={money(test?.depositPence||0)}/><Fact label="Example balance" value={money(test?.stage==='paid'?0:Math.max(0,exampleAmount-(test?.depositPence||0)))}/></View></View><Text style={s.caption}>Example values only. No payment has been taken.</Text></>:<Text style={s.body}>{test?'No example price recorded.':'Review the issued job documents for confirmed prices, scope and balances.'}</Text>}
   {(!demo||test)?<><LinkRow Icon={FileText} title="Quotes & proposals" subtitle={test?'Open example quote':counts.quotes===null?'View job-linked quotes':counts.quotes+' '+(counts.quotes===1?'quotation':'quotations')+' linked to this job'} onPress={()=>onTool('quotes')}/><LinkRow Icon={Wallet} title="Invoices & receipts" subtitle={test?'Open example invoice':counts.invoices===null?'View job-linked invoices':counts.invoices+' '+(counts.invoices===1?'invoice':'invoices')+' linked to this job'} onPress={()=>onTool('invoice')}/><LinkRow Icon={ClipboardList} title="Repair brief & access notes" subtitle="Open the job-linked FirstFix workspace" onPress={()=>onTool('firstFix')}/><LinkRow Icon={Check} title="Handover & snag list" subtitle="Review work and record outstanding items" onPress={()=>onTool('handover')}/></>:null}
  </Panel>
  </>:null}
  {tab==='more'?<Panel title="Job protection & aftercare" Icon={ShieldCheck}><Text style={s.body}>Keep agreed work, extras and completion checks together. Review any changes before approving them.</Text><LinkRow Icon={ShieldCheck} title="ScopeGuard & FinishProof" subtitle="Open your assurance workspace" onPress={onAssurance}/></Panel>:null}
 </View>;
}
const s=StyleSheet.create({
 stack:{flexBasis:'46%',flexGrow:1},tabBar:{flexDirection:'row',flexWrap:'wrap',backgroundColor:'#E8E5DC',padding:4,borderRadius:15,gap:3},tab:{flex:1,minWidth:0,minHeight:Platform.OS==='android'?48:44,justifyContent:'center',alignItems:'center',borderRadius:12,paddingHorizontal:2},tabActive:{backgroundColor:'#FFFFFF'},tabText:{fontSize:12,fontWeight:'700',color:'#617572',textAlign:'center'},tabTextActive:{color:'#102A30',fontWeight:'900'},nextButton:{backgroundColor:'#102A30',alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:8,borderRadius:12,paddingHorizontal:12,paddingVertical:10,minHeight:Platform.OS==='android'?48:44,marginTop:4},nextButtonText:{fontSize:12,fontWeight:'800',color:'white',flexShrink:1},quickRow:{flexDirection:'row',gap:7,flexWrap:'wrap'},quick:{flex:1,minWidth:0,backgroundColor:'white',borderWidth:1,borderColor:'#E4E8E2',borderRadius:15,padding:10,gap:5,minHeight:83},quickTitle:{fontSize:13,fontWeight:'800',color:'#102A30'},
 hero:{backgroundColor:'#102A30',borderRadius:22,padding:15,gap:8,overflow:'hidden'},heroRing:{position:'absolute',width:170,height:170,right:-45,top:-65,borderRadius:85,borderWidth:1,borderColor:'#FFFFFF20'},heroTop:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:7},tradePill:{flexDirection:'row',alignItems:'center',gap:5,borderRadius:9,padding:7,flexShrink:1},test:{fontSize:10,fontWeight:'800',color:'#C4D9D5'},heroTitle:{fontSize:25,lineHeight:30,fontWeight:'900',color:'white'},heroMeta:{flexDirection:'row',alignItems:'center',flexWrap:'wrap',gap:5},heroSub:{fontSize:12,color:'#B5CDCB',lineHeight:17,flexShrink:1},heroDivider:{height:1,backgroundColor:'#FFFFFF25'},heroStatus:{flexDirection:'row',alignItems:'center',gap:7},heroStatusText:{fontSize:16,fontWeight:'800',color:'white',flexShrink:1},next:{flexDirection:'row',alignItems:'flex-start',gap:10,padding:12,borderRadius:16,borderWidth:1},panel:{backgroundColor:'#FFFFFF',borderRadius:19,borderWidth:1,borderColor:'#E4E8E2',padding:13,gap:10},heading:{flexDirection:'row',alignItems:'center',gap:8},icon:{width:34,height:34,borderRadius:11,backgroundColor:'#E8F1ED',alignItems:'center',justifyContent:'center',flexShrink:0},headingText:{fontSize:18,fontWeight:'900',color:'#102A30',flex:1},rowTitle:{fontSize:14,fontWeight:'800',color:'#102A30',flexShrink:1},caption:{fontSize:12,lineHeight:17,color:'#617572',flexShrink:1},body:{fontSize:14,lineHeight:21,color:'#243D3D'},facts:{flexDirection:'row',flexWrap:'wrap',gap:10},fact:{flexGrow:1,flexBasis:'45%',minWidth:0,gap:4,paddingVertical:9,borderTopWidth:1,borderTopColor:'#E5EBE6'},factValue:{fontSize:13,lineHeight:18,fontWeight:'800',color:'#102A30'},timeline:{flexDirection:'row',paddingTop:5,paddingBottom:4},step:{flex:1,minWidth:0,alignItems:'center',gap:5},connector:{position:'absolute',top:11,left:'50%',width:'100%',height:2},dot:{width:23,height:23,borderRadius:12,backgroundColor:'#FFFFFF',borderColor:'#DCE6E1',borderWidth:2,alignItems:'center',justifyContent:'center'},linkRow:{flexDirection:'row',alignItems:'center',gap:8,borderTopWidth:1,borderTopColor:'#EEF0EC',paddingTop:10,minHeight:52},price:{backgroundColor:'#EAF3EE',borderRadius:13,padding:10,gap:8},priceText:{fontSize:24,fontWeight:'900',color:'#102A30'},contact:{flexDirection:'row',alignItems:'center',gap:9},avatar:{width:43,height:43,borderRadius:22,backgroundColor:'#E8F1ED',alignItems:'center',justifyContent:'center'},message:{padding:9,borderRadius:10,backgroundColor:'#F3F6F2',gap:3}
});