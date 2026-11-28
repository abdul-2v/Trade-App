import React,{useEffect,useState} from 'react';
import {View,Text,StyleSheet,ActivityIndicator} from 'react-native';
import {Mail,RefreshCcw} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
type Health={enabled:boolean;queue:Record<string,number>;delivery:Record<string,number>;suppressed:number;oldest_pending:string|null};
export default function TradarrAdminEmailHealth(){
 const [data,setData]=useState<Health|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const load=async()=>{if(busy)return;setBusy(true);setError('');try{const r=await supabase.rpc('tradarr_admin_email_health');if(r.error)throw r.error;setData(r.data as Health);}catch{setData(null);setError('Email health unavailable. Check staff access and retry.');}finally{setBusy(false);}};
 useEffect(()=>{void load()},[]);
 const q=data?.queue||{},d=data?.delivery||{};
 return <View style={s.card}><View style={s.row}><Mail size={21} color={theme.colors.teal}/><Text style={s.heading}>Email delivery</Text><MotionPressable onPress={()=>void load()} disabled={busy} accessibilityRole="button" accessibilityLabel="Refresh email health" style={s.refresh}>{busy?<ActivityIndicator color={theme.colors.teal}/>:<RefreshCcw size={19} color={theme.colors.teal}/>}</MotionPressable></View>
 {error?<Text style={s.note}>{error}</Text>:null}
 {data?<><Text style={s.note}>{data.enabled?'Database delivery enabled':'Sending disabled · awaiting launch configuration'} · Last 30 days</Text>
 <View style={s.grid}>{[['Queued',(q.pending||0)+(q.retry||0)+(q.processing||0)],['Accepted by provider',q.accepted||0],['Delivered',d['email.delivered']||0],['Failed', (q.failed||0)+(d['email.failed']||0)],['Bounced',d['email.bounced']||0],['Suppressed accounts',data.suppressed]].map(([label,value])=><View key={String(label)} style={s.metric}><Text style={s.value}>{value}</Text><Text style={s.note}>{label}</Text></View>)}</View>
 <Text style={s.note}>Complaints: {d['email.complained']||0} · Skipped: {q.skipped||0}</Text>{data.oldest_pending?<Text style={s.note}>Oldest pending: {new Date(data.oldest_pending).toLocaleString('en-GB')}</Text>:null}</>:null}
 <Text style={s.note}>Provider acceptance is not delivery. No recipient details are shown.</Text></View>;
}
const s=StyleSheet.create({card:{backgroundColor:theme.colors.white,borderRadius:18,padding:14,gap:9},row:{flexDirection:'row',alignItems:'center',gap:9},heading:{flex:1,fontSize:16,fontWeight:'800',color:theme.colors.ink},refresh:{width:44,height:44,alignItems:'center',justifyContent:'center'},note:{fontSize:12,lineHeight:18,color:theme.colors.muted},grid:{flexDirection:'row',flexWrap:'wrap',gap:8},metric:{width:'48%',padding:10,borderRadius:12,backgroundColor:theme.colors.proBackground},value:{fontSize:21,fontWeight:'800',color:theme.colors.ink}});
