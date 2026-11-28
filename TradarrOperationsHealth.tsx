import React,{useEffect,useState} from 'react';
import {ActivityIndicator,StyleSheet,Text,View} from 'react-native';
import {RefreshCcw,ShieldCheck} from 'lucide-react-native';
import {MotionPressable} from './Motion';
import {supabase} from './lib/supabase';
import {theme} from './theme';
const metrics=[['jobs_today','Jobs · 24h'],['messages_today','Messages · 24h'],['open_reports','Open safety reports'],['near_rate_limit_accounts','Accounts near limits'],['push_waiting','Push waiting'],['push_failed_today','Push failed · 24h'],['email_waiting','Email waiting'],['email_failed_today','Email failed · 24h'],['routes_today','Route previews · UTC today'],['scheduled_visits','Visits · next 24h']];
export default function TradarrOperationsHealth(){
 const [review,setReview]=useState<{render_failures:Record<string,number>;review_signals:Array<{user_id:string;action:string;hits:number;bucket:string}>;push_devices:number;email_delivery_enabled:boolean;oldest_push:string|null;oldest_email:string|null}|null>(null);
 const [data,setData]=useState<Record<string,number>|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const refresh=async()=>{if(busy)return;setBusy(true);setError(false);try{const [r,detail]=await Promise.all([supabase.rpc('tradarr_admin_operations_health'),supabase.rpc('tradarr_admin_reliability_review')]);if(r.error||!r.data||detail.error||!detail.data)throw Error();setData(r.data as Record<string,number>);setReview(detail.data);}catch{setData(null);setReview(null);setError(true);}finally{setBusy(false);}};
 useEffect(()=>{void refresh()},[]);
 return <View style={s.card}><View style={s.head}><ShieldCheck size={21} color={theme.colors.teal}/><Text style={s.title}>Platform health</Text><MotionPressable accessibilityRole="button" accessibilityLabel="Refresh platform health" onPress={()=>void refresh()} disabled={busy} style={s.action}>{busy?<ActivityIndicator color={theme.colors.teal}/>:<RefreshCcw size={19} color={theme.colors.teal}/>}</MotionPressable></View>
 {error?<Text style={s.note}>Health unavailable. Check your staff session and retry.</Text>:null}
 {data?<View style={s.grid}>{metrics.map(([k,label])=><View key={k} style={s.metric}><Text style={s.value}>{Number(data[k]||0).toLocaleString('en-GB')}</Text><Text style={s.note}>{label}</Text></View>)}</View>:null}
 {review?<><Text style={s.title}>Reliability · 7 days</Text><Text style={s.note}>Render failures: iOS {review.render_failures.ios||0} · Android {review.render_failures.android||0} · Web {review.render_failures.web||0}. Registered push devices: {review.push_devices}. Email sending: {review.email_delivery_enabled?'enabled':'disabled'}.</Text>
 {review.oldest_push?<Text style={s.note}>Oldest pending push: {new Date(review.oldest_push).toLocaleString('en-GB')}</Text>:null}
 {review.oldest_email?<Text style={s.note}>Oldest pending email: {new Date(review.oldest_email).toLocaleString('en-GB')}</Text>:null}
 <Text style={s.title}>Activity for review · 24h</Text>
 {review.review_signals.length?review.review_signals.map((r,i)=><View key={r.user_id+r.action+r.bucket+i} style={s.metric}><Text style={s.note} selectable>{r.user_id}</Text><Text style={s.note}>{r.action} · {r.hits} requests · {new Date(r.bucket).toLocaleString('en-GB')}</Text></View>):<Text style={s.note}>No near-limit activity in the last 24 hours.</Text>}</>:null}
 <Text style={s.note}>Signals are not proof of fraud. Review using existing audited account controls. Render counts are client reports, not native crash diagnostics.</Text></View>;
}
const s=StyleSheet.create({card:{backgroundColor:theme.colors.white,borderRadius:18,padding:14,gap:10},head:{flexDirection:'row',alignItems:'center',gap:8},title:{flex:1,fontSize:16,fontWeight:'800',color:theme.colors.ink},action:{width:44,height:44,alignItems:'center',justifyContent:'center'},note:{fontSize:12,lineHeight:18,color:theme.colors.muted},grid:{flexDirection:'row',flexWrap:'wrap',gap:8},metric:{width:'48%',padding:10,borderRadius:12,backgroundColor:theme.colors.proBackground},value:{fontSize:21,fontWeight:'800',color:theme.colors.ink}});
