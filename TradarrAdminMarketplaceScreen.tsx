import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {ArrowLeft,ArrowRight,BriefcaseBusiness,ChevronRight,MessageSquare,RefreshCcw,Search,ShieldAlert,Store,Users,Wallet} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
export type MarketplaceSection='crew'|'group_offers'|'memberships'|'merchants';
const C={ink:'#10292F',teal:'#146B63',muted:'#53666C',line:'#DEE7E5',pale:'#EAF4F0',orange:'#B95235'};
type Row={id:string;title:string;subtitle:string;status:string;created_at:string;detail:Record<string,unknown>};
type Result={total:number;records:Row[]};
type Data=Record<string,number|string>;
const modules:{key:MarketplaceSection;label:string;description:string;metric:string;icon:typeof Users}[]=[
 {key:'crew',label:'Crew & teams',description:'Requests, applicants and team operations',metric:'crew_open',icon:Users},
 {key:'group_offers',label:'Group offers',description:'Group requests and supplier offers',metric:'groups_open',icon:BriefcaseBusiness},
 {key:'memberships',label:'Memberships',description:'Plan, provider and entitlement status',metric:'pro_active',icon:Wallet},
 {key:'merchants',label:'Merchant engagement',description:'Saved merchant directory activity',metric:'unique_saved_merchants',icon:Store}
];
const number=(n:unknown)=>n==null?'—':Number(n).toLocaleString('en-GB');
const human=(v:unknown)=>String(v??'—').replace(/_/g,' ');
const date=(v:unknown)=>{const d=new Date(String(v));return Number.isFinite(d.getTime())?d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'—'};
const renderValue=(k:string,v:unknown)=>v==null?'—':typeof v==='boolean'?(v?'Yes':'No'):k.endsWith('_gbp')?'£'+Number(v).toLocaleString('en-GB',{maximumFractionDigits:2}):k.endsWith('_at')||k.endsWith('_until')||k.endsWith('_date')?date(v):human(v);
export function AdminMarketplaceOverview({onNavigate,onModeration,refreshKey}:{onNavigate:(s:MarketplaceSection)=>void;onModeration:()=>void;refreshKey:string}){
 const [data,setData]=useState<Data|null>(null),[error,setError]=useState('');
 const [loading,setLoading]=useState(true);
 useEffect(()=>{let current=true;setLoading(true);setError('');supabase.rpc('tradarr_admin_marketplace',{p_section:'overview'}).then(({data,error})=>{if(!current)return;if(error){setData(null);setError(error.message);}else setData(data as Data);setLoading(false);});return()=>{current=false};},[refreshKey]);
 const pending=Number(data?.reports_open||0)+Number(data?.appeals_open||0)+Number(data?.deletions_open||0);
 return <View style={s.overview}>
  <MotionPressable style={s.priority} onPress={onModeration} accessibilityRole="button">
   <View style={[s.icon,{backgroundColor:'#F9E9E3'}]}><ShieldAlert color={C.orange} size={22}/></View>
   <View style={{flex:1,gap:4}}><Text style={s.title}>Safety & account requests</Text><Text style={s.small}>{data?number(data.reports_open)+' reports · '+number(data.appeals_open)+' appeals · '+number(data.deletions_open)+' deletion requests':'Review your moderation queues'}</Text></View>
   <Text style={[s.figure,{color:C.orange}]}>{data?number(pending):'—'}</Text><ChevronRight color={C.orange} size={19}/>
  </MotionPressable>
  <Text style={s.sectionTitle}>Marketplace activity</Text>
  {loading?<ActivityIndicator color={C.teal}/>:null}
  {error?<Text style={s.error}>Marketplace figures unavailable. Pull down to retry.</Text>:null}
  <View style={s.moduleGrid}>{modules.map(m=>{const Icon=m.icon;return <MotionPressable key={m.key} style={s.module} onPress={()=>onNavigate(m.key)} accessibilityRole="button">
    <View style={s.moduleTop}><Icon color={C.teal} size={22}/><ChevronRight color={C.teal} size={17}/></View>
    <Text style={s.figure}>{number(data?.[m.metric])}</Text>
    <Text style={s.title}>{m.label}</Text><Text style={s.small}>{m.key==='crew'?'Open requests':m.key==='group_offers'?'Open groups':m.key==='memberships'?'Active paid-tier plans':'Distinct saved merchants'}</Text>
   </MotionPressable>})}</View>
  <View style={s.activity}><MessageSquare color={C.teal} size={19}/><Text style={[s.small,{flex:1}]}>Last 7 days · {number(data?.messages_7d)} messages · {number(data?.notifications_7d)} notifications</Text></View>
  <View style={s.activity}><Users color={C.teal} size={19}/><Text style={[s.small,{flex:1}]}>{number(data?.crew_teams)} crew teams · {number(data?.crew_members)} members · {number(data?.crew_tasks)} task records · {number(data?.crew_applications)} pending applicants</Text></View>
 </View>;
}
export default function TradarrAdminMarketplaceScreen({section,goBack}:{section:MarketplaceSection;goBack:()=>void}){
 const config=modules.find(m=>m.key===section)!;
 const [query,setQuery]=useState(''),[term,setTerm]=useState(''),[page,setPage]=useState(0),[version,setVersion]=useState(0);
 const [result,setResult]=useState<Result|null>(null),[selected,setSelected]=useState<Row|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(true);
 const request=useRef(0);
 const [reason,setReason]=useState(''),[saving,setSaving]=useState(false);
 const canClose=!!selected&&((['Crew request','Group request'].includes(String(selected.detail.record_type))&&selected.status==='open')||(selected.detail.record_type==='Group offer'&&selected.status==='active'));
 const closeListing=()=>{if(!selected||!canClose||saving)return;const comment=reason.trim();if(comment.length<12||comment.length>2000){Alert.alert('Reason required','Enter 12–2000 characters.');return;}const item=selected;Alert.alert('Close this listing?','This removes the open listing from discovery, retains its records, notifies the account and records your decision.',[{text:'Cancel',style:'cancel'},{text:'Close listing',style:'destructive',onPress:async()=>{setSaving(true);try{const {error}=await supabase.rpc('tradarr_admin_close_marketplace_listing',{p_kind:String(item.detail.record_type),p_id:item.id,p_reason:comment});if(error)throw error;setReason('');setVersion(v=>v+1);Alert.alert('Listing closed','The decision has been recorded in the audit trail.');}catch(e:any){Alert.alert('Could not close listing',e?.message||'Please retry.');}finally{setSaving(false);}}}]);};
 useEffect(()=>{setReason('')},[selected?.id]);
 useEffect(()=>{const id=++request.current;setBusy(true);setError('');setResult(null);setSelected(null);supabase.rpc('tradarr_admin_marketplace',{p_section:section,p_search:term,p_limit:25,p_offset:page*25}).then(({data,error})=>{if(id!==request.current)return;if(error)setError(error.message);else setResult(data as Result);setBusy(false);});return()=>{request.current++};},[section,term,page,version]);
 const search=()=>{setPage(0);setTerm(query.trim());setVersion(v=>v+1)};
 return <View style={s.root}>
  <View style={s.header}><MotionPressable onPress={selected?()=>setSelected(null):goBack} style={s.icon} accessibilityLabel="Back"><ArrowLeft size={23} color={C.ink}/></MotionPressable><View style={{flex:1}}><Text style={s.small}>Administration</Text><Text style={s.heading}>{config.label}</Text></View><MotionPressable style={s.icon} onPress={()=>setVersion(v=>v+1)} accessibilityLabel="Refresh"><RefreshCcw color={C.teal} size={20}/></MotionPressable></View>
  <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
   {selected?<><Text style={s.heading}>{selected.title}</Text><Text style={s.small}>{selected.subtitle} · {human(selected.status)}</Text><Text selectable style={s.small}>Reference: {selected.id}</Text>{Object.entries(selected.detail).map(([k,v])=><View key={k} style={s.detail}><Text style={s.small}>{human(k)}</Text><Text selectable style={s.title}>{renderValue(k,v)}</Text></View>)}{canClose?<View style={{gap:10,paddingTop:12}}><Text style={s.title}>Moderate listing</Text><Text style={s.small}>Closing the listing preserves its records and notifies the owner. It does not delete existing work.</Text><TextInput style={{borderColor:C.line,borderWidth:1,borderRadius:12,minHeight:86,padding:12,color:C.ink,textAlignVertical:'top'}} multiline value={reason} onChangeText={setReason} maxLength={2000} placeholder="Reason for closing the listing" accessibilityLabel="Moderation reason"/><MotionPressable disabled={saving||reason.trim().length<12} onPress={closeListing} style={{padding:14,backgroundColor:'#FBEAE4',borderRadius:12,opacity:(saving||reason.trim().length<12)?0.5:1}} accessibilityRole="button"><Text style={{color:C.orange,fontWeight:'700',textAlign:'center'}}>{saving?'Saving…':'Close listing'}</Text></MotionPressable></View>:null}</>:<>
    <Text style={s.small}>{config.description}. {section==='merchants'?'Saved records, not a live merchant inventory.':section==='memberships'?'Entitlements only, not confirmed platform payments.':''}</Text>
    <View style={s.search}><Search size={18} color={C.muted}/><TextInput style={s.input} value={query} onChangeText={setQuery} onSubmitEditing={search} placeholder="Search records" returnKeyType="search" placeholderTextColor={C.muted}/><MotionPressable style={s.searchButton} onPress={search}><Text style={{color:'#fff',fontWeight:'700'}}>Search</Text></MotionPressable></View>
    {error?<Text style={s.error} accessibilityRole="alert">{error}</Text>:null}
    {busy?<ActivityIndicator color={C.teal} style={{margin:24}}/>:result?<><Text style={s.small}>{number(result.total)} matching records</Text>
     {result.records.length?result.records.map((r,i)=><MotionPressable key={r.id+':'+i} style={s.listRow} onPress={()=>setSelected(r)} accessibilityRole="button"><View style={{flex:1,gap:5}}><Text style={s.small}>{human(r.detail.record_type)}</Text><Text style={s.title}>{r.title}</Text><Text style={s.small}>{r.subtitle} · {date(r.created_at)}</Text></View><Text style={s.badge}>{human(r.status)}</Text><ChevronRight color={C.teal} size={17}/></MotionPressable>):<Text style={s.empty}>No matching records.</Text>}
     <View style={s.pagination}><MotionPressable disabled={page===0} onPress={()=>setPage(v=>Math.max(0,v-1))} style={[s.icon,page===0&&{opacity:.35}]} accessibilityLabel="Previous page"><ArrowLeft color={C.teal} size={20}/></MotionPressable><Text style={s.small}>Page {page+1} of {Math.max(1,Math.ceil(result.total/25))}</Text><MotionPressable disabled={(page+1)*25>=result.total} onPress={()=>setPage(v=>v+1)} style={[s.icon,(page+1)*25>=result.total&&{opacity:.35}]} accessibilityLabel="Next page"><ArrowRight color={C.teal} size={20}/></MotionPressable></View>
    </>:null}
   </>}
  </ScrollView>
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:'#fff'},header:{flexDirection:'row',alignItems:'center',gap:12,padding:16,borderBottomWidth:1,borderBottomColor:C.line},page:{padding:17,paddingBottom:115,gap:13},overview:{gap:12},heading:{color:C.ink,fontSize:24,fontWeight:'800'},sectionTitle:{color:C.ink,fontSize:20,fontWeight:'800',marginTop:6},priority:{padding:13,flexDirection:'row',gap:10,alignItems:'center',borderRadius:15,backgroundColor:'#FFF7F3',borderColor:'#F3DED2',borderWidth:1},icon:{width:43,height:43,borderRadius:13,backgroundColor:C.pale,alignItems:'center',justifyContent:'center'},figure:{fontSize:26,fontWeight:'800',color:C.ink},title:{fontSize:14,fontWeight:'700',color:C.ink},small:{fontSize:12,lineHeight:18,color:C.muted},moduleGrid:{flexDirection:'row',flexWrap:'wrap',gap:10},module:{width:'48%',flexGrow:1,backgroundColor:'#FFFFFF',borderColor:C.line,borderWidth:1,borderRadius:15,padding:14,gap:7},moduleTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},activity:{flexDirection:'row',alignItems:'center',gap:9,padding:10,borderBottomColor:C.line,borderBottomWidth:1},error:{color:'#A84132',fontSize:13},search:{flexDirection:'row',alignItems:'center',padding:8,gap:8,borderColor:C.line,borderWidth:1,borderRadius:13},input:{flex:1,minWidth:0,color:C.ink,fontSize:14,paddingVertical:8},searchButton:{padding:10,backgroundColor:C.teal,borderRadius:9},listRow:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:14,borderBottomWidth:1,borderBottomColor:C.line},badge:{color:C.teal,backgroundColor:C.pale,paddingHorizontal:8,paddingVertical:5,borderRadius:7,fontSize:10,maxWidth:90},detail:{gap:5,borderBottomColor:C.line,borderBottomWidth:1,paddingVertical:10},pagination:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},empty:{padding:24,textAlign:'center',color:C.muted}
});