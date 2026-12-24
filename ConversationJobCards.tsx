import React,{useCallback,useEffect,useState} from 'react';
import {ActivityIndicator,ScrollView,StyleSheet,Text,View} from 'react-native';
import {CalendarClock,ChevronDown,ChevronRight,BriefcaseBusiness} from 'lucide-react-native';
import {supabase} from './lib/supabase';
import {formatUKDateTime} from './lib/scheduling';
import {MotionPressable} from './Motion';
import {theme} from './theme';
import BookingReschedulePanel from './BookingReschedulePanel';

type Job={id:string;issue:string;status:string;requested_start:string|null;
 requested_end:string|null;appointment_id:string|null;created_at:string};
type Props={conversationId:string;viewerId:string;role:'customer'|'tradesperson';onOpenJob:(jobId:string)=>void};
const active=(status:string)=>['accepted','en_route','arrived','in_progress'].includes(status);
export default function ConversationJobCards({conversationId,viewerId,role,onOpenJob}:Props){
 const [jobs,setJobs]=useState<Job[]>([]);
 const [expanded,setExpanded]=useState<string|null>(null);
 const [sectionOpen,setSectionOpen]=useState(false);
 const [loading,setLoading]=useState(true);
 const reload=useCallback(async()=>{
  const {data:conversation}=await supabase.from('conversations')
   .select('id,customer_id,tradesperson_id').eq('id',conversationId).maybeSingle();
  if(!conversation||!viewerId||![conversation.customer_id,conversation.tradesperson_id].includes(viewerId)){setJobs([]);setLoading(false);return;}
  const {data,error}=await supabase.from('jobs')
   .select('id,issue,status,requested_start,requested_end,appointment_id,created_at')
   .eq('customer_id',conversation.customer_id)
   .or('accepted_tradesperson_id.eq.'+conversation.tradesperson_id+
       ',preferred_tradesperson_id.eq.'+conversation.tradesperson_id)
   .order('created_at',{ascending:false}).limit(4);
  if(!error)setJobs((data||[]) as Job[]);
  setLoading(false);
 },[conversationId,viewerId]);

 useEffect(()=>{
  let alive=true;
  void reload();
  const timer=setInterval(()=>{if(alive)void reload()},45000);
  return()=>{alive=false;clearInterval(timer);};
 },[reload]);

 if(loading)return <ActivityIndicator color={theme.colors.teal} size="small" style={{padding:5}}/>;
 if(!jobs.length)return null;
 return <View style={s.section}>
  <MotionPressable style={s.summary} onPress={()=>setSectionOpen(v=>!v)} accessibilityRole="button" accessibilityLabel="Linked jobs and booking details" accessibilityState={{expanded:sectionOpen}}><View style={s.summaryIcon}><BriefcaseBusiness size={22} color={theme.colors.teal}/></View><View style={s.summaryIdentity}><Text style={s.summaryText} numberOfLines={2}>{jobs.length===1?jobs[0].issue:jobs.length+' linked jobs'}</Text><Text style={s.sub} numberOfLines={1}>{jobs.length===1?(jobs[0].status==='posted'?'Request posted':jobs[0].status.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase())):'Job and appointment details'}</Text></View>{sectionOpen?<ChevronDown size={16} color={theme.colors.teal}/>:<ChevronRight size={16} color={theme.colors.teal}/>}</MotionPressable>
  {sectionOpen?<ScrollView style={s.root} contentContainerStyle={s.content}
   nestedScrollEnabled keyboardShouldPersistTaps="handled">
  {jobs.map(job=>{
   const open=expanded===job.id;
   const confirmed=Boolean(job.appointment_id&&job.requested_start&&job.requested_end);
   const mayArrange=job.status==='accepted'||job.status==='en_route';
   return <View key={job.id} style={s.card}>
    <MotionPressable onPress={()=>setExpanded(open?null:job.id)} style={s.line}
     accessibilityRole="button" accessibilityLabel={'Booking details: '+job.issue}>
     <CalendarClock size={17} color={theme.colors.teal}/>
     <View style={{flex:1}}>
      <Text style={s.title} numberOfLines={1}>{job.issue}</Text>
      <Text style={s.sub}>
       {confirmed&&job.requested_start?'Confirmed · '+formatUKDateTime(job.requested_start):
        active(job.status)?'Time awaiting agreement':
        job.status==='cancelled'?'Cancelled':
        job.requested_start?'Requested · '+formatUKDateTime(job.requested_start):
        'Request · '+job.status.replace(/_/g,' ')}
      </Text>
     </View>
     {open?<ChevronDown size={18} color={theme.colors.teal}/>:<ChevronRight size={18} color={theme.colors.teal}/>}
    </MotionPressable>
    {open?<View style={s.detail}>
      <Text style={s.note}>
       {confirmed?'This appointment is reserved in the professional diary.':
        active(job.status)?'You can propose a visit time. It must be agreed by both people.':
        'A requested time is not a confirmed booking.'}
      </Text>
      {mayArrange?<BookingReschedulePanel viewerId={viewerId} jobId={job.id}
       currentStart={confirmed?job.requested_start:null}
       currentEnd={confirmed?job.requested_end:null} onUpdated={()=>{void reload()}}/>:null}
      <MotionPressable style={s.action} onPress={()=>onOpenJob(job.id)} accessibilityRole="button">
       <BriefcaseBusiness size={15} color="#FFFFFF"/>
       <Text style={s.actionText}>{role==='customer'?'View job in Activity':'View job in Jobs'}</Text>
      </MotionPressable>
    </View>:null}
   </View>
  })}
 </ScrollView>:null}</View>;
}
const s=StyleSheet.create({
 section:{marginHorizontal:16,marginTop:4,marginBottom:4,backgroundColor:'#EAF0ED',borderRadius:15,overflow:'hidden'},
 summary:{paddingHorizontal:12,paddingVertical:11,minHeight:58,flexDirection:'row',alignItems:'center',gap:11},summaryIcon:{width:35,alignItems:'center',flexShrink:0},summaryIdentity:{flex:1,minWidth:0},summaryText:{fontSize:14,fontWeight:'700',color:theme.colors.ink},
 root:{paddingHorizontal:16,backgroundColor:'#EAF0ED',maxHeight:200,flexGrow:0},
 content:{paddingVertical:2},
 card:{borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#DCE5E1'},
 line:{paddingVertical:9,minHeight:54,flexDirection:'row',alignItems:'center',gap:9},
 title:{fontSize:13,fontWeight:'600',color:theme.colors.ink},
 sub:{fontSize:11,color:theme.colors.muted,marginTop:3},
 detail:{paddingHorizontal:10,paddingBottom:11},
 note:{color:theme.colors.muted,fontSize:11,lineHeight:17},
 action:{backgroundColor:theme.colors.darkTeal,minHeight:39,borderRadius:8,
 justifyContent:'center',alignItems:'center',flexDirection:'row',gap:7,marginTop:6},
 actionText:{fontSize:11,fontWeight:'800',color:'#FFFFFF'}
});
