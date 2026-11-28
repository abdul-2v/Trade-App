import React,{useEffect,useState} from 'react';
import {ActivityIndicator,StyleSheet,Text,View} from 'react-native';
import {RefreshCcw,ShieldCheck} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
const metrics=[['jobs_today','Jobs · 24h'],['messages_today','Messages · 24h'],['open_reports','Open safety reports'],['near_rate_limit_accounts','Accounts near limits'],['push_waiting','Push waiting'],['push_failed_today','Push failed · 24h'],['email_waiting','Email waiting'],['email_failed_today','Email failed · 24h'],['routes_today','Route previews · UTC today'],['scheduled_visits','Visits · next 24h']];
export default function TradarrOperationsHealth(){
 const [data,setData]=useState<Record<string,number>|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const refresh=async()=>{if(busy)return;setBusy(true);setError(false);try{const r=await supabase.rpc('tradarr_admin_operations_health');if(r.error||!r.data)throw Error();setData(r.data as Record<string,number>);}catch{setData(null);setError(true);}finally{setBusy(false);}};
 useEffect(()=>{void refresh()},[]);
 return <View style={s.card}><View style={s.head}><ShieldCheck size={21} color={theme.colors.teal}/><Text style={s.title}>Platform health</Text><MotionPressable accessibilityRole="button" accessibilityLabel="Refresh platform health" onPress={()=>void refresh()} disabled={busy} style={s.action}>{busy?<ActivityIndicator color={theme.colors.teal}/>:<RefreshCcw size={19} color={theme.colors.teal}/>}</MotionPressable></View>
 {error?<Text style={s.note}>Health unavailable. Check your staff session and retry.</Text>:null}
 {data?<View style={s.grid}>{metrics.map(([k,label])=><View key={k} style={s.metric}><Text style={s.value}>{Number(data[k]||0).toLocaleString('en-GB')}</Text><Text style={s.note}>{label}</Text></View>)}</View>:null}
 <Text style={s.note}>Near-limit activity is a review signal, not proof of fraud. Figures are aggregate and read-only.</Text></View>;
}
const s=StyleSheet.create({card:{backgroundColor:theme.colors.white,borderRadius:18,padding:14,gap:10},head:{flexDirection:'row',alignItems:'center',gap:8},title:{flex:1,fontSize:16,fontWeight:'800',color:theme.colors.ink},action:{width:44,height:44,alignItems:'center',justifyContent:'center'},note:{fontSize:12,lineHeight:18,color:theme.colors.muted},grid:{flexDirection:'row',flexWrap:'wrap',gap:8},metric:{width:'48%',padding:10,borderRadius:12,backgroundColor:theme.colors.proBackground},value:{fontSize:21,fontWeight:'800',color:theme.colors.ink}});
