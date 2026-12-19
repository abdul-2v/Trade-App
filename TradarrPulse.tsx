import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,AppState,Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {Activity,Bell,BriefcaseBusiness,MapPin,RefreshCw,TrendingUp} from 'lucide-react-native';
import {supabase} from './lib/supabase';
import {theme} from './theme';
import WorkAreaMapPreview from './WorkAreaMapPreview';

type Zone={lat:number;lng:number;band:string};
type Opportunity={id:string;summary:string;trade:string;timing:string;distance_miles:number;interest_status:string|null};
type DirectOffer={offer_id:string;job_id:string;source:'job'|'urgent';title:string;trade:string;timing:string;price:number|null;distance_miles:number|null};
type Snapshot={direct_offers?:DirectOffer[];configured:boolean;trade?:string;radius?:number;origin?:{lat:number;lng:number};searches?:number|string|null;activity?:{label:string;count:number|string}[];zones?:Zone[];opportunities?:Opportunity[];reach?:Record<string,number>;missed?:number;alerts?:boolean;updated_at?:string};
type Mode='compact'|'board'|'map'|'reach';
const C=theme.colors;
function Button({label,onPress,secondary=false,disabled=false}:{label:string;onPress:()=>void;secondary?:boolean;disabled?:boolean}){
 return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[S.button,secondary&&S.secondary,disabled&&{opacity:.5}]}><Text style={[S.buttonText,secondary&&{color:C.teal}]}>{label}</Text></Pressable>
}
function usePulse(){
 const [data,setData]=useState<Snapshot|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const version=useRef(0);
 const refresh=useCallback(async()=>{const v=++version.current;setLoading(true);
  try{const {data,error}=await supabase.rpc('tradarr_pulse_live_snapshot');if(error)throw error;if(v===version.current){setData(data as Snapshot);setError('')}}
  catch(e:any){if(v===version.current)setError(e?.message||'Could not load local activity')}
  finally{if(v===version.current)setLoading(false)}
 },[]);
 useEffect(()=>{void refresh();const sub=AppState.addEventListener('change',s=>{if(s==='active')void refresh()});const timer=setInterval(()=>{if(AppState.currentState==='active')void refresh()},10000);return()=>{version.current++;sub.remove();clearInterval(timer)}},[refresh]);
 return {data,error,loading,refresh};
}
function Metric({label,value}:{label:string;value:number|string|null|undefined}){return <View style={S.metric}><Text style={S.number}>{value??'—'}</Text><Text style={S.small}>{label}</Text></View>}
export function TradarrPulse({mode='compact',onOpen,onProfile,onReviewOffer}:{mode?:Mode;onOpen?:()=>void;onProfile?:()=>void;onReviewOffer?:(source:'job'|'urgent',id:string)=>void}){
 const {data,error,loading,refresh}=usePulse();
 const [busy,setBusy]=useState('');
 const action=async(name:string,args:Record<string,unknown>,key:string)=>{if(busy)return;setBusy(key);try{const {error}=await supabase.rpc(name,args);if(error)throw error;await refresh()}catch(e:any){Alert.alert('Could not update',e?.message||'Try again.')}finally{setBusy('')}};
 const direct=data?.direct_offers||[],jobs=data?.opportunities||[],activity=data?.activity||[],reach=data?.reach||{};
 const heading=mode==='reach'?'Your business reach':mode==='map'?'Demand near you':mode==='board'?'Open opportunities':'Tradarr Pulse';
 const found=(label:string)=>activity.find(a=>a.label===label)?.count;
 const zones=(data?.zones||[]).filter(z=>Number.isFinite(z.lat)&&Number.isFinite(z.lng)&&['5–9','10–19','20+'].includes(z.band));
 const urgentOffers=direct.filter(j=>j.source==='urgent').length;
 const sharedCount=jobs.length>=40?'40+':jobs.length;
 const bands=[{label:'5–9',color:'#E6AD67'},{label:'10–19',color:'#E0704C'},{label:'20+',color:'#9C3826'}];
 const hasActivity=!!data?.searches||activity.length>0;
 return <View style={S.card}>
 <View style={S.head}><View style={S.icon}>{mode==='reach'?<TrendingUp size={21} color={C.teal}/>:mode==='map'?<MapPin size={21} color={C.teal}/>:mode==='board'?<BriefcaseBusiness size={21} color={C.teal}/>:<Activity size={21} color={C.teal}/>}</View><View style={{flex:1,minWidth:0}}><Text style={S.title}>{heading}</Text><Text style={S.small}>{data?.configured?data.trade+' · '+data.radius+' mile work area':'Genuine local activity'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Refresh activity" onPress={refresh} style={S.refresh}><RefreshCw size={18} color={C.teal}/></Pressable></View>
 {error?<><Text style={S.copy}>Activity could not refresh. {data?'Last available figures are shown.':''}</Text><Button label="Retry" onPress={refresh} secondary/></>:null}
 {!data&&loading?<ActivityIndicator color={C.teal}/>:null}
 {data&&!data.configured?<><Text style={S.copy}>Set your work area to see relevant local demand and opportunities.</Text>{onProfile&&<Button label="Set work area" onPress={onProfile}/>}</>:null}
 {data?.configured&&<>
 {(mode==='compact'||mode==='board')&&<><View style={S.metrics}><Metric label="Customers searching · 7 days" value={data.searches}/><Metric label="Open opportunities" value={jobs.length===40?(direct.length+40)+'+':direct.length+jobs.length}/></View><View style={S.metrics}><Metric label="Urgent requests · 7 days" value={found('Urgent requests')}/><Metric label="Completed · 7 days" value={found('Completed jobs')}/></View><Text style={S.small}>Activity is shown in ranges to protect customer privacy. A dash means insufficient data.</Text></>}
 {mode==='compact'&&<Button label="Explore local opportunities" onPress={()=>onOpen?.()}/>}
 {mode==='board'&&<>
 <View style={S.divider}/><Text style={S.section}>Incoming job offers · {direct.length}</Text>{direct.length?direct.map(j=><View key={j.offer_id} style={S.job}><Text style={S.bold}>{j.title}</Text><Text style={S.small}>{j.trade} · {j.timing}{j.distance_miles==null?'':' · '+Number(j.distance_miles).toFixed(1)+' mi'}</Text><Text style={S.bold}>{j.price==null?'Price to agree':'£'+Number(j.price).toFixed(2)}</Text>{onReviewOffer&&<Button label="Review job offer" onPress={()=>onReviewOffer(j.source,j.offer_id)}/>}</View>):<Text style={S.small}>No direct offers waiting.</Text>}<View style={S.divider}/><Text style={S.section}>Available to express interest</Text><Text style={S.small}>Customers choose to share these jobs. Interest is not a booking; wait for their invitation.</Text>
 {jobs.length===0?<View style={S.empty}><Text style={S.bold}>No open opportunities yet</Text><Text style={S.small}>New customer-shared jobs will appear here when they match your trade and work area.</Text></View>:jobs.map(job=><View key={job.id} style={S.job}><Text style={S.bold}>{job.summary}</Text><Text style={S.small}>{job.trade} · {job.timing} · within {job.distance_miles} mi of work area</Text>{job.interest_status==='pending'?<Button secondary label="Interest sent · withdraw" disabled={!!busy} onPress={()=>void action('tradarr_pulse_interest',{p_job:job.id,p_withdraw:true},job.id)}/>:job.interest_status?<Text style={S.small}>{job.interest_status==='invited'?'Invitation sent — check Jobs':job.interest_status==='withdrawn'?'Interest withdrawn':'Customer declined'}</Text>:<Button label="Interested in this job" disabled={!!busy} onPress={()=>void action('tradarr_pulse_interest',{p_job:job.id},job.id)}/>}</View>)}
 <View style={S.divider}/><Text style={S.section}>Local activity · last 7 days</Text>{activity.length?activity.map(a=><View key={a.label} style={S.line}><Text style={S.copy}>{a.label}</Text><Text style={S.bold}>{a.count}</Text></View>):<Text style={S.small}>Not enough activity yet for a privacy-safe local summary.</Text>}
 <View style={S.divider}/><View style={S.head}><Bell color={C.teal} size={20}/><View style={{flex:1}}><Text style={S.bold}>Local opportunity alerts</Text><Text style={S.small}>Optional notifications for new eligible work.</Text></View></View><Button secondary label={data.alerts?'Turn alerts off':'Turn alerts on'} disabled={!!busy} onPress={()=>void action('tradarr_pulse_alerts',{p_enabled:!data.alerts},'alerts')}/>
 <Text style={S.small}>{data.missed??0} expired invitations in the last 7 days. Expired doesn't necessarily mean you were offline.</Text>
 </>}
 {mode==='map'&&<>
 <View style={S.demandHeading}><Text style={S.section}>Work available now</Text><Text style={S.small}>Live matches for your registered trade and work area.</Text></View>
 <View style={S.metrics}><Metric label="Direct job offers" value={direct.length}/><Metric label="Urgent offers" value={urgentOffers}/></View>
 <View style={S.metrics}><Metric label="Shared matching jobs" value={sharedCount}/><Metric label="Active demand areas · 7 days" value={zones.length}/></View>
 {onOpen&&<Button label="View local opportunities" onPress={onOpen}/>}
 <View style={S.divider}/><Text style={S.section}>Where customers need work</Text>
 <Text style={S.small}>Last 7 days · customer searches and posted jobs, grouped into broad areas.</Text>
 {data.origin&&<View style={S.map}><WorkAreaMapPreview latitude={data.origin.lat} longitude={data.origin.lng} showPin={false} demandZones={zones} demandRadius={data.radius}/></View>}
 <View style={S.demandLegend}><View style={S.legendItem}><View style={S.areaKey}/><Text style={S.small}>Approx. work area</Text></View><Text style={S.small}>Customers per area</Text></View>
 <View style={S.demandLegend}>{bands.map(b=><View key={b.label} style={S.legendItem}><View style={[S.legendSwatch,{backgroundColor:b.color}]}/><Text style={S.small}>{b.label}</Text></View>)}</View>
 {zones.length>0?<View style={S.empty}><Text style={S.bold}>{zones.length} {zones.length===1?'area':'areas'} with measurable demand</Text><Text style={S.small}>{bands.map(b=>({label:b.label,n:zones.filter(z=>z.band===b.label).length})).filter(b=>b.n>0).map(b=>b.n+' '+(b.n===1?'area':'areas')+' with '+b.label+' customers').join(' · ')}</Text></View>:<View style={S.empty}><Text style={S.bold}>Not enough activity for hotspots yet</Text><Text style={S.small}>Areas appear once at least five different customers search or post work. You can still receive offers and find shared jobs below.</Text></View>}
 <View style={S.divider}/><Text style={S.section}>Demand over the last 7 days</Text>
 <View style={S.metrics}><Metric label="Customers searching" value={data.searches}/><Metric label="Job requests" value={found('Job requests')}/></View>
 <View style={S.metrics}><Metric label="Urgent requests" value={found('Urgent requests')}/><Metric label="Completed jobs" value={found('Completed jobs')}/></View>
 <Text style={S.small}>{hasActivity?'Ranges protect customer privacy; a dash means insufficient data.':'Not enough recorded activity to publish these figures yet. A dash does not mean zero.'}</Text>
 <View style={S.divider}/><Text style={S.section}>Latest matching work</Text>
 {direct.length===0&&jobs.length===0?<View style={S.empty}><Text style={S.bold}>No matching work waiting</Text><Text style={S.small}>New eligible offers and customer-shared jobs will appear here as they arrive.</Text></View>:<>
 {direct.slice(0,2).map(j=><View key={j.offer_id} style={S.job}><Text style={S.demandTag}>{j.source==='urgent'?'Urgent offer':'Direct offer'}</Text><Text style={S.bold}>{j.title}</Text><Text style={S.small}>{j.timing}{j.distance_miles==null?'':' · '+Number(j.distance_miles).toFixed(1)+' mi'}</Text></View>)}
 {jobs.slice(0,3).map(j=><View key={j.id} style={S.job}><Text style={S.demandTag}>Shared job{j.interest_status?' · '+j.interest_status:''}</Text><Text style={S.bold}>{j.summary}</Text><Text style={S.small}>{j.timing} · within {j.distance_miles} mi of work area</Text></View>)}
 <Text style={S.small}>Open local opportunities to review offers or express interest.</Text></>}
 <View style={S.divider}/><View style={S.head}><Bell color={C.teal} size={20}/><View style={{flex:1}}><Text style={S.bold}>New work alerts</Text><Text style={S.small}>Get notified when eligible new work is shared.</Text></View></View><Button secondary label={data.alerts?'Alerts on · turn off':'Enable alerts'} disabled={!!busy} onPress={()=>void action('tradarr_pulse_alerts',{p_enabled:!data.alerts},'alerts')}/>
 </>}
 {mode==='reach'&&<><Text style={S.small}>Last 7 days · measured customer interactions only.</Text><View style={S.metrics}><Metric label="Profile viewers" value={reach.profile_views}/><Metric label="New saves" value={reach.saved}/></View><View style={S.metrics}><Metric label="New conversations" value={reach.enquiries}/><Metric label="Jobs won" value={reach.won}/></View><Text style={S.small}>Profile views are counted once per customer in the period. Search appearances aren't measured yet.</Text></>}
 </>}
 </View>
}
type Interest={trader_id:string;name:string;status:string};
export function CustomerOpportunity({jobId,onChanged}:{jobId:string;onChanged?:()=>void}){
 const [state,setState]=useState<{summary:string|null;interests:Interest[]}|null>(null),[summary,setSummary]=useState(''),[expanded,setExpanded]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const seq=useRef(0);
 const load=useCallback(async()=>{const v=++seq.current;const {data,error}=await supabase.rpc('tradarr_pulse_customer',{p_job:jobId});if(v!==seq.current)return;if(error){setError(error.message);return;}setState(data);setSummary(data?.summary||'');setError('')},[jobId]);
 useEffect(()=>{void load();return()=>{seq.current++}},[load]);
 const act=async(name:string,args:Record<string,unknown>)=>{if(busy)return;setBusy(true);setError('');try{const {error}=await supabase.rpc(name,{p_job:jobId,...args});if(error)throw error;await load();onChanged?.()}catch(e:any){setError(e?.message||'Could not update')}finally{setBusy(false)}};
 const pending=(state?.interests||[]).filter(x=>x.status==='pending');
 return <View style={S.card}><Text style={S.title}>Open to local trades</Text><Text style={S.small}>{state?.summary?'Your request is on the opportunities board.':'Share a short work-only summary with suitable local tradespeople. You choose who to invite.'}</Text>
 {error?<Text accessibilityRole="alert" style={S.copy}>{error}</Text>:null}
 <Button secondary label={expanded?'Hide options':state?.summary?'Manage shared job'+(pending.length?' · '+pending.length+' interested':''):'Share with local trades'} onPress={()=>{setExpanded(v=>!v);void load()}}/>
 {expanded&&<><Text style={S.small}>Do not include your name, address, phone, email or other private details. Only your summary, trade, timing and approximate distance are shown.</Text><TextInput style={S.input} value={summary} onChangeText={setSummary} maxLength={140} multiline placeholder="e.g. Replace a leaking kitchen tap" placeholderTextColor={C.muted} accessibilityLabel="Public work summary"/>
 <Button label={state?.summary?'Update summary':'Publish to opportunities'} disabled={busy||summary.trim().length<5} onPress={()=>void act('tradarr_pulse_publish',{p_summary:summary.trim()})}/>
 {state?.summary&&<Button secondary disabled={busy} label="Stop sharing" onPress={()=>void act('tradarr_pulse_publish',{p_summary:null})}/>}
 {pending.map(i=><View style={S.job} key={i.trader_id}><Text style={S.bold}>{i.name||'Local tradesperson'}</Text><Text style={S.small}>Interested in your job</Text><Button label="Send job invitation" disabled={busy} onPress={()=>void act('tradarr_pulse_decide',{p_trader:i.trader_id,p_invite:true})}/><Button secondary label="Decline interest" disabled={busy} onPress={()=>void act('tradarr_pulse_decide',{p_trader:i.trader_id,p_invite:false})}/></View>)}</>}
 </View>
}
export function recordPulseSearch(trade:string,lat:number,lon:number){if(trade==='All'||!Number.isFinite(lat)||!Number.isFinite(lon))return;void supabase.rpc('tradarr_pulse_record',{p_kind:'search',p_trade:trade,p_lat:Math.floor(lat*10)/10+.05,p_lon:Math.floor(lon*10)/10+.05}).then(()=>{},()=>{})}
export function recordPulseProfile(id:string,trade:string){if(id.startsWith('live-'))void supabase.rpc('tradarr_pulse_record',{p_kind:'profile',p_trade:trade,p_target:id.slice(5)}).then(()=>{},()=>{})}
const S=StyleSheet.create({card:{backgroundColor:C.white,borderRadius:22,borderWidth:1,borderColor:C.line,padding:15,gap:10,marginBottom:12},head:{flexDirection:'row',alignItems:'center',gap:10},icon:{width:40,height:40,borderRadius:13,backgroundColor:C.tealTint,alignItems:'center',justifyContent:'center'},title:{fontSize:19,fontWeight:'800',color:C.ink,letterSpacing:-.4},section:{fontSize:16,fontWeight:'800',color:C.ink},bold:{fontSize:15,fontWeight:'700',color:C.ink},copy:{fontSize:14,color:C.ink,lineHeight:20},small:{fontSize:12,color:C.muted,lineHeight:17},metrics:{flexDirection:'row',gap:8},metric:{flex:1,minWidth:0,padding:10,borderRadius:13,backgroundColor:C.soft,gap:3},number:{fontSize:24,fontWeight:'800',color:C.teal},refresh:{width:44,height:44,alignItems:'center',justifyContent:'center'},button:{minHeight:44,backgroundColor:C.darkTeal,borderRadius:13,alignItems:'center',justifyContent:'center',padding:9},secondary:{backgroundColor:C.tealTint},buttonText:{fontSize:14,fontWeight:'700',color:C.white,textAlign:'center'},job:{borderWidth:1,borderColor:C.line,borderRadius:14,padding:12,gap:8},line:{flexDirection:'row',justifyContent:'space-between',gap:10},divider:{height:1,backgroundColor:C.line,marginVertical:3},empty:{padding:12,borderRadius:14,backgroundColor:C.soft,gap:5},map:{height:280,borderRadius:16,overflow:'hidden'},demandHeading:{gap:3},demandLegend:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:8,flexWrap:'wrap'},legendItem:{flexDirection:'row',alignItems:'center',gap:5},legendSwatch:{width:12,height:12,borderRadius:4},areaKey:{width:19,height:10,borderWidth:1.5,borderStyle:'dashed',borderColor:C.teal,borderRadius:3},demandTag:{color:C.teal,fontSize:11,fontWeight:'800'},input:{borderWidth:1,borderColor:C.line,borderRadius:12,padding:10,minHeight:70,color:C.ink,fontSize:14,textAlignVertical:'top'}});
