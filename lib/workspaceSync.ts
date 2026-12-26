import {AppState} from 'react-native';
import {supabase} from './supabase';
let subscriptionId=0;
/** Coalesce changes; run at most one refresh and one trailing refresh.
 * Only the account's revision is streamed, never financial document contents.
 */
export function watchWorkspace(userId:string,refresh:(isActive:()=>boolean)=>Promise<void>,options:{appointments?:boolean}={}){
 let active=true,busy=false,dirty=false,timer:ReturnType<typeof setTimeout>|null=null;
 const isActive=()=>active;
 const run=async()=>{
  timer=null;
  if(!active||busy||AppState.currentState==='background'||AppState.currentState==='inactive')return;
  dirty=false;busy=true;
  try{await refresh(isActive);}catch{/* Screen owns its error state; retain current data. */}
  finally{busy=false;if(active&&dirty)schedule();}
 };
 const schedule=()=>{
  if(!active)return;
  dirty=true;
  if(!busy&&!timer&&AppState.currentState!=='background'&&AppState.currentState!=='inactive')timer=setTimeout(()=>void run(),250);
 };
 const channel=supabase.channel('workspace-revision-'+userId+'-'+(++subscriptionId))
  .on('postgres_changes',{event:'*',schema:'public',table:'tradarr_workspace_revision',filter:'user_id=eq.'+userId},schedule);
 // Appointments already have owner-scoped Realtime publication; they are not
 // part of the workspace revision trigger list. Treat changes as invalidations.
 if(options.appointments)channel.on('postgres_changes',{event:'*',schema:'public',table:'trade_appointments',filter:'tradesperson_id=eq.'+userId},schedule);
 channel.subscribe(status=>{if(status==='SUBSCRIBED')schedule();});
 const foreground=AppState.addEventListener('change',state=>{if(state==='active')schedule();});
 schedule();
 return()=>{active=false;if(timer)clearTimeout(timer);foreground.remove();void supabase.removeChannel(channel);};
}
